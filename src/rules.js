import { DATA } from './data.js';

/* Catálogo SRD completo (319/237/362) é carregado sob demanda (chunk lazy)
   e injetado aqui via setCatalog(). Itens/magias do personagem guardam um
   retrato (snapshot) dos campos mecânicos, então a ficha funciona mesmo
   antes de o catálogo chegar. */
let CATALOG = null;
export function setCatalog(c) { CATALOG = c; }
export function getCatalog() { return CATALOG; }

export const mod = v => Math.floor((v - 10) / 2);
export const modStr = v => (mod(v) >= 0 ? '+' + mod(v) : '' + mod(v));
export const d = n => 1 + Math.floor(Math.random() * n);
export const roll4d6 = () => { const r = [d(6), d(6), d(6), d(6)].sort((a, b) => a - b); return r[1] + r[2] + r[3]; };
export const pick = a => a[Math.floor(Math.random() * a.length)];
export const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
export const num = (v, def, min, max) => { const n = Number(v); return Number.isFinite(n) ? Math.max(min ?? -Infinity, Math.min(max ?? Infinity, n)) : def; };
export const arr = v => Array.isArray(v) ? v : [];
export const str = (v, def) => typeof v === 'string' ? v : (def || '');
export const XP_TABLE = [0, 300, 900, 2700, 6500, 14000, 23000, 34000, 48000, 64000, 85000, 100000, 120000, 140000, 165000, 195000, 225000, 265000, 305000, 355000];
export const COLORS = ['#8f1d2c', '#1f6a5f', '#9a7b1c', '#5b2a86', '#2b5ea7', '#b3541e'];
export const STORY_FIELDS = [
  ['aparencia', 'Aparência', 'Como ele se parece? Roupas, cicatrizes, jeito de andar…'],
  ['personalidade', 'Personalidade', 'Como ele age, fala e reage sob pressão?'],
  ['historia', 'História', 'De onde veio e o que o trouxe até aqui?'],
  ['objetivos', 'Objetivos', 'O que ele quer alcançar?'],
  ['aliados', 'Aliados e contatos', 'Quem pode ajudar (ou cobrar favores)?'],
  ['inimigos', 'Inimigos', 'Quem quer vê-lo cair?'],
  ['medos', 'Medos e fraquezas', 'O que o assombra ou o faz recuar?'],
  ['segredos', 'Segredos', 'O que quase ninguém sabe?'],
  ['notas', 'Notas da campanha', 'Anotações livres das sessões…'],
];

export const PRIMARY = { barbaro: ['for', 'con'], bardo: ['car', 'des'], bruxo: ['car', 'con'], clerigo: ['sab', 'con'], druida: ['sab', 'con'], feiticeiro: ['car', 'con'], guerreiro: ['for', 'con'], ladino: ['des', 'int'], mago: ['int', 'con'], monge: ['des', 'sab'], paladino: ['for', 'car'], patrulheiro: ['des', 'sab'], artifice: ['int', 'con'] };
export const CASTERS = ['bardo', 'bruxo', 'clerigo', 'druida', 'feiticeiro', 'mago', 'paladino', 'patrulheiro', 'artifice'];
export const CAST_ATTR = { bardo: 'car', bruxo: 'car', clerigo: 'sab', druida: 'sab', feiticeiro: 'car', mago: 'int', paladino: 'car', patrulheiro: 'sab', artifice: 'int' };
export const RACE_RESIST = { tiefling: ['Fogo'], aasimar: ['Necrótico', 'Radiante'], yuan: ['Venenoso'], 'yuan-ti': ['Venenoso'], anao: [], 'anao-colina': [], 'anao-montanha': [] };
export const RACE_POISON_ADV = ['anao', 'anao-colina', 'anao-montanha', 'halfling-robusto', 'yuan-ti'];

export function findRace(id) { return DATA.races.find(r => r.id === id) || DATA.races[0]; }
export function findClass(id) { return DATA.classes.find(c => c.id === id) || DATA.classes[0]; }
export function findBg(id) { return DATA.backgrounds.find(b => b.id === id) || DATA.backgrounds[0]; }
export function findOrigin(id) { return DATA.origins.find(o => o.id === id) || DATA.origins[0]; }
export function findAlign(id) { return DATA.alignments.find(a => a.id === id) || DATA.alignments[0]; }
export function profBonus(level) { return 2 + Math.floor((Math.max(1, Math.min(20, level)) - 1) / 4); }
export function moodOf(c) { return (c.alignment || '').endsWith('M') ? 'evil' : (c.alignment || '').endsWith('B') ? 'good' : ''; }
export function spellName(s) { return typeof s === 'string' ? s : (s && s.name) || ''; }
export function itemName(it) { return typeof it === 'string' ? it : (it && it.name) || ''; }

/* ---------- espaços de magia por círculo ---------- */
const FULL = [[2], [3], [4, 2], [4, 3], [4, 3, 2], [4, 3, 3], [4, 3, 3, 1], [4, 3, 3, 2], [4, 3, 3, 3, 1], [4, 3, 3, 3, 2], [4, 3, 3, 3, 2, 1], [4, 3, 3, 3, 2, 1], [4, 3, 3, 3, 2, 1, 1], [4, 3, 3, 3, 2, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1, 1], [4, 3, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 3, 2, 2, 1, 1], [4, 3, 3, 3, 3, 2, 2, 2, 1]];
const HALF = [[], [2], [3], [3], [4, 2], [4, 2], [4, 3], [4, 3], [4, 3, 2], [4, 3, 2], [4, 3, 3], [4, 3, 3], [4, 3, 3, 1], [4, 3, 3, 1], [4, 3, 3, 2], [4, 3, 3, 2], [4, 3, 3, 3, 1], [4, 3, 3, 3, 1], [4, 3, 3, 3, 2], [4, 3, 3, 3, 2]];
const THIRD = [[], [], [2], [3], [3], [3], [4, 2], [4, 2], [4, 2], [4, 3], [4, 3], [4, 3], [4, 3, 2], [4, 3, 2], [4, 3, 2], [4, 3, 3], [4, 3, 3], [4, 3, 3], [4, 3, 3, 1], [4, 3, 3, 1]];
const pad9 = a => { const o = Array(9).fill(0); (a || []).forEach((v, i) => { if (i < 9) o[i] = v; }); return o; };
export function casterKind(c) {
  const id = c.classId, sub = c.subclass || '';
  if (['bardo', 'clerigo', 'druida', 'feiticeiro', 'mago'].includes(id)) return 'pleno';
  if (id === 'bruxo') return 'pacto';
  if (id === 'artifice') return 'artifice';
  if (id === 'paladino' || id === 'patrulheiro') return 'meio';
  if ((id === 'guerreiro' && /arcano/i.test(sub)) || (id === 'ladino' && /trapaceiro/i.test(sub))) return 'terco';
  return null;
}
/** Totais automáticos por círculo (array de 9). Bruxo: pacto num círculo só. */
export function slotTotals(c) {
  const lv = Math.max(1, Math.min(20, c.level || 1));
  switch (casterKind(c)) {
    case 'pleno': return pad9(FULL[lv - 1]);
    case 'meio': return pad9(HALF[lv - 1]);
    case 'artifice': return pad9(HALF[Math.min(20, lv + 1) - 1]); // meio arredondando p/ cima; nv1 = 2
    case 'terco': return pad9(THIRD[lv - 1]);
    case 'pacto': {
      const count = lv >= 17 ? 4 : lv >= 11 ? 3 : lv >= 2 ? 2 : 1;
      const circle = lv >= 9 ? 5 : lv >= 7 ? 4 : lv >= 5 ? 3 : lv >= 3 ? 2 : 1;
      const o = Array(9).fill(0); o[circle - 1] = count; return o;
    }
    default: return Array(9).fill(0);
  }
}
export function effectiveSlotTotals(c) {
  const s = c.slots || {};
  if (s.mode === 'manual' && Array.isArray(s.manualTotals)) return pad9(s.manualTotals.map(v => Math.max(0, Math.round(num(v, 0)))));
  return slotTotals(c);
}
/** Migra o formato antigo {total, used} (pool único) p/ {mode, used[9]}:
    os gastos caem nos menores círculos primeiro, sem perder o personagem. */
