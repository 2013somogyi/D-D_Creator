import React, { useEffect, useMemo, useRef, useState } from 'react';
import { DATA } from './data.js';
import {
  mod, modStr, d, roll4d6, pick, norm, PRIMARY, CASTERS, CAST_ATTR, COLORS, STORY_FIELDS, XP_TABLE,
  findRace, findClass, findBg, findOrigin, findAlign, moodOf,
  spellName, itemName, findCatalogItem, findSpell, computeDerived, buildImagePrompt,
  buildCharacter, autoFillCharacter, parseExpr, doRoll, rollDamageDice, d20Roll,
  addCatalogToChar, addManualToChar, setCatalog, searchCatalog, virtualAttacks,
  concentrationDC, suggestedMaxHp, CLASS_WEAPON, sanitizeChar,
} from './rules.js';
import { HERO_PARTY, portraitFor } from './portraits.js';
import {
  KEY, HKEY, onStorageWarning, loadChars, loadHistory, saveChars, saveHistory,
  readDrafts, writeDrafts, makeBackup, parseBackup, mergeImported, compressImageFile,
} from './storage.js';

const clone = o => JSON.parse(JSON.stringify(o));
const sign = n => (n >= 0 ? '+' + n : '' + n);
const fmtKg = v => (Math.round(v * 10) / 10).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/* Ícones de linha SVG (currentColor) — sem emoji. */
const ICON_PATHS = {
  shield: 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6l7-3z',
  sword: 'M5 19l9-9M14 4l6 6-8 2-2-8 4 0zM4 16l4 4M7 13l4 4',
  dice: 'M5 5h14v14H5zM8.5 8.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01',
  bag: 'M6 8h12l-1 12H7L6 8zM9 8V6a3 3 0 016 0v2',
  scroll: 'M7 4h11a2 2 0 012 2v12a2 2 0 01-2 2H7M7 4a2 2 0 00-2 2v1h4M7 20a2 2 0 01-2-2v-1h4M10 9h6M10 13h6',
  book: 'M5 4h13v16H5zM5 4a2 2 0 00-2 2v12a2 2 0 002 2M9 8h6M9 12h6',
  sun: 'M12 17a5 5 0 100-10 5 5 0 000 10zM12 2v3M12 19v3M2 12h3M19 12h3M4.5 4.5l2 2M17.5 17.5l2 2M19.5 4.5l-2 2M6.5 17.5l-2 2',
  moon: 'M20 14A8 8 0 1110 4a6.5 6.5 0 0010 10z',
  star: 'M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6L12 16.7 6.6 19.6l1.1-6L3.2 9.4l6.1-.8L12 3z',
  pencil: 'M4 20l1-4L16.5 4.5a2.1 2.1 0 013 3L8 19l-4 1zM14.5 6.5l3 3',
  image: 'M4 5h16v14H4zM4 16l5-5 3 3 3-3 5 5M9 9h.01',
  save: 'M5 3h11l3 3v15H5zM8 3v5h8V3M8 21v-7h8v7',
  copy: 'M9 9h11v12H9zM5 15H4V3h11v1',
  spark: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3zM19 15l.9 2.6L22.5 18.5l-2.6.9L19 22l-.9-2.6-2.6-.9 2.6-.9L19 15z',
  download: 'M12 3v12M6 10l6 6 6-6M4 21h16',
  upload: 'M12 15V3M6 8l6-6 6 6M4 21h16',
  search: 'M11 5a6 6 0 104.2 10.2L20 20M11 5a6 6 0 016 6',
  x: 'M6 6l12 12M18 6L6 18',
  check: 'M4 12.5l5 5L20 6.5',
  flask: 'M10 3h4M11 3v5l-5 9a2.4 2.4 0 002 3.6h8A2.4 2.4 0 0018 17l-5-9V3M8 15h8',
  ring: 'M12 21a6 6 0 100-12 6 6 0 000 12zM9 4l3-2 3 2-3 4L9 4z',
  wand: 'M5 19L15 9M15 3l.7 2.3L18 6l-2.3.7L15 9l-.7-2.3L12 6l2.3-.7L15 3zM20 12l.5 1.5L22 14l-1.5.5L20 16l-.5-1.5L18 14l1.5-.5L20 12z',
  heart: 'M12 20s-7-4.3-9-9a5 5 0 019-3 5 5 0 019 3c-2 4.7-9 9-9 9z',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6',
  dup: 'M8 8h12v12H8zM4 16V4h12',
  sprout: 'M12 21v-8M12 13c0-4-3-6-8-6 0 5 3 7 8 6zM12 11c0-4 3-6 8-6 0 5-3 7-8 6z',
};
function Icon({ name, size = 20 }) {
  return (
    <svg className="ic" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={ICON_PATHS[name] || ICON_PATHS.spark} />
    </svg>
  );
}

function Portrait({ c, preview }) {
  const cls = c.classId ? findClass(c.classId) : null, race = findRace(c.raceId);
  const identity = [race.name, cls ? cls.name : 'classe a escolher', c.subclass].filter(Boolean).join(' · ');
  return (
    <div className={'portrait ' + moodOf(c) + (preview ? ' preview' : '')}>
      <img src={c.image || portraitFor(c)} alt={'Retrato de ' + (c.name || (cls ? cls.name : 'aventureiro'))} />
      <div className="p-shade" />
      <div className="p-text">
        <div className="pname">{c.name || 'Seu herói'}</div>
        <div className="psub">{identity}</div>
      </div>
    </div>
  );
}
function Guide({ title, tagline, desc, gains, play, combines, image, extra }) {
  return (
    <div className="guide">
      <div className="gtitle">{title}</div>
      {tagline && <div className="gtag">{tagline}</div>}
      <div>{desc}</div>
      {gains && <p className="gsec"><span className="gdia">◆</span> <b>Na prática, você ganha:</b> {gains}</p>}
      {play && <p className="gsec"><b>Como é jogar:</b> {play}</p>}
      {combines && <p className="gsec"><b>Combina com:</b> {combines}</p>}
      {image && <p className="gsec"><b>Na imagem:</b> {image}</p>}
      {extra}
    </div>
  );
}
function Select({ label, value, onChange, items, valueKey = 'id', labelKey = 'name', placeholder, disabled }) {
  return (
    <>
      <label>{label}</label>
      <select value={value} disabled={disabled} onChange={e => onChange(e.target.value)}>
        {placeholder && <option value="">{placeholder}</option>}
        {items.map(i => <option key={i[valueKey]} value={i[valueKey]}>{typeof labelKey === 'function' ? labelKey(i) : i[labelKey]}</option>)}
      </select>
    </>
  );
}
function RollResult({ roll }) {
  if (!roll) return null;
  return (
    <div className={'result' + (roll.crit ? ' crit' : '') + (roll.fumble ? ' fumble' : '')} role="status">
      <span className="diamond">{roll.total}</span>
      <span>{roll.label}{roll.detail ? ' — ' + roll.detail : ''}{roll.crit ? <b> CRÍTICO!</b> : null}{roll.fumble ? <b> FALHA CRÍTICA!</b> : null}</span>
    </div>
  );
}
function Rule({ children }) {
  return <div className="rule"><span className="diamond-dot" />{children}<span className="diamond-dot" /></div>;
}
function HpBar({ c, der, segmented }) {
  const pct = Math.max(0, Math.min(100, Math.round(100 * c.hp / Math.max(1, der.maxHp))));
  const tempPct = c.tempHp ? Math.min(100 - pct, Math.round(100 * c.tempHp / Math.max(1, der.maxHp))) : 0;
  const cls = pct > 50 ? '' : pct > 25 ? ' mid' : ' low';
  if (segmented) return (
    <div className={'hp-track' + cls}>
      <div className="seg-hp" style={{ width: pct + '%' }} />
      {tempPct > 0 && <div className="seg-temp" style={{ width: tempPct + '%' }} />}
    </div>
  );
  return (
    <div className={'hpbar' + cls}>
      <i style={{ width: pct + '%' }} />
      {tempPct > 0 && <i className="temp-seg" style={{ width: tempPct + '%' }} />}
    </div>
  );
}

class ErrorBoundary extends React.Component {
  constructor(props) { super(props); this.state = { error: null }; }
  static getDerivedStateFromError(error) { return { error }; }
  render() {
    if (this.state.error) return (
      <main>
        <section className="card">
          <h2>Algo quebrou nesta tela</h2>
          <p className="muted">Seus personagens continuam salvos neste navegador. Recarregue a página para continuar — se persistir, exporte um backup na tela inicial.</p>
          <div className="btnrow"><button className="btn" onClick={() => window.location.reload()}>Recarregar</button></div>
        </section>
      </main>
    );
    return this.props.children;
  }
}
export default function App() {
  return <ErrorBoundary><AppInner /></ErrorBoundary>;
}

