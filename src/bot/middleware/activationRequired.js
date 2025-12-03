const User = require('../../models/User');

module.exports = function activationRequired(handler) {
  return async function wrappedHandler(context) {
    const { bot, msg } = context;
    const chatId = msg.chat.id;
    const telegramId = msg.from.id;

    const user = await User.findOne({ telegramId });

    if (!user || !user.isActivated) {
      await bot.sendMessage(chatId, 'Vui lòng kích hoạt tài khoản trước khi sử dụng chức năng này.');
      return;
    }

    if (user.isSuspended) {
      await bot.sendMessage(chatId, '🚫 Tài khoản đang bị khóa tạm. Vui lòng liên hệ admin.');
      return;
    }

    return handler({ ...context, user });
  };
};

