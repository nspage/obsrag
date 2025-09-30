import browser from 'webextension-polyfill';
import { marked } from 'marked';
import hljs from 'highlight.js';
import { EditorView, keymap, highlightActiveLine, lineNumbers } from '@codemirror/view';
import { EditorState } from '@codemirror/state';
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { markdown } from '@codemirror/lang-markdown';
import { oneDark } from '@codemirror/theme-one-dark';
import { syntaxHighlighting, defaultHighlightStyle } from '@codemirror/language';

console.log('ObsRAG sidebar loaded');

// Configure marked with syntax highlighting
const renderer = new marked.Renderer();
const originalCodeRenderer = renderer.code.bind(renderer);

renderer.code = function(code, language) {
  if (language && hljs.getLanguage(language)) {
    try {
      const highlighted = hljs.highlight(code, { language }).value;
      return `<pre><code class="hljs language-${language}">${highlighted}</code></pre>`;
    } catch (err) {
      console.error('Highlight error:', err);
    }
  }
  return originalCodeRenderer(code, language);
};

marked.setOptions({
  breaks: true,
  gfm: true,
  headerIds: true,
  mangle: false,
  renderer: renderer
});

// DOM elements
const vaultTree = document.getElementById('vault-tree');
const selectedItemsContainer = document.getElementById('selected-items');
const selectedList = document.getElementById('selected-list');
const filterInput = document.getElementById('filter-input');
const refreshVaultBtn = document.getElementById('refresh-vault-btn');
const saveSelectionBtn = document.getElementById('save-selection-btn');
const showBrowserBtn = document.getElementById('show-browser-btn');
const settingsBtn = document.getElementById('settings-btn');
const notePreview = document.getElementById('note-preview');
const noteContent = document.getElementById('note-content');
const backBtn = document.getElementById('back-btn');
const copyBtn = document.getElementById('copy-btn');
const exportBtn = document.getElementById('export-btn');
const exportMenu = document.getElementById('export-menu');
const exportMarkdown = document.getElementById('export-markdown');
const exportFormatted = document.getElementById('export-formatted');
const exportContext = document.getElementById('export-context');
const editModeToggle = document.getElementById('edit-mode-toggle');
const noteViewMode = document.getElementById('note-view-mode');
const noteEditMode = document.getElementById('note-edit-mode');
const editorContainer = document.getElementById('editor-container');
const saveStatus = document.getElementById('save-status');
const conflictWarning = document.getElementById('conflict-warning');
const themeToggle = document.getElementById('theme-toggle');

// State
let vaultStructure = [];
let selectedItems = new Set();
let expandedFolders = new Set();
let expandedInQuickAccess = new Set(); // Track expanded folders in Quick Access
let folderContents = {}; // Cache folder contents
let selectedFilesForExport = new Set(); // Track files selected for export
let currentNote = null;
let editorView = null;
let isEditMode = false;
let isDarkMode = false;
let lastSavedContent = '';
let filterText = '';

// Storage keys
const STORAGE_KEY_SELECTIONS = 'vault_selections';

