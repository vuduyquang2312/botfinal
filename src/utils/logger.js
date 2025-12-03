const levelOrder = {
  error: 0,
  warn: 1,
  info: 2,
  debug: 3,
};

const configuredLevel = process.env.LOG_LEVEL?.toLowerCase() || 'info';
const configuredLevelOrder = levelOrder[configuredLevel] ?? levelOrder.info;

function shouldLog(level) {
  const order = levelOrder[level] ?? levelOrder.info;
  return order <= configuredLevelOrder;
}

function log(level, message, metadata = {}) {
  if (!shouldLog(level)) return;
  const payload = {
    level,
    time: new Date().toISOString(),
    msg: message,
    ...metadata,
  };
  const line = JSON.stringify(payload);
  if (level === 'error') {
    console.error(line);
  } else if (level === 'warn') {
    console.warn(line);
  } else {
    console.log(line);
  }
}

module.exports = {
  info: (message, metadata) => log('info', message, metadata),
  warn: (message, metadata) => log('warn', message, metadata),
  error: (message, metadata) => log('error', message, metadata),
  debug: (message, metadata) => log('debug', message, metadata),
};

