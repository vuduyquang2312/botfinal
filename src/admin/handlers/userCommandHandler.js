// Handler cho /finduser, /editbalance, /deleteaccount, /anlus
const { 
  findUserByIdentifier, 
  getUserHistory, 
  getAllUsers,
  updateUserBalance,
  deleteUserAccount,
} = require('../services/userManagementService');
const { parseEditBalanceArguments, parseDeleteAccountArguments } = require('../utils/adminParsers');
const { 
  formatUserDetails, 
  buildSuspendKeyboard, 
  formatUserSummaryList, 
  replyToCommand 
} = require('../utils/adminFormatters');
const logger = require('../../utils/logger');

async function handleFindUserCommand(bot, msg) {
  const identifier = msg.text.replace(/^\/finduser/i, '').trim();
  if (!identifier) {
    await replyToCommand(bot, msg, 'Cú pháp: /finduser <phone|chatId|username>');
    return;
  }

  try {
    const user = await findUserByIdentifier(identifier);
    if (!user) {
      await replyToCommand(bot, msg, '❌ Không tìm thấy người dùng phù hợp.');
      return;
    }

    const history = await getUserHistory(user.telegramId);

    await bot.sendMessage(
      msg.chat.id,
      formatUserDetails(user, history),
      {
        reply_to_message_id: msg.message_id,
        reply_markup: { inline_keyboard: buildSuspendKeyboard(user) },
      }
    );
  } catch (error) {
    logger.error('find_user_failed', { identifier, error: error.message });
    await replyToCommand(bot, msg, '❌ Không thể tìm người dùng. Vui lòng thử lại.');
  }
}

async function handleEditBalanceCommand(bot, msg) {
  const parsed = parseEditBalanceArguments(msg.text);
  if (!parsed.valid) {
    await replyToCommand(bot, msg, parsed.message);
    return;
  }

  try {
    const updatedUser = await updateUserBalance(parsed.chatId, parsed.balance);

    if (!updatedUser) {
      await replyToCommand(bot, msg, `❌ Không tìm thấy người dùng với chatId ${parsed.chatId}.`);
      return;
    }

    await replyToCommand(bot, msg, `✅ Đã cập nhật số dư chatId ${parsed.chatId} thành ${parsed.balance}.`);
  } catch (error) {
    logger.error('edit_balance_failed', { chatId: parsed.chatId, error: error.message });
    await replyToCommand(bot, msg, '❌ Không thể cập nhật số dư. Vui lòng thử lại.');
  }
}

async function handleDeleteAccountCommand(bot, msg) {
  const parsed = parseDeleteAccountArguments(msg.text);
  if (!parsed.valid) {
    await replyToCommand(bot, msg, parsed.message);
    return;
  }

  try {
    const deleted = await deleteUserAccount(parsed.chatId);
    if (!deleted) {
      await replyToCommand(bot, msg, `❌ Không tìm thấy người dùng với chatId ${parsed.chatId}.`);
      return;
    }

    await replyToCommand(bot, msg, `🗑️ Đã xóa tài khoản chatId ${parsed.chatId}.`);
  } catch (error) {
    logger.error('delete_account_failed', { chatId: parsed.chatId, error: error.message });
    await replyToCommand(bot, msg, '❌ Không thể xóa tài khoản. Vui lòng thử lại.');
  }
}

async function handleAnlusCommand(bot, msg) {
  try {
    const users = await getAllUsers();

    if (!users.length) {
      await replyToCommand(bot, msg, 'Chưa có người dùng nào.');
      return;
    }

    const MAX_PREVIEW = 50;
    const previewUsers = users.slice(0, MAX_PREVIEW);
    const previewText = formatUserSummaryList(previewUsers);

    const parts = [
      `📊 Thống kê người dùng:`,
      `• Tổng số người dùng: ${users.length}`,
      '',
      previewText,
    ];

    if (users.length > MAX_PREVIEW) {
      parts.push(
        '',
        `Hiển thị ${MAX_PREVIEW} người dùng đầu tiên.`,
        `Nhấn nút bên dưới để tải toàn bộ danh sách (file CSV).`
      );
    }

    await bot.sendMessage(msg.chat.id, parts.join('\n'), {
      reply_to_message_id: msg.message_id,
      reply_markup:
        users.length > MAX_PREVIEW
          ? {
              inline_keyboard: [
                [
                  {
                    text: '📄 Xem toàn bộ người dùng',
                    callback_data: 'ANLUS_EXPORT_ALL',
                  },
                ],
              ],
            }
          : undefined,
    });
  } catch (error) {
    logger.error('anlus_failed', { error: error.message });
    await replyToCommand(bot, msg, '❌ Không thể thống kê người dùng. Vui lòng thử lại.');
  }
}

module.exports = {
  handleFindUserCommand,
  handleEditBalanceCommand,
  handleDeleteAccountCommand,
  handleAnlusCommand,
};