// Initialize
function init() {
  // Event listeners
  refreshVaultBtn.addEventListener('click', loadVaultStructure);
  saveSelectionBtn.addEventListener('click', saveSelections);
  showBrowserBtn.addEventListener('click', showVaultBrowser);
  filterInput.addEventListener('input', handleFilterInput);
  settingsBtn.addEventListener('click', () => {
    window.location.href = 'settings.html';
  });

  // Note preview controls
  backBtn.addEventListener('click', returnToView);
  copyBtn.addEventListener('click', handleCopy);
  exportBtn.addEventListener('click', toggleExportMenu);
  exportMarkdown.addEventListener('click', () => handleExport('markdown'));
  exportFormatted.addEventListener('click', () => handleExport('formatted'));
  exportContext.addEventListener('click', () => handleExport('context'));
  editModeToggle.addEventListener('click', toggleEditMode);

  if (themeToggle) {
    themeToggle.addEventListener('click', toggleTheme);
  } else {
    console.warn('Theme toggle button not found');
  }

  // Close export menu when clicking outside
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.export-group')) {
      exportMenu.classList.add('hidden');
    }
  });

  // Quick Access export controls
  const selectAllToggle = document.getElementById('select-all-toggle');
  const exportSelectedBtn = document.getElementById('export-selected-btn');
  const exportSelectedMenu = document.getElementById('export-selected-menu');
  const exportSelectedMarkdown = document.getElementById('export-selected-markdown');
  const exportSelectedCopy = document.getElementById('export-selected-copy');
  const exportSelectedLlm = document.getElementById('export-selected-llm');

  if (selectAllToggle) {
    selectAllToggle.addEventListener('change', (e) => {
      if (e.target.checked) {
        selectAllFiles();
      } else {
        deselectAllFiles();
      }
    });
  }
  if (exportSelectedBtn && exportSelectedMenu) {
    exportSelectedBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      console.log('Export button clicked, toggling menu');
      exportSelectedMenu.classList.toggle('hidden');
    });
  }
  if (exportSelectedMarkdown) {
    exportSelectedMarkdown.addEventListener('click', () => handleBulkExport('markdown'));
  }
  if (exportSelectedCopy) {
    exportSelectedCopy.addEventListener('click', () => handleBulkExport('copy'));
  }
  if (exportSelectedLlm) {
    exportSelectedLlm.addEventListener('click', () => handleBulkExport('llm'));
  }

  // Close export menu when clicking outside
  document.addEventListener('click', (e) => {
    if (exportSelectedMenu && !e.target.closest('.quick-access-actions')) {
      exportSelectedMenu.classList.add('hidden');
    }
  });

  // Load saved data
  loadTheme();
  loadSelections().then(() => {
    loadVaultStructure();
  });
}

// Load vault structure from Obsidian API
async function loadVaultStructure() {
  try {
    vaultTree.innerHTML = '<p class="placeholder">Loading vault structure...</p>';

    const response = await browser.runtime.sendMessage({
      type: 'listVaultFiles',
      path: ''
    });

    if (response.success && response.files) {
      vaultStructure = response.files;
      renderVaultTree();
    } else {
      vaultTree.innerHTML = `<p class="error">Failed to load vault: ${response.error || 'Unknown error'}</p>`;
    }
  } catch (error) {
    console.error('Error loading vault:', error);
    vaultTree.innerHTML = `<p class="error">Error: ${error.message}</p>`;
  }
}

// Render vault tree with checkboxes
function renderVaultTree() {
  if (vaultStructure.length === 0) {
    vaultTree.innerHTML = '<p class="placeholder">No files found in vault</p>';
    return;
  }

  const tree = document.createElement('div');
  tree.className = 'tree-root';

  vaultStructure.forEach(item => {
    if (matchesFilter(item.path)) {
      const itemEl = createTreeItem(item, 0, '');
      tree.appendChild(itemEl);
    }
  });

  vaultTree.innerHTML = '';
  vaultTree.appendChild(tree);
}

// Load folder contents from API
async function loadFolderContents(folderPath) {
  try {
    // Check cache first
    if (folderContents[folderPath]) {
      return folderContents[folderPath];
    }

    const response = await browser.runtime.sendMessage({
      type: 'listVaultFiles',
      path: folderPath
    });

    if (response.success && response.files) {
      folderContents[folderPath] = response.files;
      return response.files;
    }

    return [];
  } catch (error) {
    console.error('Error loading folder contents:', error);
    return [];
  }
}

