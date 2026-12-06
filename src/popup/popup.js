/**
 * Popup UI Controller - Manages the extension popup interface
 */
class PopupController {
  constructor() {
    this.elements = {};
    this.currentSettings = null;
    this.refreshInterval = null;
    this.isSavingSettings = false;
    this.initializePopup();
  }

  /**
   * Initialize the popup interface
   */
  async initializePopup() {
    try {
      // Cache DOM elements
      this.cacheElements();
      
      // Set up event listeners
      this.setupEventListeners();
      
      // Load initial data
      await this.loadInitialData();
      
      // Set up auto-refresh for downloads list
      this.setupAutoRefresh();
      
      console.log('Popup initialized');
    } catch (error) {
      console.error('Failed to initialize popup:', error);
      this.showError('Failed to initialize popup');
    }
  }

  /**
   * Cache DOM elements for easy access
   */
  cacheElements() {
    this.elements = {
      // Status indicators
      statusDot: document.getElementById('statusDot'),
      statusText: document.getElementById('statusText'),
      
      // Main toggle
      enableToggle: document.getElementById('enableToggle'),
      retrySettings: document.getElementById('retrySettings'),
      
      // Retry settings
      retryCountSlider: document.getElementById('retryCountSlider'),
      retryCountDisplay: document.getElementById('retryCountDisplay'),
      retryStrategy: document.getElementById('retryStrategy'),
      customDelayGroup: document.getElementById('customDelayGroup'),
      customDelaySlider: document.getElementById('customDelaySlider'),
      customDelayDisplay: document.getElementById('customDelayDisplay'),
      infiniteRetriesToggle: document.getElementById('infiniteRetriesToggle'), // Added
      showNotifications: document.getElementById('showNotifications'),
      
      // Downloads list
      downloadsList: document.getElementById('downloadsList'),
      downloadsLoading: document.getElementById('downloadsLoading'),
      refreshButton: document.getElementById('refreshButton'),
      
      // Statistics
      statsToggle: document.getElementById('statsToggle'),
      statsContent: document.getElementById('statsContent'),
      totalResumes: document.getElementById('totalResumes'),
      successRate: document.getElementById('successRate'),
      avgRetries: document.getElementById('avgRetries'),
      activeRetries: document.getElementById('activeRetries'),
      
      // Footer
      helpButton: document.getElementById('helpButton'),
      settingsButton: document.getElementById('settingsButton'),
      versionNumber: document.getElementById('versionNumber'),
      
      // Overlay and notifications
      loadingOverlay: document.getElementById('loadingOverlay'),
      errorToast: document.getElementById('errorToast'),
      errorMessage: document.getElementById('errorMessage'),
      errorClose: document.getElementById('errorClose')
    };
  }

  /**
   * Set up event listeners
   */
  setupEventListeners() {
    // Main toggle
    this.elements.enableToggle.addEventListener('change', () => {
      this.handleToggleChange();
    });

    // Retry count slider
    this.elements.retryCountSlider.addEventListener('input', (e) => {
      this.elements.retryCountDisplay.textContent = e.target.value;
      this.updateSliderProgress(e.target);
    });

    this.elements.retryCountSlider.addEventListener('change', () => {
      // Only save if infinite retries is not checked
      if (!this.elements.infiniteRetriesToggle.checked) {
        this.saveSettings();
      }
    });

    // Infinite Retries Toggle
    this.elements.infiniteRetriesToggle.addEventListener('change', () => {
      this.handleInfiniteRetriesChange();
      this.saveSettings();
    });

    // Retry strategy dropdown
    this.elements.retryStrategy.addEventListener('change', (e) => {
      this.handleStrategyChange(e.target.value);
      this.saveSettings();
    });

    // Custom delay slider
    this.elements.customDelaySlider.addEventListener('input', (e) => {
      this.elements.customDelayDisplay.textContent = e.target.value;
    });

    this.elements.customDelaySlider.addEventListener('change', () => {
      this.saveSettings();
    });

    // Notifications checkbox
    this.elements.showNotifications.addEventListener('change', () => {
      this.saveSettings();
    });

    // Downloads list refresh
    this.elements.refreshButton.addEventListener('click', () => {
      this.refreshDownloads();
    });

    // Statistics toggle
    this.elements.statsToggle.addEventListener('click', () => {
      this.toggleStats();
    });

    // Footer buttons
    this.elements.helpButton.addEventListener('click', () => {
      this.showHelp();
    });

    this.elements.settingsButton.addEventListener('click', () => {
      this.openAdvancedSettings();
    });

    // Error toast close
    this.elements.errorClose.addEventListener('click', () => {
      this.hideError();
    });

    // Auto-hide error toast
    setTimeout(() => {
      if (this.elements.errorToast.classList.contains('show')) {
        this.hideError();
      }
    }, 5000);
  }

