# ObsRAG - Obsidian Browser Extension

Transform your Obsidian vault into a RAG (Retrieval-Augmented Generation) tool for enhancing browser-based LLM conversations.

## Phase 1 Complete ✓

**Foundation & Research** - Successfully completed!

## Phase 2 Complete ✓

**Obsidian API Integration** - Successfully completed!

## Phase 3 Complete ✓

**Search & Preview Enhancements** - Successfully completed!

## Phase 4 Complete ✓

**In-Browser Editing** - Successfully completed!

## Phase 5 In Progress

**Quick Access Panel & UI Enhancements** - Active development!

### What's Been Built

1. **Project Setup**
   - ✓ Vite build system with `vite-plugin-web-extension`
   - ✓ Chrome Extension Manifest V3 configuration
   - ✓ Modern ES module architecture

2. **Core Extension Architecture**
   - ✓ Background service worker (for Obsidian API calls)
   - ✓ Content script (for LLM site integration)
   - ✓ Sidebar UI (for vault search and note preview)
   - ✓ Settings page for API configuration

3. **Obsidian API Integration**
   - ✓ Full API wrapper (`src/background/obsidian-api.js`)
   - ✓ Connection to configurable Obsidian API port (default: 27124, but fully customizable)
   - ✓ Bearer token authentication
   - ✓ Search vault functionality
   - ✓ File read/write operations
   - ✓ Error handling and CORS management
   - ✓ Configuration storage with Chrome Storage API

4. **Key Technologies Researched**
   - Chrome Extension Manifest V3 best practices
   - vite-plugin-web-extension configuration
   - CodeMirror integration approach
   - Obsidian REST API endpoints

### Project Structure

```
ObsRAG/
├── src/
│   ├── background/
│   │   ├── service-worker.js    # Background service worker
│   │   └── obsidian-api.js      # Obsidian API wrapper
│   ├── content/
│   │   └── content-script.js    # Content script for LLM sites
│   └── sidebar/
│       ├── sidebar.html         # Main sidebar UI
│       ├── sidebar.js           # Sidebar logic
│       ├── sidebar.css          # Sidebar styles
│       ├── settings.html        # Settings page
│       └── settings.js          # Settings logic
├── public/
│   └── icons/                   # Extension icons (to be added)
├── manifest.json                # Extension manifest (MV3)
├── vite.config.js              # Vite configuration
└── package.json

```

## Getting Started

### Prerequisites
- Node.js and npm installed
- Obsidian with Local REST API plugin installed and configured

### Development

```bash
# Install dependencies
npm install

# Start development server with hot reload
npm run dev

# Build for production
npm run build
```

### Loading the Extension

1. Build the extension: `npm run build`
2. Open Chrome and navigate to `chrome://extensions/`
3. Enable "Developer mode"
4. Click "Load unpacked"
5. Select the `dist` folder
6. Click the extension icon to open the sidebar
7. Click ⚙️ to configure your Obsidian API key

### Initial Setup

1. **Install Obsidian Local REST API plugin**
   - Open Obsidian → Settings → Community Plugins
   - Search for "Local REST API"
   - Install and enable it

2. **Get your API configuration**
   - In Obsidian: Settings → Local REST API
   - Note the API URL (e.g., `http://127.0.0.1:27123` or `http://localhost:27124`)
   - Copy your API key

3. **Configure the extension**
   - Click the ObsRAG extension icon
   - Click the ⚙️ settings button
   - Enter your API URL (the exact URL from Obsidian settings, without trailing slash)
   - Paste your API key
   - Click "Test Connection" to verify
   - Click "Save Settings"

## Phase 3 Enhancements

### Search & Preview Features ✓
- ✅ Improved search results display with file icons, scores, and metadata
- ✅ Folder/file filtering options (include/exclude folders, file types)
- ✅ Enhanced markdown rendering with `marked` parser
- ✅ Syntax highlighting for code blocks with `highlight.js`
- ✅ Export to LLM context features with multiple format options
- ✅ Persistent filter settings saved to Chrome storage
- ✅ Search term highlighting in snippets

## Phase 4 Enhancements