// Create tree item with checkbox
function createTreeItem(item, depth, parentPath) {
  const container = document.createElement('div');

  const itemDiv = document.createElement('div');
  itemDiv.className = 'tree-item';
  itemDiv.style.paddingLeft = `${depth * 20 + 10}px`;

  const itemPath = item.path || item.name || '';
  const displayName = item.name || item.path || 'Unnamed';
  const fullPath = parentPath ? parentPath + itemPath : itemPath;

  // Expand/collapse arrow for folders
  if (item.is_directory) {
    const arrow = document.createElement('span');
    arrow.className = 'folder-arrow';
    arrow.textContent = expandedFolders.has(fullPath) ? '▼' : '▶';
    arrow.style.cursor = 'pointer';
    arrow.style.marginRight = '4px';
    arrow.addEventListener('click', async (e) => {
      e.stopPropagation();
      await toggleFolder(fullPath, container, item, depth);
    });
    itemDiv.appendChild(arrow);
  }

  const checkbox = document.createElement('input');
  checkbox.type = 'checkbox';
  checkbox.checked = selectedItems.has(fullPath);
  checkbox.addEventListener('change', (e) => {
    if (e.target.checked) {
      selectedItems.add(fullPath);
    } else {
      selectedItems.delete(fullPath);
    }
  });

  const icon = document.createElement('span');
  icon.className = 'item-icon';
  icon.textContent = item.is_directory ? '📁' : '📄';

  const label = document.createElement('label');
  label.textContent = displayName;
  label.style.cursor = 'pointer';
  label.addEventListener('click', async (e) => {
    e.preventDefault();
    if (item.is_directory) {
      await toggleFolder(fullPath, container, item, depth);
    } else {
      openNote(fullPath);
    }
  });

  itemDiv.appendChild(checkbox);
  itemDiv.appendChild(icon);
  itemDiv.appendChild(label);

  container.appendChild(itemDiv);

  // If folder is expanded, show children
  if (item.is_directory && expandedFolders.has(fullPath)) {
    const childrenContainer = document.createElement('div');
    childrenContainer.className = 'folder-children';
    container.appendChild(childrenContainer);

    // Load children immediately if already cached
    if (folderContents[fullPath]) {
      renderFolderChildren(folderContents[fullPath], childrenContainer, depth + 1, fullPath);
    }
  }

  return container;
}

// Toggle folder expansion
async function toggleFolder(folderPath, container, item, depth) {
  const arrow = container.querySelector('.folder-arrow');

  if (expandedFolders.has(folderPath)) {
    // Collapse
    expandedFolders.delete(folderPath);
    arrow.textContent = '▶';
    const childrenContainer = container.querySelector('.folder-children');
    if (childrenContainer) {
      childrenContainer.remove();
    }
  } else {
    // Expand
    expandedFolders.add(folderPath);
    arrow.textContent = '▼';

    // Load folder contents
    const children = await loadFolderContents(folderPath);

    // Create children container
    const childrenContainer = document.createElement('div');
    childrenContainer.className = 'folder-children';
    container.appendChild(childrenContainer);

    renderFolderChildren(children, childrenContainer, depth + 1, folderPath);
  }
}

// Render folder children
function renderFolderChildren(children, container, depth, parentPath) {
  container.innerHTML = '';
  children.forEach(child => {
    if (matchesFilter(child.path)) {
      const childEl = createTreeItem(child, depth, parentPath);
      container.appendChild(childEl);
    }
  });
}

// Filter vault items
function matchesFilter(path) {
  if (!filterText) return true;
  if (!path) return false; // Guard against null/undefined paths
  return path.toLowerCase().includes(filterText.toLowerCase());
}

function handleFilterInput(e) {
  filterText = e.target.value;
  renderVaultTree();
}

// Save selections to Chrome storage
async function saveSelections() {
  try {
    const selectionsArray = Array.from(selectedItems);
    console.log('Saving selections:', selectionsArray);

    // Use chrome.storage directly (more reliable than browser polyfill)
    await new Promise((resolve, reject) => {
      chrome.storage.local.set(
        { [STORAGE_KEY_SELECTIONS]: selectionsArray },
        () => {
          if (chrome.runtime.lastError) {
            reject(chrome.runtime.lastError);
          } else {
            resolve();
          }
        }
      );
    });

    console.log('Selections saved successfully');

    // Show confirmation
    const originalText = saveSelectionBtn.textContent;
    saveSelectionBtn.textContent = '✓ Saved!';
    saveSelectionBtn.disabled = true;

    setTimeout(() => {
      saveSelectionBtn.textContent = originalText;
      saveSelectionBtn.disabled = false;
    }, 2000);

    // Update quick access view and switch to it
    renderSelectedItems();
    if (selectedItems.size > 0) {
      document.querySelector('.vault-browser-container').classList.add('hidden');
      selectedItemsContainer.classList.remove('hidden');
    }
  } catch (error) {
    console.error('Failed to save selections:', error);
    alert(`Failed to save selections: ${error.message || error}`);
  }
}