  /**
   * Load initial data from background script
   */
  async loadInitialData() {
    try {
      this.showLoading(true);
      
      // Load settings
      const settingsResponse = await this.sendMessage({ type: 'getSettings' });
      if (settingsResponse.success) {
        console.log('DEBUG: Received settings from background:', settingsResponse.data);
        if (settingsResponse.data === null) {
          console.log('DEBUG: Settings from background are null, initializing with defaults.');
          this.currentSettings = { // Provide default settings
            enabled: true,
            maxRetries: 10,
            retryStrategy: 'aggressive',
            retryDelays: { aggressive: 200, progressive: [1000, 5000, 15000], custom: 1000 },
            showNotifications: true,
            // Add any other default settings your extension uses
          };
        } else {
          this.currentSettings = settingsResponse.data;
        }
        this.updateUIFromSettings();
      } else {
        console.error('DEBUG: Failed to get settings, initializing with defaults.');
        this.currentSettings = { // Provide default settings in case of failure too
            enabled: true,
            maxRetries: 10,
            retryStrategy: 'aggressive',
            retryDelays: { aggressive: 200, progressive: [1000, 5000, 15000], custom: 1000 },
            showNotifications: true,
        };
        this.updateUIFromSettings(); // Attempt to update UI even with defaults
      }
      
      // Load downloads
      await this.loadDownloads();
      
      // Load statistics
      await this.loadStatistics();
      
      // Set version number
      this.elements.versionNumber.textContent = chrome.runtime.getManifest().version;
      
    } catch (error) {
      console.error('Failed to load initial data:', error);
      this.showError('Failed to load extension data');
    } finally {
      this.showLoading(false);
    }
  }

  /**
   * Update UI elements based on current settings
   */
  updateUIFromSettings() {
    if (!this.currentSettings) return;

    // Update status indicator
    this.updateStatusIndicator();
    
    // Update main toggle
    this.elements.enableToggle.checked = this.currentSettings.enabled;
    this.elements.retrySettings.classList.toggle('disabled', !this.currentSettings.enabled);
    
    // Update retry count
    const isInfinite = this.currentSettings.maxRetries === -1;
    this.elements.infiniteRetriesToggle.checked = isInfinite;

    if (isInfinite) {
      this.elements.retryCountSlider.disabled = true;
      this.elements.retryCountDisplay.textContent = 'Infinite';
      // Optionally, visually indicate disabled state for the slider display
      this.elements.retryCountSlider.parentElement.classList.add('disabled-slider');
    } else {
      this.elements.retryCountSlider.disabled = false;
      this.elements.retryCountSlider.value = this.currentSettings.maxRetries;
      this.elements.retryCountDisplay.textContent = this.currentSettings.maxRetries;
      this.updateSliderProgress(this.elements.retryCountSlider);
      this.elements.retryCountSlider.parentElement.classList.remove('disabled-slider');
    }
    
    // Update retry strategy
    this.elements.retryStrategy.value = this.currentSettings.retryStrategy;
    this.handleStrategyChange(this.currentSettings.retryStrategy, false);
    
    // Update custom delay
    if (this.currentSettings.retryDelays && this.currentSettings.retryDelays.custom) {
      this.elements.customDelaySlider.value = this.currentSettings.retryDelays.custom;
      this.elements.customDelayDisplay.textContent = this.currentSettings.retryDelays.custom;
    }
    
    // Update notifications
    this.elements.showNotifications.checked = this.currentSettings.showNotifications;
  }

