// Service lấy danh sách game slot từ API
const AdminAccount = require('../../models/AdminAccount');
const logger = require('../../utils/logger');

const BASE_URL = 'https://tool.toolbcr79.com/NH/tableList';
const DEFAULT_TIMEOUT_MS = 15000;

let fetchFn = global.fetch;
if (!fetchFn) {
  fetchFn = (...args) => import('node-fetch').then(({ default: nodeFetch }) => nodeFetch(...args));
}

/**
 * Lấy token admin mới nhất
 */
async function getAdminToken() {
  const adminAccount = await AdminAccount.findOne({ token: { $exists: true, $ne: '' } })
    .sort({ updatedAt: -1 })
    .lean();

  if (!adminAccount?.token) {
    throw new Error('Chưa có token admin. Vui lòng yêu cầu admin chạy lệnh /login.');
  }

  return adminAccount.token;
}

/**
 * Fetch danh sách game từ API
 * @param {string} typeGame - Loại game: PG, JILI, FC, SPRIBE
 * @returns {Promise<Array>} - Danh sách game từ API
 */
async function fetchGameList(typeGame) {
  try {
    const token = await getAdminToken();
    const url = `${BASE_URL}?typeGame=${encodeURIComponent(typeGame)}`;

    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timeout = controller ? setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS) : null;

    try {
      const response = await fetchFn(url, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        signal: controller?.signal,
      });

      if (timeout) clearTimeout(timeout);

      if (!response.ok) {
        throw new Error(`API trả về lỗi: ${response.status}`);
      }

      const data = await response.json();

      if (!Array.isArray(data)) {
        logger.warn('slot_game_api_invalid_response', { typeGame, data });
        return [];
      }

      return data;
    } catch (error) {
      if (timeout) clearTimeout(timeout);
      throw error;
    }
  } catch (error) {
    logger.error('fetch_game_list_error', { typeGame, error: error.message });
    throw error;
  }
}

/**
 * So sánh tên game (case-insensitive)
 * @param {string} name1 
 * @param {string} name2 
 * @returns {boolean}
 */
function isSameGameName(name1, name2) {
  if (!name1 || !name2) return false;
  return name1.trim().toLowerCase() === name2.trim().toLowerCase();
}

/**
 * Lọc và map game từ API với game trong JSON
 * @param {Array} apiGames - Danh sách game từ API
 * @param {Array} jsonGames - Danh sách tên game từ game.json
 * @returns {Array} - Danh sách game đã match với percent
 */
function matchGamesWithPercent(apiGames, jsonGames) {
  const matchedGames = [];

  for (const jsonGame of jsonGames) {
    // Tìm game tương ứng trong API response
    const apiGame = apiGames.find(game => isSameGameName(game.name, jsonGame));
    
    if (apiGame) {
      matchedGames.push({
        name: jsonGame, // Giữ tên từ JSON (format gốc)
        percent: apiGame.percent || 0,
        time: apiGame.time || null,
        _id: apiGame._id,
      });
    }
  }

  return matchedGames;
}

/**
 * Lấy danh sách game đã match cho một sảnh
 * @param {string} roomName - Tên sảnh: PG, JILI, FC, SPRIBE
 * @param {Array} jsonGames - Danh sách game từ game.json
 * @returns {Promise<Array>} - Danh sách game với percent
 */
async function getMatchedGameList(roomName, jsonGames) {
  try {
    const apiGames = await fetchGameList(roomName);
    const matchedGames = matchGamesWithPercent(apiGames, jsonGames);
    
    logger.info('matched_games', {
      roomName,
      totalApiGames: apiGames.length,
      totalJsonGames: jsonGames.length,
      matchedCount: matchedGames.length,
    });

    return matchedGames;
  } catch (error) {
    logger.error('get_matched_game_list_error', { roomName, error: error.message });
    throw error;
  }
}

/**
 * Lấy chi tiết 1 game theo ID
 * @param {string} gameId - ID của game
 * @returns {Promise<Object>} - Chi tiết game
 */
async function fetchGameDetail(gameId) {
  try {
    const token = await getAdminToken();
    const url = `https://tool.toolbcr79.com/NH/gameOne?id=${encodeURIComponent(gameId)}`;

    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timeout = controller ? setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS) : null;

    try {
      const response = await fetchFn(url, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        signal: controller?.signal,
      });

      if (timeout) clearTimeout(timeout);

      if (!response.ok) {
        throw new Error(`API trả về lỗi: ${response.status}`);
      }

      const data = await response.json();

      if (!data || typeof data !== 'object') {
        throw new Error('Dữ liệu game không hợp lệ');
      }

      return data;
    } catch (error) {
      if (timeout) clearTimeout(timeout);
      throw error;
    }
  } catch (error) {
    logger.error('fetch_game_detail_error', { gameId, error: error.message });
    throw error;
  }
}

module.exports = {
  fetchGameList,
  matchGamesWithPercent,
  getMatchedGameList,
  isSameGameName,
  fetchGameDetail,
};

