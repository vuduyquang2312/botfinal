const ActivationCode = require('../models/ActivationCode');
const User = require('../models/User');

const CODE_LENGTH = 7;
const CODE_CHARSET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

function generateRandomCode() {
  let result = '';
  for (let i = 0; i < CODE_LENGTH; i += 1) {
    const randomIndex = Math.floor(Math.random() * CODE_CHARSET.length);
    result += CODE_CHARSET[randomIndex];
  }
  return result;
}

async function createActivationKey({ balance, creatorId, chatId }) {
  let codeValue = generateRandomCode();

  // đảm bảo không bị trùng
  // bỏ qua cảnh báo eslint vì cố tình dùng vòng lặp vô hạn
  // eslint-disable-next-line no-constant-condition
  while (await ActivationCode.exists({ code: codeValue })) {
    codeValue = generateRandomCode();
  }

  const activationCode = await ActivationCode.create({
    code: codeValue,
    balance,
    createdBy: creatorId,
    createdInChat: chatId,
  });

  return activationCode;
}

async function listActivationKeys({ limit = 20 } = {}) {
  const codes = await ActivationCode.find({})
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();

  const usedByIds = codes.filter((code) => code.usedBy).map((code) => code.usedBy);

  let userMap = {};
  if (usedByIds.length) {
    const users = await User.find({ telegramId: { $in: usedByIds } }).lean();
    userMap = users.reduce((acc, user) => {
      acc[user.telegramId] = user;
      return acc;
    }, {});
  }

  return codes.map((code) => ({
    ...code,
    usedByUser: code.usedBy ? userMap[code.usedBy] || null : null,
  }));
}

module.exports = {
  createActivationKey,
  listActivationKeys,
};

