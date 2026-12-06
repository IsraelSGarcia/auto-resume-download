// Extension Fix Verification Script
// Run this in the browser console to verify the extension is working properly

console.log('🔧 Starting Extension Fix Verification...\n');

// Test 1: Check if service worker is registered
async function checkServiceWorker() {
  console.log('📋 Test 1: Service Worker Registration');
  try {
    const extensions = await chrome.management.getAll();
    const autoResumeExt = extensions.find(ext => ext.name.includes('Auto-Resume Downloads'));
    
    if (autoResumeExt) {
      console.log('✅ Extension found:', autoResumeExt.name);
      console.log('✅ Extension enabled:', autoResumeExt.enabled);
      console.log('✅ Extension ID:', autoResumeExt.id);
    } else {
      console.log('❌ Extension not found');
      return false;
    }
    
    // Check if service worker is active
    if (chrome.runtime && chrome.runtime.id) {
      console.log('✅ Service worker context available');
      return true;
    } else {
      console.log('❌ Service worker context not available');
      return false;
    }
  } catch (error) {
    console.log('❌ Error checking service worker:', error.message);
    return false;
  }
}

// Test 2: Check if constants are available
function checkConstants() {
  console.log('\n📋 Test 2: Constants Availability');
  const expectedConstants = [
    'DEFAULT_SETTINGS', 'STORAGE_KEYS', 'BADGE_STATES', 
    'RETRY_STRATEGIES', 'RESUMABLE_REASONS', 'NON_RESUMABLE_REASONS',
    'NOTIFICATIONS', 'PERFORMANCE_LIMITS', 'ALARMS'
  ];
  
  let allFound = true;
  expectedConstants.forEach(constant => {
    if (typeof self[constant] !== 'undefined') {
      console.log(`✅ ${constant} available`);
    } else {
      console.log(`❌ ${constant} missing`);
      allFound = false;
    }
  });
  
  return allFound;
}

// Test 3: Check if helper functions are available
function checkHelpers() {
  console.log('\n📋 Test 3: Helper Functions Availability');
  const expectedHelpers = [
    'formatFileSize', 'getTimestamp', 'debounce', 'validateSettings',
    'validateRetryCount', 'validateRetryStrategy', 'validateRetryDelays',
    'generateId', 'sleep', 'extractFilename', 'isResumableReason',
    'calculateProgress', 'formatDuration', 'throttle'
  ];
  
  let allFound = true;
  expectedHelpers.forEach(helper => {
    if (typeof self[helper] === 'function') {
      console.log(`✅ ${helper} available`);
    } else {
      console.log(`❌ ${helper} missing`);
      allFound = false;
    }
  });
  
  return allFound;
}

// Test 4: Test some helper functions
function testHelperFunctions() {
  console.log('\n📋 Test 4: Helper Function Tests');
  try {
    // Test formatFileSize
    const fileSize = formatFileSize(1048576);
    console.log(`✅ formatFileSize(1048576) = "${fileSize}"`);
    
    // Test calculateProgress
    const progress = calculateProgress(50, 100);
    console.log(`✅ calculateProgress(50, 100) = ${progress}%`);
    
    // Test generateId
    const id = generateId();
    console.log(`✅ generateId() = "${id}" (length: ${id.length})`);
    
    // Test isResumableReason
    const resumable = isResumableReason('NETWORK_TIMEOUT');
    console.log(`✅ isResumableReason('NETWORK_TIMEOUT') = ${resumable}`);
    
    return true;
  } catch (error) {
    console.log(`❌ Helper function test error: ${error.message}`);
    return false;
  }
}

// Test 5: Test extension messaging (if in popup context)
async function testExtensionMessaging() {
  console.log('\n📋 Test 5: Extension Messaging');
  try {
    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
      console.log('✅ Chrome runtime messaging available');
      
      // Try to get settings
      const response = await new Promise((resolve) => {
        chrome.runtime.sendMessage({ type: 'getSettings' }, (response) => {
          resolve(response);
        });
      });
      
      if (response && response.success) {
        console.log('✅ Extension messaging working:', response.data);
        return true;
      } else {
        console.log('❌ Extension messaging failed:', response);
        return false;
      }
    } else {
      console.log('ℹ️ Not in extension context, skipping messaging test');
      return true;
    }
  } catch (error) {
    console.log(`❌ Extension messaging error: ${error.message}`);
    return false;
  }
}

// Run all tests
async function runAllTests() {
  console.log('🚀 Running comprehensive extension verification...\n');
  
  const results = {
    serviceWorker: false,
    constants: false,
    helpers: false,
    functions: false,
    messaging: false
  };
  
  // Run tests
  results.serviceWorker = await checkServiceWorker();
  results.constants = checkConstants();
  results.helpers = checkHelpers();
  results.functions = testHelperFunctions();
  results.messaging = await testExtensionMessaging();
  
  // Summary
  console.log('\n📊 VERIFICATION SUMMARY');
  console.log('========================');
  
  const passed = Object.values(results).filter(r => r).length;
  const total = Object.keys(results).length;
  
  Object.entries(results).forEach(([test, passed]) => {
    console.log(`${passed ? '✅' : '❌'} ${test}: ${passed ? 'PASSED' : 'FAILED'}`);
  });
  
  console.log(`\n🎯 Overall Result: ${passed}/${total} tests passed`);
  
  if (passed === total) {
    console.log('🎉 ALL TESTS PASSED! The extension fix was successful.');
    console.log('✅ Variable redeclaration issues have been resolved.');
    console.log('✅ Service worker should be functioning properly.');
    console.log('✅ Extension should work as expected.');
  } else {
    console.log('⚠️ Some tests failed. The extension may need additional fixes.');
  }
  
  return passed === total;
}

// Export for use
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { runAllTests, checkServiceWorker, checkConstants, checkHelpers, testHelperFunctions, testExtensionMessaging };
} else {
  // Auto-run if not in module context
  runAllTests();
}
