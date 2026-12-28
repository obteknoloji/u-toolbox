const path = require('path');
const fs = require('fs/promises');
const { exec, execFile } = require('child_process');
const util = require('util');

const execPromise = util.promisify(exec);
const execFilePromise = util.promisify(execFile);

const TWEAKS_MAP = {
  'tweak-disable-nagle': {
    check: `IF (((Get-ItemProperty "HKLM:\\SYSTEM\\CurrentControlSet\\Services\\Tcpip\\Parameters\\Interfaces\\*" -Name "TcpAckFrequency" -ErrorAction SilentlyContinue).TcpAckFrequency -contains 1)) { '1' } ELSE { '0' }`,
    on: `Get-ChildItem "HKLM:\\SYSTEM\\CurrentControlSet\\Services\\Tcpip\\Parameters\\Interfaces" | ForEach-Object { Set-ItemProperty -Path $_.PSPath -Name "TcpAckFrequency" -Value 1 -Type DWord; Set-ItemProperty -Path $_.PSPath -Name "TCPNoDelay" -Value 1 -Type DWord }`,
    off: `Get-ChildItem "HKLM:\\SYSTEM\\CurrentControlSet\\Services\\Tcpip\\Parameters\\Interfaces" | ForEach-Object { Remove-ItemProperty -Path $_.PSPath -Name "TcpAckFrequency" -ErrorAction SilentlyContinue; Remove-ItemProperty -Path $_.PSPath -Name "TCPNoDelay" -ErrorAction SilentlyContinue }`,
    reqAdmin: true, type: 'ps'
  },
  'tweak-disable-network-throttle': {
    key: 'HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile', val: 'NetworkThrottlingIndex',
    checkType: 'DWORD', checkVal: '0xffffffff',
    onVal: '0xffffffff', offVal: '0xa', reqAdmin: true, type: 'reg'
  },
  'tweak-system-responsiveness': {
    key: 'HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile', val: 'SystemResponsiveness',
    checkType: 'DWORD', checkVal: '0x0',
    onVal: '0x0', offVal: '0x14', reqAdmin: true, type: 'reg'
  },
  'tweak-disable-gamedvr': {
    check: `IF (((Get-ItemProperty "HKCU:\\System\\GameConfigStore" -Name "GameDVR_Enabled" -ErrorAction SilentlyContinue).GameDVR_Enabled -eq 0)) { '1' } ELSE { '0' }`,
    on: `Set-ItemProperty "HKCU:\\System\\GameConfigStore" -Name "GameDVR_Enabled" -Type DWord -Value 0; If (!(Test-Path "HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\GameDVR")) { New-Item "HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\GameDVR" -Force }; Set-ItemProperty "HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\GameDVR" -Name "AllowGameDVR" -Type DWord -Value 0`,
    off: `Set-ItemProperty "HKCU:\\System\\GameConfigStore" -Name "GameDVR_Enabled" -Type DWord -Value 1; Remove-ItemProperty "HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\GameDVR" -Name "AllowGameDVR" -ErrorAction SilentlyContinue`,
    reqAdmin: true, type: 'ps'
  },
  'tweak-verbose-status': {
    key: 'HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Policies\\System', val: 'verbosestatus',
    checkType: 'DWORD', checkVal: '0x1',
    onVal: '0x1', offDelete: true, reqAdmin: true, type: 'reg'
  },
  'tweak-disable-lock-screen': {
    key: 'HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\Personalization', val: 'NoLockScreen',
    checkType: 'DWORD', checkVal: '0x1',
    onVal: '0x1', offDelete: true, reqAdmin: true, type: 'reg'
  },
  'tweak-ultimate-power': {
    check: `IF ((powercfg /getactivescheme) -match 'e9a42b02-d5df-448d-aa00-03f14749eb61|Ultimate Performance|Nihai Performans') { '1' } ELSE { '0' }`,
    on: `$existing = (powercfg /list | Select-String -Pattern 'Ultimate Performance|Nihai Performans' | Select-Object -First 1); if (-not $existing) { $dup = powercfg -duplicatescheme e9a42b02-d5df-448d-aa00-03f14749eb61; if ($dup -match '([0-9a-fA-F-]{36})') { powercfg /setactive $Matches[1] } } elseif ($existing.Line -match '([0-9a-fA-F-]{36})') { powercfg /setactive $Matches[1] }`,
    off: `powercfg /setactive 381b4222-f694-41f0-9685-ff5bb260df2e`,
    reqAdmin: true, type: 'ps'
  },
  'tweak-hibernate': {
    check: `IF ((Get-ItemProperty HKLM:\\System\\CurrentControlSet\\Control\\Power -ErrorAction SilentlyContinue).HibernateEnabled -eq 0) { '1' } ELSE { '0' }`,
    on: `powercfg.exe /hibernate off`,
    off: `powercfg.exe /hibernate on`,
    reqAdmin: true, type: 'cmd'
  },
  'tweak-hags': {
    check: `$v = (Get-ItemProperty 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\GraphicsDrivers' -Name 'HwSchMode' -ErrorAction SilentlyContinue).HwSchMode; IF ($v -eq 2) { '1' } ELSEIF ($v -eq 1) { '0' } ELSEIF ([Environment]::OSVersion.Version.Build -ge 22000) { '1' } ELSE { '0' }`,
    on: `reg add "HKLM\\SYSTEM\\CurrentControlSet\\Control\\GraphicsDrivers" /v "HwSchMode" /t REG_DWORD /d 2 /f`,
    off: `reg add "HKLM\\SYSTEM\\CurrentControlSet\\Control\\GraphicsDrivers" /v "HwSchMode" /t REG_DWORD /d 1 /f`,
    reqAdmin: true, type: 'cmd'
  },
  'tweak-trim': {
    check: `IF ((fsutil behavior query DisableDeleteNotify) -match '= 0') { '1' } ELSE { '0' }`,
    on: `fsutil behavior set DisableDeleteNotify 0`,
    off: `fsutil behavior set DisableDeleteNotify 1`,
    reqAdmin: true, type: 'cmd'
  },
  'tweak-telemetry': {
    key: 'HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\DataCollection', val: 'AllowTelemetry',
    checkType: 'DWORD', checkVal: '0x0',
    onVal: '0x0', offDelete: true, reqAdmin: true, type: 'reg'
  },
  'tweak-location': {
    key: 'HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\CapabilityAccessManager\\ConsentStore\\location', val: 'Value',
    checkType: 'SZ', checkVal: 'Deny',
    onVal: 'Deny', offVal: 'Allow', reqAdmin: true, type: 'reg'
  },
  'tweak-activity': {
    key: 'HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\System', val: 'PublishUserActivities',
    checkType: 'DWORD', checkVal: '0x0',
    onVal: '0x0', offDelete: true, reqAdmin: true, type: 'reg'
  },
  'tweak-disable-ndu': {
    key: 'HKLM\\SYSTEM\\CurrentControlSet\\Services\\Ndu', val: 'Start',
    checkType: 'DWORD', checkVal: '0x4',
    onVal: '0x4', offVal: '0x2', reqAdmin: true, type: 'reg'
  },
  'tweak-copilot-recall': {
    key: 'HKCU\\Software\\Policies\\Microsoft\\Windows\\WindowsCopilot', val: 'TurnOffWindowsCopilot',
    checkType: 'DWORD', checkVal: '0x1',
    onVal: '1', offDelete: true, reqAdmin: false, type: 'reg',
    extraOn: 'reg add "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\WindowsCopilot" /v "TurnOffWindowsCopilot" /t REG_DWORD /d 1 /f & reg add "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\WindowsAI" /v "DisableAIDataAnalysis" /t REG_DWORD /d 1 /f & reg add "HKCU\\Software\\Policies\\Microsoft\\Windows\\WindowsAI" /v "DisableAIDataAnalysis" /t REG_DWORD /d 1 /f',
    extraOff: 'reg delete "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\WindowsCopilot" /v "TurnOffWindowsCopilot" /f & reg delete "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\WindowsAI" /v "DisableAIDataAnalysis" /f & reg delete "HKCU\\Software\\Policies\\Microsoft\\Windows\\WindowsAI" /v "DisableAIDataAnalysis" /f'
  },
  'tweak-typing-telemetry': {
    key: 'HKCU\\Software\\Microsoft\\Personalization\\Settings', val: 'AcceptedPrivacyPolicy',
    checkType: 'DWORD', checkVal: '0x0',
    onVal: '0', offVal: '1', reqAdmin: false, type: 'reg',
    extraOn: 'reg add "HKCU\\Software\\Microsoft\\InputPersonalization" /v "RestrictImplicitInkCollection" /t REG_DWORD /d 1 /f & reg add "HKCU\\Software\\Microsoft\\InputPersonalization" /v "RestrictImplicitTextCollection" /t REG_DWORD /d 1 /f & reg add "HKCU\\Software\\Microsoft\\InputPersonalization\\TrainedDataStore" /v "HarvestContacts" /t REG_DWORD /d 0 /f',
    extraOff: 'reg add "HKCU\\Software\\Microsoft\\InputPersonalization" /v "RestrictImplicitInkCollection" /t REG_DWORD /d 0 /f & reg add "HKCU\\Software\\Microsoft\\InputPersonalization" /v "RestrictImplicitTextCollection" /t REG_DWORD /d 0 /f'
  },
  'tweak-advertising-id': {
    key: 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\AdvertisingInfo', val: 'Enabled',
    checkType: 'DWORD', checkVal: '0x0',
    onVal: '0', offVal: '1', reqAdmin: false, type: 'reg',
    extraOn: 'reg add "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\AdvertisingInfo" /v "DisabledByGroupPolicy" /t REG_DWORD /d 1 /f',
    extraOff: 'reg delete "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\AdvertisingInfo" /v "DisabledByGroupPolicy" /f'
  },
  'tweak-error-reporting': {
    key: 'HKLM\\SYSTEM\\CurrentControlSet\\Services\\WerSvc', val: 'Start',
    checkType: 'DWORD', checkVal: '0x4',
    onVal: '4', offVal: '3', reqAdmin: true, type: 'reg',
    extraOn: 'reg add "HKCU\\Software\\Microsoft\\Windows\\Windows Error Reporting" /v "Disabled" /t REG_DWORD /d 1 /f & reg add "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\Windows Error Reporting" /v "Disabled" /t REG_DWORD /d 1 /f & sc.exe stop WerSvc',
    extraOff: 'reg delete "HKCU\\Software\\Microsoft\\Windows\\Windows Error Reporting" /v "Disabled" /f & reg delete "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\Windows Error Reporting" /v "Disabled" /f'
  },
  'tweak-classic-context': {
    check: `IF (Test-Path "HKCU:\\Software\\Classes\\CLSID\\{86ca1aa0-34aa-4e8b-a509-50c905bae2a2}\\InprocServer32") { '1' } ELSE { '0' }`,
    on: `New-Item -Path "HKCU:\\Software\\Classes\\CLSID\\{86ca1aa0-34aa-4e8b-a509-50c905bae2a2}\\InprocServer32" -Force | Out-Null; Set-Item -Path "HKCU:\\Software\\Classes\\CLSID\\{86ca1aa0-34aa-4e8b-a509-50c905bae2a2}\\InprocServer32" -Value "" -Force; Stop-Process -Name explorer -Force -ErrorAction SilentlyContinue`,
    off: `Remove-Item -Path "HKCU:\\Software\\Classes\\CLSID\\{86ca1aa0-34aa-4e8b-a509-50c905bae2a2}" -Recurse -Force -ErrorAction SilentlyContinue; Stop-Process -Name explorer -Force -ErrorAction SilentlyContinue`,
    reqAdmin: false, type: 'ps'
  },
  'tweak-remove-bing': {
    key: 'HKCU\\Software\\Policies\\Microsoft\\Windows\\Explorer', val: 'DisableSearchBoxSuggestions',
    checkType: 'DWORD', checkVal: '0x1',
    onVal: '0x1', offDelete: true, reqAdmin: false, type: 'reg', restartExplorer: true
  },
  'tweak-show-hidden': {
    key: 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced', val: 'Hidden',
    checkType: 'DWORD', checkVal: '0x1',
    onVal: '0x1', offVal: '0x2', reqAdmin: false, type: 'reg', restartExplorer: true,
    extraOn: 'reg add HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced /v HideFileExt /t REG_DWORD /d 0 /f',
    extraOff: 'reg add HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced /v HideFileExt /t REG_DWORD /d 1 /f'
  }
};

