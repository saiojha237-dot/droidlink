const { app, BrowserWindow, ipcMain, clipboard, dialog, Notification } = require('electron');
const path = require('path');
const QRCode = require('qrcode');
const { ContinuityBridgeServer } = require('./bridge-server');
const { ScrcpyManager } = require('./scrcpy-manager');

let mainWindow = null;
const bridge = new ContinuityBridgeServer(8765);
const scrcpy = new ScrcpyManager();
let lastClipboardText = '';
let clipboardTimer = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1220,
    height: 800,
    minWidth: 980,
    minHeight: 680,
    titleBarStyle: 'hiddenInset',
    vibrancy: 'under-window',
    visualEffectState: 'active',
    backgroundColor: '#0d0f14',
    icon: path.join(__dirname, '../assets/icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));
}

function startClipboardSync() {
  lastClipboardText = clipboard.readText() || '';
  clipboardTimer = setInterval(() => {
    const current = clipboard.readText() || '';
    if (current && current !== lastClipboardText) {
      lastClipboardText = current;
      bridge.sendClipboard(current);
      mainWindow?.webContents.send('clipboard-updated', { source: 'mac', text: current });
    }
  }, 1000);
}

app.whenReady().then(() => {
  if (process.platform === 'darwin' && app.dock) {
    app.dock.setIcon(path.join(__dirname, '../assets/icon.png'));
  }
  const { ip, port } = bridge.start();
  createWindow();
  startClipboardSync();

  bridge.on('device-status', (status) => {
    mainWindow?.webContents.send('device-status', status);
  });

  bridge.on('chat-message', (msg) => {
    mainWindow?.webContents.send('chat-message', msg);
    if (Notification.isSupported()) {
      new Notification({
        title: `${msg.sender} (${msg.app})`,
        body: msg.text,
      }).show();
    }
  });

  bridge.on('clipboard-from-phone', (text) => {
    lastClipboardText = text;
    clipboard.writeText(text);
    mainWindow?.webContents.send('clipboard-updated', { source: 'phone', text });
  });

  bridge.on('screen-frame', (dataUrl) => {
    mainWindow?.webContents.send('screen-frame', dataUrl);
  });

  scrcpy.on('mirror-started', (info) => {
    mainWindow?.webContents.send('mirror-state', { active: true, ...info });
  });

  scrcpy.on('mirror-stopped', (info) => {
    mainWindow?.webContents.send('mirror-state', { active: false, ...info });
  });

  scrcpy.on('mirror-log', (log) => {
    mainWindow?.webContents.send('mirror-log', log);
  });

  ipcMain.handle('get-init-state', async () => {
    const pairingUri = `ws://${ip}:${port}`;
    const qrDataUrl = await QRCode.toDataURL(pairingUri, {
      margin: 1,
      width: 220,
      color: { dark: '#ffffff', light: '#00000000' },
    });
    const deps = await scrcpy.checkDependencies();
    const devices = deps.adb ? await scrcpy.listDevices() : [];
    return {
      ip,
      port,
      pairingUri,
      qrDataUrl,
      deps,
      devices,
      deviceState: bridge.deviceState,
    };
  });

  ipcMain.handle('list-adb-devices', async () => {
    return scrcpy.listDevices();
  });

  ipcMain.handle('connect-wifi-adb', async (_e, { ip: targetIp, port: targetPort }) => {
    return scrcpy.connectWifi(targetIp, targetPort || 5555);
  });

  ipcMain.handle('enable-tcpip', async (_e, { deviceId }) => {
    return scrcpy.enableTcpip(deviceId, 5555);
  });

  ipcMain.handle('start-mirroring', async (_e, opts) => {
    return scrcpy.startMirroring(opts || {});
  });

  ipcMain.handle('stop-mirroring', async () => {
    return scrcpy.stopMirroring();
  });

  ipcMain.handle('send-key', async (_e, { keyCode, deviceId }) => {
    scrcpy.sendKey(keyCode, deviceId);
    bridge.sendRemoteAction('keyevent', { keyCode });
    return { ok: true };
  });

  ipcMain.handle('send-tap', async (_e, { x, y, deviceId }) => {
    scrcpy.sendTap(x, y, deviceId);
    return { ok: true };
  });

  ipcMain.handle('send-chat-reply', async (_e, { conversationKey, text }) => {
    bridge.sendReply(conversationKey, text);
    return { ok: true };
  });

  ipcMain.handle('send-clipboard', async (_e, { text }) => {
    lastClipboardText = text;
    clipboard.writeText(text);
    bridge.sendClipboard(text);
    return { ok: true };
  });

  ipcMain.handle('drop-file-to-phone', async (_e, { deviceId }) => {
    const res = await dialog.showOpenDialog(mainWindow, {
      title: 'Send File to Android Phone',
      properties: ['openFile'],
    });
    if (res.canceled || res.filePaths.length === 0) {
      return { ok: false, canceled: true };
    }
    return scrcpy.pushFile(res.filePaths[0], deviceId);
  });
});

app.on('window-all-closed', () => {
  scrcpy.stopMirroring();
  bridge.stop();
  if (clipboardTimer) clearInterval(clipboardTimer);
  if (process.platform !== 'darwin') app.quit();
});
