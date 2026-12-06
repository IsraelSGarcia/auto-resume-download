# Auto-Resume Downloads Extension - Installation & Testing Guide

## Quick Start Installation

### Step 1: Download/Clone the Extension
1. Download or clone this repository to your local machine
2. Extract to a folder (e.g., `auto-resume-download/`)

### Step 2: Add Extension Icons
Before loading the extension, you need to add icon files to the `src/icons/` directory:

**Required Icons:**
- `icon16.png` (16x16 pixels)
- `icon48.png` (48x48 pixels) 
- `icon128.png` (128x128 pixels)

**Quick Icon Solution:**
Create simple blue squares with white download arrows, or use online icon generators with these specifications:
- Background color: #667eea (blue)
- White download arrow or "DL" text
- PNG format, square aspect ratio

### Step 3: Load Extension in Chrome
1. Open Chrome browser
2. Navigate to `chrome://extensions/`
3. Enable **"Developer mode"** (toggle switch in top-right corner)
4. Click **"Load unpacked"** button
5. Select the `auto-resume-download` folder
6. Extension should appear in your extensions list

### Step 4: Verify Installation
1. Extension icon should appear in Chrome toolbar
2. Click icon to open popup interface
3. Toggle "Enable Auto-Resume" to ON
4. Configure retry settings as desired

## Testing the Extension

### Test 1: Network Interruption
1. Start downloading a large file (100MB+)
2. Disconnect your internet connection
3. Wait a few seconds, then reconnect
4. Download should automatically resume within 200ms (aggressive mode)

### Test 2: Browser Restart
1. Start downloading a large file
2. Close Chrome browser completely
3. Reopen Chrome
4. Extension should detect and resume the interrupted download

### Test 3: Manual Pause/Resume
1. Start downloading a file
2. Pause it manually through Chrome's download bar
3. The extension should NOT auto-resume (respects user choice)
4. Click resume manually - extension will then monitor for future interruptions

### Test 4: Multiple Downloads
1. Start 3-5 downloads simultaneously
2. Interrupt them various ways (network, browser restart)
3. All should be resumed automatically
4. Check popup for status of each download

## Configuration Options

### Retry Strategies

#### Aggressive Mode (Recommended)
- **Interval**: 200ms between attempts
- **Best for**: Critical downloads, fast networks
- **Max attempts**: Up to 50
- **Smart backoff**: Increases delay if repeated failures occur

#### Progressive Mode
- **Intervals**: 1s → 5s → 15s
- **Best for**: Server-friendly retries, slower networks
- **Gradual backoff**: Reduces server load

#### Custom Mode
- **Interval**: 100ms to 10 seconds (user-defined)
- **Best for**: Specific network conditions or preferences

### Advanced Settings

**Max Retry Attempts**: 1-50 (default: 10)
- Higher values = more persistent
- Lower values = less resource usage

**Show Notifications**: Enable/disable browser notifications
- ON: Get notified when downloads resume successfully
- OFF: Silent operation

## Troubleshooting

### Extension Not Loading
```
Error: "Manifest file is missing or unreadable"
```
**Solution**: Ensure `manifest.json` is in the root directory

### Icons Missing Warning
```
Warning: "Could not load icon"
```
**Solution**: Add required PNG icon files to `src/icons/` directory

### Downloads Not Resuming
**Check:**
1. Extension is enabled (green status dot in popup)
2. Download is actually resumable (not corrupted/deleted)
3. Max retry limit not exceeded
4. Network connection is stable

### Performance Issues
**If experiencing slowdown:**
1. Reduce max retry count to 5-10
2. Switch from Aggressive to Progressive mode
3. Check how many downloads are being tracked
4. Clear extension data if needed

## Monitoring & Statistics

### Popup Interface
- **Status Indicator**: Shows if extension is active
- **Recent Downloads**: Last 5 downloads with status
- **Statistics**: Success rates, retry counts, active operations

### Badge Notifications
- **Green dot**: Extension active, all downloads successful
- **Yellow dot**: Retry attempts in progress
- **Red dot**: Failed downloads requiring attention
- **Gray dot**: Extension disabled

## Uninstalling
1. Go to `chrome://extensions/`
2. Find "Auto-Resume Downloads"
3. Click "Remove"
4. Confirm removal

All extension data will be automatically cleaned up.

## Development Mode Features

### Debug Access
Open Chrome DevTools console to access debug objects:
```javascript
// Access extension components (when debugging)
serviceWorker.getStatus()
storageManager.getStorageUsage()
downloadMonitor.getMonitoringStats()
resumeManager.getRetryStats()
```

### Console Logging
The extension logs detailed information to the console:
- Download state changes
- Retry attempts
- Configuration updates
- Error conditions

### Force Testing
You can force test scenarios:
1. **Force Retry**: Use "Retry" button in popup for specific downloads
2. **Clear Data**: Reset all extension data via popup settings
3. **Toggle Enable**: Test enable/disable functionality

## Security Notes

### Permissions Used
- **downloads**: Required to monitor and resume downloads
- **storage**: Saves your settings and download tracking
- **notifications**: Shows resume success/failure messages
- **alarms**: Schedules retry attempts

### Privacy
- **No external network requests** - everything runs locally
- **No tracking** - extension doesn't monitor your behavior
- **Auto-cleanup** - old data is automatically removed after 7 days
- **Local storage only** - settings stay on your device

## Support

### Getting Help
1. Check this installation guide
2. Review the main README.md
3. Check Chrome's extension console for errors
4. Try disabling/re-enabling the extension

### Reporting Issues
When reporting problems, include:
- Chrome version
- Extension version (shown in popup footer)
- Steps to reproduce the issue
- Console error messages (if any)

---

**Ready to test!** Start with a small download first to verify everything works, then try larger files and different interruption scenarios.