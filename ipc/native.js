const os = require('os');

let koffiLoaded = false;
let OpenProcess, CloseHandle, EmptyWorkingSet, K32EnumProcesses, RtlAdjustPrivilege, PostMessageA, GetDesktopWindow;

function initKoffi() {
  if (koffiLoaded) return;
  try {
    const koffi = require('koffi');
    const kernel32 = koffi.load('kernel32.dll');
    const psapi = koffi.load('psapi.dll');
    const ntdll = koffi.load('ntdll.dll');
    const user32 = koffi.load('user32.dll');

    OpenProcess = kernel32.func('void *__stdcall OpenProcess(uint32 dwDesiredAccess, bool bInheritHandle, uint32 dwProcessId)');
    CloseHandle = kernel32.func('bool __stdcall CloseHandle(void *hObject)');
    EmptyWorkingSet = psapi.func('int __stdcall EmptyWorkingSet(void *hProcess)');
    K32EnumProcesses = kernel32.func('bool __stdcall K32EnumProcesses(_Out_ uint32 *lpidProcess, uint32 cb, _Out_ uint32 *lpcbNeeded)');
    RtlAdjustPrivilege = ntdll.func('int __stdcall RtlAdjustPrivilege(uint32 Privilege, bool Enable, bool CurrentThread, _Out_ bool *Enabled)');
    PostMessageA = user32.func('bool __stdcall PostMessageA(intptr_t hWnd, uint32 Msg, uintptr_t wParam, intptr_t lParam)');
    GetDesktopWindow = user32.func('intptr_t __stdcall GetDesktopWindow()');

    koffiLoaded = true;
  } catch (e) {
    console.error('Koffi init error:', e);
  }
}

async function performRamCleanup() {
  const memBefore = os.totalmem() - os.freemem();

  initKoffi();
  if (koffiLoaded) {
    try {
      const prev = Buffer.alloc(1);
      RtlAdjustPrivilege(20, true, false, prev);
    } catch (e) {}

    const processIds = Buffer.alloc(4096 * 4);
    const bytesReturned = Buffer.alloc(4);
    if (K32EnumProcesses(processIds, processIds.length, bytesReturned)) {
      const numProcesses = Math.min(4096, Math.floor(bytesReturned.readUInt32LE(0) / 4));
      for (let i = 0; i < numProcesses; i++) {
        const pid = processIds.readUInt32LE(i * 4);
        if (pid <= 4) continue; // Skip System Idle (0) & System (4)
        const hProcess = OpenProcess(0x0100 | 0x0400, false, pid); // PROCESS_SET_QUOTA | PROCESS_QUERY_INFORMATION
        if (hProcess && hProcess !== BigInt(0) && hProcess !== null) {
          try {
            EmptyWorkingSet(hProcess);
          } catch (e) {
          } finally {
            try { CloseHandle(hProcess); } catch (e) {}
          }
        }
      }
    }
  }

  // Allow OS to flush Standby pages before reading free memory
  await new Promise(r => setTimeout(r, 1000));

  const memAfter = os.totalmem() - os.freemem();
  const freedBytes = memBefore - memAfter;
  const freedMB = Math.max(0, (freedBytes / (1024 * 1024))).toFixed(0);

  return {
    success: true,
    beforeMB: (memBefore / (1024 * 1024)).toFixed(0),
    afterMB: (memAfter / (1024 * 1024)).toFixed(0),
    freedMB: freedMB
  };
}

function postMonitorSleep() {
  initKoffi();
  if (koffiLoaded && PostMessageA) {
    PostMessageA(0xffff, 0x0112, 0xf170, 2);
    return true;
  }
  return false;
}

function getDesktopHwnd() {
  if (koffiLoaded && GetDesktopWindow) {
    return GetDesktopWindow();
  }
  return null;
}

module.exports = {
  initKoffi,
  performRamCleanup,
  postMonitorSleep,
  getDesktopHwnd
};
