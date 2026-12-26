import { element } from './render.js';
import { applyRarityMaxLevelMigration, defaultLevelForServant, exportBox, importBox, loadBox, saveBox, STORAGE_KEY } from './storage.js';
import { renderBondBonusDashboard } from './views/bond-bonus-dashboard.js';
import { readBoxFilters, renderBoxRows, renderBoxView } from './views/box.js';

const app = document.querySelector('#app');
const notice = document.querySelector('#notice');
const preview = document.querySelector('#servant-preview');
const pagesStorageKey = `${STORAGE_KEY}:pages-fgo`;
const storage = {
  getItem: key => key === STORAGE_KEY ? localStorage.getItem(pagesStorageKey) : null,
  setItem: (_key, value) => localStorage.setItem(pagesStorageKey, value),
};

async function start() {
  const [response, buffsResponse] = await Promise.all([fetch('./servants.json'), fetch('./servant-buffs.json').catch(() => null)]);
  if (!response.ok) throw new Error(`从者数据读取失败（${response.status}）`);
  const servants = await response.json();
  const servantBuffs = buffsResponse?.ok ? await buffsResponse.json() : {};
  const byId = new Map(servants.map(servant => [servant.id, servant]));
  const validIds = new Set(byId.keys());
  const classes = [...new Set(servants.map(servant => servant.basic.职阶).filter(Boolean))].sort();
  const facets = { servants: { classes } };
  const blank = { schemaVersion: 2, box: {}, recentQueries: [], teams: [] };
  let state = blank;
  let query = {};
  let available = true;

  function readSavedBox() {
    try {
      state = loadBox(storage, validIds);
      if (applyRarityMaxLevelMigration(state, servants)) state = saveBox(storage, state, validIds);
      available = true;
      notice.textContent = '';
    } catch (error) {
      available = false;
      notice.textContent = `${error.message}。可导入备份恢复 BOX。`;
    }
  }

  function render() {
    const view = location.hash === '#box' ? '#box' : '#dashboard';
    for (const link of document.querySelectorAll('.fgo-pages-nav a')) {
      if (link.hash === view) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    app.replaceChildren(view === '#box'
      ? renderBoxView(state, servants, facets, query, servantBuffs)
      : renderBondBonusDashboard(servants, state.box, servantBuffs));
  }

  function save(next, message, { importing = false, redraw = true } = {}) {
    if (!available && !importing) {
      notice.textContent = '请先导入 BOX 备份，再编辑记录。';
      if (redraw) render();
      return false;
    }
    try {
      state = saveBox(storage, next, validIds);
      available = true;
      notice.textContent = message;
    } catch (error) {
      notice.textContent = `BOX 保存失败：${error.message}`;
      if (redraw) render();
      return false;
    }
    if (redraw) render();
    return true;
  }

  function refreshBoxResults(form) {
    query = readBoxFilters(form);
    app.querySelector('#box-results').replaceWith(renderBoxRows(state, servants, query, servantBuffs));
  }

  app.addEventListener('input', ({ target }) => {
    const form = target.closest('#box-filters');
    if (form && target.type === 'search') refreshBoxResults(form);
  });

  app.addEventListener('change', async ({ target }) => {
    if (target.matches('[data-action="import-box"]')) {
      const file = target.files?.[0];
      target.value = '';
      if (!file) return;
      try {
        const next = importBox(await file.text(), validIds);
        const count = Object.keys(next.box).length;
        if (confirm(`导入 ${count} 条记录并替换此浏览器中的 BOX？`)) save(next, `已导入 ${count} 条 BOX 记录。`, { importing: true });
      } catch (error) {
        notice.textContent = `导入失败：${error.message}`;
      }
      return;
    }
    const form = target.closest('#box-filters');
    if (form && target.tagName === 'SELECT') {
      refreshBoxResults(form);
      return;
    }
    const { boxId, boxField, skillIndex } = target.dataset;
    if (!boxField || !state.box[boxId]) return;
    const record = { ...state.box[boxId], skills: [...state.box[boxId].skills] };
    if (boxField === 'skills') record.skills[skillIndex] = target.value;
    else record[boxField] = target.value;
    save({ ...state, box: { ...state.box, [boxId]: record } }, 'BOX 已保存。', { redraw: false });
    target.value = boxField === 'skills' ? state.box[boxId].skills[skillIndex] : state.box[boxId][boxField];
  });

  app.addEventListener('click', ({ target }) => {
    const control = target.closest('button');
    if (!control) return;
    const { servantId, action, boxId, bondStage, deleteBoxId } = control.dataset;
    if (control.dataset.boxSkillStep != null) {
      const record = state.box[boxId];
      if (record) {
        const index = Number(control.dataset.skillIndex);
        const current = Number(record.skills[index]) || 1;
        const next = control.dataset.boxSkillStep === 'max' ? 10 : Math.min(10, Math.max(1, current + Number(control.dataset.boxSkillStep)));
        save({ ...state, box: { ...state.box, [boxId]: { ...record, skills: record.skills.map((value, i) => i === index ? next : value) } } }, 'BOX 已保存。');
      }
      return;
    }
    if (byId.has(Number(servantId))) {
      const servant = byId.get(Number(servantId));
      preview.querySelector('h2').textContent = servant.name_cn;
      preview.querySelector('p').textContent = `No.${servant.id} · ${servant.basic.稀有度 || '—'}★ ${servant.basic.职阶 || ''}`;
      preview.showModal();
      return;
    }

    const box = { ...state.box };
    switch (action) {
      case 'export-box': {
        const fileUrl = URL.createObjectURL(new Blob([exportBox(state)], { type: 'application/json' }));
        element('a', { attrs: { href: fileUrl, download: 'fgo-box.json' } }).click();
        setTimeout(() => URL.revokeObjectURL(fileUrl), 1000);
        return;
      }
      case 'picker-add-box': {
        const selected = app.querySelectorAll('[data-picker-servant-id][aria-pressed="true"]');
        for (const tile of selected) {
          const id = Number(tile.dataset.pickerServantId);
          if (!box[id]) box[id] = { id, level: defaultLevelForServant(byId.get(id)), npLevel: 1, skills: [1, 1, 1] };
        }
        save({ ...state, box }, `已加入 ${selected.length} 骑从者。`);
        return;
      }
      case 'toggle-bond-mark': {
        if (!box[boxId]) return;
        const max = bondStage === 'max';
        box[boxId] = {
          ...box[boxId],
          maxBond: max && !box[boxId].maxBond,
          bondNine: !max && !box[boxId].bondNine,
        };
        save({ ...state, box }, '羁绊标记已保存。');
        return;
      }
      case 'clear-box':
        if (Object.keys(box).length && confirm(`清空当前浏览器中的 ${Object.keys(box).length} 条 BOX 记录？`)) {
          save({ ...state, box: {} }, '已清空 BOX。');
        }
        return;
      case 'clear-box-filters':
        query = {};
        render();
        return;
    }
    if (deleteBoxId && box[deleteBoxId]) {
      delete box[deleteBoxId];
      save({ ...state, box }, '已删除 BOX 记录。');
    }
  });

  window.addEventListener('hashchange', render);
  window.addEventListener('storage', event => {
    if (event.key !== pagesStorageKey && event.key !== null) return;
    readSavedBox();
    render();
  });
  preview.querySelector('button').addEventListener('click', () => preview.close());
  readSavedBox();
  render();
}

start().catch(error => {
  app.replaceChildren(element('p', { attrs: { role: 'alert' }, text: `${error.message}。请刷新页面，或下载离线看板。` }));
});
