/**
 * Universal Background Script for Auto-Resume Downloads Extension
 * 
 * Works with both Chrome MV3 (service worker) and Firefox MV2 (background script)
 * All dependencies are inlined for maximum compatibility and minimal file count
 */

// =============================================================================
// BROWSER DETECTION AND COMPATIBILITY LAYER
// =============================================================================

const isFirefox = typeof browser !== 'undefined';
const isChrome = typeof chrome !== 'undefined' && !isFirefox;
const extensionAPI = isFirefox ? browser : chrome;

// Unified API layer for cross-browser compatibility
const BrowserAPI = {
  // Downloads API
  downloads: {
    search: (query) => extensionAPI.downloads.search(query),
    resume: (downloadId) => extensionAPI.downloads.resume(downloadId),
    onChanged: extensionAPI.downloads.onChanged,
    onCreated: extensionAPI.downloads.onCreated
  },
  
  // Storage API
  storage: {
    local: {
      get: (keys) => extensionAPI.storage.local.get(keys),
      set: (items) => extensionAPI.storage.local.set(items),
      remove: (keys) => extensionAPI.storage.local.remove(keys),
      clear: () => extensionAPI.storage.local.clear(),
      getBytesInUse: extensionAPI.storage.local.getBytesInUse ? 
        (keys) => extensionAPI.storage.local.getBytesInUse(keys) : 
        () => Promise.resolve(0)
    }
  },
  
  // Runtime API
  runtime: {
    onMessage: extensionAPI.runtime.onMessage,
    onStartup: extensionAPI.runtime.onStartup,
    onInstalled: extensionAPI.runtime.onInstalled,
    getManifest: () => extensionAPI.runtime.getManifest(),
    getURL: (path) => extensionAPI.runtime.getURL(path)
  },
  
  // Notifications API
  notifications: {
    create: (options) => extensionAPI.notifications.create(options)
  },
  
  // Badge API (unified between action and browserAction)
  badge: {
    setBadgeBackgroundColor: (details) => {
      if (isChrome && extensionAPI.action) {
        extensionAPI.action.setBadgeBackgroundColor(details);
      } else if (extensionAPI.browserAction) {
        extensionAPI.browserAction.setBadgeBackgroundColor(details);
      }
    },
    setBadgeText: (details) => {
      if (isChrome && extensionAPI.action) {
        extensionAPI.action.setBadgeText(details);
      } else if (extensionAPI.browserAction) {
        extensionAPI.browserAction.setBadgeText(details);
      }
    }
  },
  
  // Alarms API (optional for Chrome, may not exist in Firefox)
  alarms: extensionAPI.alarms ? {
    create: (name, alarmInfo) => extensionAPI.alarms.create(name, alarmInfo),
    getAll: () => extensionAPI.alarms.getAll(),
    onAlarm: extensionAPI.alarms.onAlarm
  } : null
};

// =============================================================================
// CONSTANTS
// =============================================================================

const DEFAULT_SETTINGS = {
  enabled: true,
  maxRetries: -1,
  retryStrategy: 'aggressive',
  showNotifications: true,
  retryDelays: {
    aggressive: 200,
    progressive: [1000, 5000, 15000],
    custom: 1000
  }
};

const STORAGE_KEYS = {
  SETTINGS: 'settings',
  DOWNLOADS: 'downloads',
  STATS: 'stats'
};

const BADGE_STATES = {
  ACTIVE: { color: '#4CAF50', text: '✓' },
  RETRYING: { color: '#FF9800', text: '↻' },
  FAILED: { color: '#F44336', text: '✗' },
  DISABLED: { color: '#9E9E9E', text: '' }
};

const RESUMABLE_REASONS = [
  "FILE_FAILED", "FILE_ACCESS_DENIED", "FILE_NO_SPACE", "FILE_NAME_TOO_LONG",
  "FILE_TOO_LARGE", "FILE_VIRUS_INFECTED", "FILE_TRANSIENT_ERROR", "FILE_BLOCKED",
  "FILE_SECURITY_CHECK_FAILED", "FILE_TOO_SHORT", "FILE_HASH_MISMATCH",
  "NETWORK_FAILED", "NETWORK_TIMEOUT", "NETWORK_DISCONNECTED", "NETWORK_SERVER_DOWN",
  "NETWORK_INVALID_REQUEST", "SERVER_FAILED", "SERVER_NO_RANGE", "SERVER_BAD_CONTENT",
  "SERVER_UNAUTHORIZED", "SERVER_CERT_PROBLEM", "SERVER_FORBIDDEN", "SERVER_UNREACHABLE",
  "SERVER_CONTENT_LENGTH_MISMATCH", "SERVER_CROSS_ORIGIN_REDIRECT", "CRASH"
];

