const User = require('../../models/User');

const { MAIN_MENU_KEYBOARD } = require('../utils/keyboards');

// Hỗ trợ tham số deep-link để lưu thông tin người giới thiệu
module.exports = async function startHandler({ bot, msg, userStates, STATES, startPayload, adminChatId }) {
  const telegramId = msg.from.id;
  const chatId = msg.chat.id;

  let user = await User.findOne({ telegramId });

  if (!user) {
    // Nếu có startPayload là chatId của người giới thiệu thì lưu lại
    let referrerTelegramId = null;
    let referrerChatId = null;
    if (startPayload && typeof startPayload === 'string') {
      const parsedChatId = Number(startPayload);
      if (!Number.isNaN(parsedChatId)) {
        const refUser = await User.findOne({ chatId: parsedChatId }).lean();
        if (refUser && refUser.telegramId !== telegramId) {
          referrerTelegramId = refUser.telegramId;
          referrerChatId = refUser.chatId;
        }
      }
    }

    user = await User.create({
      telegramId,
      chatId,
      username: msg.from.username || null,
      referrerTelegramId,
    });

    // Cộng thưởng cho người giới thiệu (nếu tồn tại)
    if (referrerTelegramId) {
      // Cộng vào cả balance (xu chơi) và referralBalance (tiền rút)
      await User.updateOne(
        { telegramId: referrerTelegramId },
        { 
          $inc: { 
            referralBalance: 3000     // Cộng 3000 VNĐ để tracking và rút tiền
          } 
        }
      );

      // Gửi thông báo cho người giới thiệu
      if (referrerChatId) {
        const referreeName = msg.from.username ? `@${msg.from.username}` : `ID ${telegramId}`;
        await bot.sendMessage(
          referrerChatId,
          [
            '🎁 *Bạn vừa nhận thưởng giới thiệu!*',
            '',
            `- Người dùng mới: ${referreeName}`,
            '- Thưởng:  3.000 VNĐ (rút tiền)',
          ].join('\n'),
          { parse_mode: 'Markdown' }
        );
      }

      // Gửi thông báo lên group admin
      if (adminChatId) {
        try {
          const referrerName = msg.from.username ? `@${msg.from.username}` : `ID ${telegramId}`;
          const referrerUser = await User.findOne({ telegramId: referrerTelegramId }).lean();
          const referrerDisplayName = referrerUser?.username 
            ? `@${referrerUser.username}` 
            : `ID ${referrerTelegramId}`;

          await bot.sendMessage(
            adminChatId,
            [
              '👥 *THÔNG BÁO GIỚI THIỆU MỚI*',
              '',
              `👤 Người giới thiệu: ${referrerDisplayName}`,
              `   Chat ID: \`${referrerChatId}\``,
              '',
              `✨ Người được giới thiệu: ${referrerName}`,
              `   Chat ID: \`${chatId}\``,
              '',
              `📊 Trạng thái: ⏳ *Chưa kích hoạt*`,
              `💰 Thưởng đã nhận: *+3.000 xu + 3.000 VNĐ*`,
            ].join('\n'),
            { parse_mode: 'Markdown' }
          );
        } catch (error) {
          console.error('Không thể gửi thông báo giới thiệu lên admin:', error.message);
        }
      }
    }
  } else {
    let shouldSave = false;
    if (user.chatId !== chatId) {
      user.chatId = chatId;
      shouldSave = true;
    }
    const incomingUsername = msg.from.username || null;
    if (incomingUsername !== user.username) {
      user.username = incomingUsername;
      shouldSave = true;
    }
    if (shouldSave) {
      await user.save();
    }
  }

  if (user.isSuspended) {
    await bot.sendMessage(
      chatId,
      '🚫 Tài khoản của bạn đang bị khóa tạm. Vui lòng liên hệ admin để được hỗ trợ.'
    );
    return;
  }

  if (user.isActivated) {
    userStates.set(telegramId, STATES.READY);
    user.currentStep = STATES.READY;
    await user.save();
    await bot.sendMessage(chatId, '✅ Vui lòng chọn chức năng bên dưới:', {
      reply_markup: MAIN_MENU_KEYBOARD,
    });
    return;
  }

  userStates.set(telegramId, STATES.AWAITING_ACTIVATION);
  user.currentStep = STATES.AWAITING_ACTIVATION;
  await user.save();

  await bot.sendMessage(
    chatId,
    '🔐 Vui lòng nhập mã kích hoạt để bắt đầu sử dụng bot:\n\nNếu chưa có mã vui lòng liên hệ admin để cấp mã @hotrocaitoolai2025',
    {
      reply_markup: {
        inline_keyboard: [
          [
            {
              text: '📘 Hướng dẫn sử dụng',
              callback_data: 'GUIDE_USAGE',
            },
          ],
        ],
      },
    }
  );
};