export function migrateSlots(raw, charLike) {
  const used = Array(9).fill(0);
  if (raw && Array.isArray(raw.used)) {
    raw.used.forEach((v, i) => { if (i < 9) used[i] = Math.max(0, Math.round(num(v, 0))); });
    return { mode: raw.mode === 'manual' ? 'manual' : 'auto', used, manualTotals: Array.isArray(raw.manualTotals) ? pad9(raw.manualTotals) : null };
  }
  let left = Math.max(0, Math.round(num(raw && raw.used, 0)));
  const totals = slotTotals(charLike || {});
  for (let i = 0; i < 9 && left > 0; i++) { const take = Math.min(totals[i], left); used[i] = take; left -= take; }
  if (left > 0) used[0] += left; // conjurador sem tabela: não perde o gasto
  return { mode: 'auto', used, manualTotals: null };
}

export function sanitizeChar(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const c = { ...raw };
  delete c._autoFilled;
  c.id = str(c.id) || ('c' + Date.now().toString(36) + Math.floor(Math.random() * 9999));
  c.name = str(c.name, 'Herói sem nome') || 'Herói sem nome';
  ['raceId', 'originId', 'classId', 'subclass', 'backgroundId', 'alignment'].forEach(k => c[k] = str(c[k]));
  c.level = Math.round(num(c.level, 1, 1, 20)); c.xp = Math.max(0, num(c.xp, 0));
  c.attrs = (c.attrs && typeof c.attrs === 'object') ? c.attrs : {};
  DATA.abilityKeys.forEach(k => c.attrs[k] = Math.round(num(c.attrs[k], 10, 1, 30)));
  c.maxHp = Math.max(1, num(c.maxHp, 10)); c.baseMaxHp = Math.max(1, num(c.baseMaxHp, c.maxHp));
  c.hp = num(c.hp, c.maxHp, 0, 9999); c.tempHp = Math.max(0, num(c.tempHp, 0));
  c.acBase = Math.max(0, num(c.acBase, num(c.ac, 0))); c.ac = c.acBase;
  c.speedBase = c.speedBase == null ? null : Math.max(0, num(c.speedBase, 0));
  c.color = COLORS.includes(c.color) ? c.color : COLORS[0];
  c.skills = (c.skills && typeof c.skills === 'object') ? c.skills : {};
  DATA.skills.forEach(s => { const st = c.skills[s.name]; c.skills[s.name] = { prof: !!(st && st.prof), exp: !!(st && st.exp) }; });
  c.saves = arr(c.saves).filter(x => typeof x === 'string');
  c.attacks = arr(c.attacks).filter(a => a && typeof a === 'object' && a.name);
  c.spells = arr(c.spells).filter(x => typeof x === 'string' || (x && typeof x === 'object' && x.name))
    .map(s => typeof s === 'string' ? { name: s, desc: '', prepared: true } : { prepared: true, ...s });
  c.items = arr(c.items).filter(x => typeof x === 'string' || (x && typeof x === 'object' && x.name))
    .map(it => typeof it === 'string' ? { name: it, qty: 1, weight: 0.5, desc: '', equipped: false, attuned: false } : it);
  c.slots = migrateSlots(c.slots, c);
  c.hitDiceUsed = Math.round(num(c.hitDiceUsed, 0, 0, 20));
  c.coins = (c.coins && typeof c.coins === 'object') ? c.coins : {};
  ['platina', 'ouro', 'electro', 'prata', 'cobre'].forEach(k => c.coins[k] = Math.max(0, Math.round(num(c.coins[k], 0))));
  c.inspiration = !!c.inspiration;
  c.playerName = str(c.playerName);
  c.story = str(c.story);
  c.storyNotes = (c.storyNotes && typeof c.storyNotes === 'object') ? c.storyNotes : {};
  STORY_FIELDS.forEach(([k]) => c.storyNotes[k] = str(c.storyNotes[k]));
  if (!c.storyNotes.historia && c.story) c.storyNotes.historia = c.story;
  c.deathSaves = (c.deathSaves && typeof c.deathSaves === 'object') ? { ok: Math.round(num(c.deathSaves.ok, 0, 0, 3)), fail: Math.round(num(c.deathSaves.fail, 0, 0, 3)) } : { ok: 0, fail: 0 };
  c.conditions = arr(c.conditions).filter(x => typeof x === 'string' && x !== 'exaustao');
  c.exhaustion = Math.round(num(c.exhaustion, 0, 0, 6));
  c.activeSpells = arr(c.activeSpells).filter(x => typeof x === 'string');
  c.manualEffects = arr(c.manualEffects).filter(x => x && typeof x === 'object' && x.name)
    .map(m => ({ active: true, ...m }));
  c.concentrating = typeof c.concentrating === 'string' ? c.concentrating : null;
  c.castAttr = DATA.abilityKeys.includes(c.castAttr) ? c.castAttr : null;
  c.image = (typeof c.image === 'string' && /^data:image\/(png|jpeg|webp);/.test(c.image)) ? c.image : null;
  return c;
}
export function sanitizeChars(list) { return arr(list).map(sanitizeChar).filter(Boolean); }

/* ---------- catálogo ---------- */
export function findSpell(name) { if (!CATALOG) return null; const n = norm(name); return CATALOG.spells.find(s => norm(s.n) === n || norm(s.en) === n) || null; }
export function findEquip(name) { if (!CATALOG) return null; const n = norm(name); return CATALOG.equipment.find(s => norm(s.n) === n || norm(s.en) === n) || null; }
export function findMagic(name) { if (!CATALOG) return null; const n = norm(name); return CATALOG.magicItems.find(s => norm(s.n) === n || norm(s.en) === n) || null; }
export function findCatalogItem(name) { return findEquip(name) || findMagic(name) || null; }

