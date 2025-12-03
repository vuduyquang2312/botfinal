const { Schema, model } = require('mongoose');

const userSchema = new Schema(
  {
    telegramId: { type: Number, required: true, unique: true },
    chatId: { type: Number, required: true },
    username: { type: String, default: null, trim: true },
    balance: { type: Number, default: 0 }, // Số xu dùng để chơi game
    referralBalance: { type: Number, default: 0 }, // Số tiền nhận từ giới thiệu bạn bè
    isActivated: { type: Boolean, default: false },
    isSuspended: { type: Boolean, default: false },
    phone: { type: String, default: null },
    activationCodeUsed: { type: Schema.Types.ObjectId, ref: 'ActivationCode', default: null },
    // Telegram ID của người đã giới thiệu user này (nếu có)
    referrerTelegramId: { type: Number, default: null },
    currentStep: {
      type: String,
      enum: ['awaiting_activation', 'ready'],
      default: 'awaiting_activation',
    },
    callMode: {
      type: String,
      enum: ['auto', 'manual', null],
      default: null,
    },
  },
  { timestamps: true }
);

module.exports = model('User', userSchema);

