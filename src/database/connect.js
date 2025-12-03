const mongoose = require('mongoose');

module.exports = async function connectDatabase(uri) {
  if (!uri) {
    throw new Error('MongoDB URI không được bỏ trống.');
  }

  mongoose.set('strictQuery', false);

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 5000,
  });

  console.log('✅ Đã kết nối MongoDB.');
};

