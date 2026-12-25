export function normalizeText(value) {
  return String(value ?? '')
    .normalize('NFKC')
    .toLocaleLowerCase('zh-CN')
    .replace(/\s+/gu, '')
    .trim();
}

function selected(values) {
  return new Set((values || []).map(normalizeText).filter(Boolean));
}

function exactMatch(value, values) {
  const wanted = selected(values);
  return wanted.size === 0 || wanted.has(normalizeText(value));
}

function anyExactMatch(values, wantedValues) {
  const wanted = selected(wantedValues);
  return wanted.size === 0 || values.some(value => wanted.has(normalizeText(value)));
}

function numberedBasicValues(basic, prefix, digitsRequired = false) {
  const pattern = new RegExp(`^${prefix}${digitsRequired ? '\\d+' : '\\d*'}$`, 'u');
  return Object.entries(basic || {}).filter(([key, value]) => pattern.test(key) && value != null && value !== '').map(([, value]) => value);
}

function within(value, range = {}) {
  const number = Number.parseFloat(String(value ?? '').replace(/[^\d.-]/g, ''));
  if (!Number.isFinite(number)) return range.min == null && range.max == null;
  if (range.min != null && number < Number(range.min)) return false;
  if (range.max != null && number > Number(range.max)) return false;
  return true;
}

function traitsFor(record, query) {
  const mode = query.conditionMode || 'always';
  const condition = normalizeText(query.traitCondition);
  return (record.traits || []).filter(trait => {
    const traitCondition = normalizeText(trait.condition);
    if (mode === 'always') return traitCondition === '';
    if (mode === 'conditional') {
      return traitCondition !== '' && (!condition || traitCondition.includes(condition));
    }
    if (condition) return traitCondition.includes(condition);
    return true;
  });
}

function matchesTraitBuckets(record, query, overrideTraits) {
  const buckets = query.traits || {};
  const names = new Set((overrideTraits || traitsFor(record, query)).map(trait => normalizeText(trait.name ?? trait)));
  const all = selected(buckets.all);
  const any = selected(buckets.any);
  const none = selected(buckets.none);

  if ([...all].some(name => !names.has(name))) return false;
  if (any.size && ![...any].some(name => names.has(name))) return false;
  if ([...none].some(name => names.has(name))) return false;
  return true;
}

function searchableServant(record) {
  const basic = record.basic || {};
  const noblePhantasms = (record.noble_phantasms || []).flatMap(np => [np.name_cn, np.name_jp, np.name_en]);
  return normalizeText([
    record.id,
    `No.${record.id}`,
    record.name_cn,
    record.name_jp,
    record.name_en,
    basic.昵称,
    basic.职阶,
    ...noblePhantasms,
  ].filter(Boolean).join(' '));
}

const SERVANT_SORTERS = {
  'id-desc': (a, b) => b.id - a.id,
  name: (a, b) => String(a.name_cn).localeCompare(String(b.name_cn), 'zh-CN'),
  'atk-desc': (a, b) => Number(b.basic?.满级ATK || 0) - Number(a.basic?.满级ATK || 0) || a.id - b.id,
  'hp-desc': (a, b) => Number(b.basic?.满级HP || 0) - Number(a.basic?.满级HP || 0) || a.id - b.id,
  rarity: (a, b) => Number(b.basic?.稀有度 || 0) - Number(a.basic?.稀有度 || 0) || a.id - b.id,
};

