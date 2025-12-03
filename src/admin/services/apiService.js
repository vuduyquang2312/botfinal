// Service gọi API bên ngoài (check user, add/sub coins)
const AdAdminAccount = require('../../models/AdAdminAccount');
const logger = require('../../utils/logger');

let fetchFn = global.fetch;
if (!fetchFn) {
  fetchFn = (...args) => import('node-fetch').then(({ default: nodeFetch }) => nodeFetch(...args));
}

const BASE_URL = 'https://api.toolbcr79.com';

async function getAnyAdminToken() {
  const admin = await AdAdminAccount.findOne({ token: { $exists: true, $ne: '' } })
    .sort({ updatedAt: -1 })
    .lean();
  return admin?.token || null;
}

async function checkUserByCharacterName(characterName) {
  const token = await getAnyAdminToken();
  if (!token) {
    throw new Error('Chưa có token admin. Vui lòng dùng /loginad để đăng nhập trước.');
  }

  const url = `${BASE_URL}/users`;
  
  const response = await fetchFn(url, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
  });

  let data = [];
  try {
    data = await response.json();
  } catch (error) {
    // ignore parse error
  }

  if (!response.ok) {
    const message = (data && data.message) || 'Không thể lấy danh sách user từ API.';
    throw new Error(message);
  }

  if (!Array.isArray(data)) {
    throw new Error('Dữ liệu trả về không hợp lệ từ API /users.');
  }

  const matchedUsers = data.filter(
    (item) => typeof item.username === 'string' && item.username.toLowerCase() === characterName.toLowerCase()
  );

  if (!matchedUsers.length) {
    return null;
  }

  return matchedUsers[0];
}

async function addCoinsToUser(userId, amount) {
  const token = await getAnyAdminToken();
  if (!token) {
    throw new Error('Chưa có token AD. Vui lòng dùng /loginad để đăng nhập trước.');
  }

  const url = `${BASE_URL}/users/${userId}/add-coins`;

  const response = await fetchFn(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ amount: Math.floor(amount) }),
  });

  let data = {};
  try {
    data = await response.json();
  } catch (error) {
    // ignore parse error
  }

  if (!response.ok) {
    const message = data?.message || 'Không thể cộng xu.';
    throw new Error(message);
  }

  return data;
}

async function subtractCoinsFromUser(userId, amount) {
  const token = await getAnyAdminToken();
  if (!token) {
    throw new Error('Chưa có token AD. Vui lòng dùng /loginad để đăng nhập trước.');
  }

  const url = `${BASE_URL}/users/${userId}/subtract-coins`;

  const response = await fetchFn(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ amount: Math.floor(amount) }),
  });

  let data = {};
  try {
    data = await response.json();
  } catch (error) {
    // ignore parse error
  }

  if (!response.ok) {
    const message = data?.message || 'Không thể trừ xu.';
    throw new Error(message);
  }

  return data;
}

module.exports = {
  getAnyAdminToken,
  checkUserByCharacterName,
  addCoinsToUser,
  subtractCoinsFromUser,
};

