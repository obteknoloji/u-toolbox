const { spawn } = require('child_process');
const { getFolderStats } = require('./cleaner');

function register({ ipcMain, dialog, getMainWindow }) {
  ipcMain.handle('fc-select-folder', async () => {
    const result = await dialog.showOpenDialog(getMainWindow(), {
      properties: ['openDirectory']
    });
    if (result.canceled || result.filePaths.length === 0) return null;
    return result.filePaths[0];
  });

  ipcMain.handle('fc-analyze-folder', async (event, dirPath) => {
    return new Promise(async (resolve) => {
      let fileCount = 0;
      let totalSize = 0;

      try {
        const stats = await getFolderStats(dirPath);
        fileCount = stats.files;
        totalSize = stats.size;
      } catch (e) {}

      const proc = spawn('compact', ['/q', `/s:${dirPath}`], { cwd: dirPath, windowsHide: true });
      let output = '';

      proc.stdout.on('data', (data) => { output += data.toString(); });

      proc.on('close', async () => {
        let compressedSize = totalSize;
        try {
          const lines = output.split('\n').map(l => l.trim()).filter(l => l.length > 0);
          let ratioLineIdx = lines.findIndex(l => l.toLowerCase().includes('ratio') || l.toLowerCase().includes('oran'));
          if (ratioLineIdx > 0) {
            const sizeLine = lines[ratioLineIdx - 1];
            const matches = sizeLine.match(/[0-9.,]*[0-9][0-9.,]*/g);
            if (matches && matches.length >= 2) {
              const parseNum = (str) => parseInt(str.replace(/[.,]/g, ''), 10);
              const parsedTotal = parseNum(matches[0]);
              compressedSize = parseNum(matches[1]);
              if (totalSize === 0) totalSize = parsedTotal;
            }
          }
        } catch (err) {}

        resolve({ size: totalSize, compressedSize: compressedSize, count: fileCount });
      });
    });
  });

  ipcMain.handle('fc-compress-folder', async (event, dirPath, mode, force) => {
    return new Promise((resolve) => {
      const args = ['/c', `/s:${dirPath}`, '/a', '/i', `/exe:${mode}`];
      if (force) args.push('/f');
      args.push('*');

      const proc = spawn('compact', args, { cwd: dirPath, windowsHide: true });
      let processedFiles = 0;

      proc.stdout.on('data', (data) => {
        const output = data.toString();
        const lines = output.split('\n');
        for (const line of lines) {
          if (line.includes('[OK]') || line.includes('[ERR]')) {
            processedFiles++;
            event.sender.send('fc-progress', { processedFiles });
          }
        }
      });

      proc.on('close', (code) => {
        resolve({ success: code === 0 || processedFiles > 0 });
      });

      proc.on('error', (err) => {
        resolve({ success: false, message: err.message });
      });
    });
  });

  ipcMain.handle('fc-uncompress-folder', async (event, dirPath) => {
    return new Promise((resolve) => {
      const args = ['/u', `/s:${dirPath}`, '/a', '/i', '*'];
      const proc = spawn('compact', args, { cwd: dirPath, windowsHide: true });

      let processedFiles = 0;
      proc.stdout.on('data', (data) => {
        const output = data.toString();
        const lines = output.split('\n');
        for (const line of lines) {
          if (line.includes('[OK]') || line.includes('[ERR]')) {
            processedFiles++;
            event.sender.send('fc-progress', { processedFiles });
          }
        }
      });

      proc.on('close', (code) => {
        resolve({ success: code === 0 || processedFiles > 0 });
      });
      proc.on('error', (err) => {
        resolve({ success: false, message: err.message });
      });
    });
  });
}

module.exports = { register };
