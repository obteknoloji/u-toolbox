const { exec } = require('child_process');

function register({ ipcMain }) {
  ipcMain.handle('get-pc-usage-history', async () => {
    return new Promise((resolve) => {
      const psCommand = `
            $ErrorActionPreference = 'SilentlyContinue';
            $startTime = (Get-Date).AddDays(-30);
            $events = Get-WinEvent -FilterHashtable @{LogName='System'; Id=6005,6006,1,42; StartTime=$startTime};
            if ($null -ne $events) {
                $events | Select-Object Id, @{n='Time';e={$_.TimeCreated.ToString('o')}} | ConvertTo-Json -Compress
            } else {
                '[]'
            }
        `;
      const base64Script = Buffer.from(psCommand, 'utf16le').toString('base64');

      exec(`powershell -NoProfile -ExecutionPolicy Bypass -EncodedCommand ${base64Script}`, { windowsHide: true, maxBuffer: 1024 * 1024 * 5 }, (error, stdout) => {
        if (error) {
          console.error('Event Log Error:', error);
          resolve([]);
        } else {
          try {
            const data = JSON.parse(stdout.trim());
            resolve(Array.isArray(data) ? data : (data ? [data] : []));
          } catch (e) {
            console.error('JSON Parse Error:', e);
            resolve([]);
          }
        }
      });
    });
  });
}

module.exports = { register };