const PERFORMANCE_LIMITS = {
  MAX_CONCURRENT_RESUMES: 3,
  MAX_DOWNLOAD_TRACKING: 100,
  CLEANUP_INTERVAL_HOURS: 24,
  DATA_RETENTION_DAYS: 7
};

// STUCK_DOWNLOAD_THRESHOLD is no longer used for notifications.
// const STUCK_DOWNLOAD_THRESHOLD = 5;

// =============================================================================
// UTILITY FUNCTIONS
// =============================================================================

function getTimestamp() {
  return Date.now();
}

function validateSettings(settings) {
  if (!settings || typeof settings !== 'object') {
    return DEFAULT_SETTINGS;
  }

  return {
    enabled: typeof settings.enabled === 'boolean' ? settings.enabled : DEFAULT_SETTINGS.enabled,
    maxRetries: (settings.maxRetries === -1 || (typeof settings.maxRetries === 'number' && settings.maxRetries >= 1 && settings.maxRetries <= 50))
      ? Math.floor(settings.maxRetries) : DEFAULT_SETTINGS.maxRetries,
    retryStrategy: ['aggressive', 'progressive', 'custom'].includes(settings.retryStrategy)
      ? settings.retryStrategy : DEFAULT_SETTINGS.retryStrategy,
    showNotifications: typeof settings.showNotifications === 'boolean'
      ? settings.showNotifications : DEFAULT_SETTINGS.showNotifications,
    retryDelays: validateRetryDelays(settings.retryDelays)
  };
}

function validateRetryDelays(delays) {
  const defaultDelays = DEFAULT_SETTINGS.retryDelays;
  if (!delays || typeof delays !== 'object') {
    return defaultDelays;
  }
  return {
    aggressive: typeof delays.aggressive === 'number' ? Math.max(100, delays.aggressive) : defaultDelays.aggressive,
    progressive: Array.isArray(delays.progressive) ? delays.progressive : defaultDelays.progressive,
    custom: typeof delays.custom === 'number' ? Math.max(100, Math.min(10000, delays.custom)) : defaultDelays.custom
  };
}

function extractFilename(downloadItem) {
  if (downloadItem.filename) {
    const parts = downloadItem.filename.split(/[/\\]/);
    return parts[parts.length - 1];
  }
  
  if (downloadItem.url) {
    try {
      const url = new URL(downloadItem.url);
      const filename = url.pathname.split('/').pop();
      return filename || 'download';
    } catch (e) {
      return 'download';
    }
  }
  
  return 'unknown_file';
}

function isResumableReason(reason) {
  return RESUMABLE_REASONS.includes(reason);
}

// =============================================================================
// STORAGE MANAGER
// =============================================================================

class StorageManager {
  async saveSettings(settings) {
    try {
      const validatedSettings = validateSettings(settings);
      await BrowserAPI.storage.local.set({
        [STORAGE_KEYS.SETTINGS]: validatedSettings
      });
      return true;
    } catch (error) {
      console.error('Failed to save settings:', error);
      return false;
    }
  }

  async loadSettings() {
    try {
      const result = await BrowserAPI.storage.local.get([STORAGE_KEYS.SETTINGS]);
      let loadedSettings = result[STORAGE_KEYS.SETTINGS];

      if (!loadedSettings) {
        // No settings found in storage, use default settings
        console.log("No settings found in storage, using default settings.");
        return DEFAULT_SETTINGS; // DEFAULT_SETTINGS is already validated in its structure
      }

      // Settings found, validate them
      let validatedSettings = validateSettings(loadedSettings);

      // If default is infinite retries, ensure any finite positive number from storage is overridden to infinite for the session.
      if (DEFAULT_SETTINGS.maxRetries === -1 && validatedSettings.maxRetries > 0) {
        console.warn(`Runtime override: maxRetries was ${validatedSettings.maxRetries}, changing to -1 (indefinite) as per current default intent.`);
        validatedSettings.maxRetries = -1;
        // This runtime change will be used by the application.
        // If settings are saved again, validateSettings will ensure -1 is preserved if it's the input.
      }
      return validatedSettings;

    } catch (error) {
      console.error('Failed to load settings, falling back to default settings:', error);
      return DEFAULT_SETTINGS; // Fallback to default on any error
    }
  }

