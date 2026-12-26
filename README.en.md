<h1 align="center">
  <img src="public/logo.png" alt="Ü Toolbox Logo" width="128" /><br>
  Ü Toolbox
</h1>
<p align="center">
  <a href="https://github.com/obteknoloji/u-toolbox/releases/latest"><img src="https://img.shields.io/github/v/release/obteknoloji/u-toolbox?label=version&color=blue" alt="Latest Release"></a>
  <a href="https://github.com/obteknoloji/u-toolbox/releases"><img src="https://img.shields.io/github/downloads/obteknoloji/u-toolbox/total?label=downloads&color=2ecc71" alt="Total Downloads"></a>
  <a href="https://github.com/microsoft/winget-pkgs/tree/master/manifests/o/obteknoloji/UToolbox"><img src="https://img.shields.io/badge/winget-obteknoloji.UToolbox-0078d7?logo=windows&logoColor=white" alt="winget"></a>
  <img src="https://img.shields.io/badge/license-GPLv3-blue" alt="License">
  <img src="https://img.shields.io/badge/platform-Windows_11-0078d7" alt="Platform">
</p>
<p align="center">
  <a href="README.md"><img src="https://img.shields.io/badge/Türkçe_Oku-TR-0078d7?logo=googletranslate&logoColor=white" alt="Türkçe Oku"></a>
</p>
<br>

**Ü Toolbox** is an **open-source** system optimization and utility suite specifically designed to enhance your Windows 11 experience, strengthen your privacy, and maximize system performance. Take full control of your PC through a modern, ad-free, and zero-telemetry interface—without bloated third-party system cleaners.

<img src="https://raw.githubusercontent.com/obteknoloji/u-toolbox/refs/heads/main/preview.png">

## 📥 Installation

### 🚀 Install via Windows Package Manager (winget) (Recommended)
Install quickly with a single command in Command Prompt (CMD) or PowerShell:

```powershell
winget install obteknoloji.UToolbox
```

> **To update an existing installation:**
> ```powershell
> winget upgrade obteknoloji.UToolbox
> ```

