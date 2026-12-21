const state = {
  demoMode: true,
  mirroringActive: false,
  selectedDeviceId: null,
  activeChatKey: 'WhatsApp:Aarav',
  conversations: {
    'WhatsApp:Aarav': {
      key: 'WhatsApp:Aarav',
      sender: 'Aarav',
      app: 'WhatsApp',
      canReply: true,
      messages: [
        { text: 'Hey! Did you try the new MacBook + Android mirroring setup?', fromMe: false, time: '9:34 AM' },
        { text: 'Testing it right now — replying directly from my Mac!', fromMe: true, time: '9:35 AM' },
        { text: 'That is literally like iPhone Mirroring 🔥', fromMe: false, time: '9:36 AM' },
      ],
    },
    'Messages:Mom': {
      key: 'Messages:Mom',
      sender: 'Mom',
      app: 'Messages (SMS)',
      canReply: true,
      messages: [
        { text: 'Call me when you are free for lunch.', fromMe: false, time: '9:12 AM' },
      ],
    },
    'Telegram:Design Team': {
      key: 'Telegram:Design Team',
      sender: 'Design Team',
      app: 'Telegram',
      canReply: true,
      messages: [
        { text: 'Uploaded the new icon pack to Drive.', fromMe: false, time: '8:50 AM' },
      ],
    },
  },
  clipboardHistory: [
    { source: 'mac', text: 'https://github.com/Genymobile/scrcpy', time: '9:30 AM' },
  ],
};

const api = window.droidlink;

function formatTime(ts = Date.now()) {
  return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function renderChats() {
  const list = document.getElementById('chatList');
  list.innerHTML = '';

  const keys = Object.keys(state.conversations);
  document.getElementById('unreadBadge').textContent = keys.length;

  keys.forEach((key) => {
    const conv = state.conversations[key];
    const last = conv.messages[conv.messages.length - 1];
    const el = document.createElement('div');
    el.className = `chat-item ${key === state.activeChatKey ? 'active' : ''}`;
    el.innerHTML = `
      <div class="chat-item-top">
        <span>${conv.sender}</span>
        <span class="chat-app-tag">${conv.app}</span>
      </div>
      <div class="chat-preview">${last ? (last.fromMe ? 'You: ' : '') + last.text : ''}</div>
    `;
    el.onclick = () => {
      state.activeChatKey = key;
      renderChats();
      renderActiveThread();
    };
    list.appendChild(el);
  });
}

function renderActiveThread() {
  const conv = state.conversations[state.activeChatKey];
  const container = document.getElementById('threadMessages');
  if (!conv) {
    document.getElementById('activeChatName').textContent = 'Select a conversation';
    container.innerHTML = '';
    return;
  }

  document.getElementById('activeChatName').textContent = conv.sender;
  document.getElementById('activeChatApp').textContent = `${conv.app} • Synced via DroidLink`;

  container.innerHTML = '';
  conv.messages.forEach((m) => {
    const bubble = document.createElement('div');
    bubble.className = `msg-bubble ${m.fromMe ? 'outgoing' : 'incoming'}`;
    bubble.innerHTML = `
      <div>${m.text}</div>
      <div class="msg-time">${m.time}</div>
    `;
    container.appendChild(bubble);
  });
  container.scrollTop = container.scrollHeight;
}

function renderClipboard() {
  const box = document.getElementById('clipboardHistory');
  box.innerHTML = '';
  state.clipboardHistory.slice(0, 12).forEach((item) => {
    const row = document.createElement('div');
    row.className = 'clip-row';
    row.innerHTML = `
      <span><strong>[${item.source === 'mac' ? 'Mac' : 'Phone'}]</strong> ${item.text}</span>
      <span class="muted">${item.time}</span>
    `;
    box.appendChild(row);
  });
}

function addIncomingChat(msg) {
  const key = msg.conversationKey || `${msg.app}:${msg.sender}`;
  if (!state.conversations[key]) {
    state.conversations[key] = {
      key,
      sender: msg.sender,
      app: msg.app,
      canReply: msg.canReply,
      messages: [],
    };
  }
  state.conversations[key].messages.push({
    text: msg.text,
    fromMe: false,
    time: formatTime(msg.timestamp),
  });
  if (!state.activeChatKey) state.activeChatKey = key;
  renderChats();
  renderActiveThread();
}

function renderDependencies(deps) {
  const list = document.getElementById('depList');
  list.innerHTML = `
    <div>ADB: ${deps.adb ? '✅ Installed' : '❌ Missing (<code>brew install android-platform-tools</code>)'}</div>
    <div>scrcpy: ${deps.scrcpy ? '✅ Installed' : '❌ Missing (<code>brew install scrcpy</code>)'}</div>
  `;
}

function renderAdbDevices(devices) {
  const box = document.getElementById('adbDeviceList');
  if (!devices.length) {
    box.innerHTML = '<div class="muted">No ADB devices detected yet. Connect via USB or Wi-Fi IP above.</div>';
    return;
  }
  box.innerHTML = devices
    .map(
      (d) => `
      <div class="clip-row">
        <span>📱 <strong>${d.model}</strong> (${d.id}) • ${d.connection.toUpperCase()}</span>
        <button class="pill-btn small" onclick="selectAndMirror('${d.id}')">Mirror</button>
      </div>
    `
    )
    .join('');
}

window.selectAndMirror = async (deviceId) => {
  state.selectedDeviceId = deviceId;
  await api?.startMirroring({ deviceId });
};

// Tabs
document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
    document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(`tab-${btn.dataset.tab}`).classList.add('active');
  });
});

