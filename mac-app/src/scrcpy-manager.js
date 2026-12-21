const { spawn, execFile } = require('child_process');
const EventEmitter = require('events');

class ScrcpyManager extends EventEmitter {
  constructor() {
    super();
    this.scrcpyProcess = null;
    this.connectedDevice = null;
  }

  /**
   * Check if adb and scrcpy are installed on the Mac
   */
  async checkDependencies() {
    const check = (cmd) =>
      new Promise((resolve) => {
        execFile('which', [cmd], (err, stdout) => {
          resolve(err ? null : stdout.trim());
        });
      });

    const [adbPath, scrcpyPath] = await Promise.all([check('adb'), check('scrcpy')]);
    return {
      adb: Boolean(adbPath),
      adbPath,
      scrcpy: Boolean(scrcpyPath),
      scrcpyPath,
    };
  }

  /**
   * List connected ADB devices (USB + Wi-Fi)
   */
  async listDevices() {
    return new Promise((resolve) => {
      execFile('adb', ['devices', '-l'], (err, stdout) => {
        if (err) return resolve([]);
        const lines = stdout.split('\n').slice(1);
        const devices = lines
          .map((l) => l.trim())
          .filter((l) => l && !l.startsWith('*') && l.includes('device'))
          .map((line) => {
            const parts = line.split(/\s+/);
            const id = parts[0];
            const modelMatch = line.match(/model:(\S+)/);
            return {
              id,
              model: modelMatch ? modelMatch[1].replace(/_/g, ' ') : 'Android Device',
              connection: id.includes(':') ? 'wifi' : 'usb',
            };
          });
        resolve(devices);
      });
    });
  }

  /**
   * Pair/connect ADB over Wi-Fi
   */
  async connectWifi(ip, port = 5555) {
    return new Promise((resolve) => {
      execFile('adb', ['connect', `${ip}:${port}`], (err, stdout, stderr) => {
        const out = (stdout || stderr || '').trim();
        const ok = !err && (out.includes('connected') || out.includes('already'));
        resolve({ ok, message: out });
      });
    });
  }

  /**
   * Enable wireless ADB on a USB-connected phone
   */
  async enableTcpip(deviceId, port = 5555) {
    const args = deviceId ? ['-s', deviceId, 'tcpip', String(port)] : ['tcpip', String(port)];
    return new Promise((resolve) => {
      execFile('adb', args, (err, stdout, stderr) => {
        resolve({ ok: !err, message: (stdout || stderr || '').trim() });
      });
    });
  }

  /**
   * Launch scrcpy for low-latency iPhone-Mirroring-style screen control
   */
  startMirroring({ deviceId, maxFps = 60, maxSize = 1440, bitRate = '8M', alwaysOnTop = false } = {}) {
    if (this.scrcpyProcess) {
      this.stopMirroring();
    }

    const args = [
      '--window-title', 'DroidLink • Phone Mirroring',
      '--max-fps', String(maxFps),
      '--max-size', String(maxSize),
      '--video-bit-rate', bitRate,
      '--stay-awake',
      '--turn-screen-off', // Like Apple iPhone Mirroring: keeps phone screen dark while controlled on Mac
    ];

    if (alwaysOnTop) args.push('--always-on-top');
    if (deviceId) args.push('-s', deviceId);

    this.scrcpyProcess = spawn('scrcpy', args, { stdio: ['ignore', 'pipe', 'pipe'] });
    this.connectedDevice = deviceId || 'default';
    this.emit('mirror-started', { deviceId: this.connectedDevice });

    this.scrcpyProcess.stdout.on('data', (d) => {
      this.emit('mirror-log', d.toString());
    });

    this.scrcpyProcess.stderr.on('data', (d) => {
      this.emit('mirror-log', d.toString());
    });

    this.scrcpyProcess.on('close', (code) => {
      this.scrcpyProcess = null;
      this.emit('mirror-stopped', { code });
    });

    return { ok: true };
  }

  stopMirroring() {
    if (this.scrcpyProcess) {
      this.scrcpyProcess.kill('SIGTERM');
      this.scrcpyProcess = null;
      return { ok: true };
    }
    return { ok: false };
  }

  /**
   * Send remote control keyevents / taps / text via ADB
   */
  sendKey(keyCode, deviceId) {
    const args = deviceId
      ? ['-s', deviceId, 'shell', 'input', 'keyevent', String(keyCode)]
      : ['shell', 'input', 'keyevent', String(keyCode)];
    execFile('adb', args);
  }

  sendTap(x, y, deviceId) {
    const args = deviceId
      ? ['-s', deviceId, 'shell', 'input', 'tap', String(x), String(y)]
      : ['shell', 'input', 'tap', String(x), String(y)];
    execFile('adb', args);
  }

  pushFile(localPath, deviceId) {
    return new Promise((resolve) => {
      const args = deviceId
        ? ['-s', deviceId, 'push', localPath, '/sdcard/Download/']
        : ['push', localPath, '/sdcard/Download/'];
      execFile('adb', args, (err, stdout, stderr) => {
        resolve({ ok: !err, message: (stdout || stderr || '').trim() });
      });
    });
  }
}

module.exports = { ScrcpyManager };
