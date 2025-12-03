const User = require('../../models/User');
const { CALL_MODE_KEYBOARD, MAIN_MENU_KEYBOARD, CALL_MODE_BUTTONS } = require('../utils/keyboards');

const BUTTON_TO_MODE = {
  [CALL_MODE_BUTTONS.AUTO]: 'auto',
  [CALL_MODE_BUTTONS.MANUAL]: 'manual',
};

module.exports.promptCallMode = async function promptCallMode({ bot, msg }) {
  await bot.sendMessage(
    msg.chat.id,
    '📣 Vui lòng chọn chế độ hô lệnh bạn muốn sử dụng:',
    { reply_markup: CALL_MODE_KEYBOARD }
  );
};

module.exports.handleCallModeSelection = async function handleCallModeSelection({ bot, msg }) {
  const chatId = msg.chat.id;
  const selection = msg.text?.trim();

  if (!selection || !BUTTON_TO_MODE[selection]) {
    return false;
  }

  const callMode = BUTTON_TO_MODE[selection];
  await User.findOneAndUpdate(
    { telegramId: msg.from.id },
    { callMode },
    { new: true }
  );

  const modeLabel = callMode === 'auto' ? 'Hô tự động' : 'Hô thủ công';

  await bot.sendMessage(
    chatId,
    `✅ Đã lưu chế độ: ${modeLabel}. Bạn có thể chọn bàn để bắt đầu.`,
    { reply_markup: MAIN_MENU_KEYBOARD }
  );

  return true;
};




