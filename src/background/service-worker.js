import browser from 'webextension-polyfill';
import * as ObsidianAPI from './obsidian-api.js';

console.log('ObsRAG background service worker loaded');

// Handle messages from content scripts and sidebar
browser.runtime.onMessage.addListener(async (message, sender) => {
  console.log('Background received message:', message);

  switch (message.type) {
    case 'testConnection':
      return await ObsidianAPI.testConnection();

    case 'getConfig':
      return await ObsidianAPI.getConfig();

    case 'saveConfig':
      return await ObsidianAPI.saveConfig(message.config);

    case 'search':
      return await ObsidianAPI.searchVault(message.query, message.options);

    case 'listFiles':
      return await ObsidianAPI.listFiles(message.path);

    case 'listVaultFiles':
      return await ObsidianAPI.listVaultFiles(message.path);

    case 'getNote':
      return await ObsidianAPI.getNote(message.path);

    case 'updateNote':
      return await ObsidianAPI.updateNote(message.path, message.content);

    case 'deleteNote':
      return await ObsidianAPI.deleteNote(message.path);

    case 'getActiveFiles':
      return await ObsidianAPI.getActiveFiles();

    default:
      return { error: 'Unknown message type: ' + message.type };
  }
});

// Open side panel when extension icon is clicked
browser.action.onClicked.addListener((tab) => {
  browser.sidePanel.open({ windowId: tab.windowId });
});