// File trung tâm khởi động bot và routing
const TelegramBot = require('node-telegram-bot-api');
const startHandler = require('./handlers/startHandler');
const activationHandler = require('./handlers/activationHandler');
const menuHandler = require('./handlers/menuHandler');
const accountHandler = require('./handlers/accountHandler');
const contactHandler = require('./handlers/contactHandler');
const tableListHandler = require('./handlers/tableListHandler');
const keyTopupHandler = require('./handlers/keyTopupHandler');
const guideHandler = require('./handlers/guideHandler');
const inviteFriendHandler = require('./handlers/inviteFriendHandler');
const bcrSubscriptionHandler = require('./handlers/bcrSubscriptionHandler');
const callbackQueryHandler = require('./handlers/callbackQueryHandler');
const { promptCallMode, handleCallModeSelection } = require('./handlers/callModeHandler');
const { showRoomSelection, handleRoomSelection, handleGameSelection } = require('./handlers/slotGameHandler');
const activationRequired = require('./middleware/activationRequired');
const registerAdminCommands = require('../admin');
const logger = require('../utils/logger');
const { sendMenuMessage, notifySuspendedUserIfNeeded } = require('./utils/botHelpers');
const { MENU_BUTTONS, SESSION_BUTTONS } = require('./utils/keyboards');
const { 
  subscribeUserToTable, 
  unsubscribeUserFromTable, 
  startSubscriptionCleanupLoop 
} = require('./services/bcrPollingService');

const STATES = {
  AWAITING_ACTIVATION: 'awaiting_activation',
  READY: 'ready',
  AWAITING_TOPUP_KEY: 'awaiting_topup_key',
};

// Lưu trạng thái của users
const userStates = new Map();
const userSelectedTables = new Map();

