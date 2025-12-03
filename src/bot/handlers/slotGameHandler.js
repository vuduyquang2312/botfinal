// Handler xử lý AI SLOT (chọn sảnh, chọn game, xem kết quả)
const fs = require('fs');
const { getMatchedGameList, fetchGameDetail } = require('../services/slotGameService');
const { MAIN_MENU_KEYBOARD } = require('../utils/keyboards');
const logger = require('../../utils/logger');
const User = require('../../models/User');

const gameData = JSON.parse(fs.readFileSync('src/game.json', 'utf8'));
const userGameLists = new Map(); // userId -> [{ name, percent, _id, ... }]

/**
 * Hiển thị menu chọn sảnh game
 */
async function showRoomSelection({ bot, msg }) {
  await bot.sendMessage(msg.chat.id, "🎰 Vui lòng chọn sảnh game:", {
    reply_markup: {
      keyboard: [
        [{ text: '🎮 PG' }, { text: '🎮 JILI' }],
        [{ text: '🎮 FC' }, { text: '🎮 SPRIBE' }],
        [{ text: '🔙 Quay lại Menu' }]
      ],
      resize_keyboard: true,
      one_time_keyboard: false,
    },
  });
}

/**
 * Xử lý khi user chọn sảnh game
 */
async function handleRoomSelection({ bot, msg, roomName }) {
  const selectedRoom = gameData.rooms.find(room => room.name === roomName);

  if (!selectedRoom) {
    return false;
  }

  try {
    // Gửi thông báo đang tải
    const loadingMsg = await bot.sendMessage(
      msg.chat.id,
      '⏳ Đang tải danh sách game...'
    );

    // Lấy danh sách game từ API với percent
    const matchedGames = await getMatchedGameList(roomName, selectedRoom.games);

    // Xóa tin nhắn đang tải
    try {
      await bot.deleteMessage(msg.chat.id, loadingMsg.message_id);
    } catch (e) {
      // Bỏ qua lỗi xóa tin nhắn
    }

    if (matchedGames.length === 0) {
      await bot.sendMessage(
        msg.chat.id,
        '⚠️ Không có game nào khả dụng lúc này. Vui lòng thử lại sau.',
        { reply_markup: MAIN_MENU_KEYBOARD }
      );
      return true;
    }

    // Lưu danh sách game vào Map để mapping name -> _id sau này
    userGameLists.set(msg.from.id, matchedGames);

    // Tạo keyboard từ danh sách game với percent
    const gameButtons = [];

    // Chia thành các hàng, mỗi hàng 1 game (vì tên dài)
    for (const game of matchedGames) {
      const buttonText = `${game.name} (${game.percent}%)`;
      gameButtons.push([{ text: buttonText }]);
    }

    // Thêm nút quay lại
    gameButtons.push([{ text: '🔙 Quay lại chọn sảnh' }]);

    await bot.sendMessage(
      msg.chat.id,
      `🎮 Danh sách game sảnh *${roomName}*:\n\n` +
      `_Chọn game có tỷ lệ phù hợp để bắt đầu chơi_`,
      {
        parse_mode: 'Markdown',
        reply_markup: {
          keyboard: gameButtons,
          resize_keyboard: true,
          one_time_keyboard: false,
        },
      }
    );

    return true;
  } catch (error) {
    logger.error('load_game_list_error', { roomName, error: error.message });
    await bot.sendMessage(
      msg.chat.id,
      `❌ Không thể tải danh sách game: ${error.message}\n\n` +
      `Vui lòng liên hệ admin hoặc thử lại sau.`,
      { reply_markup: MAIN_MENU_KEYBOARD }
    );
    return true;
  }
}

/**
 * Xử lý khi user chọn game cụ thể
 */
