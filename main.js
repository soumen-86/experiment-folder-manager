const { app, BrowserWindow, ipcMain, dialog, shell, Menu } = require('electron');
const path = require('path');
const fs = require('fs');

let mainWindow = null;
let watchTimer = null;
let watchConfig = null;
let prevCounts = new Map();

const STORE_PATH = path.join(app.getPath('userData'), 'store_v2.json');

function createDefaultStore() {
  return {
    settings: {
      lang: 'ja',
      autoCopy: false,
      alwaysOnTop: false,
      colorDone: '#16a34a',
      colorPending: '#dc2626'
    },
    activeProfileId: 'default',
    profiles: [
      {
        id: 'default',
        name: 'Default',
        rootPath: '',
        createMode: 'batch',
        activeTableId: 'tbl_1',
        tables: [
          {
            id: 'tbl_1',
            name: '表1',
            requiredCount: 1,
            requiredExt: '.tif',
            columns: ['', ''],
            rows: [['', '']]
          }
        ],
        skippedKeys: []
      }
    ],
    logs: []
  };
}

function loadStore() {
  try {
    if (fs.existsSync(STORE_PATH)) {
      const raw = fs.readFileSync(STORE_PATH, 'utf-8');
      const parsed = JSON.parse(raw);
      return { ...createDefaultStore(), ...parsed };
    }
  } catch (err) {
    console.error('Failed to load store:', err);
  }
  return createDefaultStore();
}

function saveStore(data) {
  try {
    fs.mkdirSync(path.dirname(STORE_PATH), { recursive: true });
    fs.writeFileSync(STORE_PATH, JSON.stringify(data, null, 2), 'utf-8');
    return true;
  } catch (err) {
    console.error('Failed to save store:', err);
    return false;
  }
}

function countMatchingFiles(dirPath, ext) {
  if (!dirPath || !fs.existsSync(dirPath)) return { exists: false, count: 0 };
  try {
    const entries = fs.readdirSync(dirPath, { withFileTypes: true });
    const normExt = (ext || '*').trim().toLowerCase();
    let count = 0;
    for (const entry of entries) {
      if (!entry.isFile()) continue;
      if (normExt === '*' || normExt === '') {
        count++;
      } else {
        const targetExt = normExt.startsWith('.') ? normExt : '.' + normExt;
        if (entry.name.toLowerCase().endsWith(targetExt)) {
          count++;
        }
      }
    }
    return { exists: true, count };
  } catch {
    return { exists: false, count: 0 };
  }
}

function createWindow() {
  Menu.setApplicationMenu(null);
  const store = loadStore();

  mainWindow = new BrowserWindow({
    width: 580,
    height: 680,
    minWidth: 420,
    minHeight: 460,
    alwaysOnTop: Boolean(store.settings?.alwaysOnTop),
    backgroundColor: '#ffffff',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });

  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith('file://')) {
      event.preventDefault();
    }
  });

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (watchTimer) clearInterval(watchTimer);
  if (process.platform !== 'darwin') app.quit();
});

ipcMain.handle('store:load', () => loadStore());
ipcMain.handle('store:save', (_e, data) => saveStore(data));
ipcMain.handle('store:path', () => STORE_PATH);

ipcMain.handle('window:set-pin', (_e, flag) => {
  if (mainWindow) {
    const next = Boolean(flag);
    mainWindow.setAlwaysOnTop(next);
    if (!next) {
      mainWindow.moveTop();
      mainWindow.focus();
    }
    return mainWindow.isAlwaysOnTop();
  }
  return false;
});

ipcMain.handle('dialog:select-dir', async (_e, defaultPath) => {
  const result = await dialog.showOpenDialog(mainWindow, {
    defaultPath: defaultPath && fs.existsSync(defaultPath) ? defaultPath : undefined,
    properties: ['openDirectory', 'createDirectory']
  });
  if (result.canceled || result.filePaths.length === 0) return null;
  return result.filePaths[0];
});

ipcMain.handle('fs:ensure-dirs', (_e, dirs) => {
  let created = 0;
  for (const dir of dirs) {
    if (!dir || !path.isAbsolute(dir)) continue;
    try {
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
        created++;
      }
    } catch (err) {
      console.error('mkdir error:', dir, err);
    }
  }
  return { created };
});

function isSafeTargetPath(targetPath) {
  if (!targetPath || typeof targetPath !== 'string' || !path.isAbsolute(targetPath)) {
    return false;
  }
  const resolved = path.resolve(targetPath);
  const parsedRoot = path.parse(resolved).root;
  if (resolved === parsedRoot) return false;

  const protectedDirs = [
    app.getPath('home'),
    app.getPath('userData'),
    app.getPath('desktop'),
    app.getPath('documents')
  ].map((p) => path.resolve(p).toLowerCase());

  if (protectedDirs.includes(resolved.toLowerCase())) return false;
  return true;
}

