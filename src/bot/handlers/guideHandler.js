const { MAIN_MENU_KEYBOARD } = require('../utils/keyboards');

module.exports = async function guideHandler({ bot, msg }) {
  const chatId = msg.chat.id;

  const guideMessage = [
    '📘 *HƯỚNG DẪN SỬ DỤNG BCR TOOL*',
    '━━━━━━━━━━━━━━━━━━',
    '1️⃣ */start* để khởi động bot, nhận bàn phím chức năng.',
    '2️⃣ *Nhập key kích hoạt* và chia sẻ số điện thoại để mở khóa đầy đủ tính năng.',
    '3️⃣ *Chọn bàn* tại mục "🗂️ Danh sách bàn" và chọn chế độ hô lệnh.',
    '4️⃣ Nhấn *"🚀 Bắt đầu ngay"* để theo dõi bàn. Bot sẽ gửi dự đoán tự động mỗi phiên mới.',
    '5️⃣ Dùng các nút *⏹️ Ngưng lệnh*, *🔄 Đổi bàn*, *🏠 Menu chính* để điều khiển nhanh.',
    '6️⃣ Khi cần nạp thêm xu, dùng nút "🔑 Nhập key" hoặc liên hệ admin.',
    '',
    '💬 *Hỗ trợ*: @hotrocaitoolai2025',
  ].join('\n');

  await bot.sendMessage(chatId, guideMessage, {
    parse_mode: 'Markdown',
    reply_markup: MAIN_MENU_KEYBOARD,
  });
};

