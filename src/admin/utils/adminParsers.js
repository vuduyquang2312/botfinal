// Parse các command arguments cho admin commands

function parseBalanceArgument(text) {
  const parts = text.trim().split(/\s+/);
  if (parts.length < 2) {
    return { valid: false, message: 'Vui lòng dùng cú pháp /key <số tiền>.' };
  }

  const balance = Number(parts[1]);
  if (Number.isNaN(balance) || balance <= 0) {
    return { valid: false, message: 'Số tiền không hợp lệ. Ví dụ: /key 500000.' };
  }

  return { valid: true, balance: Math.floor(balance) };
}

function parseSendArguments(text) {
  const payload = text.replace(/^\/send/i, '').trim();
  if (!payload) {
    return { valid: false, message: 'Cú pháp: /send <chatId|all> <nội dung>' };
  }

  const firstSpace = payload.indexOf(' ');
  if (firstSpace === -1) {
    return { valid: false, message: 'Vui lòng nhập nội dung tin nhắn.' };
  }

  const target = payload.slice(0, firstSpace).trim();
  const content = payload.slice(firstSpace + 1).trim();

  if (!target) {
    return { valid: false, message: 'Vui lòng nhập chatId hoặc "all".' };
  }

  if (!content) {
    return { valid: false, message: 'Vui lòng nhập nội dung tin nhắn.' };
  }

  return { valid: true, target, content };
}

function parseEditBalanceArguments(text) {
  const payload = text.replace(/^\/editbalance/i, '').trim();
  if (!payload) {
    return { valid: false, message: 'Cú pháp: /editBalance <chatId> <số dư mới>' };
  }

  const parts = payload.split(/\s+/);
  if (parts.length < 2) {
    return { valid: false, message: 'Vui lòng nhập đủ chatId và số dư mới.' };
  }

  const chatId = parts[0].trim();
  const balanceValue = Number(parts[1]);

  if (!chatId) {
    return { valid: false, message: 'ChatId không hợp lệ.' };
  }

  if (Number.isNaN(balanceValue) || balanceValue < 0) {
    return { valid: false, message: 'Số dư phải là số không âm.' };
  }

  return { valid: true, chatId, balance: Math.floor(balanceValue) };
}

function parseDeleteAccountArguments(text) {
  const payload = text.replace(/^\/deleteaccount/i, '').trim();
  if (!payload) {
    return { valid: false, message: 'Cú pháp: /deleteAccount <chatId>' };
  }

  return { valid: true, chatId: payload.split(/\s+/)[0] };
}

function parseLoginArguments(text) {
  const payload = text.replace(/^\/login/i, '').trim();
  if (!payload) {
    return { valid: false, message: 'Cú pháp: /login <username> && <password>' };
  }

  let username;
  let password;

  if (payload.includes('&&')) {
    [username, password] = payload.split(/\s*&&\s*/);
  } else {
    const parts = payload.split(/\s+/);
    username = parts[0];
    password = parts[1];
  }

  if (!username || !password) {
    return { valid: false, message: 'Cú pháp: /login <username> && <password>' };
  }

  return { valid: true, username, password };
}

function parseLoginAdArguments(text) {
  const payload = text.replace(/^\/loginad/i, '').trim();
  if (!payload) {
    return { valid: false, message: 'Cú pháp: /loginad <username> && <password>' };
  }

  let username;
  let password;

  if (payload.includes('&&')) {
    [username, password] = payload.split(/\s*&&\s*/);
  } else {
    const parts = payload.split(/\s+/);
    username = parts[0];
    password = parts[1];
  }

  if (!username || !password) {
    return { valid: false, message: 'Cú pháp: /loginad <username> && <password>' };
  }

  return { valid: true, username, password };
}

module.exports = {
  parseBalanceArgument,
  parseSendArguments,
  parseEditBalanceArguments,
  parseDeleteAccountArguments,
  parseLoginArguments,
  parseLoginAdArguments,
};

