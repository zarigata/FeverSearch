const mongoose = require('mongoose');

const analyticsSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  eventType: {
    type: String,
    required: true,
    enum: [
      'search',
      'file_upload',
      'file_download',
      'file_view',
      'video_upload',
      'video_view',
      'video_like',
      'video_comment',
      'login',
      'logout',
      'registration',
      'profile_update',
      'share_created',
      'folder_created',
      'page_view'
    ],
    index: true
  },
  metadata: mongoose.Schema.Types.Mixed,

  // Search-specific data
  searchQuery: String,
  searchResults: Number,
  searchClickPosition: Number,
  searchClickUrl: String,

  // File-specific data
  fileId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'File'
  },
  fileType: String,
  fileSize: Number,

  // Video-specific data
  videoId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Video'
  },
  watchTime: Number, // in seconds
  videoQuality: String,

  // Session data
  sessionId: String,
  ipAddress: String,
  userAgent: String,
  device: {
    type: String,
    enum: ['desktop', 'mobile', 'tablet', 'other']
  },
  browser: String,
  os: String,
  location: {
    country: String,
    city: String,
    coordinates: {
      latitude: Number,
      longitude: Number
    }
  },

  // Referrer information
  referrer: String,
  referrerDomain: String,

  // Performance metrics
  loadTime: Number, // milliseconds
  responseTime: Number // milliseconds
}, {
  timestamps: true
});

// Indexes for efficient querying
analyticsSchema.index({ user: 1, eventType: 1, createdAt: -1 });
analyticsSchema.index({ eventType: 1, createdAt: -1 });
analyticsSchema.index({ createdAt: -1 });
analyticsSchema.index({ sessionId: 1 });
analyticsSchema.index({ searchQuery: 'text' });

// TTL index to auto-delete old analytics data after 90 days
analyticsSchema.index({ createdAt: 1 }, { expireAfterSeconds: 7776000 }); // 90 days

module.exports = mongoose.model('Analytics', analyticsSchema);
