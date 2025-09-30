import browser from 'webextension-polyfill';

console.log('ObsRAG settings loaded');

// DOM elements
const form = document.getElementById('settings-form');
const apiUrlInput = document.getElementById('api-url');
const apiKeyInput = document.getElementById('api-key');
const vaultNameInput = document.getElementById('vault-name');
const testBtn = document.getElementById('test-btn');
const backBtn = document.getElementById('back-btn');
const themeToggle = document.getElementById('theme-toggle');
const statusMessage = document.getElementById('status-message');
const connectionStatus = document.getElementById('connection-status');
const statusText = document.getElementById('status-text');
const statusDot = connectionStatus.querySelector('.status-dot');

// Initialize
async function init() {
  // Load existing config
  await loadConfig();

  // Load theme
  loadTheme();

  // Set up event listeners
  form.addEventListener('submit', handleSave);
  testBtn.addEventListener('click', handleTest);
  backBtn.addEventListener('click', () => {
    window.location.href = 'sidebar.html';
  });

  if (themeToggle) {
    themeToggle.addEventListener('click', toggleTheme);
  }
}

// Theme management
function loadTheme() {
  const theme = localStorage.getItem('obsrag-theme') || 'light';
  if (theme === 'dark') {
    document.body.classList.add('dark-mode');
    if (themeToggle) themeToggle.textContent = '☀️';
  }
}

function toggleTheme() {
  const isDark = document.body.classList.toggle('dark-mode');
  localStorage.setItem('obsrag-theme', isDark ? 'dark' : 'light');
  if (themeToggle) themeToggle.textContent = isDark ? '☀️' : '🌙';
}

// Load configuration from storage
async function loadConfig() {
  try {
    const config = await browser.runtime.sendMessage({ type: 'getConfig' });

    if (config.apiKey) {
      apiKeyInput.value = config.apiKey;
    }
    if (config.baseUrl) {
      apiUrlInput.value = config.baseUrl;
    }
    if (config.vaultName) {
      vaultNameInput.value = config.vaultName;
    }
  } catch (error) {
    console.error('Failed to load config:', error);
    showStatus('Failed to load settings', 'error');
  }
}

// Handle save settings
async function handleSave(e) {
  e.preventDefault();

  const config = {
    apiKey: apiKeyInput.value.trim(),
    baseUrl: apiUrlInput.value.trim() || 'http://localhost:27124',
    vaultName: vaultNameInput.value.trim()
  };

  if (!config.apiKey) {
    showStatus('Please enter an API key', 'error');
    return;
  }

  try {
    const result = await browser.runtime.sendMessage({
      type: 'saveConfig',
      config: config
    });

    if (result.success) {
      showStatus('Settings saved successfully!', 'success');
      // Test connection automatically after save
      setTimeout(() => handleTest(), 500);
    } else {
      showStatus('Failed to save settings: ' + (result.error || 'Unknown error'), 'error');
    }
  } catch (error) {
    console.error('Save error:', error);
    showStatus('Failed to save settings: ' + error.message, 'error');
  }
}

// Handle test connection
async function handleTest() {
  showStatus('Testing connection...', 'info');
  updateConnectionStatus('unknown', 'Testing...');

  try {
    const result = await browser.runtime.sendMessage({ type: 'testConnection' });

    if (result.success) {
      const message = result.authenticated
        ? `Connected successfully! ${result.service || 'Obsidian API'}`
        : 'Connected, but not authenticated. Check your API key.';

      showStatus(message, result.authenticated ? 'success' : 'error');
      updateConnectionStatus(
        result.authenticated ? 'connected' : 'disconnected',
        result.authenticated ? 'Connected' : 'Not authenticated'
      );
    } else {
      showStatus('Connection failed: ' + (result.error || 'Unknown error'), 'error');
      updateConnectionStatus('disconnected', 'Connection failed');
    }
  } catch (error) {
    console.error('Test connection error:', error);
    showStatus('Connection failed: ' + error.message, 'error');
    updateConnectionStatus('disconnected', 'Connection failed');
  }
}

// Show status message
function showStatus(message, type) {
  statusMessage.textContent = message;
  statusMessage.className = `status-message status-${type}`;
  statusMessage.style.display = 'block';

  // Auto-hide success messages after 5 seconds
  if (type === 'success') {
    setTimeout(() => {
      statusMessage.style.display = 'none';
    }, 5000);
  }
}

// Update connection status indicator
function updateConnectionStatus(status, text) {
  statusDot.className = `status-dot ${status}`;
  statusText.textContent = text;
}

// Start the app
init();