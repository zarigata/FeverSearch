const mongoose = require('mongoose');
const { nanoid } = require('nanoid');

const fileSchema = new mongoose.Schema({
  fileId: {
    type: String,
    default: () => nanoid(12),
    unique: true,
    index: true
  },
  owner: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  fileName: {
    type: String,
    required: [true, 'File name is required'],
    trim: true
  },
  originalName: {
    type: String,
    required: true
  },
  filePath: {
    type: String,
    required: true
  },
  fileSize: {
    type: Number,
    required: true
  },
  mimeType: {
    type: String,
    required: true
  },
  fileType: {
    type: String,
    enum: ['document', 'image', 'video', 'audio', 'archive', 'other'],
    required: true
  },
  extension: {
    type: String,
    required: true
  },

  // File organization
  folder: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Folder',
    default: null
  },
  tags: [{
    type: String,
    trim: true
  }],
  description: {
    type: String,
    maxlength: 1000
  },

  // Sharing and permissions
  isPublic: {
    type: Boolean,
    default: false
  },
  shareLink: {
    type: String,
    unique: true,
    sparse: true
  },
  sharePassword: String,
  shareExpires: Date,
  sharedWith: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    permission: {
      type: String,
      enum: ['view', 'download', 'edit'],
      default: 'view'
    },
    sharedAt: {
      type: Date,
      default: Date.now
    }
  }],

  // File metadata
  checksum: String, // MD5 or SHA256 hash
  version: {
    type: Number,
    default: 1
  },
  versions: [{
    versionNumber: Number,
    filePath: String,
    fileSize: Number,
    uploadedAt: Date,
    checksum: String
  }],

  // Preview and thumbnails
  thumbnail: String,
  preview: String,
  hasPreview: {
    type: Boolean,
    default: false
  },

  // Analytics
  downloadCount: {
    type: Number,
    default: 0
  },
  viewCount: {
    type: Number,
    default: 0
  },
  lastAccessed: Date,

  // Virus scanning
  scanned: {
    type: Boolean,
    default: false
  },
  scanResult: {
    type: String,
    enum: ['clean', 'infected', 'suspicious', 'pending'],
    default: 'pending'
  },
  scanDate: Date,

  // Status
  status: {
    type: String,
    enum: ['uploading', 'processing', 'ready', 'error', 'deleted'],
    default: 'uploading'
  },
  errorMessage: String,

  // Soft delete
  isDeleted: {
    type: Boolean,
    default: false
  },
  deletedAt: Date,

  // Encryption
  isEncrypted: {
    type: Boolean,
    default: false
  },
  encryptionMethod: String
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for performance
fileSchema.index({ owner: 1, isDeleted: 1 });
fileSchema.index({ folder: 1, isDeleted: 1 });
fileSchema.index({ shareLink: 1 });
fileSchema.index({ createdAt: -1 });
fileSchema.index({ fileName: 'text', description: 'text', tags: 'text' });

// Virtual for human-readable file size
fileSchema.virtual('fileSizeFormatted').get(function() {
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
  if (this.fileSize === 0) return '0 Bytes';
  const i = Math.floor(Math.log(this.fileSize) / Math.log(1024));
  return Math.round(this.fileSize / Math.pow(1024, i) * 100) / 100 + ' ' + sizes[i];
});

// Generate unique share link
fileSchema.methods.generateShareLink = function() {
  this.shareLink = nanoid(16);
  return this.shareLink;
};

// Increment download count
fileSchema.methods.incrementDownloads = async function() {
  this.downloadCount += 1;
  this.lastAccessed = Date.now();
  await this.save();
};

// Increment view count
fileSchema.methods.incrementViews = async function() {
  this.viewCount += 1;
  this.lastAccessed = Date.now();
  await this.save();
};

// Soft delete
fileSchema.methods.softDelete = async function() {
  this.isDeleted = true;
  this.deletedAt = Date.now();
  await this.save();
};

// Check if user has access
fileSchema.methods.hasAccess = function(userId) {
  // Owner always has access
  if (this.owner.toString() === userId.toString()) {
    return true;
  }

  // Check if public
  if (this.isPublic) {
    return true;
  }

  // Check if shared with user
  return this.sharedWith.some(share => share.user.toString() === userId.toString());
};

module.exports = mongoose.model('File', fileSchema);
