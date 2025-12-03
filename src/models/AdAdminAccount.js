const mongoose = require('mongoose');

const adAdminAccountSchema = new mongoose.Schema({
  username: { type: String, required: true, trim: true },
  password: { type: String, required: true },
  token: { type: String, default: '' },
  updatedAt: { type: Date, default: Date.now },
});

adAdminAccountSchema.pre('save', function (next) {
  this.updatedAt = new Date();
  next();
});

module.exports = mongoose.model('AdAdminAccount', adAdminAccountSchema);



