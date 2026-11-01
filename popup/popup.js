/**
 * Always Watch - Popup Controller
 */

document.addEventListener('DOMContentLoaded', async () => {
  const statusDot = document.getElementById('status-dot');
  const statusText = document.getElementById('status-text');
  const launchBtn = document.getElementById('launch-btn');
  const restoreBtn = document.getElementById('restore-btn');
  const siteHostnameSpan = document.getElementById('site-hostname');
  const siteEnableToggle = document.getElementById('site-enable-toggle');
  const buttonToggle = document.getElementById('button-toggle');
  const autoOpenToggle = document.getElementById('auto-open-toggle');
  const aspectToggle = document.getElementById('aspect-toggle');
  const themeToggle = document.getElementById('theme-toggle');
  const themeIcon = document.getElementById('theme-icon');
  const openOptionsLink = document.getElementById('open-options');

  let currentTab = null;
  let currentHost = '';
  let settings = {};

  // Load active tab
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  currentTab = tab;

  if (tab && tab.url) {
    try {
      const url = new URL(tab.url);
      currentHost = url.hostname;
      siteHostnameSpan.textContent = currentHost || 'Current Site';
    } catch (e) {
      siteHostnameSpan.textContent = 'Special Page';
    }
  }

  // Load settings
  settings = await chrome.storage.sync.get(null);
  applyTheme(settings.theme || 'dark');

  // Set toggle values
  const isSiteDisabled = settings.disabledSites && settings.disabledSites.includes(currentHost);
  siteEnableToggle.checked = !isSiteDisabled && (settings.enabled !== false);
  buttonToggle.checked = settings.showFloatingButton !== false;
  autoOpenToggle.checked = Boolean(settings.autoOpenOnPlay);
  aspectToggle.checked = settings.keepAspectRatio !== false;

  // Query tab for video detection status
  if (currentTab && currentTab.id) {
    chrome.tabs.sendMessage(currentTab.id, { action: 'GET_STATUS' }, (res) => {
      if (chrome.runtime.lastError || !res) {
        statusDot.className = 'status-dot';
        statusText.textContent = 'No active videos found or page loading.';
        launchBtn.disabled = true;
        return;
      }

      if (res.videoCount > 0) {
        statusDot.className = 'status-dot active';
        statusText.textContent = `${res.videoCount} video(s) detected.`;
        launchBtn.disabled = false;
      } else {
        statusDot.className = 'status-dot';
        statusText.textContent = 'No videos detected on this page.';
        launchBtn.disabled = true;
      }

      if (res.activeFloatingMode) {
        restoreBtn.style.display = 'block';
        launchBtn.querySelector('span').textContent = 'Video currently floating';
      }
    });
  }

  // Launch button
  launchBtn.addEventListener('click', () => {
    if (currentTab && currentTab.id) {
      chrome.tabs.sendMessage(currentTab.id, { action: 'TRIGGER_PIP_ACTIVE' }, (res) => {
        if (chrome.runtime.lastError || !res || !res.success) {
          statusText.textContent = (res && res.error) || 'Failed to open window.';
        } else {
          restoreBtn.style.display = 'block';
        }
      });
    }
  });

  // Restore button
  restoreBtn.addEventListener('click', () => {
    if (currentTab && currentTab.id) {
      chrome.tabs.sendMessage(currentTab.id, { action: 'RESTORE_VIDEO' }, () => {
        restoreBtn.style.display = 'none';
        launchBtn.querySelector('span').textContent = 'Watch in Floating Window';
      });
    }
  });

  // Site Enable / Disable Toggle
  siteEnableToggle.addEventListener('change', async () => {
    let disabledSites = settings.disabledSites || [];
    if (!siteEnableToggle.checked) {
      if (currentHost && !disabledSites.includes(currentHost)) {
        disabledSites.push(currentHost);
      }
    } else {
      disabledSites = disabledSites.filter(h => h !== currentHost);
    }
    await chrome.storage.sync.set({ disabledSites });
  });

  // Button Toggle
  buttonToggle.addEventListener('change', async () => {
    await chrome.storage.sync.set({ showFloatingButton: buttonToggle.checked });
  });

  // Auto Open Toggle
  autoOpenToggle.addEventListener('change', async () => {
    await chrome.storage.sync.set({ autoOpenOnPlay: autoOpenToggle.checked });
  });

  // Aspect Toggle
  aspectToggle.addEventListener('change', async () => {
    await chrome.storage.sync.set({ keepAspectRatio: aspectToggle.checked });
  });

  // Theme Toggle
  themeToggle.addEventListener('click', async () => {
    const newTheme = document.body.classList.contains('light') ? 'dark' : 'light';
    applyTheme(newTheme);
    await chrome.storage.sync.set({ theme: newTheme });
  });

  function applyTheme(theme) {
    if (theme === 'light') {
      document.body.classList.add('light');
      themeIcon.textContent = '☀️';
    } else {
      document.body.classList.remove('light');
      themeIcon.textContent = '🌙';
    }
  }

  // Open Options Page
  openOptionsLink.addEventListener('click', (e) => {
    e.preventDefault();
    if (chrome.runtime.openOptionsPage) {
      chrome.runtime.openOptionsPage();
    } else {
      window.open(chrome.runtime.getURL('options/options.html'));
    }
  });
});
