// Handler cho /key và /list-key commands
const { createActivationKey, listActivationKeys } = require('../keyService');
const { parseBalanceArgument } = require('../utils/adminParsers');
const { formatKeyList, replyToCommand } = require('../utils/adminFormatters');
const logger = require('../../utils/logger');

async function handleKeyCommand(bot, msg) {
  const validation = parseBalanceArgument(msg.text);
  if (!validation.valid) {
    await replyToCommand(bot, msg, validation.message);
    return;
  }

  try {
    const key = await createActivationKey({
      balance: validation.balance,
      creatorId: msg.from.id,
      chatId: msg.chat.id,
    });

    await replyToCommand(
      bot,
      msg,
      `Đã tạo key ${key.code} với số dư ${key.balance}`
    );
  } catch (error) {
    logger.error('create_key_failed', { error: error.message });
    await replyToCommand(bot, msg, 'Không thể tạo key, vui lòng thử lại.');
  }
}

async function handleListKeyCommand(bot, msg) {
  try {
    const codes = await listActivationKeys({ limit: 20 });
    await replyToCommand(
      bot,
      msg,
      formatKeyList(codes),
      { disable_web_page_preview: true }
    );
  } catch (error) {
    logger.error('list_key_failed', { error: error.message });
    await replyToCommand(bot, msg, 'Không thể lấy danh sách key.');
  }
}

module.exports = {
  handleKeyCommand,
  handleListKeyCommand,
};

