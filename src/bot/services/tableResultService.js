// Service lấy dữ liệu dự đoán bàn từ API bên ngoài
const AdminAccount = require('../../models/AdminAccount');

const DEFAULT_BASE_URL = process.env.EXTERNAL_API_BASE_URL || 'https://tool.toolbcr79.com';
const TABLE_ENDPOINT = '/predict/get-table-by-name';
const DEFAULT_TIMEOUT_MS = Number(process.env.TABLE_API_TIMEOUT_MS) || 15000;
const MAX_RETRY = Number(process.env.TABLE_API_MAX_RETRY) || 3;
const RETRY_BASE_DELAY_MS = Number(process.env.TABLE_API_RETRY_DELAY_MS) || 500;
const AbortControllerClass = typeof AbortController !== 'undefined' ? AbortController : null;

let fetchFn = global.fetch;
if (!fetchFn) {
  fetchFn = (...args) => import('node-fetch').then(({ default: nodeFetch }) => nodeFetch(...args));
}

let cachedToken = null;
let tokenUpdatedAt = 0;
const TOKEN_TTL_MS = Number(process.env.TABLE_API_TOKEN_TTL_MS) || 5 * 60 * 1000;

function buildUrl(tableName) {
  const trimmed = tableName?.trim();
  if (!trimmed) {
    throw new Error('Thiếu tên bàn để lấy dữ liệu dự đoán.');
  }
  const base = DEFAULT_BASE_URL.replace(/\/+$/, '');
  return `${base}${TABLE_ENDPOINT}?tableName=${encodeURIComponent(trimmed)}`;
}

async function getLatestAdminToken({ forceRefresh = false } = {}) {
  const now = Date.now();
  if (!forceRefresh && cachedToken && now - tokenUpdatedAt < TOKEN_TTL_MS) {
    return cachedToken;
  }

  const adminAccount = await AdminAccount.findOne({ token: { $ne: '' } })
    .sort({ updatedAt: -1 })
    .lean();

  if (!adminAccount?.token) {
    cachedToken = null;
    throw new Error('Chưa có admin token. Vui lòng đăng nhập admin trước.');
  }

  cachedToken = adminAccount.token;
  tokenUpdatedAt = now;
  return cachedToken;
}

function normalizeTimestamp(value) {
  if (!value) return null;
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }
  const parsed = new Date(value).getTime();
  return Number.isFinite(parsed) ? parsed : null;
}

function calculateRemainingTime(statusGame, roundStartTime) {
  const start = normalizeTimestamp(roundStartTime);
  if (statusGame !== 'GP_NEW_GAME_START' || !start) {
    return 0;
  }
  const elapsedSeconds = (Date.now() - start) / 1000;
  return Math.max(0, Math.round(24 - elapsedSeconds + 2));
}

async function fetchWithTimeout(url, options = {}) {
  const controller = AbortControllerClass ? new AbortControllerClass() : null;
  const timeout = controller ? setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS) : null;
  try {
    const response = await fetchFn(url, {
      ...options,
      signal: controller ? controller.signal : undefined,
    });
    return response;
  } finally {
    if (timeout) {
      clearTimeout(timeout);
    }
  }
}

function extractPredictionPayload(raw) {
  if (!raw || typeof raw !== 'object') {
    return { table: {}, raw };
  }

  const tableName = raw.tableName || raw.name || raw.id || '';
  const statusGame = raw.statusGame || raw.status || '';
  const roundId = raw.roundId || raw.round || raw.roundNumber || '';
  const roundStartTime = raw.roundStartTime || raw.startTime || null;
  const remainingTime = calculateRemainingTime(statusGame, roundStartTime);
  const predictResult = raw.predictResult || raw.predict || raw.prediction || '';
  const finalResult = raw.result || raw.win || raw.latestResult || '';

  return {
    table: {
      tableName,
      statusGame,
      roundId,
      roundStartTime: normalizeTimestamp(roundStartTime),
      remainingTime,
      predictResult,
      finalResult,
    },
    raw,
  };
}

async function fetchTablePrediction(tableName) {
  const url = buildUrl(tableName);

  let attempt = 0;
  let lastError;

  while (attempt < MAX_RETRY) {
    attempt += 1;
    try {
      const token = await getLatestAdminToken({ forceRefresh: attempt > 1 });

      const response = await fetchWithTimeout(url, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      let data = null;
      try {
        data = await response.json();
      } catch (err) {
        throw new Error('Phản hồi API không hợp lệ.');
      }

      if (response.status === 401 && attempt < MAX_RETRY) {
        cachedToken = null;
        tokenUpdatedAt = 0;
        continue;
      }

      if (!response.ok) {
        const message = data?.message || data?.error || 'Không thể lấy dữ liệu bàn.';
        throw new Error(message);
      }

      return extractPredictionPayload(data);
    } catch (error) {
      lastError = error;
      const status = error?.response?.status;
      const isServerError = status >= 500 || status === undefined;
      const isNetworkError = /network|timeout|fetch failed/i.test(error.message || '');
      const shouldRetry = attempt < MAX_RETRY && (isServerError || isNetworkError);

      if (!shouldRetry) {
        break;
      }

      const delay = RETRY_BASE_DELAY_MS * attempt;
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  throw lastError || new Error('Không thể lấy dữ liệu bàn.');
}

module.exports = {
  fetchTablePrediction,
};

