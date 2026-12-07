const I18N = {
  ja: {
    'tab.select': '選択',
    'tab.setup': '構成',
    'tab.status': '状態',
    'tab.log': 'ログ',
    'tab.settings': '設定',
    'select.skip': 'スキップ',
    'select.unskip': 'スキップ解除',
    'common.open': '開く',
    'common.copy': 'コピー',
    'common.copied': 'コピー済',
    'common.browse': '参照',
    'common.refresh': '更新',
    'setup.new': '新規',
    'setup.rename': '名前変更',
    'setup.delete': '削除',
    'setup.deleteTableConfirm': 'を削除しますか？',
    'setup.root': '保存先',
    'setup.rule': '完了条件',
    'setup.modeBatch': '一括作成',
    'setup.modeSelect': '逐次作成',
    'setup.applyCreate': '保存して作成',
    'setup.appliedMsg': '完了',
    'setup.colHeaderPh': '項目名',
    'setup.colTrialPh': '試行回数',
    'setup.valPh': '値',
    'setup.attachTo': '配置先',
    'setup.attachRoot': 'ルート (保存先直下)',
    'status.tree': 'ツリー',
    'status.table': '表',
    'status.incompleteOnly': '未達のみ',
    'log.clear': '消去',
    'log.empty': 'ログなし',
    'settings.lang': '言語',
    'settings.autoCopy': '自動コピー',
    'settings.enabled': '有効',
    'settings.colorDone': '達成色',
    'settings.colorPending': '未達色',
    'settings.data': 'データ',
    'settings.openFolder': '保存先を開く',
    'settings.resetColor': '色リセット',
    'common.noData': 'データなし'
  },
  en: {
    'tab.select': 'Select',
    'tab.setup': 'Setup',
    'tab.status': 'Status',
    'tab.log': 'Log',
    'tab.settings': 'Settings',
    'select.skip': 'Skip',
    'select.unskip': 'Unskip',
    'common.open': 'Open',
    'common.copy': 'Copy',
    'common.copied': 'Copied',
    'common.browse': 'Browse',
    'common.refresh': 'Refresh',
    'setup.new': 'New',
    'setup.rename': 'Rename',
    'setup.delete': 'Delete',
    'setup.deleteTableConfirm': 'Delete table?',
    'setup.root': 'Root Path',
    'setup.rule': 'Required',
    'setup.modeBatch': 'Batch',
    'setup.modeSelect': 'Sequential',
    'setup.applyCreate': 'Save & Create',
    'setup.appliedMsg': 'Done',
    'setup.colHeaderPh': 'Item',
    'setup.colTrialPh': 'Trials',
    'setup.valPh': 'Value',
    'setup.attachTo': 'Attach to',
    'setup.attachRoot': 'Root (Directly under destination)',
    'status.tree': 'Tree',
    'status.table': 'Table',
    'status.incompleteOnly': 'Incomplete only',
    'log.clear': 'Clear',
    'log.empty': 'No logs',
    'settings.lang': 'Language',
    'settings.autoCopy': 'Auto Copy',
    'settings.enabled': 'Enabled',
    'settings.colorDone': 'Done Color',
    'settings.colorPending': 'Pending Color',
    'settings.data': 'Data',
    'settings.openFolder': 'Open Data Folder',
    'settings.resetColor': 'Reset Colors',
    'common.noData': 'No data'
  }
};

const EXT_PRESETS = [
  '.tif', '.tiff', '.png', '.jpg', '.jpeg', '.bmp', '.raw',
  '.csv', '.tsv', '.txt', '.dat', '.log', '.json', '.xml',
  '.pdf', '.xlsx', '.mp4', '.avi', '.mov', '.mkv',
  '.hdf5', '.h5', '.npy', '.npz', '.mat', '.bin', '*'
];

let store = null;
let activeTab = 'select';
let selectedTreePath = []; // [depth0Idx, depth1Idx, depth2Idx, ...]
let focusedAxis = 0;
let scanResults = {}; // key -> { exists, count }
let existsMap = {}; // dirPath -> boolean
let statusViewMode = 'tree'; // 'tree' | 'table'
let statusTableId = 'all';
let treeZoom = 1.0;

let tableCursor = { r: 0, c: 0 };
let isEditingCell = false;
let selectedTreeNodeId = null;
let pendingRenameNodeId = null;
let activeContextMenu = null;

function normalizeRootPath(raw) {
  return String(raw || '').trim().replace(/^["']+|["']+$/g, '').trim();
}

function t(key) {
  const lang = store?.settings?.lang || 'ja';
  return I18N[lang]?.[key] || I18N.ja[key] || key;
}

function getProfile() {
  return store.profiles.find(p => p.id === store.activeProfileId) || store.profiles[0];
}

function getActiveTable(profile) {
  const tables = profile.tables || [];
  return tables.find(tb => tb.id === profile.activeTableId) || tables[0];
}

function saveStore() {
  return window.api.saveStore(store);
}

function applyColors() {
  const done = store.settings.colorDone || '#16a34a';
  const pending = store.settings.colorPending || '#dc2626';
  document.documentElement.style.setProperty('--color-done', done);
  document.documentElement.style.setProperty('--color-pending', pending);
}

function applyI18n() {
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    el.textContent = t(key);
  });
}

function showInputModal(title, initialValue, onConfirm) {
  const overlay = document.createElement('div');
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.35);display:flex;align-items:center;justify-content:center;z-index:999;';
  const box = document.createElement('div');
  box.style.cssText = 'background:#fff;border:1px solid #d4d4d8;border-radius:4px;padding:12px;width:280px;display:flex;flex-direction:column;gap:8px;';
  const lbl = document.createElement('div');
  lbl.textContent = title;
  lbl.style.cssText = 'font-size:12px;font-weight:600;';
  const inp = document.createElement('input');
  inp.type = 'text';
  inp.className = 'input-sm';
  inp.value = initialValue || '';
  const btns = document.createElement('div');
  btns.style.cssText = 'display:flex;justify-content:flex-end;gap:6px;';
  const cancelBtn = document.createElement('button');
  cancelBtn.className = 'btn-sm';
  cancelBtn.textContent = 'Cancel';
  const okBtn = document.createElement('button');
  okBtn.className = 'btn-primary';
  okBtn.textContent = 'OK';

  const close = () => overlay.remove();
  cancelBtn.onclick = close;
  okBtn.onclick = () => {
    const val = inp.value.trim();
    close();
    if (val) onConfirm(val);
  };
  inp.onkeydown = (e) => {
    if (e.key === 'Enter') okBtn.click();
    if (e.key === 'Escape') close();
  };

  btns.append(cancelBtn, okBtn);
  box.append(lbl, inp, btns);
  overlay.append(box);
  document.body.append(overlay);
  inp.focus();
  inp.select();
}

function closeContextMenu() {
  if (activeContextMenu) {
    activeContextMenu.remove();
    activeContextMenu = null;
  }
}

function showContextMenu(x, y, items) {
  closeContextMenu();
  const menu = document.createElement('div');
  menu.className = 'context-menu';
  menu.style.left = `${x}px`;
  menu.style.top = `${y}px`;
  for (const item of items) {
    const btn = document.createElement('button');
    btn.className = 'context-menu-btn' + (item.danger ? ' text-danger' : '');
    btn.textContent = item.label;
    btn.onclick = (e) => {
      e.stopPropagation();
      closeContextMenu();
      item.onClick();
    };
    menu.append(btn);
  }
  document.body.append(menu);
  activeContextMenu = menu;
}

function showConfirmModal(message, onConfirm) {
  const overlay = document.createElement('div');
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.35);display:flex;align-items:center;justify-content:center;z-index:999;';
  const box = document.createElement('div');
  box.style.cssText = 'background:#fff;border:1px solid #d4d4d8;border-radius:4px;padding:12px;width:300px;display:flex;flex-direction:column;gap:10px;';
  const lbl = document.createElement('div');
  lbl.textContent = message;
  lbl.style.cssText = 'font-size:12px;font-weight:600;white-space:pre-wrap;max-height:220px;overflow-y:auto;line-height:1.45;';
  const btns = document.createElement('div');
  btns.style.cssText = 'display:flex;justify-content:flex-end;gap:6px;';
  const cancelBtn = document.createElement('button');
  cancelBtn.className = 'btn-sm';
  cancelBtn.textContent = 'Cancel';
  const okBtn = document.createElement('button');
  okBtn.className = 'btn-primary';
  okBtn.textContent = 'OK';

  const close = () => overlay.remove();
  cancelBtn.onclick = close;
  okBtn.onclick = () => {
    close();
    onConfirm();
  };

  btns.append(cancelBtn, okBtn);
  box.append(lbl, btns);
  overlay.append(box);
  document.body.append(overlay);
  okBtn.focus();
}