/** Busca PT/EN sem acento, com ranking: exato > começa com > contém no nome > descrição. */
export function searchCatalog(query, kind) {
  if (!CATALOG) return [];
  const q = norm(query);
  const pools = kind === 'spell' ? [['spell', CATALOG.spells]]
    : kind === 'equip' ? [['equip', CATALOG.equipment]]
    : kind === 'magic' ? [['magic', CATALOG.magicItems]]
    : [['spell', CATALOG.spells], ['equip', CATALOG.equipment], ['magic', CATALOG.magicItems]];
  const out = [];
  pools.forEach(([k, list]) => list.forEach(item => {
    if (!q) { out.push({ kind: k, item, score: 4 }); return; }
    const npt = norm(item.n), nen = norm(item.en);
    let score = -1;
    if (npt === q || nen === q) score = 0;
    else if (npt.startsWith(q) || nen.startsWith(q)) score = 1;
    else if (npt.includes(q) || nen.includes(q)) score = 2;
    else if (norm(item.desc).includes(q)) score = 3;
    if (score >= 0) out.push({ kind: k, item, score });
  }));
  return out.sort((a, b) => a.score - b.score || a.item.n.localeCompare(b.item.n));
}

/* ---------- motor de regras ---------- */
export const SPELL_EFFECTS = {
  'Bênção': [{ k: 'bless', v: 1 }], 'Orientação': [{ k: 'guidance', v: 1 }],
  'Armadura Arcana': [{ k: 'acSet', v: 13 }], 'Escudo da Fé': [{ k: 'acBonus', v: 2 }],
  'Auxílio': [{ k: 'maxHpBonus', v: 5 }], 'Heroísmo': [{ k: 'tempHp', v: 5 }],
  'Pele de Pedra': [{ k: 'resistance', v: 'Cortante' }, { k: 'resistance', v: 'Perfurante' }, { k: 'resistance', v: 'Concussão' }],
  'Voo': [{ k: 'speedBonus', v: 9 }], 'Acelerar': [{ k: 'acBonus', v: 2 }, { k: 'speedBonus', v: 9 }],
  'Proteção contra o Bem e o Mal': [{ k: 'acBonus', v: 0 }],
};
function genericEffectsFromDesc(desc) {
  const out = []; const t = String(desc || '');
  DATA.damageTypes.forEach(dt => {
    if (new RegExp('resist[êe]ncia a (dano )?(de )?' + dt, 'i').test(t)) out.push({ k: 'resistance', v: dt });
    if (new RegExp('imunidade a (dano )?(de )?' + dt, 'i').test(t)) out.push({ k: 'immunity', v: dt });
  });
  const ac = t.match(/\+(\d+)\s*(de\s*)?(bônus\s*(de|na)\s*)?CA/i);
  if (ac) out.push({ k: 'acBonus', v: parseInt(ac[1], 10) });
  return out;
}
export function itemSnapshot(cat) {
  if (!cat) return {};
  const o = {};
  ['cat', 'type', 'rar', 'ac', 'dexCap', 'dmg', 'props', 'attune'].forEach(k => { if (cat[k] != null) o[k] = cat[k]; });
  if (cat.type && !cat.cat) o.cat = cat.type;
  return o;
}
function isWeaponItem(it, cat) {
  const c = cat || it;
  return c.cat === 'Arma' || (c.type === 'Arma') || (!!it.dmg && Array.isArray(it.props));
}
export function collectEffects(c) {
  const out = [];
  (c.items || []).forEach(it => {
    if (!it || typeof it !== 'object') return;
    if ((it.qty ?? 1) <= 0) return;
    if (it.equipped === false) return;
    const cat = findCatalogItem(it.name);
    const requires = it.requiresAttunement ?? (cat ? !!cat.attune : false);
    if (requires && !it.attuned) { out.push({ label: it.name + ' (não sintonizado — efeito inativo)', effects: [], source: 'item' }); return; }
    let eff = (it.effect && it.effect.length ? it.effect : (cat && cat.effect)) || [];
    if (!eff.length && it.desc) eff = genericEffectsFromDesc(it.desc);
    // Bônus de arma (+1 etc.) vale só naquela arma (ataque virtual), não em tudo.
    if (isWeaponItem(it, cat)) eff = eff.filter(e => e.k !== 'attackBonus' && e.k !== 'damageBonus');
    if (eff.length) out.push({ label: it.name, effects: eff, source: 'item' });
  });
  (c.activeSpells || []).forEach(nm => { const eff = SPELL_EFFECTS[nm]; if (eff && eff.length) out.push({ label: nm + ' (ativa)', effects: eff, source: 'magia' }); });
  (c.manualEffects || []).forEach(m => {
    if (m.active === false) return;
    if (m.linkedTo) {
      const linkedItem = (c.items || []).find(it => norm(itemName(it)) === norm(m.linkedTo));
      const linkedSpell = (c.activeSpells || []).some(nm => norm(nm) === norm(m.linkedTo));
      if (linkedItem && (linkedItem.equipped === false || (linkedItem.requiresAttunement && !linkedItem.attuned))) {
        out.push({ label: m.name + ' · ' + m.linkedTo + ' (inativo: item não equipado/sintonizado)', effects: [], source: 'manual' }); return;
      }
      if (!linkedItem && !linkedSpell) {
        out.push({ label: m.name + ' · ' + m.linkedTo + ' (inativo: vínculo não ativo)', effects: [], source: 'manual' }); return;
      }
    }
    if (m.effects && m.effects.length) out.push({ label: m.name + (m.linkedTo ? ' · ' + m.linkedTo : ''), effects: m.effects, source: 'manual' });
  });
  return out;
}