function register({ ipcMain, getTrayLabels }) {
  const getLabel = (k, fb) => {
    const t = (getTrayLabels && getTrayLabels()) || {};
    return t[k] || fb;
  };
  ipcMain.handle('get-all-tweak-statuses', async (event, tweakIds) => {
    try {
      const results = {};
      if (!Array.isArray(tweakIds) || tweakIds.length === 0) return results;

      let script = '$ProgressPreference = "SilentlyContinue";\n';
      for (const tId of tweakIds) {
        const tweak = TWEAKS_MAP[tId];
        if (!tweak) continue;
        if (tweak.type === 'reg') {
          const escapedVal = String(tweak.checkVal).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          script += `$r = & reg query "${tweak.key}" /v "${tweak.val}" 2>$null; if (($r -join ' ') -match '(?<![0-9a-zA-Z])${escapedVal}(?![0-9a-zA-Z])') { Write-Host "${tId}=1" } else { Write-Host "${tId}=0" };\n`;
        } else if (tweak.type === 'ps' || tweak.type === 'cmd') {
          script += `$r = (& { ${tweak.check} } | Out-String).Trim(); Write-Host "${tId}=$r";\n`;
        }
      }

      const b64 = Buffer.from(script, 'utf16le').toString('base64');
      try {
        const { stdout } = await execFilePromise('powershell.exe', [
          '-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-EncodedCommand', b64
        ], { windowsHide: true, maxBuffer: 5 * 1024 * 1024 });
        const lines = (stdout || '').split(/\r?\n/);
        for (const line of lines) {
          const parts = line.trim().split('=');
          if (parts.length === 2) {
            results[parts[0]] = parts[1] === '1';
          }
        }
      } catch (e) {
        console.error('Batch status check error:', e);
      }

      for (const tId of tweakIds) {
        if (results[tId] === undefined) results[tId] = false;
      }
      return results;
    } catch (err) {
      console.error('get-all-tweak-statuses error:', err);
      return {};
    }
  });

  ipcMain.handle('apply-tweak', async (event, tweakId, enabled) => {
    try {
      const tweak = TWEAKS_MAP[tweakId];
      if (!tweak) return { success: false, message: getLabel('ipc_err_invalid_tweak', 'Geçersiz Tweak ID.') };

      let commands = [];
      if (tweak.type === 'reg') {
        if (enabled) {
          commands.push(`reg add "${tweak.key}" /v "${tweak.val}" /t REG_${tweak.checkType} /d ${tweak.onVal} /f`);
          if (tweak.extraOn) commands.push(tweak.extraOn);
        } else {
          if (tweak.offDelete) {
            commands.push(`reg delete "${tweak.key}" /v "${tweak.val}" /f`);
          } else {
            commands.push(`reg add "${tweak.key}" /v "${tweak.val}" /t REG_${tweak.checkType} /d ${tweak.offVal} /f`);
          }
          if (tweak.extraOff) commands.push(tweak.extraOff);
        }
      } else {
        const scriptContent = enabled ? tweak.on : tweak.off;
        if (tweak.type === 'ps') {
          const b64 = Buffer.from(scriptContent, 'utf16le').toString('base64');
          commands.push(`powershell -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -EncodedCommand ${b64}`);
        } else {
          commands.push(scriptContent);
        }
      }

      let primaryError = null;
      for (let i = 0; i < commands.length; i++) {
        try {
          await execPromise(commands[i], { windowsHide: true });
        } catch (e) {
          if (i === 0 && !(tweak.type === 'reg' && !enabled && tweak.offDelete)) {
            primaryError = e;
          }
        }
      }
      if (primaryError) {
        return { success: false, message: primaryError.message };
      }

      return { success: true, message: 'msg_tweak_applied' };
    } catch (err) {
      return { success: false, message: err.message };
    }
  });

  ipcMain.handle('run-debloat-action', async (event, actionId) => {
    try {
      let scriptContent = '';
      if (actionId === 'btn-uninstall-edge') {
        scriptContent = `
                $edge = Get-AppxPackage -AllUsers *MicrosoftEdge*
                if ($edge) { Remove-AppxPackage -Package $edge.PackageFullName -AllUsers -ErrorAction SilentlyContinue }
                $setup = Get-ChildItem -Path "C:\\Program Files (x86)\\Microsoft\\Edge\\Application" -Filter "setup.exe" -Recurse -ErrorAction SilentlyContinue | Select-Object -First 1
                if ($setup) {
                    Start-Process -FilePath $setup.FullName -ArgumentList "--uninstall --system-level --force-uninstall" -Wait -NoNewWindow
                }
                # Fallback forced delete if setup doesn't work
                Stop-Process -Name msedge -Force -ErrorAction SilentlyContinue
                if (Test-Path "C:\\Program Files (x86)\\Microsoft\\Edge") {
                    Remove-Item -Path "C:\\Program Files (x86)\\Microsoft\\Edge" -Recurse -Force -ErrorAction SilentlyContinue
                }
            `;
      } else if (actionId === 'btn-uninstall-onedrive') {
        scriptContent = `
                $onedriveSys = "$env:SystemRoot\\System32\\OneDriveSetup.exe"
                if (Test-Path $onedriveSys) { Start-Process $onedriveSys -ArgumentList "/uninstall" -Wait }
                $onedriveSys64 = "$env:SystemRoot\\SysWOW64\\OneDriveSetup.exe"
                if (Test-Path $onedriveSys64) { Start-Process $onedriveSys64 -ArgumentList "/uninstall" -Wait }
            `;
      } else {
        return { success: false, message: getLabel('ipc_err_unknown_action', 'Bilinmeyen işlem.') };
      }

      const base64Script = Buffer.from(scriptContent, 'utf16le').toString('base64');
      const cmd = `powershell -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -EncodedCommand ${base64Script}`;
      await execPromise(cmd);
      return { success: true, message: 'msg_tweak_applied' };
    } catch (err) {
      return { success: false, message: getLabel('ipc_err_uninstall_failed', 'Kaldırma başarısız: {0}').replace('{0}', err.message) };
    }
  });

  ipcMain.handle('check-debloat-status', async () => {
    try {
      const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

      let edgeExists = false;
      try {
        await fs.access(edgePath);
        edgeExists = true;
      } catch (e) {
        edgeExists = false;
      }

      let driveExists = false;
      const odPaths = [
        path.join(process.env.LOCALAPPDATA || '', 'Microsoft', 'OneDrive', 'OneDrive.exe'),
        path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Microsoft OneDrive', 'OneDrive.exe')
      ];
      for (const odPath of odPaths) {
        try {
          await fs.access(odPath);
          driveExists = true;
          break;
        } catch (e) {}
      }

      return { edgeInstalled: edgeExists, onedriveInstalled: driveExists };
    } catch (e) {
      return { edgeInstalled: true, onedriveInstalled: true };
    }
  });
}

module.exports = { register };
