/**
 * Always Watch - Options Page Controller
 */

document.addEventListener('DOMContentLoaded', async () => {
  const defaultWidthInput = document.getElementById('default-width');
  const defaultHeightInput = document.getElementById('default-height');
  const rememberSizeCheckbox = document.getElementById('remember-size');
  const keepAspectCheckbox = document.getElementById('keep-aspect');
  const stretchModeCheckbox = document.getElementById('stretch-mode');
  const showButtonCheckbox = document.getElementById('show-button');
  const autoOpenCheckbox = document.getElementById('auto-open');
  const preferredModeSelect = document.getElementById('preferred-mode');
  const themeSelect = document.getElementById('theme-select');
  const disabledSitesTextarea = document.getElementById('disabled-sites');
  const saveBtn = document.getElementById('save-btn');
  const saveStatus = document.getElementById('save-status');

  // Load current settings
  const settings = await chrome.storage.sync.get(null);

  if (settings.defaultWidth) defaultWidthInput.value = settings.defaultWidth;
  if (settings.defaultHeight) defaultHeightInput.value = settings.defaultHeight;
  rememberSizeCheckbox.checked = settings.rememberWindowSize !== false;
  keepAspectCheckbox.checked = settings.keepAspectRatio !== false;
  stretchModeCheckbox.checked = Boolean(settings.stretchToFill);
  showButtonCheckbox.checked = settings.showFloatingButton !== false;
  autoOpenCheckbox.checked = Boolean(settings.autoOpenOnPlay);
  if (settings.preferredMode) preferredModeSelect.value = settings.preferredMode;
  if (settings.theme) themeSelect.value = settings.theme;
  if (settings.disabledSites && Array.isArray(settings.disabledSites)) {
    disabledSitesTextarea.value = settings.disabledSites.join('\n');
  }

  // Save handler
  saveBtn.addEventListener('click', async () => {
    const disabledSites = disabledSitesTextarea.value
      .split('\n')
      .map(s => s.trim())
      .filter(Boolean);

    const updated = {
      defaultWidth: parseInt(defaultWidthInput.value, 10) || 640,
      defaultHeight: parseInt(defaultHeightInput.value, 10) || 360,
      rememberWindowSize: rememberSizeCheckbox.checked,
      keepAspectRatio: keepAspectCheckbox.checked,
      stretchToFill: stretchModeCheckbox.checked,
      showFloatingButton: showButtonCheckbox.checked,
      autoOpenOnPlay: autoOpenCheckbox.checked,
      preferredMode: preferredModeSelect.value,
      theme: themeSelect.value,
      disabledSites: disabledSites
    };

    await chrome.storage.sync.set(updated);

    saveStatus.textContent = 'Settings saved successfully!';
    setTimeout(() => {
      saveStatus.textContent = '';
    }, 2500);
  });
});
