const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const { protect, optionalAuth } = require('../middleware/auth');
const { nanoid } = require('nanoid');
const fs = require('fs').promises;

// Configure multer for video uploads
const storage = multer.diskStorage({
  destination: async (req, file, cb) => {
    const uploadPath = path.join(__dirname, '../../uploads/videos');
    try {
      await fs.mkdir(uploadPath, { recursive: true });
      cb(null, uploadPath);
    } catch (error) {
      cb(error);
    }
  },
  filename: (req, file, cb) => {
    const uniqueName = `${nanoid(12)}-${Date.now()}${path.extname(file.originalname)}`;
    cb(null, uniqueName);
  }
});

const upload = multer({
  storage,
  limits: {
    fileSize: parseInt(process.env.MAX_VIDEO_SIZE) || 10 * 1024 * 1024 * 1024 // 10GB
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['mp4', 'avi', 'mkv', 'mov', 'wmv', 'flv', 'webm'];
    const ext = path.extname(file.originalname).substring(1).toLowerCase();

    if (allowedTypes.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error(`Video type .${ext} is not allowed`));
    }
  }
});

// @route   POST /api/video/upload
// @desc    Upload video
// @access  Private
router.post('/upload', protect, upload.single('video'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, error: 'No video uploaded' });
    }

    const Video = require('../models/Video');
    const Analytics = require('../models/Analytics');

    const { title, description, tags, category, visibility } = req.body;

    // Create video record
    const video = await Video.create({
      uploader: req.user._id,
      title: title || req.file.originalname,
      description: description || '',
      tags: tags ? tags.split(',').map(t => t.trim()) : [],
      category: category || 'Other',
      visibility: visibility || 'public',
      originalFileName: req.file.originalname,
      filePath: req.file.path,
      fileSize: req.file.size,
      status: 'processing',
      isPublished: visibility === 'public'
    });

    // Log analytics
    await Analytics.create({
      user: req.user._id,
      eventType: 'video_upload',
      videoId: video._id,
      fileSize: req.file.size
    });

    // TODO: Trigger video processing/transcoding job

    res.status(201).json({
      success: true,
      message: 'Video uploaded successfully',
      data: { video }
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// @route   GET /api/video/videos
// @desc    Get all videos
// @access  Public
router.get('/videos', optionalAuth, async (req, res) => {
  try {
    const Video = require('../models/Video');
    const { category, search, sort = '-createdAt', page = 1, limit = 20 } = req.query;

    const query = { isDeleted: false, status: 'ready' };

    // Only show public videos to non-owners
    if (!req.user) {
      query.visibility = 'public';
      query.isPublished = true;
    } else {
      query.$or = [
        { visibility: 'public', isPublished: true },
        { uploader: req.user._id }
      ];
    }

    if (category) query.category = category;
    if (search) {
      query.$text = { $search: search };
    }

    const videos = await Video.find(query)
      .sort(sort)
      .limit(parseInt(limit))
      .skip((parseInt(page) - 1) * parseInt(limit))
      .populate('uploader', 'username displayName avatar')
      .select('-comments');

    const total = await Video.countDocuments(query);

    res.json({
      success: true,
      data: {
        videos,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / parseInt(limit))
        }
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// @route   GET /api/video/:id
// @desc    Get video details
// @access  Public
router.get('/:id', optionalAuth, async (req, res) => {
  try {
    const Video = require('../models/Video');
    const video = await Video.findOne({ videoId: req.params.id, isDeleted: false })
      .populate('uploader', 'username displayName avatar')
      .populate('comments.user', 'username displayName avatar');

    if (!video) {
      return res.status(404).json({ success: false, error: 'Video not found' });
    }

    // Check access permissions
    if (video.visibility === 'private' && (!req.user || video.uploader._id.toString() !== req.user._id.toString())) {
      return res.status(403).json({ success: false, error: 'This video is private' });
    }

    // Increment view count
    await video.incrementViews(req.user?._id);

    // Log analytics
    if (req.user) {
      const Analytics = require('../models/Analytics');
      await Analytics.create({
        user: req.user._id,
        eventType: 'video_view',
        videoId: video._id
      });
    }

    res.json({ success: true, data: { video } });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// @route   GET /api/video/stream/:id
// @desc    Stream video
// @access  Public
router.get('/stream/:id', optionalAuth, async (req, res) => {
  try {
    const Video = require('../models/Video');
    const video = await Video.findOne({ videoId: req.params.id });

    if (!video) {
      return res.status(404).json({ success: false, error: 'Video not found' });
    }

    // Check access permissions
    if (video.visibility === 'private' && (!req.user || video.uploader.toString() !== req.user._id.toString())) {
      return res.status(403).json({ success: false, error: 'Access denied' });
    }

    const videoPath = video.filePath;
    const stat = await fs.stat(videoPath);
    const fileSize = stat.size;
    const range = req.headers.range;

    if (range) {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
      const chunksize = (end - start) + 1;
      const file = require('fs').createReadStream(videoPath, { start, end });
      const head = {
        'Content-Range': `bytes ${start}-${end}/${fileSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunksize,
        'Content-Type': 'video/mp4'
      };

      res.writeHead(206, head);
      file.pipe(res);
    } else {
      const head = {
        'Content-Length': fileSize,
        'Content-Type': 'video/mp4'
      };
      res.writeHead(200, head);
      require('fs').createReadStream(videoPath).pipe(res);
    }
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// @route   POST /api/video/like/:id
// @desc    Like/unlike video
// @access  Private
router.post('/like/:id', protect, async (req, res) => {
  try {
    const Video = require('../models/Video');
    const video = await Video.findOne({ videoId: req.params.id });

    if (!video) {
      return res.status(404).json({ success: false, error: 'Video not found' });
    }

    const liked = await video.toggleLike(req.user._id);

    // Log analytics
    const Analytics = require('../models/Analytics');
    await Analytics.create({
      user: req.user._id,
      eventType: 'video_like',
      videoId: video._id,
      metadata: { action: liked ? 'like' : 'unlike' }
    });

    res.json({
      success: true,
      data: {
        liked,
        likeCount: video.likeCount
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// @route   POST /api/video/comment/:id
// @desc    Add comment to video
// @access  Private
router.post('/comment/:id', protect, async (req, res) => {
  try {
    const Video = require('../models/Video');
    const video = await Video.findOne({ videoId: req.params.id });

    if (!video) {
      return res.status(404).json({ success: false, error: 'Video not found' });
    }

    const { content } = req.body;

    if (!content || content.trim().length === 0) {
      return res.status(400).json({ success: false, error: 'Comment content is required' });
    }

    const comment = await video.addComment(req.user._id, content);

    // Log analytics
    const Analytics = require('../models/Analytics');
    await Analytics.create({
      user: req.user._id,
      eventType: 'video_comment',
      videoId: video._id
    });

    // Emit real-time event
    const { getIO } = require('../services/socket');
    const io = getIO();
    if (io) {
      io.to(`video:${req.params.id}`).emit('comment:added', {
        comment,
        user: {
          id: req.user._id,
          username: req.user.username,
          displayName: req.user.displayName,
          avatar: req.user.avatar
        }
      });
    }

    res.status(201).json({
      success: true,
      data: { comment }
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

module.exports = router;
