// Search functionality

async function performSearch() {
  const query = document.getElementById('mainSearch').value.trim();

  if (!query) {
    showToast('Please enter a search query', 'error');
    return;
  }

  const resultsContainer = document.getElementById('searchResults');
  resultsContainer.innerHTML = '';

  showLoading('searchResults');

  try {
    const response = await fetch(`${API_BASE}/search/query?q=${encodeURIComponent(query)}`, {
      headers: authToken ? {
        'Authorization': `Bearer ${authToken}`
      } : {}
    });

    const data = await response.json();

    if (data.success && data.data.results.length > 0) {
      displaySearchResults(data.data.results, data.data.pagination);
    } else {
      showEmptyState('searchResults', 'No results found for "' + query + '"');
    }
  } catch (error) {
    console.error('Search error:', error);
    showError('searchResults', 'An error occurred while searching');
  }
}

function displaySearchResults(results, pagination) {
  const resultsContainer = document.getElementById('searchResults');

  let html = `
    <div style="margin: 40px 0;">
      <p style="color: var(--text-muted); margin-bottom: 30px;">
        Found ${pagination.total} results
      </p>
  `;

  results.forEach(result => {
    html += `
      <div class="glass card" onclick="window.open('${result.url}', '_blank')" style="margin-bottom: 20px; cursor: pointer;">
        <div style="display: flex; align-items: start; gap: 15px;">
          <div style="flex: 1;">
            <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 8px;">
              ${result.isSecure ? '🔒' : '🌐'}
              <span style="color: var(--text-muted); font-size: 14px;">${result.domain}</span>
            </div>

            <h3 class="card-title" style="color: var(--aero-primary); margin-bottom: 10px;">
              ${result.title}
            </h3>

            <p class="card-text" style="margin-bottom: 10px;">
              ${result.description || 'No description available'}
            </p>

            <div style="display: flex; gap: 20px; color: var(--text-muted); font-size: 13px;">
              <span>📊 Quality: ${result.qualityScore || 0}/100</span>
              <span>👁️ Views: ${result.clickCount || 0}</span>
              ${result.lastCrawled ? `<span>🕐 Indexed: ${formatDate(result.lastCrawled)}</span>` : ''}
            </div>
          </div>

          ${result.metaTags?.ogImage ? `
            <img src="${result.metaTags.ogImage}"
                 style="width: 120px; height: 80px; object-fit: cover; border-radius: 12px;"
                 onerror="this.style.display='none'">
          ` : ''}
        </div>
      </div>
    `;
  });

  // Pagination
  if (pagination.pages > 1) {
    html += `
      <div style="display: flex; justify-content: center; gap: 10px; margin-top: 30px;">
        ${pagination.page > 1 ? `<button class="btn btn-glass" onclick="searchPage(${pagination.page - 1})">← Previous</button>` : ''}
        <span class="glass" style="padding: 12px 20px; border-radius: 12px;">Page ${pagination.page} of ${pagination.pages}</span>
        ${pagination.page < pagination.pages ? `<button class="btn btn-glass" onclick="searchPage(${pagination.page + 1})">Next →</button>` : ''}
      </div>
    `;
  }

  html += '</div>';
  resultsContainer.innerHTML = html;
}

async function searchPage(page) {
  const query = document.getElementById('mainSearch').value.trim();

  showLoading('searchResults');

  try {
    const response = await fetch(`${API_BASE}/search/query?q=${encodeURIComponent(query)}&page=${page}`, {
      headers: authToken ? {
        'Authorization': `Bearer ${authToken}`
      } : {}
    });

    const data = await response.json();

    if (data.success && data.data.results.length > 0) {
      displaySearchResults(data.data.results, data.data.pagination);

      // Scroll to top of results
      document.getElementById('searchResults').scrollIntoView({ behavior: 'smooth' });
    }
  } catch (error) {
    console.error('Search pagination error:', error);
    showError('searchResults', 'An error occurred while loading page');
  }
}

async function fetchSearchSuggestions(query) {
  try {
    const response = await fetch(`${API_BASE}/search/suggestions?q=${encodeURIComponent(query)}`);
    const data = await response.json();

    if (data.success && data.data.suggestions.length > 0) {
      // TODO: Display suggestions dropdown
      console.log('Suggestions:', data.data.suggestions);
    }
  } catch (error) {
    console.error('Suggestions error:', error);
  }
}
