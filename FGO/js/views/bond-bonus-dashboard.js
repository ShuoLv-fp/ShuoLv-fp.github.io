import { buildBondBonusDashboard } from '../bond-bonus-dashboard.js';
import { element, localAssetPath } from '../render.js';

function ceNames(ids, ces, emptyText = '无匹配礼装') {
  const wanted = new Set(ids);
  const names = ces.filter(ce => wanted.has(ce.id)).map(ce => ce.name);
  return names.length ? names.join(' ＋ ') : emptyText;
}

function servantButtons(servants) {
  return servants.map(servant => {
    const classes = ['bond-dashboard__servant'];
    if (servant.owned) classes.push('is-owned');
    else classes.push('is-unowned');
    if (servant.bondNine) classes.push('is-bond-nine');
    if (servant.maxBond) classes.push('is-max-bond');
    const status = servant.maxBond ? ' · 满羁绊' : servant.bondNine ? ' · 9羁绊' : servant.owned ? ' · 已拥有' : '';
    const button = element('button', {
      className: classes.join(' '),
      attrs: { type: 'button', 'aria-label': `查看${servant.name}完整资料${status}`, title: `${servant.name}${status}` },
      dataset: { servantId: servant.id },
    });
    const fallback = () => button.replaceChildren(element('span', {
      className: 'bond-dashboard__servant-name',
      text: servant.name,
    }));
    if (!servant.avatar) {
      fallback();
    } else {
      const image = element('img', {
        className: 'bond-dashboard__servant-avatar',
        attrs: { src: localAssetPath(servant.avatar), alt: servant.name, loading: 'lazy', decoding: 'async' },
      });
      image.addEventListener('error', fallback, { once: true });
      button.append(image);
    }
    if (servant.maxBond) button.append(element('span', { className: 'bond-dashboard__servant-mark', text: '满' }));
    else if (servant.bondNine) button.append(element('span', { className: 'bond-dashboard__servant-mark is-nine', text: '9' }));
    return button;
  });
}

function renderDistribution(model) {
  return element('div', {
    className: 'bond-dashboard__distribution',
    children: model.distribution.map(bucket => element('article', {
      className: 'bond-dashboard__metric',
      children: [
        element('strong', { text: `${bucket.matchCount} 张` }),
        element('span', { text: `${bucket.servantCount} 骑` }),
        element('small', { text: `${bucket.percentage.toFixed(1)}%` }),
      ],
    })),
  });
}

function renderCeCell(ce, matched) {
  if (!matched) return element('td', { className: 'bond-dashboard__ce-miss' });
  const image = ce.image
    ? element('img', { attrs: { src: localAssetPath(ce.image), alt: ce.name, title: `${ce.name}：${ce.condition}`, loading: 'lazy', decoding: 'async' } })
    : element('span', { text: '●' });
  return element('td', { className: 'is-active bond-dashboard__ce-hit', attrs: { title: `${ce.name}：${ce.condition}` }, children: [image] });
}

function renderCombinationTable(model) {
  const head = element('tr', { children: [
    element('th', { attrs: { scope: 'col' }, text: '张数' }),
    ...model.ces.map(ce => element('th', { attrs: { scope: 'col', title: `${ce.name}：${ce.condition}` }, dataset: { ceId: ce.id }, text: ce.shortName })),
    ...model.rarities.map(rarity => element('th', { attrs: { scope: 'col', title: rarity ? `${rarity} 星从者` : '未标注星级的从者' }, text: rarity ? `${rarity}★` : '其他' })),
  ] });
  const body = model.combinations.map(row => {
    const matched = new Set(row.ceIds);
    return element('tr', { children: [
      element('th', { attrs: { scope: 'row' }, text: `${row.matchCount} 张` }),
      ...model.ces.map(ce => renderCeCell(ce, matched.has(ce.id))),
      ...model.rarities.map(rarity => element('td', {
        className: 'bond-dashboard__rarity-cell',
        children: [element('div', { className: 'bond-dashboard__servants', children: servantButtons(row.servants.filter(servant => servant.rarity === rarity)) })],
      })),
    ] });
  });
  return element('div', { className: 'bond-dashboard__table-wrap', children: [element('table', {
    className: 'bond-dashboard__table',
    children: [element('thead', { children: [head] }), element('tbody', { children: body })],
  })] });
}

