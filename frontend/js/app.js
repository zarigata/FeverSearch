// ZariSearch Tool - Main Application Logic
const API_BASE = window.location.origin + '/api';
let socket = null;
let currentUser = null;
let authToken = localStorage.getItem('zarisearch_token');

// Initialize app on page load
document.addEventListener('DOMContentLoaded', () => {
  console.log('🚀 ZariSearch Tool initialized');

  // Check if user is logged in
  if (authToken) {
    fetchCurrentUser();
  }

  // Initialize Socket.IO
  initializeSocket();

  // Set up navigation
  setupNavigation();

  // Set up search input
  const searchInput = document.getElementById('mainSearch');
  if (searchInput) {
    searchInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') {
        performSearch();
      }
    });

    // Real-time search suggestions
    let searchTimeout;
    searchInput.addEventListener('input', (e) => {
      clearTimeout(searchTimeout);
      searchTimeout = setTimeout(() => {
        if (e.target.value.length >= 2) {
          fetchSearchSuggestions(e.target.value);
        }
      }, 300);
    });
  }

  // Load trending searches
  loadTrendingSearches();
});

// Initialize Socket.IO connection
function initializeSocket() {
  socket = io(window.location.origin, {
    auth: {
      token: authToken
    },
    transports: ['websocket', 'polling']
  });

  socket.on('connect', () => {
    console.log('✅ Socket.IO connected:', socket.id);
  });

  socket.on('disconnect', () => {
    console.log('❌ Socket.IO disconnected');
  });

  socket.on('notification', (data) => {
    showToast(data.message, 'info');
  });

  socket.on('error', (error) => {
    console.error('Socket error:', error);
  });
}

// Navigation setup
function setupNavigation() {
  const navLinks = document.querySelectorAll('.nav-link');

  navLinks.forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const page = link.dataset.page;

      // Update active link
      navLinks.forEach(l => l.classList.remove('active'));
      link.classList.add('active');

      // Show corresponding page
      showPage(page);
    });
  });
}

// Show specific page
function showPage(pageName) {
  const pages = document.querySelectorAll('.page');
  pages.forEach(page => {
    page.style.display = 'none';
  });

  const targetPage = document.getElementById(pageName + 'Page');
  if (targetPage) {
    targetPage.style.display = 'block';

    // Load page-specific data
    switch (pageName) {
      case 'drive':
        if (currentUser) loadUserFiles();
        break;
      case 'videos':
        loadVideos();
        break;
      case 'rooms':
        if (currentUser) loadUserRooms();
        break;
      case 'profile':
        if (currentUser) loadUserProfile();
        break;
    }
  }
}

// Navigate to URL
function navigateTo(url) {
  window.location.href = url;
}

// Fetch current user
async function fetchCurrentUser() {
  try {
    const response = await fetch(`${API_BASE}/auth/me`, {
      headers: {
        'Authorization': `Bearer ${authToken}`
      }
    });

    if (response.ok) {
      const data = await response.json();
      currentUser = data.data.user;
      updateUIForLoggedInUser();
    } else {
      // Token invalid or expired
      localStorage.removeItem('zarisearch_token');
      authToken = null;
    }
  } catch (error) {
    console.error('Error fetching user:', error);
  }
}

// Update UI for logged in user
function updateUIForLoggedInUser() {
  const authBtn = document.getElementById('authBtn');
  const profileLink = document.getElementById('profileLink');
  const roomsLink = document.getElementById('roomsLink');

  if (authBtn) {
    authBtn.textContent = currentUser.displayName || currentUser.username;
    authBtn.onclick = () => showPage('profile');
  }

  if (profileLink) {
    profileLink.style.display = 'block';
  }

  if (roomsLink) {
    roomsLink.style.display = 'block';
  }
}

// Show toast notification
function showToast(message, type = 'success') {
  const toast = document.getElementById('toast');
  const toastMessage = document.getElementById('toastMessage');

  if (!toast || !toastMessage) return;

  toastMessage.textContent = message;

  // Set color based on type
  switch (type) {
    case 'success':
      toast.style.background = 'rgba(52, 168, 83, 0.9)';
      break;
    case 'error':
      toast.style.background = 'rgba(234, 67, 53, 0.9)';
      break;
    case 'info':
      toast.style.background = 'rgba(26, 115, 232, 0.9)';
      break;
  }

  toast.style.display = 'block';

  setTimeout(() => {
    toast.style.display = 'none';
  }, 3000);
}

// Format file size
function formatFileSize(bytes) {
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
  if (bytes === 0) return '0 Bytes';
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return Math.round(bytes / Math.pow(1024, i) * 100) / 100 + ' ' + sizes[i];
}

// Format date
function formatDate(dateString) {
  const date = new Date(dateString);
  const now = new Date();
  const diffTime = Math.abs(now - date);
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays} days ago`;
  if (diffDays < 30) return `${Math.ceil(diffDays / 7)} weeks ago`;
  if (diffDays < 365) return `${Math.ceil(diffDays / 30)} months ago`;
  return `${Math.ceil(diffDays / 365)} years ago`;
}

// Format video duration
function formatDuration(seconds) {
  if (!seconds) return '0:00';
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);

  if (hours > 0) {
    return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }
  return `${minutes}:${secs.toString().padStart(2, '0')}`;
}

// Search for query
function searchFor(query) {
  document.getElementById('mainSearch').value = query;
  performSearch();
}

// Load trending searches
async function loadTrendingSearches() {
  try {
    const response = await fetch(`${API_BASE}/search/trends`);
    const data = await response.json();

    if (data.success && data.data.trends.length > 0) {
      const container = document.getElementById('trendingSearches');
      container.innerHTML = data.data.trends.map(trend =>
        `<span class="btn btn-glass btn-sm" onclick="searchFor('${trend.query}')">${trend.query}</span>`
      ).join('');
    }
  } catch (error) {
    console.error('Error loading trending searches:', error);
  }
}

// Show loading spinner
function showLoading(containerId) {
  const container = document.getElementById(containerId);
  if (container) {
    container.innerHTML = '<div style="text-align: center; padding: 40px;"><div class="loading"></div></div>';
  }
}

// Show error message
function showError(containerId, message) {
  const container = document.getElementById(containerId);
  if (container) {
    container.innerHTML = `
      <div class="glass card" style="text-align: center; padding: 40px;">
        <h3 style="color: var(--aero-danger); margin-bottom: 15px;">⚠️ Error</h3>
        <p>${message}</p>
      </div>
    `;
  }
}

// Show empty state
function showEmptyState(containerId, message) {
  const container = document.getElementById(containerId);
  if (container) {
    container.innerHTML = `
      <div class="glass card" style="text-align: center; padding: 60px;">
        <h3 style="margin-bottom: 15px; opacity: 0.6;">📭</h3>
        <p>${message}</p>
      </div>
    `;
  }
}
