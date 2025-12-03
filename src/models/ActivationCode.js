const { Schema, model } = require('mongoose');

const activationCodeSchema = new Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true },
    balance: { type: Number, required: true },
    isUsed: { type: Boolean, default: false },
    usedBy: { type: Number, default: null },
    createdBy: { type: Number, default: null },
    createdInChat: { type: Number, default: null },
  },
  { timestamps: true }
);

module.exports = model('ActivationCode', activationCodeSchema);

