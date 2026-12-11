// Etch Studio — macOS / desktop shell (Electron).
const { app, BrowserWindow, Menu, shell, nativeTheme } = require('electron');
const path = require('path');

const isMac = process.platform === 'darwin';
let win = null;

function run(action) {
  if (win) win.webContents.executeJavaScript(`window.EtchStudio && window.EtchStudio.action(${JSON.stringify(action)})`).catch(() => {});
}

function createWindow() {
  nativeTheme.themeSource = 'dark';
  win = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 760,
    minHeight: 560,
    title: 'Etch Studio',
    backgroundColor: '#0b0a14',
    titleBarStyle: isMac ? 'hiddenInset' : 'default',
    trafficLightPosition: { x: 30, y: 32 },
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false
    }
  });
  win.loadFile(path.join(__dirname, '..', 'index.html'), { query: { desktop: isMac ? 'mac' : 'app' } });
  win.once('ready-to-show', () => win.show());

  // Links open in the real browser; the app never navigates away from itself.
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('file://')) { e.preventDefault(); shell.openExternal(url); } });
  win.on('closed', () => { win = null; });
}

function buildMenu() {
  const template = [
    ...(isMac ? [{ role: 'appMenu' }] : []),
    {
      label: 'File',
      submenu: [
        { label: 'New Canvas', accelerator: 'CmdOrCtrl+N', click: () => run('new') },
        { label: 'Open Image…', accelerator: 'CmdOrCtrl+O', click: () => run('open') },
        { label: 'Save as PNG…', accelerator: 'CmdOrCtrl+S', click: () => run('save') },
        { type: 'separator' },
        isMac ? { role: 'close' } : { role: 'quit' }
      ]
    },
    {
      label: 'Edit',
      submenu: [
        // Undo/redo go to the canvas, not to text fields — so we route them ourselves.
        { label: 'Undo', accelerator: 'CmdOrCtrl+Z', click: () => run('undo') },
        { label: 'Redo', accelerator: 'Shift+CmdOrCtrl+Z', click: () => run('redo') },
        { type: 'separator' },
        { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' }
      ]
    },
    {
      label: 'Canvas',
      submenu: [
        { label: 'Effects…', accelerator: 'Shift+E', registerAccelerator: false, click: () => run('effects') },
        { label: 'Shake to Clear', accelerator: 'CmdOrCtrl+Backspace', click: () => run('shake') },
        { label: 'Splash', click: () => run('splash') },
        { label: 'Toggle Rain', click: () => run('rain') },
        { label: 'Freeze Ripples', click: () => run('freeze') }
      ]
    },
    {
      label: 'View',
      submenu: [
        { role: 'togglefullscreen' },
        { type: 'separator' },
        { role: 'reload' },
        { role: 'toggleDevTools' }
      ]
    },
    { role: 'windowMenu' }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

app.whenReady().then(() => {
  buildMenu();
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});

app.on('window-all-closed', () => { if (!isMac) app.quit(); });
