# 🔥 FeverSearch

**The Revolutionary All-in-One Platform - Powered by FeverDream**

FeverSearch is a groundbreaking web platform that combines a custom search engine, cloud storage system, and video streaming platform - all with a stunning Frutiger Aero glassmorphism UI design. Featuring advanced animations, floating particles, and an immersive user experience.

---

## ✨ Features

### 🔍 Custom Search Engine
- **Proprietary web crawler** and indexing system
- Real-time search suggestions
- Advanced ranking algorithms (PageRank, Quality Score, Trust Score)
- NO redirects to Google - everything runs internally
- Trending searches and analytics

### ☁️ Cloud Drive
- Secure file upload and storage (5GB free, expandable)
- Folder organization system
- File sharing with public/private links
- Multiple file type support (documents, images, videos, archives)
- Real-time upload progress
- Download and preview capabilities

### 🎬 Video Platform (YouTube Clone)
- Video upload with multiple quality support
- Real-time video streaming with range support
- Comment system with live updates (Socket.IO)
- Like/dislike functionality
- Video categories and search
- View count and analytics
- Engagement metrics (watch time, completion rate)

### 🎨 Frutiger Aero UI
- Modern glassmorphism design with enhanced animations
- Floating particle background effects
- Smooth transitions with cubic bezier curves
- Responsive layout (mobile, tablet, desktop)
- Animated gradient backgrounds with color shifting
- Beautiful card-based interface with hover effects
- Custom scrollbar styling with glow effects
- Interactive logo animations
- Shimmer effects on primary buttons

### 🔐 Authentication & Security
- JWT-based authentication with refresh tokens
- Password hashing with bcrypt
- Secure session management
- Role-based access control (user, premium, admin)
- Rate limiting and DDoS protection

### 📊 Analytics & Tracking
- User activity tracking
- Search analytics
- Video view statistics
- File download metrics
- Real-time dashboard (admin)

### ⚡ Real-Time Features
- Live video comments
- Real-time notifications
- Upload progress tracking
- Viewer count for videos
- Socket.IO powered

---

## 🏗️ Architecture

### Backend Stack
- **Node.js** + **Express.js** - Server framework
- **MongoDB** + **Mongoose** - Database
- **Socket.IO** - Real-time communication
- **Redis** - Caching and job queues
- **JWT** - Authentication
- **Multer** - File uploads
- **Puppeteer** - Web crawling
- **Bull** - Background job processing

### Frontend Stack
- **Pure JavaScript** - No frameworks
- **HTML5** + **CSS3** - Modern web standards
- **Socket.IO Client** - Real-time features
- **Fetch API** - HTTP requests

### File Structure
```
zarisearch/
├── backend/
│   ├── controllers/     # Request handlers
│   ├── models/         # Mongoose schemas
│   ├── routes/         # API routes
│   ├── middleware/     # Auth, error handling
│   ├── services/       # Business logic, socket, crawler
│   ├── config/         # Database config
│   ├── utils/          # Helpers, logger
│   ├── app.js          # Express app
│   └── server.js       # Server entry point
├── frontend/
│   ├── css/            # Aero styles
│   ├── js/             # Frontend logic
│   ├── pages/          # HTML pages
│   ├── components/     # Reusable components
│   └── assets/         # Images, icons
├── uploads/
│   ├── files/          # User files
│   ├── videos/         # User videos
│   └── thumbnails/     # Video thumbnails
├── database/
│   └── schemas/        # Database schemas
├── logs/               # Application logs
├── docs/               # Documentation
├── package.json
├── .env.example
└── README.md
```

---

## 🚀 Quick Start

### Prerequisites
- Node.js >= 18.0.0
- MongoDB >= 6.0
- Redis (optional, for caching)
- FFmpeg (for video transcoding)

### Installation

1. **Clone or navigate to the project**
   ```bash
   cd /run/media/zarigata/EAD87755D8771F4F/TESTE/zarisearch
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment variables**
   ```bash
   cp .env.example .env
   ```

   Edit `.env` and configure:
   ```env
   MONGODB_URI=mongodb://localhost:27017/zarisearch
   JWT_SECRET=your-super-secret-key
   PORT=5000
   ```

4. **Start MongoDB**
   ```bash
   mongod --dbpath=/path/to/data
   ```

5. **Start the server**
   ```bash
   npm start
   ```

6. **Access the application**
   Open your browser and go to: `http://localhost:5000`

