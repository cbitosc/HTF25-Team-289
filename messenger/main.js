const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const url = require('url');

let winA, winB;

function createWindows() {
  // Enhanced window configuration with modern styling
  const windowConfig = {
    width: 420,
    height: 650,
    minWidth: 380,
    minHeight: 500,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
    },
    titleBarStyle: 'hiddenInset', // Modern title bar on macOS
    vibrancy: 'ultra-dark', // macOS vibrancy effect
    backgroundColor: '#2d3748', // Fallback background
    show: false, // Don't show until ready
    resizable: true,
    frame: true,
    roundedCorners: true,
    shadow: true,
    thickFrame: false,
  };

  winA = new BrowserWindow({
    ...windowConfig,
    title: 'SecureChat - User A',
    x: 100, // Position windows side by side
    y: 100,
  });

  winB = new BrowserWindow({
    ...windowConfig,
    title: 'SecureChat - User B',
    x: 540, // Position next to User A window
    y: 100,
  });

  const appUrl = url.format({
    pathname: path.join(__dirname, 'public/index.html'),
    protocol: 'file:',
    slashes: true,
  });

  // Load the app with user parameters
  winA.loadURL(`${appUrl}?user=userA`);
  winB.loadURL(`${appUrl}?user=userB`);

  // Show windows when ready to prevent flash
  winA.once('ready-to-show', () => {
    winA.show();
    winA.focus();
  });

  winB.once('ready-to-show', () => {
    winB.show();
  });

  // Handle window closed events
  winA.on('closed', () => {
    winA = null;
  });

  winB.on('closed', () => {
    winB = null;
  });

  // Optional: Open DevTools in development
  if (process.env.NODE_ENV === 'development') {
    // winA.webContents.openDevTools();
    // winB.webContents.openDevTools();
  }
}

app.whenReady().then(() => {
  createWindows();

  // macOS specific: recreate window when dock icon is clicked
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindows();
    }
  });
});

// Enhanced message passing with error handling
ipcMain.on('message-from-a', (event, message) => {
  try {
    if (winB && !winB.isDestroyed()) {
      winB.webContents.send('message-to-b', message);
    }
  } catch (error) {
    console.error('Error sending message from A to B:', error);
  }
});

ipcMain.on('message-from-b', (event, message) => {
  try {
    if (winA && !winA.isDestroyed()) {
      winA.webContents.send('message-to-a', message);
    }
  } catch (error) {
    console.error('Error sending message from B to A:', error);
  }
});

// Enhanced typing indicators with error handling
ipcMain.on('user-a-typing', (event) => {
  try {
    if (winB && !winB.isDestroyed()) {
      winB.webContents.send('user-a-typing');
    }
  } catch (error) {
    console.error('Error sending typing indicator from A:', error);
  }
});

ipcMain.on('user-b-typing', (event) => {
  try {
    if (winA && !winA.isDestroyed()) {
      winA.webContents.send('user-b-typing');
    }
  } catch (error) {
    console.error('Error sending typing indicator from B:', error);
  }
});

// Handle app lifecycle
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', () => {
  // Clean up before quitting
  if (winA && !winA.isDestroyed()) {
    winA.removeAllListeners('closed');
    winA.close();
  }
  if (winB && !winB.isDestroyed()) {
    winB.removeAllListeners('closed');
    winB.close();
  }
});

// Handle certificate errors (for development)
app.on('certificate-error', (event, webContents, url, error, certificate, callback) => {
  if (process.env.NODE_ENV === 'development') {
    event.preventDefault();
    callback(true);
  } else {
    callback(false);
  }
});