// Collaborative Search Rooms functionality

let currentRoom = null;

// Create a new search room
async function createSearchRoom() {
  if (!currentUser) {
    showToast('Please sign in to create search rooms', 'error');
    showAuthModal();
    return;
  }

  const name = prompt('Enter room name:');
  if (!name) return;

  const description = prompt('Enter room description (optional):');
  const isPublic = confirm('Make this room public?');

  try {
    const response = await fetch(`${API_BASE}/rooms`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        name,
        description,
        isPublic
      })
    });

    const data = await response.json();

    if (data.success) {
      showToast('Search room created!', 'success');
      loadUserRooms();
    } else {
      showToast(data.error || 'Failed to create room', 'error');
    }
  } catch (error) {
    console.error('Create room error:', error);
    showToast('An error occurred', 'error');
  }
}

// Load user's search rooms
async function loadUserRooms() {
  if (!currentUser) return;

  try {
    const response = await fetch(`${API_BASE}/rooms`, {
      headers: { 'Authorization': `Bearer ${authToken}` }
    });

    const data = await response.json();

    if (data.success) {
      displaySearchRooms(data.data.rooms);
    }
  } catch (error) {
    console.error('Error loading rooms:', error);
  }
}

// Display search rooms
function displaySearchRooms(rooms) {
  const container = document.getElementById('roomsContainer');
  if (!container) return;

  if (rooms.length === 0) {
    container.innerHTML = `
      <div class="glass card" style="text-align: center; padding: 60px;">
        <h3 style="margin-bottom: 15px;">👥 No Search Rooms Yet</h3>
        <p style="margin-bottom: 20px;">Create your first collaborative search room!</p>
        <button class="btn btn-primary" onclick="createSearchRoom()">
          Create Room
        </button>
      </div>
    `;
    return;
  }

  let html = '';

  rooms.forEach(room => {
    html += `
      <div class="glass card" onclick="joinSearchRoom('${room.roomId}')" style="cursor: pointer;">
        <div style="display: flex; justify-content: space-between; align-items: start; margin-bottom: 15px;">
          <div>
            <h3>${room.name}</h3>
            <p style="color: var(--text-muted); font-size: 14px;">
              by ${room.creator.displayName}
            </p>
          </div>
          <span style="padding: 6px 12px; border-radius: 8px; font-size: 12px; background: var(--glass-bg-light);">
            ${room.settings.isPublic ? '🌐 Public' : '🔒 Private'}
          </span>
        </div>

        ${room.description ? `<p style="color: var(--text-secondary); margin-bottom: 15px;">${room.description}</p>` : ''}

        <div style="display: flex; gap: 20px; color: var(--text-muted); font-size: 13px;">
          <span>👥 ${room.members.length} members</span>
          <span>🔍 ${room.searchHistory?.length || 0} searches</span>
          <span>📌 ${room.sharedResults?.length || 0} shared</span>
        </div>
      </div>
    `;
  });

  container.innerHTML = html;
}

// Join a search room
async function joinSearchRoom(roomId) {
  try {
    const response = await fetch(`${API_BASE}/rooms/${roomId}`, {
      headers: { 'Authorization': `Bearer ${authToken}` }
    });

    const data = await response.json();

    if (data.success) {
      currentRoom = data.data.room;
      showRoomInterface(currentRoom);

      // Join Socket.IO room
      if (socket) {
        socket.emit('join:room', roomId);
      }
    } else {
      showToast(data.error || 'Failed to join room', 'error');
    }
  } catch (error) {
    console.error('Join room error:', error);
    showToast('An error occurred', 'error');
  }
}