function sanitizeFolderName(name) {
  return String(name || '')
    .replace(/:/g, '：')
    .replace(/[\\/*?"<>|]/g, '_')
    .trim();
}

function getConditionStructure(table) {
  const cols = table.columns || [];
  const rows = table.rows || [];
  if (cols.length === 0) return { axes: [], trialCount: 1 };

  const lastColIdx = cols.length - 1;
  let trialCount = 1;
  for (const row of rows) {
    const n = parseInt(row[lastColIdx], 10);
    if (!isNaN(n) && n >= 1) {
      trialCount = n;
      break;
    }
  }

  const axes = [];
  for (let c = 0; c < lastColIdx; c++) {
    const values = [];
    for (const row of rows) {
      const v = (row[c] ?? '').trim();
      if (v && !values.includes(v)) values.push(v);
    }
    if (values.length > 0) {
      const rawName = (cols[c] || '').trim();
      axes.push({ name: rawName || `Item ${c + 1}`, hasCustomName: Boolean(rawName), values, colIndex: c });
    }
  }

  if (Array.isArray(table.trialValues) && table.trialValues.length > 0) {
    axes.push({ name: (cols[lastColIdx] || '').trim() || 'n', values: table.trialValues, isTrial: true });
  } else if (trialCount > 1) {
    const trials = [];
    for (let i = 1; i <= trialCount; i++) trials.push(`n=${i}`);
    axes.push({ name: (cols[lastColIdx] || '').trim() || 'n', values: trials, isTrial: true });
  }

  return { axes, trialCount: Array.isArray(table.trialValues) && table.trialValues.length > 0 ? table.trialValues.length : trialCount };
}

function buildTableTargets(profile, table) {
  const { axes, trialCount } = getConditionStructure(table);
  const root = (profile.rootPath || '').trim();
  const reqCount = Math.max(1, parseInt(table.requiredCount, 10) || 1);
  const reqExt = table.requiredExt || '*';

  if (axes.length === 0) return { axes: [], trialCount, targets: [] };

  let combos = [[]];
  for (const axis of axes) {
    const next = [];
    for (const prev of combos) {
      for (const val of axis.values) next.push([...prev, val]);
    }
    combos = next;
  }

  const targets = combos.map(parts => {
    const folderParts = parts.map((val, idx) => {
      const ax = axes[idx];
      if (ax.isTrial) return sanitizeFolderName(val.replace(/^n=/, 'n'));
      return ax.hasCustomName ? sanitizeFolderName(`${ax.name}：${val}`) : sanitizeFolderName(val);
    });
    const key = `${table.id}:${parts.join('/')}`;
    const fullPath = root ? window.api.joinPath(root, ...folderParts) : folderParts.join(window.api.sep);
    return {
      key,
      tableId: table.id,
      parts,
      axisNames: axes.map(a => a.name),
      folderParts,
      label: folderParts.join(' / '),
      path: fullPath,
      requiredCount: reqCount,
      ext: reqExt
    };
  });

  return { axes, trialCount, targets };
}

function buildExperimentTree(profile) {
  const root = normalizeRootPath(profile.rootPath);
  const tables = profile.tables || [];

  const tableAxesMap = new Map();
  for (const tbl of tables) {
    tableAxesMap.set(tbl.id, {
      table: tbl,
      ...getConditionStructure(tbl)
    });
  }

  // Check descendants to avoid cyclical attachment
  function isDescendant(childId, ancestorId) {
    let curr = tables.find(t => t.id === childId);
    while (curr && curr.attachTo && curr.attachTo.type === 'column' && curr.attachTo.tableId) {
      if (curr.attachTo.tableId === ancestorId) return true;
      curr = tables.find(t => t.id === curr.attachTo.tableId);
    }
    return false;
  }

  const rootTables = [];
  const childrenTablesByParent = new Map();

  for (const tbl of tables) {
    const att = tbl.attachTo;
    if (att && att.type === 'column' && att.tableId && att.tableId !== tbl.id && tableAxesMap.has(att.tableId)) {
      if (!isDescendant(att.tableId, tbl.id)) {
        const key = `${att.tableId}:${att.colIndex}`;
        if (!childrenTablesByParent.has(key)) {
          childrenTablesByParent.set(key, []);
        }
        childrenTablesByParent.get(key).push(tbl);
        continue;
      }
    }
    rootTables.push(tbl);
  }

  const allTargets = [];
  const checkPaths = new Set();
  if (root) checkPaths.add(root);

  const rootNode = {
    id: 'root',
    name: root ? (root.split(/[\\/]/).filter(Boolean).pop() || root) : 'Root',
    valLabel: 'Root',
    axisName: '',
    path: root || '',
    exists: root ? Boolean(existsMap[root]) : false,
    children: [],
    childMap: new Map(),
    target: null
  };

  function expandTableAxes(tbl, axisIdx, currentPath, folderPartsPrefix, partsPrefix, axisNamesPrefix) {
    const tInfo = tableAxesMap.get(tbl.id);
    if (!tInfo || tInfo.axes.length === 0) return [];
    if (axisIdx >= tInfo.axes.length) return [];

    const ax = tInfo.axes[axisIdx];
    const isLastAxis = (axisIdx === tInfo.axes.length - 1);
    const nodes = [];

    for (const val of ax.values) {
      const folderName = ax.isTrial ? sanitizeFolderName(val.replace(/^n=/, 'n')) : (ax.hasCustomName ? sanitizeFolderName(`${ax.name}：${val}`) : sanitizeFolderName(val));
      const nextFolderParts = [...folderPartsPrefix, folderName];
      const nextParts = [...partsPrefix, val];
      const nextAxisNames = [...axisNamesPrefix, ax.name];
      const nextPath = root ? window.api.joinPath(root, ...nextFolderParts) : nextFolderParts.join(window.api.sep);

      if (root) checkPaths.add(nextPath);

      const node = {
        id: `${tbl.id}:${nextParts.join('/')}`,
        name: folderName,
        valLabel: val,
        axisName: ax.name,
        hasCustomName: Boolean(ax.hasCustomName),
        colIndex: ax.colIndex,
        isTrial: Boolean(ax.isTrial),
        parentPath: currentPath || '',
        partsPrefix,
        path: nextPath,
        exists: root ? Boolean(existsMap[nextPath]) : false,
        tableId: tbl.id,
        children: [],
        childMap: new Map(),
        target: null
      };

      let selfChildren = [];
      if (!isLastAxis) {
        selfChildren = expandTableAxes(tbl, axisIdx + 1, nextPath, nextFolderParts, nextParts, nextAxisNames);
      }

      let attachedChildren = [];
      const attachKey = `${tbl.id}:${ax.colIndex}`;
      const childTables = childrenTablesByParent.get(attachKey) || [];
      for (const cTbl of childTables) {
        const cNodes = expandTableAxes(cTbl, 0, nextPath, nextFolderParts, nextParts, nextAxisNames);
        attachedChildren.push(...cNodes);
      }

      node.children = [...selfChildren, ...attachedChildren];

      if (isLastAxis) {
        const reqCount = Math.max(1, parseInt(tbl.requiredCount, 10) || 1);
        const reqExt = tbl.requiredExt || '*';
        const target = {
          key: node.id,
          tableId: tbl.id,
          parts: nextParts,
          axisNames: nextAxisNames,
          folderParts: nextFolderParts,
          label: nextFolderParts.join(' / '),
          path: nextPath,
          requiredCount: reqCount,
          ext: reqExt
        };
        node.target = target;
        allTargets.push(target);
      }

      nodes.push(node);
    }

    return nodes;
  }

  for (const rTbl of rootTables) {
    const nodes = expandTableAxes(rTbl, 0, root, [], [], []);
    rootNode.children.push(...nodes);
  }

  return { rootNode, allTargets, checkPaths: Array.from(checkPaths) };
}

function buildAllTargets(profile) {
  return buildExperimentTree(profile);
}

function isTargetDone(target, skippedSet) {
  if (!target) return true;
  if (skippedSet.has(target.key)) return true;
  const res = scanResults[target.key];
  return Boolean(res && res.count >= target.requiredCount);
}

function isNodeDone(node, skippedSet) {
  if (node.target) {
    return isTargetDone(node.target, skippedSet);
  }
  if (!node.children || node.children.length === 0) return true;
  return node.children.every(c => isNodeDone(c, skippedSet));
}

function isNodeAllSkipped(node, skippedSet) {
  if (node.target) {
    return skippedSet.has(node.target.key);
  }
  if (!node.children || node.children.length === 0) return false;
  return node.children.every(c => isNodeAllSkipped(c, skippedSet));
}

async function refreshScanAndWatcher() {
  const profile = getProfile();
  const { allTargets, checkPaths } = buildAllTargets(profile);

  if (profile.rootPath && allTargets.length > 0) {
    const scanRes = await window.api.scanTargets({ targets: allTargets, checkPaths });
    scanResults = scanRes.results || {};
    existsMap = scanRes.existsMap || {};
    await window.api.configureWatcher({ targets: allTargets });
  } else {
    scanResults = {};
    existsMap = {};
    await window.api.configureWatcher({ targets: [] });
  }
  renderActiveTab();
}

// ==================== RENDER: SELECT TAB (TREE-DRIVEN 3D DRUM ROLL) ====================
function getTreeSelectState(rootNode) {
  if (!rootNode || rootNode.children.length === 0) {
    return { columns: [], currentTarget: null, selectedNodes: [] };
  }

  const columns = [];
  const selectedNodes = [];
  let currChildren = rootNode.children;
  let depth = 0;

  while (currChildren && currChildren.length > 0) {
    if (selectedTreePath[depth] === undefined || selectedTreePath[depth] >= currChildren.length) {
      selectedTreePath[depth] = 0;
    }
    const selIdx = selectedTreePath[depth];
    const selNode = currChildren[selIdx];
    selectedNodes.push(selNode);

    columns.push({
      axisName: selNode.axisName || currChildren[0].axisName || `Col ${depth + 1}`,
      nodes: currChildren,
      selectedIndex: selIdx
    });

    currChildren = selNode.children;
    depth++;
  }

  selectedTreePath.length = depth;
  const lastNode = selectedNodes[selectedNodes.length - 1];
  const currentTarget = lastNode?.target || (lastNode ? {
    key: lastNode.id,
    path: lastNode.path,
    requiredCount: 1,
    ext: '*'
  } : null);

  return { columns, currentTarget, selectedNodes };
}

function renderSelect() {
  const profile = getProfile();
  const skippedSet = new Set(profile.skippedKeys || []);
  const stage = document.getElementById('wheel-stage');
  stage.innerHTML = '';

  const { rootNode } = buildExperimentTree(profile);
  const { columns, currentTarget } = getTreeSelectState(rootNode);

  if (columns.length === 0) {
    stage.innerHTML = `<div class="empty-msg">${t('common.noData')}</div>`;
    updateTargetBox(null, skippedSet);
    return;
  }

  focusedAxis = Math.max(0, Math.min(focusedAxis, columns.length - 1));

  const wheelStyles = {
    '-2': { y: -64, rot: 56, scale: 0.68, opacity: 0.16 },
    '-1': { y: -36, rot: 32, scale: 0.84, opacity: 0.40 },
    '0':  { y: 0,   rot: 0,  scale: 1.0,  opacity: 1.0  },
    '1':  { y: 36,  rot: -32, scale: 0.84, opacity: 0.40 },
    '2':  { y: 64,  rot: -56, scale: 0.68, opacity: 0.16 }
  };

  columns.forEach((col, axisIdx) => {
    const colEl = document.createElement('div');
    colEl.className = 'wheel-col' + (axisIdx === focusedAxis ? ' focused' : '');
    colEl.onclick = () => {
      focusedAxis = axisIdx;
      renderSelect();
    };
    colEl.onwheel = (e) => {
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY) || e.deltaY === 0) return;
      e.preventDefault();
      focusedAxis = axisIdx;
      stepUnifiedAxis(axisIdx, e.deltaY > 0 ? 1 : -1);
    };

    const lbl = document.createElement('div');
    lbl.className = 'wheel-label';
    lbl.textContent = col.axisName;

    const viewport = document.createElement('div');
    viewport.className = 'wheel-viewport';

    const curIdx = col.selectedIndex;

    for (const off of [-2, -1, 0, 1, 2]) {
      const valIdx = curIdx + off;
      if (valIdx < 0 || valIdx >= col.nodes.length) continue;

      const itemNode = col.nodes[valIdx];
      const allDone = isNodeDone(itemNode, skippedSet);
      const allSkipped = isNodeAllSkipped(itemNode, skippedSet);
      const stClass = allSkipped ? 'state-skipped' : (allDone ? 'state-done' : 'state-pending');

      const item = document.createElement('div');
      item.className = `wheel-item ${off === 0 ? 'is-center' : 'is-side'} ${stClass}`;
      item.textContent = itemNode.valLabel;

      const ws = wheelStyles[String(off)];
      item.style.transform = `translateY(calc(-50% + ${ws.y}px)) rotateX(${ws.rot}deg) scale(${ws.scale})`;
      item.style.opacity = String(ws.opacity);

      item.onclick = (e) => {
        e.stopPropagation();
        focusedAxis = axisIdx;
        if (off !== 0) {
          stepUnifiedAxis(axisIdx, off);
        } else {
          renderSelect();
        }
      };
      viewport.append(item);
    }

    colEl.append(lbl, viewport);
    stage.append(colEl);
  });

  updateTargetBox(currentTarget, skippedSet);
}

function updateTargetBox(currentTarget, skippedSet) {
  const profile = getProfile();
  const pathInput = document.getElementById('current-path');
  const countEl = document.getElementById('target-count');
  const skipBtn = document.getElementById('btn-skip-toggle');

  if (currentTarget) {
    pathInput.value = currentTarget.path;
    const res = scanResults[currentTarget.key] || { count: 0 };
    const isSkipped = skippedSet.has(currentTarget.key);
    countEl.textContent = `${res.count} / ${currentTarget.requiredCount} (${currentTarget.ext})`;
    skipBtn.style.display = 'inline-block';
    skipBtn.textContent = isSkipped ? t('select.unskip') : t('select.skip');
    skipBtn.classList.toggle('active', isSkipped);
    skipBtn.onclick = async () => {
      const idx = profile.skippedKeys.indexOf(currentTarget.key);
      if (idx >= 0) profile.skippedKeys.splice(idx, 1);
      else profile.skippedKeys.push(currentTarget.key);
      await saveStore();
      renderSelect();
    };
  } else {
    pathInput.value = '';
    countEl.textContent = '- / -';
    skipBtn.style.display = 'none';
  }
}

async function stepUnifiedAxis(axisIdx, delta) {
  const profile = getProfile();
  const { rootNode } = buildExperimentTree(profile);
  const { columns } = getTreeSelectState(rootNode);
  if (!columns[axisIdx]) return;

  const col = columns[axisIdx];
  const maxIdx = col.nodes.length - 1;
  const curIdx = selectedTreePath[axisIdx] || 0;
  const nextIdx = Math.max(0, Math.min(maxIdx, curIdx + delta));
  if (nextIdx === curIdx) return; // Stop at bounds (no loop)

  selectedTreePath[axisIdx] = nextIdx;
  // Reset all deeper levels to 0
  for (let i = axisIdx + 1; i < selectedTreePath.length; i++) {
    selectedTreePath[i] = 0;
  }

  const updatedState = getTreeSelectState(rootNode);
  const currentTarget = updatedState.currentTarget;
  if (currentTarget && profile.rootPath && store.settings.autoCopy) {
    window.api.copyText(currentTarget.path);
  }
  renderSelect();
}

// ==================== RENDER: SETUP TAB ====================
function renderSetup() {
  const profile = getProfile();
  const activeTable = getActiveTable(profile);

  const profSel = document.getElementById('profile-select');
  profSel.innerHTML = '';
  for (const p of store.profiles) {
    const opt = document.createElement('option');
    opt.value = p.id;
    opt.textContent = p.name;
    if (p.id === profile.id) opt.selected = true;
    profSel.append(opt);
  }

  const { allTargets } = buildAllTargets(profile);
  document.getElementById('combo-total').textContent = `${allTargets.length}`;
  document.getElementById('setup-root-path').value = profile.rootPath || '';

  // Table tabs with double-click rename, spaced '×' delete, and '+' right next to them
  const tabsBar = document.getElementById('setup-table-tabs');
  tabsBar.innerHTML = '';
  for (const tb of profile.tables) {
    const pill = document.createElement('div');
    pill.className = 'table-pill' + (tb.id === activeTable.id ? ' active' : '');

    const nameSpan = document.createElement('span');
    nameSpan.textContent = tb.name;
    pill.append(nameSpan);

    pill.onclick = async () => {
      if (profile.activeTableId === tb.id) return;
      profile.activeTableId = tb.id;
      tableCursor = { r: 0, c: 0 };
      isEditingCell = false;
      await saveStore();
      renderSetup();
    };

    pill.ondblclick = (e) => {
      e.stopPropagation();
      showInputModal(t('setup.rename'), tb.name, async (newName) => {
        tb.name = newName;
        await saveStore();
        renderSetup();
      });
    };

    if (profile.tables.length > 1) {
      const closeBtn = document.createElement('span');
      closeBtn.className = 'table-pill-close';
      closeBtn.textContent = '×';
      closeBtn.onclick = (e) => {
        e.stopPropagation();
        const msg = store.settings.lang === 'en'
          ? `${t('setup.deleteTableConfirm')} (${tb.name})`
          : `「${tb.name}」${t('setup.deleteTableConfirm')}`;
        showConfirmModal(msg, async () => {
          const idx = profile.tables.findIndex(x => x.id === tb.id);
          if (idx >= 0 && profile.tables.length > 1) {
            profile.tables.splice(idx, 1);
            if (profile.activeTableId === tb.id) {
              profile.activeTableId = profile.tables[0].id;
            }
            tableCursor = { r: 0, c: 0 };
            await saveStore();
            renderSetup();
          }
        });
      };
      pill.append(closeBtn);
    }

    tabsBar.append(pill);
  }

  const addTabBtn = document.createElement('button');
  addTabBtn.className = 'btn-xs';
  addTabBtn.textContent = '+';
  addTabBtn.onclick = async () => {
    const id = 'tbl_' + Date.now();
    profile.tables.push({
      id,
      name: `${store.settings.lang === 'en' ? 'Table' : '表'}${profile.tables.length + 1}`,
      requiredCount: 1,
      requiredExt: '.tif',
      columns: ['', ''],
      rows: [['', '']]
    });
    profile.activeTableId = id;
    tableCursor = { r: 0, c: 0 };
    await saveStore();
    renderSetup();
  };
  tabsBar.append(addTabBtn);

  // Attach To dropdown
  const attachSel = document.getElementById('setup-attach-select');
  attachSel.innerHTML = '';

  const rootOpt = document.createElement('option');
  rootOpt.value = 'root';
  rootOpt.textContent = t('setup.attachRoot');
  attachSel.append(rootOpt);

  function isDescendant(childId, ancestorId) {
    let curr = profile.tables.find(t => t.id === childId);
    while (curr && curr.attachTo && curr.attachTo.type === 'column' && curr.attachTo.tableId) {
      if (curr.attachTo.tableId === ancestorId) return true;
      curr = profile.tables.find(t => t.id === curr.attachTo.tableId);
    }
    return false;
  }

  for (const otherTbl of profile.tables) {
    if (otherTbl.id === activeTable.id) continue;
    if (isDescendant(otherTbl.id, activeTable.id)) continue;

    const otherAxes = getConditionStructure(otherTbl).axes.filter(a => !a.isTrial);
    for (const ax of otherAxes) {
      const opt = document.createElement('option');
      opt.value = `col:${otherTbl.id}:${ax.colIndex}`;
      opt.textContent = `${otherTbl.name} > ${ax.name} の下`;
      attachSel.append(opt);
    }
  }

  const curAttach = activeTable.attachTo;
  if (curAttach && curAttach.type === 'column' && curAttach.tableId) {
    const targetVal = `col:${curAttach.tableId}:${curAttach.colIndex}`;
    if (Array.from(attachSel.options).some(o => o.value === targetVal)) {
      attachSel.value = targetVal;
    } else {
      activeTable.attachTo = { type: 'root' };
      attachSel.value = 'root';
    }
  } else {
    attachSel.value = 'root';
  }

  attachSel.onchange = async () => {
    const val = attachSel.value;
    if (val === 'root') {
      activeTable.attachTo = { type: 'root' };
    } else {
      const parts = val.split(':');
      activeTable.attachTo = {
        type: 'column',
        tableId: parts[1],
        colIndex: parseInt(parts[2], 10)
      };
    }
    await saveStore();
    document.getElementById('combo-total').textContent = `${buildExperimentTree(profile).allTargets.length}`;
    refreshScanAndWatcher();
  };

  document.getElementById('setup-req-count').value = activeTable.requiredCount || 1;
  document.getElementById('setup-req-ext').value = activeTable.requiredExt || '.tif';

  renderSetupTable();
}

function renderSetupTable() {
  const profile = getProfile();
  const activeTable = getActiveTable(profile);
  const table = document.getElementById('setup-table');
  table.innerHTML = '';

  const cols = activeTable.columns;
  const rows = activeTable.rows;
  const totalRows = 1 + rows.length;

  tableCursor.r = Math.max(0, Math.min(tableCursor.r, totalRows - 1));
  tableCursor.c = Math.max(-1, Math.min(tableCursor.c, cols.length - 1));

  const thead = document.createElement('thead');
  const hr = document.createElement('tr');
  const cornerTh = document.createElement('th');
  cornerTh.className = 'row-num-col';
  hr.append(cornerTh);

  cols.forEach((colName, c) => {
    const th = document.createElement('th');
    const isTrialCol = c === cols.length - 1;
    if (colName) {
      th.textContent = colName + (isTrialCol ? ' (n)' : '');
    } else {
      th.textContent = isTrialCol ? t('setup.colTrialPh') : t('setup.colHeaderPh');
      th.classList.add('cell-placeholder');
    }
    if (tableCursor.r === 0 && tableCursor.c === c) th.classList.add('cell-selected');

    th.onclick = () => {
      closeContextMenu();
      tableCursor = { r: 0, c };
      isEditingCell = false;
      renderSetupTable();
      table.focus();
    };
    th.ondblclick = () => {
      closeContextMenu();
      tableCursor = { r: 0, c };
      startCellEdit();
    };
    th.oncontextmenu = (e) => {
      if (tableCursor.r !== 0 || tableCursor.c !== c) return;
      if (isTrialCol || cols.length <= 2) return;
      e.preventDefault();
      showContextMenu(e.clientX, e.clientY, [
        {
          label: t('setup.delete'),
          danger: true,
          onClick: async () => {
            activeTable.columns.splice(c, 1);
            activeTable.rows.forEach(row => row.splice(c, 1));
            tableCursor.c = Math.min(tableCursor.c, activeTable.columns.length - 1);
            await saveStore();
            renderSetup();
          }
        }
      ]);
    };

    hr.append(th);
  });
  thead.append(hr);
  table.append(thead);

  const tbody = document.createElement('tbody');
  rows.forEach((row, rIdx) => {
    const tr = document.createElement('tr');
    const r = rIdx + 1;

    const numTd = document.createElement('td');
    numTd.className = 'row-num-col';
    numTd.textContent = String(r);
    if (tableCursor.r === r && tableCursor.c === -1) numTd.classList.add('cell-selected');
    numTd.onclick = () => {
      closeContextMenu();
      tableCursor = { r, c: -1 };
      isEditingCell = false;
      renderSetupTable();
      table.focus();
    };
    numTd.oncontextmenu = (e) => {
      if (tableCursor.r !== r) return;
      if (rows.length <= 1) return;
      e.preventDefault();
      showContextMenu(e.clientX, e.clientY, [
        {
          label: t('setup.delete'),
          danger: true,
          onClick: async () => {
            activeTable.rows.splice(rIdx, 1);
            tableCursor.r = Math.min(tableCursor.r, activeTable.rows.length);
            await saveStore();
            renderSetup();
          }
        }
      ]);
    };
    tr.append(numTd);

    cols.forEach((_, c) => {
      const td = document.createElement('td');
      const isTrialCell = c === cols.length - 1;

      if (isTrialCell && rIdx === 0) {
        // Dropdown for trial count on row 1 of last column
        const sel = document.createElement('select');
        sel.className = 'trial-select';
        const curN = Math.max(1, parseInt(row[c], 10) || 1);
        for (let n = 1; n <= 20; n++) {
          const opt = document.createElement('option');
          opt.value = String(n);
          opt.textContent = String(n);
          if (n === curN) opt.selected = true;
          sel.append(opt);
        }
        sel.onchange = async () => {
          row[c] = sel.value;
          delete activeTable.trialValues;
          await saveStore();
          document.getElementById('combo-total').textContent = `${buildAllTargets(profile).allTargets.length}`;
        };
        sel.onclick = (e) => {
          e.stopPropagation();
          tableCursor = { r, c };
        };
        td.append(sel);
      } else if (isTrialCell && rIdx > 0) {
        td.style.background = '#fafafa';
      } else {
        const val = row[c] ?? '';
        if (val) {
          td.textContent = val;
        } else {
          td.textContent = t('setup.valPh');
          td.classList.add('cell-placeholder');
        }
        td.onclick = () => {
          tableCursor = { r, c };
          isEditingCell = false;
          renderSetupTable();
          table.focus();
        };
        td.ondblclick = () => {
          tableCursor = { r, c };
          startCellEdit();
        };
      }

      if (tableCursor.r === r && tableCursor.c === c) td.classList.add('cell-selected');
      tr.append(td);
    });
    tbody.append(tr);
  });
  table.append(tbody);

  if (isEditingCell) {
    mountCellEditor();
  }
}

function startCellEdit() {
  const activeTable = getActiveTable(getProfile());
  const { r, c } = tableCursor;
  if (c < 0) return;
  const isTrialCell = c === activeTable.columns.length - 1;
  if (r > 0 && isTrialCell) return; // trial uses dropdown on r=1
  isEditingCell = true;
  renderSetupTable();
}

function mountCellEditor() {
  const profile = getProfile();
  const activeTable = getActiveTable(profile);
  const table = document.getElementById('setup-table');
  const { r, c } = tableCursor;
  if (c < 0) return;
  const rowEl = table.rows[r];
  if (!rowEl) return;
  const cell = rowEl.cells[c + 1];
  if (!cell) return;

  const currentVal = r === 0 ? (activeTable.columns[c] || '') : (activeTable.rows[r - 1][c] || '');
  cell.textContent = '';
  cell.classList.remove('cell-placeholder');

  const inp = document.createElement('input');
  inp.type = 'text';
  inp.className = 'cell-input';
  inp.value = currentVal;

  const commit = async () => {
    if (!isEditingCell) return;
    isEditingCell = false;
    const val = inp.value.trim();
    if (r === 0) {
      activeTable.columns[c] = val;
    } else {
      activeTable.rows[r - 1][c] = val;
    }
    await saveStore();
    document.getElementById('combo-total').textContent = `${buildAllTargets(profile).allTargets.length}`;
    renderSetupTable();
    table.focus();
  };

  inp.onkeydown = (e) => {
    e.stopPropagation();
    if (e.key === 'Enter') {
      e.preventDefault();
      commit();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      isEditingCell = false;
      renderSetupTable();
      table.focus();
    } else if (e.key === 'Tab') {
      e.preventDefault();
      commit().then(() => {
        if (c < activeTable.columns.length - 1) tableCursor.c = c + 1;
        renderSetupTable();
        table.focus();
      });
    }
  };

  inp.onblur = () => commit();

  cell.append(inp);
  inp.focus();
  inp.select();
}

// ==================== RENDER: STATUS TAB ====================
function createFolderSvg(fillColor, strokeColor) {
  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('viewBox', '0 0 20 16');
  svg.classList.add('folder-svg');

  const path = document.createElementNS(svgNS, 'path');
  path.setAttribute('d', 'M1.5 2.5C1.5 1.95 1.95 1.5 2.5 1.5H7.2L8.8 3.2H17.5C18.05 3.2 18.5 3.65 18.5 4.2V13.5C18.5 14.05 18.05 14.5 17.5 14.5H2.5C1.95 14.5 1.5 14.05 1.5 13.5V2.5Z');
  path.setAttribute('fill', fillColor || '#e4e4e7');
  path.setAttribute('stroke', strokeColor || '#18181b');
  path.setAttribute('stroke-width', '1.3');
  svg.append(path);
  return svg;
}

function renderStatus() {
  const profile = getProfile();
  const tables = profile.tables || [];

  const filterSel = document.getElementById('status-table-filter');
  if (statusViewMode === 'table' && tables.length > 1) {
    filterSel.style.display = 'inline-block';
    filterSel.innerHTML = '';
    for (const tb of tables) {
      const opt = document.createElement('option');
      opt.value = tb.id;
      opt.textContent = tb.name;
      if (tb.id === statusTableId) opt.selected = true;
      filterSel.append(opt);
    }
    if (!tables.some(tb => tb.id === statusTableId)) {
      statusTableId = tables[0].id;
      filterSel.value = statusTableId;
    }
  } else {
    filterSel.style.display = 'none';
  }

  document.querySelectorAll('#tab-status .seg-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.view === statusViewMode);
  });

  const zoomCtrl = document.getElementById('status-zoom-controls');
  zoomCtrl.style.display = statusViewMode === 'tree' ? 'inline-flex' : 'none';
  document.getElementById('zoom-label').textContent = `${Math.round(treeZoom * 100)}%`;

  const container = document.getElementById('status-container');
  container.innerHTML = '';

  const incompleteOnly = document.getElementById('status-incomplete-only').checked;
  const skippedSet = new Set(profile.skippedKeys || []);

  if (statusViewMode === 'tree') {
    const { rootNode } = buildExperimentTree(profile);
    if (!rootNode || rootNode.children.length === 0) {
      container.innerHTML = `<div class="empty-msg">${t('common.noData')}</div>`;
      return;
    }
    renderHorizontalTree(container, rootNode, skippedSet, incompleteOnly);
  } else {
    const activeTable = tables.find(tb => tb.id === statusTableId) || tables[0];
    if (!activeTable) {
      container.innerHTML = `<div class="empty-msg">${t('common.noData')}</div>`;
      return;
    }
    const { allTargets } = buildExperimentTree(profile);
    const tableTargets = allTargets.filter(tg => tg.tableId === activeTable.id);
    const { axes, trialCount } = getConditionStructure(activeTable);
    if (tableTargets.length === 0) {
      container.innerHTML = `<div class="empty-msg">${t('common.noData')}</div>`;
      return;
    }
    renderMatrixTable(container, profile, axes, trialCount, tableTargets, skippedSet, incompleteOnly);
  }
}

function renderHorizontalTree(container, origRootNode, skippedSet, incompleteOnly) {
  function cloneAndFilter(node) {
    const done = isNodeDone(node, skippedSet);
    if (incompleteOnly && done) return null;

    const copy = {
      ...node,
      children: []
    };
    for (const child of node.children) {
      const filtered = cloneAndFilter(child);
      if (filtered) copy.children.push(filtered);
    }
    if (incompleteOnly && copy.children.length === 0 && !node.target) {
      return null;
    }
    return copy;
  }

  const rootNode = incompleteOnly ? cloneAndFilter(origRootNode) : origRootNode;
  if (!rootNode || rootNode.children.length === 0) {
    container.innerHTML = `<div class="empty-msg">${t('common.noData')}</div>`;
    return;
  }

  function computeState(node) {
    if (node.children.length === 0 && node.target) {
      node.done = isTargetDone(node.target, skippedSet);
      node.skipped = skippedSet.has(node.target.key);
      return;
    }
    let allDone = true;
    let allSkip = true;
    for (const c of node.children) {
      computeState(c);
      if (!c.done) allDone = false;
      if (!c.skipped) allSkip = false;
    }
    node.done = allDone;
    node.skipped = allSkip;
  }
  computeState(rootNode);

  const COL_W = 86;
  const ROW_H = 44;
  const TOP_PAD = 26;
  let leafIndex = 0;
  let maxDepth = 0;
  const depthLabels = new Map(); // depth -> Set<axisName>

  function layout(node, depth) {
    node.depth = depth;
    if (depth > maxDepth) maxDepth = depth;
    if (depth > 0 && node.axisName) {
      if (!depthLabels.has(depth)) depthLabels.set(depth, new Set());
      depthLabels.get(depth).add(node.axisName);
    }
    if (node.children.length === 0) {
      node.y = TOP_PAD + leafIndex * ROW_H + 16;
      leafIndex++;
    } else {
      for (const c of node.children) layout(c, depth + 1);
      node.y = node.children[0].y;
    }
    node.x = depth * COL_W + 6;
  }
  layout(rootNode, 0);

  const totalW = (maxDepth + 1) * COL_W + 16;
  const totalH = Math.max(100, TOP_PAD + leafIndex * ROW_H + 12);

  const scrollWrap = document.createElement('div');
  scrollWrap.className = 'htree-scroll-wrap';
  scrollWrap.style.width = `${totalW * treeZoom}px`;
  scrollWrap.style.height = `${totalH * treeZoom}px`;

  const canvas = document.createElement('div');
  canvas.className = 'htree-canvas';
  canvas.style.width = `${totalW}px`;
  canvas.style.height = `${totalH}px`;
  canvas.style.transform = `scale(${treeZoom})`;

  // Column headers (one condition name at the top of each column)
  for (let d = 1; d <= maxDepth; d++) {
    const names = Array.from(depthLabels.get(d) || []);
    if (names.length === 0) continue;
    const hdr = document.createElement('div');
    hdr.className = 'htree-col-header';
    hdr.style.left = `${d * COL_W + 6}px`;
    hdr.style.top = '4px';
    hdr.textContent = names.join(' / ');
    hdr.title = names.join(' / ');
    canvas.append(hdr);
  }

  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.classList.add('htree-svg');
  svg.setAttribute('width', String(totalW));
  svg.setAttribute('height', String(totalH));

  function ensureTrialValues(tbl) {
    if (!Array.isArray(tbl.trialValues) || tbl.trialValues.length === 0) {
      const { trialCount } = getConditionStructure(tbl);
      tbl.trialValues = Array.from({ length: Math.max(1, trialCount) }, (_, i) => `n=${i + 1}`);
    }
    return tbl.trialValues;
  }

  function startTreeNodeRename(node, lbl) {
    const inp = document.createElement('input');
    inp.type = 'text';
    inp.className = 'htree-rename-input';
    inp.value = node.valLabel;
    lbl.replaceWith(inp);

    let finished = false;
    const cancel = () => {
      if (finished) return;
      finished = true;
      inp.replaceWith(lbl);
    };
    const commit = async () => {
      if (finished) return;
      finished = true;
      const newVal = inp.value.trim();
      if (!newVal || newVal === node.valLabel) {
        inp.replaceWith(lbl);
        return;
      }
      const profile = getProfile();
      const tbl = (profile.tables || []).find(x => x.id === node.tableId);
      if (!tbl) {
        renderStatus();
        return;
      }
      const newFolderName = node.isTrial
        ? sanitizeFolderName(newVal.replace(/^n=/, 'n'))
        : (node.hasCustomName
          ? sanitizeFolderName(`${node.axisName}：${newVal}`)
          : sanitizeFolderName(newVal));
      const newPath = node.parentPath
        ? window.api.joinPath(node.parentPath, newFolderName)
        : newFolderName;

      if (profile.rootPath && node.path && newPath !== node.path) {
        const res = await window.api.renameDir(node.path, newPath);
        if (!res.ok) {
          renderStatus();
          return;
        }
      }

      if (node.isTrial) {
        const tv = ensureTrialValues(tbl);
        const idx = tv.indexOf(node.valLabel);
        if (idx >= 0) tv[idx] = newVal;
      } else {
        for (const row of tbl.rows) {
          if ((row[node.colIndex] || '').trim() === node.valLabel) {
            row[node.colIndex] = newVal;
          }
        }
      }
      selectedTreeNodeId = `${tbl.id}:${[...(node.partsPrefix || []), newVal].join('/')}`;
      await saveStore();
      await refreshScanAndWatcher();
    };

    inp.onclick = (e) => e.stopPropagation();
    inp.ondblclick = (e) => e.stopPropagation();
    inp.onkeydown = (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') {
        e.preventDefault();
        commit();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        cancel();
      }
    };
    inp.onblur = () => commit();

    inp.focus();
    inp.select();
  }

  function updateTreeSelectionVisual() {
    canvas.querySelectorAll('.htree-node').forEach(n => {
      n.classList.toggle('is-selected', n.dataset.nodeId === selectedTreeNodeId);
    });
  }

  function drawNode(node) {
    const el = document.createElement('div');
    el.className = 'htree-node';
    el.dataset.nodeId = node.id;
    if (node.id === selectedTreeNodeId) el.classList.add('is-selected');
    if (!node.exists) el.classList.add('is-missing');
    if (node.skipped) el.classList.add('is-skipped');
    el.style.left = `${node.x}px`;
    el.style.top = `${node.y - 12}px`;
    el.title = node.path || node.name;

    const colorDone = store.settings.colorDone || '#16a34a';
    const colorPending = store.settings.colorPending || '#dc2626';

    let folderFill = '#e4e4e7';
    let folderStroke = '#18181b';
    if (node.skipped) {
      folderFill = '#e4e4e7';
      folderStroke = '#71717a';
    } else if (node.done) {
      folderFill = colorDone;
      folderStroke = colorDone;
    } else {
      folderFill = colorPending;
      folderStroke = colorPending;
    }

    const iconWrap = document.createElement('div');
    iconWrap.className = 'htree-node-icon-wrap';
    iconWrap.append(createFolderSvg(folderFill, folderStroke));

    const lbl = document.createElement('div');
    lbl.className = 'htree-node-label';
    if (node.skipped) lbl.classList.add('state-skipped');
    else if (node.done) lbl.classList.add('state-done');
    else lbl.classList.add('state-pending');
    lbl.textContent = node.valLabel;

    el.append(iconWrap, lbl);

    let renameTimer = null;

    lbl.onclick = (e) => {
      if (node.id === 'root') return;
      if (selectedTreeNodeId === node.id) {
        e.stopPropagation();
        closeContextMenu();
        if (renameTimer) clearTimeout(renameTimer);
        renameTimer = setTimeout(() => {
          renameTimer = null;
          startTreeNodeRename(node, lbl);
        }, 220);
      }
    };

    el.onclick = (e) => {
      e.stopPropagation();
      closeContextMenu();
      selectedTreeNodeId = node.id;
      updateTreeSelectionVisual();
    };

    el.ondblclick = (e) => {
      e.stopPropagation();
      if (renameTimer) {
        clearTimeout(renameTimer);
        renameTimer = null;
      }
      if (node.path) window.api.openDir(node.path);
    };

    el.oncontextmenu = (e) => {
      if (node.id === 'root') return;
      e.preventDefault();
      e.stopPropagation();
      selectedTreeNodeId = node.id;
      updateTreeSelectionVisual();

      showContextMenu(e.clientX, e.clientY, [
        {
          label: '追加',
          onClick: async () => {
            const profile = getProfile();
            const tbl = (profile.tables || []).find(x => x.id === node.tableId);
            if (!tbl) return;

            const existing = node.isTrial
              ? new Set(ensureTrialValues(tbl))
              : new Set(tbl.rows.map(r => (r[node.colIndex] || '').trim()).filter(Boolean));
            let newVal = '条件';
            let idx = 2;
            while (existing.has(newVal)) {
              newVal = `条件${idx++}`;
            }

            if (node.isTrial) {
              tbl.trialValues.push(newVal);
              if (tbl.rows[0]) tbl.rows[0][tbl.columns.length - 1] = String(tbl.trialValues.length);
            } else {
              const newRow = new Array(tbl.columns.length).fill('');
              newRow[node.colIndex] = newVal;
              tbl.rows.push(newRow);
            }

            const newFolderName = node.isTrial
              ? sanitizeFolderName(newVal.replace(/^n=/, 'n'))
              : (node.hasCustomName
                ? sanitizeFolderName(`${node.axisName}：${newVal}`)
                : sanitizeFolderName(newVal));
            const newPath = node.parentPath
              ? window.api.joinPath(node.parentPath, newFolderName)
              : newFolderName;

            if (profile.rootPath && newPath) {
              await window.api.ensureDirs([newPath]);
            }

            selectedTreeNodeId = `${tbl.id}:${[...(node.partsPrefix || []), newVal].join('/')}`;
            pendingRenameNodeId = selectedTreeNodeId;
            await saveStore();
            await refreshScanAndWatcher();
          }
        },
        {
          label: t('setup.delete'),
          danger: true,
          onClick: async () => {
            const profile = getProfile();
            const tbl = (profile.tables || []).find(x => x.id === node.tableId);
            if (!tbl) return;

            const info = node.path
              ? await window.api.inspectDir(node.path)
              : { exists: false, totalFiles: 0, lines: [] };

            let msg = `「${node.name}」を削除しますか？`;
            if (info.exists && (info.totalFiles > 0 || info.lines.length > 0)) {
              msg += `\n\nこのフォルダには ${info.totalFiles} 個のデータが含まれています:\n` +
                info.lines.slice(0, 10).join('\n') +
                (info.lines.length > 10 ? '\n...' : '');
            }

            showConfirmModal(msg, async () => {
              if (profile.rootPath && node.path) {
                await window.api.removeDir(node.path);
              }
              if (node.isTrial) {
                const tv = ensureTrialValues(tbl);
                const idx = tv.indexOf(node.valLabel);
                if (idx >= 0) tv.splice(idx, 1);
                if (tv.length === 0) {
                  delete tbl.trialValues;
                  if (tbl.rows[0]) tbl.rows[0][tbl.columns.length - 1] = '1';
                } else {
                  if (tbl.rows[0]) tbl.rows[0][tbl.columns.length - 1] = String(tv.length);
                }
              } else {
                const lastCol = tbl.columns.length - 1;
                for (const row of tbl.rows) {
                  if ((row[node.colIndex] || '').trim() === node.valLabel) {
                    row[node.colIndex] = '';
                  }
                }
                tbl.rows = tbl.rows.filter((row, i) => {
                  if (i === 0) return true;
                  return row.slice(0, lastCol).some(cell => (cell || '').trim() !== '');
                });
                if (tbl.rows.length === 0) {
                  tbl.rows.push(new Array(tbl.columns.length).fill(''));
                }
              }
              selectedTreeNodeId = null;
              await saveStore();
              await refreshScanAndWatcher();
            });
          }
        }
      ]);
    };

    canvas.append(el);

    if (pendingRenameNodeId && node.id === pendingRenameNodeId) {
      pendingRenameNodeId = null;
      setTimeout(() => startTreeNodeRename(node, lbl), 0);
    }

    if (node.children.length > 0) {
      const startX = node.x + 44;
      const midX = node.x + COL_W - 8;
      for (const c of node.children) {
        const endX = c.x + 18;
        const pathEl = document.createElementNS(svgNS, 'path');
        pathEl.setAttribute('d', `M ${startX} ${node.y} L ${midX} ${node.y} L ${midX} ${c.y} L ${endX} ${c.y}`);
        pathEl.setAttribute('fill', 'none');
        pathEl.setAttribute('stroke', '#18181b');
        pathEl.setAttribute('stroke-width', '1.4');
        svg.append(pathEl);
        drawNode(c);
      }
    }
  }

  container.onclick = () => {
    closeContextMenu();
    if (selectedTreeNodeId !== null) {
      selectedTreeNodeId = null;
      updateTreeSelectionVisual();
    }
  };

  canvas.append(svg);
  drawNode(rootNode);
  scrollWrap.append(canvas);
  container.append(scrollWrap);
}

function renderMatrixTable(container, profile, axes, trialCount, targets, skippedSet, incompleteOnly) {
  const condAxes = axes.filter(a => !a.isTrial);
  const hasTrials = trialCount > 1;
  const trialLabels = hasTrials ? Array.from({ length: trialCount }, (_, i) => `n=${i + 1}`) : [''];

  const table = document.createElement('table');
  table.className = 'matrix-table';

  const thead = document.createElement('thead');
  const hr = document.createElement('tr');
  for (const ax of condAxes) {
    const th = document.createElement('th');
    th.textContent = ax.name;
    hr.append(th);
  }
  for (const tl of trialLabels) {
    const th = document.createElement('th');
    th.style.textAlign = 'center';
    th.textContent = tl || '✓';
    hr.append(th);
  }
  thead.append(hr);
  table.append(thead);

  const rowGroups = [];
  const groupMap = new Map();
  for (const mt of targets) {
    const condParts = hasTrials ? mt.parts.slice(0, -1) : mt.parts;
    const gKey = condParts.join('/');
    if (!groupMap.has(gKey)) {
      const g = { condParts, targets: [] };
      groupMap.set(gKey, g);
      rowGroups.push(g);
    }
    groupMap.get(gKey).targets.push(mt);
  }

  const tbody = document.createElement('tbody');
  let prevCondParts = [];

  for (const g of rowGroups) {
    if (incompleteOnly && g.targets.every(tg => isTargetDone(tg, skippedSet))) {
      continue;
    }
    const tr = document.createElement('tr');

    g.condParts.forEach((val, idx) => {
      const td = document.createElement('td');
      const samePrefix = prevCondParts.length > idx &&
        prevCondParts.slice(0, idx + 1).every((p, i) => p === g.condParts[i]);
      td.textContent = samePrefix ? '' : val;
      tr.append(td);
    });
    prevCondParts = g.condParts;

    for (const tg of g.targets) {
      const td = document.createElement('td');
      td.className = 'matrix-cell-btn';
      const isSkipped = skippedSet.has(tg.key);
      const res = scanResults[tg.key] || { count: 0 };
      const done = res.count >= tg.requiredCount;

      if (isSkipped) {
        const sp = document.createElement('span');
        sp.className = 'mark-skip';
        sp.textContent = '-';
        td.append(sp);
      } else if (done) {
        const sp = document.createElement('span');
        sp.className = 'mark-done';
        sp.textContent = '✓';
        td.append(sp);
      }

      td.title = `${tg.path} (${res.count}/${tg.requiredCount})`;
      td.onclick = () => {
        if (tg.path) window.api.openDir(tg.path);
      };
      td.oncontextmenu = async (e) => {
        e.preventDefault();
        const idx = profile.skippedKeys.indexOf(tg.key);
        if (idx >= 0) profile.skippedKeys.splice(idx, 1);
        else profile.skippedKeys.push(tg.key);
        await saveStore();
        renderStatus();
      };

      tr.append(td);
    }
    tbody.append(tr);
  }

  table.append(tbody);
  container.append(table);
}

// ==================== RENDER: LOG TAB ====================
function renderLog() {
  const list = document.getElementById('log-list');
  list.innerHTML = '';
  const logs = store.logs || [];
  if (logs.length === 0) {
    list.innerHTML = `<div class="empty-msg">${t('log.empty')}</div>`;
    return;
  }

  for (const item of logs) {
    const row = document.createElement('div');
    row.className = 'log-item';
    row.onclick = () => {
      if (item.path) window.api.openDir(item.path);
    };

    const time = document.createElement('span');
    time.className = 'log-time';
    time.textContent = new Date(item.timestamp).toTimeString().slice(0, 8);

    const p = document.createElement('span');
    p.className = 'log-path';
    p.textContent = item.label;
    p.title = item.path;

    const delta = document.createElement('span');
    delta.className = 'log-delta' + (item.completed ? ' is-done' : '');
    delta.textContent = `+${item.delta} (${item.count}/${item.requiredCount})`;

    row.append(time, p, delta);
    list.append(row);
  }
}

// ==================== RENDER: SETTINGS TAB ====================
function renderSettings() {
  document.getElementById('set-lang').value = store.settings.lang || 'ja';
  document.getElementById('set-auto-copy').checked = Boolean(store.settings.autoCopy);
  document.getElementById('set-color-done').value = store.settings.colorDone || '#16a34a';
  document.getElementById('set-color-pending').value = store.settings.colorPending || '#dc2626';
}

function renderActiveTab() {
  if (activeTab === 'select') renderSelect();
  else if (activeTab === 'setup') renderSetup();
  else if (activeTab === 'status') renderStatus();
  else if (activeTab === 'log') renderLog();
  else if (activeTab === 'settings') renderSettings();
}

// ==================== EVENT BINDINGS ====================
function bindEvents() {
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.onclick = () => {
      activeTab = btn.dataset.tab;
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b === btn));
      document.querySelectorAll('.tab-panel').forEach(p => p.classList.toggle('active', p.id === `tab-${activeTab}`));
      renderActiveTab();
    };
  });

  const pinBtn = document.getElementById('btn-pin');
  pinBtn.classList.toggle('active', Boolean(store.settings.alwaysOnTop));
  pinBtn.onclick = async () => {
    const next = !store.settings.alwaysOnTop;
    store.settings.alwaysOnTop = await window.api.setPin(next);
    pinBtn.classList.toggle('active', store.settings.alwaysOnTop);
    await saveStore();
  };

  document.getElementById('btn-copy-path').onclick = () => {
    const val = document.getElementById('current-path').value;
    if (!val) return;
    window.api.copyText(val);
    const btn = document.getElementById('btn-copy-path');
    btn.textContent = t('common.copied');
    setTimeout(() => { btn.textContent = t('common.copy'); }, 1000);
  };

  document.getElementById('btn-open-current').onclick = () => {
    const val = document.getElementById('current-path').value;
    if (val) window.api.openDir(val);
  };

  window.addEventListener('keydown', (e) => {
    if (activeTab !== 'select') return;
    if (document.activeElement && ['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;

    const { rootNode } = buildExperimentTree(getProfile());
    const { columns } = getTreeSelectState(rootNode);
    if (!columns || columns.length === 0) return;
    const totalAxes = columns.length;

    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      focusedAxis = Math.max(0, focusedAxis - 1);
      renderSelect();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      focusedAxis = Math.min(totalAxes - 1, focusedAxis + 1);
      renderSelect();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      stepUnifiedAxis(focusedAxis, -1);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      stepUnifiedAxis(focusedAxis, 1);
    }
  });

  // Profile actions
  document.getElementById('profile-select').onchange = async (e) => {
    store.activeProfileId = e.target.value;
    selectedTreePath = [];
    await saveStore();
    await refreshScanAndWatcher();
  };

  document.getElementById('btn-profile-new').onclick = () => {
    showInputModal(t('setup.new'), '', async (name) => {
      const id = 'prof_' + Date.now();
      store.profiles.push({
        id,
        name,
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
      });
      store.activeProfileId = id;
      selectedTreePath = [];
      await saveStore();
      await refreshScanAndWatcher();
    });
  };

  document.getElementById('btn-profile-rename').onclick = () => {
    const p = getProfile();
    showInputModal(t('setup.rename'), p.name, async (name) => {
      p.name = name;
      await saveStore();
      renderSetup();
    });
  };

  document.getElementById('btn-profile-del').onclick = async () => {
    if (store.profiles.length <= 1) return;
    const idx = store.profiles.findIndex(p => p.id === store.activeProfileId);
    store.profiles.splice(idx, 1);
    store.activeProfileId = store.profiles[0].id;
    selectedTreePath = [];
    await saveStore();
    await refreshScanAndWatcher();
  };

  // Root path
  document.getElementById('btn-browse-root').onclick = async () => {
    const p = getProfile();
    const chosen = await window.api.selectDir(p.rootPath);
    if (chosen) {
      p.rootPath = chosen;
      await saveStore();
      renderSetup();
    }
  };

  document.getElementById('setup-root-path').oninput = (e) => {
    getProfile().rootPath = normalizeRootPath(e.target.value);
  };

  document.getElementById('setup-root-path').onchange = async (e) => {
    const clean = normalizeRootPath(e.target.value);
    e.target.value = clean;
    getProfile().rootPath = clean;
    await saveStore();
  };

  // Required count & searchable extension combo
  document.getElementById('setup-req-count').onchange = async (e) => {
    const tb = getActiveTable(getProfile());
    tb.requiredCount = Math.max(1, parseInt(e.target.value, 10) || 1);
    await saveStore();
  };

  const extInput = document.getElementById('setup-req-ext');
  const extDropdown = document.getElementById('ext-dropdown');

  function renderExtDropdown(query) {
    const q = (query || '').trim().toLowerCase();
    const matched = EXT_PRESETS.filter(ext => !q || ext.toLowerCase().includes(q));
    extDropdown.innerHTML = '';
    for (const ext of matched) {
      const opt = document.createElement('div');
      opt.className = 'ext-option';
      opt.textContent = ext;
      opt.onmousedown = async (e) => {
        e.preventDefault();
        extInput.value = ext;
        getActiveTable(getProfile()).requiredExt = ext;
        extDropdown.classList.remove('open');
        await saveStore();
      };
      extDropdown.append(opt);
    }
    extDropdown.classList.toggle('open', matched.length > 0);
  }

  extInput.onfocus = () => renderExtDropdown('');
  extInput.oninput = () => renderExtDropdown(extInput.value);
  extInput.onblur = async () => {
    setTimeout(() => extDropdown.classList.remove('open'), 120);
    getActiveTable(getProfile()).requiredExt = extInput.value.trim() || '*';
    await saveStore();
  };

  // Footer Save & Create (Always Batch)
  document.getElementById('btn-apply-create').onclick = async () => {
    if (isEditingCell && document.activeElement) {
      document.activeElement.blur();
    }
    const p = getProfile();
    const rootInp = document.getElementById('setup-root-path');
    p.rootPath = normalizeRootPath(rootInp.value);
    rootInp.value = p.rootPath;
    await saveStore();

    if (!p.rootPath) {
      rootInp.focus();
      rootInp.style.borderColor = '#18181b';
      setTimeout(() => { rootInp.style.borderColor = ''; }, 1000);
      return;
    }

    const { allTargets } = buildAllTargets(p);
    await window.api.ensureDirs(allTargets.map(tg => tg.path));
    await refreshScanAndWatcher();

    const btn = document.getElementById('btn-apply-create');
    btn.textContent = t('setup.appliedMsg');
    setTimeout(() => { btn.textContent = t('setup.applyCreate'); }, 1000);
  };

  // Table row/col controls
  document.getElementById('btn-add-col').onclick = async () => {
    const p = getProfile();
    const tb = getActiveTable(p);
    const insertIdx = Math.max(0, tb.columns.length - 1);
    tb.columns.splice(insertIdx, 0, '');
    tb.rows.forEach(r => r.splice(insertIdx, 0, ''));
    await saveStore();
    renderSetup();
  };

  document.getElementById('btn-add-row').onclick = async () => {
    const p = getProfile();
    const tb = getActiveTable(p);
    tb.rows.push(new Array(tb.columns.length).fill(''));
    await saveStore();
    renderSetup();
  };

  document.addEventListener('click', closeContextMenu);
  window.addEventListener('blur', closeContextMenu);

  // Setup table keyboard navigation
  const setupTable = document.getElementById('setup-table');
  setupTable.addEventListener('keydown', (e) => {
    if (isEditingCell) return;
    const tb = getActiveTable(getProfile());
    const maxR = tb.rows.length;
    const maxC = tb.columns.length - 1;

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      tableCursor.r = Math.max(0, tableCursor.r - 1);
      renderSetupTable();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      tableCursor.r = Math.min(maxR, tableCursor.r + 1);
      renderSetupTable();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      tableCursor.c = Math.max(0, tableCursor.c - 1);
      renderSetupTable();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      tableCursor.c = Math.min(maxC, tableCursor.c + 1);
      renderSetupTable();
    } else if (e.key === ' ') {
      e.preventDefault();
      startCellEdit();
    }
  });

  // Status controls
  document.querySelectorAll('#tab-status .seg-btn').forEach(btn => {
    btn.onclick = () => {
      statusViewMode = btn.dataset.view;
      renderStatus();
    };
  });

  document.getElementById('status-table-filter').onchange = (e) => {
    statusTableId = e.target.value;
    renderStatus();
  };

  document.getElementById('status-incomplete-only').onchange = () => renderStatus();
  document.getElementById('btn-status-refresh').onclick = () => refreshScanAndWatcher();

  document.getElementById('btn-zoom-in').onclick = () => {
    treeZoom = Math.min(2.0, Math.round((treeZoom + 0.15) * 100) / 100);
    renderStatus();
  };
  document.getElementById('btn-zoom-out').onclick = () => {
    treeZoom = Math.max(0.4, Math.round((treeZoom - 0.15) * 100) / 100);
    renderStatus();
  };
  document.getElementById('status-container').addEventListener('wheel', (e) => {
    if (statusViewMode !== 'tree' || !e.ctrlKey) return;
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.1 : -0.1;
    treeZoom = Math.max(0.4, Math.min(2.0, Math.round((treeZoom + delta) * 100) / 100));
    renderStatus();
  }, { passive: false });

  // Log controls
  document.getElementById('btn-clear-log').onclick = async () => {
    store.logs = [];
    await saveStore();
    renderLog();
  };

  // Settings controls
  document.getElementById('set-lang').onchange = async (e) => {
    store.settings.lang = e.target.value;
    await saveStore();
    applyI18n();
    renderActiveTab();
  };

  document.getElementById('set-auto-copy').onchange = async (e) => {
    store.settings.autoCopy = e.target.checked;
    await saveStore();
  };

  document.getElementById('set-color-done').onchange = async (e) => {
    store.settings.colorDone = e.target.value;
    applyColors();
    await saveStore();
    if (activeTab === 'status') renderStatus();
  };

  document.getElementById('set-color-pending').onchange = async (e) => {
    store.settings.colorPending = e.target.value;
    applyColors();
    await saveStore();
    if (activeTab === 'status') renderStatus();
  };

  document.getElementById('btn-reset-colors').onclick = async () => {
    store.settings.colorDone = '#16a34a';
    store.settings.colorPending = '#dc2626';
    applyColors();
    await saveStore();
    renderSettings();
    if (activeTab === 'status') renderStatus();
  };

  document.getElementById('btn-open-store').onclick = () => {
    window.api.openStoreDir();
  };

  // Live watcher updates
  window.api.onWatcherUpdate(async ({ events }) => {
    if (events && events.length > 0) {
      store.logs = [...events.reverse(), ...(store.logs || [])].slice(0, 200);
      await saveStore();
    }
    const profile = getProfile();
    const { allTargets, checkPaths } = buildAllTargets(profile);
    if (profile.rootPath && allTargets.length > 0) {
      const scanRes = await window.api.scanTargets({ targets: allTargets, checkPaths });
      scanResults = scanRes.results || {};
      existsMap = scanRes.existsMap || {};
    }
    if (['select', 'status', 'log'].includes(activeTab)) {
      renderActiveTab();
    }
  });
}

async function init() {
  store = await window.api.loadStore();
  applyColors();
  applyI18n();
  bindEvents();
  await refreshScanAndWatcher();
}

init();
