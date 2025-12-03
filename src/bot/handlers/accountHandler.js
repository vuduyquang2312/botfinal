const User = require('../../models/User');
const { MAIN_MENU_KEYBOARD } = require('../utils/keyboards');

module.exports = async function accountHandler({ bot, msg }) {
  const telegramId = msg.from.id;
  const chatId = msg.chat.id;

  const user = await User.findOne({ telegramId });

  if (!user) {
    await bot.sendMessage(chatId, '❗️ Không tìm thấy tài khoản. Vui lòng gõ /start.');
    return;
  }

  if (!user.isActivated) {
    await bot.sendMessage(chatId, '🔐 Tài khoản chưa kích hoạt. Gõ /start để bắt đầu.');
    return;
  }

  const balance = user.balance || 0;
  const referralBalance = user.referralBalance || 0;
  const username = user.username ? `@${user.username}` : 'Không có';
  const callModeLabel = user.callMode === 'auto' 
    ? '🤖 Hô tự động' 
    : user.callMode === 'manual' 
    ? '✋ Hô thủ công' 
    : 'Chưa chọn';

  await bot.sendMessage(
    chatId,
    [
      '👤 *THÔNG TIN TÀI KHOẢN*',
      '',
      `📱 Username: ${username}`,
      `🆔 Chat ID: \`${user.chatId}\``,
      '',
      '💰 *SỐ DƯ:*',
      `   • Xu chơi game: *${balance.toLocaleString()} xu*`,
      `   • Tiền rút (giới thiệu): *${referralBalance.toLocaleString()} VNĐ*`,
      '',
      `📣 Chế độ hô lệnh: ${callModeLabel}`,
    ].join('\n'),
    { 
      parse_mode: 'Markdown',
      reply_markup: MAIN_MENU_KEYBOARD 
    }
  );
};

