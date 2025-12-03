const ActivationCode = require('../../models/ActivationCode');

// Kiểm tra mã kích hoạt người dùng nhập vào có hợp lệ hay không
async function validateActivationCode(rawCode) {
  if (!rawCode || typeof rawCode !== 'string') {
    return { valid: false, message: 'Vui lòng nhập mã kích hoạt hợp lệ.' };
  }

  const sanitizedCode = rawCode.trim().toUpperCase();

  if (!/^[A-Z0-9]{6,20}$/.test(sanitizedCode)) {
    return { valid: false, message: 'Mã kích hoạt chỉ gồm ký tự A-Z và số (6-20 ký tự).' };
  }

  const activationCode = await ActivationCode.findOne({
    code: sanitizedCode,
    isUsed: false,
  });

  if (!activationCode) {
    return { valid: false, message: 'Mã kích hoạt không tồn tại hoặc đã dùng.' };
  }

  return { valid: true, activationCode, sanitizedCode };
}

// Chuẩn hóa và kiểm tra định dạng số điện thoại
function validatePhoneNumber(rawPhone) {
  if (!rawPhone || typeof rawPhone !== 'string') {
    return { valid: false, message: 'Vui lòng nhập số điện thoại.' };
  }

  const sanitizedPhone = rawPhone.replace(/\s+/g, '');

  if (!/^\+?\d{9,15}$/.test(sanitizedPhone)) {
    return { valid: false, message: 'Số điện thoại không hợp lệ. Ví dụ: +84901234567.' };
  }

  return { valid: true, phone: sanitizedPhone };
}

module.exports = {
  validateActivationCode,
  validatePhoneNumber,
};

