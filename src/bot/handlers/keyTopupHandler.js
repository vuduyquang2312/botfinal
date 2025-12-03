const User = require('../../models/User');
const { validateActivationCode } = require('../utils/validators');
const { MAIN_MENU_KEYBOARD } = require('../utils/keyboards');

module.exports = async function keyTopupHandler({ bot, msg, userStates, STATES, adminChatId }) {
  const telegramId = msg.from.id;
  const chatId = msg.chat.id;

  const user = await User.findOne({ telegramId });

  if (!user) {
    await bot.sendMessage(chatId, '❗ Không tìm thấy tài khoản. Vui lòng gõ /start.');
    return;
  }

  if (!user.isActivated) {
    await bot.sendMessage(
      chatId,
      '⚠️ Tài khoản của bạn chưa được kích hoạt. Vui lòng dùng mã kích hoạt trước.',
      { reply_markup: MAIN_MENU_KEYBOARD }
    );
    userStates.set(telegramId, STATES.AWAITING_ACTIVATION);
    return;
  }

  const validation = await validateActivationCode(msg.text);

  if (!validation.valid) {
    await bot.sendMessage(chatId, validation.message);
    return;
  }

  const { activationCode } = validation;

  user.balance += activationCode.balance;
  await user.save();

  activationCode.isUsed = true;
  activationCode.usedBy = telegramId;
  await activationCode.save();

  userStates.set(telegramId, STATES.READY);

  await bot.sendMessage(
    chatId,
    `✅ Nạp thành công ${activationCode.balance} xu.\n💰 Số dư mới: ${user.balance} xu.`,
    { reply_markup: MAIN_MENU_KEYBOARD }
  );

  if (adminChatId) {
    const usedTime = new Date().toLocaleString('vi-VN', { hour12: false });
    await bot.sendMessage(
      adminChatId,
      `${activationCode.code} đã nạp thêm cho chatId ${chatId} vào lúc ${usedTime}`
    );
  }
};

