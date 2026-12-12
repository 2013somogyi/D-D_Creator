/* D&D Creator — app.js (sem build, só abrir index.html)
   Motor de regras único (computeDerived): itens equipados/sintonizados, magias
   ativas, condições, exaustão, raça/classe/antecedente e efeitos manuais
   recalculam atributos, salvaguardas, perícias, PV, CA, iniciativa, deslocamento,
   ataques e carga. Biblioteca SRD local (CATALOG, em data.js). */
const KEY = 'dnd-creator-chars-v1';
const HKEY = 'dnd-creator-dice-history-v1';
const DRAFT_KEY = 'dnd-creator-draft-v1';
const $ = s => document.querySelector(s);
const mod = v => Math.floor((v - 10) / 2);
const modStr = v => (mod(v) >= 0 ? '+' + mod(v) : '' + mod(v));
const d = n => 1 + Math.floor(Math.random() * n);
const roll4d6 = () => { const r = [d(6), d(6), d(6), d(6)].sort((a, b) => a - b); return r[1] + r(2) + r[3]; };
const pick = a => a[Math.floor(Math.random() * a.length)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const num = (v, def, min, max) => { const n = Number(v); return Number.isFinite(n) ? Math.max(min ?? -Infinity, Math.min(max ?? Infinity, n)) : def; };
const arr = v => Array.isArray(v) ? v : [];
const str = (v, def) => typeof v === 'string' ? v : (def || '');

/* ---------- salvamento local robusto (neste navegador/aparelho, sem servidor) ----------
   As chaves KEY/HKEY são as mesmas de sempre: quem já tem personagens salvos
   continua com eles. Nada é enviado para servidor nem sincroniza entre aparelhos. */
function showStorageWarning(msg) {
  let el = document.getElementById('storage-warning');
  if (!el) { el = document.createElement('div'); el.id = 'storage-warning'; el.className = 'storage-warning'; document.body.prepend(el); }
  el.innerHTML = '⚠️ <b>Não consegui salvar neste navegador.</b> ' + esc(msg) + ' Exporte um backup (na tela inicial, “Backup dos personagens”) e libere espaço removendo imagens grandes ou personagens antigos. Suas alterações continuam na tela, mas podem se perder ao fechar.';
  el.classList.remove('hidden');
}
function hideStorageWarning() { const el = document.getElementById('storage-warning'); if (el) el.classList.add('hidden'); }
function storageSet(key, value) {
  try { localStorage.setItem(key, value); return true; }
  catch (e) {
    const quota = e && (e.name === 'QuotaExceededError' || e.code === 22 || e.code === 1014);
    showStorageWarning(quota ? 'O espaço de armazenamento local deste site neste navegador encheu (geralmente imagens grandes).' : 'O navegador recusou o salvamento (' + (e && e.name ? e.name : 'erro desconhecido') + ').');
    return false;
  }
}
function sanitizeChar(raw) {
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
  ['ouro','prata','cobre'].forEach(k => c.coins[k] = Math.max(0, Math.round(num(c.coins[k], 0))));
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
function sanitizeChars(list) { return arr(list).map(sanitizeChar).filter(Boolean); }
function loadStored(key, fallback) {
  let raw = null;
  try { raw = localStorage.getItem(key); } catch (e) { return fallback; }
  if (raw == null) return fallback;
  try { return JSON.parse(raw); }
  catch (e) {
    // Não apaga o dado corrompido: guarda uma cópia bruta para recuperação manual.
    try { localStorage.setItem(key + '-corrompido', raw); } catch (_) {}
    setTimeout(() => showStorageWarning('Encontrei dados salvos ilegíveis e comecei com uma lista vazia. Uma cópia bruta foi guardada neste navegador; se tinha personagens, importe seu backup.'), 0);
    return fallback;
  }
}
let chars = sanitizeChars(loadStored(KEY, []));
let diceHistory = arr(loadStored(HKEY, [])).filter(x => typeof x === 'string').slice(0, 50);
let advMode = 'normal';
let editingId = null, sheetTab = 'ficha', currentId = null, createMode = 'guided';
let draftAttrs = { for: 15, des: 14, con: 13, int: 12, sab: 10, car: 8 };
let libType = 'all', libCharId = null, libReturn = 'list', promptLang = 'en', promptCharId = null, libSearch = '';

const PRIMARY = { barbaro: ['for', 'con'], bardo: ['car', 'des'], bruxo: ['car', 'con'], clerigo: ['sab', 'con'], druida: ['sab', 'con'], feiticeiro: ['car', 'con'], guerreiro: ['for', 'con'], ladino: ['des', 'int'], mago: ['int', 'con'], monge: ['des', 'sab'], paladino: ['for', 'car'], patrulheiro: ['des', 'sab'], artifice: ['int', 'con'] };
const CASTERS = ['bardo', 'bruxo', 'clerigo', 'druida', 'feiticeiro', 'mago', 'paladino', 'patrulheiro', 'artifice'];
const CAST_ATTR = { bardo: 'car', bruxo: 'car', clerigo: 'sab', druida: 'sab', feiticeiro: 'car', mago: 'int', paladino: 'car', patrulheiro: 'sab', artifice: 'int' };
const RACE_RESIST = { tiefling: ['Fogo'], aasimar: ['Necrótico', 'Radiante'], yuan: ['Venenoso'], 'yuan-ti': ['Venenoso'], genasi: [], drow: [] };
const CLASS_ICON = {};
DATA.classes.forEach(c => CLASS_ICON[c.id] = c.icon);

function save() { const clean = chars.map(c => { const x = { ...c }; delete x._autoFilled; return x; }); const ok = storageSet(KEY, JSON.stringify(clean)); if (ok) hideStorageWarning(); return ok; }
function saveHistory() { diceHistory = diceHistory.slice(0, 50); return storageSet(HKEY, JSON.stringify(diceHistory)); }

/* ---------- backup: exportar / importar (JSON) ---------- */
function exportBackup() {
  const data = { app: 'dnd-creator', tipo: 'backup-personagens', versao: 1, exportadoEm: new Date().toISOString(), characters: chars.map(c => { const x = { ...c }; delete x._autoFilled; return x; }), diceHistory };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'dnd-creator-backup-' + new Date().toISOString().slice(0, 10) + '.json';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  const st = document.getElementById('backup-status'); if (st) st.textContent = 'Backup exportado com ' + chars.length + ' personagem(ns). Guarde esse arquivo: ele é a sua cópia para outro aparelho/navegador.';
}
function importBackup(input) {
  const f = input.files && input.files[0]; input.value = ''; if (!f) return;
  const r = new FileReader();
  r.onerror = () => alert('Não consegui ler esse arquivo.');
  r.onload = () => {
    let data; try { data = JSON.parse(String(r.result)); } catch (e) { alert('Arquivo inválido: não é um backup JSON do D&D Creator.'); return; }
    const list = Array.isArray(data) ? data : (data && (data.characters || data.personagens || data.chars));
    if (!Array.isArray(list)) { alert('Arquivo inválido: não encontrei a lista de personagens nesse backup. Nada foi alterado.'); return; }
    const imported = sanitizeChars(list);
    if (!imported.length && list.length) { alert('Arquivo inválido: nenhum personagem válido nesse backup. Nada foi alterado.'); return; }
    if (!confirm('Importar ' + imported.length + ' personagem(ns) deste backup?\n\nVocê tem ' + chars.length + ' personagem(ns) salvos neste navegador.')) return;
    const replace = chars.length === 0 || confirm('OK = SUBSTITUIR os personagens atuais pelos do backup.\nCancelar = MESCLAR (manter os atuais e acrescentar os do backup).');
    if (replace) { chars = imported; }
    else { const ids = new Set(chars.map(c => c.id)); imported.forEach(c => { if (ids.has(c.id)) c.id = 'c' + Date.now().toString(36) + Math.floor(Math.random() * 9999); chars.push(c); }); }
    if (data && Array.isArray(data.diceHistory)) { diceHistory = data.diceHistory.filter(x => typeof x === 'string').slice(0, 50); saveHistory(); }
    if (!save()) { alert('Importei na tela, mas não consegui salvar neste navegador (espaço cheio?). Veja o aviso no topo.'); }
    currentId = null; showList();
    const st = document.getElementById('backup-status'); if (st) st.textContent = 'Backup importado: agora são ' + chars.length + ' personagem(ns) salvos neste navegador.';
  };
  r.readAsText(f);
}

/* ---------- rascunho de criação/edição (não perde ao fechar) ---------- */
function readDrafts() { const d = loadStored(DRAFT_KEY, {}); return (d && typeof d === 'object' && !Array.isArray(d)) ? d : {}; }
function writeDrafts(d) { return storageSet(DRAFT_KEY, JSON.stringify(d)); }
function fieldVal(id) { const el = document.getElementById(id); return el ? el.value : ''; }
function saveCreateDraft() {
  if (!document.getElementById('f-name')) return;
  const drafts = readDrafts();
  drafts.create = { mode: createMode, name: fieldVal('f-name'), raceId: fieldVal('f-race'), originId: fieldVal('f-origin'), backgroundId: fieldVal('f-bg'), alignment: fieldVal('f-align'), classId: fieldVal('f-class'), subclass: fieldVal('f-subclass'), story: fieldVal('f-story'), attrs: { ...draftAttrs } };
  writeDrafts(drafts);
}
function restoreCreateDraft() {
  const dr = readDrafts().create; if (!dr) return false;
  const set = (id, v) => { const el = document.getElementById(id); if (el && v != null && v !== '') el.value = v; };
  set('f-name', dr.name); set('f-race', dr.raceId); set('f-origin', dr.originId); set('f-bg', dr.backgroundId); set('f-align', dr.alignment); set('f-class', dr.classId);
  refreshSubclasses(); set('f-subclass', dr.subclass); set('f-story', dr.story);
  if (dr.attrs) DATA.abilityKeys.forEach(k => draftAttrs[k] = Math.round(num(dr.attrs[k], draftAttrs[k], 3, 20)));
  renderAttrInputs(); updateGuides(); updatePortraitPreview();
  const note = document.getElementById('create-mode-note');
  if (note && (dr.name || dr.story)) note.innerHTML += '<p class="small">↩️ Rascunho recuperado deste navegador — continue de onde parou, ou cancele para descartar.</p>';
  return true;
}
function clearCreateDraft() { const drafts = readDrafts(); delete drafts.create; writeDrafts(drafts); }
function saveEditDraft() {
  if (!editingId || !document.getElementById('e-name')) return;
  const drafts = readDrafts();
  const attrs = {}; DATA.abilityKeys.forEach(k => attrs[k] = fieldVal('e-attr-' + k));
  drafts.edit = { id: editingId, name: fieldVal('e-name'), raceId: fieldVal('e-race'), originId: fieldVal('e-origin'), classId: fieldVal('e-class'), subclass: fieldVal('e-subclass'), backgroundId: fieldVal('e-bg'), alignment: fieldVal('e-align'), story: fieldVal('e-story'), attrs };
  writeDrafts(drafts);
}
function restoreEditDraft(id) {
  const dr = readDrafts().edit; if (!dr || dr.id !== id) return;
  const set = (elId, v) => { const el = document.getElementById(elId); if (el && v != null && v !== '') el.value = v; };
  set('e-name', dr.name); set('e-race', dr.raceId); set('e-origin', dr.originId); set('e-class', dr.classId);
  const cls = findClass(fieldVal('e-class')); const sel = document.getElementById('e-subclass');
  if (sel) sel.innerHTML = cls.subclasses.map(s => `<option value="${esc(s.name)}">${esc(s.name)}</option>`).join('');
  set('e-subclass', dr.subclass); set('e-bg', dr.backgroundId); set('e-align', dr.alignment); set('e-story', dr.story);
  if (dr.attrs) DATA.abilityKeys.forEach(k => set('e-attr-' + k, dr.attrs[k]));
}
function clearEditDraft() { const drafts = readDrafts(); delete drafts.edit; writeDrafts(drafts); }
document.addEventListener('input', e => { const id = e.target && e.target.id || ''; if (id.startsWith('f-')) saveCreateDraft(); else if (id.startsWith('e-')) saveEditDraft(); });
document.addEventListener('change', e => { const id = e.target && e.target.id || ''; if (id.startsWith('f-')) saveCreateDraft(); else if (id.startsWith('e-') && id !== 'e-image-file') saveEditDraft(); });
window.addEventListener('beforeunload', () => { save(); saveHistory(); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { save(); saveHistory(); } });
window.addEventListener('storage', e => {
  if (e.key === KEY) { chars = sanitizeChars(loadStored(KEY, [])); if (currentId && getChar(currentId)) renderSheet(); else renderList(); }
  if (e.key === HKEY) { diceHistory = arr(loadStored(HKEY, [])).filter(x => typeof x === 'string').slice(0, 50); renderHistory(); }
});
function findRace(id) { return DATA.races.find(r => r.id === id) || DATA.races[0]; }
function findClass(id) { return DATA.classes.find(c => c.id === id) || DATA.classes[0]; }
function findBg(id) { return DATA.backgrounds.find(b => b.id === id) || DATA.backgrounds[0]; }
function findOrigin(id) { return DATA.origins.find(o => o.id === id) || DATA.origins[0]; }
function findAlign(id) { return DATA.alignments.find(a => a.id === id) || DATA.alignments[0]; }
function profBonus(level) { return 2 + Math.floor((level - 1) / 4); }
function moodOf(c) { return (c.alignment || '').endsWith('M') ? 'evil' : (c.alignment || '').endsWith('B') ? 'good' : ''; }
function spellName(s) { return typeof s === 'string' ? s : (s && s.name) || ''; }
function itemName(it) { return typeof it === 'string' ? it : (it && it.name) || ''; }

/* ---------- catálogo ---------- */
function findSpell(name) { const n = norm(name); return CATALOG.spells.find(s => norm(s.n) === n) || null; }
function findEquip(name) { const n = norm(name); return CATALOG.equipment.find(s => norm(s.n) === n) || null; }
function findMagic(name) { const n = norm(name); return CATALOG.magicItems.find(s => norm(s.n) === n) || null; }
function findCatalogItem(name) { return findEquip(name) || findMagic(name) || null; }

/* ---------- motor de regras ---------- */
const SPELL_EFFECTS = {
  'Bênção': [{ k: 'bless', v: 1 }], 'Armadura Arcana': [{ k: 'acSet', v: 13 }], 'Escudo da Fé': [{ k: 'acBonus', v: 2 }],
  'Auxílio': [{ k: 'maxHpBonus', v: 5 }], 'Heroísmo': [{ k: 'tempHp', v: 5 }], 'Pele de Pedra': [{ k: 'resistance', v: 'Cortante' }, { k: 'resistance', v: 'Perfurante' }, { k: 'resistance', v: 'Concussão' }],
  'Voo': [{ k: 'speedBonus', v: 9 }], 'Acelerar': [{ k: 'acBonus', v: 2 }, { k: 'speedBonus', v: 9 }],
};
function collectEffects(c) {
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
function computeDerived(c) {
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
function skillTotal(c, name, der) { return der ? der.skills[name] : 0; }

/* ---------- retrato (imagem limpa) ---------- */
function portraitHTML(c, big) {
  const cls = findClass(c.classId), race = findRace(c.raceId);
  if (c.image) return `<div class="portrait"><div class="pimg"><img src="${c.image}" alt="Retrato de ${esc(c.name)}"></div><div class="pname">${esc(c.name || 'Sem nome')}</div><div class="psub">${esc(race.name)} ${esc(cls.name)} · ${esc(c.subclass || '')}</div></div>`;
  return `<div class="portrait ${moodOf(c)}"><div class="face">${cls.icon}</div><div class="pname">${esc(c.name || 'Sem nome')}</div><div class="psub">${esc(race.name)} ${esc(cls.name)} · ${esc(c.subclass || '')}</div></div>`;
}
function thumbHTML(c) {
  const cls = findClass(c.classId);
  const img = c.image ? `<img src="${c.image}" alt="">` : cls.icon;
  return `<div class="thumb ${moodOf(c)}">${img}<span class="lv">Nv ${c.level}</span></div>`;
}
function buildImagePrompt(c, lang) {
  const race = findRace(c.raceId), cls = findClass(c.classId), org = findOrigin(c.originId), bg = findBg(c.backgroundId), al = findAlign(c.alignment);
  const evil = (c.alignment || '').endsWith('M'), good = (c.alignment || '').endsWith('B');
  const mood = evil ? 'dark, sinister, shadowy, red rim light' : good ? 'bright, heroic, warm golden light' : 'moody, adventurous, cinematic light';
  if (lang === 'pt') return `Retrato de personagem de fantasia D&D: ${c.name}, ${race.name} ${cls.name} (${c.subclass || 'sem subclasse'}), antecedente ${bg.name}, origem ${org.name}, tendência ${al.name}. Estilo de livro de fantasia, pintura digital detalhada, meio corpo, ${evil ? 'sombrio e ameaçador' : good ? 'heroico e luminoso' : 'aventureiro'}, ${mood}.`;
  return `Fantasy D&D character portrait: ${c.name}, a ${race.name} ${cls.name} (${c.subclass || 'no subclass'}), ${bg.name} background, from ${org.name}, ${al.name} alignment. Fantasy book style, detailed digital painting, half-body portrait, ${mood}, cinematic lighting, high detail.`;
}

/* ---------- navegação ---------- */
function show(id) { ['view-list', 'view-create-choice', 'view-create', 'view-edit', 'view-library', 'view-sheet', 'view-prompt'].forEach(v => { const el = document.getElementById(v); if (el) el.classList.toggle('hidden', v !== id); }); }
function showList() { currentId = null; show('view-list'); renderList(); }
function showCreateChoice() { show('view-create-choice'); }
function showCreate(mode) { editingId = null; createMode = mode || 'guided'; show('view-create'); $('#create-title').textContent = createMode === 'direct' ? 'Criar personagem' : 'Criar meu primeiro personagem'; $('#create-mode-note').innerHTML = createMode === 'direct' ? '<p class="small">Modo direto: sem explicações de iniciante, só os campos e os dados.</p>' : '<p class="guide"><b>Novo no D&amp;D? Comece por aqui.</b> Cada escolha abaixo tem um cartão explicando o que é, o que você ganha e como é jogar.</p>'; gotoStep(1); restoreCreateDraft(); updatePortraitPreview(); }

/* ---------- lista ---------- */
function renderList() {
  const list = $('#party-list');
  $('#party-empty').classList.toggle('hidden', chars.length > 0);
  list.innerHTML = chars.map(c => {
    const cls = findClass(c.classId); const der = computeDerived(c);
    const pct = Math.max(0, Math.min(100, Math.round(100 * (c.hp ?? 0) / Math.max(1, der.maxHp))));
    return `<div class="card charcard" onclick="openSheet('${c.id}')">
      <div class="row">${thumbHTML(c)}
        <div style="flex:1;min-width:0">
          <b>${esc(c.name)}</b> <span class="badge">Nv ${c.level}</span><br>
          <span class="small">${esc(findRace(c.raceId).name)} ${esc(cls.name)} · ${esc(c.subclass || '')}</span><br>
          <span class="small">PV ${c.hp}/${der.maxHp} · CA ${der.ac} · XP ${c.xp}</span>
          <div class="hpbar ${pct < 30 ? 'low' : ''}"><i style="width:${pct}%"></i></div>
        </div>
      </div>
      <div class="btnrow">
        <button class="btn small" onclick="event.stopPropagation();openSheet('${c.id}')">Abrir ficha</button>
        <button class="btn ghost small" onclick="event.stopPropagation();duplicateChar('${c.id}')">Duplicar</button>
        <button class="btn ghost small" onclick="event.stopPropagation();deleteChar('${c.id}')">Excluir</button>
      </div>
    </div>`;
  }).join('');
}

/* ---------- criação ---------- */
function fillSelect(el, items, val) { el.innerHTML = items.map(i => `<option value="${i.id}" ${i.id === val ? 'selected' : ''}>${esc(i.name)}</option>`).join(''); }
function initCreate() {
  fillSelect($('#f-race'), DATA.races, 'humano'); fillSelect($('#f-origin'), DATA.origins, 'vilarejo');
  fillSelect($('#f-bg'), DATA.backgrounds, 'heroi'); fillSelect($('#f-align'), DATA.alignments, 'NB');
  fillSelect($('#f-class'), DATA.classes, 'guerreiro'); refreshSubclasses();
  ['f-race', 'f-origin', 'f-bg', 'f-align', 'f-class', 'f-subclass'].forEach(id => { document.getElementById(id).addEventListener('change', () => { updateGuides(); updatePortraitPreview(); }); });
  document.getElementById('f-class').addEventListener('change', refreshSubclasses);
  renderAttrInputs(); updateGuides();
}
function refreshSubclasses() {
  const cls = findClass($('#f-class').value); const sel = $('#f-subclass');
  sel.innerHTML = cls.subclasses.map(s => `<option value="${esc(s.name)}">${esc(s.name)}</option>`).join('');
  const sub = cls.subclasses[0];
  $('#subclass-note').textContent = sub ? `Desbloqueia no nível ${sub.unlock}. Antes disso, você joga com a classe base — sem problema para iniciantes.` : '';
}
function guideHTML(title, desc, play, extra) { return `<b>${esc(title)}</b> — ${esc(desc)}<br><span class="small">Como é jogar: ${esc(play)}</span>${extra || ''}`; }
function updateGuides() {
  const showGuides = createMode === 'guided';
  const set = (id, html) => { const el = $(id); if (el) el.innerHTML = showGuides ? html : ''; };
  const race = findRace($('#f-race').value);
  set('#guide-race', guideHTML(race.name, race.desc, race.play, `<br>${race.traits.map(t => `<span class="tag">${esc(t)}</span>`).join('')}<br><span class="small">Bônus: ${esc(race.bonus)} · Deslocamento: ${race.speed} m · Tamanho: ${race.size}</span>`));
  const org = findOrigin($('#f-origin').value); set('#guide-origin', guideHTML(org.name, org.desc, org.play));
  const bg = findBg($('#f-bg').value); set('#guide-bg', guideHTML(bg.name, bg.desc, bg.play, `<br><span class="small">Perícias: ${bg.skills.join(', ')} · Equipamento inicial: ${esc(bg.gear)}</span>`));
  const al = findAlign($('#f-align').value); set('#guide-align', guideHTML(al.name, al.desc, al.play));
  const cls = findClass($('#f-class').value); set('#guide-class', guideHTML(cls.name, cls.desc, cls.play, `<br><span class="small">Dado de vida: d${cls.die} · Atributo principal: ${esc(cls.primary)} · Salvaguardas: ${cls.saves.join(', ')}</span>`));
  const sub = cls.subclasses.find(s => s.name === $('#f-subclass').value) || cls.subclasses[0];
  if (sub) set('#guide-subclass', guideHTML(sub.name, sub.desc, 'É o seu estilo dentro da classe.', `<br><span class="small">Desbloqueia no nível ${sub.unlock}.</span>`));
}
function gotoStep(n) {
  [1, 2, 3].forEach(i => { document.getElementById('create-step-' + i).classList.toggle('hidden', i !== n); document.getElementById('step-' + i).classList.toggle('on', i === n); });
  $('#create-progress').style.width = (n * 33) + '%'; $('#create-progress-text').textContent = 'Passo ' + n + ' de 3';
  if (n === 2) refreshSubclasses(); if (n === 3) updatePortraitPreview(); updateGuides();
}
function draftChar() { return { name: $('#f-name').value.trim(), raceId: $('#f-race').value, originId: $('#f-origin').value, backgroundId: $('#f-bg').value, alignment: $('#f-align').value, classId: $('#f-class').value, subclass: $('#f-subclass').value, level: 1 }; }
function updatePortraitPreview() { const el = $('#portrait-preview'); if (el) el.innerHTML = portraitHTML(draftChar()); }
function suggestName() { $('#f-name').value = pick(findRace($('#f-race').value).names); updatePortraitPreview(); saveCreateDraft(); }
function suggestHook() { $('#f-story').value = pick(DATA.storyHooks); saveCreateDraft(); }
function renderAttrInputs() {
  $('#attr-inputs').innerHTML = DATA.abilityKeys.map((k, i) => `<div class="attr"><b>${DATA.abilities[i]}</b><div class="mod" id="mod-${k}">${modStr(draftAttrs[k])}</div><input type="number" min="3" max="20" value="${draftAttrs[k]}" onchange="setAttr('${k}',this.value)"><button class="btn ghost rollbtn" onclick="rollOneAttr('${k}')">🎲 4d6</button></div>`).join('');
}
function setAttr(k, v) { draftAttrs[k] = Math.max(3, Math.min(20, parseInt(v) || 10)); renderAttrInputs();  saveCreateDraft(); }
function rollOneAttr(k) { draftAttrs[k] = roll4d6(); renderAttrInputs();  saveCreateDraft(); }
function applyStandardArray() { const vals = [15, 14, 13, 12, 10, 8]; const order = PRIMARY[$('#f-class').value] || ['for', 'des']; const keys = [...order, ...DATA.abilityKeys.filter(k => !order.includes(k))]; keys.forEach((k, i) => draftAttrs[k] = vals[i]); renderAttrInputs(); saveCreateDraft(); }
function rollAttributes() { const rolls = [roll4d6(), roll4d6(), roll4d6(), roll4d6(), roll4d6(), roll4d6()].sort((a, b) => b - a); const order = PRIMARY[$('#f-class').value] || ['for', 'des']; const keys = [...order, ...DATA.abilityKeys.filter(k => !order.includes(k))]; keys.forEach((k, i) => draftAttrs[k] = rolls[i]); renderAttrInputs(); saveCreateDraft(); }
function pickSkillsForClass(classId) { const pool = { barbaro: ['Atletismo', 'Intimidação', 'Percepção'], bardo: ['Atuação', 'Persuasão', 'Acrobacia'], bruxo: ['Arcana', 'Enganação', 'Intimidação'], clerigo: ['Religião', 'Medicina', 'Intuição'], druida: ['Natureza', 'Sobrevivência', 'Medicina'], feiticeiro: ['Arcana', 'Enganação', 'Intimidação'], guerreiro: ['Atletismo', 'Intimidação', 'Percepção'], ladino: ['Furtividade', 'Acrobacia', 'Prestidigitação'], mago: ['Arcana', 'História', 'Investigação'], monge: ['Acrobacia', 'Furtividade', 'Religião'], paladino: ['Intimidação', 'Religião', 'Persuasão'], patrulheiro: ['Percepção', 'Sobrevivência', 'Furtividade'], artifice: ['Arcana', 'Investigação', 'História'] }; return (pool[classId] || ['Percepção', 'Atletismo']).slice(0, 2); }
function buildCharacter(base) {
  const cls = findClass(base.classId); const conMod = mod(base.attrs.con);
  const maxHp = Math.max(1, cls.die + conMod);
  const isCaster = CASTERS.includes(base.classId); const bg = findBg(base.backgroundId);
  const weapon = base.classId === 'mago' || base.classId === 'feiticeiro' ? 'Cajado' : base.classId === 'patrulheiro' ? 'Arco longo' : base.classId === 'ladino' ? 'Adaga' : 'Espada longa';
  const skills = {}; DATA.skills.forEach(s => skills[s.name] = { prof: false, exp: false });
  [...bg.skills, ...pickSkillsForClass(base.classId)].forEach(n => { if (skills[n]) skills[n].prof = true; });
  const spells = isCaster ? (DATA.spellsByClass[base.classId] || []).map(nm => { const cat = findSpell(nm); return cat ? { name: cat.n, desc: cat.desc, lv: cat.lv, school: cat.school, range: cat.range, dur: cat.dur, comp: cat.comp, conc: cat.conc, dmg: cat.dmg, type: cat.type } : { name: nm, desc: '' }; }) : [];
  const wcat = findEquip(weapon);
  return { id: 'c' + Date.now().toString(36) + Math.floor(Math.random() * 999), name: base.name || 'Herói sem nome', raceId: base.raceId, originId: base.originId, classId: base.classId, subclass: base.subclass, backgroundId: base.backgroundId, alignment: base.alignment, level: 1, xp: 0, attrs: { ...base.attrs }, hp: maxHp, maxHp, baseMaxHp: maxHp, tempHp: 0, ac: 0, skills, saves: cls.saves, attacks: [{ name: weapon, bonus: 0, damage: wcat ? wcat.dmg : '1d8', mod: weapon === 'Arco longo' ? 'des' : 'for', type: wcat ? wcat.type : 'Cortante' }], spells, slots: isCaster ? { total: 2, used: 0 } : { total: 0, used: 0 }, dc: 0, items: [{ name: weapon, qty: 1, weight: wcat ? wcat.weight : 1.5, equipped: true, desc: wcat ? wcat.desc : '' }, { name: 'Mochila de aventureiro', qty: 1, weight: 2, equipped: false, desc: 'Mochila com o essencial: cantil, rações, corda, tochas, saco de dormir e kit básico.' }], coins: { ouro: 10 + d(20), prata: d(20), cobre: d(20) }, story: base.story || '', deathSaves: { ok: 0, fail: 0 }, conditions: [], exhaustion: 0, activeSpells: [], manualEffects: [], image: null, concentrating: null };
}
function saveCharacter() {
  const base = draftChar(); if (!base.name) { alert('Dê um nome ao personagem — ou use “Sugerir nome pela raça”.'); return; }
  base.attrs = { ...draftAttrs }; base.story = $('#f-story').value.trim();
  chars.push(buildCharacter(base)); if (save()) clearCreateDraft(); showList();
}
function deleteChar(id) { if (confirm('Excluir este personagem?')) { chars = chars.filter(c => c.id !== id); save(); renderList(); if (currentId === id) showList(); } }
function duplicateChar(id) { const c = chars.find(x => x.id === id); if (!c) return; const copy = JSON.parse(JSON.stringify(c)); copy.id = 'c' + Date.now().toString(36); copy.name = c.name + ' (cópia)'; chars.push(copy); save(); renderList(); }
/* aleatório — só na criação, preenche o rascunho para revisar e salvar */
function randomCharacter() {
  const race = pick(DATA.races), cls = pick(DATA.classes), sub = pick(cls.subclasses);
  const rolls = [roll4d6(), roll4d6(), roll4d6(), roll4d6(), roll4d6(), roll4d6()].sort((a, b) => b - a);
  const order = PRIMARY[cls.id] || ['for', 'des']; const keys = [...order, ...DATA.abilityKeys.filter(k => !order.includes(k))];
  keys.forEach((k, i) => draftAttrs[k] = rolls[i]);
  $('#f-name').value = pick(race.names); $('#f-race').value = race.id; $('#f-origin').value = pick(DATA.origins).id;
  $('#f-bg').value = pick(DATA.backgrounds).id; $('#f-align').value = pick(DATA.alignments).id; $('#f-class').value = cls.id;
  refreshSubclasses(); $('#f-subclass').value = sub.name; $('#f-story').value = pick(DATA.storyHooks);
  renderAttrInputs(); updateGuides(); saveCreateDraft(); gotoStep(3); updatePortraitPreview();
  alert(`Herói sorteado: ${$('#f-name').value}, ${race.name} ${cls.name} (${sub.name})! Revise e toque em “Salvar personagem”.`);
}

/* ---------- edição (sem aleatório, sem conjunto padrão, sem 4d6) ---------- */
function editChar(id) {
  const c = chars.find(x => x.id === id); if (!c) return;
  editingId = id; show('view-edit');
  fillSelect($('#e-race'), DATA.races, c.raceId); fillSelect($('#e-origin'), DATA.origins, c.originId);
  fillSelect($('#e-bg'), DATA.backgrounds, c.backgroundId); fillSelect($('#e-align'), DATA.alignments, c.alignment);
  fillSelect($('#e-class'), DATA.classes, c.classId);
  const cls = findClass(c.classId); $('#e-subclass').innerHTML = cls.subclasses.map(s => `<option value="${esc(s.name)}" ${s.name === c.subclass ? 'selected' : ''}>${esc(s.name)}</option>`).join('');
  document.getElementById('e-class').onchange = () => { const cl = findClass($('#e-class').value); $('#e-subclass').innerHTML = cl.subclasses.map(s => `<option value="${esc(s.name)}">${esc(s.name)}</option>`).join(''); };
  $('#e-name').value = c.name; $('#e-story').value = c.story || '';
  $('#edit-attr-inputs').innerHTML = DATA.abilityKeys.map((k, i) => `<div class="attr"><b>${DATA.abilities[i]}</b><div class="mod">${modStr(c.attrs[k])}</div><input type="number" min="3" max="20" value="${c.attrs[k]}" id="e-attr-${k}"></div>`).join('');
  $('#edit-portrait-preview').innerHTML = portraitHTML(c); restoreEditDraft(id);
}
function saveEdit() {
  const c = chars.find(x => x.id === editingId); if (!c) return;
  c.name = $('#e-name').value.trim() || c.name; c.raceId = $('#e-race').value; c.originId = $('#e-origin').value;
  c.classId = $('#e-class').value; c.subclass = $('#e-subclass').value; c.backgroundId = $('#e-bg').value; c.alignment = $('#e-align').value;
  DATA.abilityKeys.forEach(k => { const v = parseInt(document.getElementById('e-attr-' + k).value, 10); if (!isNaN(v)) c.attrs[k] = Math.max(3, Math.min(20, v)); });
  c.story = $('#e-story').value; if (save()) clearEditDraft(); editingId = null; openSheet(c.id);
}
function cancelEdit() { clearEditDraft(); editingId = null; if (currentId) openSheet(currentId); else showList(); }
function uploadCustomImage(input) {
  const f = input.files && input.files[0]; input.value = ''; if (!f) return;
  if (!/^image\/(png|jpeg|webp)$/.test(f.type)) { alert('Envie um arquivo JPG, PNG ou WebP.'); return; }
  if (f.size > 20000000) { alert('Imagem muito grande (máx. 20 MB). Escolha uma foto menor.'); return; }
  const url = URL.createObjectURL(f);
  const img = new Image();
  img.onerror = () => { URL.revokeObjectURL(url); alert('Não consegui ler essa imagem. Tente outro arquivo JPG, PNG ou WebP.'); };
  img.onload = () => {
    URL.revokeObjectURL(url);
    // Reduz/comprime antes de salvar: foto de celular em tamanho cheio estoura
    // o espaço do navegador (~5 MB por site) e derruba o salvamento.
    let maxDim = 800, quality = 0.82, dataUrl = '';
    for (let attempt = 0; attempt < 5; attempt++) {
      const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      dataUrl = canvas.toDataURL('image/jpeg', quality);
      if (dataUrl.length <= 450000) break;
      maxDim = Math.round(maxDim * 0.75); quality = Math.max(0.55, quality - 0.1);
    }
    const c = chars.find(x => x.id === editingId); if (!c) return;
    const previous = c.image; c.image = dataUrl;
    if (!save()) { c.image = previous; alert('A imagem foi reduzida, mas ainda não coube no espaço deste navegador. Exporte um backup e remova imagens/personagens antigos, depois tente de novo.'); }
    const prev = document.getElementById('edit-portrait-preview'); if (prev) prev.innerHTML = portraitHTML(c);
  };
  img.src = url;
}
function removeCustomImage() { const c = chars.find(x => x.id === editingId); if (c) { c.image = null; save(); $('#edit-portrait-preview').innerHTML = portraitHTML(c); } }

/* ---------- prompt de imagem (só mostra o prompt, não gera) ---------- */
function showImagePrompt() { const c = chars.find(x => x.id === editingId) || chars.find(x => x.id === currentId); if (!c) return; promptCharId = c.id; promptLang = 'en'; $('#prompt-text').value = buildImagePrompt(c, 'en'); $('#prompt-status').textContent = ''; show('view-prompt'); }
function setPromptLang(l) { promptLang = l; const c = chars.find(x => x.id === promptCharId); if (c) $('#prompt-text').value = buildImagePrompt(c, l); }
function copyPrompt() { const t = $('#prompt-text'); t.select(); try { document.execCommand('copy'); } catch (e) {} if (navigator.clipboard) navigator.clipboard.writeText(t.value).catch(() => {}); $('#prompt-status').textContent = 'Prompt copiado! Cole no gerador de imagens da sua escolha.'; }
function closePrompt() { if (editingId) { show('view-edit'); } else if (currentId) { openSheet(currentId); } else showList(); }

/* ---------- biblioteca SRD (local) ---------- */
function openLibrary(charId, ret) { libCharId = charId; libReturn = ret || (charId ? 'sheet' : 'list'); libType = 'all'; show('view-library'); $('#library-context').textContent = charId ? 'Adicionando à ficha de ' + (chars.find(x => x.id === charId) || {}).name + '. Toque num item para ver a descrição e adicionar.' : 'Busca local e instantânea, em português, sem internet. Abra um personagem e use “Adicionar da biblioteca” na ficha para adicionar à ficha dele.'; renderLibrary(); }
function closeLibrary() { $('#lib-manual').classList.add('hidden'); if (libReturn === 'sheet' && currentId) openSheet(currentId); else showList(); }
function setLibType(t) { libType = t; document.querySelectorAll('#lib-type-row button').forEach(b => { b.className = 'btn small' + (b.dataset.type === t ? '' : ' ghost'); }); renderLibrary(); }
function libAll() {
  const out = [];
  CATALOG.spells.forEach(s => out.push({ kind: 'spell', name: s.n, sub: `Magia · ${s.lv === 0 ? 'Truque' : s.lv + 'º círculo'} · ${s.school}`, desc: s.desc, data: s }));
  CATALOG.equipment.forEach(s => out.push({ kind: 'equip', name: s.n, sub: `${s.cat} · ${s.price || ''} · ${s.weight != null ? s.weight + ' kg' : ''}`, desc: s.desc, data: s }));
  CATALOG.magicItems.forEach(s => out.push({ kind: 'magic', name: s.n, sub: `Item mágico · ${s.rar} · ${s.type}`, desc: s.desc, data: s }));
  return out;
}
function renderLibrary() {
  const q = norm(($('#lib-search').value || ''));
  const lv = $('#lib-level').value;
  let items = libAll().filter(it => libType === 'all' || it.kind === libType);
  if (lv !== '' && libType !== 'equip' && libType !== 'magic') items = items.filter(it => it.kind !== 'spell' || String(it.data.lv) === lv);
  if (q) items = items.filter(it => norm(it.name).includes(q) || norm(it.desc).includes(q) || norm(it.sub).includes(q));
  const el = $('#lib-results');
  el.innerHTML = `<p class="small">${items.length} resultado(s) — Biblioteca SRD embutida: ${CATALOG.spells.length} magias, ${CATALOG.equipment.length} equipamentos, ${CATALOG.magicItems.length} itens mágicos (subconjunto representativo do SRD: 319 / 237 / 362).</p>` + items.slice(0, 80).map(it => {
    const d = it.data; const extra = it.kind === 'spell' ? `<span class="small">Alcance: ${esc(d.range || '')} · Duração: ${esc(d.dur || '')} · Componentes: ${esc(d.comp || '')}${d.conc ? ' · Concentração' : ''}${d.dmg ? ' · Dano: ' + esc(d.dmg) + ' ' + esc(d.type || '') : ''}</span>` : it.kind === 'equip' ? `<span class="small">${d.dmg ? 'Dano: ' + esc(d.dmg) + ' ' + esc(d.type || '') + ' · ' : ''}${d.ac ? 'CA ' + d.ac + ' · ' : ''}Preço: ${esc(d.price || '')} · Peso: ${d.weight} kg</span>` : `<span class="small">Raridade: ${esc(d.rar)} · ${esc(d.type)}</span>`;
    return `<div class="libitem"><h4>${esc(it.name)}</h4><p class="small">${esc(it.sub)}</p><p>${esc(it.desc)}</p>${extra}<div class="btnrow"><button class="btn small" onclick="addFromLibrary('${it.kind}','${esc(it.name.replace(/'/g, ''))}')">＋ Adicionar à ficha</button></div></div>`;
  }).join('') || '<p class="muted">Nada encontrado. Tente outro termo — ou crie manualmente pelo botão abaixo.</p>';
}
function addFromLibrary(kind, name) {
  let target = chars.find(x => x.id === libCharId) || chars.find(x => x.id === currentId);
  if (!target) { if (chars.length === 1) target = chars[0]; else { alert('Abra um personagem primeiro e use “Adicionar da biblioteca” na ficha dele.'); return; } }
  if (kind === 'spell') { const cat = findSpell(name); if (!cat) return; if (target.spells.some(s => spellName(s) === cat.n)) { alert('Essa magia já está no grimório.'); return; } target.spells.push({ name: cat.n, desc: cat.desc, lv: cat.lv, school: cat.school, range: cat.range, dur: cat.dur, comp: cat.comp, conc: cat.conc, dmg: cat.dmg, type: cat.type }); }
  else { const cat = findCatalogItem(name); if (!cat) return; if (target.items.some(it => itemName(it) === cat.n)) { alert('Esse item já está na mochila.'); return; } target.items.push({ name: cat.n, qty: 1, weight: cat.weight || 0, desc: cat.desc, effect: cat.effect || [], equipped: cat.cat === 'Armadura' ? true : false, attuned: false, requiresAttunement: (cat.effect && cat.effect.length > 0 && cat.rar && cat.rar !== 'Comum' && cat.rar !== 'Incomum') ? true : (cat.type === 'Maravilhoso' || cat.type === 'Anel') }); }
  save(); alert(name + ' adicionado(a) à ficha de ' + target.name + '!');
}
function showManualCreate() { $('#lib-manual').classList.remove('hidden'); $('#manual-note').textContent = ''; }
function saveManual() {
  const kind = $('#m-kind').value, name = $('#m-name').value.trim(), desc = $('#m-desc').value.trim(), extra = $('#m-extra').value.trim();
  if (!name) { alert('Dê um nome.'); return; }
  let target = chars.find(x => x.id === libCharId) || chars.find(x => x.id === currentId) || chars[0];
  if (!target) { alert('Crie um personagem primeiro.'); return; }
  if (kind === 'spell') { const cat = findSpell(name); if (cat && !desc) { target.spells.push({ name: cat.n, desc: cat.desc, lv: cat.lv, school: cat.school, range: cat.range, dur: cat.dur, comp: cat.comp, conc: cat.conc, dmg: cat.dmg, type: cat.type }); } else target.spells.push({ name, desc: desc || 'Sem descrição na biblioteca SRD (homebrew).', lv: parseInt(extra) || 1, school: '—', range: '', dur: '', comp: '', conc: false }); }
  else { const cat = findCatalogItem(name); target.items.push({ name, qty: 1, weight: 0.5, desc: desc || (cat ? cat.desc : 'Sem descrição na biblioteca SRD (homebrew).'), effect: cat ? cat.effect : [], equipped: false, attuned: false }); }
  save(); $('#manual-note').textContent = name + ' salvo na ficha de ' + target.name + '.';
  $('#m-name').value = ''; $('#m-desc').value = ''; $('#m-extra').value = '';
}

/* ---------- preenchimento automático ---------- */
function autoFillCharacter(c) {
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
  if (n > 0) save();
  return n;
}

/* ---------- ficha ---------- */
function getChar(id) { return chars.find(c => c.id === id); }
function openSheet(id) { currentId = id; sheetTab = 'ficha'; const c = getChar(id); if (c) { const n = autoFillCharacter(c); c._autoFilled = n; } show('view-sheet'); renderSheet(); }
function setTab(t) { sheetTab = t; renderSheet(); }
function d20Roll(der, kind) {
  let adv = advMode;
  if (der) { if (kind === 'attack' && der.attAdv && !der.attDis) adv = 'vantagem'; if (kind === 'attack' && der.attDis && !der.attAdv) adv = 'desvantagem'; if (kind === 'check' && der.checkDis) adv = 'desvantagem'; }
  if (adv === 'normal') return { total: d(20), label: '' };
  const a = d(20), b = d(20);
  return adv === 'vantagem' ? { total: Math.max(a, b), label: `vantagem (${a}, ${b})` } : { total: Math.min(a, b), label: `desvantagem (${a}, ${b})` };
}
function renderSheet() {
  const c = getChar(currentId); if (!c) { showList(); return; }
  const cls = findClass(c.classId), race = findRace(c.raceId), der = computeDerived(c);
  const hpPct = Math.max(0, Math.min(100, Math.round(100 * c.hp / Math.max(1, der.maxHp))));
  const xpNext = [0, 300, 900, 2700, 6500, 14000, 23000, 34000, 48000, 64000, 85000, 100000, 120000, 140000, 165000, 195000, 225000, 265000, 305000, 355000][c.level] || 355000;
  const xpPct = Math.max(0, Math.min(100, Math.round(100 * c.xp / Math.max(1, xpNext))));
  const tabs = [['ficha', 'Ficha'], ['ataques', 'Ataques'], ['dados', 'Dados'], ['mochila', 'Mochila'], ['historia', 'História']].map(([k, l]) => `<button class="${sheetTab === k ? 'on' : ''}" onclick="setTab('${k}')">${l}</button>`).join('');
  const notice = c._autoFilled ? `<div class="guide">✅ ${c._autoFilled} descrição(ões) carregada(s) automaticamente da biblioteca.</div>` : '';
  const warns = der.warnings.map(w => `<div class="guide">⚠️ ${esc(w)}</div>`).join('');
  let body = '';
  if (sheetTab === 'ficha') {
    body = `
    ${notice}${warns}
    <div class="card"><h2>PV · Nível · XP</h2>
      <p><b>PV:</b> ${c.hp} / ${der.maxHp} ${c.tempHp ? `(+${c.tempHp} temporários)` : ''} · <b>Nível:</b> ${c.level}</p>
      <div class="hpbar ${hpPct < 30 ? 'low' : ''}"><i style="width:${hpPct}%"></i></div>
      <p class="small">XP ${c.xp} / ${xpNext} para o nível ${c.level + 1}</p>
      <div class="hpbar"><i style="width:${xpPct}%;background:var(--gold)"></i></div>
      <div class="btnrow">
        <button class="btn ghost small" onclick="rest('${currentId}','curto')">☕ Descanso curto</button>
        <button class="btn ghost small" onclick="rest('${currentId}','longo')">🌙 Descanso longo</button>
        <button class="btn ghost small" onclick="addXp('${currentId}')">+100 XP</button>
        <button class="btn gold small" onclick="levelUp('${currentId}')">⬆ Subir de nível</button>
      </div>
      <p><b>Bônus de proficiência:</b> +${der.pb} · <b>Percepção passiva:</b> ${der.passive['Percepção']} · <b>Investigação passiva:</b> ${der.passive['Investigação']} · <b>Intuição passiva:</b> ${der.passive['Intuição']}</p>
    </div>
    <div class="card"><h2>Atributos <span class="small">(efetivos — já com raça, itens e magias)</span></h2>
      <div class="attrgrid">${DATA.abilityKeys.map((k, i) => `<div class="attr"><b>${DATA.abilities[i]}</b><div class="mod">${modStr(der.attrs[k])}</div><div>${der.attrs[k]} <span class="small">(base ${c.attrs[k]})</span></div><div class="small">Salvaguarda ${der.saves[k] >= 0 ? '+' : ''}${der.saves[k]}${c.saves.includes(DATA.abilities[i]) ? ' ✓' : ''}</div><button class="btn ghost rollbtn" onclick="rollAbility('${currentId}','${k}')">🎲 Testar</button></div>`).join('')}</div>
    </div>
    <div class="card"><h2>Perícias</h2><p class="muted">Toque em “Rolar”. Proficiência soma +${der.pb}; especialização soma +${der.pb * 2}.</p>
      <div class="skillgrid">${DATA.skills.map(s => { const st = c.skills[s.name] || { prof: false, exp: false }; const total = der.skills[s.name];
        return `<div class="sk"><b>${s.name}</b> <span class="small">(${DATA.abilities[DATA.abilityKeys.indexOf(s.ab)]})</span><br><b>${total >= 0 ? '+' : ''}${total}</b> ${st.exp ? '⭐ Esp.' : st.prof ? '✓ Prof.' : ''}<br><label class="small"><input type="checkbox" ${st.prof ? 'checked' : ''} onchange="toggleSkill('${currentId}','${s.name}','prof',this.checked)"> Prof.</label> <label class="small"><input type="checkbox" ${st.exp ? 'checked' : ''} onchange="toggleSkill('${currentId}','${s.name}','exp',this.checked)"> Esp.</label> <button class="btn ghost small" onclick="rollSkill('${currentId}','${s.name}')">Rolar</button></div>`; }).join('')}</div>
    </div>
    <div class="card"><h2>Condições e exaustão</h2>
      <p class="muted">Toque para ativar/desativar. O motor de regras aplica vantagem/desvantagem e deslocamento automaticamente.</p>
      <div>${DATA.conditions.map(cd => `<button class="btn ${(c.conditions || []).includes(cd.id) ? '' : 'ghost'} small" onclick="toggleCondition('${currentId}','${cd.id}')" title="${esc(cd.desc)}">${cd.name}</button>`).join('')}</div>
      <p><b>Exaustão:</b> nível ${c.exhaustion || 0} <button class="btn ghost small" onclick="setExhaustion('${currentId}',-1)">−</button> <button class="btn ghost small" onclick="setExhaustion('${currentId}',1)">＋</button> <span class="small">1: desvantagem em testes · 2: desloc. metade · 3: desvant. em ataques e salvaguardas · 4: PV máx. metade · 5: desloc. 0 · 6: morte</span></p>
      <details><summary>Efeitos aplicados e avisos</summary><ul>${der.applied.map(a => `<li>${esc(a)}</li>`).join('') || '<li>Nenhum efeito extra.</li>'}</ul>
      <p class="small">Resistências: ${der.resistances.join(', ') || '—'} · Imunidades: ${der.immunities.join(', ') || '—'} · Vulnerabilidades: ${der.vulnerabilities.join(', ') || '—'}</p>
      <h3>Efeito manual</h3><p class="small">Para o que a regra deixa à sua escolha (talento, fúria, tipo de energia, homebrew). Pode ligar a um item ou magia.</p>
      <input type="text" id="me-name" placeholder="Ex.: Fúria (+2 dano)">
      <select id="me-kind"><option value="damageBonus">+ dano em ataques</option><option value="attackBonus">+ acerto</option><option value="acBonus">+ CA</option><option value="attrBonus">+ atributo (use o campo abaixo: for/des/con/int/sab/car)</option><option value="saveBonus">+ salvaguardas</option><option value="speedBonus">+ deslocamento (m)</option><option value="maxHpBonus">+ PV máximo</option></select>
      <input type="text" id="me-val" placeholder="Valor e atributo, ex.: 2 ou for:2">
      <input type="text" id="me-link" placeholder="Ligado a (item ou magia, opcional)">
      <div class="btnrow"><button class="btn small" onclick="addManualEffect('${currentId}')">＋ Adicionar efeito manual</button></div>
      <ul>${(c.manualEffects || []).map((m, i) => `<li>${esc(m.name)} <button class="btn ghost small" onclick="removeManualEffect('${currentId}',${i})">Remover</button></li>`).join('')}</ul></details>
    </div>`;
  } else if (sheetTab === 'ataques') {
    body = `
    <div class="hud"><h2>⚔️ Combate</h2>
      <p><b>CA:</b> ${der.ac} · <b>Iniciativa:</b> ${der.init >= 0 ? '+' : ''}${der.init} <button class="btn gold small" onclick="rollInitiative('${currentId}')">🎲 Rolar iniciativa</button> · <b>Deslocamento:</b> ${der.speed} m</p>
      <p><b>PV:</b> ${c.hp} / ${der.maxHp} ${c.tempHp ? `(+${c.tempHp} temporários)` : ''}</p>
      <div class="hpbar ${hpPct < 30 ? 'low' : ''}"><i style="width:${hpPct}%"></i></div>
      <label for="dmg-amount">Dano / cura (o tipo importa: resistência, imunidade e vulnerabilidade são aplicados)</label>
      <div class="btnrow"><input type="number" id="dmg-amount" value="5" style="flex:1;min-width:80px">
      <select id="dmg-type" style="flex:1;min-width:120px">${DATA.damageTypes.map(t => `<option>${t}</option>`).join('')}</select></div>
      <div class="btnrow">
        <button class="btn" onclick="applyDamage('${currentId}')">⚔️ Aplicar dano</button>
        <button class="btn gold" onclick="applyHeal('${currentId}')">＋ Curar</button>
        <button class="btn ghost" onclick="addTempHp('${currentId}')">＋ PV temp.</button>
      </div>
      <p class="small">Resistências: ${der.resistances.join(', ') || '—'} · Imunidades: ${der.immunities.join(', ') || '—'} · Vulnerabilidades: ${der.vulnerabilities.join(', ') || '—'}</p>
      ${c.concentrating ? `<p><b>Concentração:</b> ${esc(c.concentrating)} <button class="btn ghost small" onclick="endConcentration('${currentId}')">Encerrar</button> <button class="btn ghost small" onclick="rollConcentration('${currentId}')">Testar concentração</button></p>` : '<p class="small">Nenhuma magia de concentração ativa.</p>'}
      <h3>Testes contra a morte</h3>
      <div class="death">
        <span>Sucessos: ${[1, 2, 3].map(i => `<label><input type="checkbox" ${c.deathSaves.ok >= i ? 'checked' : ''} onchange="setDeath('${currentId}','ok',${i})"> ${i}</label>`).join('')}</span>
        <span>Falhas: ${[1, 2, 3].map(i => `<label><input type="checkbox" ${c.deathSaves.fail >= i ? 'checked' : ''} onchange="setDeath('${currentId}','fail',${i})"> ${i}</label>`).join('')}</span>
        <button class="btn ghost small" onclick="rollDeath('${currentId}')">🎲 Rolar teste de morte</button>
      </div>
    </div>
    <div class="hud"><h2>Ataques</h2>
      ${c.attacks.map((a, i) => { const bonus = der.pb + der.mods[a.mod] + der.bonuses.attack + (a.magicBonus || 0); return `<div class="hudcard"><span class="icon">⚔️</span> <b>${esc(a.name)}</b> — acerto ${bonus >= 0 ? '+' : ''}${bonus} · dano ${esc(a.damage)}${der.mods[a.mod] >= 0 ? '+' : ''}${der.mods[a.mod] + der.bonuses.damage}${a.type ? ' ' + esc(a.type) : ''}<br><button class="btn small" onclick="rollAttack('${currentId}',${i})">🎲 Atacar</button></div>`; }).join('')}
      <p class="small">Novos ataques vêm dos itens da mochila: equipe uma arma e ela aparece aqui.</p>
    </div>
    <div class="hud"><h2>✨ Magias</h2>
      <p><b>CD de magia:</b> ${der.dc} · <b>Espaços:</b> ${c.slots.total - c.slots.used} / ${c.slots.total} restantes</p>
      <p>${Array.from({ length: Math.max(0, c.slots.total) }, (_, i) => `<span class="orb ${i < c.slots.used ? 'used' : ''}">${i < c.slots.used ? '✕' : '●'}</span>`).join('')}</p>
      <div class="btnrow"><button class="btn small" onclick="resetSlots('${currentId}')">Recuperar espaços (descanso)</button></div>
      ${c.spells.length ? c.spells.map((s, i) => { const nm = spellName(s); const active = (c.activeSpells || []).includes(nm); return `<div class="hudcard ${active ? 'equipped' : ''}"><b>${esc(nm)}</b> ${active ? '<span class="chip">ATIVA</span>' : ''}<br><span class="small">${esc(typeof s === 'object' ? ((s.lv === 0 ? 'Truque' : s.lv + 'º círculo') + ' · ' + (s.school || '') + ' · ' + (s.range || '') + ' · ' + (s.dur || '')) : '')}</span><p>${esc(typeof s === 'object' ? (s.desc || 'Sem descrição na biblioteca SRD.') : '')}</p><button class="btn small" onclick="castSpell('${currentId}',${i})">${active ? 'Encerrar efeito' : 'Conjurar'}</button></div>`; }).join('') : '<p>Nenhuma magia no grimório.</p>'}
      <div class="btnrow"><button class="btn gold" onclick="openLibrary('${currentId}','sheet')">📖 Adicionar da biblioteca</button></div>
    </div>`;
  } else if (sheetTab === 'dados') {
    body = `<div class="hud"><h2>🎲 Dados</h2>
      <div class="dice">${[4, 6, 8, 10, 12, 20, 100].map(n => `<button onclick="setDiceExpr('1d${n}');rollExprSheet()">d${n}</button>`).join('')}</div>
      <label for="dice-expr-sheet">Expressão (ex.: 2d6+3, 1d20+5)</label>
      <input type="text" id="dice-expr-sheet" value="1d20">
      <div class="btnrow"><button class="btn gold" onclick="rollExprSheet()">Rolar</button><button class="btn ghost" onclick="setAdv('vantagem');renderSheet()">Vantagem</button><button class="btn ghost" onclick="setAdv('desvantagem');renderSheet()">Desvantagem</button><button class="btn ghost" onclick="setAdv('normal');renderSheet()">Normal</button></div>
      <p class="small">Modo atual: <b>${advMode}</b>${der && (der.attAdv || der.attDis || der.checkDis) ? ' · Condições ativas podem impor vantagem/desvantagem nas rolagens.' : ''}</p>
      <div id="dice-result-sheet"></div>
      <h3>Histórico</h3><ul class="history">${diceHistory.slice(0, 20).map(h => `<li>${esc(h)}</li>`).join('') || '<li>Nenhuma rolagem ainda.</li>'}</ul>
      <button class="btn ghost small" onclick="clearHistory();renderSheet()">Limpar histórico</button>
    </div>`;
  } else if (sheetTab === 'mochila') {
    const maxLoad = der.carry;
    body = `<div class="hud"><h2>🎒 Mochila</h2>
      <p><b>Moedas</b> <span class="small">(toque em − / ＋, salva sozinho)</span>:</p>
      ${[['ouro','🪙 ouro'],['prata','🥈 prata'],['cobre','🥉 cobre']].map(([k,l]) => `<p><span class="coin">${l}: <b>${c.coins[k]}</b></span> <button class="btn ghost small" onclick="changeCoin('${currentId}','${k}',-1)">−1</button> <button class="btn ghost small" onclick="changeCoin('${currentId}','${k}',1)">＋1</button> <button class="btn ghost small" onclick="changeCoin('${currentId}','${k}',10)">＋10</button></p>`).join('')}
      <p><b>Carga:</b> ${der.weight.toFixed(1)} kg / ${maxLoad.toFixed(0)} kg ${der.weight > maxLoad ? '⚠️ <b>sobrecarregado!</b>' : ''}</p>
      <div class="hpbar seg">${Array.from({ length: 10 }, (_, i) => `<i style="background:${i < Math.round(10 * der.weight / Math.max(1, maxLoad)) ? (der.weight > maxLoad ? 'var(--red)' : 'var(--gold)') : '#e8d9b5'}"></i>`).join('')}</div>
      <p class="small">Sintonização: ${der.attunedCount} / 3 itens mágicos</p>
      ${c.items.map((it, i) => { const cat = findCatalogItem(it.name); return `<div class="hudcard ${it.equipped ? 'equipped' : ''}"><span class="icon">${cat && cat.cat === 'Armadura' ? '🛡️' : cat && cat.cat === 'Arma' ? '⚔️' : '🎒'}</span> <b>${esc(it.name)}</b> ×${it.qty} · ${(it.weight || 0).toFixed(1)} kg ${it.equipped ? '<span class="chip">EQUIPADO</span>' : ''} ${it.attuned ? '<span class="chip">SINTONIZADO</span>' : ''}<p class="small">${esc(it.desc || 'Sem descrição na biblioteca SRD.')}</p><div class="btnrow"><button class="btn small" onclick="toggleItemEquip('${currentId}',${i})">${it.equipped ? 'Desequipar' : 'Equipar'}</button>${it.requiresAttunement || (cat && cat.effect && cat.effect.length) ? `<button class="btn ghost small" onclick="toggleItemAttune('${currentId}',${i})">${it.attuned ? 'Quebrar sintonia' : 'Sintonizar'}</button>` : ''}<button class="btn ghost small" onclick="removeItem('${currentId}',${i})">Remover</button></div></div>`; }).join('')}
      <div class="btnrow"><button class="btn gold" onclick="openLibrary('${currentId}','sheet')">📖 Adicionar da biblioteca</button></div>
      <p class="small">Equipar um item aplica o efeito dele na ficha (atributo, CA, resistência...). Itens mágicos exigem sintonização (máx. 3).</p>
    </div>`;
  } else {
    body = `<div class="card"><h2>Entenda seu personagem</h2>
      <div class="guide">${guideHTML(race.name, race.desc, race.play)}</div>
      <div class="guide">${guideHTML(findOrigin(c.originId).name, findOrigin(c.originId).desc, findOrigin(c.originId).play)}</div>
      <div class="guide">${guideHTML(cls.name, cls.desc, cls.play)}</div>
      <div class="guide">${guideHTML(c.subclass || 'Sem subclasse', 'Sua especialização dentro da classe.', 'Define seu estilo de jogo.')}</div>
      <div class="guide">${guideHTML(findBg(c.backgroundId).name, findBg(c.backgroundId).desc, findBg(c.backgroundId).play)}</div>
      <div class="guide">${guideHTML(findAlign(c.alignment).name, findAlign(c.alignment).desc, findAlign(c.alignment).play)}</div>
    </div>
    <div class="card"><h2>História e notas</h2><p class="muted">Salvamento automático enquanto você digita.</p><textarea oninput="saveNotes('${currentId}',this.value)">${esc(c.story || '')}</textarea><p class="small" id="notes-status">Salvo no navegador.</p></div>`;
  }
  $('#sheet-content').innerHTML = `
    <div class="card">${portraitHTML(c)}
      <p style="text-align:center"><b>${esc(c.name)}</b> · ${esc(race.name)} ${esc(cls.name)} · Nv ${c.level}<br><span class="small">${esc(findOrigin(c.originId).name)} · ${esc(findBg(c.backgroundId).name)} · ${esc(findAlign(c.alignment).name)}</span></p>
      <p style="text-align:center"><b>PV ${c.hp}/${der.maxHp}</b> · CA ${der.ac} · XP ${c.xp}</p>
      <div class="btnrow" style="justify-content:center">
        <button class="btn ghost small" onclick="editChar('${c.id}')">✏️ Editar</button>
        <button class="btn ghost small" onclick="duplicateChar('${c.id}')">Duplicar</button>
        <button class="btn ghost small" onclick="deleteChar('${c.id}');showList()">Excluir</button>
      </div>
    </div>
    <div class="tabs">${tabs}</div>
    <div id="dice-result-sheet"></div>
    ${body}`;
}

/* ações da ficha */
function changeHp(id, delta) { const c = getChar(id); if (!c) return; const der = computeDerived(c); c.hp = Math.max(0, Math.min(der.maxHp, c.hp + delta)); if (c.hp > 0) c.deathSaves = { ok: 0, fail: 0 }; save(); renderSheet(); }
function applyDamage(id) {
  const c = getChar(id); if (!c) return; const der = computeDerived(c);
  const amt = parseInt(document.getElementById('dmg-amount').value || '0', 10);
  const type = document.getElementById('dmg-type').value;
  if (!amt) return;
  let final = amt;
  if (der.immunities.includes(type)) final = 0; else if (der.resistances.includes(type)) final = Math.floor(amt / 2); else if (der.vulnerabilities.includes(type)) final = amt * 2;
  const before = c.hp; c.hp = Math.max(0, c.hp - final); if (c.hp > 0) c.deathSaves = { ok: 0, fail: 0 };
  save(); renderSheet();
  let msg = `Dano ${type}: ${amt} → ${final} aplicado${der.immunities.includes(type) ? ' (imune!)' : der.resistances.includes(type) ? ' (resistência: metade)' : der.vulnerabilities.includes(type) ? ' (vulnerabilidade: dobro)' : ''}. PV ${before} → ${c.hp}.`;
  if (c.concentrating && final > 0) { const dc = Math.max(10, Math.floor(final / 2)); msg += ` Você está concentrando em ${c.concentrating}: teste de concentração CD ${dc} (Constituição). Toque em “Testar concentração” na aba Ataques.`; }
  alert(msg);
}
function applyHeal(id) { const c = getChar(id); if (!c) return; const der = computeDerived(c); const amt = parseInt(document.getElementById('dmg-amount').value || '0', 10); if (!amt) return; c.hp = Math.max(0, Math.min(der.maxHp, c.hp + amt)); if (c.hp > 0) c.deathSaves = { ok: 0, fail: 0 }; save(); renderSheet(); }
function addTempHp(id) { const c = getChar(id); const v = parseInt(prompt('Quantos PV temporários?', '5') || '0', 10); if (v > 0) c.tempHp = v; save(); renderSheet(); }
function rest(id, type) { const c = getChar(id); const der = computeDerived(c); if (type === 'longo') { c.hp = der.maxHp; c.tempHp = 0; c.slots.used = 0; c.deathSaves = { ok: 0, fail: 0 }; c.exhaustion = Math.max(0, (c.exhaustion || 0) - 1); } else { c.hp = Math.min(der.maxHp, c.hp + Math.max(1, Math.floor(der.maxHp / 2))); } save(); renderSheet(); alert(type === 'longo' ? 'Descanso longo: PV e magias restaurados! Exaustão −1.' : 'Descanso curto: você recuperou metade do PV.'); }
function addXp(id) { const c = getChar(id); c.xp += 100; save(); renderSheet(); }
function levelUp(id) { const c = getChar(id); c.level += 1; const cls = findClass(c.classId); const gain = Math.max(1, Math.floor(cls.die / 2) + 1 + mod(c.attrs.con)); c.baseMaxHp = (c.baseMaxHp || c.maxHp) + gain; c.maxHp = c.baseMaxHp; c.hp = Math.min(computeDerived(c).maxHp, c.hp + gain); if (CASTERS.includes(c.classId)) c.slots.total = Math.min(4, c.slots.total + 1); save(); renderSheet(); alert(`Nível ${c.level}! +${gain} PV máximo. ${c.subclass ? 'Sua subclasse (' + c.subclass + ') já está ativa.' : ''}`); }
function setDeath(id, kind, n) { const c = getChar(id); c.deathSaves[kind] = c.deathSaves[kind] === n ? n - 1 : n; save(); renderSheet(); }
function rollDeath(id) { const r = d(20); const c = getChar(id); if (r >= 10) c.deathSaves.ok = Math.min(3, c.deathSaves.ok + 1); else c.deathSaves.fail = Math.min(3, c.deathSaves.fail + 1); save(); renderSheet(); alert(`Teste contra a morte: ${r} — ${r >= 10 ? 'sucesso!' : 'falha.'}`); }
function toggleSkill(id, name, kind, checked) { const c = getChar(id); if (!c.skills[name]) c.skills[name] = { prof: false, exp: false }; c.skills[name][kind] = checked; if (kind === 'exp' && checked) c.skills[name].prof = true; save(); renderSheet(); }
function rollSkill(id, name) { const c = getChar(id); const der = computeDerived(c); const total = der.skills[name]; const r = d20Roll(der, 'check'); showRoll(`${name}: <b>${r.total + total}</b> (d20 ${r.total} ${total >= 0 ? '+' : ''}${total})${r.label ? ' · ' + r.label : ''}${der.bless ? ' · Bênção: +1d4 extra' : ''}`, 'sheet'); }
function rollSave(id, key) { const c = getChar(id); const der = computeDerived(c); const ab = DATA.abilities[DATA.abilityKeys.indexOf(key)]; const bonus = der.saves[key]; const r = d20Roll(der, 'save'); showRoll(`Salvaguarda de ${ab}: <b>${r.total + bonus}</b> (d20 ${r.total} ${bonus >= 0 ? '+' : ''}${bonus})${r.label ? ' · ' + r.label : ''}`, 'sheet'); }
function rollAbility(id, key) { const c = getChar(id); const der = computeDerived(c); const ab = DATA.abilities[DATA.abilityKeys.indexOf(key)]; const r = d20Roll(der, 'check'); showRoll(`Teste de ${ab}: <b>${r.total + der.mods[key]}</b> (d20 ${r.total} ${modStr(der.attrs[key])})${r.label ? ' · ' + r.label : ''}`, 'sheet'); }
function rollInitiative(id) { const c = getChar(id); const der = computeDerived(c); const r = d20Roll(der, 'check'); showRoll(`Iniciativa: <b>${r.total + der.init}</b> (d20 ${r.total} ${der.init >= 0 ? '+' : ''}${der.init})`, 'sheet'); }
function rollAttack(id, i) {
  const c = getChar(id); const der = computeDerived(c); const a = c.attacks[i]; const r = d20Roll(der, 'attack');
  const bonus = der.pb + der.mods[a.mod] + der.bonuses.attack + (a.magicBonus || 0);
  const dmgDice = (a.damage || '1d6').match(/(\d+)d(\d+)/); let dmg = 0, rolls = [];
  if (dmgDice) { for (let j = 0; j < +dmgDice[1]; j++) { const v = d(+dmgDice[2]); rolls.push(v); dmg += v; } }
  if (r.total === 20 && dmgDice) { for (let j = 0; j < +dmgDice[1]; j++) dmg += d(+dmgDice[2]); }
  dmg += der.mods[a.mod] + der.bonuses.damage;
  showRoll(`${a.name}: acerto <b>${r.total + bonus}</b> (d20 ${r.total} ${bonus >= 0 ? '+' : ''}${bonus})${r.total === 20 ? ' 🎉 <b>CRÍTICO!</b>' : ''}${r.label ? ' · ' + r.label : ''} — dano <b>${Math.max(0, dmg)}</b> (${rolls.join('+')}${der.mods[a.mod] >= 0 ? '+' : ''}${der.mods[a.mod]})`, 'sheet');
}
function castSpell(id, i) {
  const c = getChar(id); const s = c.spells[i]; const nm = spellName(s);
  if ((c.activeSpells || []).includes(nm)) { c.activeSpells = c.activeSpells.filter(x => x !== nm); if (c.concentrating === nm) c.concentrating = null; save(); renderSheet(); return; }
  const obj = typeof s === 'object' ? s : {};
  if (obj.lv > 0) { if (c.slots.used >= c.slots.total) { alert('Sem espaços de magia. Faça um descanso para recuperar.'); return; } c.slots.used += 1; }
  c.activeSpells = c.activeSpells || []; c.activeSpells.push(nm);
  if (obj.conc) c.concentrating = nm;
  save(); renderSheet();
}
function resetSlots(id) { const c = getChar(id); if (!c) return; c.slots.used = 0; save(); renderSheet(); }
function changeCoin(id, kind, delta) { const c = getChar(id); if (!c || !c.coins) return; c.coins[kind] = Math.max(0, (c.coins[kind] || 0) + delta); save(); renderSheet(); }
function endConcentration(id) { const c = getChar(id); if (c.concentrating) { c.activeSpells = (c.activeSpells || []).filter(x => x !== c.concentrating); c.concentrating = null; } save(); renderSheet(); }
function rollConcentration(id) { const c = getChar(id); if (!c.concentrating) return; const der = computeDerived(c); const r = d20Roll(der, 'save'); const total = r.total + der.saves.con; const dc = 10; const ok = total >= dc; if (!ok) { c.activeSpells = (c.activeSpells || []).filter(x => x !== c.concentrating); c.concentrating = null; } save(); renderSheet(); alert(`Concentração (${c.concentrating || 'encerrada'}): ${total} contra CD ${dc} — ${ok ? 'você manteve!' : 'concentração quebrada.'}`); }
function toggleCondition(id, cid) { const c = getChar(id); c.conditions = c.conditions || []; c.conditions = c.conditions.includes(cid) ? c.conditions.filter(x => x !== cid) : [...c.conditions, cid]; save(); renderSheet(); }
function setExhaustion(id, delta) { const c = getChar(id); c.exhaustion = Math.max(0, Math.min(6, (c.exhaustion || 0) + delta)); save(); renderSheet(); }
function addManualEffect(id) {
  const c = getChar(id); const name = document.getElementById('me-name').value.trim(); if (!name) { alert('Dê um nome ao efeito.'); return; }
  const kind = document.getElementById('me-kind').value, val = document.getElementById('me-val').value.trim(), link = document.getElementById('me-link').value.trim();
  const effects = [];
  if (kind === 'attrBonus') { const m = val.match(/(for|des|con|int|sab|car)\s*:\s*(\d+)/); if (m) effects.push({ k: 'attrBonus', attr: m[1], v: parseInt(m[2], 10) }); else effects.push({ k: 'attrBonus', attr: 'for', v: parseInt(val) || 1 }); }
  else effects.push({ k: kind, v: parseInt(val) || 1 });
  c.manualEffects = c.manualEffects || []; c.manualEffects.push({ name, effects, linkedTo: link || null }); save(); renderSheet();
}
function removeManualEffect(id, i) { const c = getChar(id); c.manualEffects.splice(i, 1); save(); renderSheet(); }
function toggleItemEquip(id, i) { const c = getChar(id); const it = c.items[i]; it.equipped = it.equipped === false ? true : false; if (it.equipped && it.name === 'Escudo') it.equipped = true; save(); renderSheet(); }
function toggleItemAttune(id, i) { const c = getChar(id); const it = c.items[i]; it.attuned = !it.attuned; if (it.attuned) it.equipped = true; save(); renderSheet(); }
function removeItem(id, i) { const c = getChar(id); c.items.splice(i, 1); save(); renderSheet(); }
function saveNotes(id, v) { const c = getChar(id); if (!c) return; c.story = v; const ok = save(); const s = document.getElementById('notes-status'); if (s) s.textContent = ok ? 'Salvo neste navegador.' : '⚠️ Não consegui salvar — veja o aviso no topo e exporte um backup.'; }

/* ---------- dados ---------- */
function rollD20() { if (advMode === 'normal') return { total: d(20), label: '' }; const a = d(20), b = d(20); return advMode === 'vantagem' ? { total: Math.max(a, b), label: `vantagem (${a}, ${b})` } : { total: Math.min(a, b), label: `desvantagem (${a}, ${b})` }; }
function setAdv(mode) { advMode = mode; const el = $('#adv-mode'); if (el) el.textContent = mode[0].toUpperCase() + mode.slice(1); }
function setDiceExpr(v) { const el = document.getElementById('dice-expr-sheet'); if (el) el.value = v; }
function parseExpr(expr) { const m = expr.trim().toLowerCase().replace(/\s+/g, '').match(/^(\d*)d(\d+)([+-]\d+)?$/); if (!m) return null; return { n: parseInt(m[1] || '1', 10), sides: parseInt(m[2], 10), bonus: parseInt(m[3] || '0', 10) }; }
function showRoll(html, where) { const el = where === 'sheet' ? document.getElementById('dice-result-sheet') : document.getElementById('dice-result'); if (el) el.innerHTML = `<div class="result"><span class="diamond">🎲</span> ${html}</div>`; }
function pushHistory(text) { diceHistory.unshift(text); saveHistory(); renderHistory(); }
function renderHistory() { const el = $('#dice-history'); if (el) el.innerHTML = diceHistory.slice(0, 20).map(h => `<li>${esc(h)}</li>`).join('') || '<li>Nenhuma rolagem ainda.</li>'; }
function clearHistory() { diceHistory = []; saveHistory(); renderHistory(); }
function doRoll(expr) {
  const p = parseExpr(expr); if (!p) return null;
  let rolls = []; for (let i = 0; i < Math.min(p.n, 20); i++) rolls.push(d(p.sides));
  const total = rolls.reduce((a, b) => a + b, 0) + p.bonus;
  return { p, rolls, total };
}
function rollExpr() { const expr = $('#dice-expr').value.trim(); const r = doRoll(expr); if (!r) { showRoll('Expressão inválida. Use algo como <b>2d6+3</b> ou <b>1d20</b>.'); return; } const text = `${expr} → ${r.rolls.join(' + ')}${r.p.bonus ? ' ' + (r.p.bonus > 0 ? '+' : '') + r.p.bonus : ''} = ${r.total}${advMode !== 'normal' ? ' (' + advMode + ')' : ''}`; showRoll(`<b>${r.total}</b> — ${esc(expr)}: ${r.rolls.join(' + ')}${r.p.bonus ? ' ' + (r.p.bonus > 0 ? '+' : '') + r.p.bonus : ''}`); pushHistory(text); }
function rollExprSheet() { const el = document.getElementById('dice-expr-sheet'); const expr = el ? el.value.trim() : '1d20'; const r = doRoll(expr); if (!r) { showRoll('Expressão inválida. Use algo como <b>2d6+3</b> ou <b>1d20</b>.', 'sheet'); return; } const text = `${expr} → ${r.rolls.join(' + ')}${r.p.bonus ? ' ' + (r.p.bonus > 0 ? '+' : '') + r.p.bonus : ''} = ${r.total}`; showRoll(`<b>${r.total}</b> — ${esc(expr)}: ${r.rolls.join(' + ')}${r.p.bonus ? ' ' + (r.p.bonus > 0 ? '+' : '') + r.p.bonus : ''}${r.p.sides === 20 && r.rolls[0] === 20 ? ' 🎉 <b>CRÍTICO!</b>' : ''}`, 'sheet'); pushHistory(text); }
function initDice() { $('#dice-buttons').innerHTML = [4, 6, 8, 10, 12, 20, 100].map(n => `<button onclick="document.getElementById('dice-expr').value='1d${n}';rollExpr()">d${n}</button>`).join(''); renderHistory(); }

/* ---------- boot ---------- */
initCreate(); initDice(); renderList();