export function computeDerived(c) {
  const race = findRace(c.raceId), cls = findClass(c.classId);
  const base = { ...c.attrs };
  const eff = { ...base };
  const applied = [], warnings = [];
  Object.entries(race.attrBonus || {}).forEach(([k, v]) => { eff[k] = (eff[k] || 10) + v; });
  applied.push(race.name + ': ' + (race.bonus || ''));
  if (RACE_POISON_ADV.includes(c.raceId)) applied.push(race.name + ': vantagem em salvaguardas contra veneno');
  const groups = collectEffects(c);
  const sets = {}, bonuses = { ac: 0, save: 0, attack: 0, damage: 0, speed: 0, maxHp: 0, init: 0 };
  let acSet = null;
  const resistances = new Set(RACE_RESIST[c.raceId] || []), immunities = new Set(), vulnerabilities = new Set();
  const skillAdv = new Set(), skillBonus = {};
  let bless = false, guidance = false;
  groups.forEach(g => {
    g.effects.forEach(e => {
      if (e.k === 'attrSet') { sets[e.attr] = Math.max(sets[e.attr] || 0, e.v); applied.push(g.label + ': ' + e.attr.toUpperCase() + ' passa a ' + e.v); }
      else if (e.k === 'attrBonus') { eff[e.attr] = (eff[e.attr] || 10) + e.v; applied.push(g.label + ': +' + e.v + ' ' + e.attr.toUpperCase()); }
      else if (e.k === 'acBonus') { if (e.v) { bonuses.ac += e.v; applied.push(g.label + ': +' + e.v + ' CA'); } }
      else if (e.k === 'acSet') { acSet = Math.max(acSet || 0, e.v); applied.push(g.label + ': CA base ' + e.v + ' + DES'); }
      else if (e.k === 'saveBonus') { bonuses.save += e.v; applied.push(g.label + ': +' + e.v + ' em salvaguardas'); }
      else if (e.k === 'attackBonus') { bonuses.attack += e.v; }
      else if (e.k === 'damageBonus') { bonuses.damage += e.v; }
      else if (e.k === 'speedBonus') { bonuses.speed += e.v; }
      else if (e.k === 'maxHpBonus') { bonuses.maxHp += e.v; applied.push(g.label + ': +' + e.v + ' PV máximo'); }
      else if (e.k === 'resistance') { resistances.add(e.v); applied.push(g.label + ': resistência a ' + e.v); }
      else if (e.k === 'immunity') { immunities.add(e.v); applied.push(g.label + ': imunidade a ' + e.v); }
      else if (e.k === 'vulnerability') { vulnerabilities.add(e.v); }
      else if (e.k === 'skillBonus') { skillBonus[e.skill] = (skillBonus[e.skill] || 0) + (e.v || 0); if (e.adv) skillAdv.add(e.skill); }
      else if (e.k === 'bless') { bless = true; applied.push(g.label + ': +1d4 em ataques e salvaguardas'); }
      else if (e.k === 'guidance') { guidance = true; applied.push(g.label + ': +1d4 em um teste de atributo'); }
    });
  });
  Object.entries(sets).forEach(([k, v]) => { if (v > eff[k]) eff[k] = v; });
  DATA.abilityKeys.forEach(k => { eff[k] = Math.max(1, Math.min(30, eff[k])); });
  const mods = {}; DATA.abilityKeys.forEach(k => mods[k] = mod(eff[k]));
  const pb = profBonus(c.level);

  const conds = (c.conditions || []).map(id => DATA.conditions.find(x => x.id === id)).filter(Boolean);
  const down = (c.hp ?? 1) <= 0;
  let attAdv = false, attDis = false, checkDis = false, saveDis = false, defAdv = false, defDis = false, speed0 = false;
  let incapacitated = false, resistAll = false;
  const autoFail = new Set(), saveDisAttrs = new Set();
  const applyFlags = f => {
    if (!f) return;
    if (f.attAdv) attAdv = true; if (f.attDis) attDis = true; if (f.checkDis) checkDis = true;
    if (f.defAdv || f.defAdvMelee) defAdv = true; if (f.defDis || f.defDisRanged) defDis = true;
    if (f.speed0) speed0 = true; if (f.incapacitated) incapacitated = true;
    if (f.resistAll) resistAll = true;
    (f.autoFail || []).forEach(k => autoFail.add(k));
    (f.saveDis || []).forEach(k => saveDisAttrs.add(k));
  };
  conds.forEach(cd => applyFlags(cd.flags));
  if (down) { // 0 PV: inconsciente + caído derivados (sem chip que adiciona)
    applyFlags({ incapacitated: true, speed0: true, defAdv: true, attDis: true, autoFail: ['for', 'des'] });
    warnings.push('Com 0 PV você está inconsciente e caído: falha automática em salvaguardas de FOR e DES, e ataques a até 1,5 m são críticos.');
  }
  const exh = c.exhaustion || 0;
  if (exh >= 1) checkDis = true;
  if (exh >= 3) { attDis = true; saveDis = true; }
  if (exh >= 6) warnings.push('Exaustão nível 6: morte. Descanse (ou seja ressuscitado) antes de continuar.');
  if (resistAll) DATA.damageTypes.forEach(t => resistances.add(t));
  if (conds.some(x => x.id === 'petrificado')) immunities.add('Venenoso');

  let maxHp = (c.baseMaxHp || c.maxHp || 1) + (mods.con - mod(base.con)) * c.level + bonuses.maxHp;
  if (exh >= 4) maxHp = Math.max(1, Math.floor(maxHp / 2));
  maxHp = Math.max(1, maxHp);

  // CA: candidatos (armadura equipada, defesa sem armadura, magia, casco, base manual)
  let shield = false, bestArmor = null;
  (c.items || []).forEach(it => {
    if (!it || typeof it !== 'object' || it.equipped === false || (it.qty ?? 1) <= 0) return;
    const cat = findCatalogItem(it.name);
    const acVal = it.ac ?? (cat && cat.ac);
    const catName = it.cat || (cat && cat.cat) || it.type;
    if (norm(it.name) === 'escudo') { shield = true; return; }
    if (acVal && (catName === 'Armadura' || it.ac != null)) {
      const cap = it.dexCap ?? (cat ? cat.dexCap : undefined);
      const dexPart = cap === 0 ? 0 : cap == null ? mods.des : Math.min(mods.des, cap);
      const total = acVal + dexPart;
      if (!bestArmor || total > bestArmor.total) bestArmor = { name: it.name, total, ac: acVal, dexPart, cap };
    }
  });
  const candidates = [{ label: 'sem armadura (10 + DES)', value: 10 + mods.des }];
  if (bestArmor) candidates.push({ label: bestArmor.name + ' (' + bestArmor.ac + (bestArmor.dexPart ? ' ' + (bestArmor.dexPart > 0 ? '+' : '') + bestArmor.dexPart + ' DES' : ', sem DES') + ')', value: bestArmor.total });
  if (acSet != null) candidates.push({ label: 'magia (' + acSet + ' + DES)', value: acSet + mods.des });
  if (c.raceId === 'tortle') candidates.push({ label: 'casco de tortle (17)', value: 17 });
  if (c.classId === 'barbaro' && !bestArmor) candidates.push({ label: 'defesa sem armadura do bárbaro (10 + DES + CON)', value: 10 + mods.des + mods.con });
  if (c.classId === 'monge' && !bestArmor && !shield) candidates.push({ label: 'defesa sem armadura do monge (10 + DES + SAB)', value: 10 + mods.des + mods.sab });
  if (c.classId === 'feiticeiro' && /drac/i.test(c.subclass || '')) candidates.push({ label: 'resiliência dracônica (13 + DES)', value: 13 + mods.des });
  if ((c.acBase || 0) > 0) candidates.push({ label: 'CA base manual (' + c.acBase + ')', value: c.acBase });
  const best = candidates.reduce((a, b) => (b.value > a.value ? b : a));
  let ac = best.value + (shield ? 2 : 0) + bonuses.ac;
  const acBreakdown = best.label + (shield ? ' + escudo (+2)' : '') + (bonuses.ac ? ' + bônus +' + bonuses.ac : '') + ' = ' + ac;

  let speed = (c.speedBase != null ? c.speedBase : race.speed) + bonuses.speed;
  const speedParts = [(c.speedBase != null ? 'base manual ' + c.speedBase + ' m' : race.name + ' ' + race.speed + ' m')];
  if (bonuses.speed) speedParts.push('bônus ' + (bonuses.speed > 0 ? '+' : '') + bonuses.speed + ' m');
  if (exh >= 2 && exh < 5) { speed = Math.floor(speed / 2); speedParts.push('exaustão: metade'); }
  if (exh >= 5 || speed0) { speed = 0; speedParts.push(speed0 ? 'condição: deslocamento 0' : 'exaustão 5: 0'); }
  speed = Math.max(0, speed);

  const init = mods.des + bonuses.init + (c.initBonus || 0) + (c.classId === 'bardo' && c.level >= 2 ? Math.floor(pb / 2) : 0);
  const saves = {}; DATA.abilityKeys.forEach((k, i) => { saves[k] = mods[k] + (c.saves.includes(DATA.abilities[i]) ? pb : 0) + bonuses.save + (c.classId === 'paladino' && c.level >= 6 ? Math.max(1, mods.car) : 0); });
  const skills = {}; DATA.skills.forEach(s => {
    const st = (c.skills && c.skills[s.name]) || { prof: false, exp: false };
    let v = mods[s.ab] + (st.exp ? pb * 2 : st.prof ? pb : 0) + (skillBonus[s.name] || 0);
    if (!st.prof && c.classId === 'bardo' && c.level >= 2) v += Math.floor(pb / 2); // Versatilidade
    skills[s.name] = v;
  });
  const passive = { 'Percepção': 10 + skills['Percepção'], 'Investigação': 10 + skills['Investigação'], 'Intuição': 10 + skills['Intuição'] };
  const castAttr = c.castAttr || CAST_ATTR[c.classId] || null;
  const dc = castAttr ? 8 + pb + mods[castAttr] : 0;
  const spellAttack = castAttr ? pb + mods[castAttr] : 0;
  const carry = Math.max(0, eff.for * 7.5);
  const coinWeight = ((c.coins?.platina || 0) + (c.coins?.ouro || 0) + (c.coins?.electro || 0) + (c.coins?.prata || 0) + (c.coins?.cobre || 0)) * 0.01;
  const weight = (c.items || []).reduce((t, it) => t + (((it && it.weight) || 0) * ((it && it.qty) || 1)), 0) + coinWeight;
  if (weight > carry) warnings.push('Sobrecarregado: ' + weight.toFixed(1).replace('.', ',') + ' kg de ' + carry.toFixed(0) + ' kg de carga máxima.');
  const attuned = (c.items || []).filter(it => it && it.attuned).length;
  if (attuned > 3) warnings.push('Você só pode estar sintonizado com 3 itens mágicos por vez (' + attuned + ' agora) — quebre uma sintonia.');
  const extraDice = [];
  if (bless) extraDice.push({ label: 'Bênção', die: 4, kinds: ['attack', 'save'] });
  if (guidance) extraDice.push({ label: 'Orientação', die: 4, kinds: ['check'] });
  return {
    attrs: eff, baseAttrs: base, mods, pb, saves, skills, passive, maxHp, ac, acBreakdown,
    speed, speedBreakdown: speedParts.join(' · ') + ' = ' + speed + ' m', init, dc, spellAttack, castAttr,
    carry, weight, coinWeight, resistances: [...resistances], immunities: [...immunities], vulnerabilities: [...vulnerabilities],
    bless, guidance, extraDice, attAdv, attDis, checkDis, saveDis, saveDisAttrs: [...saveDisAttrs],
    defAdv, defDis, incapacitated, autoFail: [...autoFail], down,
    applied, warnings, bonuses, attunedCount: attuned, shield, armorName: bestArmor ? bestArmor.name : null,
    slotTotals: effectiveSlotTotals(c), casterKind: casterKind(c),
  };
}

