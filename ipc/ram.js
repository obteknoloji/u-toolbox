const { performRamCleanup } = require('./native');

function register({ ipcMain }) {
  ipcMain.handle('free-ram', async (event) => {
    try {
      event.sender.send('ram-progress', 20);
      await new Promise(r => setTimeout(r, 600));
      event.sender.send('ram-progress', 50);

      const result = await performRamCleanup();

      event.sender.send('ram-progress', 80);
      await new Promise(r => setTimeout(r, 600));
      event.sender.send('ram-progress', 100);

      return result;
    } catch (err) {
      return { success: false, message: err.message };
    }
  });
}

module.exports = { register };