  /**
   * Update status indicator
   */
  updateStatusIndicator() {
    if (!this.currentSettings) return;

    if (this.currentSettings.enabled) {
      this.elements.statusDot.className = 'status-dot';
      this.elements.statusText.textContent = 'Active';
    } else {
      this.elements.statusDot.className = 'status-dot disabled';
      this.elements.statusText.textContent = 'Disabled';
    }
  }

  /**
   * Handle main toggle change
   */
  async handleToggleChange() {
    const enabled = this.elements.enableToggle.checked;
    
    this.currentSettings.enabled = enabled;
    this.elements.retrySettings.classList.toggle('disabled', !enabled);
    
    await this.saveSettings();
    this.updateStatusIndicator();
  }

  /**
   * Handle retry strategy change
   */
  handleStrategyChange(strategy, save = true) {
    // Show/hide custom delay group
    this.elements.customDelayGroup.style.display = 
      strategy === 'custom' ? 'block' : 'none';
    
    if (save) {
      this.currentSettings.retryStrategy = strategy;
    }
  }

  /**
   * Handle infinite retries toggle change
   */
  handleInfiniteRetriesChange() {
    const isInfinite = this.elements.infiniteRetriesToggle.checked;
    if (isInfinite) {
      this.elements.retryCountSlider.disabled = true;
      this.elements.retryCountDisplay.textContent = 'Infinite';
      this.elements.retryCountSlider.parentElement.classList.add('disabled-slider');
    } else {
      this.elements.retryCountSlider.disabled = false;
      // Restore to a default or previous non-infinite value. For now, 5.
      // The slider's 'change' event will handle saving this if not infinite.
      const defaultValue = this.currentSettings.maxRetries === -1 || !this.currentSettings.maxRetries ? 5 : this.currentSettings.maxRetries;
      this.elements.retryCountSlider.value = defaultValue > 0 ? defaultValue : 5;
      this.elements.retryCountDisplay.textContent = this.elements.retryCountSlider.value;
      this.updateSliderProgress(this.elements.retryCountSlider);
      this.elements.retryCountSlider.parentElement.classList.remove('disabled-slider');
    }
  }

  /**
   * Update slider progress indicator
   */
  updateSliderProgress(slider) {
    const progress = ((slider.value - slider.min) / (slider.max - slider.min)) * 100;
    slider.style.background = `linear-gradient(to right, #667eea 0%, #667eea ${progress}%, #e9ecef ${progress}%, #e9ecef 100%)`;
  }

  /**
   * Save current settings to background script
   */
  async saveSettings() {
    // Prevent multiple simultaneous saves
    if (this.isSavingSettings) {
      console.log('Settings save already in progress, skipping');
      return;
    }

    try {
      this.isSavingSettings = true;
      console.log('DEBUG: Starting settings save operation');
      
      if (!this.currentSettings) {
        console.error('DEBUG: No current settings to save');
        return;
      }

      // Show loading overlay
      this.showLoading(true);
      console.log('DEBUG: Loading overlay shown');

      // Update settings object
      if (this.elements.infiniteRetriesToggle.checked) {
        this.currentSettings.maxRetries = -1;
      } else {
        this.currentSettings.maxRetries = parseInt(this.elements.retryCountSlider.value);
      }
      this.currentSettings.retryStrategy = this.elements.retryStrategy.value;
      this.currentSettings.showNotifications = this.elements.showNotifications.checked;
      
      if (this.currentSettings.retryDelays) {
        this.currentSettings.retryDelays.custom = parseInt(this.elements.customDelaySlider.value);
      }

      console.log('DEBUG: Settings object updated:', this.currentSettings);

      // Save to background with proper timeout handling
      let saveResponse;
      try {
        saveResponse = await this.sendMessage({
          type: 'saveSettings',
          settings: this.currentSettings
        });
      } catch (error) {
        throw new Error(`Message sending failed: ${error.message}`);
      }

      console.log('DEBUG: Save response received:', saveResponse);

      if (!saveResponse || !saveResponse.success) {
        throw new Error(saveResponse?.error || 'Failed to save settings');
      }

      console.log('DEBUG: Settings saved successfully');

    } catch (error) {
      console.error('DEBUG: Failed to save settings:', error);
      this.showError(`Failed to save settings: ${error.message}`);
      
      // Ensure UI is restored to proper state on error
      this.updateStatusIndicator();
    } finally {
      // Always hide loading overlay and reset save flag
      this.showLoading(false);
      this.isSavingSettings = false;
      console.log('DEBUG: Settings save operation completed at', new Date().toISOString());
      
      // Double-check that loading overlay is really hidden
      setTimeout(() => {
        if (this.elements.loadingOverlay.classList.contains('show')) {
          console.warn('DEBUG: Loading overlay still showing, force hiding...');
          this.showLoading(false);
        }
      }, 100);
    }
  }