/* ---------- ataques virtuais (arma equipada + desarmado) ---------- */
const SIMPLE_WEAPONS = ['Clava', 'Adaga', 'Clava Grande', 'Machadinha', 'Azagaia', 'Martelo Leve', 'Maça', 'Cajado', 'Foice', 'Lança', 'Besta Leve', 'Dardo', 'Arco Curto', 'Funda'];
const MARTIAL_WEAPONS = ['Machado de Batalha', 'Mangual', 'Glaive', 'Machado Grande', 'Espada Grande', 'Alabarda', 'Lança de Cavalaria', 'Espada Longa', 'Malho', 'Estrela da Manhã', 'Pique', 'Rapieira', 'Cimitarra', 'Espada Curta', 'Tridente', 'Picareta de Guerra', 'Martelo de Guerra', 'Chicote', 'Zarabatana', 'Besta de Mão', 'Besta Pesada', 'Arco Longo', 'Rede'];
const CLASS_WEAPONS = {
  barbaro: 'all', guerreiro: 'all', paladino: 'all', patrulheiro: 'all',
  bardo: [...SIMPLE_WEAPONS, 'Besta de Mão', 'Espada Longa', 'Rapieira', 'Espada Curta'],
  clerigo: SIMPLE_WEAPONS, druida: ['Clava', 'Adaga', 'Dardo', 'Azagaia', 'Maça', 'Cajado', 'Cimitarra', 'Foice', 'Funda', 'Lança'],
  ladino: [...SIMPLE_WEAPONS, 'Besta de Mão', 'Espada Longa', 'Rapieira', 'Espada Curta'],
  mago: ['Adaga', 'Dardo', 'Funda', 'Cajado', 'Besta Leve'],
  monge: [...SIMPLE_WEAPONS, 'Espada Curta'],
  feiticeiro: ['Adaga', 'Dardo', 'Funda', 'Cajado', 'Besta Leve'],
  bruxo: SIMPLE_WEAPONS, artifice: SIMPLE_WEAPONS,
};
const RACE_WEAPONS = {
  elfo: ['Espada Longa', 'Espada Curta', 'Arco Longo', 'Arco Curto'],
  'elfo-floresta': ['Espada Longa', 'Espada Curta', 'Arco Longo', 'Arco Curto'],
  'elfo-alto': ['Espada Longa', 'Espada Curta', 'Arco Longo', 'Arco Curto'],
  drow: ['Rapieira', 'Espada Curta', 'Besta de Mão'],
  anao: ['Machado de Batalha', 'Machadinha', 'Martelo Leve', 'Martelo de Guerra'],
  'anao-colina': ['Machado de Batalha', 'Machadinha', 'Martelo Leve', 'Martelo de Guerra'],
  'anao-montanha': ['Machado de Batalha', 'Machadinha', 'Martelo Leve', 'Martelo de Guerra'],
};
export function weaponProficient(c, weaponName) {
  const base = weaponName.replace(/\s*\+\d+\s*$/, '');
  const list = CLASS_WEAPONS[c.classId];
  if (list === 'all') return true;
  if (list && list.some(w => norm(w) === norm(base))) return true;
  return (RACE_WEAPONS[c.raceId] || []).some(w => norm(w) === norm(base));
}
export function monkDie(level) { return level >= 17 ? '1d10' : level >= 11 ? '1d8' : level >= 5 ? '1d6' : '1d4'; }
export function virtualAttacks(c, der) {
  const out = [];
  (c.items || []).forEach((it, idx) => {
    if (!it || typeof it !== 'object' || it.equipped === false || (it.qty ?? 1) <= 0) return;
    const cat = findCatalogItem(it.name);
    if (!isWeaponItem(it, cat)) return;
    const props = it.props || (cat && cat.props) || [];
    const dmg = it.dmg || (cat && cat.dmg) || '1d6';
    const type = it.dmgType || (cat && cat.type && cat.cat === 'Arma' ? cat.type : it.type) || '';
    const ranged = props.includes('Munição');
    const finesse = props.includes('Acuidade');
    const monkWeapon = props.includes('Monge') || norm(it.name) === 'espada curta';
    let attr = ranged ? 'des' : 'for';
    if (finesse) attr = der.mods.des >= der.mods.for ? 'des' : 'for';
    if (c.classId === 'monge' && monkWeapon) attr = der.mods.des >= der.mods.for ? 'des' : 'for';
    const nameBonus = parseInt((it.name.match(/\+(\d+)\s*$/) || [])[1] || '0', 10);
    const effBonus = ((it.effect || (cat && cat.effect) || []).find(e => e.k === 'attackBonus') || {}).v || 0;
    const magic = Math.max(nameBonus, effBonus);
    const prof = weaponProficient(c, it.name);
    let damage = dmg;
    if (c.classId === 'monge' && monkWeapon) {
      const md = monkDie(c.level);
      if (parseInt(md.slice(2), 10) > parseInt((dmg.match(/d(\d+)/) || [])[1] || '0', 10)) damage = md;
    }
    out.push({
      virtual: true, itemIndex: idx, name: it.name, attr, damage, type, props,
      bonus: der.mods[attr] + (prof ? der.pb : 0) + der.bonuses.attack + magic,
      dmgBonus: der.mods[attr] + der.bonuses.damage + magic, magic, prof,
      note: [ranged ? 'à distância' : 'corpo a corpo', finesse ? 'acuidade' : '', prof ? 'proficiente' : 'sem proficiência', magic ? 'mágica +' + magic : ''].filter(Boolean).join(' · '),
    });
  });
  const unarmedAttr = c.classId === 'monge' ? (der.mods.des >= der.mods.for ? 'des' : 'for') : 'for';
  out.push({
    virtual: true, unarmed: true, name: 'Golpe desarmado', attr: unarmedAttr,
    damage: c.classId === 'monge' ? monkDie(c.level) : '1', type: 'Concussão', props: [],
    bonus: der.mods[unarmedAttr] + der.pb + der.bonuses.attack,
    dmgBonus: der.mods[unarmedAttr] + der.bonuses.damage, magic: 0, prof: true,
    note: c.classId === 'monge' ? 'artes marciais' : 'soco/chute',
  });
  return out;
}
export function concentrationDC(damage) { return Math.max(10, Math.floor(Math.max(0, damage) / 2)); }

