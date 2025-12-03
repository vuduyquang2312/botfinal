const mongoose = require('mongoose');

const adminAccountSchema = new mongoose.Schema({
  username: { type: String, required: true, trim: true },
  password: { type: String, required: true },
  token: { type: String, default: '' },
  updatedAt: { type: Date, default: Date.now }
});

adminAccountSchema.pre('save', function(next) {
  this.updatedAt = new Date();
  next();
});

module.exports = mongoose.model('AdminAccount', adminAccountSchema);


