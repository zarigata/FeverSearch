const puppeteer = require('puppeteer');
const cheerio = require('cheerio');
const axios = require('axios');
const url = require('url');
const logger = require('../utils/logger');
const SearchIndex = require('../models/SearchIndex');

class WebCrawler {
  constructor(options = {}) {
    this.maxDepth = options.maxDepth || parseInt(process.env.CRAWLER_MAX_DEPTH) || 3;
    this.maxPages = options.maxPages || parseInt(process.env.CRAWLER_MAX_PAGES) || 1000;
    this.concurrentRequests = options.concurrentRequests || parseInt(process.env.CRAWLER_CONCURRENT_REQUESTS) || 5;
    this.requestDelay = options.requestDelay || parseInt(process.env.CRAWLER_REQUEST_DELAY) || 1000;

    this.visited = new Set();
    this.queue = [];
    this.pagesCrawled = 0;
    this.browser = null;
  }

  async initialize() {
    logger.info('🕷️ Initializing web crawler...');
    this.browser = await puppeteer.launch({
      headless: 'new',
      args: ['--no-sandbox', '--disable-setuid-sandbox']
    });
    logger.info('✅ Crawler initialized');
  }

  async crawl(startUrl, depth = 0) {
    if (depth > this.maxDepth || this.pagesCrawled >= this.maxPages) {
      return;
    }

    if (this.visited.has(startUrl)) {
      return;
    }

    try {
      logger.info(`Crawling: ${startUrl} (Depth: ${depth})`);

      this.visited.add(startUrl);
      this.pagesCrawled++;

      const pageData = await this.fetchPage(startUrl);

      if (!pageData) {
        return;
      }

      // Index the page
      await this.indexPage(pageData);

      // Extract and queue links
      if (depth < this.maxDepth) {
        const links = this.extractLinks(pageData.content, startUrl);

        for (const link of links) {
          if (!this.visited.has(link) && this.isSameDomain(startUrl, link)) {
            await this.delay(this.requestDelay);
            await this.crawl(link, depth + 1);
          }
        }
      }

    } catch (error) {
      logger.error(`Error crawling ${startUrl}:`, error.message);
    }
  }

  async fetchPage(pageUrl) {
    try {
      const startTime = Date.now();
      const page = await this.browser.newPage();

      // Set user agent
      await page.setUserAgent('ZariSearch-Bot/1.0 (+https://zarisearch.com/bot)');

      // Set timeout
      await page.setDefaultNavigationTimeout(30000);

      // Navigate to page
      const response = await page.goto(pageUrl, {
        waitUntil: 'networkidle2'
      });

      const loadTime = Date.now() - startTime;

      // Get page content
      const content = await page.content();
      const statusCode = response.status();

      // Get page title
      const title = await page.title();

      // Get meta tags
      const metaTags = await page.evaluate(() => {
        const tags = {};
        document.querySelectorAll('meta').forEach(meta => {
          const name = meta.getAttribute('name') || meta.getAttribute('property');
          const content = meta.getAttribute('content');
          if (name && content) {
            tags[name] = content;
          }
        });
        return tags;
      });

      // Get structured data
      const structuredData = await page.evaluate(() => {
        const scripts = Array.from(document.querySelectorAll('script[type="application/ld+json"]'));
        return scripts.map(script => {
          try {
            return JSON.parse(script.textContent);
          } catch {
            return null;
          }
        }).filter(Boolean);
      });

      await page.close();

      // Parse with Cheerio
      const $ = cheerio.load(content);

      // Extract data
      const data = {
        url: pageUrl,
        domain: this.getDomain(pageUrl),
        title: title || $('title').text() || '',
        description: metaTags.description || metaTags['og:description'] || '',
        content: this.extractTextContent($),
        headings: this.extractHeadings($),
        keywords: this.extractKeywords($, title, metaTags.description || ''),
        metaTags: {
          author: metaTags.author,
          ogTitle: metaTags['og:title'],
          ogDescription: metaTags['og:description'],
          ogImage: metaTags['og:image'],
          canonical: $('link[rel="canonical"]').attr('href')
        },
        internalLinks: [],
        externalLinks: [],
        statusCode,
        contentType: response.headers()['content-type'],
        loadTime,
        pageSize: Buffer.byteLength(content, 'utf8'),
        wordCount: this.countWords(this.extractTextContent($)),
        hasImages: $('img').length > 0,
        hasVideos: $('video').length > 0 || $('iframe[src*="youtube"]').length > 0,
        hasAudio: $('audio').length > 0,
        hasForms: $('form').length > 0,
        isSecure: pageUrl.startsWith('https://'),
        isMobileFriendly: this.checkMobileFriendly($),
        structuredData: structuredData.length > 0 ? structuredData : null,
        robots: this.parseRobots(metaTags.robots),
        favicon: $('link[rel="icon"]').attr('href') || $('link[rel="shortcut icon"]').attr('href'),
        lastModified: response.headers()['last-modified'],
        crawledAt: new Date()
      };

      return data;

    } catch (error) {
      logger.error(`Fetch error for ${pageUrl}:`, error.message);
      return null;
    }
  }

