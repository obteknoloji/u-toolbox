const path = require('path');
const os = require('os');
const fs = require('fs/promises');
const { exec } = require('child_process');
const util = require('util');

const execPromise = util.promisify(exec);

const DESKTOP_PS_SCRIPT = `
using System;
using System.Runtime.InteropServices;
using System.Collections.Generic;
using System.Text;

#pragma warning disable 0649
#pragma warning disable 0169

public class DesktopManager {
    [DllImport("user32.dll", SetLastError = true)]
    static extern IntPtr FindWindow(string lpClassName, string lpWindowName);

    [DllImport("user32.dll", SetLastError = true)]
    static extern IntPtr FindWindowEx(IntPtr hwndParent, IntPtr hwndChildAfter, string lpszClass, string lpszWindow);

    [DllImport("user32.dll", SetLastError = true)]
    static extern IntPtr SendMessage(IntPtr hWnd, uint Msg, IntPtr wParam, IntPtr lParam);

    [DllImport("user32.dll", SetLastError = true)]
    static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);

    [DllImport("kernel32.dll", SetLastError = true)]
    static extern IntPtr OpenProcess(uint dwDesiredAccess, bool bInheritHandle, uint dwProcessId);

    [DllImport("kernel32.dll", SetLastError = true)]
    static extern bool CloseHandle(IntPtr hObject);

    [DllImport("kernel32.dll", SetLastError = true)]
    static extern IntPtr VirtualAllocEx(IntPtr hProcess, IntPtr lpAddress, uint dwSize, uint flAllocationType, uint flProtect);

    [DllImport("kernel32.dll", SetLastError = true)]
    static extern bool VirtualFreeEx(IntPtr hProcess, IntPtr lpAddress, uint dwSize, uint dwFreeType);

    [DllImport("kernel32.dll", SetLastError = true)]
    static extern bool ReadProcessMemory(IntPtr hProcess, IntPtr lpBaseAddress, IntPtr lpBuffer, int nSize, out IntPtr lpNumberOfBytesRead);

    [DllImport("kernel32.dll", SetLastError = true)]
    static extern bool WriteProcessMemory(IntPtr hProcess, IntPtr lpBaseAddress, IntPtr lpBuffer, int nSize, out IntPtr lpNumberOfBytesWritten);

    const uint LVM_GETITEMCOUNT = 0x1004;
    const uint LVM_GETITEMPOSITION = 0x1010;
    const uint LVM_GETITEMTEXTW = 0x1073;
    const uint LVM_SETITEMPOSITION32 = 0x1031;

    const uint PROCESS_VM_OPERATION = 0x0008;
    const uint PROCESS_VM_READ = 0x0010;
    const uint PROCESS_VM_WRITE = 0x0020;

    const uint MEM_COMMIT = 0x1000;
    const uint MEM_RESERVE = 0x2000;
    const uint MEM_RELEASE = 0x8000;
    const uint PAGE_READWRITE = 0x04;

    struct POINT {
        public int x;
        public int y;
    }

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    struct LVITEMW {
        public uint mask;
        public int iItem;
        public int iSubItem;
        public uint state;
        public uint stateMask;
        public IntPtr pszText;
        public int cchTextMax;
        public int iImage;
        public IntPtr lParam;
        public int iIndent;
        public int iGroupId;
        public uint cColumns;
        public IntPtr puColumns;
        public IntPtr piColFmt;
        public int iGroup;
    }

    static IntPtr GetDesktopListView() {
        IntPtr hProgman = FindWindow("Progman", null);
        IntPtr hDefView = FindWindowEx(hProgman, IntPtr.Zero, "SHELLDLL_DefView", null);
        if (hDefView == IntPtr.Zero) {
            IntPtr hWorkerW = IntPtr.Zero;
            do {
                hWorkerW = FindWindowEx(IntPtr.Zero, hWorkerW, "WorkerW", null);
                hDefView = FindWindowEx(hWorkerW, IntPtr.Zero, "SHELLDLL_DefView", null);
            } while (hDefView == IntPtr.Zero && hWorkerW != IntPtr.Zero);
        }
        if (hDefView != IntPtr.Zero) {
            return FindWindowEx(hDefView, IntPtr.Zero, "SysListView32", "FolderView");
        }
        return IntPtr.Zero;
    }

    public static string GetPositions() {
        IntPtr hListView = GetDesktopListView();
        if (hListView == IntPtr.Zero) return "ERROR: ListView not found";
        uint processId;
        GetWindowThreadProcessId(hListView, out processId);
        IntPtr hProcess = OpenProcess(PROCESS_VM_OPERATION | PROCESS_VM_READ | PROCESS_VM_WRITE, false, processId);
        if (hProcess == IntPtr.Zero) return "ERROR: OpenProcess failed";

        int count = (int)SendMessage(hListView, LVM_GETITEMCOUNT, IntPtr.Zero, IntPtr.Zero);
        StringBuilder sb = new StringBuilder();
        uint itemSize = (uint)Marshal.SizeOf(typeof(LVITEMW));
        uint pointSize = (uint)Marshal.SizeOf(typeof(POINT));
        uint bufferSize = 1024;

        IntPtr pItem = IntPtr.Zero;
        IntPtr pPoint = IntPtr.Zero;
        IntPtr pBuffer = IntPtr.Zero;
        try {
            pItem = VirtualAllocEx(hProcess, IntPtr.Zero, itemSize, MEM_COMMIT | MEM_RESERVE, PAGE_READWRITE);
            pPoint = VirtualAllocEx(hProcess, IntPtr.Zero, pointSize, MEM_COMMIT | MEM_RESERVE, PAGE_READWRITE);
            pBuffer = VirtualAllocEx(hProcess, IntPtr.Zero, bufferSize, MEM_COMMIT | MEM_RESERVE, PAGE_READWRITE);

            for (int i = 0; i < count; i++) {
                LVITEMW item = new LVITEMW();
                item.cchTextMax = 512;
                item.pszText = pBuffer;
                IntPtr pLocalItem = Marshal.AllocHGlobal(Marshal.SizeOf(item));
                Marshal.StructureToPtr(item, pLocalItem, false);
                IntPtr bytesWritten;
                WriteProcessMemory(hProcess, pItem, pLocalItem, Marshal.SizeOf(item), out bytesWritten);
                Marshal.FreeHGlobal(pLocalItem);

                SendMessage(hListView, LVM_GETITEMTEXTW, (IntPtr)i, pItem);
                IntPtr pLocalBuffer = Marshal.AllocHGlobal(1024);
                IntPtr bytesRead;
                ReadProcessMemory(hProcess, pBuffer, pLocalBuffer, 1024, out bytesRead);
                string iconName = Marshal.PtrToStringUni(pLocalBuffer);
                Marshal.FreeHGlobal(pLocalBuffer);

                SendMessage(hListView, LVM_GETITEMPOSITION, (IntPtr)i, pPoint);
                IntPtr pLocalPoint = Marshal.AllocHGlobal(Marshal.SizeOf(typeof(POINT)));
                ReadProcessMemory(hProcess, pPoint, pLocalPoint, Marshal.SizeOf(typeof(POINT)), out bytesRead);
                POINT point = (POINT)Marshal.PtrToStructure(pLocalPoint, typeof(POINT));
                Marshal.FreeHGlobal(pLocalPoint);

                if (!string.IsNullOrEmpty(iconName)) {
                    sb.AppendLine(string.Format("{0}|{1}|{2}", iconName, point.x, point.y));
                }
            }
            return sb.ToString();
        } finally {
            if (pItem != IntPtr.Zero) VirtualFreeEx(hProcess, pItem, 0, MEM_RELEASE);
            if (pPoint != IntPtr.Zero) VirtualFreeEx(hProcess, pPoint, 0, MEM_RELEASE);
            if (pBuffer != IntPtr.Zero) VirtualFreeEx(hProcess, pBuffer, 0, MEM_RELEASE);
            CloseHandle(hProcess);
        }
    }

    public static string SetPositions(string payload) {
        var dict = new Dictionary<string, POINT>();
        var items = payload.Split(new string[] { "||" }, StringSplitOptions.RemoveEmptyEntries);
        foreach(var it in items) {
            var parts = it.Split('|');
            if (parts.Length == 3) {
                POINT pt = new POINT();
                pt.x = int.Parse(parts[1]);
                pt.y = int.Parse(parts[2]);
                dict[parts[0]] = pt;
            }
        }

        IntPtr hListView = GetDesktopListView();
        if (hListView == IntPtr.Zero) return "ERROR: ListView not found";
        uint processId;
        GetWindowThreadProcessId(hListView, out processId);
        IntPtr hProcess = OpenProcess(PROCESS_VM_OPERATION | PROCESS_VM_READ | PROCESS_VM_WRITE, false, processId);
        if (hProcess == IntPtr.Zero) return "ERROR: OpenProcess failed";

        int count = (int)SendMessage(hListView, LVM_GETITEMCOUNT, IntPtr.Zero, IntPtr.Zero);
        uint itemSize = (uint)Marshal.SizeOf(typeof(LVITEMW));
        uint bufferSize = 1024;
        uint pointSize = (uint)Marshal.SizeOf(typeof(POINT));

        IntPtr pItem = IntPtr.Zero;
        IntPtr pBuffer = IntPtr.Zero;
        IntPtr pPoint = IntPtr.Zero;
        try {
            pItem = VirtualAllocEx(hProcess, IntPtr.Zero, itemSize, MEM_COMMIT | MEM_RESERVE, PAGE_READWRITE);
            pBuffer = VirtualAllocEx(hProcess, IntPtr.Zero, bufferSize, MEM_COMMIT | MEM_RESERVE, PAGE_READWRITE);
            pPoint = VirtualAllocEx(hProcess, IntPtr.Zero, pointSize, MEM_COMMIT | MEM_RESERVE, PAGE_READWRITE);

            for (int i = 0; i < count; i++) {
                LVITEMW item = new LVITEMW();
                item.cchTextMax = 512;
                item.pszText = pBuffer;
                IntPtr pLocalItem = Marshal.AllocHGlobal(Marshal.SizeOf(item));
                Marshal.StructureToPtr(item, pLocalItem, false);
                IntPtr bytesWritten;
                WriteProcessMemory(hProcess, pItem, pLocalItem, Marshal.SizeOf(item), out bytesWritten);
                Marshal.FreeHGlobal(pLocalItem);

                SendMessage(hListView, LVM_GETITEMTEXTW, (IntPtr)i, pItem);
                IntPtr pLocalBuffer = Marshal.AllocHGlobal(1024);
                IntPtr bytesRead;
                ReadProcessMemory(hProcess, pBuffer, pLocalBuffer, 1024, out bytesRead);
                string iconName = Marshal.PtrToStringUni(pLocalBuffer);
                Marshal.FreeHGlobal(pLocalBuffer);

                if (!string.IsNullOrEmpty(iconName) && dict.ContainsKey(iconName)) {
                    POINT pt = dict[iconName];
                    IntPtr pLocalPoint = Marshal.AllocHGlobal(Marshal.SizeOf(pt));
                    Marshal.StructureToPtr(pt, pLocalPoint, false);
                    WriteProcessMemory(hProcess, pPoint, pLocalPoint, Marshal.SizeOf(pt), out bytesWritten);
                    Marshal.FreeHGlobal(pLocalPoint);
                    SendMessage(hListView, LVM_SETITEMPOSITION32, (IntPtr)i, pPoint);
                }
            }
            return "SUCCESS";
        } finally {
            if (pItem != IntPtr.Zero) VirtualFreeEx(hProcess, pItem, 0, MEM_RELEASE);
            if (pBuffer != IntPtr.Zero) VirtualFreeEx(hProcess, pBuffer, 0, MEM_RELEASE);
            if (pPoint != IntPtr.Zero) VirtualFreeEx(hProcess, pPoint, 0, MEM_RELEASE);
            CloseHandle(hProcess);
        }
    }
}
`;