### Development Mode
```bash
npm run dev
```

---

## 📦 Deployment to Hostinger

### Method 1: Node.js Hosting (Recommended)

1. **Prepare for production**
   ```bash
   NODE_ENV=production npm install
   ```

2. **Set environment variables in Hostinger**
   - Go to Hostinger control panel
   - Navigate to Node.js settings
   - Set all environment variables from `.env.example`

3. **Upload files via FTP or Git**
   - Option A: Use FileZilla to upload all files
   - Option B: Connect Git repository and deploy

4. **Start the application**
   - In Hostinger panel, set entry point to `backend/server.js`
   - Click "Start Application"

### Method 2: VPS Deployment

1. **Connect to your VPS**
   ```bash
   ssh user@your-vps-ip
   ```

2. **Install dependencies**
   ```bash
   sudo apt update
   sudo apt install nodejs npm mongodb-server nginx
   ```

3. **Clone project**
   ```bash
   git clone <your-repo>
   cd zarisearch
   npm install
   ```

4. **Configure Nginx as reverse proxy**
   ```nginx
   server {
       listen 80;
       server_name your domain.com;

       location / {
           proxy_pass http://localhost:5000;
           proxy_http_version 1.1;
           proxy_set_header Upgrade $http_upgrade;
           proxy_set_header Connection 'upgrade';
           proxy_set_header Host $host;
           proxy_cache_bypass $http_upgrade;
       }
   }
   ```

5. **Run with PM2**
   ```bash
   npm install -g pm2
   pm2 start backend/server.js --name zarisearch
   pm2 startup
   pm2 save
   ```

### Method 3: Docker Deployment

1. **Create Dockerfile**
   ```dockerfile
   FROM node:18
   WORKDIR /app
   COPY package*.json ./
   RUN npm install
   COPY . .
   EXPOSE 5000
   CMD ["npm", "start"]
   ```

2. **Build and run**
   ```bash
   docker build -t zarisearch .
   docker run -p 5000:5000 zarisearch
   ```

---

## 🔧 Configuration

### Database Setup

1. **MongoDB**
   - Install MongoDB locally or use MongoDB Atlas (cloud)
   - Create database named `zarisearch`
   - Update `MONGODB_URI` in `.env`

2. **Redis** (Optional but recommended)
   - Install Redis for caching
   - Update `REDIS_HOST` and `REDIS_PORT` in `.env`

### File Upload Configuration

- **Max file size**: Set in `.env` (`MAX_FILE_SIZE`)
- **Allowed types**: Configure `ALLOWED_FILE_TYPES`
- **Storage path**: Change `UPLOAD_PATH` as needed

### Video Configuration

- **Max video size**: `MAX_VIDEO_SIZE` (default: 10GB)
- **Transcoding**: Enable `VIDEO_TRANSCODE_ENABLED`
- **Qualities**: `VIDEO_QUALITIES` (360p, 480p, 720p, 1080p)

---

## 📚 API Documentation

### Authentication

**POST /api/auth/register**
```json
{
  "username": "john_doe",
  "email": "john@example.com",
  "password": "SecurePass123"
}
```

**POST /api/auth/login**
```json
{
  "email": "john@example.com",
  "password": "SecurePass123"
}
```

**GET /api/auth/me**
Headers: `Authorization: Bearer <token>`

### Search

**GET /api/search/query?q=search+term**

**GET /api/search/suggestions?q=sea**

**GET /api/search/trends**

### Drive

**POST /api/drive/upload**
- Form-data with `file` field
- Headers: `Authorization: Bearer <token>`

**GET /api/drive/files**
- Headers: `Authorization: Bearer <token>`

**POST /api/drive/share/:id**
- Headers: `Authorization: Bearer <token>`

### Video

**POST /api/video/upload**
- Form-data with `video` field
- Headers: `Authorization: Bearer <token>`

