// Handler xử lý callback queries từ admin
const { getAllUsers, getUserHistory, toggleUserSuspension } = require('../services/userManagementService');
const { formatDate, formatUserDetails, buildSuspendKeyboard } = require('../utils/adminFormatters');
const { pendingAddCoins, pendingSubCoins } = require('./apiCommandHandler');
const logger = require('../../utils/logger');

async function handleAnlusExportCallback(bot, query, adminChatId) {
  if (!query.message || !isFromAdminChat(query.message, adminChatId)) {
    await bot.answerCallbackQuery(query.id, { text: 'Bạn không có quyền.', show_alert: true });
    return;
  }

  try {
    const users = await getAllUsers();

    if (!users.length) {
      await bot.answerCallbackQuery(query.id, { text: 'Không có người dùng nào.', show_alert: true });
      return;
    }

    const header = 'STT,Chat ID,Số dư,Ngày tạo';
    const rows = users.map((user, index) => {
      const chatId = user.chatId || '';
      const balance = user.balance ?? 0;
      const createdAt = formatDate(user.createdAt);
      return `${index + 1},${chatId},${balance},${createdAt}`;
    });
    const csv = [header, ...rows].join('\n');

    await bot.sendDocument(
      query.message.chat.id,
      Buffer.from(csv, 'utf-8'),
      {
        caption: `📄 Danh sách toàn bộ người dùng (tổng: ${users.length}).`,
      },
      {
        filename: 'users.csv',
        contentType: 'text/csv',
      }
    );

    await bot.answerCallbackQuery(query.id, { text: 'Đã gửi file danh sách người dùng.' });
  } catch (error) {
    logger.error('anlus_export_all_failed', { error: error.message });
    await bot.answerCallbackQuery(query.id, { text: '❌ Không thể lấy danh sách người dùng.', show_alert: true });
  }
}

async function handleCheckAddCoinsCallback(bot, query, adminChatId) {
  if (!query.message || !isFromAdminChat(query.message, adminChatId)) {
    await bot.answerCallbackQuery(query.id, { text: 'Bạn không có quyền.', show_alert: true });
    return;
  }

  const [, userId] = query.data.split(':');
  if (!userId) {
    await bot.answerCallbackQuery(query.id, { text: 'Dữ liệu không hợp lệ.', show_alert: true });
    return;
  }

  pendingAddCoins.set(query.message.chat.id, { userId });

  await bot.answerCallbackQuery(query.id, {
    text: 'Nhập số xu bằng lệnh /addcoins <số_xu>.',
    show_alert: true,
  });

  await bot.sendMessage(
    query.message.chat.id,
    [
      '💰 Bạn đã chọn Cộng Xu cho user này.',
      'Vui lòng nhập số xu muốn cộng bằng lệnh:',
      '/addcoins <số_xu>',
      'Ví dụ: /addcoins 10',
      '',
      'Gõ /canceladd để hủy thao tác cộng xu hiện tại.',
    ].join('\n')
  );
}

async function handleCheckEditCoinsCallback(bot, query, adminChatId) {
  if (!query.message || !isFromAdminChat(query.message, adminChatId)) {
    await bot.answerCallbackQuery(query.id, { text: 'Bạn không có quyền.', show_alert: true });
    return;
  }

  const [, userId] = query.data.split(':');
  if (!userId) {
    await bot.answerCallbackQuery(query.id, { text: 'Dữ liệu không hợp lệ.', show_alert: true });
    return;
  }

  pendingSubCoins.set(query.message.chat.id, { userId });

  await bot.answerCallbackQuery(query.id, {
    text: 'Nhập số xu cần trừ bằng lệnh /subcoins <số_xu>.',
    show_alert: true,
  });

  await bot.sendMessage(
    query.message.chat.id,
    [
      '💸 Bạn đã chọn Trừ Xu cho user này.',
      'Vui lòng nhập số xu muốn trừ bằng lệnh:',
      '/subcoins <số_xu>',
      'Ví dụ: /subcoins 10',
      '',
      'Gõ /cancelsub để hủy thao tác trừ xu hiện tại.',
    ].join('\n')
  );
}

async function handleFindUserToggleCallback(bot, query, adminChatId) {
  if (!query.message || !isFromAdminChat(query.message, adminChatId)) {
    await bot.answerCallbackQuery(query.id, { text: 'Bạn không có quyền.', show_alert: true });
    return;
  }

  const [, telegramIdStr, action] = query.data.split(':');
  const telegramId = Number(telegramIdStr);
  if (!telegramId || !['suspend', 'resume'].includes(action)) {
    await bot.answerCallbackQuery(query.id, { text: 'Dữ liệu không hợp lệ.', show_alert: true });
    return;
  }

  try {
    const user = await toggleUserSuspension(telegramId, action === 'suspend');

    if (!user) {
      await bot.answerCallbackQuery(query.id, { text: 'Không tìm thấy người dùng.', show_alert: true });
      return;
    }

    const history = await getUserHistory(telegramId);

    await bot.editMessageText(
      formatUserDetails(user, history),
      {
        chat_id: query.message.chat.id,
        message_id: query.message.message_id,
        reply_markup: { inline_keyboard: buildSuspendKeyboard(user) },
      }
    );

    await bot.answerCallbackQuery(query.id, {
      text: action === 'suspend' ? 'Đã khóa tạm người dùng.' : 'Đã mở khóa người dùng.',
    });
  } catch (error) {
    logger.error('toggle_suspend_failed', { telegramId, error: error.message });
    await bot.answerCallbackQuery(query.id, { text: '❌ Có lỗi xảy ra.', show_alert: true });
  }
}

function isFromAdminChat(msg, adminChatId) {
  if (!adminChatId) return false;
  return String(msg.chat.id) === String(adminChatId);
}

module.exports = async function handleAdminCallback(bot, query, adminChatId) {
  if (!query?.data) return;

  const data = query.data;

  if (data === 'ANLUS_EXPORT_ALL') {
    await handleAnlusExportCallback(bot, query, adminChatId);
    return;
  }

  if (data.startsWith('CHECK_ADD_COINS:')) {
    await handleCheckAddCoinsCallback(bot, query, adminChatId);
    return;
  }

  if (data.startsWith('CHECK_EDIT_COINS:')) {
    await handleCheckEditCoinsCallback(bot, query, adminChatId);
    return;
  }

  if (data.startsWith('FINDUSER_TOGGLE:')) {
    await handleFindUserToggleCallback(bot, query, adminChatId);
    return;
  }
};

