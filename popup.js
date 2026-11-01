const DEFAULT_SETTINGS = {
  defaultWidth: 960,
  defaultHeight: 540,
  keepAspectRatio: true,
  stretchToFill: false,
  showFloatingButton: true,
  autoOpenOnPlay: false,
  theme: "dark",
  rememberWindowState: true,
  perSiteEnabled: {}
};

async function getSettings() {
  const data = await chrome.storage.sync.get("alwaysWatchSettings");
  return {
    ...DEFAULT_SETTINGS,
    ...(data.alwaysWatchSettings || {})
  };
}

async function setSettings(settings) {
  await chrome.storage.sync.set({ alwaysWatchSettings: settings });
}

function hostnameFromUrl(url) {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
}

async function getActiveTab() {
  return chrome.runtime.sendMessage({ type: "alwaysWatch:getActiveTab" });
}

async function sendToActiveTab(message) {
  const { tabId } = await getActiveTab();
  if (!tabId) {
    throw new Error("No active tab available.");
  }
  return chrome.tabs.sendMessage(tabId, message);
}

async function refreshStatus(siteHost) {
  const statusEl = document.getElementById("status");
  try {
    const status = await sendToActiveTab({ type: "alwaysWatch:status" });
    const parts = [`Detected videos: ${status?.videoCount ?? 0}`];
    if (!status?.siteEnabled) {
      parts.push("disabled on this site");
    } else if (status?.hasFloatingWindow) {
      parts.push("floating window active");
    }
    statusEl.textContent = parts.join(" • ");
  } catch {
    statusEl.textContent = `Cannot access ${siteHost || "this page"} (restricted browser page or missing permissions).`;
  }
}

async function initPopup() {
  const openBtn = document.getElementById("openBtn");
  const closeBtn = document.getElementById("closeBtn");
  const siteEnabled = document.getElementById("siteEnabled");
  const siteEl = document.getElementById("site");

  const { url } = await getActiveTab();
  const host = hostnameFromUrl(url);
  siteEl.textContent = host ? `Current site: ${host}` : "Current site unavailable";

  const settings = await getSettings();
  const enabled = host ? settings.perSiteEnabled?.[host] ?? true : true;
  siteEnabled.checked = enabled;

  siteEnabled.addEventListener("change", async () => {
    if (!host) return;
    const next = await getSettings();
    next.perSiteEnabled = next.perSiteEnabled || {};
    next.perSiteEnabled[host] = siteEnabled.checked;
    await setSettings(next);
    try {
      await sendToActiveTab({ type: "alwaysWatch:refreshSettings" });
    } catch {
      // ignore
    }
    await refreshStatus(host);
  });

  openBtn.addEventListener("click", async () => {
    try {
      await sendToActiveTab({ type: "alwaysWatch:open" });
      await refreshStatus(host);
    } catch (error) {
      document.getElementById("status").textContent = `Unable to open: ${error.message || error}`;
    }
  });

  closeBtn.addEventListener("click", async () => {
    try {
      await sendToActiveTab({ type: "alwaysWatch:close" });
      await refreshStatus(host);
    } catch {
      document.getElementById("status").textContent = "No floating window was active.";
    }
  });

  await refreshStatus(host);
}

initPopup().catch((error) => {
  document.getElementById("status").textContent = `Popup error: ${error.message || error}`;
});
