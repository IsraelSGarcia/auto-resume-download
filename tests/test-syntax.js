// Simple syntax test for the service worker files
console.log('Testing syntax of service worker files...');

// Test if the files can be loaded without syntax errors
try {
  // Simulate the service worker environment
  global.self = global;
  global.chrome = {
    runtime: { onMessage: { addListener: () => {} }},
    storage: { local: { set: () => {}, get: () => {} }},
    downloads: { onChanged: { addListener: () => {} }},
    alarms: { onAlarm: { addListener: () => {} }},
    action: { onClicked: { addListener: () => {} }}
  };
  
  // Load the files in order as the service worker would
  require('./src/utils/constants.js');
  console.log('✅ constants.js loaded successfully');
  
  require('./src/utils/helpers.js');
  console.log('✅ helpers.js loaded successfully');
  
  console.log('✅ All files loaded without syntax errors');
  
} catch (error) {
  console.error('❌ Syntax error found:', error.message);
  process.exit(1);
}
