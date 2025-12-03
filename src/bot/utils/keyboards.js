const MENU_BUTTONS = {
  AI_BCR: '🎲 AI BCR',
  AI_SLOT: '🎰 AI SLOT',
  CALL_MODE: '📣 HÔ LỆNH',
  INVITE_FRIEND: '👥 MỜI BẠN BÈ',
  ACCOUNT: '👤 TÀI KHOẢN',
  GUIDE: '📘 HƯỚNG DẪN SD',
  REDEEM_KEY: '🔑 NHẬP KEY',
  CONTACT_ADMIN: '🆘 LIÊN HỆ ADMIN',
};

const SESSION_BUTTONS = {
  STOP: '⏹️ Ngưng lệnh',
  CHANGE_TABLE: '🔄 Đổi bàn',
  MAIN_MENU: '🏠 Menu chính',
};

// Keyboard dùng cho bước nhập key (khi user chưa kích hoạt)
const ACTIVATION_KEYBOARD = {
  keyboard: [
    [MENU_BUTTONS.GUIDE],
  ],
  resize_keyboard: true,
};

const PHONE_REQUEST_KEYBOARD = {
  keyboard: [[{ text: '📞 CHIA SẺ SỐ ĐIỆN THOẠI', request_contact: true }]],
  resize_keyboard: true,
  one_time_keyboard: true,
};

const MAIN_MENU_KEYBOARD = {
  keyboard: [
    [MENU_BUTTONS.AI_BCR, MENU_BUTTONS.AI_SLOT],
    [MENU_BUTTONS.CALL_MODE, MENU_BUTTONS.INVITE_FRIEND],
    [MENU_BUTTONS.ACCOUNT, MENU_BUTTONS.GUIDE],
    [MENU_BUTTONS.REDEEM_KEY, MENU_BUTTONS.CONTACT_ADMIN],
  ],
  resize_keyboard: true,
};

const SESSION_CONTROL_KEYBOARD = {
  keyboard: [
    [SESSION_BUTTONS.STOP, SESSION_BUTTONS.CHANGE_TABLE],
    [SESSION_BUTTONS.MAIN_MENU],
  ],
  resize_keyboard: true,
};

const CALL_MODE_BUTTONS = {
  AUTO: '🤖 Hô tự động',
  MANUAL: '✋ Hô thủ công',
};

const CALL_MODE_KEYBOARD = {
  keyboard: [[CALL_MODE_BUTTONS.AUTO, CALL_MODE_BUTTONS.MANUAL]],
  resize_keyboard: true,
};

module.exports = {
  PHONE_REQUEST_KEYBOARD,
  MAIN_MENU_KEYBOARD,
  ACTIVATION_KEYBOARD,
  MENU_BUTTONS,
  CALL_MODE_BUTTONS,
  CALL_MODE_KEYBOARD,
  SESSION_BUTTONS,
  SESSION_CONTROL_KEYBOARD,
};