**GET /api/video/videos**

**GET /api/video/:videoId**

**POST /api/video/like/:videoId**
- Headers: `Authorization: Bearer <token>`

**POST /api/video/comment/:videoId**
- Headers: `Authorization: Bearer <token>`
- Body: `{ "content": "Great video!" }`

---

## 🎨 UI Customization

### Color Scheme

Edit `frontend/css/aero-style.css`:

```css
:root {
  --aero-primary: rgba(26, 115, 232, 0.9);     /* Primary color */
  --aero-secondary: rgba(66, 133, 244, 0.8);   /* Secondary color */
  --gradient-primary: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
}
```

### Animations

All animations are in CSS using keyframes:
- `gradientShift` - Background gradient animation
- `float` - Floating elements
- `modalSlideIn` - Modal entrance
- `spin` - Loading spinner

---

## 🌟 Groundbreaking Features (Coming Soon)

### 🤖 AI-Powered Search
- Natural language query understanding
- Smart search suggestions using machine learning
- Content summarization
- Image and video search by content

### 🎯 Collaborative Features
- Real-time collaborative document editing
- Shared folders with team permissions
- Live video watch parties
- Screen sharing capabilities

### 🔒 Advanced Security
- End-to-end encryption for sensitive files
- Two-factor authentication (2FA)
- Biometric authentication support
- Virus scanning for uploads

### 📱 Progressive Web App (PWA)
- Offline mode
- Push notifications
- Install as native app
- Background sync

### 🌐 Decentralized Storage
- IPFS integration for distributed file storage
- Blockchain-based file verification
- P2P video streaming

### 💡 Smart Features
- Automatic video transcription and subtitles
- Content moderation with AI
- Smart file categorization
- Duplicate file detection

---

## 🐛 Troubleshooting

### MongoDB Connection Issues
- Ensure MongoDB is running: `sudo systemctl status mongod`
- Check connection string in `.env`
- Verify network access and firewall settings

### File Upload Errors
- Check file size limits
- Verify upload directory permissions: `chmod 755 uploads/`
- Check available disk space

### Video Streaming Issues
- Ensure FFmpeg is installed
- Check video file format compatibility
- Verify `MAX_VIDEO_SIZE` setting

### Socket.IO Connection Failed
- Check CORS settings in `app.js`
- Verify `CLIENT_URL` in `.env`
- Check firewall rules for WebSocket connections

---

## 📊 Performance Optimization

### Database
- Create proper indexes on frequently queried fields
- Use pagination for large result sets
- Implement caching with Redis

### File Storage
- Use CDN for static assets
- Implement lazy loading for images/videos
- Compress files before upload

### Frontend
- Minify CSS and JavaScript for production
- Use browser caching
- Implement service worker for PWA

---

## 🤝 Contributing

This is a demonstration project showcasing the power of Ralph Wiggum iterative development technique. Feel free to extend and customize it for your needs!

---

## 📝 License

MIT License - Feel free to use this project for learning and development.

---

## 🎓 Built With Ralph Wiggum Technique

This entire platform was built using the **Ralph Wiggum iterative development methodology**, where Claude Code continuously improves the codebase through self-referential loops. Each iteration builds upon the previous work, creating increasingly sophisticated features.

**Learn more about Ralph**: https://ghuntley.com/ralph/

---

## 🆘 Support

For issues and questions:
1. Check the documentation above
2. Review the API documentation
3. Check server logs in `/logs` directory
4. Verify environment variables

---

## 🚀 Future Roadmap

- [ ] AI-powered search results
- [ ] Collaborative editing
- [ ] Mobile apps (iOS/Android)
- [ ] Video transcoding for multiple qualities
- [ ] Advanced analytics dashboard
- [ ] Premium subscription features
- [ ] API rate limiting tiers
- [ ] Multi-language support
- [ ] Dark/Light theme toggle
- [ ] Browser extension

---

**Built with ❤️ using Node.js, MongoDB, and the power of Ralph Wiggum technique**

---

**Created by**: ZariSearch Team
**Version**: 1.0.0
**Last Updated**: 2026-01-04
