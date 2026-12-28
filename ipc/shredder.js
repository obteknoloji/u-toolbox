const path = require('path');
const fs = require('fs/promises');
const crypto = require('crypto');

function isProtectedSystemPath(targetPath) {
  const normalized = path.resolve(targetPath).toLowerCase().replace(/[\\/]+$/, '');
  const sysDrive = (process.env.SystemDrive || 'C:').toLowerCase();
  const protectedPaths = [
    sysDrive,
    `${sysDrive}\\windows`,
    `${sysDrive}\\program files`,
    `${sysDrive}\\program files (x86)`,
    `${sysDrive}\\programdata`,
    `${sysDrive}\\users`,
    `${sysDrive}\\boot`,
    `${sysDrive}\\recovery`
  ];
  return protectedPaths.some(p => normalized === p || normalized === `${p}\\` || (p === `${sysDrive}\\windows` && normalized.startsWith(`${p}\\`)));
}

async function shredSingleFile(filePath, onProgress) {
  const stat = await fs.lstat(filePath);
  if (stat.isSymbolicLink()) {
    await fs.unlink(filePath);
    if (onProgress) onProgress(100);
    return;
  }
  const passes = 3;
  const MAX_CHUNK_SIZE = 4 * 1024 * 1024;
  const chunkSize = stat.size > 0 ? Math.min(MAX_CHUNK_SIZE, stat.size) : 0;

  if (chunkSize > 0) {
    const buffer = Buffer.allocUnsafe(chunkSize);
    for (let i = 0; i < passes; i++) {
      // Fresh random bytes per pass (DoD 5220.22-M style overwrite)
      crypto.randomFillSync(buffer);
      const handle = await fs.open(filePath, 'r+');
      try {
        let bytesWritten = 0;
        while (bytesWritten < stat.size) {
          const sizeToWrite = Math.min(chunkSize, stat.size - bytesWritten);
          await handle.write(buffer, 0, sizeToWrite, bytesWritten);
          bytesWritten += sizeToWrite;
          if (onProgress && stat.size > MAX_CHUNK_SIZE) {
            const currentProgress = Math.round(((i / passes) + (bytesWritten / stat.size / passes)) * 100);
            onProgress(currentProgress);
          }
        }
        await handle.datasync();
      } finally {
        await handle.close();
      }
      if (onProgress) onProgress(Math.round(((i + 1) / passes) * 100));
    }
  } else if (onProgress) {
    onProgress(100);
  }

  const shreddedName = `${filePath}.${crypto.randomBytes(4).toString('hex')}.shredded`;
  try {
    await fs.rename(filePath, shreddedName);
    await fs.unlink(shreddedName);
  } catch (renameErr) {
    await fs.unlink(filePath);
  }
}

async function* getAllFilesAsync(dirPath) {
  const list = await fs.readdir(dirPath, { withFileTypes: true });
  for (const dirent of list) {
    if (dirent.isSymbolicLink()) continue; // Never traverse symlinks/junctions
    const fullPath = path.join(dirPath, dirent.name);
    if (dirent.isDirectory()) {
      yield* getAllFilesAsync(fullPath);
    } else if (dirent.isFile()) {
      yield fullPath;
    }
  }
}

function register({ ipcMain, dialog, Menu, getMainWindow, getTrayLabels }) {
  ipcMain.handle('show-shred-menu', async () => {
    return new Promise((resolve) => {
      let settled = false;
      const done = (val) => {
        if (!settled) {
          settled = true;
          resolve(val);
        }
      };
      const t = getTrayLabels() || {};
      const menu = Menu.buildFromTemplate([
        {
          label: t.sec_shred_btn_file || 'Dosya Seç',
          click: () => done('file')
        },
        {
          label: t.sec_shred_btn_folder || 'Klasör Seç',
          click: () => done('folder')
        },
        { type: 'separator' },
        {
          label: t.btn_back || 'İptal',
          role: 'cancel',
          click: () => done(null)
        }
      ]);
      menu.popup({ window: getMainWindow(), callback: () => done(null) });
    });
  });

  ipcMain.handle('shred-file', async (event, type) => {
    try {
      const t = (getTrayLabels && getTrayLabels()) || {};
      const result = await dialog.showOpenDialog(getMainWindow(), {
        properties: type === 'folder'
          ? ['openDirectory', 'dontAddToRecent']
          : ['openFile', 'multiSelections', 'dontAddToRecent'],
        title: t.shred_dialog_title || 'Güvenli Silinecek Veriyi Seçin',
        filters: type === 'folder' ? [] : [{ name: 'All Files', extensions: ['*'] }]
      });
      if (result.canceled || result.filePaths.length === 0) return { success: false, cancel: true };

      for (const targetPath of result.filePaths) {
        if (isProtectedSystemPath(targetPath)) {
          const tpl = t.shred_err_protected || 'Korunan sistem dizini/dosyası silinemez: {0}';
          return { success: false, message: tpl.replace('{0}', targetPath) };
        }
      }

      const totalTargets = result.filePaths.length;
      for (let idx = 0; idx < totalTargets; idx++) {
        const targetPath = result.filePaths[idx];
        const stats = await fs.lstat(targetPath);

        if (stats.isDirectory()) {
          let fileCount = 0;
          async function countFiles(dir) {
            const list = await fs.readdir(dir, { withFileTypes: true });
            for (const d of list) {
              if (d.isSymbolicLink()) continue;
              if (d.isDirectory()) await countFiles(path.join(dir, d.name));
              else if (d.isFile()) fileCount++;
            }
          }
          await countFiles(targetPath);

          if (fileCount === 0) {
            await fs.rm(targetPath, { recursive: true, force: true });
          } else {
            let i = 0;
            for await (const file of getAllFilesAsync(targetPath)) {
              await shredSingleFile(file);
              if (!event.sender.isDestroyed()) {
                event.sender.send('shred-progress', {
                  percent: Math.round(((i + 1) / fileCount) * 100),
                  fileName: path.basename(file)
                });
              }
              i++;
            }
            await fs.rm(targetPath, { recursive: true, force: true }).catch(() => {});
          }
        } else {
          await shredSingleFile(targetPath, (percent) => {
            if (!event.sender.isDestroyed()) {
              const overallPercent = totalTargets > 1
                ? Math.round(((idx + percent / 100) / totalTargets) * 100)
                : percent;
              event.sender.send('shred-progress', {
                percent: overallPercent,
                fileName: path.basename(targetPath)
              });
            }
          });
        }
      }

      return { success: true };
    } catch (error) {
      console.error('Shred error:', error);
      return { success: false, message: error.message };
    }
  });
}

module.exports = { register };