  async saveDownloadState(downloadId, state) {
    try {
      const key = `${STORAGE_KEYS.DOWNLOADS}.${downloadId}`;
      const stateWithTimestamp = {
        ...state,
        lastUpdated: getTimestamp()
      };
      
      await BrowserAPI.storage.local.set({
        [key]: stateWithTimestamp
      });
      
      return true;
    } catch (error) {
      console.error('Failed to save download state:', error);
      return false;
    }
  }

  async loadDownloadState(downloadId) {
    try {
      const key = `${STORAGE_KEYS.DOWNLOADS}.${downloadId}`;
      const result = await BrowserAPI.storage.local.get([key]);
      return result[key] || null;
    } catch (error) {
      console.error('Failed to load download state:', error);
      return null;
    }
  }

  async getAllDownloadStates() {
    try {
      const result = await BrowserAPI.storage.local.get(null);
      const downloadStates = {};
      
      Object.keys(result).forEach(key => {
        if (key.startsWith(`${STORAGE_KEYS.DOWNLOADS}.`)) {
          const downloadId = key.substring(`${STORAGE_KEYS.DOWNLOADS}.`.length);
          downloadStates[downloadId] = result[key];
        }
      });
      
      return downloadStates;
    } catch (error) {
      console.error('Failed to load all download states:', error);
      return {};
    }
  }

  async getRecentDownloads(limit = 10) {
    try {
      const downloadStates = await this.getAllDownloadStates();
      const downloadEntries = Object.entries(downloadStates);
      
      downloadEntries.sort((a, b) => (b[1].lastUpdated || 0) - (a[1].lastUpdated || 0));
      
      return downloadEntries
        .slice(0, limit)
        .map(([downloadId, state]) => ({
          downloadId: parseInt(downloadId),
          ...state
        }));
    } catch (error) {
      console.error('Failed to get recent downloads:', error);
      return [];
    }
  }

  async loadStats() {
    try {
      const result = await BrowserAPI.storage.local.get([STORAGE_KEYS.STATS]);
      return result[STORAGE_KEYS.STATS] || {
        totalResumes: 0,
        successfulResumes: 0,
        failedResumes: 0,
        averageRetryCount: 0,
        lastUpdated: getTimestamp()
      };
    } catch (error) {
      console.error('Failed to load stats:', error);
      return {
        totalResumes: 0,
        successfulResumes: 0,
        failedResumes: 0,
        averageRetryCount: 0,
        lastUpdated: getTimestamp()
      };
    }
  }

  async updateStats(success, retryCount) {
    try {
      const stats = await this.loadStats();
      
      stats.totalResumes++;
      if (success) {
        stats.successfulResumes++;
      } else {
        stats.failedResumes++;
      }
      
      const totalAttempts = stats.successfulResumes + stats.failedResumes;
      if (totalAttempts > 0) {
        stats.averageRetryCount = (
          (stats.averageRetryCount * (totalAttempts - 1) + retryCount) / totalAttempts
        );
      }
      
      await BrowserAPI.storage.local.set({
        [STORAGE_KEYS.STATS]: {
          ...stats,
          lastUpdated: getTimestamp()
        }
      });
    } catch (error) {
      console.error('Failed to update stats:', error);
    }
  }

  async cleanupOldData() {
    try {
      const downloadStates = await this.getAllDownloadStates();
      const now = getTimestamp();
      const maxAge = PERFORMANCE_LIMITS.DATA_RETENTION_DAYS * 24 * 60 * 60 * 1000;
      const keysToRemove = [];
      
      Object.entries(downloadStates).forEach(([downloadId, state]) => {
        if (state.lastUpdated && (now - state.lastUpdated) > maxAge) {
          keysToRemove.push(`${STORAGE_KEYS.DOWNLOADS}.${downloadId}`);
        }
      });
      
      if (keysToRemove.length > 0) {
        await BrowserAPI.storage.local.remove(keysToRemove);
      }
      
      return keysToRemove.length;
    } catch (error) {
      console.error('Failed to cleanup old data:', error);
      return 0;
    }
  }

