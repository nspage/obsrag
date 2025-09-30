/**
 * Obsidian Local REST API wrapper
 * Handles all communication with Obsidian via localhost:27124
 */

const OBSIDIAN_API_URL = 'http://localhost:27124';

// Storage key for API configuration
const CONFIG_KEY = 'obsidian_api_config';

/**
 * Get stored API configuration
 */
export async function getConfig() {
  try {
    const result = await chrome.storage.local.get([CONFIG_KEY]);
    return result[CONFIG_KEY] || {
      apiKey: '',
      baseUrl: OBSIDIAN_API_URL,
      vaultName: ''
    };
  } catch (error) {
    console.error('Failed to get config:', error);
    return {
      apiKey: '',
      baseUrl: OBSIDIAN_API_URL,
      vaultName: ''
    };
  }
}

/**
 * Save API configuration
 */
export async function saveConfig(config) {
  try {
    await chrome.storage.local.set({ [CONFIG_KEY]: config });
    return { success: true };
  } catch (error) {
    console.error('Failed to save config:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Make authenticated request to Obsidian API
 */
async function makeRequest(endpoint, options = {}) {
  const config = await getConfig();

  if (!config.apiKey) {
    throw new Error('API key not configured. Please set your Obsidian API key in settings.');
  }

  const url = `${config.baseUrl}${endpoint}`;
  const headers = {
    'Authorization': `Bearer ${config.apiKey}`,
    'Content-Type': 'application/json',
    ...options.headers
  };

  try {
    const response = await fetch(url, {
      ...options,
      headers
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`API request failed (${response.status}): ${errorText}`);
    }

    // Handle different content types
    const contentType = response.headers.get('content-type');
    if (contentType?.includes('application/json')) {
      return await response.json();
    } else {
      return await response.text();
    }
  } catch (error) {
    console.error('API request error:', error);
    throw error;
  }
}

/**
 * Test API connection
 */
export async function testConnection() {
  try {
    // Try to get vault info
    const data = await makeRequest('/');
    return {
      success: true,
      authenticated: data.authenticated || false,
      versions: data.versions || {},
      service: data.service || 'Obsidian Local REST API'
    };
  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Search vault for files matching query
 * @param {string} query - Search query
 * @param {object} options - Search options
 */
export async function searchVault(query, options = {}) {
  try {
    const results = await makeRequest('/search/simple/', {
      method: 'POST',
      body: JSON.stringify({
        query: query,
        contextLength: options.contextLength || 100
      })
    });

    // Transform results to our format
    return {
      success: true,
      results: Array.isArray(results) ? results.map(result => ({
        title: result.filename || extractTitle(result.path),
        path: result.path,
        snippet: result.snippet || '',
        score: result.score || 0
      })) : []
    };
  } catch (error) {
    console.error('Search error:', error);
    return {
      success: false,
      error: error.message,
      results: []
    };
  }
}

/**
 * Get list of all files and folders in vault root or specific path
 */
export async function listVaultFiles(path = '') {
  try {
    // Strip trailing slash from path if present to avoid double-slash encoding
    const cleanPath = path && path.endsWith('/') ? path.slice(0, -1) : path;
    const endpoint = cleanPath ? `/vault/${encodeURIComponent(cleanPath)}/` : '/vault/';

    console.log('Listing files for path:', { original: path, clean: cleanPath, endpoint });

    const data = await makeRequest(endpoint);

    // Transform string array into objects with proper structure
    const files = (data.files || [])
      .filter(item => !item.endsWith('.base')) // Filter out .base files
      .map(item => ({
        path: item,
        name: item,
        is_directory: item.endsWith('/')
      }));

    return {
      success: true,
      files: files
    };
  } catch (error) {
    console.error('List vault files error:', error);
    return {
      success: false,
      error: error.message,
      files: []
    };
  }
}

/**
 * Get list of all files in vault (legacy)
 */
export async function listFiles(path = '/') {
  try {
    const files = await makeRequest(`/vault/${encodeURIComponent(path)}`);
    return {
      success: true,
      files: Array.isArray(files.files) ? files.files : []
    };
  } catch (error) {
    console.error('List files error:', error);
    return {
      success: false,
      error: error.message,
      files: []
    };
  }
}

/**
 * Get content of a specific note
 * @param {string} path - Path to the note (relative to vault root)
 */
export async function getNote(path) {
  try {
    // Ensure path doesn't start with /
    const cleanPath = path.startsWith('/') ? path.slice(1) : path;
    const content = await makeRequest(`/vault/${encodeURIComponent(cleanPath)}`);

    return {
      success: true,
      content: typeof content === 'string' ? content : content.content || '',
      path: cleanPath
    };
  } catch (error) {
    console.error('Get note error:', error);
    return {
      success: false,
      error: error.message,
      content: ''
    };
  }
}

/**
 * Update or create a note
 * @param {string} path - Path to the note
 * @param {string} content - New content
 */
export async function updateNote(path, content) {
  try {
    const cleanPath = path.startsWith('/') ? path.slice(1) : path;

    await makeRequest(`/vault/${encodeURIComponent(cleanPath)}`, {
      method: 'PUT',
      body: content,
      headers: {
        'Content-Type': 'text/markdown'
      }
    });

    return {
      success: true,
      path: cleanPath
    };
  } catch (error) {
    console.error('Update note error:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Delete a note
 * @param {string} path - Path to the note
 */
export async function deleteNote(path) {
  try {
    const cleanPath = path.startsWith('/') ? path.slice(1) : path;

    await makeRequest(`/vault/${encodeURIComponent(cleanPath)}`, {
      method: 'DELETE'
    });

    return {
      success: true,
      path: cleanPath
    };
  } catch (error) {
    console.error('Delete note error:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Get list of active files (recently opened)
 */
export async function getActiveFiles() {
  try {
    const data = await makeRequest('/active/');
    return {
      success: true,
      files: data.files || []
    };
  } catch (error) {
    console.error('Get active files error:', error);
    return {
      success: false,
      error: error.message,
      files: []
    };
  }
}

/**
 * Extract title from file path
 */
function extractTitle(path) {
  if (!path) return 'Untitled';
  const parts = path.split('/');
  const filename = parts[parts.length - 1];
  return filename.replace(/\.md$/, '');
}