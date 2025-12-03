// Handler cho /check, /addcoins, /subcoins commands
const { checkUserByCharacterName, addCoinsToUser, subtractCoinsFromUser } = require('../services/apiService');
const { replyToCommand } = require('../utils/adminFormatters');
const logger = require('../../utils/logger');

const pendingAddCoins = new Map();
const pendingSubCoins = new Map();

async function handleCheckCommand(bot, msg) {
  const payload = msg.text.replace(/^\/check/i, '').trim();
  if (!payload) {
    await replyToCommand(bot, msg, 'Cú pháp: /check <tên nhân vật>');
    return;
  }

  const characterName = payload.split(/\s+/)[0];

  try {
    const user = await checkUserByCharacterName(characterName);
    
    if (!user) {
      await replyToCommand(bot, msg, `❌ Không tìm thấy nhân vật với tên: ${characterName}`);
      return;
    }

    const infoLines = [
      '👤 Thông tin nhân vật từ API:',
      `• Username: ${user.username}`,
      `• Phone: ${user.phone || 'N/A'}`,
      `• Coins: ${user.coins ?? 0}`,
      `• Role: ${user.role || 'N/A'}`,
    ].join('\n');

    await bot.sendMessage(msg.chat.id, infoLines, {
      reply_to_message_id: msg.message_id,
      reply_markup: {
        inline_keyboard: [
          [
            { text: '➕ Cộng Xu', callback_data: `CHECK_ADD_COINS:${user._id}` },
            { text: '✏️ Sửa Xu', callback_data: `CHECK_EDIT_COINS:${user._id}` },
          ],
        ],
      },
    });
  } catch (error) {
    logger.error('check_character_failed', { error: error.message });
    await replyToCommand(
      bot,
      msg,
      `❌ Không thể kiểm tra nhân vật. Lỗi: ${error.message || 'Không xác định.'}`
    );
  }
}

async function handleAddCoinsCommand(bot, msg) {
  const pending = pendingAddCoins.get(msg.chat.id);
  if (!pending) {
    await replyToCommand(
      bot,
      msg,
      '❗ Chưa có thao tác Cộng Xu nào đang chờ. Vui lòng dùng /check và bấm nút "Cộng Xu" trước.'
    );
    return;
  }

  const payload = msg.text.replace(/^\/addcoins/i, '').trim();
  if (!payload) {
    await replyToCommand(bot, msg, 'Cú pháp: /addcoins <số_xu>. Ví dụ: /addcoins 10');
    return;
  }

  const amount = Number(payload.split(/\s+/)[0]);
  if (!Number.isFinite(amount) || amount <= 0) {
    await replyToCommand(bot, msg, 'Số xu phải là số dương. Ví dụ: /addcoins 10');
    return;
  }

  try {
    const data = await addCoinsToUser(pending.userId, amount);
    pendingAddCoins.delete(msg.chat.id);

    const newCoins = data?.coins ?? 'không rõ';
    await replyToCommand(
      bot,
      msg,
      `✅ Đã cộng ${Math.floor(amount)} xu cho user.\nCoins mới: ${newCoins}`
    );
  } catch (error) {
    logger.error('addcoins_failed', { error: error.message });
    await replyToCommand(
      bot,
      msg,
      `❌ Không thể cộng xu: ${error.message || 'Lỗi không xác định.'}`
    );
  }
}

async function handleSubCoinsCommand(bot, msg) {
  const pending = pendingSubCoins.get(msg.chat.id);
  if (!pending) {
    await replyToCommand(
      bot,
      msg,
      '❗ Chưa có thao tác Trừ Xu nào đang chờ. Vui lòng dùng /check và bấm nút "Sửa Xu" trước.'
    );
    return;
  }

  const payload = msg.text.replace(/^\/subcoins/i, '').trim();
  if (!payload) {
    await replyToCommand(bot, msg, 'Cú pháp: /subcoins <số_xu>. Ví dụ: /subcoins 10');
    return;
  }

  const amount = Number(payload.split(/\s+/)[0]);
  if (!Number.isFinite(amount) || amount <= 0) {
    await replyToCommand(bot, msg, 'Số xu phải là số dương. Ví dụ: /subcoins 10');
    return;
  }

  try {
    const data = await subtractCoinsFromUser(pending.userId, amount);
    pendingSubCoins.delete(msg.chat.id);

    const newCoins = data?.coins ?? 'không rõ';
    await replyToCommand(
      bot,
      msg,
      `✅ Đã trừ ${Math.floor(amount)} xu của user.\nCoins mới: ${newCoins}`
    );
  } catch (error) {
    logger.error('subcoins_failed', { error: error.message });
    await replyToCommand(
      bot,
      msg,
      `❌ Không thể trừ xu: ${error.message || 'Lỗi không xác định.'}`
    );
  }
}

async function handleCancelAddCommand(bot, msg) {
  if (pendingAddCoins.has(msg.chat.id)) {
    pendingAddCoins.delete(msg.chat.id);
    await replyToCommand(bot, msg, '✅ Đã hủy thao tác Cộng Xu đang chờ.');
  } else {
    await replyToCommand(bot, msg, 'Hiện không có thao tác Cộng Xu nào cần hủy.');
  }
}

async function handleCancelSubCommand(bot, msg) {
  if (pendingSubCoins.has(msg.chat.id)) {
    pendingSubCoins.delete(msg.chat.id);
    await replyToCommand(bot, msg, '✅ Đã hủy thao tác Trừ Xu đang chờ.');
  } else {
    await replyToCommand(bot, msg, 'Hiện không có thao tác Trừ Xu nào cần hủy.');
  }
}

module.exports = {
  handleCheckCommand,
  handleAddCoinsCommand,
  handleSubCoinsCommand,
  handleCancelAddCommand,
  handleCancelSubCommand,
  pendingAddCoins,
  pendingSubCoins,
};

