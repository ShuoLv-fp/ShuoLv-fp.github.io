export const STORAGE_KEY = 'fgo_archive_v2';
const LEGACY_KEYS = ['fgo_box', 'fgoBox'];

// 无圣杯时的星级等级上限；未知星级按 90 处理
export const RARITY_MAX_LEVEL = Object.freeze({ 5: 90, 4: 80, 3: 70, 2: 65, 1: 60, 0: 65 });

export function defaultLevelForServant(servant) {
  const rarity = String(servant?.basic?.稀有度 ?? '').trim();
  return RARITY_MAX_LEVEL[rarity] ?? 90;
}

// 一次性把已有 BOX 记录的等级批量改为对应星级满级（无圣杯），并记录迁移标记
export function applyRarityMaxLevelMigration(state, servants = []) {
  if (state?.migrations?.rarityMaxLevel) return false;
  const byId = new Map((servants || []).map(servant => [Number(servant.id), servant]));
  for (const record of Object.values(state?.box || {})) {
    const servant = byId.get(Number(record.id));
    if (servant) record.level = defaultLevelForServant(servant);
  }
  state.migrations = { ...(state.migrations || {}), rarityMaxLevel: true };
  return true;
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function clamp(value, min, max, fallback) {
  const number = Number.parseInt(value, 10);
  return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : fallback;
}

function normalizeRecord(id, value = {}, validIds) {
  const numericId = Number.parseInt(value?.id ?? id, 10);
  if (!Number.isInteger(numericId) || numericId <= 0) throw new Error(`无效的从者编号：${id}`);
  const skills = Array.isArray(value?.skills) && value.skills.length ? value.skills : [1, 1, 1];
  const record = {
    id: numericId,
    level: clamp(value?.level, 1, 120, 90),
    npLevel: clamp(value?.npLevel ?? value?.np, 1, 5, 1),
    skills: skills.map(skill => clamp(skill, 1, 10, 1)),
    maxBond: Boolean(value?.maxBond),
    bondNine: !value?.maxBond && Boolean(value?.bondNine),
  };
  if (validIds?.size && !validIds.has(numericId)) {
    record.unknown = true;
    record.warning = `当前数据中未找到 No.${numericId}，已保留原记录`;
  }
  return record;
}

function normalizeBox(box, validIds) {
  const normalized = {};
  if (Array.isArray(box)) {
    for (const item of box) {
      const value = typeof item === 'object' && item !== null ? item : { id: item };
      const record = normalizeRecord(value.id, value, validIds);
      normalized[String(record.id)] = record;
    }
    return normalized;
  }
  if (!box || typeof box !== 'object') throw new Error('BOX 内容必须是对象或数组');
  for (const [id, value] of Object.entries(box)) {
    const record = normalizeRecord(id, value, validIds);
    normalized[String(record.id)] = record;
  }
  return normalized;
}

export function normalizeState(value, validIds) {
  if (Array.isArray(value)) {
    return { schemaVersion: 2, box: normalizeBox(value, validIds), recentQueries: [], teams: [] };
  }
  if (!value || typeof value !== 'object') throw new Error('备份根节点必须是对象或数组');
  if (value.schemaVersion != null && Number(value.schemaVersion) !== 2) throw new Error(`不支持的备份版本：${value.schemaVersion}`);
  const isVersioned = value.schemaVersion != null || Object.hasOwn(value, 'box');
  const normalized = {
    schemaVersion: 2,
    box: normalizeBox(isVersioned ? (value.box || {}) : value, validIds),
    recentQueries: Array.isArray(value.recentQueries) ? clone(value.recentQueries) : [],
    teams: Array.isArray(value.teams) ? clone(value.teams) : [],
  };
  for (const key of ['simulatorDraft', 'lastQuery', 'migrations']) {
    if (value[key] && typeof value[key] === 'object' && !Array.isArray(value[key])) normalized[key] = clone(value[key]);
  }
  return normalized;
}

function parseJson(raw, label) {
  try {
    return JSON.parse(raw);
  } catch (error) {
    throw new Error(`${label}无法读取：${error.message}`);
  }
}

export function saveBox(storage, state, validIds) {
  const normalized = normalizeState(state, validIds);
  storage.setItem(STORAGE_KEY, JSON.stringify(normalized));
  return normalized;
}

export function loadBox(storage, validIds) {
  const current = storage.getItem(STORAGE_KEY);
  if (current != null) return normalizeState(parseJson(current, '本地 BOX '), validIds);

  for (const key of LEGACY_KEYS) {
    const legacy = storage.getItem(key);
    if (legacy == null) continue;
    const state = normalizeState(parseJson(legacy, `旧版 ${key} `), validIds);
    storage.setItem(STORAGE_KEY, JSON.stringify(state));
    return state;
  }
  return { schemaVersion: 2, box: {}, recentQueries: [], teams: [] };
}

export function importBox(json, validIds) {
  const value = typeof json === 'string' ? parseJson(json, '导入文件') : clone(json);
  return normalizeState(value, validIds);
}

export function exportBox(state, now = new Date()) {
  const normalized = normalizeState(state);
  return JSON.stringify({ ...normalized, exportedAt: now.toISOString() }, null, 2);
}

export function savePreset(state, preset) {
  if (!preset?.id || !preset?.name || !preset?.query) throw new Error('检索预设缺少名称或条件');
  const next = normalizeState(state);
  next.recentQueries = [...next.recentQueries.filter(item => item.id !== preset.id), clone(preset)];
  return next;
}

export function deletePreset(state, id) {
  const next = normalizeState(state);
  next.recentQueries = next.recentQueries.filter(item => item.id !== id);
  return next;
}
