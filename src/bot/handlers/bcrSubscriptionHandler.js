// Handler xử lý subscription BCR (chọn bàn, bắt đầu theo dõi)
const User = require('../../models/User');
const { promptCallMode } = require('./callModeHandler');

/**
 * Xử lý khi user chọn bàn BCR
 */
module.exports = async function bcrSubscriptionHandler({ bot, msg, tableName, userSelectedTables }) {
  const userId = msg.from.id;
  const chatId = msg.chat.id;

  const user = await User.findOne({ telegramId: userId }).lean();
  if (!user?.callMode) {
    await bot.sendMessage(
      chatId,
      '⚠️ Bạn chưa chọn chế độ hô lệnh. Vui lòng chọn tại "📣 Chế độ hô lệnh" trước.'
    );
    await promptCallMode({ bot, msg });
    return;
  }

  userSelectedTables.set(userId, tableName);

  await bot.sendMessage(
    chatId,
    [
      `Bàn *${tableName}* | Chế độ *${user.callMode === 'auto' ? 'hô tự động' : 'hô thủ công'}*\n`,
      `👉 Vui lòng vào *sảnh Sexy*\n👉 Tìm bàn *${tableName}*\n👉 Nhấn "Bắt đầu ngay" khi đã sẵn sàng.`
    ].join('\n'),
    {
      parse_mode: 'Markdown',
      reply_markup: {
        inline_keyboard: [
          [{ text: '🚀 Bắt đầu ngay', callback_data: 'START_NOW' }]
        ],
      },
    }
  );
};

