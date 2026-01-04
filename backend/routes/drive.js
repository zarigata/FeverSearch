const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const { protect } = require('../middleware/auth');
const { nanoid } = require('nanoid');
const fs = require('fs').promises;

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: async (req, file, cb) => {
    const uploadPath = path.join(__dirname, '../../uploads/files');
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
    fileSize: parseInt(process.env.MAX_FILE_SIZE) || 5 * 1024 * 1024 * 1024 // 5GB
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = process.env.ALLOWED_FILE_TYPES?.split(',') || [];
    const ext = path.extname(file.originalname).substring(1).toLowerCase();

    if (allowedTypes.length === 0 || allowedTypes.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error(`File type .${ext} is not allowed`));
    }
  }
});

// @route   POST /api/drive/upload
// @desc    Upload file
// @access  Private
router.post('/upload', protect, upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, error: 'No file uploaded' });
    }

    const File = require('../models/File');
    const Analytics = require('../models/Analytics');

    // Check storage quota
    if (!req.user.hasStorageAvailable(req.file.size)) {
      await fs.unlink(req.file.path); // Delete uploaded file
      return res.status(403).json({
        success: false,
        error: 'Storage quota exceeded'
      });
    }

    // Determine file type
    const ext = path.extname(req.file.originalname).substring(1).toLowerCase();
    let fileType = 'other';
    if (['jpg', 'jpeg', 'png', 'gif', 'svg', 'webp'].includes(ext)) fileType = 'image';
    else if (['mp4', 'avi', 'mkv', 'mov'].includes(ext)) fileType = 'video';
    else if (['mp3', 'wav', 'flac', 'ogg'].includes(ext)) fileType = 'audio';
    else if (['pdf', 'doc', 'docx', 'txt', 'xls', 'xlsx', 'ppt', 'pptx'].includes(ext)) fileType = 'document';
    else if (['zip', 'rar', '7z', 'tar', 'gz'].includes(ext)) fileType = 'archive';

    // Create file record
    const file = await File.create({
      owner: req.user._id,
      fileName: req.file.filename,
      originalName: req.file.originalname,
      filePath: req.file.path,
      fileSize: req.file.size,
      mimeType: req.file.mimetype,
      fileType,
      extension: ext,
      folder: req.body.folderId || null,
      description: req.body.description || '',
      status: 'ready'
    });

    // Update user storage
    await req.user.updateStorageUsed(req.file.size);

    // Log analytics
    await Analytics.create({
      user: req.user._id,
      eventType: 'file_upload',
      fileId: file._id,
      fileType,
      fileSize: req.file.size
    });

    res.status(201).json({
      success: true,
      message: 'File uploaded successfully',
      data: { file }
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// @route   GET /api/drive/files
// @desc    Get user's files
// @access  Private
router.get('/files', protect, async (req, res) => {
  try {
    const File = require('../models/File');
    const { folder, type, search, page = 1, limit = 50 } = req.query;

    const query = { owner: req.user._id, isDeleted: false };

    if (folder) query.folder = folder;
    if (type) query.fileType = type;
    if (search) {
      query.$text = { $search: search };
    }

    const files = await File.find(query)
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .skip((parseInt(page) - 1) * parseInt(limit))
      .populate('folder', 'name');

    const total = await File.countDocuments(query);

    res.json({
      success: true,
      data: {
        files,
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

// @route   GET /api/drive/file/:id
// @desc    Get file details
// @access  Private
router.get('/file/:id', protect, async (req, res) => {
  try {
    const File = require('../models/File');
    const file = await File.findById(req.params.id);

    if (!file || file.isDeleted) {
      return res.status(404).json({ success: false, error: 'File not found' });
    }

    if (!file.hasAccess(req.user._id)) {
      return res.status(403).json({ success: false, error: 'Access denied' });
    }

    await file.incrementViews();

    res.json({ success: true, data: { file } });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// @route   DELETE /api/drive/file/:id
// @desc    Delete file
// @access  Private
router.delete('/file/:id', protect, async (req, res) => {
  try {
    const File = require('../models/File');
    const file = await File.findById(req.params.id);

    if (!file) {
      return res.status(404).json({ success: false, error: 'File not found' });
    }

    if (file.owner.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, error: 'Not authorized' });
    }

    await file.softDelete();
    await req.user.updateStorageUsed(-file.fileSize);

    res.json({ success: true, message: 'File deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// @route   POST /api/drive/share/:id
// @desc    Share file
// @access  Private
router.post('/share/:id', protect, async (req, res) => {
  try {
    const File = require('../models/File');
    const file = await File.findById(req.params.id);

    if (!file) {
      return res.status(404).json({ success: false, error: 'File not found' });
    }

    if (file.owner.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, error: 'Not authorized' });
    }

    const shareLink = file.generateShareLink();
    file.isPublic = req.body.isPublic || false;
    await file.save();

    res.json({
      success: true,
      data: {
        shareLink: `${process.env.CLIENT_URL}/share/${shareLink}`
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// @route   GET /api/drive/folder/:id
// @desc    Get folder contents
// @access  Private
router.get('/folder/:id', protect, async (req, res) => {
  try {
    const Folder = require('../models/Folder');
    const File = require('../models/File');

    const folder = await Folder.findById(req.params.id);

    if (!folder || folder.isDeleted) {
      return res.status(404).json({ success: false, error: 'Folder not found' });
    }

    if (folder.owner.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, error: 'Not authorized' });
    }

    const subfolders = await Folder.find({ parent: folder._id, isDeleted: false });
    const files = await File.find({ folder: folder._id, isDeleted: false });

    res.json({
      success: true,
      data: { folder, subfolders, files }
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

module.exports = router;
