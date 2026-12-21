const { WebSocketServer } = require('ws');
const os = require('os');
const EventEmitter = require('events');

class ContinuityBridgeServer extends EventEmitter {
  constructor(port = 8765) {
    super();
    this.port = port;
    this.wss = null;
    this.clients = new Set();
    this.deviceState = {
      connected: false,
      deviceName: 'Pixel / Android Phone',
      battery: 88,
      charging: false,
      wifiName: 'Local Wi-Fi',
      ip: null,
    };
  }

  getLocalIp() {
    const nets = os.networkInterfaces();
    for (const name of Object.keys(nets)) {
      for (const net of nets[name]) {
        if (net.family === 'IPv4' && !net.internal) {
          return net.address;
        }
      }
    }
    return '127.0.0.1';
  }

  start() {
    this.wss = new WebSocketServer({ port: this.port });

    this.wss.on('connection', (ws, req) => {
      const remoteIp = req.socket.remoteAddress?.replace('::ffff:', '') || 'unknown';
      this.clients.add(ws);
      this.deviceState.connected = true;
      this.deviceState.ip = remoteIp;

      this.emit('device-status', { ...this.deviceState });

      ws.on('message', (raw) => {
        try {
          const msg = JSON.parse(raw.toString());
          this.handleMessage(ws, msg, remoteIp);
        } catch (err) {
          console.error('Invalid WS message:', err.message);
        }
      });

      ws.on('close', () => {
        this.clients.delete(ws);
        if (this.clients.size === 0) {
          this.deviceState.connected = false;
          this.emit('device-status', { ...this.deviceState });
        }
      });
    });

    return { ip: this.getLocalIp(), port: this.port };
  }

  handleMessage(ws, msg, remoteIp) {
    switch (msg.type) {
      case 'hello':
        this.deviceState = {
          ...this.deviceState,
          connected: true,
          deviceName: msg.deviceName || 'Android Phone',
          battery: msg.battery ?? this.deviceState.battery,
          charging: msg.charging ?? false,
          ip: remoteIp,
        };
        this.emit('device-status', { ...this.deviceState });
        break;

      case 'status':
        this.deviceState.battery = msg.battery ?? this.deviceState.battery;
        this.deviceState.charging = msg.charging ?? this.deviceState.charging;
        this.emit('device-status', { ...this.deviceState });
        break;

      case 'notification':
      case 'chat_message':
        this.emit('chat-message', {
          id: msg.id || `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          app: msg.app || 'Messages',
          packageName: msg.packageName || 'com.google.android.apps.messaging',
          sender: msg.sender || 'Unknown',
          text: msg.text || '',
          timestamp: msg.timestamp || Date.now(),
          canReply: Boolean(msg.canReply),
          conversationKey: msg.conversationKey || `${msg.app || 'Messages'}:${msg.sender || 'Unknown'}`,
          fromMe: false,
        });
        break;

      case 'clipboard':
        if (typeof msg.text === 'string') {
          this.emit('clipboard-from-phone', msg.text);
        }
        break;

      case 'screen_frame':
        // Optional fallback JPEG frame stream when scrcpy is unavailable
        this.emit('screen-frame', msg.data);
        break;

      default:
        break;
    }
  }

  broadcast(payload) {
    const raw = JSON.stringify(payload);
    for (const client of this.clients) {
      if (client.readyState === 1) {
        client.send(raw);
      }
    }
  }

  sendReply(conversationKey, text) {
    this.broadcast({
      type: 'reply_message',
      conversationKey,
      text,
      timestamp: Date.now(),
    });
  }

  sendClipboard(text) {
    this.broadcast({
      type: 'clipboard_sync',
      text,
      timestamp: Date.now(),
    });
  }

  sendRemoteAction(action, payload = {}) {
    this.broadcast({
      type: 'remote_action',
      action,
      ...payload,
    });
  }

  stop() {
    if (this.wss) {
      this.wss.close();
      this.wss = null;
    }
  }
}

module.exports = { ContinuityBridgeServer };
