export const CN_BOND_BONUS_CUTOFF = '2026-12-23';

export const SEVEN_KNIGHT_CLASSES = Object.freeze([
  'Saber', 'Archer', 'Lancer', 'Rider', 'Caster', 'Assassin', 'Berserker',
]);

const source = id => `https://fgo.wiki/w/${id}`;

export const CN_BOND_BONUS_CES = Object.freeze([
  { id: 1949, name: '来自NFF的爱', shortName: 'NFF', image: 'assets/generated/bond-bonus-ces/face-1949.png', condition: '兽科从者', source: source('来自NFF的爱'), rule: { type: 'trait', value: '兽科从者' } },
  { id: 2020, name: '迦勒底之晨', shortName: '晨', image: 'assets/generated/bond-bonus-ces/face-2020.png', condition: '活在当下的人类', source: source('迦勒底之晨'), rule: { type: 'trait', value: '活在当下的人类' } },
  { id: 2052, name: '检查报告', shortName: '报告', image: 'assets/generated/bond-bonus-ces/face-2052.png', condition: '秩序且善', source: source('检查报告'), rule: { type: 'all', rules: [{ type: 'alignment', value: '秩序' }, { type: 'alignment', value: '善' }] } },
  { id: 2124, name: '手稿之翼', shortName: '术', image: 'assets/generated/bond-bonus-ces/face-2124.png', condition: 'Caster', source: source('手稿之翼'), rule: { type: 'class', value: 'Caster' } },
  { id: 2142, name: '秘密任务', shortName: '骑', image: 'assets/generated/bond-bonus-ces/face-2142.png', condition: 'Rider', source: source('秘密任务'), rule: { type: 'class', value: 'Rider' } },
  { id: 2209, name: '至诚的一针', shortName: '灵衣', image: 'assets/generated/bond-bonus-ces/face-2209.png', condition: '持有灵衣之人', source: source('至诚的一针'), rule: { type: 'trait', value: '持有灵衣之人' } },
  { id: 2233, name: '献给幸福的新娘', shortName: '新娘', image: 'assets/generated/bond-bonus-ces/face-2233.png', condition: '秩序女性', source: source('献给幸福的新娘'), rule: { type: 'all', rules: [{ type: 'alignment', value: '秩序' }, { type: 'gender', value: '女性' }] } },
  { id: 2437, name: '异星之神', shortName: '异星', image: 'assets/generated/bond-bonus-ces/face-2437.png', condition: '星之力或恶', source: source('异星之神'), rule: { type: 'any', rules: [{ type: 'attribute', value: '星' }, { type: 'alignment', value: '恶' }] } },
  { id: 2509, name: '迦勒底之人', shortName: '迦勒底', image: 'assets/generated/bond-bonus-ces/face-2509.png', condition: '混沌且七骑士', source: source('迦勒底之人'), rule: { type: 'all', rules: [{ type: 'alignment', value: '混沌' }, { type: 'classIn', values: SEVEN_KNIGHT_CLASSES }] } },
]);

export function permanentTraitNames(servant) {
  return new Set((servant.traits || []).filter(trait => !String(trait.condition || '').trim()).map(trait => String(trait.name)));
}

export function matchesBondBonusRule(servant, rule, traitNames = permanentTraitNames(servant)) {
  const basic = servant.basic || {};
  const alignments = new Set(servant.alignments || [basic.属性1, basic.属性2].filter(Boolean));
  if (rule.type === 'trait') return traitNames.has(rule.value);
  if (rule.type === 'class') return basic.职阶 === rule.value;
  if (rule.type === 'classIn') return rule.values.includes(basic.职阶);
  if (rule.type === 'alignment') return alignments.has(rule.value);
  if (rule.type === 'gender') return basic.性别 === rule.value;
  if (rule.type === 'attribute') return basic.副属性 === rule.value;
  if (rule.type === 'all') return rule.rules.every(child => matchesBondBonusRule(servant, child, traitNames));
  if (rule.type === 'any') return rule.rules.some(child => matchesBondBonusRule(servant, child, traitNames));
  throw new TypeError(`Unknown bond bonus rule type: ${rule.type}`);
}
