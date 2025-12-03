// Format functions cho admin responses

function formatDate(value) {
  if (!value) {
    return 'N/A';
  }
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return 'N/A';
  }
  return date.toLocaleString('vi-VN', { hour12: false });
}

function formatKeyList(codes) {
  if (!codes.length) {
    return 'Chưa có key nào.';
  }

  const rows = codes.map((codeDoc) => {
    const status = codeDoc.isUsed
      ? `✅ ${codeDoc.usedByUser?.phone || codeDoc.usedBy}`
      : '🕒 CHƯA DÙNG';
    return `| ${codeDoc.code} | ${codeDoc.balance} | ${status} `;
  });

  return [
    '| Mã key   | Số dư   | Trạng thái |',
    ...rows,
  ].join('\n');
}

function formatHistoryEntries(entries) {
  if (!entries.length) {
    return '  - Chưa từng kích hoạt/nạp.';
  }

  return entries
    .map((entry, index) => {
      const usedTime = formatDate(entry.updatedAt || entry.createdAt);
      return `  ${index + 1}. ${entry.code} • ${entry.balance} xu • ${usedTime}`;
    })
    .join('\n');
}

function formatUserDetails(user, history) {
  const usernameLabel = user.username ? `@${user.username}` : 'Không có';
  const phoneLabel = user.phone || 'Chưa liên kết';
  const callModeLabel =
    user.callMode === 'auto' ? 'Hô tự động' : user.callMode === 'manual' ? 'Hô thủ công' : 'Chưa chọn';

  return [
    '👤 Thông tin người dùng',
    `• Telegram ID: ${user.telegramId}`,
    `• Chat ID: ${user.chatId}`,
    `• Username: ${usernameLabel}`,
    `• Phone: ${phoneLabel}`,
    `• Đã kích hoạt: ${user.isActivated ? '✅ Có' : '❌ Chưa'}`,
    `• Trạng thái: ${user.isSuspended ? '⛔ Đang bị khóa tạm' : '✅ Đang hoạt động'}`,
    `• Số dư: ${user.balance} xu`,
    `• Chế độ hô lệnh: ${callModeLabel}`,
    `• Tạo lúc: ${formatDate(user.createdAt)}`,
    `• Cập nhật: ${formatDate(user.updatedAt)}`,
    '',
    '🧾 Lịch sử kích hoạt/nạp gần nhất:',
    formatHistoryEntries(history),
  ].join('\n');
}

function buildSuspendKeyboard(user) {
  const action = user.isSuspended ? 'resume' : 'suspend';
  const label = user.isSuspended ? '🔓 Mở khóa' : '⛔ Khóa tạm';
  return [
    [
      {
        text: label,
        callback_data: `FINDUSER_TOGGLE:${user.telegramId}:${action}`,
      },
    ],
  ];
}

function formatUserSummaryList(users) {
  if (!users.length) {
    return 'Chưa có người dùng nào.';
  }

  const header = 'STT | Chat ID | Số dư | Ngày tạo';
  const rows = users.map((user, index) => {
    const chatId = user.chatId || 'N/A';
    const balance = user.balance ?? 0;
    const createdAt = formatDate(user.createdAt);
    return `${index + 1} | ${chatId} | ${balance} | ${createdAt}`;
  });

  return [header, ...rows].join('\n');
}

function replyToCommand(bot, msg, text, options = {}) {
  return bot.sendMessage(
    msg.chat.id,
    text,
    { reply_to_message_id: msg.message_id, ...options }
  );
}

module.exports = {
  formatDate,
  formatKeyList,
  formatHistoryEntries,
  formatUserDetails,
  buildSuspendKeyboard,
  formatUserSummaryList,
  replyToCommand,
};

