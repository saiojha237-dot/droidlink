<p align="center">
  <img src="mac-app/assets/icon.png" width="128" height="128" alt="DroidLink Logo" />
</p>

# DroidLink — Apple-Style Continuity for Android + MacBook

DroidLink connects your **Android phone** and **MacBook** into a unified ecosystem inspired by macOS **iPhone Mirroring** and **Continuity**:

- **Screen Mirroring & Control (`scrcpy` + ADB)**: Control your Android phone from your MacBook at 60fps over USB or Wi-Fi, with `--turn-screen-off` support so your phone stays dark while you use it on your Mac.
- **Live Chats & Inline Replies**: Mirrors notifications and messages from **WhatsApp, Google Messages (SMS), Telegram, Slack, Discord, Instagram, and Signal** to your MacBook, with native inline replies sent back via Android `RemoteInput`.
- **Universal Clipboard**: Automatic bidirectional clipboard sync between MacBook and Android.
- **AirDrop-style File Drop**: Send files from MacBook directly to `/sdcard/Download/` on your phone.
- **Interactive Demo Mode**: Test the full Continuity UI on your MacBook even before pairing a physical device.

---

## 1. MacBook Setup

Install `adb` and `scrcpy` via Homebrew on your MacBook:

```bash
brew install android-platform-tools scrcpy
```

Then start the MacBook desktop app:

```bash
cd mac-app
npm install
npm start
```

---

## 2. Android Phone Setup

1. Enable **Developer Options** → **USB Debugging** (and optionally **Wireless Debugging**) on your Android phone.
2. Open `android-app/` in **Android Studio**, build & install the **DroidLink** companion app onto your phone.
3. Open **DroidLink** on your phone:
   - Tap **Enable Chat & Notification Sync** and grant Notification Access.
   - Enter the WebSocket URL shown in the MacBook app's **Pair & Screen Mirror** tab (e.g. `ws://192.168.1.x:8765`) and tap **Connect to MacBook**.
4. Click **▶ Mirror Phone** in the MacBook app to launch live 60fps screen mirroring & control!
