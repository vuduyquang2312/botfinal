// Đăng ký các lệnh dành riêng cho admin
const { startTokenRefreshLoop } = require('./loginManager');
const { handleKeyCommand, handleListKeyCommand } = require('./handlers/keyCommandHandler');
const { handleLoginCommand, handleLoginAdCommand } = require('./handlers/loginCommandHandler');
const { 
  handleFindUserCommand, 
  handleEditBalanceCommand, 
  handleDeleteAccountCommand,
  handleAnlusCommand 
} = require('./handlers/userCommandHandler');
const { handleSendCommand } = require('./handlers/broadcastCommandHandler');
const { 
  handleCheckCommand, 
  handleAddCoinsCommand, 
  handleSubCoinsCommand,
  handleCancelAddCommand,
  handleCancelSubCommand 
} = require('./handlers/apiCommandHandler');
const handleAdminCallback = require('./handlers/adminCallbackHandler');
const { replyToCommand } = require('./utils/adminFormatters');
const logger = require('../utils/logger');

function isFromAdminChat(msg, adminChatId) {
  if (!adminChatId) return false;
  return String(msg.chat.id) === String(adminChatId);
}

module.exports = function registerAdminCommands(bot, config) {
  const adminChatId = config.adminChatId;

  if (!adminChatId) {
    logger.warn('admin_chat_not_configured');
    return;
  }

  // Start token refresh loop
  startTokenRefreshLoop();

  // ==================== KEY MANAGEMENT ====================
  
  bot.onText(/^\/key(?:\s+\S+)?$/i, async (msg) => {
    if (!isFromAdminChat(msg, adminChatId)) return;
    await handleKeyCommand(bot, msg);
  });

  bot.onText(/^\/list-key$/i, async (msg) => {
    if (!isFromAdminChat(msg, adminChatId)) return;
    await handleListKeyCommand(bot, msg);
  });

  // ==================== LOGIN ====================
  
  bot.onText(/^\/login\s+.+/i, async (msg) => {
    if (!isFromAdminChat(msg, adminChatId)) return;
    await handleLoginCommand(bot, msg);
  });

  bot.onText(/^\/loginad\s+.+/i, async (msg) => {
    if (!isFromAdminChat(msg, adminChatId)) return;
    await handleLoginAdCommand(bot, msg);
  });

  // ==================== USER MANAGEMENT ====================
  
  bot.onText(/^\/finduser\b(?:\s+.+)?$/i, async (msg) => {
    if (!isFromAdminChat(msg, adminChatId)) return;
    await handleFindUserCommand(bot, msg);
  });

  bot.onText(/^\/editbalance\b/i, async (msg) => {
    if (!isFromAdminChat(msg, adminChatId)) return;
    await handleEditBalanceCommand(bot, msg);
  });

  bot.onText(/^\/deleteaccount\b/i, async (msg) => {
    if (!isFromAdminChat(msg, adminChatId)) return;
    await handleDeleteAccountCommand(bot, msg);
  });

  bot.onText(/^\/anlus$/i, async (msg) => {
    if (!isFromAdminChat(msg, adminChatId)) return;
    await handleAnlusCommand(bot, msg);
  });

  // ==================== BROADCAST ====================
  
  bot.onText(/^\/send\b/i, async (msg) => {
    if (!isFromAdminChat(msg, adminChatId)) return;
    await handleSendCommand(bot, msg);
  });

  // ==================== API COMMANDS ====================
  
  bot.onText(/^\/check\b/i, async (msg) => {
    if (!isFromAdminChat(msg, adminChatId)) return;
    await handleCheckCommand(bot, msg);
  });

  bot.onText(/^\/addcoins\b/i, async (msg) => {
    if (!isFromAdminChat(msg, adminChatId)) return;
    await handleAddCoinsCommand(bot, msg);
  });

  bot.onText(/^\/subcoins\b/i, async (msg) => {
    if (!isFromAdminChat(msg, adminChatId)) return;
    await handleSubCoinsCommand(bot, msg);
  });

  bot.onText(/^\/canceladd$/i, async (msg) => {
    if (!isFromAdminChat(msg, adminChatId)) return;
    await handleCancelAddCommand(bot, msg);
  });

  bot.onText(/^\/cancelsub$/i, async (msg) => {
    if (!isFromAdminChat(msg, adminChatId)) return;
    await handleCancelSubCommand(bot, msg);
  });

  // ==================== HELP ====================
  
  bot.onText(/^\/help$/i, async (msg) => {
    if (!isFromAdminChat(msg, adminChatId)) return;

    const helpMessage = [
      '*Danh sách lệnh admin:*',
      '/key <số tiền> - Tạo key với số dư',
      '/list-key - Xem 20 key gần nhất',
      '/login <username> && <password> - Đăng nhập admin',
      '/loginad <username> && <password> - Đăng nhập admin API /users',
      '/send <chatId|all> <nội dung> - Gửi tin nhắn',
      '/editBalance <chatId> <số dư> - Cập nhật số dư người dùng',
      '/deleteAccount <chatId> - Xóa tài khoản người dùng',
      '/finduser <phone|chatId|username> - Tra cứu và khóa tạm user',
      '/anlus - Thống kê, xem danh sách người dùng',
      '/check <tên nhân vật> - Tra cứu user từ API /users',
    ].join('\n');

    await replyToCommand(bot, msg, helpMessage, { parse_mode: 'Markdown' });
  });

  // ==================== CALLBACK QUERIES ====================
  
  bot.on('callback_query', async (query) => {
    await handleAdminCallback(bot, query, adminChatId);
  });
};