  async getStorageUsage() {
    try {
      const bytesInUse = await BrowserAPI.storage.local.getBytesInUse();
      const downloadStates = await this.getAllDownloadStates();
      
      return {
        bytesInUse,
        trackedDownloads: Object.keys(downloadStates).length,
        maxTrackedDownloads: PERFORMANCE_LIMITS.MAX_DOWNLOAD_TRACKING
      };
    } catch (error) {
      console.error('Failed to get storage usage:', error);
      return {
        bytesInUse: 0,
        trackedDownloads: 0,
        maxTrackedDownloads: PERFORMANCE_LIMITS.MAX_DOWNLOAD_TRACKING
      };
    }
  }

  async clearAllData() {
    try {
      await BrowserAPI.storage.local.clear();
      await this.saveSettings(DEFAULT_SETTINGS);
      return true;
    } catch (error) {
      console.error('Failed to clear all data:', error);
      return false;
    }
  }
}

// =============================================================================
// DOWNLOAD MONITOR
// =============================================================================

class DownloadMonitor {
  constructor() {
    this.activeDownloads = new Map();
    this.eventHandlers = new Map();
    this.interruptionStartTimes = new Map(); // Tracks when a downloadId started its current interruption
    this.notifiedForCurrentInterruption = new Set(); // Tracks downloadIds notified for the current interruption
    this.interruptionTimers = new Map(); // Stores setTimeout IDs for interruption checks
    this.setupEventListeners();
  }

  setupEventListeners() {
    BrowserAPI.downloads.onChanged.addListener((downloadDelta) => {
      this.handleDownloadChange(downloadDelta);
    });

    BrowserAPI.downloads.onCreated.addListener((downloadItem) => {
      this.handleDownloadCreated(downloadItem);
    });
  }

  async handleDownloadCreated(downloadItem) {
    try {
      const downloadState = {
        downloadId: downloadItem.id,
        url: downloadItem.url,
        filename: extractFilename(downloadItem),
        state: downloadItem.state,
        interruptReason: null,
        resumeAttempts: 0,
        totalBytes: downloadItem.totalBytes || 0,
        receivedBytes: downloadItem.bytesReceived || 0,
        createdTime: getTimestamp(),
        lastUpdated: getTimestamp()
      };

      this.activeDownloads.set(downloadItem.id, downloadState);
      await storageManager.saveDownloadState(downloadItem.id, downloadState);
      
      console.log(`New download tracked: ${downloadState.filename} (ID: ${downloadItem.id})`);
    } catch (error) {
      console.error('Failed to handle download creation:', error);
    }
  }

