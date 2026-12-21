const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('droidlink', {
  getInitState: () => ipcRenderer.invoke('get-init-state'),
  listAdbDevices: () => ipcRenderer.invoke('list-adb-devices'),
  connectWifiAdb: (ip, port) => ipcRenderer.invoke('connect-wifi-adb', { ip, port }),
  enableTcpip: (deviceId) => ipcRenderer.invoke('enable-tcpip', { deviceId }),
  startMirroring: (opts) => ipcRenderer.invoke('start-mirroring', opts),
  stopMirroring: () => ipcRenderer.invoke('stop-mirroring'),
  sendKey: (keyCode, deviceId) => ipcRenderer.invoke('send-key', { keyCode, deviceId }),
  sendTap: (x, y, deviceId) => ipcRenderer.invoke('send-tap', { x, y, deviceId }),
  sendChatReply: (conversationKey, text) => ipcRenderer.invoke('send-chat-reply', { conversationKey, text }),
  sendClipboard: (text) => ipcRenderer.invoke('send-clipboard', { text }),
  dropFileToPhone: (deviceId) => ipcRenderer.invoke('drop-file-to-phone', { deviceId }),

  onDeviceStatus: (cb) => ipcRenderer.on('device-status', (_e, data) => cb(data)),
  onChatMessage: (cb) => ipcRenderer.on('chat-message', (_e, data) => cb(data)),
  onClipboardUpdated: (cb) => ipcRenderer.on('clipboard-updated', (_e, data) => cb(data)),
  onMirrorState: (cb) => ipcRenderer.on('mirror-state', (_e, data) => cb(data)),
  onMirrorLog: (cb) => ipcRenderer.on('mirror-log', (_e, data) => cb(data)),
  onScreenFrame: (cb) => ipcRenderer.on('screen-frame', (_e, data) => cb(data)),
});