function renderConditional(model) {
  const heading = element('h3', { text: '条件形态变化' });
  const note = element('p', { className: 'bond-dashboard__note', text: `以下行不计入上方 ${model.servantCount} 骑常驻分布。` });
  if (!model.conditionalVariants.length) return element('section', { className: 'bond-dashboard__conditional', children: [heading, note, element('p', { className: 'empty-state', text: '当前数据没有会改变礼装命中的条件形态。' })] });
  const rows = model.conditionalVariants.map(row => element('tr', { children: [
    element('th', { attrs: { scope: 'row' }, children: servantButtons([{ id: row.servantId, name: row.servantName, avatar: row.servantAvatar, owned: row.servantOwned, bondNine: row.servantBondNine, maxBond: row.servantMaxBond }]) }),
    element('td', { text: row.condition }),
    element('td', { text: ceNames(row.baseCeIds, model.ces) }),
    element('td', { text: ceNames(row.conditionalCeIds, model.ces) }),
    element('td', { className: 'bond-dashboard__added', text: ceNames(row.addedCeIds, model.ces, '无') }),
    element('td', { className: 'bond-dashboard__removed', text: ceNames(row.removedCeIds, model.ces, '无') }),
  ] }));
  return element('section', { className: 'bond-dashboard__conditional', children: [heading, note, element('div', { className: 'bond-dashboard__table-wrap', children: [element('table', { className: 'bond-dashboard__table', children: [
    element('thead', { children: [element('tr', { children: ['从者', '条件', '常驻组合', '条件组合', '新增命中', '失去命中'].map(label => element('th', { attrs: { scope: 'col' }, text: label })) })] }),
    element('tbody', { children: rows }),
  ] })] })] });
}

export function renderBondBonusDashboard(records, box = {}) {
  const model = buildBondBonusDashboard(records, box);
  return element('section', {
    className: 'bond-dashboard',
    attrs: { id: 'bond-bonus-dashboard', 'aria-labelledby': 'bond-bonus-dashboard-title' },
    children: [
      element('header', { className: 'bond-dashboard__header', children: [
        element('p', { className: 'eyebrow', text: 'BOND BONUS MATRIX' }),
        element('h2', { id: 'bond-bonus-dashboard-title', text: '国服 20% 羁绊礼装组合看板' }),
        element('p', { text: `从者：本地全库 ${model.servantCount} 骑（含日服未来从者） · 礼装：国服截至 ${model.cutoff} 共 ${model.ces.length} 张，最新为${model.ces.at(-1).name}。` }),
      ] }),
      element('p', { className: 'bond-dashboard__status-note', children: [
        element('span', { className: 'bond-dashboard__swatch is-owned', text: '仅持有' }),
        element('span', { className: 'bond-dashboard__swatch is-bond-nine', text: '9羁绊' }),
        element('span', { className: 'bond-dashboard__swatch is-max-bond', text: '满羁绊' }),
        element('span', { text: `我的 BOX 已登记 ${model.ownedServantCount} 骑，其中 9 羁绊 ${model.bondNineServantCount} 骑、满羁绊 ${model.maxBondServantCount} 骑。` }),
      ] }),
      element('ul', { className: 'bond-dashboard__legend', children: model.ces.map(ce => element('li', { children: [element('strong', { text: ce.name }), element('span', { text: ce.condition })] })) }),
      element('h3', { text: '命中张数分布' }),
      renderDistribution(model),
      element('h3', { text: '全部精确组合' }),
      renderCombinationTable(model),
      renderConditional(model),
    ],
  });
}
