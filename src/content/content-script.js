import browser from 'webextension-polyfill';

console.log('ObsRAG content script loaded');

// This content script runs on LLM sites like Claude.ai and ChatGPT
// It will be used to integrate with the page and communicate with the sidebar

// Example: Listen for messages from the sidebar
browser.runtime.onMessage.addListener((message, sender) => {
  console.log('Content script received message:', message);

  if (message.type === 'insertText') {
    // TODO: Implement text insertion into LLM input field
    console.log('Insert text:', message.text);
  }
});