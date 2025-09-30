# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/claude-code) when working with code in this repository.

## Project Overview

ObsRAG is a Chrome extension that transforms Obsidian vaults into a RAG (Retrieval-Augmented Generation) tool for enhancing browser-based LLM conversations. The extension enables real-time vault search, note preview, and in-browser editing capabilities while using sites like Claude.ai or ChatGPT.

## Architecture

### Core Components

1. **Chrome Extension (Manifest V3)**
   - Background service worker handles Obsidian REST API calls
   - Content scripts inject sidebar UI into LLM websites
   - Chrome storage API for configuration and caching

2. **Obsidian Integration**
   - Connects to Obsidian Local REST API on localhost:27124
   - API key authentication required (configured in Obsidian plugin settings)
   - All file operations (search, read, write) go through this API
   - CORS and security policies must be handled in background worker

3. **Build System**
   - Vite with vite-plugin-chrome-extension
   - Allows hot reload during development
   - Bundles extension for Chrome Web Store distribution

4. **Editor Component**
   - CodeMirror for in-browser note editing
   - Auto-save with conflict detection
   - Markdown syntax highlighting

### Key Integration Points

- **PARA Vault Structure**: Extension respects existing PARA (Projects, Areas, Resources, Archives) organization
- **Search Filtering**: Must support folder/file exclusions to avoid cluttering results with templates or system files
- **Page Notes**: Detects if current webpage has associated Obsidian notes

## Development Commands

Once project is initialized with package.json:
- Build: `npm run build` or `vite build`
- Development: `npm run dev` (with hot reload)
- Load extension: Chrome → Extensions → Load unpacked → dist folder

## Critical Implementation Notes

- Obsidian REST API must be running and configured before extension can function
- Extension requires host permissions for target LLM sites (claude.ai, chat.openai.com, etc.)
- Background worker handles all API calls to avoid CORS issues in content scripts
- Message passing between content script and background worker is essential for clean architecture

## UI Architecture (Latest Implementation)

### Quick Access Panel
The Quick Access panel (`#selected-items`) provides fast access to user-selected folders and files:
- **Folder Expansion**: Folders display expand/collapse arrows (`▶`/`▼`) and can be clicked to show contents
- **File Selection**: Files have checkboxes for bulk export operations (folders do not)
- **Select All Toggle**: Checkbox UI element in header (not a button) that selects/deselects all files
- **Export Features**:
  - Button text dynamically updates: "Export ▾" / "Export (1 file) ▾" / "Export (N files) ▾"
  - Menu options change based on selection count
  - Multiple files download sequentially (100ms delay between each)

### Element ID Naming Convention
**IMPORTANT**: To avoid ID conflicts, Quick Access and Note View use distinct IDs:
- Quick Access exports: `export-selected-*` prefix
- Note View exports: `export-*` (no prefix)
- Never reuse IDs between different UI contexts

### State Management
```javascript
// Global state variables in sidebar.js
selectedItems          // Set - Folders/files in Quick Access
selectedFilesForExport // Set - Files checked for bulk export
expandedInQuickAccess  // Set - Expanded folder paths
isDarkMode            // Boolean - Theme state (localStorage synced)
```

### Theme Toggle
- Located in main header (visible on all views)
- Also available in settings page header
- Persists via `browser.storage.local` with key `darkMode`
- Updates button emoji: 🌙 (light mode) / ☀️ (dark mode)

## Marketing Asset Agent

When the user requests marketing asset planning or an "attack plan" for a project, reference the comprehensive agent guidelines in `/Users/nico/.claude/agents/marketing-asset-agent.md`. This document defines:
- Asset catalog (landing pages, social posts, case studies, demos, etc.)
- Prioritization frameworks (time-based, audience-based, complexity-based)
- Question flow for project assessment
- Attack plan output template
- Brand voice and positioning ("marketer who can code with AI")

**Trigger keywords**: "marketing plan", "attack plan", "asset strategy", "how should I promote"