const initConfig = require('./config/config');
const connectDatabase = require('./database/connect');
const bootstrapBot = require('./bot');

(async () => {
  try {
    const config = initConfig();
    await connectDatabase(config.mongoUri);
    await bootstrapBot(config);
  } catch (error) {
    console.error('⚠️  Không thể khởi động bot:', error.message);
    process.exit(1);
  }
})();