  /**
   * Load and display recent downloads
   */
  async loadDownloads() {
    try {
      const response = await this.sendMessage({ 
        type: 'getRecentDownloads',
        limit: 5
      });

      if (response.success) {
        this.displayDownloads(response.data);
      } else {
        throw new Error('Failed to load downloads');
      }
    } catch (error) {
      console.error('Failed to load downloads:', error);
      this.elements.downloadsList.innerHTML = `
        <div class="loading-message">Failed to load downloads</div>
      `;
    }
  }

  /**
   * Display downloads in the UI
   */
  displayDownloads(downloads) {
    if (!downloads || downloads.length === 0) {
      this.elements.downloadsList.innerHTML = `
        <div class="loading-message">No recent downloads</div>
      `;
      return;
    }

    const downloadsHTML = downloads.map(download => {
      const status = this.getDownloadStatusInfo(download);
      const progress = typeof calculateProgress !== 'undefined' ? calculateProgress(download.receivedBytes, download.totalBytes) : 0;
      const formattedReceivedBytes = typeof formatFileSize !== 'undefined' ? formatFileSize(download.receivedBytes) : download.receivedBytes;
      const formattedTotalBytes = typeof formatFileSize !== 'undefined' ? formatFileSize(download.totalBytes) : download.totalBytes;
      
      return `
        <div class="download-item">
          <div class="download-info">
            <div class="download-name" title="${download.filename}">
              ${download.filename}
            </div>
            <div class="download-status">
              <span class="status-badge ${status.class}">${status.text}</span>
              ${download.totalBytes ? `${formattedReceivedBytes} / ${formattedTotalBytes} (${progress}%)` : ''}
              ${download.resumeAttempts > 0 ? `- ${download.resumeAttempts} retries` : ''}
            </div>
          </div>
          <div class="download-actions">
            ${download.state === 'interrupted' ? `
              <button class="download-button retry" data-id="${download.downloadId}">
                Retry
              </button>
            ` : ''}
          </div>
        </div>
      `;
    }).join('');

    this.elements.downloadsList.innerHTML = downloadsHTML;

    // Add event listeners for retry buttons
    this.elements.downloadsList.querySelectorAll('.download-button.retry').forEach(button => {
      button.addEventListener('click', (e) => {
        const downloadId = parseInt(e.target.dataset.id);
        this.retryDownload(downloadId);
      });
    });
  }

  /**
   * Get download status information for display
   */
  getDownloadStatusInfo(download) {
    switch (download.state) {
      case 'complete':
        return { class: 'complete', text: 'Complete' };
      case 'interrupted':
        return { class: 'failed', text: 'Interrupted' };
      case 'in_progress':
        return { class: 'success', text: 'In Progress' };
      default:
        return { class: '', text: download.state };
    }
  }

  /**
   * Force retry a specific download
   */
  async retryDownload(downloadId) {
    try {
      const response = await this.sendMessage({
        type: 'forceRetry',
        downloadId: downloadId
      });

      if (response.success) {
        // Refresh downloads list
        await this.loadDownloads();
      } else {
        this.showError('Failed to retry download');
      }
    } catch (error) {
      console.error('Failed to retry download:', error);
      this.showError('Failed to retry download');
    }
  }

  /**
   * Load and display statistics
   */
  async loadStatistics() {
    try {
      const response = await this.sendMessage({ type: 'getDownloadStats' });
      
      if (response.success) {
        const { downloadStats, retryStats, storageStats } = response.data;
        
        this.elements.totalResumes.textContent = storageStats.totalResumes || 0;
        this.elements.activeRetries.textContent = retryStats.activeRetries || 0;
        this.elements.avgRetries.textContent = (storageStats.averageRetryCount || 0).toFixed(1);
        
        // Calculate success rate
        const total = storageStats.totalResumes || 0;
        const successful = storageStats.successfulResumes || 0;
        const successRate = total > 0 ? ((successful / total) * 100).toFixed(1) : 0;
        this.elements.successRate.textContent = `${successRate}%`;
      }
    } catch (error) {
      console.error('Failed to load statistics:', error);
    }
  }

