// Service quản lý users cho admin
const User = require('../../models/User');

const FIND_USER_HISTORY_LIMIT = Number(process.env.FIND_USER_HISTORY_LIMIT) || 5;

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function findUserByIdentifier(identifier) {
  const trimmed = identifier?.trim();
  if (!trimmed) {
    return null;
  }

  const queries = [];
  
  // Try chatId
  if (/^\d+$/.test(trimmed)) {
    const chatId = Number(trimmed);
    queries.push({ chatId });
  }

  // Try phone
  const sanitizedPhone = trimmed.replace(/\s+/g, '');
  if (/^\+?\d{9,15}$/.test(sanitizedPhone)) {
    queries.push({ phone: sanitizedPhone });
  }

  // Try username
  const usernameCandidate = trimmed.replace(/^@/, '');
  if (usernameCandidate) {
    const regex = new RegExp(`^${escapeRegExp(usernameCandidate)}$`, 'i');
    queries.push({ username: regex });
  }

  if (queries.length === 0) {
    queries.push({ phone: sanitizedPhone });
  }

  for (const query of queries) {
    const user = await User.findOne(query).lean();
    if (user) {
      return user;
    }
  }

  return null;
}

async function getUserHistory(telegramId) {
  const ActivationCode = require('../../models/ActivationCode');
  return await ActivationCode.find({ usedBy: telegramId })
    .sort({ updatedAt: -1 })
    .limit(FIND_USER_HISTORY_LIMIT)
    .lean();
}

async function getAllUsers() {
  return await User.find(
    { chatId: { $exists: true, $ne: null } },
    { chatId: 1, balance: 1, createdAt: 1 }
  )
    .sort({ createdAt: 1 })
    .lean();
}

async function updateUserBalance(chatId, balance) {
  const chatIdValue = Number.isNaN(Number(chatId)) ? chatId : Number(chatId);
  
  const updatedUser = await User.findOneAndUpdate(
    { chatId: chatIdValue },
    { balance },
    {
      new: true,
      projection: { chatId: 1, balance: 1 },
    }
  ).lean();

  return updatedUser;
}

async function deleteUserAccount(chatId) {
  const chatIdValue = Number.isNaN(Number(chatId)) ? chatId : Number(chatId);
  
  const deleted = await User.findOneAndDelete(
    { chatId: chatIdValue },
    { projection: { chatId: 1 } }
  ).lean();

  return deleted;
}

async function toggleUserSuspension(telegramId, suspend) {
  const user = await User.findOneAndUpdate(
    { telegramId },
    { isSuspended: suspend },
    { new: true }
  ).lean();

  return user;
}

module.exports = {
  findUserByIdentifier,
  getUserHistory,
  getAllUsers,
  updateUserBalance,
  deleteUserAccount,
  toggleUserSuspension,
};

