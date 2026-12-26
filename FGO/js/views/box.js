import { normalizeText } from '../query.js';
import { element, localAssetPath, sectionHeading } from '../render.js';
import { RARITY_MAX_LEVEL } from '../storage.js';

function servantMap(servants) {
  return new Map(servants.map(servant => [Number(servant.id), servant]));
}

function ownedRecords(state, servants, query = {}) {
  const byId = servantMap(servants);
  const needle = normalizeText(query.text);
  const classes = new Set(query.classes || []);
  return Object.values(state.box || {}).map(box => ({ box, servant: byId.get(Number(box.id)) || null })).filter(({ box, servant }) => {
    if (classes.size && !classes.has(servant?.basic?.职阶)) return false;
    if (!needle) return true;
    return normalizeText([box.id, servant?.name_cn, servant?.name_jp, servant?.name_en, servant?.basic?.昵称, servant?.basic?.职阶].filter(Boolean).join(' ')).includes(needle);
  }).sort((a, b) => Number(a.box.id) - Number(b.box.id));
}

function statInput(id, field, value, min, max, label, skillIndex) {
  return element('input', {
    className: 'box-stat-input',
    attrs: { type: 'number', min, max, value, 'aria-label': label },
    dataset: { boxId: id, boxField: field, skillIndex },
  });
}

function avatar(servant, id, extraClass = '') {
  const frame = element('div', { className: `box-avatar ${extraClass}`.trim() });
  if (!servant?.avatar) {
    frame.append(element('span', { text: `No.${id}` }));
    return frame;
  }
  const image = element('img', { attrs: { src: localAssetPath(servant.avatar), alt: `${servant.name_cn}头像`, loading: 'lazy' } });
  image.addEventListener('error', () => frame.replaceChildren(element('span', { text: `No.${id}` })), { once: true });
  frame.append(image);
  return frame;
}

function formatBuffValue(value) {
  const number = Number(value) || 0;
  return Number.isInteger(number) ? String(number) : number.toFixed(1);
}

function buffSummary(buffs) {
  const data = buffs || { a: 0, b: 0, c: 0, selfCharge: 0, allyCharge: 0 };
  const title = `A类增伤 ${formatBuffValue(data.a)}% · B类增伤 ${formatBuffValue(data.b)}% · C类增伤 ${formatBuffValue(data.c)}% · 自充 ${formatBuffValue(data.selfCharge)}% · 他充 ${formatBuffValue(data.allyCharge)}%`;
  return element('div', { className: 'box-buffs', attrs: { title, 'aria-label': title }, children: [
    element('span', { className: 'box-buffs__group', children: [
      element('span', { className: 'box-buffs__label', text: '增伤' }),
      element('span', { className: 'box-buff is-a', children: [element('b', { text: 'A' }), element('span', { text: formatBuffValue(data.a) })] }),
      element('span', { className: 'box-buff is-b', children: [element('b', { text: 'B' }), element('span', { text: formatBuffValue(data.b) })] }),
      element('span', { className: 'box-buff is-c', children: [element('b', { text: 'C' }), element('span', { text: formatBuffValue(data.c) })] }),
    ] }),
    element('span', { className: 'box-buffs__group', children: [
      element('span', { className: 'box-buffs__label', text: '充能' }),
      element('span', { className: 'box-buff is-self', children: [element('b', { text: '自' }), element('span', { text: formatBuffValue(data.selfCharge) })] }),
      element('span', { className: 'box-buff is-ally', children: [element('b', { text: '他' }), element('span', { text: formatBuffValue(data.allyCharge) })] }),
    ] }),
  ] });
}

function skillControl(box, name, level, index) {
  return element('span', { className: 'box-skill-stepper', children: [
    element('button', {
      className: 'box-step', attrs: { type: 'button', 'aria-label': `${name}技能${index + 1}等级减一` },
      dataset: { boxSkillStep: '-1', boxId: box.id, skillIndex: index }, text: '−',
    }),
    statInput(box.id, 'skills', level, 1, 10, `${name}技能${index + 1}等级`, index),
    element('button', {
      className: 'box-step', attrs: { type: 'button', 'aria-label': `${name}技能${index + 1}等级加一` },
      dataset: { boxSkillStep: '1', boxId: box.id, skillIndex: index }, text: '+',
    }),
    element('button', {
      className: 'box-step box-step--max', attrs: { type: 'button', 'aria-label': `${name}技能${index + 1}直接设为10` },
      dataset: { boxSkillStep: 'max', boxId: box.id, skillIndex: index }, text: '10',
    }),
  ] });
}

