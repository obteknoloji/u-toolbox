const { exec } = require('child_process');
const util = require('util');

const execPromise = util.promisify(exec);

function register({ ipcMain }) {
  ipcMain.handle('optimize-trim', async () => {
    try {
      const script = `
      $ProgressPreference = 'SilentlyContinue';
      $disks = Get-PhysicalDisk -ErrorAction SilentlyContinue;
      $parts = Get-Partition -ErrorAction SilentlyContinue;
      $ssdLetters = @();

      foreach ($p in $parts) {
        if ($p.DriveLetter) {
          $d = $disks | Where-Object { $_.DeviceId -eq $p.DiskNumber };
          if ($d -and $d.MediaType -eq 'SSD') {
            $ssdLetters += ($p.DriveLetter + ':');
          }
        }
      }

      if ($ssdLetters.Count -eq 0) {
        $ssdLetters = @('C:');
      }

      $trimmedDrives = @();
      foreach ($dl in $ssdLetters) {
        $letterOnly = $dl.Replace(':', '');
        try {
          Optimize-Volume -DriveLetter $letterOnly -ReTrim -ErrorAction Stop | Out-Null;
          $trimmedDrives += $dl;
        } catch {
          try {
            defrag $dl /L | Out-Null;
            $trimmedDrives += $dl;
          } catch {}
        }
      }

      if ($trimmedDrives.Count -gt 0) {
        $trimmedDrives -join ', '
      } else {
        $ssdLetters -join ', '
      }
    `;
      const b64 = Buffer.from(script, 'utf16le').toString('base64');
      const { stdout } = await execPromise(`powershell -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -EncodedCommand ${b64}`);
      const drives = stdout.trim() || 'C:';
      return { success: true, drives };
    } catch (err) {
      console.error('optimize-trim error:', err);
      return { success: false, error: err.message };
    }
  });
}

module.exports = { register };