// Show room interface
function showRoomInterface(room) {
  const modal = document.createElement('div');
  modal.className = 'modal active';
  modal.id = 'roomModal';

  modal.innerHTML = `
    <div class="modal-content glass" style="max-width: 1200px; max-height: 90vh; overflow-y: auto;">
      <button class="modal-close" onclick="closeRoom()">×</button>

      <div style="margin-bottom: 30px;">
        <h2>${room.name}</h2>
        <p style="color: var(--text-muted);">${room.description || ''}</p>
        <div style="display: flex; gap: 15px; margin-top: 10px; color: var(--text-secondary); font-size: 14px;">
          <span>👥 ${room.members.length} members</span>
          <span>Created by ${room.creator.displayName}</span>
        </div>
      </div>

      <div class="glass-light" style="padding: 20px; border-radius: 12px; margin-bottom: 20px;">
        <h3 style="margin-bottom: 15px;">🔍 Collaborative Search</h3>
        <div style="display: flex; gap: 10px;">
          <input
            type="text"
            id="roomSearchInput"
            class="form-input"
            placeholder="Search together..."
            style="flex: 1;"
            onkeypress="if(event.key==='Enter') roomSearch()"
          >
          <button class="btn btn-primary" onclick="roomSearch()">
            Search
          </button>
        </div>
      </div>

      <div style="display: grid; grid-template-columns: 2fr 1fr; gap: 20px;">
        <div>
          <h3 style="margin-bottom: 15px;">📊 Search Results</h3>
          <div id="roomSearchResults"></div>
        </div>

        <div>
          <h3 style="margin-bottom: 15px;">📌 Shared Results</h3>
          <div id="roomSharedResults">
            ${displaySharedResults(room.sharedResults || [])}
          </div>

          <h3 style="margin-top: 30px; margin-bottom: 15px;">📜 Recent Searches</h3>
          <div id="roomSearchHistory">
            ${displaySearchHistory(room.searchHistory || [])}
          </div>
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(modal);

  // Listen for room events
  setupRoomListeners();
}

// Perform search in room
async function roomSearch() {
  const query = document.getElementById('roomSearchInput').value.trim();

  if (!query || !currentRoom) return;

  try {
    const response = await fetch(`${API_BASE}/rooms/${currentRoom.roomId}/search`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ query })
    });

    const data = await response.json();

    if (data.success) {
      displayRoomSearchResults(data.data.results);
    }
  } catch (error) {
    console.error('Room search error:', error);
    showToast('Search failed', 'error');
  }
}

// Display room search results
function displayRoomSearchResults(results) {
  const container = document.getElementById('roomSearchResults');
  if (!container) return;

  if (results.length === 0) {
    container.innerHTML = '<p style="text-align: center; color: var(--text-muted);">No results found</p>';
    return;
  }

  let html = '';

  results.forEach(result => {
    html += `
      <div class="glass card" style="margin-bottom: 15px;">
        <h4 style="color: var(--aero-primary); margin-bottom: 8px;">${result.title}</h4>
        <p style="color: var(--text-secondary); font-size: 14px; margin-bottom: 10px;">
          ${result.description || ''}
        </p>
        <div style="display: flex; justify-content: space-between; align-items: center;">
          <a href="${result.url}" target="_blank" style="color: var(--text-muted); font-size: 13px;">
            ${result.domain}
          </a>
          <button class="btn btn-glass btn-sm" onclick="shareResultInRoom('${result.url}', '${result.title.replace(/'/g, "\\'")}')">
            📤 Share
          </button>
        </div>
      </div>
    `;
  });

  container.innerHTML = html;
}

// Share result in room
async function shareResultInRoom(url, title) {
  const annotation = prompt('Add a note (optional):');

  try {
    const response = await fetch(`${API_BASE}/rooms/${currentRoom.roomId}/share`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        url,
        title,
        annotation
      })
    });

    const data = await response.json();

    if (data.success) {
      showToast('Result shared with room!', 'success');
    }
  } catch (error) {
    console.error('Share error:', error);
    showToast('Failed to share', 'error');
  }
}

// Display shared results
function displaySharedResults(results) {
  if (results.length === 0) {
    return '<p style="text-align: center; color: var(--text-muted); font-size: 13px;">No shared results yet</p>';
  }

  return results.slice(0, 10).map(result => `
    <div class="glass" style="padding: 12px; border-radius: 8px; margin-bottom: 10px;">
      <a href="${result.url}" target="_blank" style="color: var(--aero-primary); font-weight: 500; font-size: 14px; text-decoration: none;">
        ${result.title}
      </a>
      ${result.annotation ? `<p style="color: var(--text-secondary); font-size: 12px; margin-top: 5px;">${result.annotation}</p>` : ''}
      <p style="color: var(--text-muted); font-size: 11px; margin-top: 5px;">
        Shared by ${result.sharedBy?.displayName || 'Unknown'}
      </p>
    </div>
  `).join('');
}

// Display search history
function displaySearchHistory(history) {
  if (history.length === 0) {
    return '<p style="text-align: center; color: var(--text-muted); font-size: 13px;">No searches yet</p>';
  }

  return history.slice(-10).reverse().map(search => `
    <div class="glass" style="padding: 10px; border-radius: 8px; margin-bottom: 8px; cursor: pointer;" onclick="document.getElementById('roomSearchInput').value='${search.query}'; roomSearch();">
      <p style="font-size: 14px; margin-bottom: 5px;">"${search.query}"</p>
      <p style="color: var(--text-muted); font-size: 11px;">
        ${search.searchedBy?.displayName || 'Someone'} • ${formatDate(search.timestamp)}
      </p>
    </div>
  `).join('');
}

// Setup room listeners
function setupRoomListeners() {
  if (!socket || !currentRoom) return;

  // Listen for new searches
  socket.on('room:search', (data) => {
    showToast(`${data.user.displayName} searched for "${data.query}"`, 'info');
    // Refresh search history
    if (currentRoom) {
      joinSearchRoom(currentRoom.roomId);
    }
  });

  // Listen for shared results
  socket.on('result:shared', (data) => {
    showToast(`${data.user.displayName} shared a result`, 'info');
    // Refresh shared results
    if (currentRoom) {
      joinSearchRoom(currentRoom.roomId);
    }
  });

  // Listen for member joins
  socket.on('member:joined', (data) => {
    showToast(`${data.user.displayName} joined the room`, 'info');
  });
}

// Close room
function closeRoom() {
  const modal = document.getElementById('roomModal');
  if (modal) {
    modal.remove();
  }

  // Leave Socket.IO room
  if (socket && currentRoom) {
    socket.emit('leave:room', currentRoom.roomId);
  }

  currentRoom = null;
}
