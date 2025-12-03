// Handler xử lý callback queries (inline button clicks)
const fs = require('fs');
const path = require('path');
const logger = require('../../utils/logger');
const { subscribeUserToTable } = require('../services/bcrPollingService');
const { SESSION_CONTROL_KEYBOARD } = require('../utils/keyboards');

const GUIDE_IMAGE_PATH = path.join(__dirname, '..', '..', '..', 'assets', 'HD DK TK.jpg');
const BOT_INVITE_URL = process.env.BOT_INVITE_URL || 'https://t.me/toolaimm88_bot';

/**
 * Xử lý callback query "START_NOW" - Bắt đầu theo dõi bàn BCR
 */
async function handleStartNowCallback({ bot, query, userSelectedTables }) {
  const userId = query.from.id;
  const chatId = query.message.chat.id;
  const tableName = userSelectedTables.get(userId);

  if (!tableName) {
    await bot.answerCallbackQuery(query.id, {
      text: 'Bạn chưa chọn bàn nào. Vui lòng chọn bàn trước.',
      show_alert: true,
    });
    return;
  }

  await bot.answerCallbackQuery(query.id, { text: 'Đang theo dõi bàn...' });
  await bot.sendMessage(chatId, `🔍 Bắt đầu phân tích....`, {
    parse_mode: 'Markdown',
    reply_markup: SESSION_CONTROL_KEYBOARD,
  });
  subscribeUserToTable({ bot, userId, chatId, tableName });
}

/**
 * Xử lý callback query "COPY_INVITE_LINK" - Copy link mời
 */
async function handleCopyInviteLinkCallback({ bot, query }) {
  const chatId = query.message.chat.id;
  const inviteUrl = `${BOT_INVITE_URL}?start=${chatId}`;

  await bot.answerCallbackQuery(query.id, {
    text: 'Link mời đã được copy! Hãy dán và gửi cho bạn bè.',
    show_alert: false,
  });

  // Gửi lại link dạng có thể copy
  await bot.sendMessage(
    chatId,
    `🔗 Link mời của bạn:\n\`${inviteUrl}\`\n\n_Chạm vào link để copy và gửi cho bạn bè!_`,
    { parse_mode: 'Markdown' }
  );
}

/**
 * Xử lý callback query "GUIDE_USAGE" - Hướng dẫn sử dụng
 */
async function handleGuideUsageCallback({ bot, query }) {
  const chatId = query.message.chat.id;

  try {
    await bot.answerCallbackQuery(query.id);

    await bot.sendPhoto(
      chatId,
      fs.createReadStream(GUIDE_IMAGE_PATH),
      {
        caption:
          '📘 HƯỚNG DẪN SỬ DỤNG BOT\n\n' +
          'Để sử dụng bot, bạn vui lòng thực hiện theo các bước sau:\n\n' +
          '1. Nhấn vào nút Đăng ký tài khoản bên dưới.\n' +
          '2. Điền đầy đủ thông tin theo yêu cầu (tên đăng nhập, mật khẩu, số điện thoại…).\n' +
          '3. Xác nhận và hoàn tất đăng ký.\n\n' +
          'Sau khi lên vốn thành công, vui lòng liên hệ admin gửi bill để được nhận key sử dụng.',
        reply_markup: {
          inline_keyboard: [
            [
              {
                text: '🎮 Link game (Đăng ký tài khoản)',
                url: 'https://wnpzv.mm88dd.com/register.html',
              },
            ],
            [
              {
                text: '📘 Hướng dẫn cài bot',
                url: 'https://t.me/toolaimm88',
              },
            ],
          ],
        },
      }
    );
  } catch (error) {
    logger.error('guide_usage_callback_error', { error: error.message });
    await bot.answerCallbackQuery(query.id, {
      text: 'Không gửi được hướng dẫn, vui lòng thử lại sau.',
      show_alert: true,
    });
  }
}

/**
 * Handler chính xử lý tất cả callback queries
 */
module.exports = async function callbackQueryHandler({ bot, query, userSelectedTables }) {
  if (!query?.data) {
    return;
  }

  const data = query.data;
  const userId = query.from?.id;
  const chatId = query.message?.chat?.id;

  if (!userId || !chatId) {
    await bot.answerCallbackQuery(query.id, {
      text: 'Không xác định được người dùng.',
      show_alert: true,
    });
    return;
  }

  // Xử lý các loại callback khác nhau
  switch (data) {
    case 'START_NOW':
      await handleStartNowCallback({ bot, query, userSelectedTables });
      break;

    case 'COPY_INVITE_LINK':
      await handleCopyInviteLinkCallback({ bot, query });
      break;

    case 'GUIDE_USAGE':
      await handleGuideUsageCallback({ bot, query });
      break;

    default:
      // Không xử lý callback này
      break;
  }
};