ipcMain.handle('fs:rename-dir', (_e, { oldPath, newPath }) => {
  if (!isSafeTargetPath(oldPath) || !isSafeTargetPath(newPath)) {
    return { ok: false, error: 'Invalid or protected path' };
  }
  try {
    if (oldPath === newPath) return { ok: true };
    if (fs.existsSync(oldPath)) {
      if (fs.existsSync(newPath)) return { ok: false, error: 'Target already exists' };
      fs.renameSync(oldPath, newPath);
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

ipcMain.handle('fs:inspect-dir', (_e, dirPath) => {
  if (!dirPath || !fs.existsSync(dirPath)) return { exists: false, totalFiles: 0, lines: [] };
  const lines = [];
  let totalFiles = 0;

  function countExts(folder) {
    const extMap = new Map();
    const stack = [folder];
    while (stack.length > 0) {
      const cur = stack.pop();
      for (const entry of fs.readdirSync(cur, { withFileTypes: true })) {
        if (entry.isDirectory()) {
          stack.push(path.join(cur, entry.name));
        } else if (entry.isFile()) {
          const ext = path.extname(entry.name).toLowerCase() || '(拡張子なし)';
          extMap.set(ext, (extMap.get(ext) || 0) + 1);
          totalFiles++;
        }
      }
    }
    return extMap;
  }

  try {
    const rootExtMap = new Map();
    for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
      const full = path.join(dirPath, entry.name);
      if (entry.isDirectory()) {
        const subExts = countExts(full);
        const parts = Array.from(subExts.entries()).map(([ext, cnt]) => `${cnt}個の${ext}`);
        lines.push(`・${entry.name}${parts.length ? '  ' + parts.join(', ') : ''}`);
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase() || '(拡張子なし)';
        rootExtMap.set(ext, (rootExtMap.get(ext) || 0) + 1);
        totalFiles++;
      }
    }
    if (rootExtMap.size > 0) {
      const parts = Array.from(rootExtMap.entries()).map(([ext, cnt]) => `${cnt}個の${ext}`);
      lines.unshift(`・(直下ファイル)  ${parts.join(', ')}`);
    }
  } catch (err) {
    return { exists: true, totalFiles, lines, error: err.message };
  }
  return { exists: true, totalFiles, lines };
});

ipcMain.handle('fs:remove-dir', async (_e, dirPath) => {
  if (!isSafeTargetPath(dirPath)) return { ok: false, error: 'Invalid or protected path' };
  const resolved = path.resolve(dirPath);
  try {
    if (fs.existsSync(resolved)) {
      try {
        await shell.trashItem(resolved);
      } catch {
        fs.rmSync(resolved, { recursive: true, force: true });
      }
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

ipcMain.handle('fs:open-dir', async (_e, dirPath) => {
  if (!dirPath) return { ok: false, error: 'Empty path' };
  let target = dirPath;
  if (!fs.existsSync(target)) {
    let parent = path.dirname(target);
    while (parent && parent !== path.dirname(parent) && !fs.existsSync(parent)) {
      parent = path.dirname(parent);
    }
    if (fs.existsSync(parent)) {
      target = parent;
    } else {
      return { ok: false, error: 'Path does not exist' };
    }
  }
  const errMsg = await shell.openPath(target);
  return { ok: !errMsg, error: errMsg || null, opened: target };
});

ipcMain.handle('fs:open-store-dir', async () => {
  const errMsg = await shell.openPath(path.dirname(STORE_PATH));
  return { ok: !errMsg, error: errMsg || null };
});

ipcMain.handle('fs:scan', (_e, { targets, checkPaths }) => {
  const results = {};
  for (const t of (targets || [])) {
    results[t.key] = countMatchingFiles(t.path, t.ext);
  }
  const existsMap = {};
  for (const p of (checkPaths || [])) {
    existsMap[p] = Boolean(p && fs.existsSync(p));
  }
  return { results, existsMap };
});

ipcMain.handle('watcher:configure', (_e, config) => {
  watchConfig = config;
  prevCounts.clear();

  if (watchConfig && Array.isArray(watchConfig.targets)) {
    for (const t of watchConfig.targets) {
      const res = countMatchingFiles(t.path, t.ext);
      prevCounts.set(t.key, res.count);
    }
  }

  if (watchTimer) clearInterval(watchTimer);
  if (!watchConfig || !watchConfig.targets || watchConfig.targets.length === 0) return;

  watchTimer = setInterval(() => {
    if (!mainWindow || mainWindow.isDestroyed() || !watchConfig) return;
    const events = [];
    let changed = false;

    for (const t of watchConfig.targets) {
      const res = countMatchingFiles(t.path, t.ext);
      const prev = prevCounts.get(t.key) ?? 0;
      if (res.count !== prev) {
        changed = true;
        const delta = res.count - prev;
        prevCounts.set(t.key, res.count);
        if (delta > 0) {
          events.push({
            timestamp: new Date().toISOString(),
            key: t.key,
            label: t.label,
            path: t.path,
            ext: t.ext,
            delta,
            count: res.count,
            requiredCount: t.requiredCount,
            completed: res.count >= t.requiredCount
          });
        }
      }
    }

    if (changed) {
      mainWindow.webContents.send('watcher:update', { events });
    }
  }, 1500);
});
