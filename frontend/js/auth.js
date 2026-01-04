// Authentication functions

function showAuthModal() {
  const modal = document.getElementById('authModal');
  if (modal) {
    modal.classList.add('active');
  }
}

function closeAuthModal() {
  const modal = document.getElementById('authModal');
  if (modal) {
    modal.classList.remove('active');
  }
}

function showLoginForm() {
  document.getElementById('loginForm').style.display = 'block';
  document.getElementById('registerForm').style.display = 'none';
  document.getElementById('authTitle').textContent = 'Sign In to ZariSearch';
}

function showRegisterForm() {
  document.getElementById('loginForm').style.display = 'none';
  document.getElementById('registerForm').style.display = 'block';
  document.getElementById('authTitle').textContent = 'Create Your Account';
}

async function login() {
  const email = document.getElementById('loginEmail').value;
  const password = document.getElementById('loginPassword').value;

  if (!email || !password) {
    showToast('Please fill in all fields', 'error');
    return;
  }

  try {
    const response = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });

    const data = await response.json();

    if (data.success) {
      authToken = data.data.token;
      localStorage.setItem('zarisearch_token', authToken);
      localStorage.setItem('zarisearch_refresh', data.data.refreshToken);

      currentUser = data.data.user;
      updateUIForLoggedInUser();

      closeAuthModal();
      showToast('Welcome back, ' + currentUser.displayName + '!', 'success');

      // Reconnect socket with new token
      if (socket) {
        socket.disconnect();
        initializeSocket();
      }
    } else {
      showToast(data.error || 'Login failed', 'error');
    }
  } catch (error) {
    console.error('Login error:', error);
    showToast('An error occurred during login', 'error');
  }
}

async function register() {
  const username = document.getElementById('regUsername').value;
  const email = document.getElementById('regEmail').value;
  const password = document.getElementById('regPassword').value;

  if (!username || !email || !password) {
    showToast('Please fill in all fields', 'error');
    return;
  }

  if (password.length < 8) {
    showToast('Password must be at least 8 characters', 'error');
    return;
  }

  try {
    const response = await fetch(`${API_BASE}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, email, password })
    });

    const data = await response.json();

    if (data.success) {
      authToken = data.data.token;
      localStorage.setItem('zarisearch_token', authToken);
      localStorage.setItem('zarisearch_refresh', data.data.refreshToken);

      currentUser = data.data.user;
      updateUIForLoggedInUser();

      closeAuthModal();
      showToast('Welcome to ZariSearch, ' + currentUser.displayName + '!', 'success');

      // Connect socket
      if (socket) {
        socket.disconnect();
        initializeSocket();
      }
    } else {
      showToast(data.error || 'Registration failed', 'error');
    }
  } catch (error) {
    console.error('Registration error:', error);
    showToast('An error occurred during registration', 'error');
  }
}

async function logout() {
  try {
    const refreshToken = localStorage.getItem('zarisearch_refresh');

    await fetch(`${API_BASE}/auth/logout`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ refreshToken })
    });

    // Clear local storage
    localStorage.removeItem('zarisearch_token');
    localStorage.removeItem('zarisearch_refresh');

    authToken = null;
    currentUser = null;

    // Update UI
    document.getElementById('authBtn').textContent = 'Sign In';
    document.getElementById('authBtn').onclick = showAuthModal;
    document.getElementById('profileLink').style.display = 'none';

    // Disconnect socket
    if (socket) {
      socket.disconnect();
    }

    // Redirect to home
    showPage('search');
    showToast('Logged out successfully', 'info');
  } catch (error) {
    console.error('Logout error:', error);
  }
}

function loadUserProfile() {
  if (!currentUser) return;

  const profileContent = document.getElementById('profileContent');

  profileContent.innerHTML = `
    <div class="glass-light" style="padding: 30px; border-radius: 16px; margin-bottom: 30px;">
      <div style="display: flex; align-items: center; gap: 30px; margin-bottom: 30px;">
        <div style="width: 100px; height: 100px; border-radius: 50%; background: var(--gradient-primary); display: flex; align-items: center; justify-content: center; font-size: 40px;">
          ${currentUser.avatar || '👤'}
        </div>
        <div>
          <h2 style="margin-bottom: 5px;">${currentUser.displayName}</h2>
          <p style="color: var(--text-muted);">@${currentUser.username}</p>
          <p style="color: var(--text-muted);">${currentUser.email}</p>
        </div>
      </div>

      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 20px; margin-top: 30px;">
        <div class="glass card">
          <h3 style="font-size: 32px; margin-bottom: 10px;">${currentUser.totalSearches || 0}</h3>
          <p style="color: var(--text-muted);">Total Searches</p>
        </div>

        <div class="glass card">
          <h3 style="font-size: 32px; margin-bottom: 10px;">${currentUser.totalUploads || 0}</h3>
          <p style="color: var(--text-muted);">Files Uploaded</p>
        </div>

        <div class="glass card">
          <h3 style="font-size: 32px; margin-bottom: 10px;">${currentUser.totalVideoViews || 0}</h3>
          <p style="color: var(--text-muted);">Video Views</p>
        </div>
      </div>

      <button class="btn btn-danger" style="margin-top: 30px;" onclick="logout()">Sign Out</button>
    </div>
  `;
}
