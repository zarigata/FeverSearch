// Video Platform functionality

async function loadVideos(category = null) {
  showLoading('videoGrid');

  try {
    let url = `${API_BASE}/video/videos`;
    if (category) {
      url += `?category=${category}`;
    }

    const response = await fetch(url, {
      headers: authToken ? {
        'Authorization': `Bearer ${authToken}`
      } : {}
    });

    const data = await response.json();

    if (data.success && data.data.videos.length > 0) {
      displayVideos(data.data.videos);
    } else {
      showEmptyState('videoGrid', 'No videos available yet');
    }
  } catch (error) {
    console.error('Error loading videos:', error);
    showError('videoGrid', 'Failed to load videos');
  }
}

function displayVideos(videos) {
  const videoGrid = document.getElementById('videoGrid');

  let html = '';

  videos.forEach(video => {
    const thumbnail = video.defaultThumbnail || '/assets/default-thumbnail.jpg';

    html += `
      <div class="item glass" onclick="playVideo('${video.videoId}')">
        <div style="position: relative;">
          <div style="width: 100%; height: 180px; background: var(--glass-bg-dark); border-radius: 16px 16px 0 0; display: flex; align-items: center; justify-content: center; font-size: 64px;">
            🎬
          </div>
          <div style="position: absolute; bottom: 8px; right: 8px; background: rgba(0,0,0,0.8); padding: 4px 8px; border-radius: 6px; font-size: 12px;">
            ${video.durationFormatted || '0:00'}
          </div>
        </div>
        <div class="item-info">
          <h3 class="item-title">${video.title}</h3>
          <div class="item-meta">
            <p style="display: flex; align-items: center; gap: 5px;">
              <span>${video.uploader?.displayName || 'Unknown'}</span>
            </p>
            <p style="display: flex; gap: 15px; margin-top: 5px;">
              <span>👁️ ${formatNumber(video.views)}</span>
              <span>👍 ${formatNumber(video.likeCount || 0)}</span>
              <span>💬 ${formatNumber(video.commentCount || 0)}</span>
            </p>
            <p style="margin-top: 5px;">${formatDate(video.createdAt)}</p>
          </div>
        </div>
      </div>
    `;
  });

  videoGrid.innerHTML = html;
}

function formatNumber(num) {
  if (num >= 1000000) {
    return (num / 1000000).toFixed(1) + 'M';
  } else if (num >= 1000) {
    return (num / 1000).toFixed(1) + 'K';
  }
  return num.toString();
}

