const os = require('os');

let cachedOsVersion = null;
let cachedHardwareInfo = null;

function register({ ipcMain, si }) {
  ipcMain.handle('get-system-info', async () => {
    const uptimeSecs = os.uptime();
    const days = Math.floor(uptimeSecs / (3600 * 24));
    const hours = Math.floor((uptimeSecs % (3600 * 24)) / 3600);
    const minutes = Math.floor((uptimeSecs % 3600) / 60);

    if (!cachedOsVersion) {
      const osData = await si.osInfo();
      const isWin11 = parseInt(os.release().split('.')[2], 10) >= 22000 && osData.distro.includes('10');
      const osVerName = isWin11 ? osData.distro.replace('10', '11') : osData.distro;
      cachedOsVersion = `${osVerName} (${osData.build})`;
    }

    return {
      osVersion: cachedOsVersion,
      uptimeRaw: { days, hours, minutes }
    };
  });

  ipcMain.handle('get-hardware-info', async () => {
    if (cachedHardwareInfo) return cachedHardwareInfo;

    const [cpuData, baseboard, memLayout, graphics, diskLayout] = await Promise.all([
      si.cpu(),
      si.baseboard(),
      si.memLayout(),
      si.graphics(),
      si.diskLayout()
    ]);

    const cpuName = `${cpuData.manufacturer} ${cpuData.brand}`.replace(/  +/g, ' ');
    const mbName = `${baseboard.manufacturer} ${baseboard.model}`;
    const ramSlots = memLayout.length;
    const ramName = memLayout.length > 0 ? `${memLayout[0].manufacturer} ${memLayout[0].partNum}`.trim() : 'Bilinmeyen RAM';
    const totalRamGB = Math.round(os.totalmem() / (1024 * 1024 * 1024));

    const gpus = graphics.controllers.map(g => ({
      name: g.model || 'Bilinmeyen GPU',
      vramGB: g.vram ? Math.round(g.vram / 1024) : 0
    }));

    const disks = diskLayout.map(d => ({
      name: d.name || d.vendor || 'Bilinmeyen Disk',
      type: d.type === 'HD' ? 'HDD' : (d.type || 'HDD/SSD'),
      sizeGB: Math.round(d.size / (1024 * 1024 * 1024))
    }));

    cachedHardwareInfo = {
      mb: mbName,
      cpu: cpuName,
      ram: ramName,
      ramSlots,
      totalRamGB,
      gpus,
      disks
    };
    return cachedHardwareInfo;
  });

  ipcMain.handle('get-usage-stats', async () => {
    const totalMemory = os.totalmem();
    const freeMemory = os.freemem();
    const usedMemory = totalMemory - freeMemory;
    const ramUsageProc = Math.round((usedMemory / totalMemory) * 100) + '%';
    const usedGB = (usedMemory / (1024 * 1024 * 1024)).toFixed(1);
    const totalGB = Math.round(totalMemory / (1024 * 1024 * 1024));

    const uptimeSecs = os.uptime();
    const days = Math.floor(uptimeSecs / (3600 * 24));
    const hours = Math.floor((uptimeSecs % (3600 * 24)) / 3600);
    const minutes = Math.floor((uptimeSecs % 3600) / 60);

    return {
      ramUsage: ramUsageProc,
      usedGB,
      uptimeRaw: { days, hours, minutes },
      hardware: { ram: totalGB + ' GB' }
    };
  });
}

module.exports = { register };
