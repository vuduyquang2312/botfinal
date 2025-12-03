// handlers/activationHandler.js
// ================================================
// HANDLER XỬ LÝ KÍCH HOẠT TÀI KHOẢN (KHÔNG CÓ ADMIN)
// ================================================

const User = require('../../models/User');
const { validateActivationCode } = require('../utils/validators');
const { MAIN_MENU_KEYBOARD } = require('../utils/keyboards');
const logger = require('../../utils/logger');

const REFERRAL_BONUS = 5000;

module.exports = async function activationHandler({ bot, msg, userStates, STATES, adminChatId }) {
  const telegramId = msg.from.id;
  const chatId = msg.chat.id;

  try {
    // 1. Tìm user
    const user = await User.findOne({ telegramId });

    if (!user) {
      await bot.sendMessage(chatId, '❌ Không tìm thấy tài khoản. Vui lòng gõ /start để đăng ký.');
      return;
    }

    // 2. Kiểm tra đã kích hoạt chưa
    if (user.isActivated) {
      await bot.sendMessage(
        chatId,
        '✅ Tài khoản của bạn đã được kích hoạt trước đó rồi.',
        { reply_markup: MAIN_MENU_KEYBOARD }
      );
      userStates.set(telegramId, STATES.READY);
      return;
    }

    // 3. Validate code
    const validation = await validateActivationCode(msg.text);
    if (!validation.valid) {
      await bot.sendMessage(chatId, validation.message);
      return;
    }

    const { activationCode } = validation;

    // 4. Kích hoạt tài khoản
    user.balance += activationCode.balance;
    user.isActivated = true;
    user.activationCodeUsed = activationCode._id;
    user.activatedAt = new Date();
    user.currentStep = STATES.READY;
    await user.save();

    // Đánh dấu code đã dùng
    activationCode.isUsed = true;
    activationCode.usedBy = telegramId;
    activationCode.usedAt = new Date();
    await activationCode.save();

    userStates.set(telegramId, STATES.READY);

    // 5. Gửi thông báo thành công
    await bot.sendMessage(
      chatId,
      `🎉 *Kích hoạt thành công!*\n\n` +
        `💰 Số dư hiện tại: *${user.balance.toLocaleString()} xu*\n\n` +
        `👉 Sử dụng /menu để xem các chức năng.`,
      { 
        parse_mode: 'Markdown',
        reply_markup: MAIN_MENU_KEYBOARD 
      }
    );

    logger.info('user_activated', {
      telegramId,
      username: msg.from.username,
      balance: user.balance,
      activatedAt: user.activatedAt,
    });

    // ========================================
    // 6. XỬ LÝ THƯỞNG GIỚI THIỆU (KHÔNG GỬI ADMIN)
    // ========================================
    if (user.referrerTelegramId) {
      try {
        const referrer = await User.findOne({ telegramId: user.referrerTelegramId });

        if (referrer) {
          // Cộng vào cả balance (xu chơi) và referralBalance (tiền rút)
          const oldBalance = referrer.balance || 0;
          const oldReferralBalance = referrer.referralBalance || 0;
          referrer.referralBalance = oldReferralBalance + REFERRAL_BONUS;
          await referrer.save();

          const referredUserDisplay = msg.from.username 
            ? `@${msg.from.username}` 
            : `ID ${telegramId}`;

          // Thông báo cho người giới thiệu
          try {
            await bot.sendMessage(
              referrer.telegramId,
              '🎁 *Bạn vừa nhận thưởng giới thiệu!*\n\n' +
                `Người dùng mới: *${referredUserDisplay}*\n` +
                `Thưởng: *${REFERRAL_BONUS.toLocaleString()} VNĐ*\n\n` +
                `💰 Số dư xu: *${referrer.balance.toLocaleString()} xu*\n` +
                `💵 Số dư rút tiền: *${referrer.referralBalance.toLocaleString()} VNĐ*`,
              { parse_mode: 'Markdown' }
            );
          } catch (sendError) {
            logger.warn('cannot_notify_referrer', {
              referrerTelegramId: referrer.telegramId,
              error: sendError.message,
            });
          }

          logger.info('referral_bonus_awarded', {
            referrerTelegramId: user.referrerTelegramId,
            newUserTelegramId: telegramId,
            bonusAmount: REFERRAL_BONUS,
          });

          // Gửi thông báo lên group admin
          if (adminChatId) {
            try {
              const referredUserDisplay = msg.from.username 
                ? `@${msg.from.username}` 
                : `ID ${telegramId}`;
              const referrerDisplayName = referrer.username 
                ? `@${referrer.username}` 
                : `ID ${referrer.telegramId}`;

              await bot.sendMessage(
                adminChatId,
                [
                  '✅ *KÍCH HOẠT TÀI KHOẢN ĐƯỢC GIỚI THIỆU*',
                  '',
                  `👤 Người giới thiệu: ${referrerDisplayName}`,
                  `   Chat ID: \`${referrer.chatId}\``,
                  '',
                  `✨ Người được giới thiệu: ${referredUserDisplay}`,
                  `   Chat ID: \`${user.chatId}\``,
                  '',
                  `📊 Trạng thái: ✅ *Đã kích hoạt*`,
                  `💰 Thưởng đã nhận: *+5.000 xu + 5.000 VNĐ*`,
                  `💎 Tổng số dư xu: *${referrer.balance.toLocaleString()} xu*`,
                  `💵 Tổng số dư rút tiền: *${referrer.referralBalance.toLocaleString()} VNĐ*`,
                ].join('\n'),
                { parse_mode: 'Markdown' }
              );
            } catch (adminNotifyError) {
              logger.warn('cannot_notify_admin_referral_activation', {
                error: adminNotifyError.message,
              });
            }
          }
        }
      } catch (referralError) {
        logger.error('referral_bonus_error', {
          referrerTelegramId: user.referrerTelegramId,
          newUserTelegramId: telegramId,
          error: referralError.message,
        });
      }
    }

  } catch (error) {
    logger.error('activation_error', {
      telegramId,
      error: error.message,
      stack: error.stack,
    });

    await bot.sendMessage(
      chatId,
      '❌ Có lỗi xảy ra khi kích hoạt tài khoản. Vui lòng thử lại sau.',
    );
  }
};
