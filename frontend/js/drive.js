// Cloud Drive functionality

async function loadUserFiles() {
  if (!currentUser) {
    showEmptyState('fileGrid', 'Please sign in to access your files');
    return;
  }

  showLoading('fileGrid');

  try {
    // Load storage usage
    const storageResponse = await fetch(`${API_BASE}/user/storage`, {
      headers: { 'Authorization': `Bearer ${authToken}` }
    });

    if (storageResponse.ok) {
      const storageData = await storageResponse.json();
      updateStorageDisplay(storageData.data);
    }

    // Load files
    const response = await fetch(`${API_BASE}/drive/files`, {
      headers: { 'Authorization': `Bearer ${authToken}` }
    });

    const data = await response.json();

    if (data.success && data.data.files.length > 0) {
      displayFiles(data.data.files);
    } else {
      showEmptyState('fileGrid', 'No files yet. Upload your first file!');
    }
  } catch (error) {
    console.error('Error loading files:', error);
    showError('fileGrid', 'Failed to load files');
  }
}

function updateStorageDisplay(storage) {
  const storageBar = document.getElementById('storageBar');
  const storageText = document.getElementById('storageText');

  if (storageBar) {
    storageBar.style.width = storage.percentage + '%';
  }

  if (storageText) {
    const usedGB = (storage.used / (1024 ** 3)).toFixed(2);
    const quotaGB = (storage.quota / (1024 ** 3)).toFixed(0);
    storageText.textContent = `${usedGB} GB / ${quotaGB} GB used (${storage.percentage.toFixed(1)}%)`;
  }
}

function displayFiles(files) {
  const fileGrid = document.getElementById('fileGrid');

  let html = '';

  files.forEach(file => {
    const icon = getFileIcon(file.fileType);

    html += `
      <div class="item glass" onclick="viewFile('${file._id}')">
        <div style="height: 180px; display: flex; align-items: center; justify-content: center; font-size: 64px; background: var(--glass-bg-dark); border-radius: 16px 16px 0 0;">
          ${icon}
        </div>
        <div class="item-info">
          <h3 class="item-title">${file.originalName}</h3>
          <div class="item-meta">
            <p>${formatFileSize(file.fileSize)}</p>
            <p>${formatDate(file.createdAt)}</p>
          </div>
          <div style="margin-top: 10px; display: flex; gap: 10px;">
            <button class="btn btn-glass btn-sm" onclick="event.stopPropagation(); downloadFile('${file._id}')" style="flex: 1; padding: 8px;">
              📥 Download
            </button>
            <button class="btn btn-glass btn-sm" onclick="event.stopPropagation(); shareFile('${file._id}')" style="flex: 1; padding: 8px;">
              🔗 Share
            </button>
          </div>
        </div>
      </div>
    `;
  });

  fileGrid.innerHTML = html;
}

function getFileIcon(fileType) {
  const icons = {
    'document': '📄',
    'image': '🖼️',
    'video': '🎬',
    'audio': '🎵',
    'archive': '📦',
    'other': '📎'
  };
  return icons[fileType] || icons.other;
}

async function uploadFile(file) {
  if (!currentUser) {
    showToast('Please sign in to upload files', 'error');
    showAuthModal();
    return;
  }

  if (!file) return;

  showToast('Uploading ' + file.name + '...', 'info');

  const formData = new FormData();
  formData.append('file', file);

  try {
    const response = await fetch(`${API_BASE}/drive/upload`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${authToken}`
      },
      body: formData
    });

    const data = await response.json();

    if (data.success) {
      showToast('File uploaded successfully!', 'success');
      loadUserFiles(); // Reload file list
    } else {
      showToast(data.error || 'Upload failed', 'error');
    }
  } catch (error) {
    console.error('Upload error:', error);
    showToast('An error occurred during upload', 'error');
  }
}

async function downloadFile(fileId) {
  window.open(`/uploads/files/${fileId}`, '_blank');
}

async function shareFile(fileId) {
  try {
    const response = await fetch(`${API_BASE}/drive/share/${fileId}`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ isPublic: true })
    });

    const data = await response.json();

    if (data.success) {
      navigator.clipboard.writeText(data.data.shareLink);
      showToast('Share link copied to clipboard!', 'success');
    } else {
      showToast(data.error || 'Failed to create share link', 'error');
    }
  } catch (error) {
    console.error('Share error:', error);
    showToast('An error occurred while sharing', 'error');
  }
}

function viewFile(fileId) {
  // TODO: Implement file viewer modal
  console.log('Viewing file:', fileId);
}

function createFolder() {
  // TODO: Implement folder creation
  showToast('Folder creation coming soon!', 'info');
}
