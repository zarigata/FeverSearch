# 🚀 ZariSearch Tool - Quick Start Guide

Get up and running in 5 minutes!

---

## Prerequisites

Before you begin, make sure you have:

- ✅ Node.js 18+ installed
- ✅ MongoDB installed and running
- ✅ Git (optional)

---

## Step 1: Installation

```bash
# Navigate to the project
cd /run/media/zarigata/EAD87755D8771F4F/TESTE/zarisearch

# Install dependencies
npm install
```

---

## Step 2: Configuration

```bash
# Copy environment template
cp .env.example .env

# Edit .env with your settings
nano .env  # or use any text editor
```

**Minimum required settings:**

```env
MONGODB_URI=mongodb://localhost:27017/zarisearch
JWT_SECRET=your-secret-key-change-this
PORT=5000
```

---

## Step 3: Initialize Database

```bash
# Run the initialization (creates admin + sample data)
npm run init
```

This will:
1. ✅ Create admin user
2. ✅ Set up database indexes
3. ✅ Add sample search data

**Follow the prompts** to create your admin account!

---

## Step 4: Start the Server

```bash
# Start in production mode
npm start

# OR start in development mode (auto-reload)
npm run dev
```

---

## Step 5: Access the Application

Open your browser and navigate to:

```
http://localhost:5000
```

You should see the beautiful ZariSearch homepage! 🎉

---

## First Steps

### 1. Sign In
- Click "Sign In" button
- Use the admin credentials you created
- You're now logged in!

### 2. Try Searching
- Type "what is AI" in the search box
- Press Enter or click search icon
- See search results with smart answers!

### 3. Upload a File
- Click "Drive" in navigation
- Click "Upload File"
- Select any file
- Watch it upload!

### 4. Upload a Video
- Click "Videos" in navigation
- Click "Upload Video"
- Select a video file
- It will process and be ready to stream!

### 5. Create a Search Room (New!)
- Go to API: `POST /api/rooms`
- Create a collaborative search space
- Share with team members!

---

## Quick Commands

```bash
# Start server
npm start

# Start in dev mode
npm run dev

# Set up database
npm run setup

# Add sample data
npm run seed

# Complete initialization
npm run init

# Run web crawler
npm run crawler https://example.com

# Run tests
npm test
```

---

## Common Issues

### MongoDB Connection Error

**Problem**: `MongoServerError: connect ECONNREFUSED`

**Solution**:
```bash
# Start MongoDB
sudo systemctl start mongod

# Or on macOS
brew services start mongodb-community
```

### Port Already in Use

**Problem**: `Error: listen EADDRINUSE: address already in use :::5000`

**Solution**:
```bash
# Change PORT in .env
PORT=3000
```

### Dependencies Not Installing

**Problem**: `npm install` fails

**Solution**:
```bash
# Clear cache and reinstall
npm cache clean --force
rm -rf node_modules package-lock.json
npm install
```

---

## Default Accounts

After running `npm run init`, you'll have:

- **Admin User**: Created during setup
  - Storage: 100GB
  - Role: Admin
  - Access: Full platform control

---

## Sample Data

The seed script adds 5 example web pages:

1. **"What is AI"** - Technology article
2. **"How to bake cake"** - Recipe guide
3. **"Climate change facts"** - Science content
4. **"Web development tutorial"** - Programming guide
5. **"Healthy lifestyle tips"** - Health article

Try searching for these topics!

---

## Features to Explore

### ✅ Custom Search Engine
- Search without Google redirects
- Smart answer generation
- Real-time suggestions
- Trending searches

### ✅ Cloud Drive
- Upload files up to 5GB
- Organize in folders
- Share with public links
- Track storage usage

### ✅ Video Platform
- Upload and stream videos
- Real-time comments
- Like/dislike system
- View analytics

### ✅ Collaborative Search Rooms (NEW!)
- Create search rooms
- Search together in real-time
- Share results with team
- Build knowledge together

### ✅ Real-Time Features
- Live notifications
- Socket.IO powered
- Instant updates
- Progress tracking

---

## API Testing

### Using cURL

**Register a new user:**
```bash
curl -X POST http://localhost:5000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "username": "testuser",
    "email": "test@example.com",
    "password": "Test1234"
  }'
```

**Search:**
```bash
curl "http://localhost:5000/api/search/query?q=artificial+intelligence"
```

**Get trending searches:**
```bash
curl "http://localhost:5000/api/search/trends"
```

### Using Postman

1. Import the API endpoints from `/api/docs`
2. Set base URL: `http://localhost:5000`
3. Add Authorization header with JWT token
4. Start testing!

---

## Next Steps

Once you're comfortable with the basics:

1. **Customize the UI**
   - Edit `frontend/css/aero-style.css`
   - Change colors, animations, styles

2. **Add Your Own Data**
   - Use the web crawler: `npm run crawler <url>`
   - Upload your own files and videos
   - Create custom search rooms

3. **Invite Users**
   - Share the URL with teammates
   - Everyone can register
   - Collaborate in real-time!

4. **Deploy to Production**
   - See `README.md` for deployment guides
   - Hostinger, VPS, or Docker options
   - Scale as needed!

---

## Performance Tips

### For Development
- Use `npm run dev` for auto-reload
- Keep MongoDB running in background
- Use browser DevTools for debugging

### For Production
- Set `NODE_ENV=production` in `.env`
- Use PM2 for process management
- Enable Redis caching
- Configure Nginx reverse proxy

---

## Getting Help

### Documentation
- 📖 Full README: `README.md`
- 🌟 Feature list: `docs/GROUNDBREAKING_FEATURES.md`
- 📊 Iteration summary: `ITERATION_SUMMARY.md`

### Logs
- Check `logs/` directory for errors
- Server logs show real-time activity
- Winston logger captures everything

### Community
- Report issues on GitHub
- Join community discussions
- Contribute improvements!

---

## Success Checklist

- [ ] MongoDB is running
- [ ] Dependencies installed (`npm install`)
- [ ] Environment configured (`.env`)
- [ ] Database initialized (`npm run init`)
- [ ] Server started (`npm start`)
- [ ] Browser opened (`http://localhost:5000`)
- [ ] Admin account created
- [ ] First search performed
- [ ] File uploaded
- [ ] Video watched

---

## That's It!

You're now running ZariSearch Tool! 🎉

**Enjoy your revolutionary all-in-one platform!**

For more advanced features and customization, check out the full `README.md`.

---

Built with ❤️ using the Ralph Wiggum technique