/* ---------- criação / aleatório ---------- */
export function pickSkillsForClass(classId) {
  const pool = { barbaro: ['Atletismo', 'Intimidação', 'Percepção'], bardo: ['Atuação', 'Persuasão', 'Acrobacia'], bruxo: ['Arcana', 'Enganação', 'Intimidação'], clerigo: ['Religião', 'Medicina', 'Intuição'], druida: ['Natureza', 'Sobrevivência', 'Medicina'], feiticeiro: ['Arcana', 'Enganação', 'Intimidação'], guerreiro: ['Atletismo', 'Intimidação', 'Percepção'], ladino: ['Furtividade', 'Acrobacia', 'Prestidigitação'], mago: ['Arcana', 'História', 'Investigação'], monge: ['Acrobacia', 'Furtividade', 'Religião'], paladino: ['Intimidação', 'Religião', 'Persuasão'], patrulheiro: ['Percepção', 'Sobrevivência', 'Furtividade'], artifice: ['Arcana', 'Investigação', 'História'] };
  return (pool[classId] || ['Percepção', 'Atletismo']).slice(0, 2);
}
export const CLASS_WEAPON = {
  barbaro: 'Machado Grande', bardo: 'Rapieira', bruxo: 'Cajado', clerigo: 'Maça', druida: 'Cajado',
  feiticeiro: 'Cajado', guerreiro: 'Espada Longa', ladino: 'Rapieira', mago: 'Cajado', monge: 'Cajado',
  paladino: 'Espada Longa', patrulheiro: 'Arco Longo', artifice: 'Besta Leve',
};
export function suggestedMaxHp(classId, con, level) {
  const cls = findClass(classId); const cm = mod(con);
  return Math.max(1, cls.die + cm + (Math.max(1, level) - 1) * (Math.floor(cls.die / 2) + 1 + cm));
}
function spellObject(cat) {
  return { name: cat.n, desc: cat.desc, lv: cat.lv, school: cat.school, range: cat.range, dur: cat.dur, comp: cat.comp, conc: !!cat.conc, dmg: cat.dmg, type: cat.type, time: cat.time, comp2: cat.comp, prepared: true };
}
export function startingSpells(classId, level) {
  if (!CASTERS.includes(classId)) return [];
  if ((classId === 'paladino' || classId === 'patrulheiro') && level < 2) return [];
  const maxCircle = Math.max(...slotTotals({ classId, subclass: '', level }).map((v, i) => v > 0 ? i + 1 : 0), 0);
  const names = DATA.spellsByClass[classId] || [];
  const out = [];
  names.forEach(nm => {
    const cat = findSpell(nm);
    if (cat) { if (cat.lv === 0 || cat.lv <= Math.max(1, maxCircle)) out.push(spellObject(cat)); }
    else out.push({ name: nm, desc: '', lv: 1, prepared: true });
  });
  return out;
}
export function buildCharacter(base) {
  const cls = findClass(base.classId);
  const level = Math.max(1, Math.min(20, Math.round(num(base.level, 1))));
  const maxHp = Math.max(1, Math.round(num(base.maxHp, suggestedMaxHp(base.classId, base.attrs.con, level))));
  const hp = Math.max(0, Math.min(maxHp, Math.round(num(base.hp, maxHp))));
  const bg = findBg(base.backgroundId);
  const weapon = base.weapon || CLASS_WEAPON[base.classId] || 'Espada Longa';
  const skills = {}; DATA.skills.forEach(s => skills[s.name] = { prof: false, exp: false });
  [...bg.skills, ...pickSkillsForClass(base.classId)].forEach(n => { if (skills[n]) skills[n].prof = true; });
  if (base.classId === 'ladino' || base.classId === 'bardo') {
    const exp = pickSkillsForClass(base.classId)[0]; if (skills[exp]) skills[exp].exp = true;
  }
  const wcat = findEquip(weapon); const dcat = findEquip('Adaga');
  const items = [
    { name: weapon, qty: 1, weight: wcat ? wcat.weight : 1.5, equipped: true, attuned: false, desc: wcat ? wcat.desc : '', ...itemSnapshot(wcat), dmgType: wcat ? wcat.type : '' },
  ];
  if (norm(weapon) !== 'adaga') items.push({ name: 'Adaga', qty: 1, weight: dcat ? dcat.weight : 0.5, equipped: false, attuned: false, desc: dcat ? dcat.desc : '', ...itemSnapshot(dcat), dmgType: 'Perfurante' });
  items.push({ name: 'Mochila de aventureiro', qty: 1, weight: 2, equipped: false, attuned: false, desc: 'Mochila com o essencial: cantil, rações, corda, tochas, saco de dormir e kit básico.' });
  return sanitizeChar({
    id: 'c' + Date.now().toString(36) + Math.floor(Math.random() * 999),
    name: base.name || 'Herói sem nome', raceId: base.raceId, originId: base.originId, classId: base.classId,
    subclass: base.subclass, backgroundId: base.backgroundId, alignment: base.alignment,
    level, xp: Math.max(0, num(base.xp, XP_TABLE[level - 1] || 0)),
    attrs: { ...base.attrs }, hp, maxHp, baseMaxHp: maxHp, tempHp: 0,
    acBase: Math.max(0, num(base.acBase, 0)), speedBase: base.speedBase ?? null,
    color: base.color || COLORS[0],
    skills, saves: cls.saves, attacks: [], spells: startingSpells(base.classId, level),
    slots: { mode: 'auto', used: Array(9).fill(0), manualTotals: null },
    items, coins: base.coins || { platina: 0, ouro: 10 + d(20), electro: 0, prata: d(20), cobre: d(20) },
    inspiration: false, playerName: base.playerName || '', story: base.story || '',
    storyNotes: base.storyNotes || { historia: base.story || '' },
    deathSaves: { ok: 0, fail: 0 }, conditions: [], exhaustion: 0, activeSpells: [], manualEffects: [],
    image: null, concentrating: null, hitDiceUsed: 0,
  });
}
export function autoFillCharacter(input) {
  const c = JSON.parse(JSON.stringify(input));
  let n = 0;
  c.spells = (c.spells || []).map(s => {
    const nm = spellName(s); if (!nm) return s;
    const obj = typeof s === 'string' ? { name: s, desc: '', prepared: true } : s;
    const cat = findSpell(nm);
    if (cat && (!obj.desc || obj.lv == null)) { n++; return { ...spellObject(cat), prepared: obj.prepared !== false }; }
    return obj;
  });
  c.items = (c.items || []).map(it => {
    const nm = itemName(it); if (!nm) return it;
    const obj = typeof it === 'string' ? { name: it, qty: 1, weight: 0.5, desc: '', equipped: false, attuned: false } : { ...it };
    const cat = findCatalogItem(nm);
    if (cat) {
      let changed = false;
      if (!obj.desc) { obj.desc = cat.desc; changed = true; }
      if (obj.weight == null) { obj.weight = cat.weight || 0; changed = true; }
      if (!obj.effect && cat.effect) { obj.effect = cat.effect; changed = true; }
      Object.entries(itemSnapshot(cat)).forEach(([k, v]) => { if (obj[k] == null) { obj[k] = v; changed = true; } });
      if (obj.requiresAttunement == null && cat.attune) { obj.requiresAttunement = true; changed = true; }
      if (cat.cat === 'Arma' && !obj.dmgType) { obj.dmgType = cat.type; changed = true; }
      if (changed) n++;
    }
    return obj;
  });
  return { char: sanitizeChar(c), count: n };
}

