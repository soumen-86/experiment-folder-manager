const { contextBridge, ipcRenderer, clipboard } = require('electron');
const path = require('path');

contextBridge.exposeInMainWorld('api', {
  sep: path.sep,
  joinPath: (...parts) => path.join(...parts),
  loadStore: () => ipcRenderer.invoke('store:load'),
  saveStore: (data) => ipcRenderer.invoke('store:save', data),
  getStorePath: () => ipcRenderer.invoke('store:path'),
  setPin: (flag) => ipcRenderer.invoke('window:set-pin', flag),
  selectDir: (defaultPath) => ipcRenderer.invoke('dialog:select-dir', defaultPath),
  ensureDirs: (dirs) => ipcRenderer.invoke('fs:ensure-dirs', dirs),
  renameDir: (oldPath, newPath) => ipcRenderer.invoke('fs:rename-dir', { oldPath, newPath }),
  inspectDir: (dirPath) => ipcRenderer.invoke('fs:inspect-dir', dirPath),
  removeDir: (dirPath) => ipcRenderer.invoke('fs:remove-dir', dirPath),
  openDir: (dirPath) => ipcRenderer.invoke('fs:open-dir', dirPath),
  openStoreDir: () => ipcRenderer.invoke('fs:open-store-dir'),
  scanTargets: (targets) => ipcRenderer.invoke('fs:scan', targets),
  configureWatcher: (config) => ipcRenderer.invoke('watcher:configure', config),
  onWatcherUpdate: (cb) => ipcRenderer.on('watcher:update', (_e, payload) => cb(payload)),
  copyText: (text) => clipboard.writeText(text)
});
