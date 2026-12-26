import {
  CN_BOND_BONUS_CES,
  CN_BOND_BONUS_CUTOFF,
  matchesBondBonusRule,
  permanentTraitNames,
} from './bond-bonus-rules.js';

function matchedCes(servant, traitNames) {
  return CN_BOND_BONUS_CES.filter(ce => matchesBondBonusRule(servant, ce.rule, traitNames));
}

function combinationKey(ces) {
  const matched = new Set(ces.map(ce => ce.id));
  return CN_BOND_BONUS_CES.map(ce => matched.has(ce.id) ? '1' : '0').join('');
}

export function bondBonusProfile(servant, traitNames = permanentTraitNames(servant)) {
  const ces = matchedCes(servant, traitNames);
  return { key: combinationKey(ces), matchCount: ces.length, ceIds: ces.map(ce => ce.id) };
}

export function conditionalTraitGroups(servant) {
  const groups = new Map();
  for (const trait of servant.traits || []) {
    const condition = String(trait.condition || '').normalize('NFKC').trim();
    if (!condition) continue;
    if (!groups.has(condition)) groups.set(condition, new Set());
    groups.get(condition).add(String(trait.name));
  }
  return [...groups].map(([condition, traits]) => ({ condition, traits }));
}

function boxStatus(box, id) {
  const record = box?.[String(id)];
  const maxBond = Boolean(record?.maxBond);
  return { owned: Boolean(record), bondNine: !maxBond && Boolean(record?.bondNine), maxBond };
}

export function buildBondBonusDashboard(servants, box = {}, buffs = {}) {
  const grouped = new Map();
  const conditionalVariants = [];
  const buffsById = id => buffs?.[String(id)] ?? buffs?.[Number(id)] ?? null;

  for (const servant of servants) {
    const baseTraits = permanentTraitNames(servant);
    const base = bondBonusProfile(servant, baseTraits);
    if (!grouped.has(base.key)) grouped.set(base.key, { ...base, servants: [] });
    grouped.get(base.key).servants.push({
      id: Number(servant.id),
      name: String(servant.name_cn || `No.${servant.id}`),
      avatar: String(servant.avatar || ''),
      rarity: String(servant.basic?.稀有度 || ''),
      buffs: buffsById(servant.id),
      ...boxStatus(box, servant.id),
    });

    for (const group of conditionalTraitGroups(servant)) {
      const conditional = bondBonusProfile(servant, new Set([...baseTraits, ...group.traits]));
      if (conditional.key === base.key) continue;
      const status = boxStatus(box, servant.id);
      conditionalVariants.push({
        servantId: Number(servant.id),
        servantName: String(servant.name_cn || `No.${servant.id}`),
        servantAvatar: String(servant.avatar || ''),
        servantOwned: status.owned,
        servantBondNine: status.bondNine,
        servantMaxBond: status.maxBond,
        servantBuffs: buffsById(servant.id),
        condition: group.condition,
        baseCeIds: base.ceIds,
        conditionalCeIds: conditional.ceIds,
        addedCeIds: conditional.ceIds.filter(id => !base.ceIds.includes(id)),
        removedCeIds: base.ceIds.filter(id => !conditional.ceIds.includes(id)),
      });
    }
  }

  const combinations = [...grouped.values()]
    .map(row => ({
      ...row,
      ownedCount: row.servants.filter(servant => servant.owned).length,
      bondNineCount: row.servants.filter(servant => servant.bondNine).length,
      maxBondCount: row.servants.filter(servant => servant.maxBond).length,
      servants: row.servants.toSorted((a, b) => a.id - b.id),
    }))
    .toSorted((a, b) => b.matchCount - a.matchCount || b.key.localeCompare(a.key));
  const maxMatchCount = Math.max(0, ...combinations.map(row => row.matchCount));
  const distribution = Array.from({ length: maxMatchCount + 1 }, (_, matchCount) => ({
    matchCount,
    servantCount: combinations.filter(row => row.matchCount === matchCount).reduce((sum, row) => sum + row.servants.length, 0),
    percentage: servants.length ? combinations.filter(row => row.matchCount === matchCount).reduce((sum, row) => sum + row.servants.length, 0) / servants.length * 100 : 0,
  }));

  return {
    cutoff: CN_BOND_BONUS_CUTOFF,
    ces: CN_BOND_BONUS_CES,
    servantCount: servants.length,
    rarities: [...new Set(servants.map(servant => String(servant.basic?.稀有度 || '')))]
      .toSorted((a, b) => (b === '' ? -1 : Number(b)) - (a === '' ? -1 : Number(a))),
    ownedServantCount: combinations.reduce((sum, row) => sum + row.ownedCount, 0),
    bondNineServantCount: combinations.reduce((sum, row) => sum + row.bondNineCount, 0),
    maxBondServantCount: combinations.reduce((sum, row) => sum + row.maxBondCount, 0),
    maxMatchCount,
    distribution,
    combinations,
    conditionalVariants: conditionalVariants.toSorted((a, b) => a.servantId - b.servantId || a.condition.localeCompare(b.condition, 'zh-CN')),
  };
}