  async handleDownloadChange(downloadDelta) {
    try {
      const downloadId = downloadDelta.id;
      let downloadState = this.activeDownloads.get(downloadId);

      if (!downloadState) {
        const downloadItems = await BrowserAPI.downloads.search({ id: downloadId });
        if (downloadItems.length > 0) {
          await this.handleDownloadCreated(downloadItems[0]);
          downloadState = this.activeDownloads.get(downloadId);
        }
      }

      if (!downloadState) return;

      const previousState = downloadState.state; // Store previous state before updating

      if (downloadDelta.state) {
        downloadState.state = downloadDelta.state.current;
      }

      if (downloadDelta.bytesReceived) {
        downloadState.receivedBytes = downloadDelta.bytesReceived.current;
      }

      downloadState.lastUpdated = getTimestamp();

      const currentState = downloadState.state;

      // New time-based notification logic
      if (currentState === 'interrupted') {
        const downloadItems = await BrowserAPI.downloads.search({ id: downloadId });
        if (downloadItems.length > 0) {
          const downloadItem = downloadItems[0];
          downloadState.interruptReason = downloadItem.error || 'UNKNOWN';
          // Ensure filename is up-to-date in downloadState if it wasn't there or changed
          downloadState.filename = extractFilename(downloadItem);
        }

        if (previousState !== 'interrupted') {
          // Just became interrupted
          this.interruptionStartTimes.set(downloadId, Date.now());
          this.notifiedForCurrentInterruption.delete(downloadId); // Reset notification for new interruption period
          console.log(`[DEBUG] Download ${downloadId} (${downloadState.filename}) just became interrupted. Start time: ${this.interruptionStartTimes.get(downloadId)}`);

          // Clear any existing timer for this download
          if (this.interruptionTimers.has(downloadId)) {
            clearTimeout(this.interruptionTimers.get(downloadId));
            this.interruptionTimers.delete(downloadId);
          }

          // Set a new timer
          const timerId = setTimeout(async () => {
            try {
              const currentItems = await BrowserAPI.downloads.search({ id: downloadId });
              if (currentItems.length > 0 && currentItems[0].state === 'interrupted') {
                if (!this.notifiedForCurrentInterruption.has(downloadId)) {
                  const settings = await storageManager.loadSettings();
                  if (settings.showNotifications) {
                    console.log(`[DEBUG] Download ${downloadId} (${downloadState.filename}) still interrupted after 400ms. Notifying.`);
                    // Assuming resumeManager.notifyStuckDownload will be updated to take (downloadId, filename)
                    resumeManager.notifyStuckDownload(downloadId, downloadState.filename);
                    this.notifiedForCurrentInterruption.add(downloadId);
                  } else {
                    console.log(`[DEBUG] Download ${downloadId} (${downloadState.filename}) still interrupted after 400ms, but notifications are disabled.`);
                  }
                } else {
                  console.log(`[DEBUG] Download ${downloadId} (${downloadState.filename}) still interrupted after 400ms, but already notified for this interruption.`);
                }
              } else {
                 console.log(`[DEBUG] Download ${downloadId} (${downloadState.filename}) no longer interrupted or not found when 400ms timer fired.`);
              }
            } catch (e) {
              console.error(`[DEBUG] Error in interruption timer for ${downloadId}:`, e);
            } finally {
              this.interruptionTimers.delete(downloadId); // Clean up timer
            }
          }, 400);
          this.interruptionTimers.set(downloadId, timerId);
        }
        // Always emit downloadInterrupted if it's resumable, for ResumeManager to handle retries
        if (isResumableReason(downloadState.interruptReason)) {
            this.emitEvent('downloadInterrupted', downloadId, downloadState);
        }

      } else if (currentState !== 'interrupted' && previousState === 'interrupted') {
        // Transitioned out of interrupted state
        console.log(`[DEBUG] Download ${downloadId} (${downloadState.filename}) is no longer interrupted. Clearing timer and notification status.`);
        if (this.interruptionTimers.has(downloadId)) {
          clearTimeout(this.interruptionTimers.get(downloadId));
          this.interruptionTimers.delete(downloadId);
        }
        // Optional: this.notifiedForCurrentInterruption.delete(downloadId);
        // (already handled when a new interruption starts, but good for robustness if state flips quickly)
        this.interruptionStartTimes.delete(downloadId);
      }
      
      if (currentState === 'complete') {
        console.log(`[DEBUG] Download ${downloadId} (${downloadState.filename}) completed. Clearing any interruption state.`);
        if (this.interruptionTimers.has(downloadId)) {
          clearTimeout(this.interruptionTimers.get(downloadId));
          this.interruptionTimers.delete(downloadId);
        }
        this.notifiedForCurrentInterruption.delete(downloadId);
        this.interruptionStartTimes.delete(downloadId);
        // The old resumeManager.clearStuckNotification(downloadId) is no longer needed here.
      }

      this.activeDownloads.set(downloadId, downloadState);
      await storageManager.saveDownloadState(downloadId, downloadState);

    } catch (error) {
      console.error('Failed to handle download change:', error);
    }
  }

  getDownloadState(downloadId) {
    return this.activeDownloads.get(downloadId) || null;
  }

  async updateDownloadState(downloadId, updates) {
    try {
      const downloadState = this.activeDownloads.get(downloadId);
      if (!downloadState) return false;

      Object.assign(downloadState, updates, { lastUpdated: getTimestamp() });
      this.activeDownloads.set(downloadId, downloadState);
      
      await storageManager.saveDownloadState(downloadId, downloadState);
      return true;
    } catch (error) {
      console.error('Failed to update download state:', error);
      return false;
    }
  }

