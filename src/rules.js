import { DATA, CATALOG } from './data.js';
export const mod = v => Math.floor((v - 10) / 2);
export const modStr = v => (mod(v) >= 0 ? '+' + mod(v) : '' + mod(v));
export const d = n => 1 + Math.floor(Math.random() * n);
export const roll4d6 = () => { const r = [d(6), d(6), d(6), d(6)].sort((a, b) => a - b); return r[1] + r(2) + r[3]; };
export const pick = a => a[Math.floor(Math.random() * a.length)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
export const num = (v, def, min, max) => { const n = Number(v); return Number.isFinite(n) ? Math.max(min ?? -Infinity, Math.min(max ?? Infinity, n)) : def; };
export const arr = v => Array.isArray(v) ? v : [];
export const str = (v, def) => typeof v === 'string' ? v : (def || '');

export function sanitizeChar(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const c = { ...raw };
  delete c._autoFilled;
  c.id = str(c.id) || ('c' + Date.now().toString(36) + Math.floor(Math.random() * 9999));
  c.name = str(c.name, 'Herói sem nome') || 'Herói sem nome';
  ['raceId','originId','classId','subclass','backgroundId','alignment'].forEach(k => c[k] = str(c[k]));
  c.level = Math.round(num(c.level, 1, 1, 20)); c.xp = Math.max(0, num(c.xp, 0));
  c.attrs = (c.attrs && typeof c.attrs === 'object') ? c.attrs : {};
  DATA.abilityKeys.forEach(k => c.attrs[k] = Math.round(num(c.attrs[k], 10, 3, 30)));
  c.maxHp = Math.max(1, num(c.maxHp, 10)); c.baseMaxHp = Math.max(1, num(c.baseMaxHp, c.maxHp));
  c.hp = num(c.hp, c.maxHp, 0, 9999); c.tempHp = Math.max(0, num(c.tempHp, 0)); c.ac = num(c.ac, 0); c.dc = num(c.dc, 0);
  c.skills = (c.skills && typeof c.skills === 'object') ? c.skills : {};
  DATA.skills.forEach(s => { const st = c.skills[s.name]; c.skills[s.name] = { prof: !!(st && st.prof), exp: !!(st && st.exp) }; });
  c.saves = arr(c.saves).filter(x => typeof x === 'string');
  c.attacks = arr(c.attacks).filter(a => a && typeof a === 'object' && a.name);
  c.spells = arr(c.spells).filter(x => typeof x === 'string' || (x && typeof x === 'object' && x.name));
  c.items = arr(c.items).filter(x => typeof x === 'string' || (x && typeof x === 'object' && x.name));
  c.slots = (c.slots && typeof c.slots === 'object') ? { total: Math.max(0, Math.round(num(c.slots.total, 0))), used: Math.max(0, Math.round(num(c.slots.used, 0))) } : { total: 0, used: 0 };
  c.coins = (c.coins && typeof c.coins === 'object') ? c.coins : {};
  ['platina','ouro','electro','prata','cobre'].forEach(k => c.coins[k] = Math.max(0, Math.round(num(c.coins[k], 0))));
  c.inspiration = !!c.inspiration;
  c.playerName = str(c.playerName);
  c.story = str(c.story);
  c.deathSaves = (c.deathSaves && typeof c.deathSaves === 'object') ? { ok: Math.round(num(c.deathSaves.ok, 0, 0, 3)), fail: Math.round(num(c.deathSaves.fail, 0, 0, 3)) } : { ok: 0, fail: 0 };
  c.conditions = arr(c.conditions).filter(x => typeof x === 'string');
  c.exhaustion = Math.round(num(c.exhaustion, 0, 0, 6));
  c.activeSpells = arr(c.activeSpells).filter(x => typeof x === 'string');
  c.manualEffects = arr(c.manualEffects).filter(x => x && typeof x === 'object' && x.name);
  c.concentrating = typeof c.concentrating === 'string' ? c.concentrating : null;
  c.image = (typeof c.image === 'string' && /^data:image\/(png|jpeg|webp);/.test(c.image)) ? c.image : null;
  return c;
}
export function sanitizeChars(list) { return arr(list).map(sanitizeChar).filter(Boolean); }
export const PRIMARY = { barbaro: ['for', 'con'], bardo: ['car', 'des'], bruxo: ['car', 'con'], clerigo: ['sab', 'con'], druida: ['sab', 'con'], feiticeiro: ['car', 'con'], guerreiro: ['for', 'con'], ladino: ['des', 'int'], mago: ['int', 'con'], monge: ['des', 'sab'], paladino: ['for', 'car'], patrulheiro: ['des', 'sab'], artifice: ['int', 'con'] };
export const CASTERS = ['bardo', 'bruxo', 'clerigo', 'druida', 'feiticeiro', 'mago', 'paladino', 'patrulheiro', 'artifice'];
export const CAST_ATTR = { bardo: 'car', bruxo: 'car', clerigo: 'sab', druida: 'sab', feiticeiro: 'car', mago: 'int', paladino: 'car', patrulheiro: 'sab', artifice: 'int' };
export const RACE_RESIST = { tiefling: ['Fogo'], aasimar: ['Necrótico', 'Radiante'], yuan: ['Venenoso'], 'yuan-ti': ['Venenoso'], genasi: [], drow: [] };
export const CLASS_ICON = {};
DATA.classes.forEach(c => CLASS_ICON[c.id] = c.icon);

export function findRace(id) { return DATA.races.find(r => r.id === id) || DATA.races[0]; }
export function findClass(id) { return DATA.classes.find(c => c.id === id) || DATA.classes[0]; }
export function findBg(id) { return DATA.backgrounds.find(b => b.id === id) || DATA.backgrounds[0]; }
export function findOrigin(id) { return DATA.origins.find(o => o.id === id) || DATA.origins[0]; }
export function findAlign(id) { return DATA.alignments.find(a => a.id === id) || DATA.alignments[0]; }
export function profBonus(level) { return 2 + Math.floor((level - 1) / 4); }
export function moodOf(c) { return (c.alignment || '').endsWith('M') ? 'evil' : (c.alignment || '').endsWith('B') ? 'good' : ''; }
export function spellName(s) { return typeof s === 'string' ? s : (s && s.name) || ''; }
export function itemName(it) { return typeof it === 'string' ? it : (it && it.name) || ''; }

/* ---------- catálogo ---------- */
export function findSpell(name) { const n = norm(name); return CATALOG.spells.find(s => norm(s.n) === n) || null; }
export function findEquip(name) { const n = norm(name); return CATALOG.equipment.find(s => norm(s.n) === n) || null; }
export function findMagic(name) { const n = norm(name); return CATALOG.magicItems.find(s => norm(s.n) === n) || null; }
export function findCatalogItem(name) { return findEquip(name) || findMagic(name) || null; }

/* ---------- motor de regras ---------- */
export const SPELL_EFFECTS = {
  'Bênção': [{ k: 'bless', v: 1 }], 'Armadura Arcana': [{ k: 'acSet', v: 13 }], 'Escudo da Fé': [{ k: 'acBonus', v: 2 }],
  'Auxílio': [{ k: 'maxHpBonus', v: 5 }], 'Heroísmo': [{ k: 'tempHp', v: 5 }], 'Pele de Pedra': [{ k: 'resistance', v: 'Cortante' }, { k: 'resistance', v: 'Perfurante' }, { k: 'resistance', v: 'Concussão' }],
  'Voo': [{ k: 'speedBonus', v: 9 }], 'Acelerar': [{ k: 'acBonus', v: 2 }, { k: 'speedBonus', v: 9 }],
};
export function collectEffects(c) {
  const out = []; // {label, effects:[...], source}
  (c.items || []).forEach(it => {
    if (it.equipped === false) return;
    const cat = findCatalogItem(it.name);
    const eff = (it.effect && it.effect.length ? it.effect : (cat && cat.effect)) || [];
    if (it.requiresAttunement && !it.attuned) { out.push({ label: it.name + ' (não sintonizado — efeito inativo)', effects: [], source: 'item' }); return; }
    if (eff.length) out.push({ label: it.name, effects: eff, source: 'item' });
    if (cat && cat.ac) out.push({ label: it.name + ' (armadura)', effects: [{ k: 'armor', ac: cat.ac, dexCap: cat.dexCap }], source: 'item' });
    if (it.name === 'Escudo' || (cat && cat.n === 'Escudo')) out.push({ label: 'Escudo', effects: [{ k: 'acBonus', v: 2 }], source: 'item' });
  });
  (c.activeSpells || []).forEach(nm => { const eff = SPELL_EFFECTS[nm]; if (eff) out.push({ label: nm + ' (ativa)', effects: eff, source: 'magia' }); });
  (c.manualEffects || []).forEach(m => { if (m.effects && m.effects.length) out.push({ label: m.name + (m.linkedTo ? ' · ' + m.linkedTo : ''), effects: m.effects, source: 'manual' }); });
  return out;
}
export function computeDerived(c) {
  const race = findRace(c.raceId), cls = findClass(c.classId);
  const base = { ...c.attrs };
  const eff = { ...base };
  const applied = [], warnings = [];
  // raça
  Object.entries(race.attrBonus || {}).forEach(([k, v]) => { eff[k] = (eff[k] || 10) + v; });
  applied.push(race.name + ': ' + (race.bonus || ''));
  const groups = collectEffects(c);
  const sets = {}, bonuses = { ac: 0, save: 0, attack: 0, damage: 0, speed: 0, maxHp: 0, init: 0 };
  let acSet = null; const resistances = new Set(RACE_RESIST[c.raceId] || []), immunities = new Set(), vulnerabilities = new Set();
  const skillAdv = new Set(), skillBonus = {};
  let bless = false;
  groups.forEach(g => {
    g.effects.forEach(e => {
      if (e.k === 'attrSet') { sets[e.attr] = Math.max(sets[e.attr] || 0, e.v); applied.push(g.label + ': ' + e.attr.toUpperCase() + ' passa a ' + e.v); }
      else if (e.k === 'attrBonus') { eff[e.attr] = (eff[e.attr] || 10) + e.v; applied.push(g.label + ': +' + e.v + ' ' + e.attr.toUpperCase()); }
      else if (e.k === 'acBonus') { bonuses.ac += e.v; applied.push(g.label + ': +' + e.v + ' CA'); }
      else if (e.k === 'acSet') { acSet = Math.max(acSet || 0, e.v); }
      else if (e.k === 'armor') { /* tratado abaixo */ }
      else if (e.k === 'saveBonus') { bonuses.save += e.v; }
      else if (e.k === 'attackBonus') { bonuses.attack += e.v; }
      else if (e.k === 'damageBonus') { bonuses.damage += e.v; }
      else if (e.k === 'speedBonus') { bonuses.speed += e.v; }
      else if (e.k === 'maxHpBonus') { bonuses.maxHp += e.v; }
      else if (e.k === 'resistance') { resistances.add(e.v); applied.push(g.label + ': resistência a ' + e.v); }
      else if (e.k === 'immunity') { immunities.add(e.v); applied.push(g.label + ': imunidade a ' + e.v); }
      else if (e.k === 'vulnerability') { vulnerabilities.add(e.v); }
      else if (e.k === 'skillBonus') { skillBonus[e.skill] = (skillBonus[e.skill] || 0) + (e.v || 0); if (e.adv) skillAdv.add(e.skill); }
      else if (e.k === 'bless') { bless = true; applied.push(g.label + ': +1d4 em ataques e salvaguardas'); }
      else if (e.k === 'tempHp') { /* exibido na ficha */ }
    });
  });
  Object.entries(sets).forEach(([k, v]) => { if (v > eff[k]) eff[k] = v; });
  const mods = {}; DATA.abilityKeys.forEach(k => mods[k] = mod(eff[k]));
  const pb = profBonus(c.level);
  // PV máximo: base + mudança de CON x nível + bônus; exaustão 4 corta pela metade
  const baseConMod = mod(base.con);
  let maxHp = (c.baseMaxHp || c.maxHp || 1) + (mods.con - baseConMod) * c.level + bonuses.maxHp;
  const exh = c.exhaustion || 0;
  if (exh >= 4) maxHp = Math.max(1, Math.floor(maxHp / 2));
  // CA
  let armor = null, shield = false;
  (c.items || []).forEach(it => { const cat = findCatalogItem(it.name); if (it.equipped !== false && cat && cat.ac && cat.cat === 'Armadura' && itemName(it) !== 'Escudo') armor = cat; if (it.equipped !== false && itemName(it) === 'Escudo') shield = true; });
  let ac;
  if (armor) ac = armor.ac + Math.min(mods.des, armor.dexCap == null ? 99 : armor.dexCap);
  else if (acSet != null) ac = acSet + mods.des;
  else if (c.raceId === 'tortle') ac = 17;
  else ac = 10 + mods.des;
  if (shield) ac += 2;
  ac += bonuses.ac;
  // deslocamento
  let speed = race.speed + bonuses.speed;
  if (exh >= 2) speed = Math.floor(speed / 2);
  if (exh >= 5) speed = 0;
  // condições
  const conds = (c.conditions || []).map(id => DATA.conditions.find(x => x.id === id)).filter(Boolean);
  let attAdv = false, attDis = false, checkDis = false, defAdv = false, defDis = false, speed0 = false;
  conds.forEach(cd => { const f = cd.flags || {}; if (f.attAdv) attAdv = true; if (f.attDis) attDis = true; if (f.checkDis) checkDis = true; if (f.defAdv) defAdv = true; if (f.defDis) defDis = true; if (f.speed0) speed0 = true; });
  if (exh >= 1) checkDis = true;
  if (exh >= 3) { attDis = true; }
  if (speed0) speed = 0;
  const init = mods.des + bonuses.init + (c.initBonus || 0);
  const saves = {}; DATA.abilityKeys.forEach((k, i) => { saves[k] = mods[k] + (c.saves.includes(DATA.abilities[i]) ? pb : 0) + bonuses.save; });
  const skills = {}; DATA.skills.forEach(s => { const st = (c.skills && c.skills[s.name]) || { prof: false, exp: false }; skills[s.name] = mods[s.ab] + (st.exp ? pb * 2 : st.prof ? pb : 0) + (skillBonus[s.name] || 0); });
  const passive = { 'Percepção': 10 + skills['Percepção'], 'Investigação': 10 + skills['Investigação'], 'Intuição': 10 + skills['Intuição'] };
  const castAttr = CAST_ATTR[c.classId];
  const dc = castAttr ? 8 + pb + mods[castAttr] : 0;
  const carry = Math.max(0, eff.for * 7.5);
  const weight = (c.items || []).reduce((t, it) => t + ((it.weight || 0) * (it.qty || 1)), 0);
  if (weight > carry) warnings.push('Sobrecarregado: ' + weight.toFixed(1) + ' kg de ' + carry.toFixed(0) + ' kg de carga máxima.');
  const attuned = (c.items || []).filter(it => it.attuned).length;
  if (attuned > 3) warnings.push('Você só pode estar sintonizado com 3 itens mágicos por vez (' + attuned + ' agora).');
  return { attrs: eff, baseAttrs: base, mods, pb, saves, skills, passive, maxHp, ac, speed, init, dc, carry, weight, resistances: [...resistances], immunities: [...immunities], vulnerabilities: [...vulnerabilities], bless, attAdv, attDis, checkDis, defAdv, defDis, applied, warnings, bonuses, attunedCount: attuned };
}
export function skillTotal(c, name, der) { return der ? der.skills[name] : 0; }

export function buildImagePrompt(c, lang) {
  const race = findRace(c.raceId), cls = findClass(c.classId), org = findOrigin(c.originId), bg = findBg(c.backgroundId), al = findAlign(c.alignment);
  const evil = (c.alignment || '').endsWith('M'), good = (c.alignment || '').endsWith('B');
  const mood = evil ? 'dark, sinister, shadowy, red rim light' : good ? 'bright, heroic, warm golden light' : 'moody, adventurous, cinematic light';
  if (lang === 'pt') return `Retrato de personagem de fantasia D&D: ${c.name}, ${race.name} ${cls.name} (${c.subclass || 'sem subclasse'}), antecedente ${bg.name}, origem ${org.name}, tendência ${al.name}. Estilo de livro de fantasia, pintura digital detalhada, meio corpo, ${evil ? 'sombrio e ameaçador' : good ? 'heroico e luminoso' : 'aventureiro'}, ${mood}.`;
  return `Fantasy D&D character portrait: ${c.name}, a ${race.name} ${cls.name} (${c.subclass || 'no subclass'}), ${bg.name} background, from ${org.name}, ${al.name} alignment. Fantasy book style, detailed digital painting, half-body portrait, ${mood}, cinematic lighting, high detail.`;
}

export function pickSkillsForClass(classId) { const pool = { barbaro: ['Atletismo', 'Intimidação', 'Percepção'], bardo: ['Atuação', 'Persuasão', 'Acrobacia'], bruxo: ['Arcana', 'Enganação', 'Intimidação'], clerigo: ['Religião', 'Medicina', 'Intuição'], druida: ['Natureza', 'Sobrevivência', 'Medicina'], feiticeiro: ['Arcana', 'Enganação', 'Intimidação'], guerreiro: ['Atletismo', 'Intimidação', 'Percepção'], ladino: ['Furtividade', 'Acrobacia', 'Prestidigitação'], mago: ['Arcana', 'História', 'Investigação'], monge: ['Acrobacia', 'Furtividade', 'Religião'], paladino: ['Intimidação', 'Religião', 'Persuasão'], patrulheiro: ['Percepção', 'Sobrevivência', 'Furtividade'], artifice: ['Arcana', 'Investigação', 'História'] }; return (pool[classId] || ['Percepção', 'Atletismo']).slice(0, 2); }
export function buildCharacter(base) {
  const cls = findClass(base.classId); const conMod = mod(base.attrs.con);
  const maxHp = Math.max(1, cls.die + conMod);
  const isCaster = CASTERS.includes(base.classId); const bg = findBg(base.backgroundId);
  const weapon = base.classId === 'mago' || base.classId === 'feiticeiro' ? 'Cajado' : base.classId === 'patrulheiro' ? 'Arco longo' : base.classId === 'ladino' ? 'Adaga' : 'Espada longa';
  const skills = {}; DATA.skills.forEach(s => skills[s.name] = { prof: false, exp: false });
  [...bg.skills, ...pickSkillsForClass(base.classId)].forEach(n => { if (skills[n]) skills[n].prof = true; });
  const spells = isCaster ? (DATA.spellsByClass[base.classId] || []).map(nm => { const cat = findSpell(nm); return cat ? { name: cat.n, desc: cat.desc, lv: cat.lv, school: cat.school, range: cat.range, dur: cat.dur, comp: cat.comp, conc: cat.conc, dmg: cat.dmg, type: cat.type } : { name: nm, desc: '' }; }) : [];
  const wcat = findEquip(weapon);
  return { id: 'c' + Date.now().toString(36) + Math.floor(Math.random() * 999), name: base.name || 'Herói sem nome', raceId: base.raceId, originId: base.originId, classId: base.classId, subclass: base.subclass, backgroundId: base.backgroundId, alignment: base.alignment, level: 1, xp: 0, attrs: { ...base.attrs }, hp: maxHp, maxHp, baseMaxHp: maxHp, tempHp: 0, ac: 0, skills, saves: cls.saves, attacks: [{ name: weapon, bonus: 0, damage: wcat ? wcat.dmg : '1d8', mod: weapon === 'Arco longo' ? 'des' : 'for', type: wcat ? wcat.type : 'Cortante' }], spells, slots: isCaster ? { total: 2, used: 0 } : { total: 0, used: 0 }, dc: 0, items: [{ name: weapon, qty: 1, weight: wcat ? wcat.weight : 1.5, equipped: true, desc: wcat ? wcat.desc : '' }, { name: 'Mochila de aventureiro', qty: 1, weight: 2, equipped: false, desc: 'Mochila com o essencial: cantil, rações, corda, tochas, saco de dormir e kit básico.' }], coins: { platina: 0, ouro: 10 + d(20), electro: 0, prata: d(20), cobre: d(20) }, inspiration: false, playerName: base.playerName || '', story: base.story || '', deathSaves: { ok: 0, fail: 0 }, conditions: [], exhaustion: 0, activeSpells: [], manualEffects: [], image: null, concentrating: null };
}
export function autoFillCharacter(input) {
  const c = JSON.parse(JSON.stringify(input));
  let n = 0;
  c.spells = (c.spells || []).map(s => {
    const nm = spellName(s); if (!nm) return s;
    const obj = typeof s === 'string' ? { name: s, desc: '' } : s;
    if (!obj.desc) { const cat = findSpell(nm); if (cat) { n++; return { name: cat.n, desc: cat.desc, lv: cat.lv, school: cat.school, range: cat.range, dur: cat.dur, comp: cat.comp, conc: cat.conc, dmg: cat.dmg, type: cat.type }; } }
    return obj;
  });
  c.items = (c.items || []).map(it => {
    const nm = itemName(it); if (!nm) return it;
    const obj = typeof it === 'string' ? { name: it, qty: 1, weight: 0.5, desc: '' } : it;
    if (!obj.desc) { const cat = findCatalogItem(nm); if (cat) { n++; obj.desc = cat.desc; if (obj.weight == null) obj.weight = cat.weight || 0; if (!obj.effect && cat.effect) obj.effect = cat.effect; } }
    return obj;
  });
  return { char: c, count: n };
}

export function parseExpr(expr) { const m = expr.trim().toLowerCase().replace(/\s+/g, '').match(/^(\d*)d(\d+)([+-]\d+)?$/); if (!m) return null; return { n: parseInt(m[1] || '1', 10), sides: parseInt(m[2], 10), bonus: parseInt(m[3] || '0', 10) }; }
export function doRoll(expr) {
  const p = parseExpr(expr); if (!p) return null;
  let rolls = []; for (let i = 0; i < Math.min(p.n, 20); i++) rolls.push(d(p.sides));
  const total = rolls.reduce((a, b) => a + b, 0) + p.bonus;
  return { p, rolls, total };
}

export function d20Roll(der, kind, advMode='normal') {
  let adv = advMode;
  if (der) { if (kind === 'attack' && der.attAdv && !der.attDis) adv = 'vantagem'; if (kind === 'attack' && der.attDis && !der.attAdv) adv = 'desvantagem'; if (kind === 'check' && der.checkDis) adv = 'desvantagem'; }
  if (adv === 'normal') return { total: d(20), label: '' };
  const a = d(20), b = d(20);
  return adv === 'vantagem' ? { total: Math.max(a, b), label: `vantagem (${a}, ${b})` } : { total: Math.min(a, b), label: `desvantagem (${a}, ${b})` };
}
export function addCatalogToChar(input, kind, name) {
  const target = JSON.parse(JSON.stringify(input));
  if (kind === 'spell') { const cat = findSpell(name); if (!cat) return {error:'notfound'}; if (target.spells.some(s => spellName(s) === cat.n)) return {error:'duplicate'}; target.spells.push({ name: cat.n, desc: cat.desc, lv: cat.lv, school: cat.school, range: cat.range, dur: cat.dur, comp: cat.comp, conc: cat.conc, dmg: cat.dmg, type: cat.type }); }
  else { const cat = findCatalogItem(name); if (!cat) return {error:'notfound'}; if (target.items.some(it => itemName(it) === cat.n)) return {error:'duplicate'}; target.items.push({ name: cat.n, qty: 1, weight: cat.weight || 0, desc: cat.desc, effect: cat.effect || [], equipped: cat.cat === 'Armadura' ? true : false, attuned: false, requiresAttunement: (cat.effect && cat.effect.length > 0 && cat.rar && cat.rar !== 'Comum' && cat.rar !== 'Incomum') ? true : (cat.type === 'Maravilhoso' || cat.type === 'Anel') }); }
  return { char: target };
}
export function addManualToChar(input, kind, name, desc, extra) {
  const target = JSON.parse(JSON.stringify(input));
  if (kind === 'spell') { const cat = findSpell(name); if (cat && !desc) target.spells.push({ name: cat.n, desc: cat.desc, lv: cat.lv, school: cat.school, range: cat.range, dur: cat.dur, comp: cat.comp, conc: cat.conc, dmg: cat.dmg, type: cat.type }); else target.spells.push({ name, desc: desc || 'Sem descrição na biblioteca SRD (homebrew).', lv: parseInt(extra) || 1, school: '—', range: '', dur: '', comp: '', conc: false }); }
  else { const cat = findCatalogItem(name); target.items.push({ name, qty: 1, weight: 0.5, desc: desc || (cat ? cat.desc : 'Sem descrição na biblioteca SRD (homebrew).'), effect: cat ? cat.effect : [], equipped: false, attuned: false }); }
  return target;
}
