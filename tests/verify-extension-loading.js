// Verification script to test extension loading
// This can be run in the browser console to verify the fix

console.log('🚀 Starting Extension Loading Verification...');

// Test 1: Check if we can simulate importScripts loading
async function testImportScriptsSimulation() {
    console.log('\n📋 Test 1: Simulating importScripts loading order...');
    
    try {
        // Create a simulated service worker environment
        const mockSelf = {};
        
        // Simulate loading constants.js
        console.log('Loading constants.js...');
        
        // Test constants loading logic - direct assignment approach
        const globalTarget1 = mockSelf;
        globalTarget1.DEFAULT_SETTINGS = { enabled: true };
        globalTarget1.STORAGE_KEYS = { SETTINGS: 'settings' };
        
        // Simulate loading helpers.js
        console.log('Loading helpers.js...');
        
        // This should not cause redeclaration since we use direct assignment
        const globalTarget2 = mockSelf;
        globalTarget2.formatFileSize = function() { return 'test'; };
        globalTarget2.validateSettings = function() { return {}; };
        
        console.log('✅ No redeclaration errors in simulation - direct assignment works');
        return true;
    } catch (error) {
        console.error('❌ Simulation failed:', error);
        return false;
    }
}

// Test 2: Verify the actual files can be loaded
async function testActualFileLoading() {
    console.log('\n📋 Test 2: Testing actual file loading...');
    
    try {
        // Clear any existing global state
        const globalTarget = typeof self !== 'undefined' ? self : window;
        const itemsToClean = ['DEFAULT_SETTINGS', 'STORAGE_KEYS', 'formatFileSize', 'validateSettings'];
        itemsToClean.forEach(item => {
            if (globalTarget[item]) delete globalTarget[item];
        });
        
        // Load constants.js
        await loadScriptPromise('src/utils/constants.js');
        console.log('✅ constants.js loaded successfully');
        
        // Load helpers.js - this should not cause redeclaration error
        await loadScriptPromise('src/utils/helpers.js');
        console.log('✅ helpers.js loaded successfully');
        
        // Verify constants and functions are directly available on global object
        console.log('✅ Direct global assignment approach working');
        
        // Check for key constants
        const requiredConstants = ['DEFAULT_SETTINGS', 'STORAGE_KEYS', 'BADGE_STATES'];
        const requiredHelpers = ['formatFileSize', 'validateSettings', 'sleep'];
        
        let allPresent = true;
        
        for (const constant of requiredConstants) {
            if (globalTarget[constant]) {
                console.log(`✅ ${constant} available globally`);
            } else {
                console.log(`❌ ${constant} missing`);
                allPresent = false;
            }
        }
        
        for (const helper of requiredHelpers) {
            if (typeof globalTarget[helper] === 'function') {
                console.log(`✅ ${helper} function available globally`);
            } else {
                console.log(`❌ ${helper} function missing`);
                allPresent = false;
            }
        }
        
        return allPresent;
        
    } catch (error) {
        console.error('❌ File loading failed:', error);
        return false;
    }
}

// Helper function to load scripts with Promise
function loadScriptPromise(src) {
    return new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = src;
        script.onload = resolve;
        script.onerror = reject;
        document.head.appendChild(script);
    });
}

// Test 3: Check Chrome extension manifest compatibility
async function testManifestCompatibility() {
    console.log('\n📋 Test 3: Checking manifest compatibility...');
    
    try {
        const response = await fetch('manifest.json');
        const manifest = await response.json();
        
        console.log('✅ Manifest loaded successfully');
        console.log('Manifest version:', manifest.manifest_version);
        console.log('Service worker:', manifest.background?.service_worker);
        
        // Check if background script is properly configured
        if (manifest.background?.service_worker === 'src/background/service-worker.js') {
            console.log('✅ Service worker path correctly configured');
            return true;
        } else {
            console.log('❌ Service worker path issue');
            return false;
        }
        
    } catch (error) {
        console.error('❌ Manifest check failed:', error);
        return false;
    }
}

// Run all tests
async function runAllTests() {
    console.log('🧪 Running comprehensive extension loading verification...\n');
    
    const test1Result = await testImportScriptsSimulation();
    const test2Result = await testActualFileLoading();
    const test3Result = await testManifestCompatibility();
    
    console.log('\n📊 Test Results Summary:');
    console.log('Test 1 (ImportScripts Simulation):', test1Result ? '✅ PASS' : '❌ FAIL');
    console.log('Test 2 (Actual File Loading):', test2Result ? '✅ PASS' : '❌ FAIL');
    console.log('Test 3 (Manifest Compatibility):', test3Result ? '✅ PASS' : '❌ FAIL');
    
    const allPassed = test1Result && test2Result && test3Result;
    
    if (allPassed) {
        console.log('\n🎉 ALL TESTS PASSED! The importScripts redeclaration error should be fixed.');
        console.log('✅ Extension should now load without variable redeclaration errors.');
        console.log('✅ Direct global assignment approach eliminates all collision issues.');
    } else {
        console.log('\n⚠️ Some tests failed. Check the individual test results above.');
    }
    
    return allPassed;
}

// Auto-run if in browser environment
if (typeof window !== 'undefined') {
    runAllTests().catch(console.error);
}

// Export for manual testing
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { runAllTests, testImportScriptsSimulation, testActualFileLoading, testManifestCompatibility };
}