  extractTextContent($) {
    // Remove script and style elements
    $('script, style, nav, footer, header').remove();

    // Get text from body
    const text = $('body').text();

    // Clean up whitespace
    return text.replace(/\s+/g, ' ').trim();
  }

  extractHeadings($) {
    return {
      h1: $('h1').map((i, el) => $(el).text().trim()).get(),
      h2: $('h2').map((i, el) => $(el).text().trim()).get(),
      h3: $('h3').map((i, el) => $(el).text().trim()).get()
    };
  }

  extractKeywords($, title, description) {
    // Extract keywords from meta tag
    const metaKeywords = $('meta[name="keywords"]').attr('content');

    if (metaKeywords) {
      return metaKeywords.split(',').map(k => k.trim()).filter(Boolean);
    }

    // Generate keywords from title and description
    const text = (title + ' ' + description).toLowerCase();
    const words = text.match(/\b[a-z]{4,}\b/g) || [];

    // Count word frequency
    const frequency = {};
    words.forEach(word => {
      frequency[word] = (frequency[word] || 0) + 1;
    });

    // Get top 10 most frequent words
    return Object.entries(frequency)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([word]) => word);
  }

  extractLinks(content, baseUrl) {
    const $ = cheerio.load(content);
    const links = [];

    $('a[href]').each((i, el) => {
      const href = $(el).attr('href');
      if (href) {
        try {
          const absoluteUrl = url.resolve(baseUrl, href);
          const parsed = url.parse(absoluteUrl);

          // Only HTTP(S) links
          if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
            links.push(absoluteUrl.split('#')[0]); // Remove fragment
          }
        } catch (error) {
          // Invalid URL, skip
        }
      }
    });

    return [...new Set(links)]; // Remove duplicates
  }

  getDomain(pageUrl) {
    try {
      const parsed = url.parse(pageUrl);
      return parsed.hostname;
    } catch {
      return '';
    }
  }

  isSameDomain(url1, url2) {
    return this.getDomain(url1) === this.getDomain(url2);
  }

  countWords(text) {
    return text.split(/\s+/).filter(Boolean).length;
  }

  checkMobileFriendly($) {
    const viewport = $('meta[name="viewport"]').attr('content');
    return viewport && viewport.includes('width=device-width');
  }

  parseRobots(robotsContent) {
    if (!robotsContent) {
      return { index: true, follow: true };
    }

    return {
      index: !robotsContent.toLowerCase().includes('noindex'),
      follow: !robotsContent.toLowerCase().includes('nofollow')
    };
  }

  async indexPage(pageData) {
    try {
      // Check if page already exists
      let page = await SearchIndex.findOne({ url: pageData.url });

      if (page) {
        // Update existing page
        Object.assign(page, pageData);
        page.lastCrawled = new Date();
        page.needsReindex = false;
      } else {
        // Create new page
        page = new SearchIndex(pageData);
      }

      // Calculate quality and relevance scores
      page.calculateQualityScore();

      // Set crawl frequency based on update patterns
      page.crawlFrequency = this.determineCrawlFrequency(page);

      await page.save();

      logger.info(`✅ Indexed: ${pageData.title} (${pageData.url})`);

    } catch (error) {
      logger.error(`Error indexing ${pageData.url}:`, error.message);
    }
  }

  determineCrawlFrequency(page) {
    // News sites and frequently updated content
    if (page.categories?.includes('news')) {
      return 'daily';
    }

    // Blogs and active sites
    if (page.categories?.includes('blog')) {
      return 'weekly';
    }

    // Static content
    return 'monthly';
  }

  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  async close() {
    if (this.browser) {
      await this.browser.close();
      logger.info('🛑 Crawler closed');
    }
  }

  getStats() {
    return {
      pagesCrawled: this.pagesCrawled,
      pagesVisited: this.visited.size,
      queueSize: this.queue.length
    };
  }
}

// CLI usage
if (require.main === module) {
  const startUrl = process.argv[2];

  if (!startUrl) {
    console.log('Usage: node crawler.js <start-url>');
    process.exit(1);
  }

  (async () => {
    const crawler = new WebCrawler({
      maxDepth: 2,
      maxPages: 100
    });

    await crawler.initialize();

    try {
      await crawler.crawl(startUrl);

      const stats = crawler.getStats();
      console.log('\n✅ Crawling completed!');
      console.log(`Pages crawled: ${stats.pagesCrawled}`);
      console.log(`Pages visited: ${stats.pagesVisited}`);

    } finally {
      await crawler.close();
      process.exit(0);
    }
  })();
}

module.exports = WebCrawler;
