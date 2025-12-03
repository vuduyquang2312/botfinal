const { config } = require('dotenv');

config();

const requiredKeys = ['BOT_TOKEN', 'MONGO_URI', 'CHATID_ADMIN'];

module.exports = function loadConfig() {
  requiredKeys.forEach((key) => {
    if (!process.env[key]) {
      throw new Error(`Thiếu biến môi trường bắt buộc: ${key}`);
    }
  });

  return {
    telegramToken: process.env.BOT_TOKEN,
    mongoUri: process.env.MONGO_URI,
    adminChatId: process.env.CHATID_ADMIN,
    pollingOptions: {
      polling: true,
    },
  };
};