// Reply form
document.getElementById('replyForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const input = document.getElementById('replyInput');
  const text = input.value.trim();
  if (!text || !state.activeChatKey) return;

  const conv = state.conversations[state.activeChatKey];
  conv.messages.push({ text, fromMe: true, time: formatTime() });
  input.value = '';
  renderChats();
  renderActiveThread();

  if (api) {
    await api.sendChatReply(state.activeChatKey, text);
  }
});

// Simulate incoming chat
document.getElementById('simulateMsgBtn').addEventListener('click', () => {
  const samples = [
    { app: 'WhatsApp', sender: 'Aarav', text: 'Just sent you the photos! Check your Mac.' },
    { app: 'Messages (SMS)', sender: 'Mom', text: 'Picked up groceries, be home in 15.' },
    { app: 'Telegram', sender: 'Design Team', text: 'Can you approve the PR from your phone?' },
  ];
  const pick = samples[Math.floor(Math.random() * samples.length)];
  addIncomingChat({ ...pick, canReply: true, timestamp: Date.now() });
});

// Push clipboard
document.getElementById('pushClipboardBtn').addEventListener('click', async () => {
  const ta = document.getElementById('clipboardInput');
  const text = ta.value.trim();
  if (!text) return;
  state.clipboardHistory.unshift({ source: 'mac', text, time: formatTime() });
  renderClipboard();
  ta.value = '';
  if (api) await api.sendClipboard(text);
});

// Phone App Grid interactions (Interactive Demo / Quick Launch)
document.querySelectorAll('.app-icon').forEach((icon) => {
  icon.addEventListener('click', () => {
    const appName = icon.dataset.app;
    const overlay = document.getElementById('phoneAppOverlay');
    document.getElementById('overlayAppTitle').textContent = appName;
    const body = document.getElementById('overlayAppBody');

    if (appName === 'WhatsApp' || appName === 'Messages' || appName === 'Telegram') {
      const matching = Object.values(state.conversations).filter((c) =>
        c.app.toLowerCase().includes(appName.toLowerCase().slice(0, 4))
      );
      body.innerHTML = matching.length
        ? matching
            .map(
              (c) => `<div style="margin-bottom:10px;padding:8px;background:rgba(255,255,255,0.06);border-radius:10px;">
                <strong style="color:#fff">${c.sender}</strong>
                <div>${c.messages[c.messages.length - 1]?.text || ''}</div>
              </div>`
            )
            .join('')
        : '<p>No recent messages.</p>';
    } else {
      body.innerHTML = `<p style="color:#fff;margin-bottom:8px;">${appName} opened on mirrored view.</p>
      <p>Click <strong>Mirror Phone</strong> in the top bar for full 60fps scrcpy control of ${appName} on your real Android device.</p>`;
    }
    overlay.classList.remove('hidden');
  });
});

