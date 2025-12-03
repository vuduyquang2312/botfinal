// Các helper functions cho bot
const User = require('../../models/User');
const { MAIN_MENU_KEYBOARD } = require('./keyboards');

const lastMenuMessages = new Map();
const suspendedNoticeTimestamps = new Map();
const MENU_SPAM_WINDOW_MS = Number(process.env.MENU_SPAM_WINDOW_MS) || 4000;
const SUSPENDED_NOTICE_WINDOW_MS = Number(process.env.SUSPENDED_NOTICE_WINDOW_MS) || 30 * 1000;

/**
 * Gửi menu message với chống spam
 */
async function sendMenuMessage({ bot, chatId, text, options = {}, force = false }) {
  const lastEntry = lastMenuMessages.get(chatId);
  if (
    !force &&
    lastEntry &&
    lastEntry.text === text &&
    Date.now() - lastEntry.time < MENU_SPAM_WINDOW_MS
  ) {
    return;
  }

  await bot.sendMessage(chatId, text, { reply_markup: MAIN_MENU_KEYBOARD, ...options });
  lastMenuMessages.set(chatId, { text, time: Date.now() });
}

/**
 * Kiểm tra và thông báo nếu user bị suspended
 */
async function notifySuspendedUserIfNeeded({ bot, msg }) {
  if (!msg?.from || msg.chat?.type !== 'private') {
    return false;
  }

  const telegramId = msg.from.id;
  const user = await User.findOne({ telegramId }, { isSuspended: 1 }).lean();

  if (!user?.isSuspended) {
    return false;
  }

  const lastNotice = suspendedNoticeTimestamps.get(telegramId) || 0;
  if (Date.now() - lastNotice >= SUSPENDED_NOTICE_WINDOW_MS) {
    await bot.sendMessage(
      msg.chat.id,
      '🚫 Tài khoản của bạn đang bị khóa tạm. Vui lòng liên hệ admin để mở khóa.'
    );
    suspendedNoticeTimestamps.set(telegramId, Date.now());
  }

  return true;
}

module.exports = {
  sendMenuMessage,
  notifySuspendedUserIfNeeded,
};