function AppInner() {
  const [chars, setChars] = useState(loadChars);
  const [history, setHistory] = useState(loadHistory);
  const [warning, setWarning] = useState(null);
  const [toast, setToast] = useState(null);
  const [view, setView] = useState('list');
  const [currentId, setCurrentId] = useState(null);
  const [tab, setTab] = useState('ficha');
  const [adv, setAdv] = useState('normal');
  const [roll, setRoll] = useState(null);
  const [backupStatus, setBackupStatus] = useState('');
  const [partySearch, setPartySearch] = useState('');
  const [partySort, setPartySort] = useState('recentes');
  const [showDice, setShowDice] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [catalog, setCatalogState] = useState(null);
  const [catalogError, setCatalogError] = useState('');
  const backupRef = useRef(null);
  const charsRef = useRef(chars); charsRef.current = chars;
  const historyRef = useRef(history); historyRef.current = history;
  const toastTimer = useRef(null);
  const catalogPromise = useRef(null);
  const enrichedRef = useRef(false);

  function showToast(msg) {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 4500);
  }
  function loadCatalog() {
    if (catalog) return Promise.resolve(catalog);
    if (!catalogPromise.current) {
      catalogPromise.current = import('./catalog.js')
        .then(m => { setCatalog(m.CATALOG); setCatalogState(m.CATALOG); return m.CATALOG; })
        .catch(() => { catalogPromise.current = null; setCatalogError('Não consegui carregar o catálogo SRD. Verifique a conexão e tente de novo.'); return null; });
    }
    return catalogPromise.current;
  }

  useEffect(() => { onStorageWarning(msg => setWarning(msg)); }, []);
  useEffect(() => { if (saveChars(chars)) setWarning(w => (w && w.includes('ilegíveis') ? w : null)); }, [chars]);
  useEffect(() => { saveHistory(history); }, [history]);
  useEffect(() => {
    const flush = () => { saveChars(charsRef.current); saveHistory(historyRef.current); };
    const vis = () => { if (document.visibilityState === 'hidden') flush(); };
    const onStorage = e => {
      if (e.key === KEY) setChars(loadChars());
      if (e.key === HKEY) setHistory(loadHistory());
    };
    window.addEventListener('beforeunload', flush);
    document.addEventListener('visibilitychange', vis);
    window.addEventListener('storage', onStorage);
    // Catálogo completo em chunk separado: baixa em segundo plano e completa
    // descrições/retratos mecânicos dos personagens já salvos.
    const t = setTimeout(() => {
      loadCatalog().then(cat => {
        if (!cat || enrichedRef.current) return;
        enrichedRef.current = true;
        setChars(prev => {
          let changed = false;
          const next = prev.map(c => { const { char, count } = autoFillCharacter(c); if (count) changed = true; return char; });
          return changed ? next : prev;
        });
      });
    }, 600);
    return () => {
      clearTimeout(t);
      window.removeEventListener('beforeunload', flush);
      document.removeEventListener('visibilitychange', vis);
      window.removeEventListener('storage', onStorage);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const current = chars.find(c => c.id === currentId) || null;
  const der = useMemo(() => (current ? computeDerived(current) : null), [current, catalog]);

  function updateChar(id, fn) {
    setChars(prev => prev.map(c => {
      if (c.id !== id) return c;
      const copy = clone(c); fn(copy); return sanitizeChar(copy);
    }));
  }
  function pushHistory(text) { setHistory(prev => [text, ...prev].slice(0, 50)); }
  function showRoll(label, total, detail, crit, fumble) { setRoll({ label, total, detail, crit: !!crit, fumble: !!fumble }); }
  function openSheet(id) {
    loadCatalog().then(cat => {
      if (!cat) return;
      setChars(prev => prev.map(c => c.id === id ? autoFillCharacter(c).char : c));
    });
    setCurrentId(id); setTab('ficha'); setRoll(null); setConfirmDeleteId(null); setView('sheet');
    window.scrollTo(0, 0);
  }
  function deleteChar(id) {
    setChars(prev => prev.filter(c => c.id !== id));
    setConfirmDeleteId(null);
    if (currentId === id) { setCurrentId(null); setView('list'); }
    showToast('Personagem excluído.');
  }
  function duplicateChar(id) {
    const c = chars.find(x => x.id === id); if (!c) return;
    const copy = clone(c);
    copy.id = 'c' + Date.now().toString(36) + Math.floor(Math.random() * 999);
    copy.name = c.name + ' (cópia)';
    setChars(prev => [...prev, sanitizeChar(copy)]);
    showToast(copy.name + ' criado.');
  }

  /* ---------- backup ---------- */
  function exportBackup() {
    const data = makeBackup(chars, history);
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'dnd-creator-backup-' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    setBackupStatus('Backup exportado com ' + chars.length + ' personagem(ns). Guarde esse arquivo: ele é a sua cópia para outro aparelho/navegador.');
  }
  async function importBackup(file) {
    if (!file) return;
    let text;
    try { text = await file.text(); } catch (e) { showToast('Não consegui ler esse arquivo.'); return; }
    const { imported, diceHistory, error } = parseBackup(text);
    if (error) { showToast(error); return; }
    if (!confirm('Importar ' + imported.length + ' personagem(ns) deste backup?\n\nVocê tem ' + chars.length + ' personagem(ns) salvos neste navegador.')) return;
    const replace = chars.length === 0 || confirm('OK = SUBSTITUIR os personagens atuais pelos do backup.\nCancelar = MESCLAR (manter os atuais e acrescentar os do backup).');
    const next = replace ? imported : mergeImported(chars, imported);
    setChars(next);
    if (diceHistory) setHistory(diceHistory);
    if (!saveChars(next)) showToast('Importei na tela, mas não consegui salvar neste navegador (espaço cheio?). Veja o aviso no topo.');
    setCurrentId(null); setView('list');
    setBackupStatus('Backup importado: agora são ' + next.length + ' personagem(ns) salvos neste navegador.');
  }

  /* ---------- dados (gaveta + aba, mesmo HUD) ---------- */
  const [diceExpr, setDiceExpr] = useState('1d20');
  const [selectedDie, setSelectedDie] = useState(20);
  const [diceQty, setDiceQty] = useState(1);
  const [diceMod, setDiceMod] = useState(0);
  function rollDiceExpr(value) {
    const e = (value ?? diceExpr).trim();
    const p = parseExpr(e);
    if (!p) { showRoll('Expressão inválida. Use algo como 2d6+3, 1d20+5 ou 2d6+1d4.', '—', ''); return; }
    const singleD20 = p.terms.length === 1 && p.terms[0].n === 1 && p.terms[0].sides === 20;
    if (singleD20 && adv !== 'normal') {
      const a = d(20), b = d(20);
      const kept = adv === 'vantagem' ? Math.max(a, b) : Math.min(a, b);
      const total = kept + p.bonus;
      showRoll(e, total, adv + ' (' + a + ', ' + b + ')' + (p.bonus ? ' ' + sign(p.bonus) : ''), kept === 20, kept === 1);
      pushHistory(e + ' → ' + adv + ' (' + a + ', ' + b + ')' + (p.bonus ? ' ' + sign(p.bonus) : '') + ' = ' + total);
      return;
    }
    const r = doRoll(e);
    const crit = singleD20 && r.rolls[0] === 20;
    showRoll(e, r.total, r.rolls.join(' + ') + (r.p.bonus ? ' ' + sign(r.p.bonus) : ''), crit, singleD20 && r.rolls[0] === 1);
    pushHistory(e + ' → ' + r.rolls.join(' + ') + (r.p.bonus ? ' ' + sign(r.p.bonus) : '') + ' = ' + r.total);
  }
  function renderDiceBox() {
    const exprFromControls = diceQty + 'd' + selectedDie + (diceMod ? sign(diceMod) : '');
    return (
      <div>
        <div className="dice">
          {[4, 6, 8, 10, 12, 20, 100].map(n => (
            <button key={n} className={selectedDie === n ? 'on' : ''} aria-pressed={selectedDie === n}
              onClick={() => { setSelectedDie(n); setDiceExpr(diceQty + 'd' + n + (diceMod ? sign(diceMod) : '')); }}>d{n}</button>
          ))}
          <button className="dice-roll-main" onClick={() => rollDiceExpr(exprFromControls)}>
            <Icon name="dice" size={18} /> Rolar {exprFromControls}
          </button>
        </div>
        <div className="dice-controls">
          <div className="stepper">
            <span>Quantidade</span>
            <button aria-label="Menos dados" onClick={() => { const q = Math.max(1, diceQty - 1); setDiceQty(q); setDiceExpr(q + 'd' + selectedDie + (diceMod ? sign(diceMod) : '')); }}>−</button>
            <b>{diceQty}</b>
            <button aria-label="Mais dados" onClick={() => { const q = Math.min(100, diceQty + 1); setDiceQty(q); setDiceExpr(q + 'd' + selectedDie + (diceMod ? sign(diceMod) : '')); }}>＋</button>
          </div>
          <div className="stepper">
            <span>Modificador</span>
            <button aria-label="Modificador menor" onClick={() => { const m = diceMod - 1; setDiceMod(m); setDiceExpr(diceQty + 'd' + selectedDie + (m ? sign(m) : '')); }}>−</button>
            <b>{sign(diceMod)}</b>
            <button aria-label="Modificador maior" onClick={() => { const m = diceMod + 1; setDiceMod(m); setDiceExpr(diceQty + 'd' + selectedDie + (m ? sign(m) : '')); }}>＋</button>
          </div>
        </div>
        <div className="adv-row">
          <span className="adv-toggle" role="group" aria-label="Vantagem ou desvantagem (1d20)">
            <button className={adv === 'desvantagem' ? 'on' : ''} onClick={() => setAdv('desvantagem')}>DESV.</button>
            <button className={adv === 'normal' ? 'on' : ''} onClick={() => setAdv('normal')}>NORMAL</button>
            <button className={adv === 'vantagem' ? 'on' : ''} onClick={() => setAdv('vantagem')}>VANT.</button>
          </span>
          <span className="small">vale p/ 1d20</span>
        </div>
        <label>Expressão personalizada (ex.: 2d6+3, 2d6+1d4)</label>
        <div className="searchrow">
          <input type="text" value={diceExpr} onChange={e => setDiceExpr(e.target.value)} placeholder="1d20"
            onKeyDown={e => { if (e.key === 'Enter') rollDiceExpr(); }} />
          <button className="btn gold" onClick={() => rollDiceExpr()}>Rolar</button>
        </div>
        <RollResult roll={roll} />
        <h3>Histórico</h3>
        <ul className="history">
          {history.slice(0, 15).map((h, i) => <li key={i}><span className="hmedal"><Icon name="dice" size={16} /></span><span>{h}</span></li>)}
          {!history.length && <li><span className="hmedal"><Icon name="dice" size={16} /></span><span>Nenhuma rolagem ainda.</span></li>}
        </ul>
        {history.length > 0 && <button className="btn ghost small" onClick={() => setHistory([])}>Limpar histórico</button>}
      </div>
    );
  }
  function renderDiceDrawer() {
    if (!showDice) return null;
    return (
      <div className="sheet-overlay" onClick={() => setShowDice(false)}>
        <div className="sheet-panel hud-panel" onClick={e => e.stopPropagation()} role="dialog" aria-label="Rolador de dados">
          <div className="panel-head"><h2>Rolador de dados</h2>
            <button className="icon-btn" aria-label="Fechar" onClick={() => setShowDice(false)}><Icon name="x" /></button></div>
          {renderDiceBox()}
        </div>
      </div>
    );
  }

  /* ---------- tela inicial / party ---------- */
  function startCreate(mode) {
    setCreateMode(mode);
    if (!draftRestoredRef.current) setCreateStep(1);
    setView('create'); window.scrollTo(0, 0);
  }
  function renderHome() {
    const q = norm(partySearch);
    let list = chars.map((c, i) => ({ c, i })).filter(({ c }) => !q || norm(c.name).includes(q) || norm(findRace(c.raceId).name).includes(q) || norm(findClass(c.classId).name).includes(q));
    list = [...list].sort((a, b) => partySort === 'nivel' ? b.c.level - a.c.level
      : partySort === 'nome' ? a.c.name.localeCompare(b.c.name)
      : b.i - a.i).map(({ c }) => c);
    const n = chars.length;
    return (
      <>
        <section className="hero">
          <img src={HERO_PARTY} alt="Party de aventureiros ao redor de uma mesa de taverna" />
          <div className="hero-shade" />
          <div className="hero-text">
            <h2>Sua Party</h2>
            <p>{n === 0 ? 'Nenhum aventureiro ainda — crie o primeiro e comece a jornada.'
              : n === 1 ? '1 aventureiro pronto para a próxima sessão.'
              : n + ' aventureiros prontos para a próxima sessão.'}</p>
          </div>
        </section>
        <div className="home-actions">
          <button className="btn block" onClick={() => startCreate('direct')}>＋ Criar personagem</button>
          <button className="btn parchment block" onClick={() => openLibrary(null)}><Icon name="book" size={19} /> Biblioteca: magias e itens com descrição</button>
        </div>
        {chars.length > 0 && (
          <div className="searchrow home-search">
            <input type="text" placeholder="Buscar por nome, raça ou classe…" value={partySearch} onChange={e => setPartySearch(e.target.value)} />
            <select value={partySort} onChange={e => setPartySort(e.target.value)} aria-label="Ordenar">
              <option value="recentes">Recentes</option>
              <option value="nome">Nome</option>
              <option value="nivel">Nível</option>
            </select>
          </div>
        )}
        {!chars.length && (
          <div className="empty-box">
            <h3>Comece sua lenda</h3>
            <p className="muted">Sua mesa está vazia. Se for o seu primeiro personagem, a criação guiada explica cada escolha em linguagem simples.</p>
            <div className="btnrow">
              <button className="btn" onClick={() => startCreate('guided')}><Icon name="sprout" size={18} /> Criar meu primeiro personagem</button>
              <button className="btn ghost" onClick={() => setShowDice(true)}><Icon name="dice" size={18} /> Rolar dados</button>
            </div>
          </div>
        )}
        {chars.length > 0 && !list.length && <div className="empty-note">Nenhum personagem encontrado nessa busca.</div>}
        <div className="chargrid">
          {list.map(c => {
            const d2 = computeDerived(c);
            const identity = [findRace(c.raceId).name, findClass(c.classId).name, c.subclass].filter(Boolean).join(' · ');
            const condNames = (c.conditions || []).map(id => (DATA.conditions.find(x => x.id === id) || {}).name).filter(Boolean);
            if (c.hp <= 0) condNames.unshift('Inconsciente (0 PV)');
            return (
              <article className="charcard" key={c.id} onClick={() => openSheet(c.id)} style={{ borderTop: '4px solid ' + (c.color || COLORS[0]) }}>
                <div className="row">
                  <div className="thumb" style={{ borderColor: c.color || COLORS[0] }}>
                    <img src={c.image || portraitFor(c)} alt="" />
                    <span className="lv">Nível {c.level}</span>
                  </div>
                  <div className="cinfo">
                    <div className="cname-row">
                      <div className="cname">{c.name}</div>
                      <button className={'star-btn' + (c.inspiration ? ' on' : '')} aria-label={'Inspiração de ' + c.name}
                        aria-pressed={!!c.inspiration}
                        onClick={e => { e.stopPropagation(); updateChar(c.id, x => { x.inspiration = !x.inspiration; }); }}>
                        {c.inspiration ? '★' : '☆'}
                      </button>
                    </div>
                    <div className="csub">{identity}</div>
                    {c.playerName && <div className="csub">Jogador: {c.playerName}</div>}
                    <div className="hp-line">
                      <span className="heart">♥</span><span>{c.hp}/{d2.maxHp}</span>
                      {c.tempHp > 0 && <span className="vtemp">+{c.tempHp} temp.</span>}
                      <HpBar c={c} der={d2} />
                    </div>
                    <div className="pills">
                      <span className="pill">CA <b>{d2.ac}</b></span>
                      <span className="pill">Iniciativa <b>{sign(d2.init)}</b></span>
                      <span className="pill">Percepção <b>{d2.passive['Percepção']}</b></span>
                      {condNames.map(nm => <span className="pill cond" key={nm}>{nm}</span>)}
                    </div>
                  </div>
                </div>
                {confirmDeleteId === c.id ? (
                  <div className="cfoot confirm" onClick={e => e.stopPropagation()}>
                    <span>Excluir {c.name}?</span>
                    <button className="btn wine small" onClick={() => deleteChar(c.id)}>Excluir</button>
                    <button className="btn ghost small" onClick={() => setConfirmDeleteId(null)}>Cancelar</button>
                  </div>
                ) : (
                  <div className="cfoot">
                    <button className="btn ghost small" onClick={e => { e.stopPropagation(); duplicateChar(c.id); }}><Icon name="dup" size={16} /> Duplicar</button>
                    <button className="btn ghost small" onClick={e => { e.stopPropagation(); setConfirmDeleteId(c.id); }}><Icon name="trash" size={16} /> Excluir</button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
        <details className="backup-details">
          <summary>Seus dados e backup</summary>
          <p className="small">Tudo fica salvo <b>neste navegador e neste aparelho</b>, no endereço em que você abriu o site. Não há conta, servidor nem banco de dados: <b>não sincroniza</b> com outro celular, computador ou navegador. Se limpar os dados do navegador, os personagens somem daqui — exporte um backup de vez em quando.</p>
          <div className="btnrow">
            <button className="btn gold small" onClick={exportBackup}><Icon name="download" size={16} /> Exportar backup (JSON)</button>
            <button className="btn ghost small" onClick={() => backupRef.current && backupRef.current.click()}><Icon name="upload" size={16} /> Importar backup</button>
          </div>
          <input ref={backupRef} type="file" accept="application/json,.json" style={{ display: 'none' }}
            onChange={e => { importBackup(e.target.files[0]); e.target.value = ''; }} />
          {backupStatus && <p className="small">{backupStatus}</p>}
        </details>
        <button className="dice-fab" aria-label="Abrir rolador de dados" onClick={() => setShowDice(true)}><Icon name="dice" size={26} /></button>
        {renderDiceDrawer()}
      </>
    );
  }

  /* ---------- criação / edição (mesmo formulário) ---------- */
  const defaultAttrs = { for: 15, des: 14, con: 13, int: 12, sab: 10, car: 8 };
  const blankForm = () => ({
    name: '', playerName: '', raceId: 'humano', originId: 'vilarejo', backgroundId: 'heroi',
    alignment: 'NB', classId: '', subclass: '', story: '', attrs: { ...defaultAttrs },
    level: 1, xp: 0, maxHp: '', hp: '', acBase: 0, speedBase: '', color: COLORS[0],
  });
  const [createMode, setCreateMode] = useState('direct');
  const [createStep, setCreateStep] = useState(1);
  const [form, setForm] = useState(() => {
    const dr = readDrafts().create || {};
    return { ...blankForm(), ...dr, attrs: { ...defaultAttrs, ...(dr.attrs || {}) } };
  });
  const [nameError, setNameError] = useState('');
  const [randomized, setRandomized] = useState(false);
  const draftRestoredRef = useRef(false);
  useEffect(() => {
    const dr = readDrafts().create;
    if (dr && (dr.name || dr.story || dr.classId)) {
      draftRestoredRef.current = true;
      if (dr.mode) setCreateMode(dr.mode);
      if (dr.step) setCreateStep(Math.max(1, Math.min(3, dr.step)));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (view !== 'create') return;
    const drafts = readDrafts();
    drafts.create = { mode: createMode, step: createStep, ...form };
    writeDrafts(drafts);
  }, [form, createMode, createStep, view]);
  function clearCreateDraft() { const drafts = readDrafts(); delete drafts.create; writeDrafts(drafts); draftRestoredRef.current = false; }
  function orderedKeys(classId) {
    const order = PRIMARY[classId] || ['for', 'des'];
    return [...order, ...DATA.abilityKeys.filter(k => !order.includes(k))];
  }
  function applyStandardArray() {
    const vals = [15, 14, 13, 12, 10, 8]; const attrs = {};
    orderedKeys(form.classId).forEach((k, i) => attrs[k] = vals[i]);
    setForm(prev => ({ ...prev, attrs }));
  }
  function rollAttributes() {
    const rolls = Array.from({ length: 6 }, roll4d6).sort((a, b) => b - a);
    const attrs = {};
    orderedKeys(form.classId).forEach((k, i) => attrs[k] = rolls[i]);
    setForm(prev => ({ ...prev, attrs }));
    showToast('Atributos rolados (4d6, descartando o menor): ' + rolls.join(', ') + '.');
  }
  async function randomCharacter() {
    await loadCatalog();
    const race = pick(DATA.races), cls = pick(DATA.classes), sub = pick(cls.subclasses);
    const rolls = Array.from({ length: 6 }, roll4d6).sort((a, b) => b - a);
    const attrs = {};
    orderedKeys(cls.id).forEach((k, i) => attrs[k] = rolls[i]);
    const level = pick([1, 1, 1, 2, 2, 3, 3, 4, 5, 5, 6, 7, 8, 10]);
    const maxHp = suggestedMaxHp(cls.id, attrs.con + (race.attrBonus.con || 0), level);
    const name = pick(race.names);
    setForm({
      name, playerName: form.playerName || '', raceId: race.id, originId: pick(DATA.origins).id,
      backgroundId: pick(DATA.backgrounds).id, alignment: pick(DATA.alignments).id,
      classId: cls.id, subclass: sub.name, story: pick(DATA.storyHooks), attrs,
      level, xp: XP_TABLE[level - 1], maxHp, hp: maxHp, acBase: 0, speedBase: '', color: pick(COLORS),
    });
    setRandomized(true);
    setNameError('');
    showToast('Herói sorteado: ' + name + ', ' + race.name + ' ' + cls.name + ' nível ' + level + '. Revise e toque em “Salvar personagem”.');
  }
  async function saveCharacter() {
    if (!form.name.trim()) { setNameError('Todo herói precisa de um nome.'); setCreateStep(1); return; }
    if (!form.classId) { showToast('Escolha uma classe — é ela que define como você luta e usa magia.'); setCreateStep(2); return; }
    await loadCatalog();
    const level = Math.max(1, Math.min(20, parseInt(form.level, 10) || 1));
    const char = buildCharacter({
      ...form, name: form.name.trim(), level,
      xp: form.xp === '' ? XP_TABLE[level - 1] : Math.max(0, parseInt(form.xp, 10) || 0),
      maxHp: form.maxHp === '' ? undefined : parseInt(form.maxHp, 10),
      hp: form.hp === '' ? undefined : parseInt(form.hp, 10),
      acBase: parseInt(form.acBase, 10) || 0,
      speedBase: form.speedBase === '' ? null : parseFloat(String(form.speedBase).replace(',', '.')),
    });
    setChars(prev => [...prev, char]);
    clearCreateDraft();
    setForm(blankForm()); setRandomized(false);
    showToast(char.name + ' entrou para a party!');
    openSheet(char.id);
  }

  /* Campos compartilhados criação/edição. opts: {creating, guided, step} */
  function renderCharForm(f, setF, opts) {
    const { creating, guided, step } = opts;
    const race = findRace(f.raceId), org = findOrigin(f.originId), bg = findBg(f.backgroundId),
      al = findAlign(f.alignment), cls = f.classId ? findClass(f.classId) : null;
    const sub = cls ? (cls.subclasses.find(x => x.name === f.subclass) || cls.subclasses[0]) : null;
    const set = (k, v) => setF(prev => {
      const next = { ...prev, [k]: v };
      if (k === 'classId') next.subclass = v ? (findClass(v).subclasses[0]?.name || '') : '';
      if (k === 'level') { const lv = Math.max(1, Math.min(20, parseInt(v, 10) || 1)); next.level = lv; if (creating && (prev.xp === XP_TABLE[(prev.level || 1) - 1] || prev.xp === '')) next.xp = XP_TABLE[lv - 1]; }
      return next;
    });
    const showStep = n => !guided || step === n;
    const effPreview = {};
    DATA.abilityKeys.forEach(k => effPreview[k] = (parseInt(f.attrs[k], 10) || 10) + (race.attrBonus[k] || 0));
    const suggested = cls ? suggestedMaxHp(f.classId, effPreview.con, f.level || 1) : null;
    return (
      <>
        {showStep(1) && (
          <div>
            {guided && <p className="step-hint"><b>1 · Quem você é.</b> Nome, raça, origem e o passado do herói.</p>}
            <label>Nome do personagem *</label>
            <input type="text" value={f.name} placeholder="Ex.: Lyra Ventania"
              onChange={e => { set('name', e.target.value); if (creating) setNameError(''); }} />
            {creating && nameError && <p className="field-error">{nameError}</p>}
            <div className="btnrow"><button className="btn ghost small" onClick={() => set('name', pick(race.names))}>Sugerir nome pela raça</button></div>
            <Select label="Raça / espécie" value={f.raceId} onChange={v => set('raceId', v)} items={DATA.races} />
            <p className="field-note">{race.bonus} · deslocamento {String(race.speed).replace('.', ',')} m · tamanho {race.size}</p>
            {guided && <Guide title={race.name} tagline={race.bonus} desc={race.desc}
              gains={race.traits.join(' · ') + ' · Deslocamento ' + String(race.speed).replace('.', ',') + ' m · Tamanho ' + race.size}
              play={race.play} combines="qualquer classe — a raça muda o corpo e os sentidos, a classe muda o ofício."
              image={'o retrato mostra a classe; a raça aparece no nome e na identidade da ficha (' + race.name + ').'} />}
            <Select label="Origem" value={f.originId} onChange={v => set('originId', v)} items={DATA.origins} />
            {guided && <Guide title={org.name} desc={org.desc} play={org.play}
              gains="um passado e um lugar no mundo para o mestre usar nas histórias."
              combines="a raça e o antecedente que você escolher — é de onde você veio."
              image="o clima da origem entra no prompt de imagem da edição." />}
            <Select label="Antecedente" value={f.backgroundId} onChange={v => set('backgroundId', v)} items={DATA.backgrounds} />
            <p className="field-note">Perícias do antecedente: {bg.skills.join(' e ')} (+2 perícias) · {bg.gear}</p>
            {guided && <Guide title={bg.name} desc={bg.desc} play={bg.play}
              gains={'perícias ' + bg.skills.join(' e ') + ' · equipamento inicial: ' + bg.gear}
              combines="qualquer classe — é o que você fazia antes de virar aventureiro."
              image="o antecedente entra no prompt de imagem da edição." />}
            <Select label="Tendência" value={f.alignment} onChange={v => set('alignment', v)} items={DATA.alignments} />
            {guided && <Guide title={al.name} desc={al.desc} play={al.play}
              gains="um norte para interpretar: como seu personagem age quando ninguém está olhando."
              combines="o grupo da mesa — tendências muito opostas geram atrito divertido."
              image={f.alignment.endsWith('M') ? 'o retrato ganha clima sombrio.' : f.alignment.endsWith('B') ? 'o retrato ganha luz heroica.' : 'o retrato fica neutro, sem luz nem sombra extras.'} />}
            <label>Nome do jogador</label>
            <input type="text" value={f.playerName || ''} placeholder="Quem vai jogar com ele?" onChange={e => set('playerName', e.target.value)} />
            <label>Cor de destaque</label>
            <div className="color-row" role="radiogroup" aria-label="Cor de destaque">
              {COLORS.map(col => (
                <button key={col} role="radio" aria-checked={f.color === col} aria-label={'Cor ' + col}
                  className={'color-dot' + (f.color === col ? ' on' : '')} style={{ background: col }}
                  onClick={() => set('color', col)} />
              ))}
            </div>
          </div>
        )}
        {showStep(2) && (
          <div>
            {guided && <p className="step-hint"><b>2 · O que você faz.</b> A classe é o seu ofício de aventureiro; a subclasse, o seu estilo.</p>}
            <Select label="Classe" value={f.classId} onChange={v => set('classId', v)} items={DATA.classes}
              placeholder="Escolher…" labelKey={c => c.name + ' · d' + c.die} />
            {cls && <p className="field-note">Dado de vida d{cls.die} · salvaguardas de {cls.saves.join(' e ')}
              {CAST_ATTR[cls.id] ? ' · conjuração por ' + DATA.abilities[DATA.abilityKeys.indexOf(CAST_ATTR[cls.id])] : ' · sem conjuração própria'}
              {' '}· arma inicial: {CLASS_WEAPON[cls.id]}</p>}
            {guided && cls && <Guide title={cls.name} tagline={'Dado de vida d' + cls.die + ' · atributo principal: ' + cls.primary} desc={cls.desc}
              gains={'salvaguardas de ' + cls.saves.join(' e ') + ' · dado de vida d' + cls.die}
              play={cls.play} combines="a raça que você escolheu — não existe combinação errada para começar."
              image={'o retrato pintado de ' + cls.name + ' aparece no topo e na ficha.'} />}
            <label>Subclasse</label>
            <select value={f.subclass} disabled={!cls} onChange={e => set('subclass', e.target.value)}>
              {!cls && <option value="">Classe primeiro</option>}
              {cls && cls.subclasses.map(x => <option key={x.name} value={x.name}>{x.name}</option>)}
            </select>
            {guided && sub && <Guide title={sub.name} tagline={'Desbloqueia no nível ' + sub.unlock} desc={sub.desc}
              gains="o seu estilo dentro da classe, com poderes próprios."
              play="Antes do nível de desbloqueio, você joga com a classe base — sem problema para iniciantes."
              combines={cls.name + ' — a subclasse só existe dentro dela.'}
              image="a subclasse entra na identidade da ficha e no prompt de imagem." />}
          </div>
        )}
        {showStep(3) && (
          <div>
            {guided && <p className="step-hint"><b>3 · Sua história.</b> Atributos, nível, vida — e o gancho que liga o herói à aventura.</p>}
            <Rule>Atributos base</Rule>
            <p className="muted">O modificador é o que você soma nas rolagens: 10–11 dá +0, 12–13 dá +1, 14–15 dá +2, e assim por diante. Bônus de raça, itens e magias entram por cima, na ficha.</p>
            {creating && (
              <div className="btnrow">
                <button className="btn gold small" onClick={applyStandardArray}>Usar conjunto padrão (15, 14, 13, 12, 10, 8)</button>
                <button className="btn small" onClick={rollAttributes}><Icon name="dice" size={16} /> Rolar 4d6 (descartar o menor)</button>
              </div>
            )}
            <div className="attrgrid" style={{ marginTop: 12 }}>
              {DATA.abilityKeys.map((k, i) => (
                <div className="attr" key={k}>
                  <b>{DATA.abilities[i]}</b>
                  <div className="mod">{modStr(parseInt(f.attrs[k], 10) || 10)}</div>
                  <div className="stepper mini">
                    <button aria-label={'Diminuir ' + DATA.abilities[i]} onClick={() => setF(prev => ({ ...prev, attrs: { ...prev.attrs, [k]: Math.max(1, (parseInt(prev.attrs[k], 10) || 10) - 1) } }))}>−</button>
                    <input type="number" min="1" max="30" value={f.attrs[k]} aria-label={DATA.abilities[i]}
                      onChange={e => setF(prev => ({ ...prev, attrs: { ...prev.attrs, [k]: e.target.value } }))}
                      onBlur={e => setF(prev => ({ ...prev, attrs: { ...prev.attrs, [k]: Math.max(1, Math.min(30, parseInt(e.target.value, 10) || 10)) } }))} />
                    <button aria-label={'Aumentar ' + DATA.abilities[i]} onClick={() => setF(prev => ({ ...prev, attrs: { ...prev.attrs, [k]: Math.min(30, (parseInt(prev.attrs[k], 10) || 10) + 1) } }))}>＋</button>
                  </div>
                  {creating && <button className="btn ghost rollbtn" onClick={() => setF(prev => ({ ...prev, attrs: { ...prev.attrs, [k]: roll4d6() } }))}>4d6</button>}
                </div>
              ))}
            </div>
            <p className="field-note">Com raça ({race.name}): {DATA.abilityKeys.map(k => k.toUpperCase() + ' ' + effPreview[k]).join(' · ')} — itens e magias somam depois, na ficha (“com itens/magias”).</p>
            <Rule>Combate e nível</Rule>
            <div className="form-grid">
              <div><label>Nível (1–20)</label>
                <input type="number" min="1" max="20" value={f.level} onChange={e => set('level', e.target.value)} /></div>
              <div><label>XP</label>
                <input type="number" min="0" value={f.xp} onChange={e => set('xp', e.target.value)} /></div>
              <div><label>PV máximo{creating && suggested ? ' (sugerido: ' + suggested + ')' : ''}</label>
                <input type="number" min="1" value={f.maxHp} placeholder={suggested ? String(suggested) : ''}
                  onChange={e => set('maxHp', e.target.value)} /></div>
              <div><label>PV atuais</label>
                <input type="number" min="0" value={f.hp} placeholder={f.maxHp || (suggested ? String(suggested) : '')}
                  onChange={e => set('hp', e.target.value)} /></div>
              <div><label>CA base manual (0 = automático)</label>
                <input type="number" min="0" value={f.acBase} onChange={e => set('acBase', e.target.value)} /></div>
              <div><label>Deslocamento base (m, vazio = raça)</label>
                <input type="text" inputMode="decimal" value={f.speedBase} placeholder={String(race.speed).replace('.', ',')}
                  onChange={e => set('speedBase', e.target.value)} /></div>
            </div>
            <p className="field-note">CA automática: 10 + DES ({sign(mod(effPreview.des))}) = {10 + mod(effPreview.des)}, ou a armadura equipada/escudo/bônus — o maior candidato vence, com o detalhamento na aba Ataques. Deslocamento final: {String(f.speedBase === '' ? race.speed : f.speedBase).replace('.', ',')} m + bônus de itens/magias.</p>
            <label>História / gancho (opcional)</label>
            <textarea value={f.story} placeholder="Ex.: procura alguém que desapareceu..." onChange={e => set('story', e.target.value)} />
            {creating && <div className="btnrow"><button className="btn ghost small" onClick={() => set('story', pick(DATA.storyHooks))}>Sugerir gancho de história</button></div>}
          </div>
        )}
      </>
    );
  }

  function renderCreate() {
    const guided = createMode === 'guided';
    const cls = form.classId ? findClass(form.classId) : null;
    return (
      <>
        <div className="screen-head">
          <button className="back-circle" aria-label="Voltar" onClick={() => setView('list')}>←</button>
          <div>
            <h2>{guided ? 'Seu primeiro personagem' : 'Novo personagem'}</h2>
            <div className="sub">{guided ? 'Novo no D&D? Comece por aqui — cada escolha é explicada.' : 'Direto, sem explicações de iniciante. Só os campos e os dados.'}</div>
          </div>
        </div>
        <div className="home-actions">
          <button className="btn parchment block" onClick={randomCharacter}>
            <Icon name="dice" size={19} /> {randomized ? 'Sortear outro herói' : 'Personagem aleatório'}
          </button>
        </div>
        <Portrait preview c={{ ...form, level: form.level || 1, image: null }} />
        {guided && (
          <div className="guide novo-box">
            <div className="gtitle">Novo no D&amp;D?</div>
            <p><b>Raça</b> é o corpo e os sentidos; <b>origem</b>, de onde você veio; <b>classe</b>, o seu ofício de aventureiro; <b>subclasse</b>, o seu estilo; <b>antecedente</b>, o que fazia antes; <b>tendência</b>, como você age. Seis escolhas, um herói.</p>
          </div>
        )}
        <section className="card">
          {guided && (
            <>
              <div className="steps">
                {['1 · Quem você é', '2 · O que você faz', '3 · Sua história'].map((l, i) => (
                  <button key={l} className={createStep === i + 1 ? 'on' : ''} onClick={() => setCreateStep(i + 1)}>{l}</button>
                ))}
              </div>
              <div className="progress"><i style={{ width: createStep * 33.33 + '%' }} /></div>
              <p className="small">Passo {createStep} de 3</p>
            </>
          )}
          {draftRestoredRef.current && <p className="small">Rascunho recuperado deste navegador — continue de onde parou, ou cancele para descartar.</p>}
          {renderCharForm(form, setForm, { creating: true, guided, step: createStep })}
          <div className="btnrow">
            {guided && createStep > 1 && <button className="btn ghost" onClick={() => setCreateStep(createStep - 1)}>← Voltar</button>}
            {guided && createStep < 3 && <button className="btn" onClick={() => setCreateStep(createStep + 1)}>Continuar →</button>}
            {(!guided || createStep === 3) && <button className="btn" onClick={saveCharacter}>Salvar personagem</button>}
            <button className="btn ghost" onClick={() => { clearCreateDraft(); setForm(blankForm()); setRandomized(false); setView('list'); }}>Cancelar</button>
          </div>
          {!cls && <p className="small">Escolha uma classe {guided ? 'no passo 2' : 'acima'} e o retrato pintado dela aparece no topo.</p>}
        </section>
      </>
    );
  }

  /* ---------- edição + prompt de imagem ---------- */
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState(null);
  const [pendingImage, setPendingImage] = useState(undefined); // undefined = manter, null = remover, string = nova
  const [showPrompt, setShowPrompt] = useState(false);
  const [promptLang, setPromptLang] = useState('en');
  const [promptStatus, setPromptStatus] = useState('');
  const imageRef = useRef(null);
  const promptRef = useRef(null);
  useEffect(() => {
    if (view !== 'edit' || !editForm || !editingId) return;
    const drafts = readDrafts();
    drafts.edit = { id: editingId, ...editForm };
    writeDrafts(drafts);
  }, [editForm, editingId, view]);
  function clearEditDraft() { const drafts = readDrafts(); delete drafts.edit; writeDrafts(drafts); }
  function editChar(id) {
    const c = chars.find(x => x.id === id); if (!c) return;
    const dr = readDrafts().edit;
    let base = {
      name: c.name, playerName: c.playerName || '', raceId: c.raceId, originId: c.originId, classId: c.classId,
      subclass: c.subclass, backgroundId: c.backgroundId, alignment: c.alignment,
      story: c.storyNotes?.historia || c.story || '', attrs: { ...c.attrs },
      level: c.level, xp: c.xp, maxHp: c.baseMaxHp || c.maxHp, hp: c.hp,
      acBase: c.acBase || 0, speedBase: c.speedBase ?? '', color: c.color || COLORS[0],
    };
    if (dr && dr.id === id) base = { ...base, ...dr, attrs: { ...base.attrs, ...(dr.attrs || {}) } };
    delete base.id;
    setEditingId(id); setEditForm(base); setPendingImage(undefined); setShowPrompt(false);
    setView('edit'); window.scrollTo(0, 0);
  }
  function cancelEdit() {
    clearEditDraft();
    const id = editingId; setEditingId(null); setEditForm(null); setPendingImage(undefined);
    if (id) openSheet(id); else setView('list');
  }
  function saveEdit() {
    if (!editingId || !editForm) return;
    if (!editForm.name.trim()) { showToast('Todo herói precisa de um nome.'); return; }
    const level = Math.max(1, Math.min(20, parseInt(editForm.level, 10) || 1));
    updateChar(editingId, c => {
      c.name = editForm.name.trim();
      c.playerName = (editForm.playerName || '').trim();
      c.raceId = editForm.raceId; c.originId = editForm.originId;
      c.classId = editForm.classId; c.subclass = editForm.subclass;
      c.backgroundId = editForm.backgroundId; c.alignment = editForm.alignment;
      DATA.abilityKeys.forEach(k => c.attrs[k] = Math.max(1, Math.min(30, parseInt(editForm.attrs[k], 10) || c.attrs[k])));
      c.level = level;
      c.xp = Math.max(0, parseInt(editForm.xp, 10) || 0);
      c.baseMaxHp = Math.max(1, parseInt(editForm.maxHp, 10) || c.baseMaxHp);
      c.maxHp = c.baseMaxHp;
      c.hp = Math.max(0, Math.min(c.baseMaxHp, parseInt(editForm.hp, 10) || 0));
      c.acBase = Math.max(0, parseInt(editForm.acBase, 10) || 0);
      c.speedBase = editForm.speedBase === '' ? null : Math.max(0, parseFloat(String(editForm.speedBase).replace(',', '.')) || 0);
      c.color = editForm.color || COLORS[0];
      c.story = editForm.story;
      c.storyNotes = { ...(c.storyNotes || {}), historia: editForm.story };
      if (pendingImage !== undefined) c.image = pendingImage;
      // troca de classe: salvaguardas acompanham se eram as da classe antiga
      const cls = findClass(c.classId);
      if (!c.saves.length) c.saves = cls.saves;
    });
    clearEditDraft();
    const id = editingId; setEditingId(null); setEditForm(null); setPendingImage(undefined);
    showToast('Ficha atualizada.');
    openSheet(id);
  }
  async function uploadImage(file) {
    if (!file) return;
    try {
      const dataUrl = await compressImageFile(file);
      setPendingImage(dataUrl);
      showToast('Imagem pronta — toque em “Salvar alterações” para aplicar (cancelar descarta).');
    } catch (e) { showToast(e.message); }
  }
  function renderEdit() {
    const c = chars.find(x => x.id === editingId);
    if (!c || !editForm) return <section className="card"><p>Personagem não encontrado.</p></section>;
    const previewChar = { ...c, ...editForm, image: pendingImage !== undefined ? pendingImage : c.image };
    const promptText = buildImagePrompt(previewChar, promptLang);
    return (
      <section className="card">
        <div className="screen-head">
          <button className="back-circle" aria-label="Voltar" onClick={cancelEdit}>←</button>
          <div><h2>Editar {c.name}</h2><div className="sub">O aleatório e o conjunto padrão / 4d6 só existem na criação.</div></div>
        </div>
        {renderCharForm(editForm, setEditForm, { creating: false, guided: false, step: 3 })}
        <Rule>Imagem do personagem</Rule>
        <Portrait preview c={previewChar} />
        <p className="small">{pendingImage === null ? 'A imagem enviada será removida ao salvar (volta o retrato da classe).'
          : pendingImage ? 'Nova imagem pronta para salvar.'
          : c.image ? 'Imagem enviada pelo jogador.' : 'Retrato pintado da classe. Envie a sua ou gere com o prompt.'}</p>
        <div className="btnrow">
          <button className="btn small" onClick={() => { setShowPrompt(!showPrompt); setPromptStatus(''); }}><Icon name="image" size={16} /> Gerar imagem (prompt)</button>
          <button className="btn gold small" onClick={() => imageRef.current && imageRef.current.click()}><Icon name="upload" size={16} /> {c.image || pendingImage ? 'Trocar imagem' : 'Enviar imagem'}</button>
          {(c.image || pendingImage) && <button className="btn ghost small" onClick={() => setPendingImage(null)}>Remover imagem</button>}
        </div>
        <input ref={imageRef} type="file" accept="image/png,image/jpeg,image/webp" style={{ display: 'none' }}
          onChange={e => { uploadImage(e.target.files[0]); e.target.value = ''; }} />
        {showPrompt && (
          <div className="prompt-box" role="dialog" aria-label="Gerar imagem">
            <h3>Gerar imagem de {editForm.name || c.name}</h3>
            <button className="prompt-close" aria-label="Fechar prompt" onClick={() => setShowPrompt(false)}>✕</button>
            <div className="btnrow">
              <button className={'btn small' + (promptLang === 'en' ? '' : ' ghost')} onClick={() => setPromptLang('en')}>English (recomendado)</button>
              <button className={'btn small' + (promptLang === 'pt' ? '' : ' ghost')} onClick={() => setPromptLang('pt')}>Português</button>
            </div>
            <textarea ref={promptRef} readOnly rows="8" className="prompt-text" value={promptText} />
            <ol className="small prompt-steps">
              <li>Copie o prompt.</li>
              <li>Gere a imagem onde quiser (gerador da sua escolha).</li>
              <li>Envie o arquivo aqui em “Enviar imagem” e salve.</li>
            </ol>
            <div className="btnrow">
              <button className="btn gold" onClick={async () => {
                try {
                  await navigator.clipboard.writeText(promptText);
                  setPromptStatus('Prompt copiado! Cole no gerador de imagens da sua escolha.');
                } catch (e) {
                  if (promptRef.current) { promptRef.current.focus(); promptRef.current.select(); }
                  setPromptStatus('Não consegui copiar automaticamente — o texto está selecionado; copie manualmente (Ctrl/Cmd + C).');
                }
              }}><Icon name="copy" size={16} /> Copiar prompt</button>
            </div>
            {promptStatus && <p className="small">{promptStatus}</p>}
          </div>
        )}
        <div className="btnrow">
          <button className="btn" onClick={saveEdit}><Icon name="save" size={16} /> Salvar alterações</button>
          <button className="btn ghost" onClick={cancelEdit}>Cancelar</button>
        </div>
      </section>
    );
  }

  /* ---------- biblioteca SRD (modal inferior, catálogo completo lazy) ---------- */
  const [libCharId, setLibCharId] = useState(null);
  const [libOpen, setLibOpen] = useState(false);
  const [libType, setLibType] = useState('spell');
  const [libSearch, setLibSearch] = useState('');
  const [libLevel, setLibLevel] = useState('');
  const [libOnlyClass, setLibOnlyClass] = useState(false);
  const [libVisible, setLibVisible] = useState(120);
  const [libDetail, setLibDetail] = useState(null);
  const [libAdded, setLibAdded] = useState({});
  const [manual, setManual] = useState(null);
  const [manualTargetId, setManualTargetId] = useState('');
  function openLibrary(charId, type) {
    setLibCharId(charId || null);
    setLibType(type || 'spell');
    setLibSearch(''); setLibLevel(''); setLibOnlyClass(false);
    setLibVisible(120); setLibDetail(null); setLibAdded({}); setManual(null);
    setManualTargetId(charId || '');
    setLibOpen(true);
    loadCatalog();
  }
  function libTarget() {
    return chars.find(x => x.id === libCharId) || null;
  }
  function addFromLibrary(kind, item) {
    const target = libTarget();
    if (!target) { showToast('Abra um personagem e use “Adicionar da biblioteca” na ficha dele para adicionar.'); return; }
    const { char, error, incremented } = addCatalogToChar(target, kind, item.n);
    if (error === 'duplicate') { showToast('Essa magia já está no grimório de ' + target.name + '.'); return; }
    if (error) { showToast('Não encontrei esse item no catálogo.'); return; }
    setChars(prev => prev.map(c => c.id === target.id ? char : c));
    setLibAdded(prev => ({ ...prev, [kind + ':' + item.n]: true }));
    showToast(incremented
      ? item.n + ': quantidade aumentada na mochila de ' + target.name + '.'
      : item.n + (kind === 'spell' ? ' adicionada às magias de ' : ' adicionado à mochila de ') + target.name + (kind === 'spell' ? '.' : ' (desequipado — equipe para aplicar o efeito).'));
  }
  function saveManual() {
    if (!manual.name.trim()) { showToast('Dê um nome.'); return; }
    const targetId = libCharId || manualTargetId;
    const target = chars.find(x => x.id === targetId);
    if (!target) { showToast('Escolha para qual personagem salvar — ou crie um personagem primeiro.'); return; }
    const { char, error } = addManualToChar(target, manual.kind, manual.name.trim(), manual.desc.trim(), manual.extra.trim());
    if (error === 'duplicate') { showToast('Já existe “' + manual.name.trim() + '” na ficha de ' + target.name + ' — duplicado recusado.'); return; }
    if (error) { showToast('Não consegui salvar.'); return; }
    setChars(prev => prev.map(c => c.id === target.id ? char : c));
    showToast(manual.name.trim() + ' salvo na ficha de ' + target.name + '.');
    setManual({ kind: manual.kind, name: '', desc: '', extra: '' });
  }
  function libSub(kind, s) {
    if (kind === 'spell') return (s.lv === 0 ? 'Truque' : s.lv + 'º círculo') + ' · ' + s.school + (s.conc ? ' · concentração' : '') + (s.ritual ? ' · ritual' : '');
    if (kind === 'equip') return s.cat + (s.price ? ' · ' + s.price : '') + (s.weight != null ? ' · ' + fmtKg(s.weight) + ' kg' : '');
    return 'Item mágico · ' + s.rar + ' · ' + s.type + (s.attune ? ' · sintonização' : '');
  }
  function renderLibrary() {
    if (!libOpen) return null;
    const target = libTarget();
    const placeholders = { spell: 'Buscar magia: bola de fogo, fireball…', equip: 'Buscar equipamento: espada longa, longsword…', magic: 'Buscar item mágico: poção, bag of holding…' };
    let results = catalog ? searchCatalog(libSearch, libType) : [];
    if (libType === 'spell') {
      if (libLevel !== '') results = results.filter(r => String(r.item.lv) === libLevel);
      if (libOnlyClass && target) {
        const clsName = findClass(target.classId).name;
        results = results.filter(r => (r.item.classes || []).includes(clsName));
      }
    }
    const detail = libDetail;
    return (
      <div className="sheet-overlay" onClick={() => setLibOpen(false)}>
        <div className="sheet-panel hud-panel lib-panel" onClick={e => e.stopPropagation()} role="dialog" aria-label="Biblioteca SRD">
          <div className="panel-head">
            <h2><Icon name="book" size={20} /> Biblioteca SRD</h2>
            <button className="icon-btn" aria-label="Fechar biblioteca" onClick={() => setLibOpen(false)}><Icon name="x" /></button>
          </div>
          <p className="small">{target
            ? 'Adicionando à ficha de ' + target.name + '. Toque num item para ver a descrição completa.'
            : 'Leitura livre do catálogo completo. Para adicionar, abra um personagem e use “Adicionar da biblioteca” na ficha dele.'}</p>
          <div className="chiprow" role="tablist" aria-label="Tipo de conteúdo">
            {[['spell', 'Magias'], ['equip', 'Equipamentos'], ['magic', 'Itens mágicos']].map(([t, l]) => (
              <button key={t} role="tab" aria-selected={libType === t} className={'chipbtn' + (libType === t ? ' on' : '')}
                onClick={() => { setLibType(t); setLibVisible(120); setLibDetail(null); }}>{l}</button>
            ))}
          </div>
          <input type="text" placeholder={placeholders[libType]} value={libSearch}
            onChange={e => { setLibSearch(e.target.value); setLibVisible(120); setLibDetail(null); }} />
          {libType === 'spell' && (
            <div className="searchrow lib-filters">
              <select value={libLevel} onChange={e => { setLibLevel(e.target.value); setLibVisible(120); }} aria-label="Filtrar por círculo">
                <option value="">Círculo: todos</option><option value="0">Truques</option>
                {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => <option key={n} value={n}>{n}º círculo</option>)}
              </select>
              {target && CASTERS.includes(target.classId) && (
                <button className={'chipbtn' + (libOnlyClass ? ' on' : '')} aria-pressed={libOnlyClass}
                  onClick={() => { setLibOnlyClass(!libOnlyClass); setLibVisible(120); }}>
                  Só de {findClass(target.classId).name}
                </button>
              )}
            </div>
          )}
          {!catalog && !catalogError && <p className="muted">Carregando o catálogo completo do SRD (319 magias, 237 equipamentos, 362 itens mágicos)…</p>}
          {catalogError && <p className="field-error">{catalogError}</p>}
          {catalog && !detail && (
            <>
              <p className="small">{results.length} resultado(s) · catálogo SRD 5.1 completo em português: {catalog.spells.length} magias, {catalog.equipment.length} equipamentos, {catalog.magicItems.length} itens mágicos. Busca em português e inglês, sem acento.</p>
              <div className="lib-list">
                {results.slice(0, libVisible).map(({ kind, item }) => (
                  <button key={kind + item.n} className="lib-row" onClick={() => setLibDetail({ kind, item })}>
                    <span className="lib-row-main">
                      <span className="lib-row-name">{item.n}</span>
                      <span className="lib-row-sub">{libSub(kind, item)}</span>
                    </span>
                    <span className="lib-row-arrow">›</span>
                  </button>
                ))}
                {!results.length && <p className="muted">Nada encontrado. Tente outro termo (vale em inglês: “fireball”) — ou crie manualmente abaixo.</p>}
              </div>
              {results.length > libVisible && (
                <div className="btnrow"><button className="btn ghost" onClick={() => setLibVisible(libVisible + 120)}>
                  Mostrar mais ({results.length - libVisible} restantes)</button></div>
              )}
            </>
          )}
          {catalog && detail && (() => {
            const { kind, item: s } = detail;
            const added = libAdded[kind + ':' + s.n];
            const meta = kind === 'spell'
              ? [['Círculo', s.lv === 0 ? 'Truque' : s.lv + 'º'], ['Escola', s.school], ['Tempo', s.time], ['Alcance', s.range],
                 ['Duração', s.dur], ['Componentes', s.comp], ['Concentração', s.conc ? 'Sim' : 'Não'],
                 ['Ritual', s.ritual ? 'Sim' : 'Não'], ['Classes', (s.classes || []).join(', ')],
                 ...(s.dmg ? [['Dano', s.dmg + ' ' + (s.type || '')]] : []), ...(s.mat ? [['Material', s.mat]] : [])]
              : kind === 'equip'
              ? [['Categoria', s.cat], ['Preço', s.price], ['Peso', s.weight != null ? fmtKg(s.weight) + ' kg' : '—'],
                 ...(s.dmg ? [['Dano', s.dmg + ' ' + (s.type || '')]] : []),
                 ...(s.ac ? [['CA', s.ac + (s.dexCap === 0 ? ' (sem DES)' : s.dexCap != null ? ' (DES até +' + s.dexCap + ')' : ' + DES')]] : []),
                 ...(s.props && s.props.length ? [['Propriedades', s.props.join(', ')]] : [])]
              : [['Raridade', s.rar], ['Tipo', s.type], ['Sintonização', s.attune ? 'Exige' : 'Não exige']];
            return (
              <div className="lib-detail">
                <button className="btn ghost small" onClick={() => setLibDetail(null)}>← Voltar à lista</button>
                <h3>{s.n}</h3>
                <p className="small">{libSub(kind, s)}{s.en ? ' · ' + s.en : ''}</p>
                <div className="meta-grid">
                  {meta.map(([k, v]) => <div key={k} className="meta-cell"><span>{k}</span><b>{v || '—'}</b></div>)}
                </div>
                {String(s.desc || '').split('\n').filter(Boolean).map((p, i) => <p key={i}>{p}</p>)}
                {target ? (
                  <div className="btnrow">
                    <button className={'btn' + (added ? ' gold' : '')} disabled={added && kind === 'spell'}
                      onClick={() => addFromLibrary(kind, s)}>
                      {added ? <><Icon name="check" size={16} /> Adicionado à ficha</>
                        : kind === 'spell' ? 'Adicionar às minhas magias' : 'Adicionar à mochila'}
                    </button>
                  </div>
                ) : <p className="small">Somente leitura aqui: abra um personagem para adicionar à ficha dele.</p>}
              </div>
            );
          })()}
          <div className="btnrow">
            <button className="btn gold small" onClick={() => setManual(manual ? null : { kind: libType, name: '', desc: '', extra: '' })}>
              ＋ Criar manualmente</button>
          </div>
          {manual && (
            <div className="manual-box">
              <h3>Criar manualmente</h3>
              {!libCharId && (
                <>
                  <label>Salvar na ficha de</label>
                  <select value={manualTargetId} onChange={e => setManualTargetId(e.target.value)}>
                    <option value="">Escolher personagem…</option>
                    {chars.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                  {!chars.length && <p className="small">Nenhum personagem ainda — crie um primeiro; aqui é só leitura.</p>}
                </>
              )}
              <label>Tipo</label>
              <select value={manual.kind} onChange={e => setManual({ ...manual, kind: e.target.value })}>
                <option value="spell">Magia</option><option value="equip">Equipamento</option><option value="magic">Item mágico</option>
              </select>
              <label>Nome</label>
              <input type="text" value={manual.name} placeholder="Ex.: Relâmpago" onChange={e => setManual({ ...manual, name: e.target.value })} />
              <label>Descrição (o que faz)</label>
              <textarea value={manual.desc} placeholder="Descreva o que a magia ou item faz…" onChange={e => setManual({ ...manual, desc: e.target.value })} />
              {manual.kind === 'spell' && (
                <>
                  <label>Círculo (0 = truque)</label>
                  <input type="number" min="0" max="9" value={manual.extra} placeholder="1" onChange={e => setManual({ ...manual, extra: e.target.value })} />
                </>
              )}
              <div className="btnrow"><button className="btn" onClick={saveManual}>Salvar na ficha</button></div>
            </div>
          )}
          <p className="small lib-footer">Fonte: System Reference Document 5.1 (SRD), conteúdo aberto sob licença CC-BY 4.0 (Wizards of the Coast). Magias e itens de suplementos pagos não estão aqui — crie manualmente acima (homebrew).</p>
        </div>
      </div>
    );
  }

  /* ---------- ficha ---------- */
  const [dmgAmount, setDmgAmount] = useState(5);
  const [dmgType, setDmgType] = useState(DATA.damageTypes[0]);
  const [xpAmount, setXpAmount] = useState('');
  const [concDC, setConcDC] = useState(10);
  const [meForm, setMeForm] = useState({ name: '', kind: 'damageBonus', val: '2', attr: 'for', link: '' });
  const [showAllConds, setShowAllConds] = useState(false);
  const [attackForm, setAttackForm] = useState(null);
  const [castCircles, setCastCircles] = useState({});
  const [expandedSpell, setExpandedSpell] = useState(null);
  const [expandedItem, setExpandedItem] = useState(null);
  const [bagSearch, setBagSearch] = useState('');
  const [lastCrit, setLastCrit] = useState(null);

  function renderSheet() {
    const c = current;
    if (!c || !der) return <section className="card"><p>Personagem não encontrado.</p></section>;
    const cls = findClass(c.classId), race = findRace(c.raceId);
    const xpNext = c.level >= 20 ? null : XP_TABLE[c.level];
    const xpPrev = XP_TABLE[c.level - 1] || 0;
    const xpPct = xpNext ? Math.max(0, Math.min(100, Math.round(100 * (c.xp - xpPrev) / Math.max(1, xpNext - xpPrev)))) : 100;
    const canLevel = c.level < 20 && c.xp >= xpNext;
    const upd = fn => updateChar(c.id, fn);
    const hitDiceLeft = c.level - (c.hitDiceUsed || 0);

    function consumeInspiration() { if (c.inspiration) upd(x => { x.inspiration = false; }); }
    function rollCheck(label, bonus, kind, attrKey) {
      if (kind === 'save' && attrKey && der.autoFail.includes(attrKey)) {
        showRoll(label, '—', 'falha automática (condição/0 PV): salvaguardas de FOR e DES falham sem rolar');
        pushHistory(label + ': falha automática');
        return;
      }
      const advMode = c.inspiration && adv === 'normal' ? 'vantagem' : adv;
      const r = d20Roll(der, kind, advMode, attrKey);
      const total = r.total + bonus + r.extra;
      showRoll(label, total,
        'd20 ' + r.total + ' ' + sign(bonus) + (r.extraLabel ? ' · ' + r.extraLabel : '') + (r.label ? ' · ' + r.label : '') + (c.inspiration && adv === 'normal' ? ' · inspiração' : ''),
        r.natural === 20, r.natural === 1);
      pushHistory(label + ': d20 ' + r.total + ' ' + sign(bonus) + (r.extra ? ' +' + r.extra : '') + ' = ' + total);
      consumeInspiration();
    }
    function applyDamage() {
      const amt = Math.max(0, parseInt(dmgAmount, 10) || 0);
      if (!amt) { showToast('Informe uma quantidade de dano maior que zero.'); return; }
      let final = amt, note = '';
      if (der.immunities.includes(dmgType)) { final = 0; note = ' (imune!)'; }
      else if (der.resistances.includes(dmgType) && der.vulnerabilities.includes(dmgType)) { note = ' (resistência e vulnerabilidade se anulam)'; }
      else if (der.resistances.includes(dmgType)) { final = Math.floor(amt / 2); note = ' (resistência: metade)'; }
      else if (der.vulnerabilities.includes(dmgType)) { final = amt * 2; note = ' (vulnerabilidade: dobro)'; }
      const absorbed = Math.min(c.tempHp || 0, final);
      const hpAfter = Math.max(0, c.hp - (final - absorbed));
      const massive = hpAfter === 0 && (final - absorbed - c.hp) >= der.maxHp;
      upd(x => {
        x.tempHp = Math.max(0, (x.tempHp || 0) - absorbed);
        x.hp = hpAfter;
        if (hpAfter > 0) x.deathSaves = { ok: 0, fail: 0 };
        if (hpAfter === 0 && x.concentrating) {
          x.activeSpells = (x.activeSpells || []).filter(y => y !== x.concentrating);
          x.concentrating = null;
        }
      });
      let msg = 'Dano ' + dmgType + ': ' + amt + ' → ' + final + note + '. PV ' + c.hp + ' → ' + hpAfter + (absorbed ? ' (' + absorbed + ' absorvido pelos PV temporários)' : '') + '.';
      if (massive) msg += ' Dano massivo: morte instantânea pelas regras!';
      else if (hpAfter === 0) msg += ' Você caiu inconsciente — testes contra a morte abaixo.';
      if (c.concentrating && final > 0 && hpAfter > 0) {
        const dc = concentrationDC(final);
        setConcDC(dc);
        msg += ' Concentrando em ' + c.concentrating + ': teste de concentração CD ' + dc + ' (CON). Use “Testar concentração”.';
      }
      showToast(msg);
      pushHistory('Dano ' + dmgType + ' ' + final + ' → PV ' + hpAfter + '/' + der.maxHp);
    }
    function applyHeal() {
      const amt = Math.max(0, parseInt(dmgAmount, 10) || 0);
      if (!amt) { showToast('Informe uma quantidade de cura maior que zero.'); return; }
      const after = Math.min(der.maxHp, c.hp + amt);
      upd(x => { x.hp = after; if (after > 0) x.deathSaves = { ok: 0, fail: 0 }; });
      showToast('Cura: PV ' + c.hp + ' → ' + after + '.');
    }
    function rest(type) {
      if (type === 'curto') {
        if (c.hp >= der.maxHp) { showToast('PV já está cheio — não gastei dado de vida.'); return; }
        if (hitDiceLeft <= 0) { showToast('Sem dados de vida restantes. Faça um descanso longo para recuperar metade deles.'); return; }
        const rolled = d(cls.die);
        const heal = Math.max(0, rolled + der.mods.con);
        const after = Math.min(der.maxHp, c.hp + heal);
        upd(x => {
          x.hp = after; x.hitDiceUsed = (x.hitDiceUsed || 0) + 1;
          if (after > 0) x.deathSaves = { ok: 0, fail: 0 };
          if (x.classId === 'bruxo') x.slots = { ...x.slots, used: Array(9).fill(0) };
        });
        showToast('Descanso curto: 1 dado de vida (d' + cls.die + ' = ' + rolled + ' ' + sign(der.mods.con) + ' CON) curou ' + heal + '. PV ' + c.hp + ' → ' + after + '. Dados de vida restantes: ' + (hitDiceLeft - 1) + '/' + c.level + (c.classId === 'bruxo' ? ' · espaços de pacto recuperados' : '') + '.');
        return;
      }
      upd(x => {
        x.hp = der.maxHp; x.tempHp = 0;
        x.slots = { ...x.slots, used: Array(9).fill(0) };
        x.deathSaves = { ok: 0, fail: 0 };
        x.exhaustion = Math.max(0, (x.exhaustion || 0) - 1);
        x.hitDiceUsed = Math.max(0, (x.hitDiceUsed || 0) - Math.max(1, Math.floor(x.level / 2)));
        x.activeSpells = []; x.concentrating = null;
        x.conditions = (x.conditions || []).filter(id => id !== 'inconsciente');
      });
      showToast('Descanso longo: PV cheio, espaços restaurados, PV temporários e magias ativas encerrados, exaustão −1, metade dos dados de vida recuperada.');
    }
    function levelUp() {
      if (c.level >= 20) { showToast('Nível máximo (20) já alcançado.'); return; }
      if (c.xp < xpNext) { showToast('XP insuficiente: faltam ' + (xpNext - c.xp) + ' XP para o nível ' + (c.level + 1) + '.'); return; }
      const gain = Math.max(1, Math.floor(cls.die / 2) + 1 + der.mods.con);
      upd(x => {
        x.level = Math.min(20, x.level + 1);
        x.baseMaxHp = (x.baseMaxHp || x.maxHp) + gain;
        x.maxHp = x.baseMaxHp;
        x.hp = Math.min(computeDerived(x).maxHp, x.hp + gain);
      });
      showToast('Nível ' + (c.level + 1) + '! +' + gain + ' PV máximo' + (c.subclass ? '. Sua subclasse (' + c.subclass + ') segue ativa' : '') + '. Espaços de magia recalculados pela tabela.');
    }
    function toggleCondition(id) {
      const cd = DATA.conditions.find(x => x.id === id);
      const active = (c.conditions || []).includes(id);
      upd(x => {
        x.conditions = x.conditions || [];
        x.conditions = active ? x.conditions.filter(y => y !== id) : [...x.conditions, id];
        if (!active && cd && cd.flags && (cd.flags.incapacitated || cd.flags.breaksConcentration) && x.concentrating) {
          x.activeSpells = (x.activeSpells || []).filter(y => y !== x.concentrating);
          x.concentrating = null;
        }
      });
      if (!active && cd) showToast(cd.name + ': ' + cd.desc);
    }
    function rollAttack(a) {
      const advMode = c.inspiration && adv === 'normal' ? 'vantagem' : adv;
      const r = d20Roll(der, 'attack', advMode);
      const total = r.total + a.bonus + r.extra;
      setLastCrit(r.natural === 20 ? a.name : null);
      showRoll(a.name + ' — ataque', total,
        'd20 ' + r.total + ' ' + sign(a.bonus) + (r.extraLabel ? ' · ' + r.extraLabel : '') + (r.label ? ' · ' + r.label : ''),
        r.natural === 20, r.natural === 1);
      pushHistory(a.name + ': ataque ' + total + (r.natural === 20 ? ' (crítico!)' : ''));
      consumeInspiration();
    }
    function rollAttackDamage(a) {
      const crit = lastCrit === a.name;
      let dmg = 0; const rolls = [];
      const parsed = parseExpr(a.damage);
      if (parsed) {
        const times = crit ? 2 : 1;
        for (let t = 0; t < times; t++) parsed.terms.forEach(term => {
          for (let i = 0; i < term.n; i++) { const v = d(term.sides); rolls.push(v); dmg += term.sign * v; }
        });
        dmg += parsed.bonus;
      } else dmg = parseInt(a.damage, 10) || 0;
      const total = Math.max(0, dmg + a.dmgBonus);
      showRoll(a.name + ' — dano', total,
        (rolls.length ? rolls.join(' + ') : a.damage) + ' ' + sign(a.dmgBonus) + (a.type ? ' ' + a.type : '') + (crit ? ' · dados dobrados pelo crítico' : ''),
        crit);
      pushHistory(a.name + ': dano ' + total + (a.type ? ' ' + a.type : ''));
      if (crit) setLastCrit(null);
    }
    function castSpell(i) {
      const s = c.spells[i]; const nm = spellName(s);
      const obj = typeof s === 'object' ? s : {};
      const lv = obj.lv ?? 1;
      const active = (c.activeSpells || []).includes(nm);
      if (active) {
        upd(x => { x.activeSpells = x.activeSpells.filter(y => y !== nm); if (x.concentrating === nm) x.concentrating = null; });
        showToast(nm + ': efeito encerrado.');
        return;
      }
      if (der.incapacitated) { showToast('Você está incapacitado (ou com 0 PV) e não pode conjurar.'); return; }
      if (lv > 0 && obj.prepared === false) { showToast(nm + ' não está preparada. Marque “Preparada” antes de conjurar.'); return; }
      const circle = lv === 0 ? 0 : Math.max(lv, castCircles[i] || lv);
      const totals = der.slotTotals;
      if (lv > 0 && (c.slots.used[circle - 1] || 0) >= (totals[circle - 1] || 0)) {
        showToast('Sem espaço de ' + circle + 'º círculo. Escolha outro círculo ou descanse.');
        return;
      }
      const instant = /instant/i.test(obj.dur || '');
      const previousConc = c.concentrating;
      upd(x => {
        if (lv > 0) { x.slots = { ...x.slots, used: x.slots.used.map((u, j) => j === circle - 1 ? u + 1 : u) }; }
        if (!instant) {
          if (obj.conc && x.concentrating && x.concentrating !== nm) {
            x.activeSpells = (x.activeSpells || []).filter(y => y !== x.concentrating);
          }
          x.activeSpells = [...new Set([...(x.activeSpells || []), nm])];
          if (obj.conc) x.concentrating = nm;
        }
      });
      let msg = nm + ' conjurada' + (lv === 0 ? ' (truque, sem gastar espaço)' : ' com espaço de ' + circle + 'º círculo' + (circle > lv ? ' (upcast)' : '')) + '.';
      if (obj.conc && previousConc && previousConc !== nm) msg += ' A concentração anterior (' + previousConc + ') foi encerrada.';
      if (instant) msg += ' Duração instantânea: não fica ativa.';
      if (obj.dmg) {
        const extraDice = circle > lv ? (circle - lv) : 0;
        const base = rollDamageDice(obj.dmg);
        let total = base.total; const rolls = [...base.rolls];
        const dieSides = parseInt((String(obj.dmg).match(/d(\d+)/) || [])[1] || '0', 10);
        for (let k = 0; k < extraDice && dieSides; k++) { const v = d(dieSides); rolls.push(v); total += v; }
        msg += ' Dano rolado: ' + total + (obj.type ? ' ' + obj.type : '') + ' (' + rolls.join(' + ') + (extraDice ? ', inclui upcast' : '') + '). CD ' + der.dc + ' se houver salvaguarda.';
        showRoll(nm, total, 'dano ' + (obj.type || '') + ' · ' + rolls.join(' + '));
      }
      showToast(msg);
      pushHistory('Conjurou ' + nm + (lv ? ' (' + circle + 'º círculo)' : ' (truque)'));
    }

    const vidaBlock = (
      <>
        <div className="vida-line">
          <span className="heart">♥</span><span className="vlabel">VIDA</span>
          <span className="vnum">{c.hp}/{der.maxHp}</span>
          {c.tempHp > 0 && <span className="vtemp">+{c.tempHp} temp.</span>}
          {der.down && <span className="seal danger">INCONSCIENTE</span>}
        </div>
        <HpBar c={c} der={der} segmented />
      </>
    );
    const headerSummary = (
      <div className="sheet-summary">
        <button className="back-circle ghost-dark" aria-label="Voltar para a party" onClick={() => { setCurrentId(null); setView('list'); }}>←</button>
        <div className="summary-main">
          <div className="summary-name">{c.name}</div>
          <div className="summary-sub">{race.name} · {cls.name}{c.subclass ? ' · ' + c.subclass : ''} · Nível {c.level}</div>
        </div>
        <button className={'star-btn dark' + (c.inspiration ? ' on' : '')} aria-label="Inspiração" aria-pressed={!!c.inspiration}
          onClick={() => upd(x => { x.inspiration = !x.inspiration; })}>{c.inspiration ? '★' : '☆'}</button>
        <button className="icon-btn" aria-label="Editar personagem" onClick={() => editChar(c.id)}><Icon name="pencil" /></button>
      </div>
    );

    return (
      <>
        {tab === 'ficha' ? (
          <div className="sheet-frame">
            <div className="portrait-wrap">
              <Portrait c={c} />
              <button className="back-circle floating" aria-label="Voltar para a party" onClick={() => { setCurrentId(null); setView('list'); }}>←</button>
              <div className="portrait-actions">
                <button className={'star-btn dark' + (c.inspiration ? ' on' : '')} aria-label="Inspiração" aria-pressed={!!c.inspiration}
                  onClick={() => upd(x => { x.inspiration = !x.inspiration; })}>{c.inspiration ? '★' : '☆'}</button>
                <button className="icon-btn" aria-label="Editar personagem" onClick={() => editChar(c.id)}><Icon name="pencil" /></button>
              </div>
            </div>
            <div className="hud sheet-hud">
              {der.warnings.map(w => <div className="guide warn" key={w}>{w}</div>)}
              {vidaBlock}
              <div className="level-row">
                <div className="medallion" style={{ background: 'radial-gradient(circle at 34% 28%, ' + (c.color || COLORS[0]) + ', #211a13 78%)' }}>
                  <span className="mlabel">NÍVEL</span><span className="mnum">{c.level}</span>
                </div>
                <div className="xp-wrap">
                  <div className="small" style={{ marginBottom: 5 }}>
                    {xpNext ? 'XP ' + c.xp + ' / ' + xpNext + ' — faltam ' + Math.max(0, xpNext - c.xp) + ' para o nível ' + (c.level + 1) : 'XP ' + c.xp + ' — nível máximo'}
                  </div>
                  <div className="xp-bar"><i style={{ width: xpPct + '%' }} /></div>
                  <div className="xp-controls">
                    <input type="number" min="0" placeholder="XP" value={xpAmount} aria-label="Quantidade de XP"
                      onChange={e => setXpAmount(e.target.value)} />
                    <button className="btn ghost small" onClick={() => {
                      const v = Math.max(0, parseInt(xpAmount, 10) || 0);
                      if (!v) { showToast('Informe quanto XP adicionar.'); return; }
                      upd(x => { x.xp += v; }); setXpAmount('');
                      showToast('+' + v + ' XP (total ' + (c.xp + v) + ').');
                    }}>+ XP</button>
                    <button className={'btn small' + (canLevel ? ' gold pulse' : '')} disabled={c.level >= 20} onClick={levelUp}>
                      {c.level >= 20 ? 'Nível máximo' : 'Subir para o nível ' + (c.level + 1)}
                    </button>
                  </div>
                </div>
              </div>
              <div className="rest-row">
                <button className="rest-btn" onClick={() => rest('curto')}>
                  <span className="ric"><Icon name="sun" size={24} /></span>Descanso curto
                  <span className="rsub">gasta 1 dado de vida (d{cls.die}) · restam {hitDiceLeft}/{c.level}</span>
                </button>
                <button className="rest-btn" onClick={() => rest('longo')}>
                  <span className="ric"><Icon name="moon" size={24} /></span>Descanso longo
                  <span className="rsub">PV, espaços e metade dos dados de vida</span>
                </button>
              </div>
              <div className="tiles4">
                <div className="tile"><b>+{der.pb}</b><span>PROF</span></div>
                <div className="tile"><b>{der.passive['Percepção']}</b><span>PERC</span></div>
                <div className="tile"><b>{der.passive['Investigação']}</b><span>INVEST</span></div>
                <div className="tile"><b>{der.passive['Intuição']}</b><span>INTUIÇÃO</span></div>
              </div>

              <Rule>Atributos</Rule>
              <div className="adv-row">
                <span className="adv-toggle" role="group" aria-label="Vantagem ou desvantagem">
                  <button className={adv === 'desvantagem' ? 'on' : ''} onClick={() => setAdv('desvantagem')}>DESV.</button>
                  <button className={adv === 'normal' ? 'on' : ''} onClick={() => setAdv('normal')}>NORMAL</button>
                  <button className={adv === 'vantagem' ? 'on' : ''} onClick={() => setAdv('vantagem')}>VANT.</button>
                </span>
                <button className={'insp-btn' + (c.inspiration ? ' on' : '')} aria-pressed={!!c.inspiration}
                  onClick={() => upd(x => { x.inspiration = !x.inspiration; })}>
                  {c.inspiration ? '★ Inspiração ativa' : '☆ Inspiração'}
                </button>
              </div>
              <p className="small">Valores efetivos — já com raça, itens e magias.
                {der.bless ? ' Bênção ativa: +1d4 em ataques e salvaguardas.' : ''}
                {der.guidance ? ' Orientação ativa: +1d4 em testes.' : ''}
                {c.inspiration ? ' Inspiração: vantagem na próxima rolagem (consome ao rolar).' : ''}</p>
              <div className="attrgrid">
                {DATA.abilityKeys.map((k, i) => (
                  <div className={'attr' + (der.attrs[k] > c.attrs[k] ? ' boosted' : '')} key={k}>
                    <b>{k.toUpperCase()}</b>
                    <div className="mod">{modStr(der.attrs[k])}</div>
                    <div className="abase">{der.attrs[k]}{der.attrs[k] !== c.attrs[k] ? ' (base ' + c.attrs[k] + ')' : ''}</div>
                    <button className="save-toggle" aria-pressed={c.saves.includes(DATA.abilities[i])}
                      title="Toque para alternar proficiência em salvaguarda"
                      onClick={() => upd(x => {
                        x.saves = x.saves.includes(DATA.abilities[i])
                          ? x.saves.filter(y => y !== DATA.abilities[i])
                          : [...x.saves, DATA.abilities[i]];
                      })}>Salv. {sign(der.saves[k])}{c.saves.includes(DATA.abilities[i]) ? ' ✓' : ''}{der.autoFail.includes(k) ? ' · falha auto.' : ''}</button>
                    <button className="rollbtn" onClick={() => rollCheck('Teste de ' + DATA.abilities[i], der.mods[k], 'check', k)}>Testar</button>
                    <button className="rollbtn" onClick={() => rollCheck('Salvaguarda de ' + DATA.abilities[i], der.saves[k], 'save', k)}>
                      <Icon name="shield" size={14} /> Salv.
                    </button>
                  </div>
                ))}
              </div>

              <Rule>Perícias</Rule>
              <p className="muted">Losango: toque para alternar sem proficiência ◆ → proficiente ◆ → especialização. Proficiência +{der.pb}, especialização +{der.pb * 2}.</p>
              <div className="skill-list">
                {DATA.skills.map(s => {
                  const st = c.skills[s.name] || { prof: false, exp: false };
                  const state = st.exp ? 2 : st.prof ? 1 : 0;
                  return (
                    <div className="skill-row" key={s.name}>
                      <button className={'skill-diamond s' + state} aria-label={'Proficiência em ' + s.name + ': ' + ['nenhuma', 'proficiente', 'especialização'][state]}
                        onClick={() => upd(x => {
                          const cur = x.skills[s.name] || { prof: false, exp: false };
                          const next = cur.exp ? { prof: false, exp: false } : cur.prof ? { prof: true, exp: true } : { prof: true, exp: false };
                          x.skills[s.name] = next;
                        })}>◆</button>
                      <span className="skill-name">{s.name} <span className="small">({s.ab.toUpperCase()})</span></span>
                      <span className="skill-mod">{sign(der.skills[s.name])}</span>
                      <button className="btn ghost small skill-roll" onClick={() => rollCheck(s.name, der.skills[s.name], 'check', s.ab)}>Rolar</button>
                    </div>
                  );
                })}
              </div>

              <Rule>Condições</Rule>
              <div className="cond-chips">
                {der.down && <span className="cond-chip derived" title="Derivado de 0 PV — cure para sair">Inconsciente (0 PV)</span>}
                {(c.conditions || []).map(id => {
                  const cd = DATA.conditions.find(x => x.id === id);
                  if (!cd) return null;
                  return <button key={id} className="cond-chip on" title={cd.desc} onClick={() => toggleCondition(id)}>{cd.name} ✕</button>;
                })}
                {!(c.conditions || []).length && !der.down && <span className="small">Nenhuma condição ativa.</span>}
                <button className="cond-chip" aria-expanded={showAllConds} onClick={() => setShowAllConds(!showAllConds)}>
                  {showAllConds ? 'Esconder condições' : '＋ Adicionar condição'}
                </button>
              </div>
              {showAllConds && (
                <div className="cond-all">
                  {DATA.conditions.filter(cd => cd.id !== 'exaustao').map(cd => (
                    <button key={cd.id} title={cd.desc}
                      className={'btn small condbtn' + ((c.conditions || []).includes(cd.id) ? '' : ' ghost')}
                      aria-pressed={(c.conditions || []).includes(cd.id)}
                      onClick={() => toggleCondition(cd.id)}>{cd.name}</button>
                  ))}
                  <p className="small">Efeitos mecânicos (vantagem/desvantagem, deslocamento, falhas automáticas, resistência) são aplicados automaticamente nas rolagens e derivados. Condição incapacitante encerra a concentração.</p>
                </div>
              )}
              <div className="exh-row">
                <b>Exaustão:</b> nível {c.exhaustion || 0}
                <span className="stepper">
                  <button aria-label="Diminuir exaustão" onClick={() => upd(x => { x.exhaustion = Math.max(0, (x.exhaustion || 0) - 1); })}>−</button>
                  <button aria-label="Aumentar exaustão" onClick={() => upd(x => { x.exhaustion = Math.min(6, (x.exhaustion || 0) + 1); })}>＋</button>
                </span>
                <span className="small">1: desv. em testes · 2: desloc. metade · 3: desv. em ataques/salvaguardas · 4: PV máx. metade · 5: desloc. 0 · 6: morte</span>
              </div>

              <Rule>Efeitos conectados</Rule>
              <ul className="applied-list">
                {der.applied.length ? der.applied.map((a, i) => <li key={i}>{a}</li>) : <li>Nenhum efeito extra além da raça.</li>}
              </ul>
              <p className="small">Resistências: {der.resistances.join(', ') || '—'} · Imunidades: {der.immunities.join(', ') || '—'} · Vulnerabilidades: {der.vulnerabilities.join(', ') || '—'}
                {' '}· Sintonização: {der.attunedCount}/3 · Passivas: Percepção {der.passive['Percepção']}, Investigação {der.passive['Investigação']}, Intuição {der.passive['Intuição']}.</p>
              {(c.manualEffects || []).length > 0 && (
                <ul className="manual-list">
                  {c.manualEffects.map((m, i) => (
                    <li key={i}>
                      <span>{m.name}{m.linkedTo ? ' · ' + m.linkedTo : ''}</span>
                      <button className="btn ghost small" aria-pressed={m.active !== false}
                        onClick={() => upd(x => { x.manualEffects[i].active = x.manualEffects[i].active === false; })}>
                        {m.active === false ? 'Ativar' : 'Desativar'}
                      </button>
                      <button className="btn ghost small" onClick={() => upd(x => { x.manualEffects.splice(i, 1); })}>Excluir</button>
                    </li>
                  ))}
                </ul>
              )}
              <details>
                <summary>Adicionar efeito manual</summary>
                <p className="small">Para o que a regra deixa à sua escolha (talento, fúria, tipo de energia, homebrew). Ligado a um item/magia, só vale com ele equipado/ativo.</p>
                <input type="text" placeholder="Ex.: Fúria" value={meForm.name} onChange={e => setMeForm({ ...meForm, name: e.target.value })} />
                <div className="form-grid">
                  <div><label>Alvo / tipo</label>
                    <select value={meForm.kind} onChange={e => setMeForm({ ...meForm, kind: e.target.value })}>
                      <option value="damageBonus">+ dano em ataques</option>
                      <option value="attackBonus">+ acerto</option>
                      <option value="acBonus">+ CA</option>
                      <option value="saveBonus">+ salvaguardas</option>
                      <option value="speedBonus">+ deslocamento (m)</option>
                      <option value="maxHpBonus">+ PV máximo</option>
                      <option value="attrBonus">+ atributo</option>
                      <option value="resistance">Resistência a dano</option>
                      <option value="immunity">Imunidade a dano</option>
                    </select></div>
                  {meForm.kind === 'attrBonus' ? (
                    <div><label>Atributo</label>
                      <select value={meForm.attr} onChange={e => setMeForm({ ...meForm, attr: e.target.value })}>
                        {DATA.abilityKeys.map((k, i) => <option key={k} value={k}>{DATA.abilities[i]}</option>)}
                      </select></div>
                  ) : (meForm.kind === 'resistance' || meForm.kind === 'immunity') ? (
                    <div><label>Tipo de dano</label>
                      <select value={meForm.val} onChange={e => setMeForm({ ...meForm, val: e.target.value })}>
                        {DATA.damageTypes.map(t => <option key={t}>{t}</option>)}
                      </select></div>
                  ) : (
                    <div><label>Valor</label>
                      <input type="number" value={meForm.val} onChange={e => setMeForm({ ...meForm, val: e.target.value })} /></div>
                  )}
                </div>
                {meForm.kind === 'attrBonus' && (
                  <><label>Valor</label><input type="number" value={meForm.val} onChange={e => setMeForm({ ...meForm, val: e.target.value })} /></>
                )}
                <label>Ligado a (item ou magia, opcional)</label>
                <select value={meForm.link} onChange={e => setMeForm({ ...meForm, link: e.target.value })}>
                  <option value="">Sem vínculo (sempre ativo)</option>
                  {(c.items || []).map((it, i) => <option key={'i' + i} value={itemName(it)}>{itemName(it)}</option>)}
                  {(c.spells || []).map((s, i) => <option key={'s' + i} value={spellName(s)}>{spellName(s)}</option>)}
                </select>
                <div className="btnrow">
                  <button className="btn small" onClick={() => {
                    if (!meForm.name.trim()) { showToast('Dê um nome ao efeito.'); return; }
                    let effect;
                    if (meForm.kind === 'attrBonus') effect = { k: 'attrBonus', attr: meForm.attr, v: parseInt(meForm.val, 10) || 1 };
                    else if (meForm.kind === 'resistance' || meForm.kind === 'immunity') effect = { k: meForm.kind, v: DATA.damageTypes.includes(meForm.val) ? meForm.val : 'Fogo' };
                    else effect = { k: meForm.kind, v: parseInt(meForm.val, 10) || 1 };
                    upd(x => { x.manualEffects = [...(x.manualEffects || []), { name: meForm.name.trim(), effects: [effect], linkedTo: meForm.link || null, active: true }]; });
                    setMeForm({ name: '', kind: 'damageBonus', val: '2', attr: 'for', link: '' });
                    showToast('Efeito manual adicionado e conectado.');
                  }}>＋ Adicionar efeito</button>
                </div>
              </details>
              <div className="sheet-foot-actions">
                <button className="btn ghost small" onClick={() => editChar(c.id)}><Icon name="pencil" size={15} /> Editar</button>
                <button className="btn ghost small" onClick={() => duplicateChar(c.id)}><Icon name="dup" size={15} /> Duplicar</button>
                {confirmDeleteId === c.id ? (
                  <>
                    <span className="small">Excluir {c.name}?</span>
                    <button className="btn wine small" onClick={() => deleteChar(c.id)}>Excluir</button>
                    <button className="btn ghost small" onClick={() => setConfirmDeleteId(null)}>Cancelar</button>
                  </>
                ) : (
                  <button className="btn ghost small" onClick={() => setConfirmDeleteId(c.id)}><Icon name="trash" size={15} /> Excluir personagem</button>
                )}
              </div>
            </div>
          </div>
        ) : headerSummary}
        {tab !== 'dados' && <RollResult roll={roll} />}

        {tab === 'ataques' && (
          <>
            <div className="hud">
              <Rule>Combate</Rule>
              <div className="adv-row">
                <span className="adv-toggle" role="group" aria-label="Vantagem ou desvantagem">
                  <button className={adv === 'desvantagem' ? 'on' : ''} onClick={() => setAdv('desvantagem')}>DESV.</button>
                  <button className={adv === 'normal' ? 'on' : ''} onClick={() => setAdv('normal')}>NORMAL</button>
                  <button className={adv === 'vantagem' ? 'on' : ''} onClick={() => setAdv('vantagem')}>VANT.</button>
                </span>
                <button className={'insp-btn' + (c.inspiration ? ' on' : '')} aria-pressed={!!c.inspiration}
                  onClick={() => upd(x => { x.inspiration = !x.inspiration; })}>
                  {c.inspiration ? '★ Inspiração ativa' : '☆ Inspiração'}
                </button>
              </div>
              <div className="combat-tiles">
                <div className="tile"><b>{der.ac}</b><span>CA</span><span className="tile-note">{der.acBreakdown}</span></div>
                <div className="tile"><b>{sign(der.init)}</b><span>INICIATIVA</span>
                  <button className="btn small" onClick={() => rollCheck('Iniciativa', der.init, 'check', 'des')}><Icon name="dice" size={15} /> Rolar</button></div>
                <div className="tile"><b>{String(der.speed).replace('.', ',')} m</b><span>DESLOC.</span><span className="tile-note">{der.speedBreakdown}</span></div>
              </div>
              {vidaBlock}
              <label>Dano / cura</label>
              <div className="dmg-row">
                <button className="btn ghost dmg-step" aria-label="Diminuir quantidade" onClick={() => setDmgAmount(Math.max(0, (parseInt(dmgAmount, 10) || 0) - 1))}>−1</button>
                <input type="number" min="0" value={dmgAmount} aria-label="Quantidade de dano ou cura"
                  onChange={e => setDmgAmount(e.target.value)} />
                <button className="btn ghost dmg-step" aria-label="Aumentar quantidade" onClick={() => setDmgAmount((parseInt(dmgAmount, 10) || 0) + 1)}>+1</button>
                <select value={dmgType} onChange={e => setDmgType(e.target.value)} aria-label="Tipo de dano">
                  {DATA.damageTypes.map(t => (
                    <option key={t} value={t}>{t}{der.immunities.includes(t) ? ' (imune)' : der.resistances.includes(t) ? ' (resistência)' : der.vulnerabilities.includes(t) ? ' (vulnerável)' : ''}</option>
                  ))}
                </select>
              </div>
              <div className="btnrow">
                <button className="btn wine" onClick={applyDamage}><Icon name="sword" size={16} /> Dano</button>
                <button className="btn" onClick={applyHeal}><Icon name="heart" size={16} /> Cura</button>
              </div>
              <div className="temp-row">
                <span>PV temporários: <b>{c.tempHp || 0}</b></span>
                <span className="stepper">
                  <button aria-label="Menos PV temporários" onClick={() => upd(x => { x.tempHp = Math.max(0, (x.tempHp || 0) - 1); })}>−</button>
                  <button aria-label="Mais PV temporários" onClick={() => upd(x => { x.tempHp = (x.tempHp || 0) + 1; })}>＋</button>
                </span>
                <span className="small">absorvem dano antes dos PV; não acumulam entre fontes (vale o maior)</span>
              </div>
              <p className="small">Resistências: {der.resistances.join(', ') || '—'} · Imunidades: {der.immunities.join(', ') || '—'} · Vulnerabilidades: {der.vulnerabilities.join(', ') || '—'}</p>
              {c.concentrating ? (
                <p><b>Concentração:</b> {c.concentrating} (CD {concDC} no próximo dano sofrido){' '}
                  <button className="btn ghost small" onClick={() => {
                    if (der.autoFail.includes('con')) { showToast('Falha automática.'); return; }
                    const r = d20Roll(der, 'save', adv, 'con');
                    const total = r.total + der.saves.con + r.extra;
                    const ok = total >= concDC;
                    if (!ok) upd(x => { x.activeSpells = (x.activeSpells || []).filter(y => y !== x.concentrating); x.concentrating = null; });
                    showRoll('Concentração (CD ' + concDC + ')', total, 'd20 ' + r.total + ' ' + sign(der.saves.con) + (r.extraLabel ? ' · ' + r.extraLabel : '') + (ok ? ' — manteve!' : ' — quebrou.'), r.natural === 20, r.natural === 1);
                    pushHistory('Concentração CD ' + concDC + ': ' + total + (ok ? ' (manteve)' : ' (quebrou)'));
                  }}>Testar concentração</button>{' '}
                  <button className="btn ghost small" onClick={() => upd(x => { x.activeSpells = (x.activeSpells || []).filter(y => y !== x.concentrating); x.concentrating = null; })}>Encerrar</button>
                </p>
              ) : <p className="small">Nenhuma magia de concentração ativa.</p>}
              {(der.down || c.deathSaves.ok > 0 || c.deathSaves.fail > 0) && (
                <>
                  <Rule>Contra a morte</Rule>
                  <div className="death">
                    <span className="death-group">Sucessos <span className="pips">{[1, 2, 3].map(i => (
                      <button key={i} aria-label={'Sucesso ' + i} className={'pip ok' + (c.deathSaves.ok >= i ? ' on' : '')}
                        onClick={() => upd(x => { x.deathSaves.ok = x.deathSaves.ok === i ? i - 1 : i; })} />
                    ))}</span></span>
                    <span className="death-group">Falhas <span className="pips">{[1, 2, 3].map(i => (
                      <button key={i} aria-label={'Falha ' + i} className={'pip fail' + (c.deathSaves.fail >= i ? ' on' : '')}
                        onClick={() => upd(x => { x.deathSaves.fail = x.deathSaves.fail === i ? i - 1 : i; })} />
                    ))}</span></span>
                    <button className="btn ghost small" onClick={() => {
                      const r = d(20);
                      upd(x => {
                        if (r === 20) { x.hp = 1; x.deathSaves = { ok: 0, fail: 0 }; }
                        else if (r === 1) x.deathSaves.fail = Math.min(3, x.deathSaves.fail + 2);
                        else if (r >= 10) x.deathSaves.ok = Math.min(3, x.deathSaves.ok + 1);
                        else x.deathSaves.fail = Math.min(3, x.deathSaves.fail + 1);
                      });
                      showRoll('Teste contra a morte', r, r === 20 ? 'você acorda com 1 PV!' : r === 1 ? 'duas falhas!' : r >= 10 ? 'sucesso' : 'falha', r === 20, r === 1);
                      pushHistory('Teste contra a morte: ' + r);
                    }}><Icon name="dice" size={15} /> Rolar</button>
                  </div>
                  {c.deathSaves.ok >= 3 && <p className="small">Estabilizado: 3 sucessos. Você continua inconsciente com 0 PV até recuperar PV.</p>}
                  {c.deathSaves.fail >= 3 && <p className="small">3 falhas: morte pelas regras. Que os deuses tenham piedade.</p>}
                </>
              )}
            </div>

            <div className="hud">
              <Rule>Ataques</Rule>
              {virtualAttacks(c, der).map((a, i) => (
                <div className="hudcard" key={'v' + i}>
                  <div className="card-top">
                    <span className="medal"><Icon name={a.unarmed ? 'spark' : 'sword'} size={24} /></span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="card-title">{a.name}</div>
                      <div className="small">Acerto {sign(a.bonus)} · dano {a.damage}{sign(a.dmgBonus)}{a.type ? ' ' + a.type : ''} · {a.note}</div>
                      <div className="btnrow">
                        <button className="btn wine small" onClick={() => rollAttack(a)}>Atacar</button>
                        <button className="btn ghost small" onClick={() => rollAttackDamage(a)}>Dano</button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
              {(c.attacks || []).map((a, i) => {
                const attr = a.mod || 'for';
                const bonus = der.mods[attr] + (a.prof === false ? 0 : der.pb) + der.bonuses.attack + (a.magicBonus || 0) + (a.bonus || 0);
                const atk = { name: a.name, bonus, dmgBonus: der.mods[attr] + der.bonuses.damage + (a.magicBonus || 0), damage: a.damage || '1d6', type: a.type || '' };
                return (
                  <div className="hudcard" key={'m' + i}>
                    <div className="card-top">
                      <span className="medal"><Icon name="sword" size={24} /></span>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div className="card-title">{a.name} <span className="seal gold">MANUAL</span></div>
                        <div className="small">Acerto {sign(bonus)} · dano {atk.damage}{sign(atk.dmgBonus)}{a.type ? ' ' + a.type : ''} · {attr.toUpperCase()}</div>
                        <div className="btnrow">
                          <button className="btn wine small" onClick={() => rollAttack(atk)}>Atacar</button>
                          <button className="btn ghost small" onClick={() => rollAttackDamage(atk)}>Dano</button>
                          <button className="btn ghost small" onClick={() => upd(x => { x.attacks.splice(i, 1); })}>Excluir</button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
              <p className="small">Armas equipadas na Mochila viram ataques aqui automaticamente (acuidade, distância, monge e bônus mágico recalculados), junto do golpe desarmado.</p>
              <div className="btnrow">
                <button className="btn ghost small" onClick={() => setAttackForm(attackForm ? null : { name: '', damage: '1d8', mod: 'for', type: 'Cortante', bonus: 0 })}>＋ Ataque manual</button>
              </div>
              {attackForm && (
                <div className="manual-box">
                  <label>Nome</label>
                  <input type="text" value={attackForm.name} placeholder="Ex.: Mordida" onChange={e => setAttackForm({ ...attackForm, name: e.target.value })} />
                  <div className="form-grid">
                    <div><label>Dano (ex.: 2d6)</label>
                      <input type="text" value={attackForm.damage} onChange={e => setAttackForm({ ...attackForm, damage: e.target.value })} /></div>
                    <div><label>Atributo</label>
                      <select value={attackForm.mod} onChange={e => setAttackForm({ ...attackForm, mod: e.target.value })}>
                        {DATA.abilityKeys.map((k, i) => <option key={k} value={k}>{DATA.abilities[i]}</option>)}
                      </select></div>
                    <div><label>Tipo</label>
                      <select value={attackForm.type} onChange={e => setAttackForm({ ...attackForm, type: e.target.value })}>
                        {DATA.damageTypes.map(t => <option key={t}>{t}</option>)}
                      </select></div>
                    <div><label>Bônus extra de acerto</label>
                      <input type="number" value={attackForm.bonus} onChange={e => setAttackForm({ ...attackForm, bonus: e.target.value })} /></div>
                  </div>
                  <div className="btnrow">
                    <button className="btn small" onClick={() => {
                      if (!attackForm.name.trim()) { showToast('Dê um nome ao ataque.'); return; }
                      if (!parseExpr(attackForm.damage)) { showToast('Dano inválido — use algo como 1d8 ou 2d6.'); return; }
                      upd(x => { x.attacks = [...(x.attacks || []), { name: attackForm.name.trim(), damage: attackForm.damage.trim(), mod: attackForm.mod, type: attackForm.type, bonus: parseInt(attackForm.bonus, 10) || 0, prof: true }]; });
                      setAttackForm(null);
                    }}>Salvar ataque</button>
                  </div>
                </div>
              )}
            </div>

            <div className="hud">
              <Rule>Conjuração</Rule>
              {der.casterKind || CASTERS.includes(c.classId) ? (
                <>
                  <div className="form-grid">
                    <div><label>Atributo de conjuração</label>
                      <select value={der.castAttr || ''} onChange={e => upd(x => { x.castAttr = e.target.value || null; })}>
                        {DATA.abilityKeys.map((k, i) => <option key={k} value={k}>{DATA.abilities[i]}</option>)}
                      </select></div>
                    <div className="tile"><b>{der.dc}</b><span>CD DE MAGIA</span></div>
                    <div className="tile"><b>{sign(der.spellAttack)}</b><span>ATAQUE DE MAGIA</span></div>
                  </div>
                  <div className="slots-head">
                    <b>Espaços de magia</b>
                    <span className="small">{der.casterKind === 'pacto' ? 'Magia de pacto: volta no descanso curto' : 'voltam no descanso longo'}</span>
                    <span className="adv-toggle" role="group" aria-label="Modo dos espaços">
                      <button className={c.slots.mode !== 'manual' ? 'on' : ''} onClick={() => upd(x => { x.slots = { ...x.slots, mode: 'auto' }; })}>AUTOMÁTICO</button>
                      <button className={c.slots.mode === 'manual' ? 'on' : ''} onClick={() => upd(x => { x.slots = { ...x.slots, mode: 'manual', manualTotals: x.slots.manualTotals || [...der.slotTotals] }; })}>MANUAL</button>
                    </span>
                  </div>
                  {der.slotTotals.map((total, i) => {
                    if (!total && c.slots.mode !== 'manual') return null;
                    const used = Math.min(total, c.slots.used[i] || 0);
                    return (
                      <div className="slot-row" key={i}>
                        <span className="slot-label">{i + 1}º círculo</span>
                        <span className="slot-orbs">
                          {Array.from({ length: total }, (_, j) => (
                            <button key={j} className={'orb' + (j < used ? ' used' : '')}
                              aria-label={(j < used ? 'Restaurar' : 'Gastar') + ' espaço de ' + (i + 1) + 'º círculo'}
                              onClick={() => upd(x => {
                                const cur = x.slots.used[i] || 0;
                                x.slots = { ...x.slots, used: x.slots.used.map((u, k) => k === i ? (j < cur ? j : j + 1) : u) };
                              })}>{j < used ? '✕' : '●'}</button>
                          ))}
                          {!total && <span className="small">nenhum</span>}
                        </span>
                        <span className="small">{total - used}/{total}</span>
                        {c.slots.mode === 'manual' && (
                          <span className="stepper">
                            <button aria-label={'Menos espaços de ' + (i + 1) + 'º círculo'} onClick={() => upd(x => {
                              const mt = [...(x.slots.manualTotals || der.slotTotals)];
                              mt[i] = Math.max(0, (mt[i] || 0) - 1);
                              x.slots = { ...x.slots, manualTotals: mt };
                            })}>−</button>
                            <button aria-label={'Mais espaços de ' + (i + 1) + 'º círculo'} onClick={() => upd(x => {
                              const mt = [...(x.slots.manualTotals || der.slotTotals)];
                              mt[i] = Math.min(9, (mt[i] || 0) + 1);
                              x.slots = { ...x.slots, manualTotals: mt };
                            })}>＋</button>
                          </span>
                        )}
                      </div>
                    );
                  })}
                  {!der.slotTotals.some(t => t > 0) && <p className="small">Sem espaços neste nível ({cls.name} nível {c.level}).</p>}
                </>
              ) : <p className="small">{cls.name} não conjura magias pela classe. Magias adicionadas manualmente continuam utilizáveis abaixo.</p>}

              <Rule>Magias</Rule>
              {c.spells.length ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(circle => {
                const group = c.spells.map((s, i) => ({ s, i })).filter(({ s }) => (typeof s === 'object' ? (s.lv ?? 1) : 1) === circle);
                if (!group.length) return null;
                return (
                  <div key={circle}>
                    <h3 className="spell-circle">{circle === 0 ? 'Truques' : circle + 'º círculo'}</h3>
                    {group.map(({ s, i }) => {
                      const nm = spellName(s);
                      const active = (c.activeSpells || []).includes(nm);
                      const obj = typeof s === 'object' ? s : {};
                      const expanded = expandedSpell === i;
                      const chosen = Math.max(circle, castCircles[i] || circle);
                      return (
                        <div className={'hudcard' + (active ? ' equipped' : '')} key={i}>
                          <div className="card-top"><span className="medal"><Icon name="wand" size={24} /></span>
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <span className="card-title">{nm}</span>{' '}
                              {active && <span className="seal active">ATIVA</span>}{' '}
                              {obj.conc && <span className="seal gold">CONCENTRAÇÃO</span>}
                              <div className="small">{circle === 0 ? 'Truque' : circle + 'º círculo'}{obj.school ? ' · ' + obj.school : ''}{obj.range ? ' · ' + obj.range : ''}{obj.dur ? ' · ' + obj.dur : ''}{obj.dmg ? ' · dano ' + obj.dmg + ' ' + (obj.type || '') : ''}</div>
                              {expanded && <p>{obj.desc || 'Sem descrição na biblioteca SRD.'}</p>}
                              <div className="spell-controls">
                                {circle > 0 && (
                                  <label className="prep-toggle">
                                    <input type="checkbox" checked={obj.prepared !== false}
                                      onChange={e => upd(x => { x.spells[i] = { ...(typeof x.spells[i] === 'object' ? x.spells[i] : { name: nm }), prepared: e.target.checked }; })} />
                                    Preparada
                                  </label>
                                )}
                                {circle > 0 && !active && (
                                  <select aria-label={'Círculo para conjurar ' + nm} value={chosen}
                                    onChange={e => setCastCircles(prev => ({ ...prev, [i]: parseInt(e.target.value, 10) }))}>
                                    {[1, 2, 3, 4, 5, 6, 7, 8, 9].filter(n => n >= circle && (der.slotTotals[n - 1] || 0) > 0)
                                      .map(n => <option key={n} value={n}>{n}º círculo{n > circle ? ' (upcast)' : ''} · {Math.max(0, der.slotTotals[n - 1] - (c.slots.used[n - 1] || 0))} livre(s)</option>)}
                                  </select>
                                )}
                              </div>
                              <div className="btnrow">
                                <button className="btn small" onClick={() => castSpell(i)}>{active ? 'Encerrar efeito' : 'Conjurar'}</button>
                                <button className="btn ghost small" aria-expanded={expanded} onClick={() => setExpandedSpell(expanded ? null : i)}>
                                  {expanded ? 'Esconder descrição' : 'Descrição'}</button>
                                <button className="btn ghost small" onClick={() => upd(x => { x.spells.splice(i, 1); })}>Remover</button>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              }) : <p>Nenhuma magia no grimório.</p>}
              <div className="btnrow">
                <button className="btn" onClick={() => openLibrary(c.id, 'spell')}><Icon name="book" size={16} /> Adicionar da biblioteca</button>
              </div>
            </div>
          </>
        )}

        {tab === 'dados' && (
          <div className="hud">
            <Rule>Dados</Rule>
            {renderDiceBox()}
          </div>
        )}

        {tab === 'mochila' && (
          <div className="hud">
            <Rule>Tesouro</Rule>
            <div className="tesouro">
              {[['platina', 'PL', 'Platina', 'pl'], ['ouro', 'PO', 'Ouro', 'po'], ['electro', 'PE', 'Electro', 'pe'], ['prata', 'PP', 'Prata', 'pp'], ['cobre', 'PC', 'Cobre', 'pc']].map(([k, ab, l, cls2]) => (
                <div className="coin-cell" key={k}>
                  <div className={'coin-disc ' + cls2}>{ab}</div>
                  <input className="coin-input" type="number" min="0" value={c.coins[k] || 0} aria-label={'Moedas de ' + l}
                    onChange={e => upd(x => { x.coins[k] = Math.max(0, parseInt(e.target.value, 10) || 0); })} />
                  <div className="cname">{l}</div>
                  <div className="cbtns">
                    <button aria-label={'Tirar 1 ' + l} onClick={() => upd(x => { x.coins[k] = Math.max(0, (x.coins[k] || 0) - 1); })}>−</button>
                    <button aria-label={'Adicionar 1 ' + l} onClick={() => upd(x => { x.coins[k] = (x.coins[k] || 0) + 1; })}>＋</button>
                  </div>
                </div>
              ))}
            </div>
            <p className="small">Total equivalente: <b>{((c.coins.platina || 0) * 10 + (c.coins.ouro || 0) + (c.coins.electro || 0) * 0.5 + (c.coins.prata || 0) * 0.1 + (c.coins.cobre || 0) * 0.01).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} PO</b>
              {' '}· peso das moedas: {fmtKg(der.coinWeight)} kg</p>
            <Rule>Mochila</Rule>
            <p><b>Carga:</b> {fmtKg(der.weight)} kg / {fmtKg(der.carry)} kg (FOR × 7,5) {der.weight > der.carry ? '— sobrecarregado!' : ''}</p>
            <div className="hpbar seg">
              {Array.from({ length: 10 }, (_, i) => (
                <i key={i} style={{ background: i < Math.round(10 * der.weight / Math.max(1, der.carry)) ? (der.weight > der.carry ? 'var(--red)' : 'var(--gold2)') : '#3a2a12' }} />
              ))}
            </div>
            <p className="small">Sintonização: {der.attunedCount} / 3 itens mágicos. Equipar aplica o efeito na ficha; item que exige sintonização só funciona sintonizado.</p>
            {c.items.length > 4 && (
              <input type="text" placeholder="Buscar na mochila…" value={bagSearch} onChange={e => setBagSearch(e.target.value)} />
            )}
            {c.items.map((it, i) => ({ it, i })).filter(({ it }) => !bagSearch || norm(itemName(it)).includes(norm(bagSearch))).map(({ it, i }) => {
              const obj = typeof it === 'object' ? it : { name: it, qty: 1, weight: 0 };
              const cat = findCatalogItem(obj.name);
              const requires = obj.requiresAttunement ?? (cat ? !!cat.attune : false);
              const consumable = /poção|pocao/i.test(obj.name) || obj.cat === 'Consumível' || obj.type === 'Poção';
              const expanded = expandedItem === i;
              const icon = obj.cat === 'Armadura' || norm(obj.name) === 'escudo' ? 'shield'
                : obj.cat === 'Arma' ? 'sword' : consumable ? 'flask' : requires ? 'ring' : 'bag';
              return (
                <div className={'hudcard' + (obj.equipped ? ' equipped' : '')} key={i}>
                  <div className="card-top">
                    <span className="medal"><Icon name={icon} size={24} /></span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <span className="card-title">{obj.name}</span>{' '}
                      <span className="small">×{obj.qty || 1} · {fmtKg((obj.weight || 0) * (obj.qty || 1))} kg</span>{' '}
                      {obj.equipped && <span className="seal active">EQUIPADO</span>}{' '}
                      {obj.attuned && <span className="seal gold">SINTONIZADO</span>}
                      {expanded && <p className="small">{obj.desc || 'Sem descrição na biblioteca SRD.'}</p>}
                      <div className="btnrow">
                        <button className="btn small" onClick={() => upd(x => { const item = x.items[i]; if (typeof item === 'object') item.equipped = item.equipped === false; })}>
                          {obj.equipped ? 'Desequipar' : 'Equipar'}</button>
                        {requires && (
                          <button className="btn ghost small" onClick={() => {
                            if (!obj.attuned && der.attunedCount >= 3) {
                              showToast('Limite de sintonização: você já está sintonizado com 3 itens mágicos. Quebre uma sintonia antes de sintonizar ' + obj.name + '.');
                              return;
                            }
                            upd(x => { const item = x.items[i]; item.attuned = !item.attuned; if (item.attuned) item.equipped = true; });
                          }}>{obj.attuned ? 'Quebrar sintonia' : 'Sintonizar'}</button>
                        )}
                        {consumable && (obj.qty || 1) > 0 && (
                          <button className="btn gold small" onClick={() => {
                            const isHealing = /cura/i.test(obj.name);
                            let msg = obj.name + ' usado.';
                            upd(x => {
                              const item = x.items[i];
                              item.qty = Math.max(0, (item.qty || 1) - 1);
                              if (item.qty === 0) { item.equipped = false; item.attuned = false; }
                            });
                            if (isHealing) {
                              const heal = d(4) + d(4) + 2;
                              const after = Math.min(der.maxHp, c.hp + heal);
                              upd(x => { x.hp = after; if (after > 0) x.deathSaves = { ok: 0, fail: 0 }; });
                              msg = obj.name + ': curou ' + heal + ' PV (2d4+2). PV ' + c.hp + ' → ' + after + '.';
                              showRoll(obj.name, heal, 'cura 2d4+2');
                            }
                            showToast(msg);
                          }}>{/poção|pocao/i.test(obj.name) ? 'Beber' : 'Usar'}</button>
                        )}
                        <span className="stepper" aria-label={'Quantidade de ' + obj.name}>
                          <button aria-label="Diminuir quantidade" onClick={() => upd(x => {
                            const item = x.items[i];
                            item.qty = Math.max(0, (item.qty || 1) - 1);
                            if (item.qty === 0) { item.equipped = false; item.attuned = false; }
                          })}>−</button>
                          <b>{obj.qty || 1}</b>
                          <button aria-label="Aumentar quantidade" onClick={() => upd(x => { x.items[i].qty = (x.items[i].qty || 1) + 1; })}>＋</button>
                        </span>
                        <button className="btn ghost small" aria-expanded={expanded} onClick={() => setExpandedItem(expanded ? null : i)}>
                          {expanded ? 'Esconder' : 'Detalhes'}</button>
                        <button className="btn ghost small" onClick={() => upd(x => { x.items.splice(i, 1); })}>Remover</button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
            {!c.items.length && <p className="muted">Mochila vazia. Adicione equipamentos e itens mágicos da biblioteca.</p>}
            <div className="btnrow">
              <button className="btn" onClick={() => openLibrary(c.id, 'equip')}><Icon name="book" size={16} /> Adicionar da biblioteca</button>
            </div>
          </div>
        )}

        {tab === 'historia' && (
          <>
            <section className="card parchment-story">
              <Rule>Entenda seu personagem</Rule>
              {[
                [race.name, race.bonus, race.desc, race.play],
                [findOrigin(c.originId).name, '', findOrigin(c.originId).desc, findOrigin(c.originId).play],
                [cls.name, 'Dado de vida d' + cls.die + ' · ' + cls.primary, cls.desc, cls.play],
                [c.subclass || 'Sem subclasse', '', 'Sua especialização dentro da classe.', 'Define seu estilo de jogo dentro de ' + cls.name + '.'],
                [findBg(c.backgroundId).name, 'Perícias: ' + findBg(c.backgroundId).skills.join(' e '), findBg(c.backgroundId).desc, findBg(c.backgroundId).play],
                [findAlign(c.alignment).name, '', findAlign(c.alignment).desc, findAlign(c.alignment).play],
              ].map(([title, tagline, desc, play]) => (
                <details key={title} className="guide-details">
                  <summary>{title}</summary>
                  <Guide title={title} tagline={tagline} desc={desc} play={play} />
                </details>
              ))}
            </section>
            <section className="card parchment-story">
              <Rule>Sua história</Rule>
              <p className="muted">Salvamento automático enquanto você digita.</p>
              {STORY_FIELDS.map(([key, label, placeholder]) => (
                <div key={key}>
                  <label htmlFor={'story-' + key}>{label}</label>
                  <textarea id={'story-' + key} value={(c.storyNotes && c.storyNotes[key]) || ''} placeholder={placeholder}
                    onChange={e => upd(x => {
                      x.storyNotes = { ...(x.storyNotes || {}), [key]: e.target.value };
                      if (key === 'historia') x.story = e.target.value;
                    })} />
                </div>
              ))}
              <p className="small">{warning ? 'Não consegui salvar — veja o aviso no topo e exporte um backup.' : 'Salvo neste navegador.'}</p>
            </section>
          </>
        )}
        <nav className="bottom-nav" aria-label="Abas do personagem">
          <div className="nav-inner">
            {[['ficha', 'shield', 'FICHA'], ['ataques', 'sword', 'ATAQUES'], ['dados', 'dice', 'DADOS'], ['mochila', 'bag', 'MOCHILA'], ['historia', 'scroll', 'HISTÓRIA']].map(([k, ic, l]) => (
              <button key={k} className={(tab === k ? 'on ' : '') + (k === 'dados' ? 'nav-dice' : '')} aria-current={tab === k ? 'page' : undefined}
                onClick={() => { setTab(k); setRoll(null); window.scrollTo(0, 0); }}>
                <span className="nic"><Icon name={ic} size={22} /></span>{l}
                {k === 'dados' && history.length > 0 && <span className="dot" />}
              </button>
            ))}
          </div>
        </nav>
      </>
    );
  }

  return (
    <>
      {toast && <div className="toast" role="status">{toast}</div>}
      <main className={view === 'sheet' ? 'with-nav sheet-main' : ''}>
        {warning && (
          <div className="storage-warning" role="alert">
            <b>Não consegui salvar neste navegador.</b> {warning} Exporte um backup (na tela inicial, “Seus dados e backup”) e libere espaço removendo imagens grandes ou personagens antigos. Suas alterações continuam na tela, mas podem se perder ao fechar.
          </div>
        )}
        {view === 'list' && renderHome()}
        {view === 'create' && renderCreate()}
        {view === 'edit' && renderEdit()}
        {view === 'sheet' && renderSheet()}
      </main>
      {renderLibrary()}
    </>
  );
}
