const AdminAccount = require('../../models/AdminAccount');
const { MAIN_MENU_KEYBOARD } = require('../utils/keyboards');

const TABLE_API_URL = 'https://tool.toolbcr79.com/predict/get-all-table';

let fetchFn = global.fetch;
if (!fetchFn) {
  fetchFn = (...args) => import('node-fetch').then(({ default: nodeFetch }) => nodeFetch(...args));
}


function buildTableKeyboard(list) {
  if (!list.length) {
    return MAIN_MENU_KEYBOARD;
  }

  const labels = list.map((table, index) => {
    const name = table?.tableName || table?.name || `#${index + 1}`;
    return `Bàn ${name}`;
  });

  const rows = [];
  for (let i = 0; i < labels.length; i += 3) {
    rows.push(labels.slice(i, i + 3));
  }

  return {
    keyboard: rows,
    resize_keyboard: true,
  };
}

async function fetchTables(token) {
  const response = await fetchFn(TABLE_API_URL, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  });

  let data;
  try {
    data = await response.json();
  } catch (error) {
    data = null;
  }

  if (!response.ok) {
    const message = data?.message || 'Không thể lấy danh sách bàn.';
    throw new Error(message);
  }

  if (Array.isArray(data)) {
    return data;
  }

  if (Array.isArray(data?.data)) {
    return data.data;
  }

  if (Array.isArray(data?.tables)) {
    return data.tables;
  }

  return [];
}

module.exports = async function tableListHandler({ bot, msg }) {
  const chatId = msg.chat.id;

  const adminAccount = await AdminAccount.findOne({ token: { $ne: '' } })
    .sort({ updatedAt: -1 })
    .lean();

  if (!adminAccount) {
    await bot.sendMessage(
      chatId,
      '❗️ Chưa có token admin. Vui lòng yêu cầu admin chạy lệnh /login trong nhóm quản trị.'
    );
    return;
  }

  try {
    const tables = await fetchTables(adminAccount.token);

    const keyboard = buildTableKeyboard(tables);

    await bot.sendMessage(chatId, '💬 Vui lòng chọn bàn bằng cách chạm vào nút bên dưới.', {
      reply_markup: keyboard,
    });
  } catch (error) {
    console.error('Không thể lấy danh sách bàn:', error);
    await bot.sendMessage(chatId, `⚠️ Không thể lấy danh sách bàn: ${error.message}`);
  }
};

