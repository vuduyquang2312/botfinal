// Handler cho /send command
const { parseSendArguments } = require('../utils/adminParsers');
const { replyToCommand } = require('../utils/adminFormatters');
const { sendMessageToChat, enqueueBroadcastJob, checkBroadcastCooldown } = require('../services/broadcastService');

async function handleSendCommand(bot, msg) {
  const parsed = parseSendArguments(msg.text);
  if (!parsed.valid) {
    await replyToCommand(bot, msg, parsed.message);
    return;
  }

  const target = parsed.target.toLowerCase();
  const content = parsed.content;

  if (target === 'all') {
    // Broadcast to all users
    const cooldownCheck = checkBroadcastCooldown(msg.from.id);
    if (!cooldownCheck.allowed) {
      await replyToCommand(bot, msg, `⏳ Vui lòng đợi ${cooldownCheck.waitSeconds}s trước khi gửi broadcast tiếp theo.`);
      return;
    }

    const position = enqueueBroadcastJob(bot, {
      content,
      requestedBy: msg.from.id,
      onComplete: async ({ error, result }) => {
        if (error) {
          await replyToCommand(bot, msg, `❌ Broadcast thất bại: ${error.message || 'Lỗi không xác định.'}`);
          return;
        }
        await replyToCommand(
          bot,
          msg,
          `✅ Đã gửi cho ${result.sent}/${result.total} người.\n❌ Thất bại: ${result.failed}`
        );
      },
    });

    await replyToCommand(
      bot,
      msg,
      `📬 Yêu cầu broadcast đã vào hàng đợi (vị trí #${position}).`
    );
    return;
  }

  // Send to specific chatId
  const chatId = Number.isNaN(Number(target)) ? target : Number(target);

  const result = await sendMessageToChat(bot, chatId, content);
  if (result.success) {
    await replyToCommand(bot, msg, `✅ Đã gửi tin nhắn đến ${chatId}.`);
  } else {
    await replyToCommand(bot, msg, `❌ Không thể gửi tin nhắn đến ${chatId}: ${result.error || 'Lỗi không xác định.'}`);
  }
}

module.exports = {
  handleSendCommand,
};

