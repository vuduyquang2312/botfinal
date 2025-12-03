const User = require('../../models/User');
const { validatePhoneNumber } = require('../utils/validators');
const { PHONE_REQUEST_KEYBOARD, MAIN_MENU_KEYBOARD } = require('../utils/keyboards');

module.exports = async function phoneHandler({ bot, msg, userStates, STATES }) {
  const telegramId = msg.from.id;
  const chatId = msg.chat.id;
  const sharedContactPhone = msg.contact?.phone_number;
  const phoneSource = sharedContactPhone || msg.text;

  if (msg.contact && msg.contact.user_id && msg.contact.user_id !== telegramId) {
    await bot.sendMessage(chatId, '❗️ Vui lòng chỉ chia sẻ số điện thoại của chính bạn.');
    return;
  }

  const phoneValidation = validatePhoneNumber(phoneSource);

  if (!phoneValidation.valid) {
    await bot.sendMessage(chatId, `⚠️ ${phoneValidation.message}`, {
      reply_markup: PHONE_REQUEST_KEYBOARD,
    });
    return;
  }

  const user = await User.findOneAndUpdate(
    { telegramId },
    {
      phone: phoneValidation.phone,
      currentStep: STATES.READY,
    },
    { new: true }
  );

  if (!user) {
    await bot.sendMessage(chatId, 'Không tìm thấy tài khoản. Vui lòng gõ /start.');
    return;
  }

  userStates.set(telegramId, STATES.READY);

  await bot.sendMessage(chatId, `📲 Liên kết thành công.`, {
    reply_markup: { remove_keyboard: true },
  });
  await bot.sendMessage(chatId, '📋 Chọn chức năng:', {
    reply_markup: MAIN_MENU_KEYBOARD,
  });
};

