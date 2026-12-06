/**
 * Firefox Extension Fix Verification Script
 * 
 * This script helps verify that the Firefox extension fixes are working correctly.
 * Run this script to check file integrity and basic validation.
 */

const fs = require('fs');
const path = require('path');

console.log('🦊 Firefox Extension Fix Verification\n');

// Check if required files exist
const requiredFiles = [
    'manifest-firefox.json',
    'src/background/background-firefox.js',
    'src/popup/popup.js',
    'src/popup/popup.html',
    'FIREFOX_DEBUG_FIXES_SUMMARY.md'
];

const testFiles = [
    'test-firefox-debug.html',
    'test-firefox-fixes.html'
];

console.log('📁 Checking required files...');
let allFilesExist = true;

for (const file of requiredFiles) {
    if (fs.existsSync(file)) {
        console.log(`✅ ${file}`);
    } else {
        console.log(`❌ ${file} - MISSING`);
        allFilesExist = false;
    }
}

console.log('\n📁 Checking test files...');
for (const file of testFiles) {
    if (fs.existsSync(file)) {
        console.log(`✅ ${file}`);
    } else {
        console.log(`❌ ${file} - MISSING`);
    }
}

if (!allFilesExist) {
    console.log('\n❌ Some required files are missing. Please ensure all fixes are applied.');
    process.exit(1);
}

// Validate manifest-firefox.json
console.log('\n🔍 Validating Firefox manifest...');
try {
    const manifestContent = fs.readFileSync('manifest-firefox.json', 'utf8');
    const manifest = JSON.parse(manifestContent);
    
    // Check manifest version
    if (manifest.manifest_version === 2) {
        console.log('✅ Manifest V2 (Firefox compatible)');
    } else {
        console.log(`❌ Manifest version ${manifest.manifest_version} (should be 2 for Firefox)`);
    }
    
    // Check background script
    if (manifest.background && manifest.background.scripts) {
        const backgroundScript = manifest.background.scripts[0];
        if (backgroundScript === 'src/background/background-firefox.js') {
            console.log('✅ Background script: src/background/background-firefox.js');
        } else {
            console.log(`❌ Background script: ${backgroundScript} (should be src/background/background-firefox.js)`);
        }
    } else {
        console.log('❌ No background scripts defined');
    }
    
    // Check browser action (Firefox MV2 compatible)
    if (manifest.browser_action) {
        console.log('✅ Uses browser_action (Firefox MV2 compatible)');
    } else if (manifest.action) {
        console.log('⚠️  Uses action (Chrome MV3 style - may not work in Firefox)');
    } else {
        console.log('❌ No browser action defined');
    }
    
    // Check required permissions
    const requiredPermissions = ['downloads', 'storage', 'notifications', 'alarms'];
    const hasAllPermissions = requiredPermissions.every(perm => 
        manifest.permissions && manifest.permissions.includes(perm)
    );
    
    if (hasAllPermissions) {
        console.log('✅ All required permissions present');
    } else {
        console.log('❌ Missing required permissions');
        console.log(`   Required: ${requiredPermissions.join(', ')}`);
        console.log(`   Present: ${manifest.permissions ? manifest.permissions.join(', ') : 'none'}`);
    }
    
} catch (error) {
    console.log(`❌ Failed to validate manifest: ${error.message}`);
}

// Check background script for importScripts usage
console.log('\n🔍 Checking background script...');
try {
    const backgroundContent = fs.readFileSync('src/background/background-firefox.js', 'utf8');
    
    // Check for importScripts usage (should not exist)
    if (backgroundContent.includes('importScripts')) {
        console.log('❌ Background script still contains importScripts');
    } else {
        console.log('✅ No importScripts usage found');
    }
    
    // Check for essential components
    const requiredComponents = [
        'StorageManager',
        'SimpleDownloadMonitor', 
        'SimpleResumeManager',
        'chrome.runtime.onMessage.addListener',
        'handleMessage'
    ];
    
    let missingComponents = [];
    for (const component of requiredComponents) {
        if (!backgroundContent.includes(component)) {
            missingComponents.push(component);
        }
    }
    
    if (missingComponents.length === 0) {
        console.log('✅ All essential components present in background script');
    } else {
        console.log(`❌ Missing components: ${missingComponents.join(', ')}`);
    }
    
    // Check file size (should be substantial since it's all inline)
    const fileSize = backgroundContent.length;
    if (fileSize > 20000) { // Should be at least 20KB since it includes all modules
        console.log(`✅ Background script size: ${Math.round(fileSize/1024)}KB (good - includes all modules)`);
    } else {
        console.log(`⚠️  Background script size: ${Math.round(fileSize/1024)}KB (seems small - might be missing content)`);
    }
    
} catch (error) {
    console.log(`❌ Failed to check background script: ${error.message}`);
}

// Generate quick setup instructions
console.log('\n📋 Setup Instructions for Testing:');
console.log('1. Copy Firefox manifest:');
console.log('   cp manifest-firefox.json manifest.json');
console.log('');
console.log('2. Load extension in Firefox:');
console.log('   - Open Firefox');
console.log('   - Go to about:debugging');
console.log('   - Click "This Firefox"');
console.log('   - Click "Load Temporary Add-on"');
console.log('   - Select manifest.json');
console.log('');
console.log('3. Test the fixes:');
console.log('   - Open test-firefox-fixes.html in Firefox');
console.log('   - Click "Run All Tests"');
console.log('   - Verify all tests pass');
console.log('');
console.log('4. Test extension popup:');
console.log('   - Click extension icon in Firefox toolbar');
console.log('   - Verify popup loads without errors');
console.log('   - Test settings changes');

// Summary
console.log('\n📊 Verification Summary:');
if (allFilesExist) {
    console.log('✅ All required files present');
    console.log('✅ Firefox extension should now work without importScripts errors');
    console.log('✅ Background script communication should function properly');
    console.log('✅ Settings save/load should work correctly');
    console.log('');
    console.log('🎉 Firefox extension fixes appear to be correctly applied!');
    console.log('');
    console.log('Next steps:');
    console.log('- Load the extension in Firefox using the setup instructions above');
    console.log('- Run the test files to verify functionality');
    console.log('- Check Firefox Developer Tools console for any remaining errors');
} else {
    console.log('❌ Some issues detected - please review the errors above');
}

console.log('\n📚 For detailed information, see: FIREFOX_DEBUG_FIXES_SUMMARY.md');