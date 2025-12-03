const { MAIN_MENU_KEYBOARD } = require('../utils/keyboards');

const ADMIN_USERNAME = 'hotrocaitoolai2025';

module.exports = async function contactHandler({ bot, msg }) {
  const chatId = msg.chat.id;

  await bot.sendMessage(
    chatId,
    `👇Vui lòng nhấn nút liên hệ bên dưới`,
    {
      reply_markup: {
        inline_keyboard: [
          [
            {
              text: 'Liên hệ admin',
              url: `https://t.me/${ADMIN_USERNAME}`,
            },
          ],
        ],
      },
    }
  );

};