// Load selections from Chrome storage
async function loadSelections() {
  try {
    const result = await new Promise((resolve, reject) => {
      chrome.storage.local.get([STORAGE_KEY_SELECTIONS], (data) => {
        if (chrome.runtime.lastError) {
          reject(chrome.runtime.lastError);
        } else {
          resolve(data);
        }
      });
    });

    if (result[STORAGE_KEY_SELECTIONS]) {
      selectedItems = new Set(result[STORAGE_KEY_SELECTIONS]);
      renderSelectedItems();

      // Show Quick Access view if selections exist
      if (selectedItems.size > 0) {
        document.querySelector('.vault-browser-container').classList.add('hidden');
        selectedItemsContainer.classList.remove('hidden');
      }
    }
  } catch (error) {
    console.error('Failed to load selections:', error);
  }
}

// Render selected items in quick access view
async function renderSelectedItems() {
  if (selectedItems.size === 0) {
    selectedList.innerHTML = '<p class="placeholder">No items selected</p>';
    updateExportButtonState();
    return;
  }

  selectedList.innerHTML = '';
  const itemsArray = Array.from(selectedItems).sort();

  for (const path of itemsArray) {
    // Skip invalid paths
    if (!path) continue;

    const container = await createQuickAccessItem(path, 0);
    selectedList.appendChild(container);
  }

  // Update export button state after rendering
  updateExportButtonState();
}

// Create Quick Access item with expansion support
async function createQuickAccessItem(path, depth) {
  const container = document.createElement('div');
  const itemDiv = document.createElement('div');
  itemDiv.className = 'selected-item';
  itemDiv.style.paddingLeft = `${depth * 20 + 10}px`;

  const isFolder = path.endsWith('/');
  const isFile = !isFolder;

  // Expand/collapse arrow for folders
  if (isFolder) {
    const arrow = document.createElement('span');
    arrow.className = 'folder-arrow';
    arrow.textContent = expandedInQuickAccess.has(path) ? '▼' : '▶';
    arrow.style.cursor = 'pointer';
    arrow.style.marginRight = '4px';
    arrow.addEventListener('click', async (e) => {
      e.stopPropagation();
      await toggleQuickAccessFolder(path, container, depth);
    });
    itemDiv.appendChild(arrow);
  }

  // Checkbox for files only (for export)
  if (isFile) {
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = selectedFilesForExport.has(path);
    checkbox.addEventListener('change', (e) => {
      if (e.target.checked) {
        selectedFilesForExport.add(path);
      } else {
        selectedFilesForExport.delete(path);
      }
      updateExportButtonState();
    });
    itemDiv.appendChild(checkbox);
  }

  const icon = document.createElement('span');
  icon.className = 'item-icon';
  icon.textContent = isFolder ? '📁' : '📄';

  const label = document.createElement('span');
  label.textContent = path;
  label.className = 'item-label';
  label.addEventListener('click', async () => {
    if (isFolder) {
      await toggleQuickAccessFolder(path, container, depth);
    } else {
      openNote(path);
    }
  });

  const removeBtn = document.createElement('button');
  removeBtn.textContent = '×';
  removeBtn.className = 'remove-btn';
  removeBtn.addEventListener('click', () => {
    selectedItems.delete(path);
    saveSelections();
  });

  itemDiv.appendChild(icon);
  itemDiv.appendChild(label);
  itemDiv.appendChild(removeBtn);
  container.appendChild(itemDiv);

  // If folder is expanded, show children
  if (isFolder && expandedInQuickAccess.has(path)) {
    const childrenContainer = document.createElement('div');
    childrenContainer.className = 'folder-children';
    container.appendChild(childrenContainer);

    const children = await loadFolderContents(path);
    for (const child of children) {
      const childPath = path + child.path;
      const childEl = await createQuickAccessItem(childPath, depth + 1);
      childrenContainer.appendChild(childEl);
    }
  }

  return container;
}