  on(event, handler) {
    if (!this.eventHandlers.has(event)) {
      this.eventHandlers.set(event, []);
    }
    this.eventHandlers.get(event).push(handler);
  }

  emitEvent(event, ...args) {
    const handlers = this.eventHandlers.get(event);
    if (handlers) {
      handlers.forEach(handler => {
        try {
          handler(...args);
        } catch (error) {
          console.error(`Error in event handler for ${event}:`, error);
        }
      });
    }
  }

  getMonitoringStats() {
    return {
      activeDownloads: this.activeDownloads.size,
      stateGroups: {}
    };
  }
}

// =============================================================================
// RESUME MANAGER
// =============================================================================

class ResumeManager {
  constructor() {
    this.activeRetries = new Map();
    this.isEnabled = true;
    // this.notifiedStuckDownloads is removed as DownloadMonitor handles this now.
    // this.maxRetries = Infinity; // Will be loaded from settings dynamically
    this.loadInitialSettings();
    this.setupEventListeners();
  }

  async notifyStuckDownload(downloadId, filename) { // Changed signature
    console.log(`[DEBUG] notifyStuckDownload called for ID: ${downloadId}, Filename: ${filename}`);
    try {
      // Settings check is now done in DownloadMonitor before calling this.
      // However, keeping it here for direct calls or future robustness is fine.
      const settings = await storageManager.loadSettings();
      if (!settings.showNotifications) {
        console.log(`[DEBUG] notifyStuckDownload - Notifications disabled globally, returning.`);
        return;
      }
      
      const displayFilename = filename || 'unknown_file';
 
      console.log(`[DEBUG] Notifying user: Download ${downloadId} (${displayFilename}) has been interrupted for over 400ms.`);

      BrowserAPI.notifications.create({
        type: 'basic',
        iconUrl: BrowserAPI.runtime.getURL('src/icons/icon48.png'),
        title: 'Download Interrupted', // Updated title
        message: `The download for "${displayFilename}" has been interrupted for an extended period. Please check your connection or the download.`, // Updated message
        priority: 1
      });
      console.log(`[DEBUG] notifyStuckDownload - Notification create call made for ID: ${downloadId}`);
    } catch (error) {
      console.error(`[DEBUG] Failed to send stuck download notification for ${downloadId}:`, error);
    }
  }

  // clearStuckNotification is removed as DownloadMonitor handles this directly with its notifiedForCurrentInterruption set.

  async loadInitialSettings() {
    const settings = await storageManager.loadSettings();
    this.isEnabled = settings.enabled;
    // this.maxRetries = settings.maxRetries; // Keep loading fresh in handlers
  }

  setupEventListeners() {
    downloadMonitor.on('downloadInterrupted', (downloadId, downloadState) => {
      this.handleDownloadInterruption(downloadId, downloadState);
    });

    // downloadMonitor.on('downloadStuckDetected', ...) listener is removed.
  }

  // handleStuckDownloadDetection method is removed.

  async handleDownloadInterruption(downloadId, downloadState) {
    try {
      if (!this.isEnabled) return;

      const settings = await storageManager.loadSettings();
      if (!settings || !settings.enabled) {
        this.isEnabled = false;
        return;
      }

      const shouldStopDueToMaxRetries = settings.maxRetries !== -1 && downloadState.resumeAttempts >= settings.maxRetries;

      if (shouldStopDueToMaxRetries) {
        console.log(`Max retries (${settings.maxRetries}) reached for download ${downloadId}. Attempts: ${downloadState.resumeAttempts}. Stopping further retries from here.`);
        return;
      }

      // Calculate delay based on strategy
      let delay = 1000; // Default 1 second
      if (settings.retryStrategy === 'aggressive') {
        delay = settings.retryDelays.aggressive;
      } else if (settings.retryStrategy === 'progressive') {
        const attempt = Math.min(downloadState.resumeAttempts, settings.retryDelays.progressive.length - 1);
        delay = settings.retryDelays.progressive[attempt];
      } else if (settings.retryStrategy === 'custom') {
        delay = settings.retryDelays.custom;
      }

      setTimeout(async () => {
        await this.attemptResume(downloadId, downloadState);
      }, delay);

    } catch (error) {
      console.error('Failed to handle download interruption:', error);
    }
  }

