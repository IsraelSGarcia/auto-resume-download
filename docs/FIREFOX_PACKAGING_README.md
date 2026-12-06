# Firefox Extension Packaging

This directory contains scripts to package the Auto-Resume Downloads extension for Firefox installation.

## Available Scripts

### 1. Python Script (Recommended)
- **File**: `package-firefox.py`
- **Requirements**: Python 3.6+
- **Usage**: 
  ```bash
  python package-firefox.py
  ```
- **Options**:
  - `-v` or `--verbose`: Enable verbose output to see detailed file operations
  - `-o` or `--output`: Specify custom output filename (default: `auto-resume-download-firefox.zip`)

**Examples:**
```bash
# Basic packaging
python package-firefox.py

# Verbose packaging with custom output name
python package-firefox.py -v -o my-extension.zip
```

### 2. Windows Batch Script
- **File**: `package-firefox.bat`
- **Requirements**: Windows with PowerShell or tar utility
- **Usage**: Double-click the file or run from command prompt
  ```cmd
  package-firefox.bat
  ```

## What the Scripts Do

1. **Validate Required Files**: Check that all necessary Firefox extension files exist
2. **Create Clean Build**: Set up a temporary build directory with proper structure
3. **Copy Firefox Manifest**: Rename `manifest-firefox.json` to `manifest.json`
4. **Copy Firefox Background Scripts**: Include only the Firefox-compatible background scripts:
   - `service-worker-firefox.js`
   - `resume-manager-firefox.js`
   - `storage-manager.js`
   - `download-monitor.js`
5. **Copy Shared Components**: Include popup, options, icons, and utility files
6. **Create ZIP Package**: Generate `auto-resume-download-firefox.zip`
7. **Clean Up**: Remove temporary build files

## Package Contents

The generated zip file contains exactly these files:
```
manifest.json                          (renamed from manifest-firefox.json)
src/background/service-worker-firefox.js
src/background/resume-manager-firefox.js
src/background/storage-manager.js
src/background/download-monitor.js
src/popup/popup.html
src/popup/popup.js
src/popup/popup.css
src/options/options.html
src/icons/icon16.png
src/icons/icon48.png
src/icons/icon128.png
src/utils/constants.js
src/utils/helpers.js
```

## Excluded Files

The following files are intentionally excluded from the Firefox package:
- Chrome-specific files (`manifest.json`, `service-worker.js`, `resume-manager.js`)
- Development files (test files, documentation)
- Unused icons (`icon.svg`, `README.md` in icons folder)

## Installing the Package in Firefox

1. Open Firefox
2. Navigate to `about:debugging`
3. Click "This Firefox" in the sidebar
4. Click "Load Temporary Add-on..."
5. Navigate to and select the generated `auto-resume-download-firefox.zip` file
6. The extension will be loaded and active

## Troubleshooting

**Script fails with "Required file missing":**
- Ensure you're running the script from the project root directory
- Verify all Firefox-specific files exist (especially `manifest-firefox.json` and Firefox background scripts)

**ZIP file creation fails:**
- For Python script: Ensure you have write permissions in the directory
- For batch script: Ensure PowerShell with `Compress-Archive` cmdlet or `tar` utility is available

**Extension fails to load in Firefox:**
- Check Firefox console (F12) for error messages
- Verify the manifest.json in the package is valid JSON
- Ensure all referenced files in the manifest exist in the package

## Reference Files

- `package-files.txt`: Complete list of files included in the Firefox package
- `FIREFOX_COMPATIBILITY_SUMMARY.md`: Technical details about Firefox compatibility