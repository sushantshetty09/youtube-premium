/**
 * Always Watch - Background Service Worker
 * Handles extension installation, default settings, badge updates,
 * keyboard shortcut commands, and message routing.
 */

const DEFAULT_SETTINGS = {
  enabled: true,
  showFloatingButton: true,
  autoOpenOnPlay: false,
  keepAspectRatio: true,
  stretchToFill: false,
  rememberWindowSize: true,
  theme: 'dark', // 'dark' | 'light'
  defaultWidth: 640,
  defaultHeight: 360,
  lastWidth: 640,
  lastHeight: 360,
  lastLeft: null,
  lastTop: null,
  preferredMode: 'auto', // 'auto' | 'documentPip' | 'inPageOverlay' | 'nativePip'
  disabledSites: [] // Array of hostnames where extension is disabled
};

// Initialize settings on install or update
chrome.runtime.onInstalled.addListener(async (details) => {
  const current = await chrome.storage.sync.get(null);
  const updated = { ...DEFAULT_SETTINGS, ...current };
  await chrome.storage.sync.set(updated);
  console.log('[Always Watch] Extension installed/updated with settings:', updated);
});

// Update badge count or status for a tab
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'ALWAYS_WATCH_VIDEO_COUNT') {
    if (sender.tab && sender.tab.id) {
      const count = message.count || 0;
      if (count > 0) {
        chrome.action.setBadgeText({ tabId: sender.tab.id, text: String(count) });
        chrome.action.setBadgeBackgroundColor({ tabId: sender.tab.id, color: '#2563eb' });
      } else {
        chrome.action.setBadgeText({ tabId: sender.tab.id, text: '' });
      }
    }
    sendResponse({ received: true });
    return false;
  }

  if (message.type === 'GET_TAB_INFO') {
    if (sender.tab) {
      sendResponse({ tabId: sender.tab.id, url: sender.tab.url });
    } else {
      sendResponse({ tabId: null, url: '' });
    }
    return false;
  }
});

// Handle global command shortcut (e.g. Alt+P)
chrome.commands.onCommand.addListener(async (command) => {
  if (command === 'toggle-pip') {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab && tab.id) {
      chrome.tabs.sendMessage(tab.id, { action: 'TRIGGER_PIP_ACTIVE' }, (response) => {
        if (chrome.runtime.lastError) {
          console.warn('[Always Watch] Shortcut message error:', chrome.runtime.lastError.message);
        }
      });
    }
  }
});