// Toggle folder expansion in Quick Access
async function toggleQuickAccessFolder(folderPath, container, depth) {
  const arrow = container.querySelector('.folder-arrow');

  if (expandedInQuickAccess.has(folderPath)) {
    // Collapse
    expandedInQuickAccess.delete(folderPath);
    arrow.textContent = '▶';
    const childrenContainer = container.querySelector('.folder-children');
    if (childrenContainer) {
      childrenContainer.remove();
    }
  } else {
    // Expand
    expandedInQuickAccess.add(folderPath);
    arrow.textContent = '▼';

    // Load folder contents
    const children = await loadFolderContents(folderPath);

    // Create children container
    const childrenContainer = document.createElement('div');
    childrenContainer.className = 'folder-children';
    container.appendChild(childrenContainer);

    for (const child of children) {
      const childPath = folderPath + child.path;
      const childEl = await createQuickAccessItem(childPath, depth + 1);
      childrenContainer.appendChild(childEl);
    }
  }
}

// Show vault browser view
function showVaultBrowser() {
  document.querySelector('.vault-browser-container').classList.remove('hidden');
  selectedItemsContainer.classList.add('hidden');
}

// Return to selected items or browser view
function returnToView() {
  notePreview.classList.add('hidden');

  if (selectedItems.size > 0) {
    selectedItemsContainer.classList.remove('hidden');
  } else {
    document.querySelector('.vault-browser-container').classList.remove('hidden');
  }
}

// Open note in preview
async function openNote(path) {
  try {
    const response = await browser.runtime.sendMessage({
      type: 'getNote',
      path: path
    });

    if (response.success) {
      currentNote = {
        path: path,
        content: response.content
      };

      // Hide browser/selected view, show preview
      document.querySelector('.vault-browser-container').classList.add('hidden');
      selectedItemsContainer.classList.add('hidden');
      notePreview.classList.remove('hidden');

      // Render markdown
      noteContent.innerHTML = marked.parse(response.content);

      // Reset edit mode
      if (isEditMode) {
        toggleEditMode();
      }
    } else {
      alert(`Failed to load note: ${response.error}`);
    }
  } catch (error) {
    console.error('Error loading note:', error);
    alert(`Error: ${error.message}`);
  }
}

// Handle copy
function handleCopy() {
  if (!currentNote) return;

  navigator.clipboard.writeText(currentNote.content).then(() => {
    const originalText = copyBtn.textContent;
    copyBtn.textContent = '✓ Copied!';
    setTimeout(() => {
      copyBtn.textContent = originalText;
    }, 2000);
  });
}

// Toggle export menu
function toggleExportMenu(e) {
  e.stopPropagation();
  exportMenu.classList.toggle('hidden');
}

