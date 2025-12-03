// Handler xử lý mời bạn bè
const User = require('../../models/User');

const BOT_INVITE_URL = process.env.BOT_INVITE_URL;

module.exports = async function inviteFriendHandler({ bot, msg }) {
  const inviterChatId = msg.chat.id;
  const inviterTelegramId = msg.from.id;
  const inviteUrl = `${BOT_INVITE_URL}?start=${inviterChatId}`;

  // Lấy thông tin người dùng hiện tại
  const currentUser = await User.findOne({ telegramId: inviterTelegramId }).lean();
  const balance = currentUser?.balance || 0;
  const referralBalance = currentUser?.referralBalance || 0;

  // Lấy danh sách user đã được bạn giới thiệu
  const referredUsers = await User.find(
    { referrerTelegramId: inviterTelegramId },
    { username: 1, telegramId: 1, isActivated: 1, createdAt: 1 }
  )
    .sort({ createdAt: -1 })
    .lean();

  const headerText = [
    '💥 *MỜI BẠN BÈ CÙNG SỬ DỤNG BOT AI*',
    '',
    `💎 *Số dư xu: ${balance.toLocaleString()} xu*`,
    `💰 *Số dư rút tiền: ${referralBalance.toLocaleString()} VNĐ*`,
    '',
    '🔗 *Link giới thiệu của bạn* (chạm để copy):',
    `\`${inviteUrl}\``,
    '',
    '🎁 *Cơ chế thưởng:*',
    '• Bạn bè đăng ký qua link: 3.000 VNĐ',
    '• Bạn bè kích hoạt tài khoản: 5.000 VNĐ',
    '• Tổng/người: *8.000 VNĐ*',
    '',
    '👉 Chia sẻ nhanh bằng nút bên dưới.',
  ].join('\n');

  let statsText = '\n\n📊 *Thống kê giới thiệu*\n';
  if (!referredUsers.length) {
    statsText += '- Bạn chưa giới thiệu được người dùng nào.\n';
  } else {
    const activatedCount = referredUsers.filter(u => u.isActivated).length;
    const pendingCount = referredUsers.length - activatedCount;

    const activatedXu = activatedCount * 8000;
    const activatedVnd = activatedCount * 8000;
    const pendingXu = pendingCount * 3000;
    const pendingVnd = pendingCount * 3000;

    statsText += `- Tổng lượt giới thiệu: *${referredUsers.length}*\n`;
    statsText += `- Đã kích hoạt: *${activatedCount}* (${activatedXu.toLocaleString()} xu + ${activatedVnd.toLocaleString()} VNĐ)\n`;
    statsText += `- Chưa kích hoạt: *${pendingCount}* (${pendingXu.toLocaleString()} xu + ${pendingVnd.toLocaleString()} VNĐ)\n\n`;

    const top5 = referredUsers.slice(0, 5);
    top5.forEach((u, index) => {
      const name = u.username ? `@${u.username}` : `ID ${u.telegramId}`;
      const status = u.isActivated ? '✅ đã kích hoạt' : '⏳ chưa kích hoạt';
      statsText += `  ${index + 1}. ${name} - ${status}\n`;
    });
    if (referredUsers.length > 5) {
      statsText += `  ... và ${referredUsers.length - 5} người khác.\n`;
    }

    if (pendingCount > 0) {
      statsText += '\n💡 *Lưu ý:* Khuyến khích bạn bè kích hoạt để nhận thêm thưởng!';
    }
  }

  await bot.sendMessage(msg.chat.id, `${headerText}${statsText}`, {
    parse_mode: 'Markdown',
    reply_markup: {
      inline_keyboard: [
        [
          {
            text: '📋 Copy link mời',
            callback_data: 'COPY_INVITE_LINK',
          },
        ],
        [
          {
            text: '💸 Rút tiền',
            url: 'https://t.me/hotrocaitoolai2025',
          },
        ],
      ],
    },
  });
};