  /**
   * Refresh downloads list
   */
  async refreshDownloads() {
    this.elements.refreshButton.classList.add('spinning');
    try {
      await this.loadDownloads();
      await this.loadStatistics();
    } finally {
      setTimeout(() => {
        this.elements.refreshButton.classList.remove('spinning');
      }, 500);
    }
  }

  /**
   * Toggle statistics section
   */
  toggleStats() {
    const isVisible = this.elements.statsContent.style.display !== 'none';
    this.elements.statsContent.style.display = isVisible ? 'none' : 'block';
    this.elements.statsToggle.setAttribute('data-expanded', !isVisible);
  }

  /**
   * Set up auto-refresh for downloads
   */
  setupAutoRefresh() {
    // Refresh every 10 seconds
    this.refreshInterval = setInterval(() => {
      this.loadDownloads();
      this.loadStatistics();
    }, 10000);
  }

  /**
   * Show loading overlay
   */
  showLoading(show) {
    this.elements.loadingOverlay.classList.toggle('show', show);
  }

  /**
   * Show error message
   */
  showError(message) {
    this.elements.errorMessage.textContent = message;
    this.elements.errorToast.classList.add('show');
    
    // Auto-hide after 5 seconds
    setTimeout(() => {
      this.hideError();
    }, 5000);
  }

  /**
   * Hide error message
   */
  hideError() {
    this.elements.errorToast.classList.remove('show');
  }

  /**
   * Show help information
   */
  showHelp() {
    const helpURL = chrome.runtime.getURL('help.html');
    chrome.tabs.create({ url: helpURL });
  }

  /**
   * Open advanced settings
   */
  openAdvancedSettings() {
    chrome.runtime.openOptionsPage();
  }

  /**
   * Send message to background script
   */
  async sendMessage(message) {
    return new Promise((resolve, reject) => {
      console.log('DEBUG: Sending message to background:', message.type, 'at', new Date().toISOString());
      
      let messageHandled = false;
      
      // Set up a timeout to ensure we always resolve
      const timeout = setTimeout(() => {
        if (!messageHandled) {
          messageHandled = true;
          console.error('DEBUG: Message timeout after 8 seconds for:', message.type);
          resolve({ success: false, error: 'Message timeout after 8 seconds' });
        }
      }, 8000);
      
      try {
        chrome.runtime.sendMessage(message, (response) => {
          clearTimeout(timeout);
          
          if (messageHandled) {
            console.warn('DEBUG: Response received after timeout for:', message.type);
            return;
          }
          messageHandled = true;
          
          if (chrome.runtime.lastError) {
            console.error('DEBUG: Chrome runtime error:', chrome.runtime.lastError, 'for message:', message.type);
            resolve({ success: false, error: chrome.runtime.lastError.message });
          } else if (!response) {
            console.error('DEBUG: No response received from background script for:', message.type);
            resolve({ success: false, error: 'No response from background script' });
          } else {
            console.log('DEBUG: Response received for:', message.type, 'at', new Date().toISOString(), 'response:', response);
            resolve(response);
          }
        });
      } catch (error) {
        clearTimeout(timeout);
        if (!messageHandled) {
          messageHandled = true;
          console.error('DEBUG: Error sending message:', error, 'for message:', message.type);
          resolve({ success: false, error: error.message });
        }
      }
    });
  }

  /**
   * Cleanup when popup is closed
   */
  cleanup() {
    if (this.refreshInterval) {
      clearInterval(this.refreshInterval);
    }
  }
}

// Placeholder utility functions (ideally, these would be in a separate, loaded file)
function calculateProgress(received, total) {
  if (!total || total === 0) return 0;
  return Math.round((received / total) * 100);
}

function formatFileSize(bytes) {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

// Initialize popup when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  const popup = new PopupController();
  
  // Cleanup on window unload
  window.addEventListener('beforeunload', () => {
    popup.cleanup();
  });
});