async function handleGameSelection({ bot, msg, gameName, percent }) {
  const allGames = gameData.rooms.flatMap(room => room.games);

  // Kiểm tra xem game có trong danh sách không
  if (!allGames.includes(gameName)) {
    return false;
  }

  // Tìm game trong danh sách đã lưu để lấy _id
  const userGames = userGameLists.get(msg.from.id) || [];
  const selectedGame = userGames.find(g => g.name === gameName);

  if (!selectedGame || !selectedGame._id) {
    await bot.sendMessage(
      msg.chat.id,
      '❌ Không tìm thấy thông tin game. Vui lòng chọn lại từ danh sách.',
      { reply_markup: MAIN_MENU_KEYBOARD }
    );
    return true;
  }

  // Tìm sảnh của game này
  const gameRoom = gameData.rooms.find(room => room.games.includes(gameName));

  // Gửi tin nhắn đang phân tích
  const analyzingMsg = await bot.sendMessage(
    msg.chat.id,
    '🔍 Đang phân tích...',
    {
      reply_markup: {
        keyboard: [
          [{ text: '🔙 Quay lại chọn game' }],
          [{ text: '🏠 Menu chính' }]
        ],
        resize_keyboard: true,
      }
    }
  );

  try {
    // Gọi API lấy chi tiết game và delay 5s cùng lúc
    const [gameDetail] = await Promise.all([
      fetchGameDetail(selectedGame._id),
      new Promise(resolve => setTimeout(resolve, 5000))
    ]);

    // Xóa tin nhắn "Đang phân tích"
    try {
      await bot.deleteMessage(msg.chat.id, analyzingMsg.message_id);
    } catch (e) {
      // Bỏ qua lỗi xóa tin nhắn
    }

    // Trừ 10 xu từ tài khoản user
    const updateResult = await User.updateOne(
      { telegramId: msg.from.id, balance: { $gte: 10 } },
      { $inc: { balance: -10 } }
    );

    if (updateResult.modifiedCount === 0) {
      // Không đủ xu
      await bot.sendMessage(
        msg.chat.id,
        '⚠️ Số dư không đủ để xem kết quả (cần 10 xu).\n\n' +
        'Vui lòng nạp thêm xu hoặc liên hệ admin.',
        {
          reply_markup: {
            inline_keyboard: [
              [{ text: 'Liên hệ admin', url: 'https://t.me/hotrocaitoolai2025' }],
            ],
          },
        }
      );
      return true;
    }

    // Lấy số dư mới
    const updatedUser = await User.findOne(
      { telegramId: msg.from.id },
      { balance: 1 }
    ).lean();
    const newBalance = updatedUser?.balance || 0;

    // Format và gửi kết quả
    const resultMessage = [
      `🎮 *${gameDetail.name || gameName}*\n`,
      `📂 Sảnh: *${gameDetail.typeGame || gameRoom.name}*\n`,
      `⏰ KHUNG GIỜ: *${gameDetail.time || 'Đang cập nhật'}*\n`,
      `📊 Tỷ lệ nổ: *${gameDetail.percent || percent}%*`,
      '',
      `💰 Số dư còn lại: *${newBalance.toLocaleString()} xu*`,
    ].join('\n');

    await bot.sendMessage(
      msg.chat.id,
      resultMessage,
      {
        parse_mode: 'Markdown',
        reply_markup: {
          keyboard: [
            [{ text: '🔙 Quay lại chọn game' }],
            [{ text: '🏠 Menu chính' }]
          ],
          resize_keyboard: true,
        }
      }
    );

    return true;
  } catch (error) {
    logger.error('fetch_game_detail_error', { gameId: selectedGame._id, error: error.message });

    // Xóa tin nhắn "Đang phân tích"
    try {
      await bot.deleteMessage(msg.chat.id, analyzingMsg.message_id);
    } catch (e) {
      // Bỏ qua lỗi xóa tin nhắn
    }

    await bot.sendMessage(
      msg.chat.id,
      `❌ Không thể lấy thông tin chi tiết game.\n\n` +
      `Lỗi: ${error.message}\n\n` +
      `Vui lòng thử lại sau.`,
      { reply_markup: MAIN_MENU_KEYBOARD }
    );

    return true;
  }
}

module.exports = {
  showRoomSelection,
  handleRoomSelection,
  handleGameSelection,
};