export function filterServants(records, query = {}) {
  const needle = normalizeText(query.text);
  const filtered = records.filter(record => {
    const basic = record.basic || {};
    if (needle && !searchableServant(record).includes(needle)) return false;
    if (!exactMatch(basic.职阶, query.classes)) return false;
    if (!exactMatch(basic.稀有度, query.rarities)) return false;
    if (!exactMatch(basic.获取途径, query.acquisition)) return false;
    if (!exactMatch(basic.副属性, query.attributes)) return false;
    if (!anyExactMatch(record.alignments || numberedBasicValues(basic, '属性', true), query.alignments)) return false;
    if (!exactMatch(basic.性别, query.genders)) return false;
    if (!exactMatch(basic.画师, query.illustrators)) return false;
    if (!anyExactMatch(record.voice_actors || numberedBasicValues(basic, '声优'), query.voiceActors)) return false;
    if (!anyExactMatch((record.noble_phantasms || []).map(np => np.card_type), query.npCards)) return false;
    if (!anyExactMatch((record.noble_phantasms || []).map(np => np.target_type), query.npTargets)) return false;
    if (!within(basic.满级ATK, query.atk)) return false;
    if (!within(basic.满级HP, query.hp)) return false;
    if (!within(basic.Q卡np率, query.npRates?.quick)) return false;
    if (!within(basic.A卡np率, query.npRates?.arts)) return false;
    if (!within(basic.B卡np率, query.npRates?.buster)) return false;
    if (!within(basic.EX卡np率, query.npRates?.extra)) return false;
    if (!within(basic.宝具np率, query.npRates?.np)) return false;
    if (!within(basic.Q卡hit数, query.hits?.quick)) return false;
    if (!within(basic.A卡hit数, query.hits?.arts)) return false;
    if (!within(basic.B卡hit数, query.hits?.buster)) return false;
    if (!within(basic.EX卡hit数, query.hits?.extra)) return false;
    if (!within(basic.宝具卡hit数, query.hits?.np)) return false;
    if (!within(basic.出星率, query.starGen)) return false;
    if (!within(basic.暴击权重, query.starWeight)) return false;
    return matchesTraitBuckets(record, query);
  });
  return filtered.toSorted(SERVANT_SORTERS[query.sort] || ((a, b) => a.id - b.id));
}

function normalizeOwnerPage(value) {
  return normalizeText(value).replace(/[（(][^)）]+[)）]$/u, '');
}

function ownerLookup(servants) {
  const byCE = new Map();
  const byName = new Map();
  for (const servant of servants) {
    for (const ceId of servant.bond_ce_ids || []) byCE.set(Number(ceId), servant);
    byName.set(normalizeOwnerPage(servant.name_cn), servant);
  }
  return ce => byCE.get(Number(ce.id)) || byName.get(normalizeOwnerPage(ce.servant_page));
}

function searchableBondCE(record, owner) {
  return normalizeText([
    record.id,
    `No.${record.id}`,
    record.name_cn,
    record.name_jp,
    record.effect,
    record.servant_page,
    owner?.name_cn,
    owner?.name_jp,
    owner?.name_en,
    owner?.basic?.昵称,
    owner?.basic?.职阶,
  ].filter(Boolean).join(' '));
}

function tagMatches(tag, effect = {}, range = {}) {
  if (!exactMatch(tag.type, effect.types)) return false;
  if (!exactMatch(tag.scope, effect.scopes)) return false;
  if (!exactMatch(tag.trigger, effect.triggers)) return false;
  if (!exactMatch(tag.card_type, effect.cardTypes)) return false;
  if (!exactMatch(tag.target_trait, effect.targetTraits)) return false;
  const numericRange = range.min != null || range.max != null;
  if (numericRange && (tag.value == null || tag.value === '')) return false;
  return within(tag.value, range);
}

function hasEffectConstraint(effect = {}, range = {}) {
  return ['types', 'scopes', 'triggers', 'cardTypes', 'targetTraits'].some(key => effect[key]?.length)
    || range.min != null
    || range.max != null;
}

export function filterBondCEs(records, servants, query = {}) {
  const findOwner = ownerLookup(servants);
  const needle = normalizeText(query.text);
  const ownerQuery = query.owner || {};
  const effect = query.effect || {};
  const constrainedEffect = hasEffectConstraint(effect, query.value);

  return records.filter(record => {
    const owner = findOwner(record);
    if (needle && !searchableBondCE(record, owner).includes(needle)) return false;
    if (ownerQuery.classes?.length && !exactMatch(owner?.basic?.职阶, ownerQuery.classes)) return false;
    if (ownerQuery.rarities?.length && !exactMatch(owner?.basic?.稀有度, ownerQuery.rarities)) return false;
    if (ownerQuery.traits?.length) {
      if (!owner || !matchesTraitBuckets(owner, {
        traits: { all: ownerQuery.traits },
        conditionMode: query.conditionMode,
        traitCondition: query.traitCondition,
      })) return false;
    }
    if (constrainedEffect && !(record.effect_tags || []).some(tag => tagMatches(tag, effect, query.value))) return false;
    return true;
  }).toSorted((a, b) => Number(a.id) - Number(b.id));
}

export function findBondCEOwner(record, servants) {
  return ownerLookup(servants)(record) || null;
}
