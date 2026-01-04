const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const path = require('path');
const rateLimit = require('express-rate-limit');

// Import routes
const authRoutes = require('./routes/auth');
const searchRoutes = require('./routes/search');
const driveRoutes = require('./routes/drive');
const videoRoutes = require('./routes/video');
const userRoutes = require('./routes/user');
const analyticsRoutes = require('./routes/analytics');
const searchRoomRoutes = require('./routes/searchRoom');

// Import middleware
const { errorHandler } = require('./middleware/errorHandler');
const { notFound } = require('./middleware/notFound');
const logger = require('./utils/logger');

const app = express();

// Security middleware
app.use(helmet({
  contentSecurityPolicy: false, // We'll configure this later for production
  crossOriginEmbedderPolicy: false
}));

// CORS configuration
const corsOptions = {
  origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
  credentials: true,
  optionsSuccessStatus: 200
};
app.use(cors(corsOptions));

// Body parsing middleware
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));
app.use(cookieParser(process.env.COOKIE_SECRET));

// Compression middleware
app.use(compression());

// Logging middleware
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
} else {
  app.use(morgan('combined', {
    stream: {
      write: (message) => logger.info(message.trim())
    }
  }));
}

// Rate limiting
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW) * 60 * 1000 || 15 * 60 * 1000,
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
  message: 'Too many requests from this IP, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api/', limiter);

// Serve static files
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));
app.use(express.static(path.join(__dirname, '../frontend')));

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV,
    version: require('../package.json').version
  });
});

// API Documentation
app.get('/api/docs', (req, res) => {
  res.json({
    name: 'FeverSearch API',
    version: '2.0.0',
    description: 'Revolutionary platform with custom search, cloud drive, and video streaming - Powered by FeverDream',
    endpoints: {
      auth: {
        base: '/api/auth',
        routes: ['POST /register', 'POST /login', 'POST /logout', 'GET /me', 'POST /refresh']
      },
      search: {
        base: '/api/search',
        routes: ['GET /query', 'POST /index', 'GET /suggestions', 'GET /trends']
      },
      drive: {
        base: '/api/drive',
        routes: ['POST /upload', 'GET /files', 'GET /file/:id', 'DELETE /file/:id', 'POST /share/:id', 'GET /folder/:id']
      },
      video: {
        base: '/api/video',
        routes: ['POST /upload', 'GET /videos', 'GET /video/:id', 'POST /comment/:id', 'GET /stream/:id', 'POST /like/:id']
      },
      user: {
        base: '/api/user',
        routes: ['GET /profile', 'PUT /profile', 'GET /storage', 'GET /activity']
      },
      analytics: {
        base: '/api/analytics',
        routes: ['GET /dashboard', 'GET /usage', 'GET /search-stats', 'GET /video-stats']
      },
      rooms: {
        base: '/api/rooms',
        routes: ['POST /', 'GET /', 'GET /:roomId', 'POST /:roomId/join', 'POST /:roomId/search', 'POST /:roomId/share', 'DELETE /:roomId']
      }
    }
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/search', searchRoutes);
app.use('/api/drive', driveRoutes);
app.use('/api/video', videoRoutes);
app.use('/api/user', userRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/rooms', searchRoomRoutes);

// Serve frontend for all other routes (SPA)
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/pages/index.html'));
});

// Error handling middleware (must be last)
app.use(notFound);
app.use(errorHandler);

module.exports = app;
