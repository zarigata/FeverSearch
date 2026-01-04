require('dotenv').config();
const app = require('./app');
const connectDB = require('./config/database');
const logger = require('./utils/logger');
const { initializeSocketIO } = require('./services/socket');
const http = require('http');

const PORT = process.env.PORT || 5000;
const HOST = process.env.HOST || 'localhost';

// Create HTTP server
const server = http.createServer(app);

// Initialize Socket.IO for real-time features
const io = initializeSocketIO(server);

// Make io accessible to routes
app.set('io', io);

// Connect to database
connectDB()
  .then(() => {
    logger.info('✅ Database connected successfully');

    // Start server
    server.listen(PORT, HOST, () => {
      logger.info(`
╔═══════════════════════════════════════════════════════════╗
║                                                           ║
║           🚀 ZARISEARCH TOOL SERVER RUNNING 🚀           ║
║                                                           ║
║   Environment: ${process.env.NODE_ENV?.toUpperCase() || 'DEVELOPMENT'}                               ║
║   Server: http://${HOST}:${PORT}                        ║
║   API Docs: http://${HOST}:${PORT}/api/docs              ║
║   Health: http://${HOST}:${PORT}/api/health              ║
║                                                           ║
║   Features Active:                                        ║
║   ✅ Custom Search Engine                                 ║
║   ✅ Cloud Drive System                                   ║
║   ✅ Video Streaming Platform                             ║
║   ✅ Real-time Updates                                    ║
║   ✅ AI-Powered Features                                  ║
║   ✅ Advanced Analytics                                   ║
║                                                           ║
╚═══════════════════════════════════════════════════════════╝
      `);
    });
  })
  .catch((error) => {
    logger.error('❌ Database connection failed:', error);
    process.exit(1);
  });

// Graceful shutdown
process.on('SIGTERM', () => {
  logger.info('SIGTERM signal received: closing HTTP server');
  server.close(() => {
    logger.info('HTTP server closed');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  logger.info('SIGINT signal received: closing HTTP server');
  server.close(() => {
    logger.info('HTTP server closed');
    process.exit(0);
  });
});

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  logger.error('Uncaught Exception:', error);
  process.exit(1);
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (error) => {
  logger.error('Unhandled Rejection:', error);
  process.exit(1);
});

module.exports = server;
