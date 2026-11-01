chrome.runtime.onInstalled.addListener(async () => {
  const existing = await chrome.storage.sync.get("alwaysWatchSettings");
  if (!existing.alwaysWatchSettings) {
    await chrome.storage.sync.set({
      alwaysWatchSettings: {
        defaultWidth: 960,
        defaultHeight: 540,
        keepAspectRatio: true,
        stretchToFill: false,
        showFloatingButton: true,
        autoOpenOnPlay: false,
        theme: "dark",
        rememberWindowState: true,
        perSiteEnabled: {}
      }
    });
  }
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type !== "alwaysWatch:getActiveTab") {
    return;
  }

  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    const tab = tabs[0];
    sendResponse({
      tabId: tab?.id,
      url: tab?.url || ""
    });
  });

  return true;
});
