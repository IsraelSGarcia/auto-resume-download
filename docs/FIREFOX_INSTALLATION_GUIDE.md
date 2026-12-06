# Firefox Installation Guide - Auto-Resume Downloads Extension

This guide will help you install the Firefox-compatible version of the Auto-Resume Downloads extension.

## Prerequisites

- Firefox 109.0 or later
- Developer mode enabled for loading unpacked extensions

## Installation Steps

### 1. Enable Developer Mode

1. Open Firefox
2. Go to `about:debugging` in the address bar
3. Click "This Firefox" in the left sidebar
4. Click "Load Temporary Add-on..."

### 2. Load the Firefox Extension

1. Navigate to the extension folder
2. **Important**: Select the `manifest-firefox.json` file (NOT the regular `manifest.json`)
3. Click "Open"

### 3. Verify Installation

The extension should now appear in your Firefox extensions list with:
- Name: "Auto-Resume Downloads"
- ID: "auto-resume-downloads@extension.local"
- Version: "1.0.0"

## Key Differences from Chrome Version

The Firefox version includes these adaptations for Manifest V2 compatibility:

### 1. Manifest Changes
- Uses `manifest_version: 2` instead of 3
- Uses `browser_action` instead of `action`
- Uses background scripts array instead of service worker
- Includes Firefox-specific `browser_specific_settings`

### 2. API Compatibility
- Uses `chrome.browserAction` instead of `chrome.action` for badge updates
- Maintains compatibility with all download management features
- Background script runs as event page with `persistent: false`

### 3. File Structure
```
Firefox-specific files:
- manifest-firefox.json (Firefox manifest)
- src/background/service-worker-firefox.js (Firefox background script)
- src/background/resume-manager-firefox.js (Firefox resume manager)

Shared files:
- src/background/storage-manager.js
- src/background/download-monitor.js
- src/utils/constants.js
- src/utils/helpers.js
- src/popup/ (all popup files)
- src/options/ (all options files)
- src/icons/ (all icon files)
```

## Features

All features from the Chrome version are available:

- ✅ Automatic download resuming
- ✅ Configurable retry strategies (Aggressive, Progressive, Custom)
- ✅ Smart backoff for failed attempts
- ✅ Download statistics and monitoring
- ✅ Notifications for resume events
- ✅ Extension badge status indicators
- ✅ Settings management
- ✅ Recent downloads tracking

## Troubleshooting

### Extension Not Loading
- Make sure you selected `manifest-firefox.json` and not `manifest.json`
- Check Firefox version (minimum 109.0 required)
- Check browser console for errors

### Badge Not Updating
- This is normal - Firefox MV2 uses `browserAction` API
- Extension functionality is not affected

### Downloads Not Resuming
- Check extension is enabled in settings
- Verify permissions are granted
- Check browser console for errors

## Development Notes

The Firefox version maintains full compatibility with the original codebase while adapting the following:

1. **Background Script**: Converted from MV3 service worker to MV2 background script
2. **Badge API**: Uses `browserAction` instead of `action`
3. **Event Handling**: Adapted for MV2 event page lifecycle

## Support

For issues specific to the Firefox version:
1. Check this installation guide
2. Verify you're using the correct manifest file
3. Check Firefox developer console for errors
4. Ensure Firefox version compatibility (109.0+)

## Building for Production

For permanent installation (not temporary):
1. Package the extension with `manifest-firefox.json` as the main manifest
2. Submit to Firefox Add-ons (AMO) if desired
3. Or create a local .xpi file for manual installation