function renderRow({ box, servant, buffs }) {
  const name = servant?.name_cn || `未知从者 No.${box.id}`;
  const bondClass = box.maxBond ? 'box-avatar--max-bond' : box.bondNine ? 'box-avatar--bond-nine' : 'box-avatar--owned';
  return element('article', { className: 'box-row', children: [
    element('div', { className: 'box-row__head', children: [
      avatar(servant, box.id, bondClass),
      element('div', { className: 'box-identity', children: [
        element('span', { className: 'record-number', text: `No.${String(box.id).padStart(3, '0')}` }),
        element('button', { className: 'owner-link', attrs: { type: 'button' }, dataset: servant ? { servantId: box.id } : {}, text: name }),
        servant ? element('small', { text: `${servant.basic?.稀有度 || '?'}★ ${servant.basic?.职阶 || '未知职阶'}` }) : null,
        box.maxBond ? element('small', { className: 'box-bond-badge box-bond-badge--max', text: '满羁绊' }) : null,
        box.bondNine ? element('small', { className: 'box-bond-badge box-bond-badge--nine', text: '9羁绊' }) : null,
        box.warning ? element('small', { className: 'source-warning', text: box.warning }) : null,
      ] }),
    ] }),
    buffSummary(buffs),
    element('div', { className: 'box-fields', children: [
      element('label', { children: [element('span', { text: '等级' }), statInput(box.id, 'level', box.level, 1, 120, `${name}等级`)] }),
      element('label', { children: [element('span', { text: '宝具' }), statInput(box.id, 'npLevel', box.npLevel, 1, 5, `${name}宝具等级`)] }),
      element('div', { className: 'box-skills', children: [
        element('span', { text: '技能' }),
        ...box.skills.map((level, index) => skillControl(box, name, level, index)),
      ] }),
    ] }),
    element('div', { className: 'box-actions', children: [
      servant ? element('button', { className: 'button button--quiet', attrs: { type: 'button' }, dataset: { simulatorServant: box.id }, text: '加入模拟' }) : null,
      element('button', {
        className: `button button--quiet box-bond-toggle box-bond-toggle--nine${box.bondNine ? ' is-active' : ''}`,
        attrs: { type: 'button', 'aria-pressed': String(Boolean(box.bondNine)), 'aria-label': box.bondNine ? `取消${name}的9羁绊标记` : `标记${name}为9羁绊` },
        dataset: { action: 'toggle-bond-mark', boxId: box.id, bondStage: 'nine' },
        text: box.bondNine ? '9羁绊 ✓' : '标记9羁绊',
      }),
      element('button', {
        className: `button button--quiet box-bond-toggle box-bond-toggle--max${box.maxBond ? ' is-active' : ''}`,
        attrs: { type: 'button', 'aria-pressed': String(Boolean(box.maxBond)), 'aria-label': box.maxBond ? `取消${name}的满羁绊标记` : `标记${name}为满羁绊` },
        dataset: { action: 'toggle-bond-mark', boxId: box.id, bondStage: 'max' },
        text: box.maxBond ? '满羁绊 ✓' : '标记满羁绊',
      }),
      element('button', { className: 'button button--danger', attrs: { type: 'button', 'aria-label': `从BOX删除${name}` }, dataset: { deleteBoxId: box.id }, text: '删除' }),
    ] }),
  ] });
}

export function renderBoxRows(state, servants, query = {}, buffs = {}) {
  const matches = ownedRecords(state, servants, query);
  const total = Object.keys(state.box || {}).length;
  const maxBond = Object.values(state.box || {}).filter(box => box.maxBond).length;
  const bondNine = Object.values(state.box || {}).filter(box => box.bondNine && !box.maxBond).length;
  const container = element('section', { attrs: { id: 'box-results', 'aria-live': 'polite' } });
  const count = element('p', { children: [element('strong', { text: matches.length }), document.createTextNode(` / ${total} 骑显示中 · 9羁绊 ${bondNine} 骑 · 满羁绊 ${maxBond} 骑`)] });
  container.append(element('div', { className: 'results-bar', children: [count, element('span', { text: '所有修改仅保存在当前浏览器' })] }));
  if (!matches.length) {
    container.append(element('div', { className: 'empty-state', children: [element('h2', { text: 'BOX 中没有符合条件的从者' }), element('p', { text: '可在上方点选头像批量加入，或清空筛选条件。' })] }));
  } else {
    container.append(element('div', {
      className: 'box-list',
      children: matches.map(({ box, servant }) => renderRow({
        box,
        servant,
        buffs: buffs?.[String(box.id)] ?? buffs?.[Number(box.id)] ?? null,
      })),
    }));
  }
  return container;
}