### In-Browser Editing Features ✓
- ✅ CodeMirror 6 editor integration with Markdown support
- ✅ Edit mode toggle (✏️ Edit / 👁️ View)
- ✅ Live markdown editing with syntax highlighting
- ✅ Auto-save functionality (2-second debounce)
- ✅ Conflict detection for concurrent edits
- ✅ Dark/light mode toggle (🌙/☀️)
- ✅ Persistent theme preference
- ✅ Save status indicator (Ready/Saving/Saved/Error)
- ✅ Conflict warning display

## Phase 5 Enhancements (Current)

### Quick Access Panel ✓
- ✅ Vault browser for selecting frequently-accessed folders/files
- ✅ Quick Access view with saved selections
- ✅ Folder expansion with clickable arrows (▶/▼)
- ✅ Multi-select checkboxes for files (not folders)
- ✅ Select All toggle (checkbox UI element, not button)
- ✅ Dynamic export button with file count: "Export (N files) ▾"
- ✅ Bulk export features:
  - Single file: Direct download with original filename
  - Multiple files: Sequential downloads (100ms delay)
  - Copy All: Combined content with headers to clipboard
  - LLM Context: Optimized format for pasting into LLMs
- ✅ Dark mode toggle moved to main header (always visible)
- ✅ Theme toggle in both sidebar and settings page

### Bug Fixes (Phase 5)
- ✅ Fixed duplicate ID conflict between Quick Access and Note View
- ✅ Fixed select all not finding files in expanded folders
- ✅ Fixed export dropdown not opening (ID conflict)
- ✅ Fixed note view export options not working
- ✅ Added null guards for theme toggle

### Next Steps - Phase 6

### Polish & Testing
- [ ] Add loading states and error boundaries
- [ ] Improve mobile responsiveness
- [ ] Add keyboard shortcuts documentation
- [ ] Test with various vault structures
- [ ] Performance optimization
- [ ] Add user onboarding/help

## API Endpoints Used

The extension uses the following Obsidian Local REST API endpoints:

- `GET /` - Test connection and authentication
- `GET /search/simple/?query={query}` - Search vault
- `GET /vault/{path}` - Read file content
- `PUT /vault/{path}` - Update file content
- `DELETE /vault/{path}` - Delete file
- `GET /active/` - Get recently opened files

All requests include `Authorization: Bearer {apiKey}` header.

## Features

### Current (Phase 5)
- ✅ Real-time vault search with debouncing
- ✅ Advanced folder and file type filtering
- ✅ Note preview with enhanced markdown rendering
- ✅ Syntax highlighting for code blocks (40+ languages)
- ✅ **In-browser editing with CodeMirror 6**
- ✅ **Auto-save with 2-second debounce**
- ✅ **Conflict detection for concurrent edits**
- ✅ **Dark/light mode toggle in main header**
- ✅ **Quick Access panel with folder/file selection**
- ✅ **Folder expansion in Quick Access**
- ✅ **Bulk file export with multiple formats**
- ✅ Multiple export formats:
  - Raw Markdown (single/multiple files)
  - Copy to Clipboard (combined with headers)
  - LLM Context (optimized for AI conversations)
- ✅ Search term highlighting in results
- ✅ File icons and relevance scores
- ✅ Edit/View mode toggle
- ✅ Real-time save status
- ✅ Obsidian API integration
- ✅ Settings UI with connection testing
- ✅ Secure API key storage
- ✅ Persistent preferences (filters, theme, selections)

### Coming Soon
- 🔜 Polish and testing (Phase 6)
- 🔜 Performance optimizations (Phase 6)
- 🔜 Mobile responsiveness (Phase 6)

## Tech Stack

- **Build System**: Vite with vite-plugin-web-extension
- **Extension**: Chrome Manifest V3
- **API**: Obsidian Local REST API
- **Markdown Parser**: Marked.js
- **Syntax Highlighting**: Highlight.js
- **Editor**: CodeMirror 6
  - @codemirror/state
  - @codemirror/view
  - @codemirror/commands
  - @codemirror/language
  - @codemirror/lang-markdown
  - @codemirror/theme-one-dark

## License

ISC