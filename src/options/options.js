// Simple options page script
document.addEventListener('DOMContentLoaded', function() {
    // Load current settings
    loadSettings();
    
    // Save settings
    document.getElementById('saveSettings').addEventListener('click', saveSettings);
    
    // Cancel changes
    document.getElementById('cancelChanges').addEventListener('click', function() {
        window.close();
    });
    
    // Clear old data
    document.getElementById('clearOldData').addEventListener('click', clearOldData);
    
    // Reset to defaults
    document.getElementById('resetToDefaults').addEventListener('click', resetToDefaults);
    
    // Export/Import
    document.getElementById('exportSettings').addEventListener('click', exportSettings);
    document.getElementById('importSettings').addEventListener('click', function() {
        document.getElementById('importFile').click();
    });
    document.getElementById('importFile').addEventListener('change', importSettings);
});

function loadSettings() {
    chrome.runtime.sendMessage({type: 'getSettings'}, function(response) {
        if (response && response.success && response.data) {
            const settings = response.data;
            document.getElementById('maxConcurrentResumes').value = settings.maxConcurrentResumes || 3;
            document.getElementById('maxDownloadTracking').value = settings.maxDownloadTracking || 100;
            document.getElementById('dataRetentionDays').value = settings.dataRetentionDays || 7;
            document.getElementById('aggressiveDelay').value = settings.aggressiveDelay || 200;
            document.getElementById('progressiveDelays').value = settings.progressiveDelays || "1000,5000,15000";
            
            if (settings.maxRetries === -1) {
                document.getElementById('infiniteRetries').checked = true;
                document.getElementById('maxRetries').value = 5; // Default display value when infinite
                document.getElementById('maxRetries').disabled = true;
            } else {
                document.getElementById('infiniteRetries').checked = false;
                document.getElementById('maxRetries').value = settings.maxRetries || 5;
                document.getElementById('maxRetries').disabled = false;
            }
            
            document.getElementById('smartBackoffEnabled').checked = settings.smartBackoffEnabled !== undefined ? settings.smartBackoffEnabled : true;
            document.getElementById('notifyOnSuccess').checked = settings.notifyOnSuccess !== undefined ? settings.notifyOnSuccess : true;
            document.getElementById('notifyOnFailure').checked = settings.notifyOnFailure !== undefined ? settings.notifyOnFailure : true;
            document.getElementById('notifyOnMultiple').checked = settings.notifyOnMultiple !== undefined ? settings.notifyOnMultiple : false;
            
            showToast('Settings loaded successfully');
        } else {
            showToast('Failed to load settings or no settings found. Using defaults.', true);
            // Apply default values if loading fails or no settings exist
            document.getElementById('maxConcurrentResumes').value = 3;
            document.getElementById('maxDownloadTracking').value = 100;
            document.getElementById('dataRetentionDays').value = 7;
            document.getElementById('aggressiveDelay').value = 200;
            document.getElementById('progressiveDelays').value = "1000,5000,15000";
            document.getElementById('maxRetries').value = 5;
            document.getElementById('infiniteRetries').checked = false;
            document.getElementById('maxRetries').disabled = false;
            document.getElementById('smartBackoffEnabled').checked = true;
            document.getElementById('notifyOnSuccess').checked = true;
            document.getElementById('notifyOnFailure').checked = true;
            document.getElementById('notifyOnMultiple').checked = false;
        }
    });
    
    // Event listener for infiniteRetries checkbox
    document.getElementById('infiniteRetries').addEventListener('change', function(event) {
        document.getElementById('maxRetries').disabled = event.target.checked;
        if (event.target.checked) {
            document.getElementById('maxRetries').value = 5; // Reset to a default display value or keep last
        }
    });

    loadStatistics();
}

