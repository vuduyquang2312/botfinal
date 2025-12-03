const { MAIN_MENU_KEYBOARD } = require('../utils/keyboards');

module.exports = async function menuHandler({ bot, msg }) {
  const chatId = msg.chat.id;

  await bot.sendMessage(chatId, '📋 Menu BCR (đang phát triển). Vui lòng chọn chức năng:', {
    reply_markup: MAIN_MENU_KEYBOARD,
  });
};