// Handle export
function handleExport(format) {
  if (!currentNote) return;

  let content = currentNote.content;
  let filename = currentNote.path.replace(/\//g, '_');

  if (format === 'formatted') {
    content = noteContent.innerText;
    filename = filename.replace('.md', '.txt');
  } else if (format === 'context') {
    content = `# ${currentNote.path}\n\n${currentNote.content}`;
  }

  const blob = new Blob([content], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);

  exportMenu.classList.add('hidden');
}

// Toggle theme
function toggleTheme() {
  console.log('toggleTheme called');
  isDarkMode = !isDarkMode;
  document.body.classList.toggle('dark-mode', isDarkMode);
  if (themeToggle) {
    themeToggle.textContent = isDarkMode ? '☀️' : '🌙';
  }

  browser.storage.local.set({ darkMode: isDarkMode });
  console.log('Theme toggled to:', isDarkMode ? 'dark' : 'light');

  if (isEditMode && editorView) {
    const content = editorView.state.doc.toString();
    initializeEditor(content);
  }
}

// Load theme preference
async function loadTheme() {
  try {
    const result = await browser.storage.local.get(['darkMode']);
    if (result.darkMode !== undefined) {
      isDarkMode = result.darkMode;
      document.body.classList.toggle('dark-mode', isDarkMode);
      if (themeToggle) {
        themeToggle.textContent = isDarkMode ? '☀️' : '🌙';
      }
      console.log('Loaded theme:', isDarkMode ? 'dark' : 'light');
    }
  } catch (error) {
    console.error('Failed to load theme:', error);
  }
}

// Toggle edit mode
function toggleEditMode() {
  if (!currentNote) return;

  isEditMode = !isEditMode;

  if (isEditMode) {
    noteViewMode.classList.add('hidden');
    noteEditMode.classList.remove('hidden');
    editModeToggle.textContent = '👁️ View';

    initializeEditor(currentNote.content);
    lastSavedContent = currentNote.content;
  } else {
    noteEditMode.classList.add('hidden');
    noteViewMode.classList.remove('hidden');
    editModeToggle.textContent = '✏️ Edit';

    if (editorView) {
      editorView.destroy();
      editorView = null;
    }
  }
}

// Initialize CodeMirror editor
function initializeEditor(content) {
  if (editorView) {
    editorView.destroy();
  }

  editorContainer.innerHTML = '';

  const extensions = [
    lineNumbers(),
    highlightActiveLine(),
    history(),
    markdown(),
    keymap.of([...defaultKeymap, ...historyKeymap]),
    syntaxHighlighting(defaultHighlightStyle),
    EditorView.updateListener.of((update) => {
      if (update.docChanged) {
        handleEditorChange();
      }
    })
  ];

  if (isDarkMode) {
    extensions.push(oneDark);
  }

  const startState = EditorState.create({
    doc: content,
    extensions
  });

  editorView = new EditorView({
    state: startState,
    parent: editorContainer
  });

  saveStatus.textContent = 'Ready to edit';
}

// Handle editor changes with auto-save
let saveTimeout = null;
function handleEditorChange() {
  saveStatus.textContent = 'Editing...';
  conflictWarning.classList.add('hidden');

  if (saveTimeout) {
    clearTimeout(saveTimeout);
  }

  saveTimeout = setTimeout(() => {
    saveNote();
  }, 2000);
}

// Save note
async function saveNote() {
  if (!editorView || !currentNote) return;

  const newContent = editorView.state.doc.toString();

  try {
    saveStatus.textContent = 'Saving...';

    const response = await browser.runtime.sendMessage({
      type: 'updateNote',
      path: currentNote.path,
      content: newContent
    });

    if (response.success) {
      saveStatus.textContent = '✓ Saved';
      lastSavedContent = newContent;
      currentNote.content = newContent;

      // Update preview
      noteContent.innerHTML = marked.parse(newContent);
    } else {
      saveStatus.textContent = '⚠️ Save failed';
      if (response.error.includes('conflict') || response.error.includes('modified')) {
        conflictWarning.classList.remove('hidden');
      }
    }
  } catch (error) {
    console.error('Save error:', error);
    saveStatus.textContent = '⚠️ Error';
  }
}

// Update export button state based on selection count
function updateExportButtonState() {
  const exportBtn = document.getElementById('export-selected-btn');
  const selectAllToggle = document.getElementById('select-all-toggle');
  const exportMarkdownBtn = document.getElementById('export-selected-markdown');
  const count = selectedFilesForExport.size;

  console.log('Updating export button state, selected files:', count);

  if (!exportBtn) {
    console.warn('Export button not found');
    return;
  }

  if (count === 0) {
    exportBtn.disabled = true;
    exportBtn.textContent = 'Export ▾';
    if (selectAllToggle) selectAllToggle.checked = false;
  } else if (count === 1) {
    exportBtn.disabled = false;
    exportBtn.textContent = 'Export (1 file) ▾';
    if (exportMarkdownBtn) exportMarkdownBtn.textContent = '📝 As Markdown';
  } else {
    exportBtn.disabled = false;
    exportBtn.textContent = `Export (${count} files) ▾`;
    if (exportMarkdownBtn) exportMarkdownBtn.textContent = `📦 Download All (${count} files)`;
  }
}

// Select all files in Quick Access for export
function selectAllFiles() {
  console.log('selectAllFiles called');
  // Find all file checkboxes (not folders) - including those in expanded folders
  const checkboxes = document.querySelectorAll('#selected-list .selected-item input[type="checkbox"]');
  console.log('Found checkboxes:', checkboxes.length);

  checkboxes.forEach(checkbox => {
    checkbox.checked = true;
    // Get the path from the sibling label in the same parent
    const label = checkbox.parentElement.querySelector('.item-label');
    if (label) {
      const path = label.textContent;
      console.log('Selecting file:', path);
      if (path && !path.endsWith('/')) {
        selectedFilesForExport.add(path);
      }
    }
  });
  console.log('Selected files for export:', selectedFilesForExport.size);
  updateExportButtonState();
}

// Deselect all files
function deselectAllFiles() {
  selectedFilesForExport.clear();
  document.querySelectorAll('.selected-item input[type="checkbox"]').forEach(checkbox => {
    checkbox.checked = false;
  });
  updateExportButtonState();
}

// Handle bulk export
async function handleBulkExport(format) {
  if (selectedFilesForExport.size === 0) {
    alert('Please select at least one file to export');
    return;
  }

  try {
    // Fetch content of all selected files
    const filesContent = [];

    for (const filePath of selectedFilesForExport) {
      const response = await browser.runtime.sendMessage({
        type: 'getNote',
        path: filePath
      });

      if (response.success) {
        filesContent.push({
          path: filePath,
          content: response.content
        });
      }
    }

    const fileCount = filesContent.length;

    if (format === 'markdown') {
      // Export as separate markdown files
      if (fileCount === 1) {
        // Single file - direct download
        const file = filesContent[0];
        const filename = file.path.split('/').pop() || 'note.md';
        downloadFile(file.content, filename, 'text/markdown');
      } else {
        // Multiple files - sequential downloads with delay
        for (let i = 0; i < filesContent.length; i++) {
          const file = filesContent[i];
          const filename = file.path.split('/').pop() || `note-${i + 1}.md`;
          downloadFile(file.content, filename, 'text/markdown');
          // Small delay between downloads to prevent browser blocking
          await new Promise(resolve => setTimeout(resolve, 100));
        }
        alert(`Downloaded ${fileCount} files successfully!`);
      }
    } else if (format === 'copy') {
      // Copy to clipboard
      let clipboardContent;
      if (fileCount === 1) {
        // Single file - just the content
        clipboardContent = filesContent[0].content;
      } else {
        // Multiple files - combined with headers
        clipboardContent = filesContent.map(file =>
          `# ${file.path}\n\n${file.content}\n\n---\n\n`
        ).join('');
      }

      await navigator.clipboard.writeText(clipboardContent);
      alert(`Copied ${fileCount} ${fileCount === 1 ? 'file' : 'files'} to clipboard!`);
    } else if (format === 'llm') {
      // LLM-optimized format - always combined
      let llmContent;
      if (fileCount === 1) {
        const file = filesContent[0];
        llmContent = `# File: ${file.path}\n\n${file.content}`;
      } else {
        llmContent = `# Selected Files from Obsidian Vault\n\n`;
        llmContent += `Total files: ${fileCount}\n\n---\n\n`;
        llmContent += filesContent.map(file =>
          `## File: ${file.path}\n\n${file.content}\n\n---\n\n`
        ).join('');
      }

      await navigator.clipboard.writeText(llmContent);
      alert(`Copied ${fileCount} ${fileCount === 1 ? 'file' : 'files'} in LLM-optimized format!`);
    }

    document.getElementById('export-selected-menu').classList.add('hidden');
  } catch (error) {
    console.error('Export error:', error);
    alert('Failed to export files');
  }
}

// Helper function to download a file
function downloadFile(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// Start the app
init();