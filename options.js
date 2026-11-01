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

function intOrDefault(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

async function init() {
  const settings = await getSettings();

  document.getElementById("defaultWidth").value = settings.defaultWidth;
  document.getElementById("defaultHeight").value = settings.defaultHeight;
  document.getElementById("keepAspectRatio").checked = !!settings.keepAspectRatio;
  document.getElementById("showFloatingButton").checked = !!settings.showFloatingButton;
  document.getElementById("autoOpenOnPlay").checked = !!settings.autoOpenOnPlay;
  document.getElementById("rememberWindowState").checked = !!settings.rememberWindowState;
  document.getElementById("theme").value = settings.theme || "dark";

  document.getElementById("save").addEventListener("click", async () => {
    const next = {
      ...settings,
      defaultWidth: Math.max(320, intOrDefault(document.getElementById("defaultWidth").value, DEFAULT_SETTINGS.defaultWidth)),
      defaultHeight: Math.max(180, intOrDefault(document.getElementById("defaultHeight").value, DEFAULT_SETTINGS.defaultHeight)),
      keepAspectRatio: document.getElementById("keepAspectRatio").checked,
      showFloatingButton: document.getElementById("showFloatingButton").checked,
      autoOpenOnPlay: document.getElementById("autoOpenOnPlay").checked,
      rememberWindowState: document.getElementById("rememberWindowState").checked,
      theme: document.getElementById("theme").value === "light" ? "light" : "dark"
    };

    await chrome.storage.sync.set({ alwaysWatchSettings: next });
    document.getElementById("saved").textContent = "Saved. Refresh open tabs or use popup to refresh settings.";
  });
}

init().catch((error) => {
  document.getElementById("saved").textContent = `Error: ${error.message || error}`;
});
