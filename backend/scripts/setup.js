/**
 * ZariSearch Tool - Setup Script
 * Initializes the database and creates admin user
 */

require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');
const logger = require('../utils/logger');
const readline = require('readline');

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

const question = (query) => new Promise((resolve) => rl.question(query, resolve));

async function setupDatabase() {
  try {
    console.log('\n🚀 ZariSearch Tool - Database Setup\n');
    console.log('===================================\n');

    // Connect to MongoDB
    console.log('📡 Connecting to MongoDB...');
    await mongoose.connect(process.env.MONGODB_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true
    });
    console.log('✅ Connected to MongoDB\n');

    // Check if admin already exists
    const existingAdmin = await User.findOne({ role: 'admin' });

    if (existingAdmin) {
      console.log('⚠️  Admin user already exists!');
      console.log(`   Username: ${existingAdmin.username}`);
      console.log(`   Email: ${existingAdmin.email}\n`);

      const recreate = await question('Do you want to create a new admin? (yes/no): ');
      if (recreate.toLowerCase() !== 'yes') {
        console.log('\n✅ Setup complete!');
        process.exit(0);
      }
    }

    // Get admin credentials
    console.log('\n📝 Create Admin Account:\n');

    const username = await question('Admin username: ');
    const email = await question('Admin email: ');
    const password = await question('Admin password: ');
    const displayName = await question('Display name: ') || username;

    // Validate input
    if (!username || !email || !password) {
      throw new Error('All fields are required!');
    }

    if (password.length < 8) {
      throw new Error('Password must be at least 8 characters!');
    }

    // Create admin user
    console.log('\n👤 Creating admin user...');

    const admin = await User.create({
      username,
      email,
      password,
      displayName,
      role: 'admin',
      isVerified: true,
      isPremium: true,
      storageQuota: 100 * 1024 * 1024 * 1024 // 100GB for admin
    });

    console.log('\n✅ Admin user created successfully!');
    console.log(`\n📋 Admin Details:`);
    console.log(`   ID: ${admin._id}`);
    console.log(`   Username: ${admin.username}`);
    console.log(`   Email: ${admin.email}`);
    console.log(`   Role: ${admin.role}`);
    console.log(`   Storage: 100GB`);

    // Create indexes
    console.log('\n📊 Creating database indexes...');
    await User.createIndexes();
    await require('../models/File').createIndexes();
    await require('../models/Video').createIndexes();
    await require('../models/SearchIndex').createIndexes();
    await require('../models/Analytics').createIndexes();
    console.log('✅ Indexes created');

    console.log('\n🎉 Setup completed successfully!\n');
    console.log('📖 Next steps:');
    console.log('   1. Start the server: npm start');
    console.log('   2. Open http://localhost:5000');
    console.log('   3. Sign in with your admin credentials');
    console.log('   4. Start using ZariSearch Tool!\n');

  } catch (error) {
    console.error('\n❌ Setup failed:', error.message);
    logger.error('Setup error:', error);
  } finally {
    rl.close();
    await mongoose.disconnect();
    process.exit(0);
  }
}

// Run setup
setupDatabase();
