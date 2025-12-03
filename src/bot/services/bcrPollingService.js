// Service quản lý polling và subscription cho BCR tables
const logger = require('../../utils/logger');
const { fetchTablePrediction } = require('./tableResultService');
const User = require('../../models/User');

const STATUS_READY = 'GP_NEW_GAME_START';
const userSubscriptions = new Map(); // userId -> { tên bàn, chatId, thời điểm hoạt động cuối }
const tablePollers = new Map(); // tên bàn -> { danh sách người theo dõi, intervalId, trạng thái vòng lặp }
const SUBSCRIPTION_TTL_MS = Number(process.env.TABLE_SUBSCRIPTION_TTL_MS) || 15 * 60 * 1000;
const SUBSCRIPTION_CLEANUP_INTERVAL_MS = Number(process.env.TABLE_SUBSCRIPTION_CLEANUP_MS) || 5 * 60 * 1000;
let subscriptionCleanupInterval = null;

/**
 * Trừ 1 xu từ balance user
 */
async function decrementUserBalance(telegramId) {
  try {
    const result = await User.updateOne(
      { telegramId, balance: { $gte: 1 } },
      { $inc: { balance: -1 } }
    );

    if (result.modifiedCount === 0) {
      logger.warn('decrementUserBalance skipped', { telegramId, reason: 'insufficient_balance_or_race' });
      return null;
    }

    const updatedUser = await User.findOne(
      { telegramId },
      { balance: 1, telegramId: 1 }
    ).lean();

    return updatedUser;
  } catch (error) {
    logger.error('decrementUserBalance error', { telegramId, error: error.message });
    return null;
  }
}

/**
 * Đánh dấu user có hoạt động
 */
function markUserSubscriptionActivity(userId) {
  const subscription = userSubscriptions.get(userId);
  if (subscription) {
    subscription.lastActivity = Date.now();
    userSubscriptions.set(userId, subscription);
    const poller = tablePollers.get(subscription.tableName);
    if (poller) {
      const subInfo = poller.subscribers.get(userId);
      if (subInfo) {
        subInfo.lastActivity = subscription.lastActivity;
        poller.subscribers.set(userId, subInfo);
      }
    }
  }
}

/**
 * Format kết quả phân tích
 */
function formatAnalysisResult(tableName, aiPayload) {
  if (!aiPayload) {
    return `⚠️ Không có dữ liệu dự đoán cho bàn *${tableName}*.`;
  }

  const percent = aiPayload.percentCurrent || {};
  const safeName = (tableName ? String(tableName).toUpperCase() : 'N/A');
  const roundLabel = percent.Round === 'B' ? 'CÁI' : percent.Round === 'P' ? 'CON' : percent.Round || 'ĐANG CẬP NHẬT';
  const forecastPercent = percent.Forecast != null ? `${percent.Forecast}%` : 'N/A';

  return [
    '🔮 *TOOL DỰ ĐOÁN KẾT QUẢ SẢNH SEXY*',
    '━━━━━━━━━━━━━━━━━━━',
    `*BÀN: ${safeName}*`,
    '',
    `📊 *KẾT QUẢ PHÂN TÍCH*: *${roundLabel} ${forecastPercent}*`
  ].join('\n');
}

/**
 * Gửi dự đoán cho subscriber
 */
async function sendPredictionToSubscriber({ bot, userId, chatId, tableName, rawPayload }) {
  const updatedUser = await decrementUserBalance(userId);
  if (!updatedUser) {
    await bot.sendMessage(
      chatId,
      '⚠️ Số dư đã hết hoặc không thể trừ. Vui lòng liên hệ admin để nhận thêm xu.',
      {
        reply_markup: {
          inline_keyboard: [
            [{ text: 'Liên hệ admin', url: 'https://t.me/hotrocaitoolai2025' }],
          ],
        },
      }
    );
    unsubscribeUserFromTable(userId);
    return;
  }

  const message = formatAnalysisResult(tableName, rawPayload?.ai0);
  await bot.sendMessage(chatId, `${message}`, { parse_mode: 'Markdown' });
  markUserSubscriptionActivity(userId);
}

/**
 * Đảm bảo có poller cho table
 */
function ensureTablePoller(bot, tableName) {
  let poller = tablePollers.get(tableName);
  if (poller) {
    return poller;
  }

  poller = {
    tableName,
    lastStatus: null,
    isPolling: false,
    subscribers: new Map(),
    intervalId: null,
  };

  const poll = async () => {
    if (poller.isPolling || poller.subscribers.size === 0) {
      return;
    }
    poller.isPolling = true;
    try {
      const { raw } = await fetchTablePrediction(tableName);
      const status = raw?.statusGame || '';

      if (status === STATUS_READY && poller.lastStatus !== STATUS_READY) {
        for (const [userId, subscriberInfo] of poller.subscribers.entries()) {
          await sendPredictionToSubscriber({
            bot,
            userId,
            chatId: subscriberInfo.chatId,
            tableName,
            rawPayload: raw,
          });
        }
      }

      poller.lastStatus = status;
    } catch (error) {
      logger.error('prediction_poll_error', { tableName, error: error.message });
    } finally {
      poller.isPolling = false;
    }
  };

  poller.intervalId = setInterval(poll, 1000);
  tablePollers.set(tableName, poller);
  poll();
  return poller;
}

/**
 * Hủy subscription của user
 */
function unsubscribeUserFromTable(userId) {
  const subscription = userSubscriptions.get(userId);
  if (!subscription) {
    return;
  }

  const poller = tablePollers.get(subscription.tableName);
  if (poller) {
    poller.subscribers.delete(userId);
    if (poller.subscribers.size === 0) {
      clearInterval(poller.intervalId);
      tablePollers.delete(subscription.tableName);
    }
  }

  userSubscriptions.delete(userId);
}

/**
 * Subscribe user vào table
 */
function subscribeUserToTable({ bot, userId, chatId, tableName }) {
  unsubscribeUserFromTable(userId);
  const poller = ensureTablePoller(bot, tableName);
  const subscription = { chatId, tableName, lastActivity: Date.now() };
  poller.subscribers.set(userId, { chatId, lastActivity: subscription.lastActivity });
  userSubscriptions.set(userId, subscription);
}

/**
 * Bắt đầu vòng lặp cleanup subscriptions
 */
function startSubscriptionCleanupLoop() {
  if (subscriptionCleanupInterval) {
    return;
  }

  // Định kỳ dọn các user đã rời khỏi bàn nhưng chưa hủy subscription
  const cleanup = () => {
    const now = Date.now();
    const staleUsers = [];

    for (const [userId, subscription] of userSubscriptions.entries()) {
      if (now - subscription.lastActivity > SUBSCRIPTION_TTL_MS) {
        staleUsers.push(userId);
      }
    }

    staleUsers.forEach((userId) => {
      unsubscribeUserFromTable(userId);
      logger.info('subscription_cleanup', { userId });
    });
  };

  subscriptionCleanupInterval = setInterval(cleanup, SUBSCRIPTION_CLEANUP_INTERVAL_MS);
}

module.exports = {
  subscribeUserToTable,
  unsubscribeUserFromTable,
  startSubscriptionCleanupLoop,
  markUserSubscriptionActivity,
};

