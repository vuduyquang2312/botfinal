const AdminAccount = require('../models/AdminAccount');

const LOGIN_URL = 'https://api.toolbcr79.com/auth/login';
const REFRESH_INTERVAL_MS = 10 * 60 * 1000;

let fetchFn = global.fetch;
if (!fetchFn) {
  fetchFn = (...args) => import('node-fetch').then(({ default: nodeFetch }) => nodeFetch(...args));
}

async function requestToken({ username, password }) {
  const response = await fetchFn(LOGIN_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ username, password }),
  });

  let data = {};
  
  try {
    data = await response.json();
  } catch (error) {
    // bỏ qua lỗi parse JSON, data giữ nguyên rỗng
  }
  const tokenValue = data?.access_token || data?.token;

  if (!response.ok || !tokenValue) {
    const message = data?.message || 'Đăng nhập thất bại.';
    throw new Error(message);
  }

  return { token: tokenValue };
}

async function saveAdminAccount({ username, password, token }) {
  await AdminAccount.findOneAndUpdate(
    { username },
    { username, password, token },
    { upsert: true, new: true }
  );
}

async function handleManualLogin({ bot, chatId, username, password }) {
  try {
    const data = await requestToken({ username, password });
    await saveAdminAccount({ username, password, token: data.token });

    await bot.sendMessage(
      chatId,
      `✅ Đăng nhập thành công cho tài khoản ${username}. Token đã được lưu.`
    );
  } catch (error) {
    console.error('Đăng nhập admin thất bại:', error.message);
    await bot.sendMessage(
      chatId,
      `❌ Không thể đăng nhập: ${error.message || 'Lỗi không xác định.'}`
    );
  }
}

async function refreshAllTokens() {
  const accounts = await AdminAccount.find({});
  if (!accounts.length) {
    return;
  }

  await Promise.all(
    accounts.map(async (account) => {
      try {
        const data = await requestToken({
          username: account.username,
          password: account.password,
        });
        account.token = data.token;
        await account.save();
        console.log(`🔄 Refresh token thành công cho ${account.username}`);
      } catch (error) {
        console.error(
          `⚠️  Refresh token thất bại cho ${account.username}: ${error.message}`
        );
      }
    })
  );
}

let refreshInterval;

function startTokenRefreshLoop() {
  if (refreshInterval) {
    return;
  }

  refreshInterval = setInterval(() => {
    refreshAllTokens().catch((error) => {
      console.error('Lỗi refresh token định kỳ:', error);
    });
  }, REFRESH_INTERVAL_MS);

  // chạy refresh ngay khi khởi động
  refreshAllTokens().catch((error) => {
    console.error('Lỗi refresh token lần đầu:', error);
  });
}

module.exports = {
  handleManualLogin,
  startTokenRefreshLoop,
};