module.exports = async function bootstrapBot(config) {
  if (!config.telegramToken) {
    throw new Error('Thiếu BOT_TOKEN.');
  }

  const bot = new TelegramBot(config.telegramToken, config.pollingOptions);
  const adminChatId = config.adminChatId;
  
  // Lấy thông tin bot để sử dụng cho các handler
  let botInfo = null;
  bot.getMe().then(info => {
    botInfo = info;
  }).catch(err => {
    console.error('Không thể lấy thông tin bot:', err.message);
  });

  // Đăng ký commands admin
  registerAdminCommands(bot, config);
  
  // Khởi động cleanup loop cho BCR subscriptions
  startSubscriptionCleanupLoop();

  // ==================== COMMANDS ====================
  
  bot.onText(/^\/start(?:\s+(.+))?$/, async (msg, match) => {
    const startPayload = match && match[1] ? String(match[1]).trim() : null;
    await startHandler({ bot, msg, userStates, STATES, startPayload, adminChatId });
  });

  bot.onText(/^\/menu$/, async (msg) => {
    const handler = activationRequired(menuHandler);
    await handler({ bot, msg, userStates, STATES });
  });

  // ==================== MESSAGE HANDLER ====================
  
  bot.on('message', async (msg) => {
    // Kiểm tra user bị suspended
    const isSuspended = await notifySuspendedUserIfNeeded({ bot, msg });
    if (isSuspended) return;

    const hasText = Boolean(msg.text);
    const hasContact = Boolean(msg.contact);
    const isCommand = hasText && msg.text.startsWith('/');

    // Xử lý command /cancel
    if (isCommand) {
      const command = msg.text.trim().toLowerCase();
      if (command === '/cancel' && userStates.get(msg.from.id) === STATES.AWAITING_TOPUP_KEY) {
        userStates.set(msg.from.id, STATES.READY);
        await sendMenuMessage({ bot, chatId: msg.chat.id, text: '✅ Đã hủy nhập key.', force: true });
        return;
      }
      return;
    }

    if (!hasText && !hasContact) return;

    const state = userStates.get(msg.from.id);
    const trimmed = hasText ? msg.text.trim() : '';

    // ===== XỬ LÝ STATES =====
    
    if (state === STATES.AWAITING_ACTIVATION) {
      if (!hasText) {
        await bot.sendMessage(msg.chat.id, '🔐 Vui lòng nhập mã kích hoạt dạng văn bản.');
        return;
      }
      await activationHandler({ bot, msg, userStates, STATES, adminChatId });
      return;
    }

    if (state === STATES.AWAITING_TOPUP_KEY) {
      if (!hasText) {
        await bot.sendMessage(msg.chat.id, '🔑 Vui lòng nhập mã key dạng văn bản.');
        return;
      }
      await keyTopupHandler({ bot, msg, userStates, STATES, adminChatId });
      return;
    }

    if (!hasText) return;

    // ===== XỬ LÝ SESSION BUTTONS (BCR) =====
    
    if (trimmed === SESSION_BUTTONS.STOP) {
      unsubscribeUserFromTable(msg.from.id);
      await sendMenuMessage({ bot, chatId: msg.chat.id, text: 'ℹ️ Đã ngưng theo dõi bàn hiện tại.' });
      return;
    }

    if (trimmed === SESSION_BUTTONS.CHANGE_TABLE) {
      unsubscribeUserFromTable(msg.from.id);
      await sendMenuMessage({ bot, chatId: msg.chat.id, text: '🔄 Vui lòng chọn bàn mới:' });
      await tableListHandler({ bot, msg });
      return;
    }

    if (trimmed === SESSION_BUTTONS.MAIN_MENU) {
      unsubscribeUserFromTable(msg.from.id);
      await startHandler({ bot, msg, userStates, STATES, adminChatId });
      return;
    }

    // ===== XỬ LÝ MENU BUTTONS =====
    
    if (trimmed === MENU_BUTTONS.ACCOUNT) {
      await accountHandler({ bot, msg });
      return;
    }

    if (trimmed === MENU_BUTTONS.GUIDE) {
      await guideHandler({ bot, msg });
      return;
    }

    if (trimmed === MENU_BUTTONS.REDEEM_KEY) {
      userStates.set(msg.from.id, STATES.AWAITING_TOPUP_KEY);
      await bot.sendMessage(msg.chat.id, '🔑 Vui lòng nhập key để nạp xu. Gõ /cancel để hủy.', {
        reply_markup: { remove_keyboard: true }
      });
      return;
    }

    if (trimmed === MENU_BUTTONS.CALL_MODE) {
      await promptCallMode({ bot, msg });
      return;
    }

    // Xử lý chọn chế độ call mode
    const handledCallMode = await handleCallModeSelection({ bot, msg });
    if (handledCallMode) return;

    if (trimmed === MENU_BUTTONS.AI_BCR) {
      await tableListHandler({ bot, msg });
      return;
    }

    if (trimmed === MENU_BUTTONS.INVITE_FRIEND) {
      await inviteFriendHandler({ bot, msg });
      return;
    }

    if (trimmed === MENU_BUTTONS.CONTACT_ADMIN) {
      await contactHandler({ bot, msg });
      return;
    }

    // ===== XỬ LÝ AI SLOT =====
    
    if (trimmed === MENU_BUTTONS.AI_SLOT) {
      await showRoomSelection({ bot, msg });
      return;
    }

    // Xử lý chọn sảnh game
    if (['🎮 PG', '🎮 JILI', '🎮 FC', '🎮 SPRIBE'].includes(trimmed)) {
      const roomName = trimmed.replace('🎮 ', '');
      const handled = await handleRoomSelection({ bot, msg, roomName });
      if (handled) return;
    }

    // Xử lý nút quay lại
    if (trimmed === '🔙 Quay lại chọn game' || trimmed === '🔙 Quay lại chọn sảnh') {
      await showRoomSelection({ bot, msg });
      return;
    }

    if (trimmed === '🔙 Quay lại Menu' || trimmed === '🏠 Menu chính') {
      await startHandler({ bot, msg, userStates, STATES, adminChatId });
      return;
    }

    // Xử lý khi người dùng chọn game cụ thể (có format: "Tên Game (XX%)")
    const gameMatch = trimmed.match(/^(.+?)\s*\((\d+)%\)$/);
    if (gameMatch) {
      const gameName = gameMatch[1].trim();
      const percent = gameMatch[2];
      const handled = await handleGameSelection({ bot, msg, gameName, percent });
      if (handled) return;
    }

    // ===== XỬ LÝ CHỌN BÀN BCR =====
    
    const tableMatch = trimmed.match(/^Bàn\s+(.+)/i);
    if (tableMatch) {
      const tableName = tableMatch[1].trim();
      await bcrSubscriptionHandler({ bot, msg, tableName, userSelectedTables });
      return;
    }
  });

  // ==================== CALLBACK QUERY HANDLER ====================
  
  bot.on('callback_query', async (query) => {
    await callbackQueryHandler({ bot, query, userSelectedTables });
  });

  // ==================== ERROR HANDLER ====================
  
  bot.on('polling_error', (error) => {
    logger.error('polling_error', { error: error.message });
  });

  // ========================================
  // HANDLER: LOG ID NHÓM KHI BOT ĐƯỢC THÊM VÀO
  // ========================================
  bot.on('my_chat_member', async (update) => {
    try {
      const { chat, new_chat_member } = update;
      
      // Kiểm tra nếu bot được thêm vào nhóm/channel
      if (
        new_chat_member.user.is_bot && 
        (new_chat_member.status === 'member' || new_chat_member.status === 'administrator')
      ) {
        const chatInfo = {
          id: chat.id,
          type: chat.type,
          title: chat.title || 'N/A',
        };
        
        console.log('\n========================================');
        console.log('🎉 BOT ĐƯỢC THÊM VÀO NHÓM!');
        console.log('========================================');
        console.log(`📋 Tên nhóm: ${chatInfo.title}`);
        console.log(`🆔 Chat ID: ${chatInfo.id}`);
        console.log(`📱 Loại: ${chatInfo.type}`);
        console.log('========================================\n');
        
        logger.info('bot_added_to_group', chatInfo);
        
        // Gửi tin nhắn chào mừng (optional)
        try {
          await bot.sendMessage(
            chat.id,
            `✅ Bot đã được thêm vào nhóm!\n\n` +
            `🆔 Chat ID: \`${chat.id}\`\n\n` +
            `💡 Copy Chat ID này để cấu hình CHATID_ADMIN trong file \\.env`,
            { parse_mode: 'MarkdownV2' }
          );
        } catch (sendError) {
          // Thử gửi lại không dùng markdown nếu bị lỗi
          try {
            await bot.sendMessage(
              chat.id,
              `✅ Bot đã được thêm vào nhóm!\n\n` +
              `🆔 Chat ID: ${chat.id}\n\n` +
              `💡 Copy Chat ID này để cấu hình CHATID_ADMIN trong file .env`
            );
          } catch (e) {
            console.log('⚠️ Không thể gửi tin nhắn chào mừng:', sendError.message);
          }
        }
      }
      
      // Kiểm tra nếu bot bị kick khỏi nhóm
      if (
        new_chat_member.user.is_bot && 
        (new_chat_member.status === 'kicked' || new_chat_member.status === 'left')
      ) {
        console.log('\n========================================');
        console.log('❌ BOT BỊ XÓA KHỎI NHÓM!');
        console.log('========================================');
        console.log(`📋 Tên nhóm: ${chat.title || 'N/A'}`);
        console.log(`🆔 Chat ID: ${chat.id}`);
        console.log('========================================\n');
        
        logger.warn('bot_removed_from_group', {
          id: chat.id,
          title: chat.title || 'N/A',
        });
      }
    } catch (error) {
      console.error('Lỗi khi xử lý my_chat_member:', error.message);
    }
  });

  logger.info('bot_ready');

  return bot;
};

module.exports.userStates = userStates;
module.exports.STATES = STATES;