async function uploadVideo(file) {
  if (!currentUser) {
    showToast('Please sign in to upload videos', 'error');
    showAuthModal();
    return;
  }

  if (!file) return;

  showToast('Uploading video... This may take a while.', 'info');

  const formData = new FormData();
  formData.append('video', file);
  formData.append('title', file.name.replace(/\.[^/.]+$/, '')); // Remove extension
  formData.append('visibility', 'public');

  try {
    const response = await fetch(`${API_BASE}/video/upload`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${authToken}`
      },
      body: formData
    });

    const data = await response.json();

    if (data.success) {
      showToast('Video uploaded successfully! Processing...', 'success');
      loadVideos(); // Reload video list
    } else {
      showToast(data.error || 'Upload failed', 'error');
    }
  } catch (error) {
    console.error('Video upload error:', error);
    showToast('An error occurred during upload', 'error');
  }
}

async function playVideo(videoId) {
  try {
    const response = await fetch(`${API_BASE}/video/${videoId}`, {
      headers: authToken ? {
        'Authorization': `Bearer ${authToken}`
      } : {}
    });

    const data = await response.json();

    if (data.success) {
      showVideoPlayer(data.data.video);

      // Join video room for real-time features
      if (socket) {
        socket.emit('watch:video', videoId);
      }
    } else {
      showToast(data.error || 'Failed to load video', 'error');
    }
  } catch (error) {
    console.error('Error loading video:', error);
    showToast('Failed to load video', 'error');
  }
}

function showVideoPlayer(video) {
  const modal = document.createElement('div');
  modal.className = 'modal active';
  modal.innerHTML = `
    <div class="modal-content glass" style="max-width: 1200px;">
      <button class="modal-close" onclick="closeVideoPlayer(this)">×</button>

      <video
        controls
        autoplay
        style="width: 100%; max-height: 600px; border-radius: 16px; margin-bottom: 20px;"
        src="${API_BASE}/video/stream/${video.videoId}"
      ></video>

      <h2 style="margin-bottom: 15px;">${video.title}</h2>

      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
        <div>
          <p style="color: var(--text-secondary);">
            ${video.uploader?.displayName || 'Unknown'}
          </p>
          <p style="color: var(--text-muted); font-size: 14px; margin-top: 5px;">
            ${formatNumber(video.views)} views • ${formatDate(video.createdAt)}
          </p>
        </div>

        <div style="display: flex; gap: 10px;">
          <button class="btn btn-glass" onclick="likeVideo('${video.videoId}')">
            👍 ${formatNumber(video.likeCount || 0)}
          </button>
          <button class="btn btn-glass" onclick="dislikeVideo('${video.videoId}')">
            👎 ${formatNumber(video.dislikeCount || 0)}
          </button>
        </div>
      </div>

      ${video.description ? `<p style="color: var(--text-secondary); margin-bottom: 20px;">${video.description}</p>` : ''}

      <div class="glass-dark" style="padding: 20px; border-radius: 12px;">
        <h3 style="margin-bottom: 15px;">💬 Comments (${video.commentCount || 0})</h3>

        ${currentUser ? `
          <div style="display: flex; gap: 10px; margin-bottom: 20px;">
            <input
              type="text"
              id="commentInput"
              class="form-input"
              placeholder="Add a comment..."
              style="flex: 1;"
            >
            <button class="btn btn-primary" onclick="postComment('${video.videoId}')">
              Post
            </button>
          </div>
        ` : `<p style="color: var(--text-muted);">Sign in to comment</p>`}

        <div id="commentsContainer">
          ${displayComments(video.comments || [])}
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(modal);

  // Listen for real-time comments
  if (socket) {
    socket.on('comment:added', (data) => {
      addCommentToUI(data);
    });
  }
}

function displayComments(comments) {
  if (!comments || comments.length === 0) {
    return '<p style="color: var(--text-muted); text-align: center;">No comments yet</p>';
  }

  return comments.map(comment => `
    <div class="glass" style="padding: 15px; border-radius: 12px; margin-bottom: 10px;">
      <div style="display: flex; justify-content: space-between; margin-bottom: 10px;">
        <strong>${comment.user?.displayName || 'Anonymous'}</strong>
        <span style="color: var(--text-muted); font-size: 13px;">${formatDate(comment.createdAt)}</span>
      </div>
      <p style="color: var(--text-secondary);">${comment.content}</p>
    </div>
  `).join('');
}

function closeVideoPlayer(button) {
  const modal = button.closest('.modal');

  // Leave video room
  const video = modal.querySelector('video');
  if (video) {
    const videoId = video.src.split('/').pop();
    if (socket) {
      socket.emit('leave:video', videoId);
    }
  }

  modal.remove();
}

async function postComment(videoId) {
  const input = document.getElementById('commentInput');
  const content = input.value.trim();

  if (!content) {
    showToast('Please enter a comment', 'error');
    return;
  }

  try {
    const response = await fetch(`${API_BASE}/video/comment/${videoId}`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ content })
    });

    const data = await response.json();

    if (data.success) {
      input.value = '';
      showToast('Comment posted!', 'success');
    } else {
      showToast(data.error || 'Failed to post comment', 'error');
    }
  } catch (error) {
    console.error('Comment error:', error);
    showToast('An error occurred', 'error');
  }
}

function addCommentToUI(commentData) {
  const container = document.getElementById('commentsContainer');
  if (!container) return;

  const commentHTML = `
    <div class="glass" style="padding: 15px; border-radius: 12px; margin-bottom: 10px; animation: slideInRight 0.3s ease;">
      <div style="display: flex; justify-content: space-between; margin-bottom: 10px;">
        <strong>${commentData.user.displayName}</strong>
        <span style="color: var(--text-muted); font-size: 13px;">Just now</span>
      </div>
      <p style="color: var(--text-secondary);">${commentData.comment.content}</p>
    </div>
  `;

  container.insertAdjacentHTML('afterbegin', commentHTML);
}

async function likeVideo(videoId) {
  if (!currentUser) {
    showToast('Please sign in to like videos', 'error');
    return;
  }

  try {
    const response = await fetch(`${API_BASE}/video/like/${videoId}`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${authToken}`
      }
    });

    const data = await response.json();

    if (data.success) {
      showToast(data.data.liked ? 'Liked!' : 'Like removed', 'success');
    }
  } catch (error) {
    console.error('Like error:', error);
  }
}

function dislikeVideo(videoId) {
  // TODO: Implement dislike functionality
  showToast('Dislike functionality coming soon!', 'info');
}