function pickerAvatar(servant, id) {
  const thumb = element('span', { className: 'box-picker__thumb' });
  if (!servant.avatar) {
    thumb.append(element('span', { className: 'box-picker__fallback', text: `No.${id}` }));
    return thumb;
  }
  const image = element('img', { attrs: { src: localAssetPath(servant.avatar), alt: `${servant.name_cn}头像`, loading: 'lazy' } });
  image.addEventListener('error', () => thumb.replaceChildren(element('span', { className: 'box-picker__fallback', text: `No.${id}` })), { once: true });
  thumb.append(image);
  return thumb;
}

function renderPickerTile(servant, box) {
  const id = Number(servant.id);
  const record = box[String(id)];
  const owned = Boolean(record);
  const maxBond = Boolean(record?.maxBond);
  const bondNine = !maxBond && Boolean(record?.bondNine);
  const classes = ['box-picker__tile'];
  if (owned) classes.push('is-owned');
  if (bondNine) classes.push('is-bond-nine');
  if (maxBond) classes.push('is-max-bond');
  const tile = element('button', {
    className: classes.join(' '),
    attrs: {
      type: 'button',
      'aria-pressed': 'false',
      'aria-label': `${servant.name_cn}${owned ? '，已在 BOX 中' : '，点击选择'}`,
    },
    dataset: {
      pickerServantId: id,
      pickerName: servant.name_cn || '',
      pickerClass: servant.basic?.职阶 || '',
      pickerOwned: owned ? 'true' : 'false',
    },
  });
  tile.append(pickerAvatar(servant, id));
  tile.append(element('span', { className: 'box-picker__name', text: servant.name_cn || `No.${id}` }));
  tile.append(element('span', { className: 'box-picker__meta', text: `${servant.basic?.稀有度 || '?'}★ ${servant.basic?.职阶 || ''}` }));
  if (owned) tile.append(element('span', { className: 'box-picker__badge', text: maxBond ? '满' : bondNine ? '9' : '有' }));
  return tile;
}

function renderPicker(servants, state, facets) {
  const box = state.box || {};
  const ownedCount = Object.keys(box).length;
  const search = element('input', { attrs: { type: 'search', placeholder: '搜索名字 / 编号 / 职阶', 'aria-label': '在全部从者中搜索', autocomplete: 'off' } });
  const classSelect = element('select', { attrs: { 'aria-label': '按职阶筛选全部从者' }, children: [
    element('option', { attrs: { value: '' }, text: '全部职阶' }),
    ...(facets.servants?.classes || []).map(className => element('option', { attrs: { value: className }, text: className })),
  ] });
  const hideOwned = element('input', { attrs: { type: 'checkbox', checked: '' } });
  const levelHint = element('span', {
    className: 'box-picker__level',
    text: `默认等级按星级满级（无圣杯）：${Object.entries(RARITY_MAX_LEVEL).filter(([rarity]) => rarity !== '0').toSorted((a, b) => Number(b[0]) - Number(a[0])).map(([rarity, level]) => `${rarity}★${level}`).join(' · ')}`,
  });
  const count = element('span', { className: 'box-picker__count', text: '已选 0 骑' });
  const addButton = element('button', { className: 'button', attrs: { type: 'button', disabled: '' }, dataset: { action: 'picker-add-box' }, text: '加入 BOX' });
  const selectVisible = element('button', { className: 'button button--quiet', attrs: { type: 'button' }, text: '全选当前结果' });
  const clearSelection = element('button', { className: 'button button--quiet', attrs: { type: 'button' }, text: '清除选择' });
  const grid = element('div', { className: 'box-picker__grid', children: servants.map(servant => renderPickerTile(servant, box)) });

  const updateSelection = () => {
    const selected = grid.querySelectorAll('[data-picker-servant-id][aria-pressed="true"]').length;
    count.textContent = `已选 ${selected} 骑`;
    addButton.textContent = selected ? `加入 BOX（${selected}）` : '加入 BOX';
    addButton.disabled = selected === 0;
  };
  const applyFilter = () => {
    const needle = normalizeText(search.value);
    const className = classSelect.value;
    const onlyUnowned = hideOwned.checked;
    for (const tile of grid.children) {
      const matchesText = !needle || normalizeText([tile.dataset.pickerName, tile.dataset.pickerServantId, tile.dataset.pickerClass].join(' ')).includes(needle);
      const matchesClass = !className || tile.dataset.pickerClass === className;
      const matchesOwned = !onlyUnowned || tile.dataset.pickerOwned !== 'true';
      tile.hidden = !(matchesText && matchesClass && matchesOwned);
    }
    updateSelection();
  };
  grid.addEventListener('click', event => {
    const tile = event.target.closest('[data-picker-servant-id]');
    if (!tile || tile.dataset.pickerOwned === 'true') return;
    const selected = tile.getAttribute('aria-pressed') === 'true';
    tile.setAttribute('aria-pressed', selected ? 'false' : 'true');
    tile.classList.toggle('is-selected', !selected);
    updateSelection();
  });
  selectVisible.addEventListener('click', () => {
    for (const tile of grid.children) {
      if (tile.hidden || tile.dataset.pickerOwned === 'true') continue;
      tile.setAttribute('aria-pressed', 'true');
      tile.classList.add('is-selected');
    }
    updateSelection();
  });
  clearSelection.addEventListener('click', () => {
    for (const tile of grid.children) {
      tile.setAttribute('aria-pressed', 'false');
      tile.classList.remove('is-selected');
    }
    updateSelection();
  });
  search.addEventListener('input', applyFilter);
  classSelect.addEventListener('change', applyFilter);
  hideOwned.addEventListener('change', applyFilter);

  return element('section', { className: 'box-picker', children: [
    element('div', { className: 'box-picker__head', children: [
      element('h3', { text: '从者图鉴 · 点选头像批量加入' }),
      element('p', { text: `全部 ${servants.length} 骑，其中 ${ownedCount} 骑已在 BOX。灰色头像为已拥有：铜色仅持有、银色 9 羁绊、金色满羁绊。` }),
    ] }),
    element('div', { className: 'box-picker__bar', children: [
      search,
      classSelect,
      element('label', { className: 'box-picker__checkbox', children: [hideOwned, element('span', { text: '隐藏已在 BOX' })] }),
      levelHint,
      selectVisible,
      clearSelection,
      count,
      addButton,
    ] }),
    grid,
  ] });
}

