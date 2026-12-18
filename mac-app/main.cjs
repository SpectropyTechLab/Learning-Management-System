const { app, BrowserWindow, shell } = require('electron');

const homeUrl = 'https://www.spectropy.com/';
const allowedHosts = new Set(['www.spectropy.com', 'spectropy.com']);

function isSpectropyUrl(rawUrl) {
  try {
    const url = new URL(rawUrl);
    return url.protocol === 'https:' && allowedHosts.has(url.hostname);
  } catch {
    return false;
  }
}

function openExternal(rawUrl) {
  try {
    const url = new URL(rawUrl);
    if (url.protocol === 'https:' || url.protocol === 'mailto:' || url.protocol === 'tel:') {
      void shell.openExternal(rawUrl);
    }
  } catch {
    // Ignore malformed destinations from the website.
  }
}

function createWindow() {
  const window = new BrowserWindow({
    title: 'Spectropy LMS',
    width: 1440,
    height: 900,
    minWidth: 900,
    minHeight: 650,
    backgroundColor: '#ffffff',
    autoHideMenuBar: true,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true
    }
  });

  window.webContents.on('will-navigate', (event, url) => {
    if (!isSpectropyUrl(url)) {
      event.preventDefault();
      openExternal(url);
    }
  });

  window.webContents.setWindowOpenHandler(({ url }) => {
    if (isSpectropyUrl(url)) {
      void window.loadURL(url);
    } else {
      openExternal(url);
    }
    return { action: 'deny' };
  });

  window.webContents.on('render-process-gone', () => {
    if (!window.isDestroyed()) void window.loadURL(homeUrl);
  });

  void window.loadURL(homeUrl);
}

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