/* ---------- biblioteca: adicionar ---------- */
export function addCatalogToChar(input, kind, name) {
  const target = JSON.parse(JSON.stringify(input));
  if (kind === 'spell') {
    const cat = findSpell(name); if (!cat) return { error: 'notfound' };
    if (target.spells.some(s => norm(spellName(s)) === norm(cat.n))) return { error: 'duplicate' };
    target.spells.push(spellObject(cat));
  } else {
    const cat = findCatalogItem(name); if (!cat) return { error: 'notfound' };
    const existing = target.items.find(it => norm(itemName(it)) === norm(cat.n));
    if (existing && typeof existing === 'object') { existing.qty = (existing.qty || 1) + 1; return { char: sanitizeChar(target), incremented: true }; }
    target.items.push({
      name: cat.n, qty: 1, weight: cat.weight || 0, desc: cat.desc, effect: cat.effect || [],
      equipped: false, attuned: false, requiresAttunement: !!cat.attune,
      ...itemSnapshot(cat), dmgType: cat.cat === 'Arma' ? cat.type : undefined,
    });
  }
  return { char: sanitizeChar(target) };
}
export function addManualToChar(input, kind, name, desc, extra) {
  const target = JSON.parse(JSON.stringify(input));
  const nm = String(name || '').trim();
  if (!nm) return { error: 'noname' };
  if (kind === 'spell') {
    if (target.spells.some(s => norm(spellName(s)) === norm(nm))) return { error: 'duplicate' };
    const cat = findSpell(nm);
    if (cat && !desc) target.spells.push(spellObject(cat));
    else target.spells.push({ name: nm, desc: desc || 'Sem descrição na biblioteca SRD (homebrew).', lv: Math.max(0, Math.min(9, parseInt(extra, 10) || 1)), school: '—', range: '', dur: '', comp: '', conc: false, prepared: true });
  } else {
    if (target.items.some(it => norm(itemName(it)) === norm(nm))) return { error: 'duplicate' };
    const cat = findCatalogItem(nm);
    target.items.push({
      name: nm, qty: 1, weight: cat ? (cat.weight || 0) : 0.5,
      desc: desc || (cat ? cat.desc : 'Sem descrição na biblioteca SRD (homebrew).'),
      effect: cat ? (cat.effect || []) : [], equipped: false, attuned: false,
      requiresAttunement: cat ? !!cat.attune : false, ...itemSnapshot(cat),
    });
  }
  return { char: sanitizeChar(target) };
}

/* ---------- dados ---------- */
/** Expressões: NdM±K e termos somados (2d6+1d4+3). Valida qtd/lados. */
export function parseExpr(expr) {
  const s = String(expr || '').trim().toLowerCase().replace(/\s+/g, '').replace(/,/g, '.');
  if (!s || !/^[+-]?[\dd+\-.]+$/.test(s)) return null;
  const parts = s.match(/[+-]?[^+-]+/g);
  if (!parts) return null;
  const terms = []; let bonus = 0;
  for (const part of parts) {
    const sign = part.startsWith('-') ? -1 : 1;
    const body = part.replace(/^[+-]/, '');
    const m = body.match(/^(\d*)d(\d+)$/);
    if (m) {
      const n = parseInt(m[1] || '1', 10), sides = parseInt(m[2], 10);
      if (n < 1 || n > 100 || sides < 2 || sides > 1000) return null;
      terms.push({ n, sides, sign });
    } else if (/^\d+$/.test(body)) bonus += sign * parseInt(body, 10);
    else return null;
  }
  if (!terms.length && !bonus) return null;
  return { terms, bonus, n: terms[0] ? terms[0].n : 0, sides: terms[0] ? terms[0].sides : 0 };
}
export function doRoll(expr) {
  const p = parseExpr(expr); if (!p) return null;
  const rolls = []; let total = p.bonus;
  p.terms.forEach(t => {
    for (let i = 0; i < t.n; i++) { const v = d(t.sides); rolls.push(t.sign * v); total += t.sign * v; }
  });
  return { p, rolls, total };
}
export function rollDamageDice(diceStr) {
  const p = parseExpr(diceStr);
  if (!p) { const flat = parseInt(diceStr, 10); return { total: Number.isFinite(flat) ? flat : 0, rolls: [] }; }
  const r = doRoll(diceStr); return { total: r.total, rolls: r.rolls };
}