  async attemptResume(downloadId, downloadState) {
    // Increment resumeAttempts *before* this attempt.
    // downloadState.resumeAttempts now reflects the number of this *current* attempt.
    downloadState.resumeAttempts++;
    downloadState.lastAttemptTime = getTimestamp();

    // Update state in storage immediately before attempting.
    await downloadMonitor.updateDownloadState(downloadId, {
      resumeAttempts: downloadState.resumeAttempts,
      lastAttemptTime: downloadState.lastAttemptTime
    });

    console.log(`[DEBUG] Attempting to resume download ${downloadId} (Attempt #${downloadState.resumeAttempts}, URL: ${downloadState.url})`);

    try {
      console.log(`[DEBUG] Calling BrowserAPI.downloads.resume(${downloadId})`);
      await BrowserAPI.downloads.resume(downloadId);
      console.log(`[DEBUG] BrowserAPI.downloads.resume(${downloadId}) call completed WITHOUT throwing an error.`);

      BrowserAPI.badge.setBadgeBackgroundColor({ color: BADGE_STATES.RETRYING.color });
      BrowserAPI.badge.setBadgeText({ text: BADGE_STATES.RETRYING.text });

      // --- Old STUCK CHECK LOGIC based on attempts is REMOVED ---
      // Notification is now handled by DownloadMonitor based on time.

    } catch (error) {
      console.error(`[DEBUG] Resume attempt API call FAILED for download ${downloadId} (Attempt ${downloadState.resumeAttempts}):`, error);
      // downloadState.resumeAttempts is already incremented.
      
      // --- Old STUCK CHECK LOGIC in CATCH block is REMOVED ---
      // Notification is now handled by DownloadMonitor based on time.

      const settings = await storageManager.loadSettings(); // Load fresh settings
      const currentFailedAttemptNumber = downloadState.resumeAttempts;

      if (!settings || !settings.enabled) {
        console.log(`Retries disabled or settings not found during resume failure for ${downloadId}. Stopping retries.`);
        BrowserAPI.badge.setBadgeBackgroundColor({ color: BADGE_STATES.FAILED.color });
        BrowserAPI.badge.setBadgeText({ text: BADGE_STATES.FAILED.text });
        await storageManager.updateStats(false, currentFailedAttemptNumber);
      } else {
          const shouldStopRetries = settings.maxRetries !== -1 && currentFailedAttemptNumber >= settings.maxRetries;

          if (shouldStopRetries) {
            console.log(`Max retries (${settings.maxRetries}) reached for download ${downloadId} after resume API failure. Stopping retries.`);
            await storageManager.updateStats(false, currentFailedAttemptNumber);
            BrowserAPI.badge.setBadgeBackgroundColor({ color: BADGE_STATES.FAILED.color });
            BrowserAPI.badge.setBadgeText({ text: BADGE_STATES.FAILED.text });
          } else {
            let delay = 1000;
            if (settings.retryStrategy === 'aggressive') {
              delay = settings.retryDelays.aggressive;
            } else if (settings.retryStrategy === 'progressive') {
              const attemptIndex = Math.min(currentFailedAttemptNumber - 1, settings.retryDelays.progressive.length - 1);
              delay = settings.retryDelays.progressive[attemptIndex];
            } else if (settings.retryStrategy === 'custom') {
              delay = settings.retryDelays.custom;
            }
            console.log(`Resume API call failed for ${downloadId}. Scheduling next attempt (${currentFailedAttemptNumber + 1}) in ${delay}ms.`);
            setTimeout(async () => {
              await this.attemptResume(downloadId, downloadState);
            }, delay);
          }
      }
    }
    // Removed the old delayed stuck check logic block from here.
  }

  async setEnabled(enabled) {
    try {
      this.isEnabled = enabled;
      
      if (enabled) {
        BrowserAPI.badge.setBadgeBackgroundColor({ color: BADGE_STATES.ACTIVE.color });
        BrowserAPI.badge.setBadgeText({ text: BADGE_STATES.ACTIVE.text });
      } else {
        BrowserAPI.badge.setBadgeBackgroundColor({ color: BADGE_STATES.DISABLED.color });
        BrowserAPI.badge.setBadgeText({ text: BADGE_STATES.DISABLED.text });
      }
    } catch (error) {
      console.error('Error in ResumeManager.setEnabled:', error);
    }
  }