export function renderBoxView(state, servants, facets, query = {}, buffs = {}) {
  const search = element('input', { attrs: { type: 'search', name: 'text', value: query.text || '', placeholder: '查找 BOX 内从者', autocomplete: 'off' } });
  const classFilter = element('select', { attrs: { name: 'classes', multiple: '', size: '4' }, children: (facets.servants?.classes || []).map(className => {
    const option = element('option', { attrs: { value: className }, text: className });
    option.selected = (query.classes || []).includes(className);
    return option;
  }) });
  const filterForm = element('form', { className: 'box-filter-form', attrs: { id: 'box-filters' }, children: [
    element('label', { children: [element('span', { text: 'BOX 搜索' }), search] }),
    element('label', { children: [element('span', { text: '职阶（可多选）' }), classFilter] }),
    element('button', { className: 'button button--quiet', attrs: { type: 'button' }, dataset: { action: 'clear-box-filters' }, text: '清空筛选' }),
  ] });
  filterForm.addEventListener('submit', event => event.preventDefault());

  return element('div', { className: 'view-stack', children: [
    sectionHeading('MASTER INVENTORY / LOCAL ONLY', '我的 BOX', '点选全从者头像批量登记，标记满羁绊后会同步到 20% 羁绊礼装看板。'),
    element('section', { className: 'box-toolbar', children: [
      element('div', { className: 'box-backup-actions', children: [
        element('button', { className: 'button', attrs: { type: 'button' }, dataset: { action: 'export-box' }, text: '导出备份' }),
        element('label', { className: 'button file-button', children: [element('span', { text: '导入备份' }), element('input', { attrs: { type: 'file', accept: 'application/json,.json' }, dataset: { action: 'import-box' } })] }),
        element('button', { className: 'button button--danger', attrs: { type: 'button' }, dataset: { action: 'clear-box' }, text: `清空全部 ${Object.keys(state.box || {}).length} 条` }),
      ] }),
    ] }),
    renderPicker(servants, state, facets),
    filterForm,
    renderBoxRows(state, servants, query, buffs),
  ] });
}

export function readBoxFilters(form) {
  return {
    view: 'box',
    text: form.elements.namedItem('text')?.value.trim() || undefined,
    classes: [...form.elements.namedItem('classes').selectedOptions].map(option => option.value),
  };
}