function saveSettings() {
    const infiniteRetriesChecked = document.getElementById('infiniteRetries').checked;
    const settings = {
        maxConcurrentResumes: parseInt(document.getElementById('maxConcurrentResumes').value, 10),
        maxDownloadTracking: parseInt(document.getElementById('maxDownloadTracking').value, 10),
        dataRetentionDays: parseInt(document.getElementById('dataRetentionDays').value, 10),
        aggressiveDelay: parseInt(document.getElementById('aggressiveDelay').value, 10),
        progressiveDelays: document.getElementById('progressiveDelays').value,
        maxRetries: infiniteRetriesChecked ? -1 : parseInt(document.getElementById('maxRetries').value, 10),
        smartBackoffEnabled: document.getElementById('smartBackoffEnabled').checked,
        notifyOnSuccess: document.getElementById('notifyOnSuccess').checked,
        notifyOnFailure: document.getElementById('notifyOnFailure').checked,
        notifyOnMultiple: document.getElementById('notifyOnMultiple').checked,
    };
    
    chrome.runtime.sendMessage({
        type: 'saveSettings',
        settings: settings
    }, function(response) {
        if (response && response.success) {
            showToast('Settings saved successfully');
        } else {
            showToast('Failed to save settings', true);
        }
    });
}

function loadStatistics() {
    chrome.runtime.sendMessage({type: 'getDownloadStats'}, function(response) {
        if (response && response.success) {
            displayStatistics(response.data);
        }
    });
}

function displayStatistics(data) {
    const tbody = document.getElementById('statsTableBody');
    tbody.innerHTML = `
        <tr><td>Total Resumes</td><td>${data.storageStats.totalResumes || 0}</td></tr>
        <tr><td>Successful Resumes</td><td>${data.storageStats.successfulResumes || 0}</td></tr>
        <tr><td>Failed Resumes</td><td>${data.storageStats.failedResumes || 0}</td></tr>
        <tr><td>Success Rate</td><td>${calculateSuccessRate(data.storageStats)}%</td></tr>
        <tr><td>Average Retries</td><td>${(data.storageStats.averageRetryCount || 0).toFixed(1)}</td></tr>
        <tr><td>Active Downloads</td><td>${data.downloadStats.activeDownloads || 0}</td></tr>
        <tr><td>Active Retries</td><td>${data.retryStats.activeRetries || 0}</td></tr>
    `;
}

function calculateSuccessRate(stats) {
    const total = stats.totalResumes || 0;
    const successful = stats.successfulResumes || 0;
    return total > 0 ? ((successful / total) * 100).toFixed(1) : 0;
}

function clearOldData() {
    if (confirm('This will clear old download history and statistics. Continue?')) {
        chrome.runtime.sendMessage({type: 'clearOldData'}, function(response) {
            if (response && response.success) {
                showToast('Old data cleared successfully');
                loadStatistics();
            } else {
                showToast('Failed to clear old data', true);
            }
        });
    }
}

function resetToDefaults() {
    if (confirm('This will reset all settings to defaults. Continue?')) {
        chrome.runtime.sendMessage({type: 'resetToDefaults'}, function(response) {
            if (response && response.success) {
                showToast('Settings reset to defaults');
                setTimeout(() => location.reload(), 1000);
            } else {
                showToast('Failed to reset settings', true);
            }
        });
    }
}

function exportSettings() {
    chrome.runtime.sendMessage({type: 'getSettings'}, function(response) {
        if (response && response.success) {
            const blob = new Blob([JSON.stringify(response.data, null, 2)], {
                type: 'application/json'
            });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'auto-resume-downloads-settings.json';
            a.click();
            URL.revokeObjectURL(url);
            showToast('Settings exported successfully');
        }
    });
}

function importSettings(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const settings = JSON.parse(e.target.result);
            chrome.runtime.sendMessage({
                type: 'saveSettings',
                settings: settings
            }, function(response) {
                if (response && response.success) {
                    showToast('Settings imported successfully');
                    setTimeout(() => location.reload(), 1000);
                } else {
                    showToast('Failed to import settings', true);
                }
            });
        } catch (error) {
            showToast('Invalid settings file', true);
        }
    };
    reader.readAsText(file);
}

function showToast(message, isError = false) {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.className = 'toast' + (isError ? ' error' : '');
    toast.style.display = 'block';
    
    setTimeout(() => {
        toast.style.display = 'none';
    }, 3000);
}