  getRetryStats() {
    return {
      activeRetries: this.activeRetries.size,
      concurrentOperations: 0,
      recentFailures: [],
      isEnabled: this.isEnabled
    };
  }

  async forceRetry(downloadId) {
    try {
      const downloadState = downloadMonitor.getDownloadState(downloadId);
      if (!downloadState) return false;

      await this.attemptResume(downloadId, downloadState);
      return true;
    } catch (error) {
      console.error('Failed to force retry:', error);
      return false;
    }
  }
}

// =============================================================================
// MAIN EXTENSION LOGIC
// =============================================================================

// Initialize global components
const storageManager = new StorageManager();
const downloadMonitor = new DownloadMonitor();
const resumeManager = new ResumeManager();

// Extension startup
BrowserAPI.runtime.onStartup.addListener(() => {
  console.log('Extension startup detected');
});

// Extension installed/updated
BrowserAPI.runtime.onInstalled.addListener(async (details) => {
  console.log('Extension installed/updated:', details.reason);
  
  if (details.reason === 'install') {
    await storageManager.saveSettings(DEFAULT_SETTINGS);
    
    BrowserAPI.notifications.create({
      type: 'basic',
      iconUrl: BrowserAPI.runtime.getURL('src/icons/icon48.png'),
      title: 'Auto-Resume Downloads',
      message: 'Extension installed! Downloads will now be automatically resumed if interrupted.'
    });
  }
});

// Messages from popup
BrowserAPI.runtime.onMessage.addListener((message, sender, sendResponse) => {
  handleMessage(message, sender, sendResponse);
  return true;
});

async function handleMessage(message, sender, sendResponse) {
  try {
    console.log('Received message:', message.type, message);
    
    let responseHandled = false;
    
    const responseTimeout = setTimeout(() => {
      if (!responseHandled) {
        responseHandled = true;
        console.error('Message handler timeout for:', message.type);
        sendResponse({ success: false, error: 'Message handler timeout after 8 seconds' });
      }
    }, 8000);

    const safeResponse = (response) => {
      clearTimeout(responseTimeout);
      if (!responseHandled) {
        responseHandled = true;
        console.log('Sending response for:', message.type, response);
        sendResponse(response);
      }
    };

    switch (message.type) {
      case 'getSettings':
        const settings = await storageManager.loadSettings();
        safeResponse({ success: true, data: settings });
        break;

      case 'saveSettings':
        const saved = await storageManager.saveSettings(message.settings);
        
        if (saved && message.settings.enabled !== undefined) {
          await resumeManager.setEnabled(message.settings.enabled);
        }
        
        safeResponse({ success: saved, error: saved ? null : 'Storage save failed' });
        break;

      case 'getDownloadStats':
        const downloadStats = downloadMonitor.getMonitoringStats();
        const retryStats = resumeManager.getRetryStats();
        const storageStats = await storageManager.loadStats();
        safeResponse({
          success: true,
          data: { downloadStats, retryStats, storageStats }
        });
        break;

      case 'getRecentDownloads':
        const recentDownloads = await storageManager.getRecentDownloads(message.limit || 10);
        safeResponse({ success: true, data: recentDownloads });
        break;

      case 'forceRetry':
        const retrySuccess = await resumeManager.forceRetry(message.downloadId);
        safeResponse({ success: retrySuccess });
        break;

      case 'clearAllData':
        const cleared = await storageManager.clearAllData();
        safeResponse({ success: cleared });
        break;

      case 'getStorageUsage':
        const usage = await storageManager.getStorageUsage();
        safeResponse({ success: true, data: usage });
        break;

      default:
        console.warn('Unknown message type:', message.type);
        safeResponse({ success: false, error: 'Unknown message type' });
    }
  } catch (error) {
    console.error('Failed to handle message:', error);
    sendResponse({ success: false, error: error.message });
  }
}

// Set initial badge state
BrowserAPI.badge.setBadgeBackgroundColor({ color: BADGE_STATES.ACTIVE.color });
BrowserAPI.badge.setBadgeText({ text: BADGE_STATES.ACTIVE.text });

console.log(`Universal background script initialized successfully (${isFirefox ? 'Firefox' : 'Chrome'})`);