document.getElementById('overlayCloseBtn').addEventListener('click', () => {
  document.getElementById('phoneAppOverlay').classList.add('hidden');
});

// Android Nav & Hardware Keys
document.getElementById('btnBack').addEventListener('click', () => {
  document.getElementById('phoneAppOverlay').classList.add('hidden');
  api?.sendKey(4, state.selectedDeviceId);
});
document.getElementById('btnHome').addEventListener('click', () => {
  document.getElementById('phoneAppOverlay').classList.add('hidden');
  api?.sendKey(3, state.selectedDeviceId);
});
document.getElementById('btnRecents').addEventListener('click', () => api?.sendKey(187, state.selectedDeviceId));
document.getElementById('btnVolUp').addEventListener('click', () => api?.sendKey(24, state.selectedDeviceId));
document.getElementById('btnVolDown').addEventListener('click', () => api?.sendKey(25, state.selectedDeviceId));
document.getElementById('btnPower').addEventListener('click', () => api?.sendKey(26, state.selectedDeviceId));
document.getElementById('btnDropFile').addEventListener('click', async () => {
  const res = await api?.dropFileToPhone(state.selectedDeviceId);
  if (res?.ok) alert('File sent to /sdcard/Download/ on your Android phone!');
});

// Mirror button
document.getElementById('mirrorBtn').addEventListener('click', async () => {
  if (!api) return;
  if (state.mirroringActive) {
    await api.stopMirroring();
  } else {
    await api.startMirroring({ deviceId: state.selectedDeviceId });
  }
});

// Demo mode toggle
document.getElementById('demoToggleBtn').addEventListener('click', () => {
  state.demoMode = !state.demoMode;
  document.getElementById('demoStateLabel').textContent = state.demoMode ? 'ON' : 'OFF';
});

// Wi-Fi ADB connect & refresh
document.getElementById('connectWifiBtn').addEventListener('click', async () => {
  const ip = document.getElementById('wifiIpInput').value.trim();
  if (!ip || !api) return;
  const res = await api.connectWifiAdb(ip, 5555);
  alert(res.message);
  const devices = await api.listAdbDevices();
  renderAdbDevices(devices);
});

document.getElementById('refreshDevicesBtn').addEventListener('click', async () => {
  if (!api) return;
  const devices = await api.listAdbDevices();
  renderAdbDevices(devices);
});

// Init
async function init() {
  renderChats();
  renderActiveThread();
  renderClipboard();

  if (!api) return;
  const initData = await api.getInitState();
  document.getElementById('qrImage').src = initData.qrDataUrl;
  document.getElementById('pairingUri').textContent = initData.pairingUri;
  renderDependencies(initData.deps);
  renderAdbDevices(initData.devices);

  api.onDeviceStatus((status) => {
    const dot = document.getElementById('statusDot');
    const txt = document.getElementById('statusText');
    const bat = document.getElementById('batteryText');
    const phoneBat = document.getElementById('phoneBattery');

    dot.classList.toggle('offline', !status.connected);
    txt.textContent = status.connected ? `${status.deviceName} Connected` : 'Waiting for Android';
    bat.textContent = `${status.battery}%`;
    phoneBat.textContent = `${status.battery}%`;
  });

  api.onChatMessage((msg) => addIncomingChat(msg));

  api.onClipboardUpdated((clip) => {
    state.clipboardHistory.unshift({ source: clip.source, text: clip.text, time: formatTime() });
    renderClipboard();
  });

  api.onMirrorState((m) => {
    state.mirroringActive = m.active;
    document.getElementById('mirrorBtn').textContent = m.active ? '⏹ Stop Mirroring' : '▶ Mirror Phone';
  });

  api.onScreenFrame((dataUrl) => {
    const img = document.getElementById('liveStreamImg');
    const home = document.getElementById('androidHome');
    img.src = dataUrl;
    img.classList.remove('hidden');
    home.classList.add('hidden');
  });
}

init();
