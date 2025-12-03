// Handler cho /login và /loginad commands
const { handleManualLogin } = require('../loginManager');
const { parseLoginArguments, parseLoginAdArguments } = require('../utils/adminParsers');
const { replyToCommand } = require('../utils/adminFormatters');
const AdAdminAccount = require('../../models/AdAdminAccount');
const logger = require('../../utils/logger');

let fetchFn = global.fetch;
if (!fetchFn) {
  fetchFn = (...args) => import('node-fetch').then(({ default: nodeFetch }) => nodeFetch(...args));
}

async function handleLoginCommand(bot, msg) {
  const parsed = parseLoginArguments(msg.text);
  if (!parsed.valid) {
    await replyToCommand(bot, msg, parsed.message);
    return;
  }

  await handleManualLogin({
    bot,
    chatId: msg.chat.id,
    username: parsed.username,
    password: parsed.password,
  });
}

async function handleLoginAdCommand(bot, msg) {
  const parsed = parseLoginAdArguments(msg.text);
  if (!parsed.valid) {
    await replyToCommand(bot, msg, parsed.message);
    return;
  }

  const LOGIN_URL = 'https://api.toolbcr79.com/auth/login';

  try {
    const response = await fetchFn(LOGIN_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        username: parsed.username,
        password: parsed.password,
      }),
    });

    let data = {};
    try {
      data = await response.json();
    } catch (error) {
      // ignore JSON parse error
    }

    const tokenValue = data?.access_token || data?.token;
    if (!response.ok || !tokenValue) {
      const message = data?.message || 'Đăng nhập thất bại.';
      throw new Error(message);
    }

    await AdAdminAccount.findOneAndUpdate(
      { username: parsed.username },
      { username: parsed.username, password: parsed.password, token: tokenValue },
      { upsert: true, new: true }
    );

    await replyToCommand(
      bot,
      msg,
      `✅ Đăng nhập AD thành công cho tài khoản ${parsed.username}. Token đã được lưu.`
    );
  } catch (error) {
    logger.error('loginad_failed', { error: error.message });
    await replyToCommand(
      bot,
      msg,
      `❌ Không thể đăng nhập AD: ${error.message || 'Lỗi không xác định.'}`
    );
  }
}

module.exports = {
  handleLoginCommand,
  handleLoginAdCommand,
};