/** d20 com vantagem/desvantagem das condições + dados extras (Bênção/Orientação). */
export function d20Roll(der, kind, advMode = 'normal', attrKey) {
  let adv = advMode;
  if (der) {
    if (kind === 'attack') {
      if (der.attAdv && !der.attDis) adv = 'vantagem';
      else if (der.attDis && !der.attAdv) adv = 'desvantagem';
      else if (der.attAdv && der.attDis) adv = 'normal';
    }
    if (kind === 'check' && der.checkDis) adv = adv === 'vantagem' ? 'normal' : 'desvantagem';
    if (kind === 'save' && (der.saveDis || (attrKey && der.saveDisAttrs.includes(attrKey)))) adv = adv === 'vantagem' ? 'normal' : 'desvantagem';
  }
  let total, label = '', natural;
  if (adv === 'normal') { total = d(20); natural = total; }
  else {
    const a = d(20), b = d(20);
    total = adv === 'vantagem' ? Math.max(a, b) : Math.min(a, b);
    natural = total;
    label = adv + ' (' + a + ', ' + b + ')';
  }
  let extra = 0; const extraParts = [];
  if (der) (der.extraDice || []).forEach(e => {
    if (e.kinds.includes(kind)) { const v = d(e.die); extra += v; extraParts.push(e.label + ' +1d' + e.die + ' = +' + v); }
  });
  return { total, natural, label, extra, extraLabel: extraParts.join(' · ') };
}

/* ---------- prompt de imagem (EN sem PT misturado) ---------- */
const EN_RACE = { humano: 'Human', elfo: 'Elf', 'elfo-floresta': 'Wood Elf', 'elfo-alto': 'High Elf', drow: 'Drow (Dark Elf)', anao: 'Dwarf', 'anao-colina': 'Hill Dwarf', 'anao-montanha': 'Mountain Dwarf', halfling: 'Halfling', 'halfling-pes-leves': 'Lightfoot Halfling', 'halfling-robusto': 'Stout Halfling', 'meio-elfo': 'Half-Elf', 'meio-orc': 'Half-Orc', draconato: 'Dragonborn', tiefling: 'Tiefling', gnomo: 'Gnome', 'gnomo-floresta': 'Forest Gnome', 'gnomo-rochas': 'Rock Gnome', genasi: 'Genasi', aasimar: 'Aasimar', goliath: 'Goliath', aarakocra: 'Aarakocra', tabaxi: 'Tabaxi', kenku: 'Kenku', tortle: 'Tortle', tritao: 'Triton', 'yuan-ti': 'Yuan-ti Pureblood' };
const EN_CLASS = { barbaro: 'Barbarian', bardo: 'Bard', bruxo: 'Warlock', clerigo: 'Cleric', druida: 'Druid', feiticeiro: 'Sorcerer', guerreiro: 'Fighter', ladino: 'Rogue', mago: 'Wizard', monge: 'Monk', paladino: 'Paladin', patrulheiro: 'Ranger', artifice: 'Artificer' };
const EN_BG = { acolito: 'Acolyte', artesao: 'Guild Artisan', artista: 'Entertainer', charlatao: 'Charlatan', criminoso: 'Criminal', eremita: 'Hermit', forasteiro: 'Outlander', heroi: 'Folk Hero', marinheiro: 'Sailor', nobre: 'Noble', orfao: 'Urchin', sabio: 'Sage', soldado: 'Soldier' };
const EN_ORIGIN = { floresta: 'an ancient forest', cidade: 'a great city', subterraneo: 'the Underdark', montanhas: 'the mountains', costa: 'the coast and sea', deserto: 'the desert', pantano: 'a swamp', planicies: 'the open plains', tundra: 'the frozen tundra', ilha: 'a distant island', vilarejo: 'a quiet village', reino: 'an underground kingdom', fronteira: 'the wild frontier', 'outro-plano': 'another plane of existence' };
const EN_ALIGN = { LB: 'Lawful Good', NB: 'Neutral Good', CB: 'Chaotic Good', LN: 'Lawful Neutral', N: 'True Neutral', CN: 'Chaotic Neutral', LM: 'Lawful Evil', NM: 'Neutral Evil', CM: 'Chaotic Evil' };
export function buildImagePrompt(c, lang) {
  const race = findRace(c.raceId), cls = findClass(c.classId), org = findOrigin(c.originId), bg = findBg(c.backgroundId), al = findAlign(c.alignment);
  const evil = (c.alignment || '').endsWith('M'), good = (c.alignment || '').endsWith('B');
  const notes = c.storyNotes || {};
  if (lang === 'pt') {
    return [
      'Retrato de personagem de fantasia D&D: ' + (c.name || 'herói sem nome') + ', ' + race.name + ' ' + cls.name + (c.subclass ? ' (' + c.subclass + ')' : '') + ', nível ' + (c.level || 1) + '.',
      'Antecedente: ' + bg.name + '. Origem: ' + org.name + '. Tendência: ' + al.name + '.',
      notes.aparencia ? 'Aparência: ' + notes.aparencia : '',
      notes.personalidade ? 'Personalidade: ' + notes.personalidade : '',
      'Estilo de livro de fantasia, pintura digital detalhada, meio corpo, ' + (evil ? 'clima sombrio e ameaçador, luz vermelha de contorno' : good ? 'clima heroico e luminoso, luz dourada quente' : 'clima aventureiro, luz cinematográfica') + ', fundo desfocado de taverna/masmorra, sem texto.',
    ].filter(Boolean).join('\n');
  }
  return [
    'Fantasy D&D character portrait: ' + (c.name || 'unnamed hero') + ', a ' + (EN_RACE[c.raceId] || 'adventurer') + ' ' + (EN_CLASS[c.classId] || 'adventurer') + ', level ' + (c.level || 1) + '.',
    'Background: ' + (EN_BG[c.backgroundId] || 'adventurer') + '. From ' + (EN_ORIGIN[c.originId] || 'a distant land') + '. Alignment: ' + (EN_ALIGN[c.alignment] || 'Neutral') + '.',
    'Detailed digital painting in classic fantasy book style, half-body portrait, ' + (evil ? 'dark, sinister mood, red rim light, deep shadows' : good ? 'bright, heroic mood, warm golden light' : 'moody, adventurous cinematic light') + ', blurred tavern/dungeon background, rich colors, high detail, no text, no watermark.',
  ].join('\n');
}