### 📦 Manual Installation (.exe)
Download and run the latest `u-toolbox-setup-X.X.X.exe` installer directly from the [Releases](https://github.com/obteknoloji/u-toolbox/releases/latest) page.

## Key Features

### 📊 System Monitoring & Analytics
- **Live Hardware & System Summary:** Monitor your CPU, motherboard, GPU (including VRAM capacity), RAM slot details, and storage drives in real time.
- **System Uptime:** Track your computer's continuous uptime and exact Windows build number at a glance.
- **PC Usage History:** Visualize exactly which days and hours your computer was powered on using an interactive Gantt timeline chart with second-level precision and summary stat cards.

### ⚡ Performance & Memory Management
- **Comprehensive Disk Cleanup:** Safely reclaim gigabytes of storage by clearing user/system temp files (`%TEMP%`, `Windows\Temp`), Prefetch, Windows Update cache, Delivery Optimization, Windows Error Reports (WER), DirectX/GPU shader caches, Minidumps, Defender scan history, and browser caches.
- **Smart RAM Optimization:** Release standby and idle background process working sets (`EmptyWorkingSet`) at the system level to instantly increase available RAM.
- **Automatic RAM Cleaning (Watchdog):** Quietly optimize memory in the background whenever RAM usage exceeds a custom threshold (`%X`) or on a recurring timer interval.
- **Ultimate Performance Power Plan:** Unlock and activate Windows' hidden Ultimate Performance power scheme to minimize latency and core parking.
- **Hibernation Management:** Disable hibernation and remove `hiberfil.sys` to immediately recover storage equal to your RAM size.

### 🛡️ Privacy & Windows Tweaks
- **Privacy & Telemetry Protection:** Disable Windows diagnostic telemetry, Advertising ID tracking, Start Menu Bing search, location services, Copilot/Recall AI tracking, and activity history with one click.
- **Advanced Network & Low Latency:** Disable Windows Network Throttling and optimize Nagle's algorithm (`TCPNoDelay` / `TcpAckFrequency`) to minimize latency in online games.
- **System Restore Integration:** Create a Windows System Restore Point with one click before applying critical system tweaks.
- **Built-in Component Management (Debloat):** Inspect and remove bundled components such as Microsoft Edge and OneDrive.

### 🛠️ Advanced System Tools
- **Smart DNS Benchmark & Switcher:** Benchmark popular, trusted global DNS providers (Cloudflare, Google, Quad9, AdGuard, Control D, OpenDNS, Yandex) in a live millisecond race. Apply the fastest DNS to your active network adapter in one click, flush DNS cache, or reset to automatic DHCP anytime.
- **Multi-Audio Output & Equalizer (Dual Audio):** Stream Windows audio simultaneously to multiple output devices (headphones, monitor speakers, TVs, USB/Bluetooth audio) with ultra-low latency using a native WASAPI Loopback bridge—no virtual audio cables or extra drivers required. Control each device's volume independently, mute/unmute, and verify channels with a built-in test chime.
- **Display Blackout & Sleep Manager:** Independently blackout selected monitors with a borderless, OLED-friendly black overlay without disturbing open windows, or put all displays into hardware sleep (`SC_MONITORPOWER`) immediately or on a timer. Automatically detects real monitor model names via Windows EDID.
- **Bulk App Installer (Winget):** Silently install popular browsers, developer tools, gaming platforms, and utilities from Microsoft's official Winget repository in one click.
- **Folder Compressor (Compact OS Engine):** Compress large game and application folders using native Windows compression algorithms (`XPRESS4K`, `XPRESS8K`, `XPRESS16K`, `LZX`) to save gigabytes of disk space without performance loss.
- **Desktop Layout Manager:** Back up desktop icon positions as named profiles and restore scrambled layouts in seconds after monitor or resolution changes.
- **Secure File Shredder:** Permanently destroy sensitive files and folders using a 3-pass random overwrite algorithm (DoD 5220.22-M style) with built-in system directory protection.
- **Shutdown Scheduler & Smart Download Guard:**
  - Schedule automatic shutdowns via countdown timer or exact clock time.
  - **Smart Shutdown:** Monitor live download speed and automatically shut down your PC safely once downloads finish and speed stays below your threshold (`MB/s`).
- **Scheduled Task Manager:** Create, inspect, trigger, and delete custom Windows Task Scheduler automations for `.exe`, `.bat`, or `.ps1` scripts.

### 🌟 User Experience & System Integration
- **System Tray Support:** Keep Ü Toolbox running quietly in the system tray with minimal resource footprint and one-click RAM cleanup.
- **Modern Dark & Light Themes:** Smooth, eye-friendly Dark and Light UI themes with fully bundled offline fonts (`Outfit` & FontAwesome).
- **Full Bilingual Support:** Switch dynamically between English and Turkish instantly.
- **Built-in Auto-Updater:** Check for and install new releases directly inside the app.

---

## 💻 Development & Building from Source
Follow these steps to run the project locally or contribute:

### Requirements
- [Node.js](https://nodejs.org/) (v18+ recommended)
- Windows 11

### 1. Clone & Install
```bash
# Clone the repository
git clone https://github.com/obteknoloji/u-toolbox.git
# Enter the project directory
cd u-toolbox
# Install dependencies
npm install
```

### 2. Run in Development Mode
Start with hot-reload enabled:
```bash
npm run electron:dev
```

### 3. Build & Package (.exe)
To build an installable Windows `.exe` package:
```bash
npm run electron:build
```
The compiled installer will be generated inside the `release/` directory.

## Tech Stack
- **Electron.js:** Desktop shell and OS integration.
- **Vite:** Fast frontend bundler and HMR.
- **Vanilla JS & CSS3:** Lightweight, framework-free frontend with zero runtime bloat.
- **Koffi (FFI):** Direct, C-speed Foreign Function Interface into native Windows DLLs (`Kernel32.dll`, `Ntdll.dll`, `Advapi32.dll`, `Psapi.dll`, `User32.dll`).
- **C# / WASAPI CoreAudio Engine (`AudioBridge`):** Standalone native loopback capture and multi-device render bridge.

## Contributing
Contributions are always welcome! Feel free to open an Issue to report bugs or suggest features, or submit a Pull Request.
