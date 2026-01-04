const socketIO = require('socket.io');
const jwt = require('jsonwebtoken');
const logger = require('../utils/logger');

let io;

exports.initializeSocketIO = (server) => {
  io = socketIO(server, {
    cors: {
      origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
      credentials: true
    },
    transports: ['websocket', 'polling']
  });

  // Authentication middleware for socket connections
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth.token || socket.handshake.headers.authorization?.split(' ')[1];

      if (!token) {
        // Allow anonymous connections but mark them
        socket.userId = null;
        socket.isAnonymous = true;
        return next();
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      socket.userId = decoded.id;
      socket.username = decoded.username;
      socket.isAnonymous = false;

      next();
    } catch (error) {
      logger.error('Socket authentication error:', error);
      socket.userId = null;
      socket.isAnonymous = true;
      next(); // Allow connection but as anonymous
    }
  });

  // Connection handler
  io.on('connection', (socket) => {
    logger.info(`Socket connected: ${socket.id} ${socket.username ? `(User: ${socket.username})` : '(Anonymous)'}`);

    // Join user's personal room for notifications
    if (socket.userId) {
      socket.join(`user:${socket.userId}`);
    }

    // Handle video watching
    socket.on('watch:video', (videoId) => {
      socket.join(`video:${videoId}`);
      logger.debug(`User ${socket.username || 'Anonymous'} joined video room: ${videoId}`);

      // Notify others in the room
      socket.to(`video:${videoId}`).emit('viewer:joined', {
        socketId: socket.id,
        username: socket.username
      });
    });

    // Handle leaving video
    socket.on('leave:video', (videoId) => {
      socket.leave(`video:${videoId}`);
      socket.to(`video:${videoId}`).emit('viewer:left', {
        socketId: socket.id,
        username: socket.username
      });
    });

    // Real-time comments
    socket.on('comment:new', async (data) => {
      const { videoId, comment } = data;

      // Broadcast to all users watching this video
      io.to(`video:${videoId}`).emit('comment:added', {
        comment,
        user: {
          id: socket.userId,
          username: socket.username
        },
        timestamp: new Date()
      });
    });

    // Real-time likes
    socket.on('video:like', (data) => {
      const { videoId, action } = data; // action: 'like' or 'unlike'

      socket.to(`video:${videoId}`).emit('video:liked', {
        userId: socket.userId,
        action,
        timestamp: new Date()
      });
    });

    // File upload progress
    socket.on('upload:progress', (data) => {
      const { fileId, progress } = data;

      io.to(`user:${socket.userId}`).emit('upload:update', {
        fileId,
        progress
      });
    });

    // Search suggestions (real-time)
    socket.on('search:typing', async (query) => {
      // In a real implementation, this would fetch suggestions from the search index
      // For now, we'll emit a placeholder response
      socket.emit('search:suggestions', {
        query,
        suggestions: [] // Will be populated by search service
      });
    });

    // Collaborative editing (future feature)
    socket.on('doc:join', (docId) => {
      socket.join(`doc:${docId}`);
      logger.debug(`User ${socket.username} joined document: ${docId}`);
    });

    socket.on('doc:edit', (data) => {
      const { docId, changes } = data;
      socket.to(`doc:${docId}`).emit('doc:updated', {
        changes,
        user: {
          id: socket.userId,
          username: socket.username
        }
      });
    });

    // Typing indicators
    socket.on('typing:start', (data) => {
      const { room } = data;
      socket.to(room).emit('user:typing', {
        userId: socket.userId,
        username: socket.username
      });
    });

    socket.on('typing:stop', (data) => {
      const { room } = data;
      socket.to(room).emit('user:stopped-typing', {
        userId: socket.userId
      });
    });

    // Notification acknowledgment
    socket.on('notification:read', (notificationId) => {
      // Mark notification as read in database
      logger.debug(`Notification ${notificationId} read by user ${socket.userId}`);
    });

    // Disconnect handler
    socket.on('disconnect', () => {
      logger.info(`Socket disconnected: ${socket.id}`);
    });

    // Error handler
    socket.on('error', (error) => {
      logger.error('Socket error:', error);
    });
  });

  logger.info('✅ Socket.IO initialized');
  return io;
};

// Helper function to send notifications to specific users
exports.sendNotification = (userId, notification) => {
  if (!io) {
    logger.warn('Socket.IO not initialized');
    return;
  }

  io.to(`user:${userId}`).emit('notification', notification);
};

// Broadcast to all connected clients
exports.broadcast = (event, data) => {
  if (!io) {
    logger.warn('Socket.IO not initialized');
    return;
  }

  io.emit(event, data);
};

// Send to specific room
exports.sendToRoom = (room, event, data) => {
  if (!io) {
    logger.warn('Socket.IO not initialized');
    return;
  }

  io.to(room).emit(event, data);
};

// Get IO instance
exports.getIO = () => io;

module.exports = exports;
