const os = require('node:os');
const path = require('node:path');

function getUserDataDir() {
  return process.env.LUMINASTOCK_TEST_USERDATA || path.join(os.tmpdir(), 'luminastock-test-userdata');
}

const app = {
  isPackaged: false,
  getVersion: () => '1.4.3',
  getAppPath: () => process.cwd(),
  getPath: (name) => {
    if (name === 'userData') return getUserDataDir();
    return os.tmpdir();
  },
  getLoginItemSettings: () => ({ openAtLogin: false }),
  setLoginItemSettings: () => {},
  on: () => {},
  whenReady: async () => {},
};

const safeStorage = {
  isEncryptionAvailable: () => process.env.LUMINASTOCK_TEST_SAFESTORAGE === '1',
  encryptString: (str) => Buffer.from(str, 'utf8'),
  decryptString: (buf) => Buffer.from(buf).toString('utf8'),
};

class BrowserWindow {
  static getAllWindows() {
    return [];
  }
}

class Notification {
  constructor() {}
  show() {}
  static isSupported() {
    return false;
  }
}

const ipcMain = {
  handle: () => {},
  on: () => {},
  removeHandler: () => {},
};

const shell = {
  openPath: async () => '',
  showItemInFolder: () => {},
  openExternal: async () => {},
};

const dialog = {
  showSaveDialog: async () => ({ canceled: true }),
  showOpenDialog: async () => ({ canceled: true, filePaths: [] }),
};

const screen = {
  getPrimaryDisplay: () => ({
    workAreaSize: { width: 1920, height: 1080 },
  }),
};

const net = {
  fetch: (...args) => globalThis.fetch(...args),
};

module.exports = {
  app,
  safeStorage,
  BrowserWindow,
  Notification,
  ipcMain,
  shell,
  dialog,
  screen,
  net,
};
