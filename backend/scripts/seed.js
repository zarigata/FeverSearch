/**
 * ZariSearch Tool - Seed Script
 * Populates database with sample data for testing
 */

require('dotenv').config();
const mongoose = require('mongoose');
const SearchIndex = require('../models/SearchIndex');
const logger = require('../utils/logger');

async function seedDatabase() {
  try {
    console.log('\n🌱 Seeding database with sample data...\n');

    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ Connected to MongoDB');

    // Sample web pages for search
    const samplePages = [
      {
        url: 'https://example.com/what-is-ai',
        domain: 'example.com',
        title: 'What is Artificial Intelligence?',
        description: 'Artificial Intelligence (AI) is the simulation of human intelligence by machines.',
        content: 'Artificial Intelligence (AI) is the simulation of human intelligence processes by machines, especially computer systems. These processes include learning, reasoning, and self-correction. AI has applications in expert systems, natural language processing, speech recognition and machine vision.',
        headings: {
          h1: ['What is Artificial Intelligence?'],
          h2: ['Definition of AI', 'Types of AI', 'Applications'],
          h3: ['Machine Learning', 'Deep Learning', 'Neural Networks']
        },
        keywords: ['artificial intelligence', 'AI', 'machine learning', 'technology'],
        pageRank: 85,
        qualityScore: 90,
        trustScore: 95,
        wordCount: 1250,
        isSecure: true,
        isMobileFriendly: true,
        indexed: true,
        categories: ['technology'],
        lastCrawled: new Date()
      },
      {
        url: 'https://example.com/how-to-bake-cake',
        domain: 'example.com',
        title: 'How to Bake a Chocolate Cake - Step by Step Guide',
        description: 'Learn how to bake a delicious chocolate cake with this easy step-by-step recipe.',
        content: 'To bake a chocolate cake: 1. Preheat oven to 350°F. 2. Mix dry ingredients: 2 cups flour, 1.5 cups sugar, 3/4 cup cocoa powder. 3. Add wet ingredients: 2 eggs, 1 cup milk, 1/2 cup oil. 4. Mix until smooth. 5. Pour into greased pan. 6. Bake for 30-35 minutes. 7. Let cool and frost.',
        headings: {
          h1: ['How to Bake a Chocolate Cake'],
          h2: ['Ingredients', 'Instructions', 'Tips'],
          h3: ['Preparation', 'Baking', 'Frosting']
        },
        keywords: ['chocolate cake', 'baking', 'recipe', 'dessert'],
        pageRank: 78,
        qualityScore: 85,
        trustScore: 88,
        wordCount: 850,
        isSecure: true,
        isMobileFriendly: true,
        indexed: true,
        categories: ['food'],
        lastCrawled: new Date()
      },
      {
        url: 'https://example.com/climate-change-facts',
        domain: 'example.com',
        title: 'Climate Change Facts and Statistics 2026',
        description: 'Latest facts, statistics, and scientific consensus on climate change and global warming.',
        content: 'Climate change is real and primarily caused by human activities. The Earth\'s average temperature has risen by 1.1°C since pre-industrial times. Sea levels are rising at 3.3mm per year. Arctic ice is melting rapidly. Carbon dioxide levels are at 420 ppm, the highest in 800,000 years.',
        headings: {
          h1: ['Climate Change Facts'],
          h2: ['Temperature Rise', 'Sea Level Rise', 'Carbon Emissions'],
          h3: ['Scientific Consensus', 'Future Projections', 'Solutions']
        },
        keywords: ['climate change', 'global warming', 'environment', 'science'],
        pageRank: 92,
        qualityScore: 95,
        trustScore: 98,
        wordCount: 2100,
        isSecure: true,
        isMobileFriendly: true,
        indexed: true,
        categories: ['science', 'environment'],
        lastCrawled: new Date()
      },
      {
        url: 'https://example.com/web-development-tutorial',
        domain: 'example.com',
        title: 'Web Development Tutorial for Beginners',
        description: 'Complete guide to learning web development from scratch.',
        content: 'Web development involves creating websites and web applications. Frontend development uses HTML, CSS, and JavaScript. Backend development uses Node.js, Python, or PHP. Modern frameworks include React, Vue, and Angular. Always follow best practices for security and performance.',
        headings: {
          h1: ['Web Development Tutorial'],
          h2: ['Frontend Development', 'Backend Development', 'Full Stack'],
          h3: ['HTML Basics', 'CSS Styling', 'JavaScript Programming']
        },
        keywords: ['web development', 'programming', 'HTML', 'CSS', 'JavaScript'],
        pageRank: 88,
        qualityScore: 92,
        trustScore: 90,
        wordCount: 1850,
        isSecure: true,
        isMobileFriendly: true,
        indexed: true,
        categories: ['technology', 'education'],
        lastCrawled: new Date()
      },
      {
        url: 'https://example.com/healthy-lifestyle-tips',
        domain: 'example.com',
        title: 'Top 10 Healthy Lifestyle Tips',
        description: 'Expert tips for living a healthier, happier life.',
        content: 'Living a healthy lifestyle includes: 1. Exercise regularly (30 minutes daily). 2. Eat balanced meals with vegetables and fruits. 3. Drink plenty of water (8 glasses daily). 4. Get 7-8 hours of sleep. 5. Manage stress through meditation. 6. Avoid smoking and limit alcohol. 7. Maintain social connections. 8. Regular health checkups.',
        headings: {
          h1: ['Healthy Lifestyle Tips'],
          h2: ['Exercise', 'Nutrition', 'Sleep', 'Mental Health'],
          h3: ['Cardio Workouts', 'Strength Training', 'Balanced Diet']
        },
        keywords: ['health', 'lifestyle', 'wellness', 'fitness'],
        pageRank: 80,
        qualityScore: 87,
        trustScore: 92,
        wordCount: 1420,
        isSecure: true,
        isMobileFriendly: true,
        indexed: true,
        categories: ['health'],
        lastCrawled: new Date()
      }
    ];

    // Clear existing data (optional)
    console.log('🗑️  Clearing existing search index...');
    await SearchIndex.deleteMany({});

    // Insert sample data
    console.log('📝 Inserting sample pages...');
    await SearchIndex.insertMany(samplePages);

    console.log(`✅ Inserted ${samplePages.length} sample pages`);

    // Display summary
    console.log('\n📊 Database seeded successfully!\n');
    console.log('Sample pages:');
    samplePages.forEach((page, index) => {
      console.log(`   ${index + 1}. ${page.title}`);
    });

    console.log('\n🎯 Try searching for:');
    console.log('   - "what is AI"');
    console.log('   - "how to bake cake"');
    console.log('   - "climate change"');
    console.log('   - "web development"');
    console.log('   - "healthy lifestyle"\n');

  } catch (error) {
    console.error('❌ Seeding failed:', error.message);
    logger.error('Seed error:', error);
  } finally {
    await mongoose.disconnect();
    console.log('👋 Disconnected from MongoDB\n');
    process.exit(0);
  }
}

// Run seed
seedDatabase();
