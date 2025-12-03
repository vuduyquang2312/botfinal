// Service xử lý broadcast messages đến users
const User = require('../../models/User');
const logger = require('../../utils/logger');

const broadcastQueue = [];
let isProcessingBroadcast = false;
const adminBroadcastTimestamps = new Map();
const BROADCAST_COOLDOWN_MS = Number(process.env.BROADCAST_COOLDOWN_MS) || 60 * 1000;

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function sendMessageToChat(bot, chatId, content) {
  try {
    await bot.sendMessage(chatId, content);
    return { chatId, success: true };
  } catch (error) {
    logger.error('send_message_failed', { chatId, error: error.message });
    return { chatId, success: false, error: error.message };
  }
}

async function broadcastMessage(bot, content) {
  const cursor = User.find(
    { chatId: { $exists: true, $ne: null } },
    { chatId: 1 }
  )
    .lean()
    .cursor();

  const batchSize = Number(process.env.BROADCAST_BATCH_SIZE) || 30;
  const batchDelayMs = Number(process.env.BROADCAST_BATCH_DELAY_MS) || 1000;

  let total = 0;
  let sent = 0;
  let failed = 0;
  const failures = [];

  for await (const userDoc of cursor) {
    total += 1;
    const result = await sendMessageToChat(bot, userDoc.chatId, content);
    if (result.success) {
      sent += 1;
    } else {
      failed += 1;
      failures.push(result);
    }

    if (total % batchSize === 0) {
      await delay(batchDelayMs);
    }
  }

  return {
    total,
    sent,
    failed,
    failures,
  };
}

async function processBroadcastQueue(bot) {
  if (isProcessingBroadcast) {
    return;
  }
  isProcessingBroadcast = true;

  while (broadcastQueue.length) {
    const job = broadcastQueue.shift();
    try {
      logger.info('broadcast_job_start', { requestedBy: job.requestedBy });
      const result = await broadcastMessage(bot, job.content);
      logger.info('broadcast_job_finish', {
        requestedBy: job.requestedBy,
        total: result.total,
        sent: result.sent,
        failed: result.failed,
      });
      if (job.onComplete) {
        await job.onComplete({ result });
      }
    } catch (error) {
      logger.error('broadcast_job_error', { requestedBy: job?.requestedBy, error: error.message });
      if (job?.onComplete) {
        await job.onComplete({ error });
      }
    }
  }

  isProcessingBroadcast = false;
}

function enqueueBroadcastJob(bot, job) {
  const position = broadcastQueue.length + 1;
  broadcastQueue.push(job);
  processBroadcastQueue(bot).catch((error) => {
    logger.error('broadcast_process_error', { error: error.message });
  });
  return position;
}

function checkBroadcastCooldown(userId) {
  const now = Date.now();
  const lastTime = adminBroadcastTimestamps.get(userId) || 0;
  
  if (now - lastTime < BROADCAST_COOLDOWN_MS) {
    const waitSeconds = Math.ceil((BROADCAST_COOLDOWN_MS - (now - lastTime)) / 1000);
    return { allowed: false, waitSeconds };
  }
  
  adminBroadcastTimestamps.set(userId, now);
  return { allowed: true };
}

module.exports = {
  sendMessageToChat,
  broadcastMessage,
  enqueueBroadcastJob,
  checkBroadcastCooldown,
};

