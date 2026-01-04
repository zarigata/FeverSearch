const mongoose = require('mongoose');

const searchIndexSchema = new mongoose.Schema({
  url: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  domain: {
    type: String,
    required: true,
    index: true
  },
  title: {
    type: String,
    required: true
  },
  description: {
    type: String,
    default: ''
  },
  content: {
    type: String,
    required: true
  },
  headings: {
    h1: [String],
    h2: [String],
    h3: [String]
  },
  keywords: [{
    type: String,
    trim: true
  }],
  metaTags: {
    author: String,
    ogTitle: String,
    ogDescription: String,
    ogImage: String,
    canonical: String
  },

  // Links
  internalLinks: [String],
  externalLinks: [String],
  backlinks: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'SearchIndex'
  }],

  // Page metrics
  pageRank: {
    type: Number,
    default: 0,
    index: true
  },
  relevanceScore: {
    type: Number,
    default: 0
  },
  qualityScore: {
    type: Number,
    default: 0
  },
  trustScore: {
    type: Number,
    default: 0
  },

  // Content analysis
  wordCount: Number,
  language: {
    type: String,
    default: 'en'
  },
  readingTime: Number, // in minutes

  // Technical details
  statusCode: Number,
  contentType: String,
  charset: String,
  loadTime: Number, // in milliseconds
  pageSize: Number, // in bytes

  // Social metrics
  socialShares: {
    facebook: { type: Number, default: 0 },
    twitter: { type: Number, default: 0 },
    linkedin: { type: Number, default: 0 },
    reddit: { type: Number, default: 0 }
  },

  // Crawl information
  lastCrawled: {
    type: Date,
    default: Date.now,
    index: true
  },
  crawlFrequency: {
    type: String,
    enum: ['daily', 'weekly', 'monthly', 'rarely'],
    default: 'weekly'
  },
  crawlDepth: Number,
  crawlErrors: [{
    date: Date,
    error: String
  }],

  // SEO data
  robots: {
    index: { type: Boolean, default: true },
    follow: { type: Boolean, default: true }
  },
  sitemap: String,
  favicon: String,

  // Search statistics
  clickCount: {
    type: Number,
    default: 0
  },
  impressionCount: {
    type: Number,
    default: 0
  },
  ctr: {
    type: Number,
    default: 0
  }, // Click-through rate

  // Indexing status
  indexed: {
    type: Boolean,
    default: true
  },
  indexedAt: {
    type: Date,
    default: Date.now
  },
  needsReindex: {
    type: Boolean,
    default: false
  },

  // Content flags
  hasImages: Boolean,
  hasVideos: Boolean,
  hasAudio: Boolean,
  hasForms: Boolean,
  isSecure: Boolean, // HTTPS

  // Mobile optimization
  isMobileFriendly: {
    type: Boolean,
    default: false
  },

  // Spam detection
  isSpam: {
    type: Boolean,
    default: false
  },
  spamScore: {
    type: Number,
    default: 0
  },

  // Categories
  categories: [{
    type: String,
    enum: [
      'news',
      'blog',
      'ecommerce',
      'education',
      'entertainment',
      'finance',
      'health',
      'technology',
      'sports',
      'travel',
      'social',
      'other'
    ]
  }],

  // User-generated content
  isUserContent: {
    type: Boolean,
    default: false
  },
  contentCreator: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },

  // Structured data
  structuredData: mongoose.Schema.Types.Mixed,

  // Update tracking
  lastModified: Date,
  updateFrequency: String,
  changeHistory: [{
    date: Date,
    changeType: String,
    summary: String
  }]
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Text indexes for full-text search
searchIndexSchema.index({
  title: 'text',
  description: 'text',
  content: 'text',
  keywords: 'text'
}, {
  weights: {
    title: 10,
    keywords: 8,
    description: 5,
    content: 1
  },
  name: 'search_text_index'
});

// Compound indexes for complex queries
searchIndexSchema.index({ pageRank: -1, relevanceScore: -1 });
searchIndexSchema.index({ domain: 1, indexed: 1 });
searchIndexSchema.index({ lastCrawled: 1, indexed: 1 });
searchIndexSchema.index({ categories: 1, indexed: 1 });

// Calculate relevance score
searchIndexSchema.methods.calculateRelevanceScore = function(searchQuery) {
  const queryWords = searchQuery.toLowerCase().split(' ');
  let score = 0;

  // Title matches (highest weight)
  queryWords.forEach(word => {
    if (this.title.toLowerCase().includes(word)) {
      score += 10;
    }
  });

  // Description matches
  queryWords.forEach(word => {
    if (this.description.toLowerCase().includes(word)) {
      score += 5;
    }
  });

  // Keyword matches
  queryWords.forEach(word => {
    if (this.keywords.some(kw => kw.toLowerCase().includes(word))) {
      score += 8;
    }
  });

  // Content matches (lower weight but consider frequency)
  const contentLower = this.content.toLowerCase();
  queryWords.forEach(word => {
    const matches = (contentLower.match(new RegExp(word, 'gi')) || []).length;
    score += Math.min(matches, 10); // Cap at 10 points per word
  });

  this.relevanceScore = score;
  return score;
};

// Calculate quality score
searchIndexSchema.methods.calculateQualityScore = function() {
  let score = 0;

  // Content length (sweet spot: 1000-2000 words)
  if (this.wordCount >= 1000 && this.wordCount <= 2000) {
    score += 20;
  } else if (this.wordCount >= 500) {
    score += 10;
  }

  // Has proper headings
  if (this.headings.h1.length > 0) score += 10;
  if (this.headings.h2.length > 0) score += 5;

  // SEO metadata
  if (this.metaTags.ogTitle) score += 5;
  if (this.metaTags.ogDescription) score += 5;

  // HTTPS
  if (this.isSecure) score += 10;

  // Mobile friendly
  if (this.isMobileFriendly) score += 15;

  // Rich content
  if (this.hasImages) score += 5;
  if (this.hasVideos) score += 10;

  // Load time (faster is better)
  if (this.loadTime < 1000) score += 15;
  else if (this.loadTime < 3000) score += 10;
  else if (this.loadTime < 5000) score += 5;

  this.qualityScore = score;
  return score;
};

// Increment click count
searchIndexSchema.methods.incrementClicks = async function() {
  this.clickCount += 1;
  this.ctr = (this.clickCount / Math.max(this.impressionCount, 1)) * 100;
  await this.save();
};

// Increment impression count
searchIndexSchema.methods.incrementImpressions = async function() {
  this.impressionCount += 1;
  this.ctr = (this.clickCount / this.impressionCount) * 100;
  await this.save();
};

// Mark for reindexing
searchIndexSchema.methods.markForReindex = async function() {
  this.needsReindex = true;
  await this.save();
};

module.exports = mongoose.model('SearchIndex', searchIndexSchema);