function register({ app, ipcMain, screen }) {
  const layoutsFile = path.join(app.getPath('userData'), 'desktop_layouts.json');

  async function getSavedLayouts() {
    try {
      const data = await fs.readFile(layoutsFile, 'utf8');
      return JSON.parse(data);
    } catch (e) {
      return {};
    }
  }

  async function saveLayouts(layouts) {
    await fs.writeFile(layoutsFile, JSON.stringify(layouts, null, 2), 'utf8');
  }

  ipcMain.handle('get-desktop-layouts', async () => {
    return await getSavedLayouts();
  });

  ipcMain.handle('save-desktop-layout', async (event, name) => {
    try {
      const psCommand = `
      $code = @'
${DESKTOP_PS_SCRIPT}
'@
      Add-Type -TypeDefinition $code
      [DesktopManager]::GetPositions()
    `;
      const tmpScriptPath = path.join(os.tmpdir(), 'WinToolboxDesktopSave.ps1');
      await fs.writeFile(tmpScriptPath, psCommand, 'utf8');
      const { stdout, stderr } = await execPromise(`powershell -NoProfile -ExecutionPolicy Bypass -File "${tmpScriptPath}"`);
      await fs.unlink(tmpScriptPath).catch(() => {});

      if (stdout.includes('ERROR:')) throw new Error(stdout);

      const positions = stdout.trim().split(/\r?\n/).filter(l => l.trim().length > 0).map(l => {
        const parts = l.trim().split('|');
        return { name: parts[0], x: parseInt(parts[1], 10), y: parseInt(parts[2], 10) };
      });

      if (positions.length === 0) throw new Error('No icons found. Stderr: ' + stderr + ' | Stdout: ' + stdout);

      const displays = screen.getAllDisplays();
      const resolutions = displays.map(d => `${d.size.width}x${d.size.height}`);

      const layouts = await getSavedLayouts();
      layouts[name] = {
        createdAt: new Date().toISOString(),
        icons: positions,
        monitorInfo: {
          count: displays.length,
          resolutions: resolutions
        }
      };
      await saveLayouts(layouts);
      return { success: true };
    } catch (err) {
      return { success: false, message: err.message };
    }
  });

  ipcMain.handle('restore-desktop-layout', async (event, name) => {
    try {
      const layouts = await getSavedLayouts();
      if (!layouts[name]) throw new Error('Layout not found');
      const layout = layouts[name];

      const payload = layout.icons.map(ic => `${ic.name}|${ic.x}|${ic.y}`).join('||');

      const psCommand = `
      $code = @'
${DESKTOP_PS_SCRIPT}
'@
      Add-Type -TypeDefinition $code
      [DesktopManager]::SetPositions('${payload.replace(/'/g, "''")}')
    `;

      const tmpScriptPath = path.join(os.tmpdir(), 'WinToolboxDesktopRestore.ps1');
      await fs.writeFile(tmpScriptPath, psCommand, 'utf8');
      await execPromise(`powershell -NoProfile -ExecutionPolicy Bypass -File "${tmpScriptPath}"`);
      await fs.unlink(tmpScriptPath).catch(() => {});

      return { success: true };
    } catch (err) {
      return { success: false, message: err.message };
    }
  });

  ipcMain.handle('delete-desktop-layout', async (event, name) => {
    try {
      const layouts = await getSavedLayouts();
      delete layouts[name];
      await saveLayouts(layouts);
      return { success: true };
    } catch (err) {
      return { success: false, message: err.message };
    }
  });
}

module.exports = { register };
