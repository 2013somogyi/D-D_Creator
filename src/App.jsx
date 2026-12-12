import React, { useEffect, useMemo, useRef, useState } from 'react';
import { DATA, CATALOG } from './data.js';
import {
  mod, modStr, d, roll4d6, pick, norm, PRIMARY, CASTERS,
  findRace, findClass, findBg, findOrigin, findAlign, moodOf,
  spellName, itemName, findCatalogItem, computeDerived, buildImagePrompt,
  buildCharacter, autoFillCharacter, parseExpr, doRoll, d20Roll,
  addCatalogToChar, addManualToChar,
} from './rules.js';
import { HERO_PARTY, portraitFor } from './portraits.js';
import {
  KEY, HKEY, onStorageWarning, loadChars, loadHistory, saveChars, saveHistory,
  readDrafts, writeDrafts, makeBackup, parseBackup, mergeImported, compressImageFile,
} from './storage.js';

const XP_NEXT = [0, 300, 900, 2700, 6500, 14000, 23000, 34000, 48000, 64000, 85000, 100000, 120000, 140000, 165000, 195000, 225000, 265000, 305000, 355000];
const clone = o => JSON.parse(JSON.stringify(o));
const sign = n => (n >= 0 ? '+' + n : '' + n);

function Portrait({ c, preview }) {
  const cls = c.classId ? findClass(c.classId) : null, race = findRace(c.raceId);
  const identity = [race.name, cls ? cls.name : 'classe a escolher', c.subclass].filter(Boolean).join(' · ');
  return (
    <div className={'portrait ' + moodOf(c) + (preview ? ' preview' : '')}>
      <img src={portraitFor(c)} alt={'Retrato de ' + (c.name || (cls ? cls.name : 'aventureiro'))} />
      <div className="p-shade" />
      <div className="p-text">
        <div className="pname">{c.name || 'Seu herói'}</div>
        <div className="psub">{identity}</div>
      </div>
    </div>
  );
}
function Thumb({ c }) {
  return (
    <div className="thumb">
      <img src={portraitFor(c)} alt="" />
      <span className="lv">Nível {c.level}</span>
    </div>
  );
}
function Guide({ title, tagline, desc, gains, play, combines, image, extra }) {
  return (
    <div className="guide">
      <div className="gtitle">{title}</div>
      {tagline && <div className="gtag">{tagline}</div>}
      <div>{desc}</div>
      {gains && <p className="gsec">✨ <b>Na prática, você ganha:</b> {gains}</p>}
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
        {items.map(i => <option key={i[valueKey]} value={i[valueKey]}>{i[labelKey]}</option>)}
      </select>
    </>
  );
}
function RollResult({ roll }) {
  if (!roll) return null;
  return (
    <div className={'result' + (roll.crit ? ' crit' : '')} role="status">
      <span className="diamond">{roll.total}</span>
      <span>{roll.label}{roll.detail ? ' — ' + roll.detail : ''}{roll.crit ? <b> CRÍTICO!</b> : null}</span>
    </div>
  );
}
function Rule({ children }) {
  return <div className="rule"><span className="diamond-dot" />{children}<span className="diamond-dot" /></div>;
}

export default function App() {
  const [chars, setChars] = useState(loadChars);
  const [history, setHistory] = useState(loadHistory);
  const [warning, setWarning] = useState(null);
  const [view, setView] = useState('list');
  const [currentId, setCurrentId] = useState(null);
  const [tab, setTab] = useState('ficha');
  const [adv, setAdv] = useState('normal');
  const [roll, setRoll] = useState(null);
  const [autoFilled, setAutoFilled] = useState(0);
  const [backupStatus, setBackupStatus] = useState('');
  const [partySearch, setPartySearch] = useState('');
  const [partySort, setPartySort] = useState('recentes');
  const [showDice, setShowDice] = useState(false);
  const backupRef = useRef(null);
  const charsRef = useRef(chars); charsRef.current = chars;
  const historyRef = useRef(history); historyRef.current = history;

  useEffect(() => { onStorageWarning(msg => setWarning(msg)); }, []);
  // Autosave em toda alteração (mesmas chaves da versão estática).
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
    return () => {
      window.removeEventListener('beforeunload', flush);
      document.removeEventListener('visibilitychange', vis);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const current = chars.find(c => c.id === currentId) || null;
  const der = useMemo(() => (current ? computeDerived(current) : null), [current]);

  function updateChar(id, fn) {
    setChars(prev => prev.map(c => {
      if (c.id !== id) return c;
      const copy = clone(c); fn(copy); return copy;
    }));
  }
  function pushHistory(text) { setHistory(prev => [text, ...prev].slice(0, 50)); }
  function showRoll(label, total, detail, crit) {
    setRoll({ label, total, detail, crit: !!crit });
  }
  function openSheet(id) {
    setChars(prev => prev.map(c => {
      if (c.id !== id) return c;
      const { char, count } = autoFillCharacter(c);
      setAutoFilled(count);
      return char;
    }));
    setCurrentId(id); setTab('ficha'); setRoll(null); setView('sheet');
    window.scrollTo(0, 0);
  }
  function deleteChar(id) {
    if (!confirm('Excluir este personagem?')) return;
    setChars(prev => prev.filter(c => c.id !== id));
    if (currentId === id) { setCurrentId(null); setView('list'); }
  }
  function duplicateChar(id) {
    const c = chars.find(x => x.id === id); if (!c) return;
    const copy = clone(c);
    copy.id = 'c' + Date.now().toString(36) + Math.floor(Math.random() * 999);
    copy.name = c.name + ' (cópia)';
    setChars(prev => [...prev, copy]);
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
    try { text = await file.text(); } catch (e) { alert('Não consegui ler esse arquivo.'); return; }
    const { imported, diceHistory, error } = parseBackup(text);
    if (error) { alert(error); return; }
    if (!confirm('Importar ' + imported.length + ' personagem(ns) deste backup?\n\nVocê tem ' + chars.length + ' personagem(ns) salvos neste navegador.')) return;
    const replace = chars.length === 0 || confirm('OK = SUBSTITUIR os personagens atuais pelos do backup.\nCancelar = MESCLAR (manter os atuais e acrescentar os do backup).');
    const next = replace ? imported : mergeImported(chars, imported);
    setChars(next);
    if (diceHistory) setHistory(diceHistory);
    if (!saveChars(next)) alert('Importei na tela, mas não consegui salvar neste navegador (espaço cheio?). Veja o aviso no topo.');
    setCurrentId(null); setView('list');
    setBackupStatus('Backup importado: agora são ' + next.length + ' personagem(ns) salvos neste navegador.');
  }

  /* ---------- dados (componente reutilizado) ---------- */
  const [diceExpr, setDiceExpr] = useState('1d20');
  const [selectedDie, setSelectedDie] = useState(20);
  function DiceBox() {
    const expr = diceExpr, setExpr = setDiceExpr;
    const selected = selectedDie, setSelected = setSelectedDie;
    function rollExpr(value) {
      const e = (value ?? expr).trim();
      const r = doRoll(e);
      if (!r) { showRoll('Expressão inválida. Use algo como 2d6+3 ou 1d20.', '—', ''); return; }
      const crit = r.p.sides === 20 && r.rolls[0] === 20;
      showRoll(e, r.total, r.rolls.join(' + ') + (r.p.bonus ? ' ' + sign(r.p.bonus) : ''), crit);
      pushHistory(`${e} → ${r.rolls.join(' + ')}${r.p.bonus ? ' ' + sign(r.p.bonus) : ''} = ${r.total}${adv !== 'normal' ? ' (' + adv + ')' : ''}`);
    }
    return (
      <div>
        <div className="dice">
          {[4, 6, 8, 10, 12, 20, 100].map(n => (
            <button key={n} className={selected === n ? 'on' : ''}
              onClick={() => { setSelected(n); setExpr('1d' + n); rollExpr('1d' + n); }}>d{n}</button>
          ))}
        </div>
        <label>Expressão (ex.: 2d6+3, 1d20+5)</label>
        <input type="text" value={expr} onChange={e => setExpr(e.target.value)} placeholder="1d20" />
        <div className="btnrow">
          <button className="btn gold" onClick={() => rollExpr()}>🎲 Rolar</button>
        </div>
        <div className="adv-row" style={{ marginTop: 12 }}>
          <span className="adv-toggle" role="group" aria-label="Vantagem ou desvantagem">
            <button className={adv === 'desvantagem' ? 'on' : ''} onClick={() => setAdv('desvantagem')}>DESV.</button>
            <button className={adv === 'normal' ? 'on' : ''} onClick={() => setAdv('normal')}>NORMAL</button>
            <button className={adv === 'vantagem' ? 'on' : ''} onClick={() => setAdv('vantagem')}>VANT.</button>
          </span>
        </div>
        <p className="small">Modo atual: <b>{adv}</b>{der && (der.attAdv || der.attDis || der.checkDis) ? ' · Condições ativas podem impor vantagem/desvantagem nas rolagens.' : ''}</p>
        <RollResult roll={roll} />
        <h3>Histórico</h3>
        <ul className="history">
          {history.slice(0, 20).map((h, i) => <li key={i}><span className="hmedal">🎲</span><span>{h}</span></li>)}
          {!history.length && <li><span className="hmedal">🎲</span><span>Nenhuma rolagem ainda.</span></li>}
        </ul>
        <button className="btn ghost small" onClick={() => setHistory([])}>Limpar histórico</button>
      </div>
    );
  }

  /* ---------- tela inicial / party ---------- */
  function Home() {
    const q = norm(partySearch);
    let list = chars.map((c, i) => ({ c, i })).filter(({ c }) => !q || norm(c.name).includes(q) || norm(findRace(c.raceId).name).includes(q) || norm(findClass(c.classId).name).includes(q));
    list = [...list].sort((a, b) => partySort === 'nivel' ? b.c.level - a.c.level
      : partySort === 'classe' ? findClass(a.c.classId).name.localeCompare(findClass(b.c.classId).name)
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
          <button className="btn block" onClick={() => setView('choice')}>＋ Criar personagem</button>
          <button className="btn parchment block" onClick={() => openLibrary(null, 'list')}>📖 Biblioteca: magias e itens com descrição</button>
        </div>
        <p className="small lib-note">A Biblioteca tem {CATALOG.spells.length} magias, {CATALOG.equipment.length} equipamentos e {CATALOG.magicItems.length} itens mágicos do SRD, com descrição completa em português — busca local, sem internet. O total do SRD é 319 magias, 237 equipamentos e 362 itens mágicos; o restante pode ser cadastrado manualmente dentro da Biblioteca.</p>
        {chars.length > 0 && (
          <div className="searchrow">
            <input type="text" placeholder="Buscar por nome, raça ou classe..." value={partySearch} onChange={e => setPartySearch(e.target.value)} />
            <select value={partySort} onChange={e => setPartySort(e.target.value)} aria-label="Ordenar">
              <option value="recentes">Recentes</option>
              <option value="nome">Nome</option>
              <option value="nivel">Nível</option>
              <option value="classe">Classe</option>
            </select>
          </div>
        )}
        {!chars.length && <div className="empty-note">Sua mesa está vazia. Toque em “Criar personagem” — se for o seu primeiro, a criação guiada explica cada escolha.</div>}
        {chars.length > 0 && !list.length && <div className="empty-note">Nenhum personagem encontrado nessa busca.</div>}
        <div className="chargrid">
          {list.map(c => {
            const d2 = computeDerived(c);
            const pct = Math.max(0, Math.min(100, Math.round(100 * (c.hp ?? 0) / Math.max(1, d2.maxHp))));
            const identity = [findRace(c.raceId).name, findClass(c.classId).name, c.subclass, findOrigin(c.originId).name].filter(Boolean).join(' · ');
            return (
              <article className="charcard" key={c.id} onClick={() => openSheet(c.id)}>
                <div className="row">
                  <Thumb c={c} />
                  <div className="cinfo">
                    <div className="cname">{c.name}</div>
                    <div className="csub">{identity}</div>
                    <div className="hp-line">
                      <span className="heart">♥</span><span>{c.hp}/{d2.maxHp}</span>
                      <div className={'hpbar' + (pct < 30 ? ' low' : '')}><i style={{ width: pct + '%' }} /></div>
                    </div>
                    <div className="pills">
                      <span className="pill">CA <b>{d2.ac}</b></span>
                      <span className="pill">Iniciativa <b>{sign(d2.init)}</b></span>
                      <span className="pill">Percepção passiva <b>{d2.passive['Percepção']}</b></span>
                    </div>
                  </div>
                </div>
                <div className="cfoot">
                  <button className="btn ghost small" onClick={e => { e.stopPropagation(); duplicateChar(c.id); }}>Duplicar</button>
                  <button className="btn ghost small" onClick={e => { e.stopPropagation(); deleteChar(c.id); }}>Excluir</button>
                </div>
              </article>
            );
          })}
        </div>
        <section className="card backup-card">
          <h2>Seus dados e backup</h2>
          <p className="small">Tudo fica salvo <b>neste navegador e neste aparelho</b>, no endereço em que você abriu o site (por exemplo, o link da Vercel). Não há conta, servidor nem banco de dados: <b>não sincroniza</b> com outro celular, computador ou navegador, e abrir por outro endereço é como começar do zero. Se você limpar os dados do navegador, os personagens somem daqui — exporte um backup de vez em quando.</p>
          <div className="btnrow">
            <button className="btn gold small" onClick={exportBackup}>⬇ Exportar backup (JSON)</button>
            <button className="btn ghost small" onClick={() => backupRef.current && backupRef.current.click()}>⬆ Importar backup</button>
          </div>
          <input ref={backupRef} type="file" accept="application/json,.json" style={{ display: 'none' }}
            onChange={e => { importBackup(e.target.files[0]); e.target.value = ''; }} />
          {backupStatus && <p className="small">{backupStatus}</p>}
        </section>
        <button className="dice-fab" aria-label="Abrir rolador de dados" onClick={() => setShowDice(true)}>🎲</button>
        {showDice && (
          <div className="sheet-overlay" onClick={() => setShowDice(false)}>
            <div className="sheet-panel" onClick={e => e.stopPropagation()}>
              <h2>Rolador de dados</h2>
              {DiceBox()}
              <div className="btnrow"><button className="btn ghost" onClick={() => setShowDice(false)}>Fechar</button></div>
            </div>
          </div>
        )}
      </>
    );
  }

  /* ---------- criação ---------- */
  const defaultAttrs = { for: 15, des: 14, con: 13, int: 12, sab: 10, car: 8 };
  const [createMode, setCreateMode] = useState('guided');
  const [createStep, setCreateStep] = useState(1);
  const [form, setForm] = useState(() => {
    const dr = readDrafts().create || {};
    const classId = dr.classId || '';
    return {
      name: dr.name || '', playerName: dr.playerName || '', raceId: dr.raceId || 'humano', originId: dr.originId || 'vilarejo',
      backgroundId: dr.backgroundId || 'heroi', alignment: dr.alignment || 'NB',
      classId, subclass: classId ? (dr.subclass || findClass(classId).subclasses[0]?.name || '') : '',
      story: dr.story || '', attrs: { ...defaultAttrs, ...(dr.attrs || {}) },
    };
  });
  const [draftRecovered] = useState(() => { const dr = readDrafts().create; return !!(dr && (dr.name || dr.story)); });
  useEffect(() => {
    if (view !== 'create') return;
    const drafts = readDrafts();
    drafts.create = { mode: createMode, ...form };
    writeDrafts(drafts);
  }, [form, createMode, view]);
  function setFormField(k, v) {
    setForm(prev => {
      const next = { ...prev, [k]: v };
      if (k === 'classId') next.subclass = v ? (findClass(v).subclasses[0]?.name || '') : '';
      return next;
    });
  }
  function clearCreateDraft() { const drafts = readDrafts(); delete drafts.create; writeDrafts(drafts); }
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
    const rolls = [roll4d6(), roll4d6(), roll4d6(), roll4d6(), roll4d6(), roll4d6()].sort((a, b) => b - a);
    const attrs = {};
    orderedKeys(form.classId).forEach((k, i) => attrs[k] = rolls[i]);
    setForm(prev => ({ ...prev, attrs }));
  }
  function randomCharacter() {
    const race = pick(DATA.races), cls = pick(DATA.classes), sub = pick(cls.subclasses);
    const rolls = [roll4d6(), roll4d6(), roll4d6(), roll4d6(), roll4d6(), roll4d6()].sort((a, b) => b - a);
    const attrs = {};
    orderedKeys(cls.id).forEach((k, i) => attrs[k] = rolls[i]);
    const name = pick(race.names);
    setForm({
      name, playerName: form.playerName || '', raceId: race.id, originId: pick(DATA.origins).id,
      backgroundId: pick(DATA.backgrounds).id, alignment: pick(DATA.alignments).id,
      classId: cls.id, subclass: sub.name, story: pick(DATA.storyHooks), attrs,
    });
    setCreateStep(3);
    alert(`Herói sorteado: ${name}, ${race.name} ${cls.name} (${sub.name})! Revise e toque em “Salvar personagem”.`);
  }
  function saveCharacter() {
    if (!form.name.trim()) { alert('Dê um nome ao personagem — ou use “Sugerir nome pela raça”.'); return; }
    if (!form.classId) { alert('Escolha uma classe no passo 2 — é ela que define como você luta e usa magia.'); setCreateStep(2); return; }
    const char = buildCharacter({ ...form, name: form.name.trim() });
    setChars(prev => [...prev, char]);
    clearCreateDraft();
    setForm({ name: '', playerName: '', raceId: 'humano', originId: 'vilarejo', backgroundId: 'heroi', alignment: 'NB', classId: '', subclass: '', story: '', attrs: { ...defaultAttrs } });
    setView('list');
  }
  function Create() {
    const guided = createMode === 'guided';
    const race = findRace(form.raceId), org = findOrigin(form.originId), bg = findBg(form.backgroundId),
      al = findAlign(form.alignment), cls = form.classId ? findClass(form.classId) : null;
    const sub = cls ? (cls.subclasses.find(x => x.name === form.subclass) || cls.subclasses[0]) : null;
    return (
      <>
        <div className="screen-head">
          <button className="back-circle" aria-label="Voltar" onClick={() => setView('choice')}>←</button>
          <div>
            <h2>{guided ? 'Criar meu primeiro personagem' : 'Novo personagem'}</h2>
            <div className="sub">{guided ? 'Novo no D&D? Comece por aqui — cada escolha é explicada.' : 'Direto, sem explicações de iniciante. Só os campos e os dados.'}</div>
          </div>
        </div>
        <div className="home-actions">
          <button className="btn parchment block" onClick={randomCharacter}>🎲 Personagem aleatório</button>
        </div>
        <Portrait preview c={{ ...form, level: 1, image: null }} />
        <p className="small" style={{ textAlign: 'center' }}>{cls
          ? 'Retrato pintado da classe ' + cls.name + (form.alignment.endsWith('M') ? ', com clima sombrio pela tendência.' : form.alignment.endsWith('B') ? ', com luz heroica pela tendência.' : '.') + ' Depois de criado, você pode enviar sua própria imagem na edição.'
          : 'Escolha uma classe no passo 2 e o retrato pintado dela aparece aqui.'}</p>
        <section className="card">
          <div className="steps">
            {['1 · Origem', '2 · Classe', '3 · Atributos'].map((l, i) => (
              <span key={l} className={createStep === i + 1 ? 'on' : ''}>{l}</span>
            ))}
          </div>
          <div className="progress"><i style={{ width: createStep * 33 + '%' }} /></div>
          <p className="small">Passo {createStep} de 3</p>
          {draftRecovered && <p className="small">↩️ Rascunho recuperado deste navegador — continue de onde parou, ou cancele para descartar.</p>}
          {createStep === 1 && (
            <div>
              <label>Nome do personagem *</label>
              <input type="text" value={form.name} placeholder="Ex.: Lyra Ventania" onChange={e => setFormField('name', e.target.value)} />
              <div className="btnrow"><button className="btn ghost small" onClick={() => setFormField('name', pick(race.names))}>Sugerir nome pela raça</button></div>
              <Select label="Raça / espécie" value={form.raceId} onChange={v => setFormField('raceId', v)} items={DATA.races} />
              {guided && <Guide title={race.name} tagline={race.bonus} desc={race.desc}
                gains={race.traits.join(' · ') + ' · Deslocamento ' + race.speed + ' m · Tamanho ' + race.size}
                play={race.play} combines="qualquer classe — a raça muda o corpo e os sentidos, a classe muda o ofício."
                image={'o retrato mostra a classe; a raça aparece no nome e na identidade da ficha (' + race.name + ').'} />}
              <Select label="Origem" value={form.originId} onChange={v => setFormField('originId', v)} items={DATA.origins} />
              {guided && <Guide title={org.name} desc={org.desc} play={org.play}
                gains="um passado e um lugar no mundo para o mestre usar nas histórias."
                combines="a raça e o antecedente que você escolher — é de onde você veio."
                image="o clima da origem entra no prompt de imagem da edição." />}
              <Select label="Antecedente" value={form.backgroundId} onChange={v => setFormField('backgroundId', v)} items={DATA.backgrounds} />
              {guided && <Guide title={bg.name} desc={bg.desc} play={bg.play}
                gains={'perícias ' + bg.skills.join(' e ') + ' · equipamento inicial: ' + bg.gear}
                combines="qualquer classe — é o que você fazia antes de virar aventureiro."
                image="o antecedente entra no prompt de imagem da edição." />}
              <Select label="Tendência" value={form.alignment} onChange={v => setFormField('alignment', v)} items={DATA.alignments} />
              {guided && <Guide title={al.name} desc={al.desc} play={al.play}
                gains="um norte para interpretar: como seu personagem age quando ninguém está olhando."
                combines="o grupo da mesa — tendências muito opostas geram atrito divertido."
                image={form.alignment.endsWith('M') ? 'o retrato ganha clima sombrio.' : form.alignment.endsWith('B') ? 'o retrato ganha luz heroica.' : 'o retrato fica neutro, sem luz nem sombra extras.'} />}
              <label>Nome do jogador</label>
              <input type="text" value={form.playerName} placeholder="Quem vai jogar com ele?" onChange={e => setFormField('playerName', e.target.value)} />
              <div className="btnrow"><button className="btn block" onClick={() => setCreateStep(2)}>Continuar →</button></div>
            </div>
          )}
          {createStep === 2 && (
            <div>
              <Select label="Classe" value={form.classId} onChange={v => setFormField('classId', v)} items={DATA.classes} placeholder="Escolha uma classe..." />
              {guided && cls && <Guide title={cls.name} tagline={'Dado de vida d' + cls.die + ' · atributo principal: ' + cls.primary} desc={cls.desc}
                gains={'salvaguardas de ' + cls.saves.join(' e ') + ' · dado de vida d' + cls.die}
                play={cls.play} combines="a raça que você escolheu — não existe combinação errada para começar."
                image={'o retrato pintado de ' + cls.name + ' aparece no topo e na ficha.'} />}
              <label>Subclasse</label>
              <select value={form.subclass} disabled={!cls} onChange={e => setFormField('subclass', e.target.value)}>
                {!cls && <option value="">Classe primeiro</option>}
                {cls && cls.subclasses.map(x => <option key={x.name} value={x.name}>{x.name}</option>)}
              </select>
              {guided && sub && <Guide title={sub.name} tagline={'Desbloqueia no nível ' + sub.unlock} desc={sub.desc}
                gains="o seu estilo dentro da classe, com poderes próprios."
                play="É o seu estilo dentro da classe. Antes do nível de desbloqueio, você joga com a classe base — sem problema para iniciantes."
                combines={cls.name + ' — a subclasse só existe dentro dela.'}
                image="a subclasse entra na identidade da ficha e no prompt de imagem." />}
              <div className="btnrow">
                <button className="btn ghost" onClick={() => setCreateStep(1)}>← Voltar</button>
                <button className="btn" onClick={() => setCreateStep(3)}>Continuar →</button>
              </div>
            </div>
          )}
          {createStep === 3 && (
            <div>
              <Rule>Atributos</Rule>
              <p className="muted">O modificador é o que você soma nas rolagens: 10–11 dá +0, 12–13 dá +1, 14–15 dá +2, e assim por diante.</p>
              <div className="btnrow">
                <button className="btn gold small" onClick={applyStandardArray}>Usar conjunto padrão (15, 14, 13, 12, 10, 8)</button>
                <button className="btn small" onClick={rollAttributes}>🎲 Rolar 4d6 (descartar o menor)</button>
              </div>
              <div className="attrgrid" style={{ marginTop: 12 }}>
                {DATA.abilityKeys.map((k, i) => (
                  <div className="attr" key={k}>
                    <b>{DATA.abilities[i]}</b>
                    <div className="mod">{modStr(form.attrs[k])}</div>
                    <input type="number" min="3" max="20" value={form.attrs[k]}
                      onChange={e => setForm(prev => ({ ...prev, attrs: { ...prev.attrs, [k]: Math.max(3, Math.min(20, parseInt(e.target.value) || 10)) } }))} />
                    <button className="btn ghost rollbtn" onClick={() => setForm(prev => ({ ...prev, attrs: { ...prev.attrs, [k]: roll4d6() } }))}>🎲 4d6</button>
                  </div>
                ))}
              </div>
              <label>História / gancho (opcional)</label>
              <textarea value={form.story} placeholder="Ex.: procura alguém que desapareceu..." onChange={e => setFormField('story', e.target.value)} />
              <div className="btnrow"><button className="btn ghost small" onClick={() => setFormField('story', pick(DATA.storyHooks))}>Sugerir gancho de história</button></div>
              <div className="btnrow">
                <button className="btn ghost" onClick={() => setCreateStep(2)}>← Voltar</button>
                <button className="btn" onClick={saveCharacter}>Salvar personagem</button>
                <button className="btn ghost" onClick={() => { clearCreateDraft(); setView('list'); }}>Cancelar</button>
              </div>
            </div>
          )}
        </section>
      </>
    );
  }

  /* ---------- edição + prompt de imagem ---------- */
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState(null);
  const [promptCharId, setPromptCharId] = useState(null);
  const [promptLang, setPromptLang] = useState('en');
  const [promptStatus, setPromptStatus] = useState('');
  const imageRef = useRef(null);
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
    const base = {
      name: c.name, playerName: c.playerName || '', raceId: c.raceId, originId: c.originId, classId: c.classId,
      subclass: c.subclass, backgroundId: c.backgroundId, alignment: c.alignment,
      story: c.story || '', attrs: { ...c.attrs },
    };
    if (dr && dr.id === id) Object.assign(base, dr, { attrs: { ...base.attrs, ...(dr.attrs || {}) } });
    delete base.id;
    setEditingId(id); setEditForm(base); setView('edit'); window.scrollTo(0, 0);
  }
  function saveEdit() {
    if (!editingId || !editForm) return;
    updateChar(editingId, c => {
      c.name = editForm.name.trim() || c.name;
      c.playerName = (editForm.playerName || '').trim();
      c.raceId = editForm.raceId; c.originId = editForm.originId;
      c.classId = editForm.classId; c.subclass = editForm.subclass;
      c.backgroundId = editForm.backgroundId; c.alignment = editForm.alignment;
      DATA.abilityKeys.forEach(k => c.attrs[k] = Math.max(3, Math.min(20, parseInt(editForm.attrs[k]) || c.attrs[k])));
      c.story = editForm.story;
    });
    clearEditDraft();
    const id = editingId; setEditingId(null); openSheet(id);
  }
  async function uploadImage(file) {
    if (!file || !editingId) return;
    let dataUrl;
    try { dataUrl = await compressImageFile(file); }
    catch (e) { alert(e.message); return; }
    const next = chars.map(c => c.id === editingId ? { ...c, image: dataUrl } : c);
    if (!saveChars(next)) {
      alert('A imagem foi reduzida, mas ainda não coube no espaço deste navegador. Exporte um backup e remova imagens/personagens antigos, depois tente de novo.');
      return;
    }
    setChars(next);
  }
  function Edit() {
    const c = chars.find(x => x.id === editingId);
    if (!c || !editForm) return <section className="card"><p>Personagem não encontrado.</p></section>;
    const cls = findClass(editForm.classId);
    const set = (k, v) => setEditForm(prev => {
      const next = { ...prev, [k]: v };
      if (k === 'classId') next.subclass = findClass(v).subclasses[0]?.name || '';
      return next;
    });
    return (
      <section className="card">
        <div className="screen-head">
          <button className="back-circle" aria-label="Voltar" onClick={() => { clearEditDraft(); const id = editingId; setEditingId(null); if (id) openSheet(id); else setView('list'); }}>←</button>
          <div><h2>Editar personagem</h2><div className="sub">O aleatório e o conjunto padrão / 4d6 só existem na criação.</div></div>
        </div>
        <label>Nome do personagem</label>
        <input type="text" value={editForm.name} onChange={e => set('name', e.target.value)} />
        <label>Nome do jogador</label>
        <input type="text" value={editForm.playerName || ''} placeholder="Quem joga com ele?" onChange={e => set('playerName', e.target.value)} />
        <Select label="Raça / espécie" value={editForm.raceId} onChange={v => set('raceId', v)} items={DATA.races} />
        <Select label="Origem" value={editForm.originId} onChange={v => set('originId', v)} items={DATA.origins} />
        <Select label="Classe" value={editForm.classId} onChange={v => set('classId', v)} items={DATA.classes} />
        <Select label="Subclasse" value={editForm.subclass} onChange={v => set('subclass', v)} items={cls.subclasses} valueKey="name" />
        <Select label="Antecedente" value={editForm.backgroundId} onChange={v => set('backgroundId', v)} items={DATA.backgrounds} />
        <Select label="Tendência" value={editForm.alignment} onChange={v => set('alignment', v)} items={DATA.alignments} />
        <h3>Atributos</h3>
        <div className="attrgrid">
          {DATA.abilityKeys.map((k, i) => (
            <div className="attr" key={k}>
              <b>{DATA.abilities[i]}</b>
              <div className="mod">{modStr(parseInt(editForm.attrs[k]) || 10)}</div>
              <input type="number" min="3" max="20" value={editForm.attrs[k]}
                onChange={e => setEditForm(prev => ({ ...prev, attrs: { ...prev.attrs, [k]: e.target.value } }))} />
            </div>
          ))}
        </div>
        <Rule>Imagem do personagem</Rule>
        <Portrait preview c={{ ...c, ...editForm }} />
        <div className="btnrow">
          <button className="btn small" onClick={() => { setPromptCharId(c.id); setPromptLang('en'); setPromptStatus(''); setView('prompt'); }}>📝 Gerar imagem (prompt)</button>
          <button className="btn gold small" onClick={() => imageRef.current && imageRef.current.click()}>🖼️ Trocar imagem</button>
          <button className="btn ghost small" onClick={() => updateChar(c.id, x => { x.image = null; })}>Remover imagem</button>
        </div>
        <input ref={imageRef} type="file" accept="image/png,image/jpeg,image/webp" style={{ display: 'none' }}
          onChange={e => { uploadImage(e.target.files[0]); e.target.value = ''; }} />
        <p className="small">“Gerar imagem” só mostra um prompt já estruturado para você copiar e gerar a imagem onde quiser (em inglês, recomendado, ou português). “Trocar imagem” envia um arquivo JPG, PNG ou WebP. A imagem é reduzida automaticamente antes de salvar (para caber no espaço do navegador) e aparece na aba Ficha e no cartão da party.</p>
        <label>História / notas</label>
        <textarea value={editForm.story} onChange={e => set('story', e.target.value)} />
        <div className="btnrow">
          <button className="btn" onClick={saveEdit}>💾 Salvar alterações</button>
          <button className="btn ghost" onClick={() => { clearEditDraft(); const id = editingId; setEditingId(null); if (id) openSheet(id); else setView('list'); }}>Cancelar</button>
        </div>
      </section>
    );
  }
  function PromptView() {
    const c = chars.find(x => x.id === promptCharId);
    if (!c) return <section className="card"><p>Personagem não encontrado.</p></section>;
    const text = buildImagePrompt(c, promptLang);
    return (
      <section className="card">
        <div className="screen-head"><div><h2>Prompt da imagem</h2><div className="sub">Gere onde quiser, depois envie o arquivo na edição.</div></div></div>
        <p className="muted">Copie o prompt e gere a imagem onde quiser (gerador de imagens da sua escolha). Depois, envie o arquivo na edição do personagem.</p>
        <div className="btnrow">
          <button className={'btn small' + (promptLang === 'en' ? '' : ' ghost')} onClick={() => setPromptLang('en')}>English (recomendado)</button>
          <button className={'btn small' + (promptLang === 'pt' ? '' : ' ghost')} onClick={() => setPromptLang('pt')}>Português</button>
        </div>
        <textarea readOnly rows="8" value={text} />
        <div className="btnrow">
          <button className="btn gold" onClick={async () => {
            try { await navigator.clipboard.writeText(text); } catch (e) {}
            setPromptStatus('Prompt copiado! Cole no gerador de imagens da sua escolha.');
          }}>📋 Copiar prompt</button>
          <button className="btn ghost" onClick={() => setView(editingId ? 'edit' : currentId ? 'sheet' : 'list')}>Fechar</button>
        </div>
        {promptStatus && <p className="small">{promptStatus}</p>}
      </section>
    );
  }

  /* ---------- biblioteca SRD (local) ---------- */
  const [libCharId, setLibCharId] = useState(null);
  const [libReturn, setLibReturn] = useState('list');
  const [libType, setLibType] = useState('all');
  const [libSearch, setLibSearch] = useState('');
  const [libLevel, setLibLevel] = useState('');
  const [libClass, setLibClass] = useState('');
  const [libStatus, setLibStatus] = useState('');
  const [manual, setManual] = useState(null);
  function openLibrary(charId, ret) {
    setLibCharId(charId); setLibReturn(ret || (charId ? 'sheet' : 'list'));
    setLibType('all'); setLibStatus(''); setManual(null); setView('library'); window.scrollTo(0, 0);
  }
  function libTarget() {
    return chars.find(x => x.id === libCharId) || chars.find(x => x.id === currentId) || (chars.length === 1 ? chars[0] : null);
  }
  function addFromLibrary(kind, name) {
    const target = libTarget();
    if (!target) { alert('Abra um personagem primeiro e use “Adicionar da biblioteca” na ficha dele.'); return; }
    const { char, error } = addCatalogToChar(target, kind, name);
    if (error === 'duplicate') { alert(kind === 'spell' ? 'Essa magia já está no grimório.' : 'Esse item já está na mochila.'); return; }
    if (error) return;
    setChars(prev => prev.map(c => c.id === target.id ? char : c));
    setLibStatus(name + ' adicionado(a) à ficha de ' + target.name + '!');
  }
  function saveManual() {
    if (!manual.name.trim()) { alert('Dê um nome.'); return; }
    const target = libTarget() || chars[0];
    if (!target) { alert('Crie um personagem primeiro.'); return; }
    const char = addManualToChar(target, manual.kind, manual.name.trim(), manual.desc.trim(), manual.extra.trim());
    setChars(prev => prev.map(c => c.id === target.id ? char : c));
    setLibStatus(manual.name.trim() + ' salvo na ficha de ' + target.name + '.');
    setManual({ kind: manual.kind, name: '', desc: '', extra: '' });
  }
  function Library() {
    const q = norm(libSearch);
    const all = [];
    CATALOG.spells.forEach(s => all.push({ kind: 'spell', name: s.n, sub: `Magia · ${s.lv === 0 ? 'Truque' : s.lv + 'º círculo'} · ${s.school}`, desc: s.desc, data: s }));
    CATALOG.equipment.forEach(s => all.push({ kind: 'equip', name: s.n, sub: `${s.cat} · ${s.price || ''} · ${s.weight != null ? s.weight + ' kg' : ''}`, desc: s.desc, data: s }));
    CATALOG.magicItems.forEach(s => all.push({ kind: 'magic', name: s.n, sub: `Item mágico · ${s.rar} · ${s.type}`, desc: s.desc, data: s }));
    let items = all.filter(it => libType === 'all' || it.kind === libType);
    if (libLevel !== '' && libType !== 'equip' && libType !== 'magic')
      items = items.filter(it => it.kind !== 'spell' || String(it.data.lv) === libLevel);
    if (libClass && (libType === 'all' || libType === 'spell')) {
      const names = new Set(DATA.spellsByClass[libClass] || []);
      items = items.filter(it => it.kind !== 'spell' || names.has(it.name));
    }
    if (q) items = items.filter(it => norm(it.name).includes(q) || norm(it.desc).includes(q) || norm(it.sub).includes(q));
    const target = libTarget();
    return (
      <>
        <div className="screen-head">
          <button className="back-circle" aria-label="Voltar" onClick={() => { if (libReturn === 'sheet' && currentId) openSheet(currentId); else setView('list'); }}>←</button>
          <div><h2>Biblioteca SRD</h2><div className="sub">Magias e itens com descrição completa, em português.</div></div>
        </div>
        <section className="card">
        <p className="muted">{libCharId && target
          ? 'Adicionando à ficha de ' + target.name + '. Toque num item para ver a descrição e adicionar.'
          : 'Busca local e instantânea, em português, sem internet. Abra um personagem e use “Adicionar da biblioteca” na ficha para adicionar à ficha dele.'}</p>
        <input type="text" placeholder="Buscar: bola de fogo, espada longa, poção..." value={libSearch} onChange={e => setLibSearch(e.target.value)} />
        <div className="chiprow">
          {[['all', 'Tudo'], ['spell', 'Magias'], ['equip', 'Equipamentos'], ['magic', 'Itens mágicos']].map(([t, l]) => (
            <button key={t} className={'chipbtn' + (libType === t ? ' on' : '')} onClick={() => setLibType(t)}>{l}</button>
          ))}
        </div>
        <div className="searchrow">
          <select value={libLevel} onChange={e => setLibLevel(e.target.value)} aria-label="Filtrar por círculo">
            <option value="">Todos os círculos</option><option value="0">Truque (0)</option>
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => <option key={n} value={n}>{n}º círculo</option>)}
          </select>
          <select value={libClass} onChange={e => setLibClass(e.target.value)} aria-label="Filtrar magias por classe">
            <option value="">Magias de todas as classes</option>
            {DATA.classes.filter(c => CASTERS.includes(c.id)).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        {libStatus && <div className="guide">✅ {libStatus}</div>}
        <p className="small">{items.length} resultado(s) — Biblioteca SRD embutida: {CATALOG.spells.length} magias, {CATALOG.equipment.length} equipamentos, {CATALOG.magicItems.length} itens mágicos (subconjunto representativo do SRD: 319 / 237 / 362).</p>
        {items.slice(0, 80).map(it => {
          const dd = it.data;
          const extra = it.kind === 'spell'
            ? `Alcance: ${dd.range || ''} · Duração: ${dd.dur || ''} · Componentes: ${dd.comp || ''}${dd.conc ? ' · Concentração' : ''}${dd.dmg ? ' · Dano: ' + dd.dmg + ' ' + (dd.type || '') : ''}`
            : it.kind === 'equip'
              ? `${dd.dmg ? 'Dano: ' + dd.dmg + ' ' + (dd.type || '') + ' · ' : ''}${dd.ac ? 'CA ' + dd.ac + ' · ' : ''}Preço: ${dd.price || ''} · Peso: ${dd.weight} kg`
              : `Raridade: ${dd.rar} · ${dd.type}`;
          return (
            <div className="libitem" key={it.kind + it.name}>
              <h4>{it.kind === 'spell' ? '✨ ' : it.kind === 'magic' ? '🔮 ' : '🎒 '}{it.name}</h4>
              <div className="lsub">{it.sub}</div>
              <p>{it.desc}</p>
              <span className="small">{extra}</span>
              <div className="btnrow"><button className="btn small" onClick={() => addFromLibrary(it.kind, it.name)}>＋ Adicionar à ficha</button></div>
            </div>
          );
        })}
        {!items.length && <p className="muted">Nada encontrado. Tente outro termo — ou crie manualmente pelo botão abaixo.</p>}
        <div className="btnrow">
          <button className="btn gold small" onClick={() => setManual({ kind: 'spell', name: '', desc: '', extra: '' })}>＋ Criar item/magia manualmente</button>
          <button className="btn ghost small" onClick={() => { if (libReturn === 'sheet' && currentId) openSheet(currentId); else setView('list'); }}>← Voltar</button>
        </div>
        <p className="small">Fonte: SRD 5.1 (conteúdo gratuito e licenciado). Magias e itens de suplementos pagos não estão aqui — crie manualmente pelo botão acima (homebrew).</p>
        {manual && (
          <div>
            <h3>Criar manualmente</h3>
            <label>Tipo</label>
            <select value={manual.kind} onChange={e => setManual({ ...manual, kind: e.target.value })}>
              <option value="spell">Magia</option><option value="equip">Equipamento</option><option value="magic">Item mágico</option>
            </select>
            <label>Nome</label>
            <input type="text" value={manual.name} placeholder="Ex.: Relâmpago" onChange={e => setManual({ ...manual, name: e.target.value })} />
            <label>Descrição (o que faz)</label>
            <textarea value={manual.desc} placeholder="Descreva o que a magia ou item faz..." onChange={e => setManual({ ...manual, desc: e.target.value })} />
            <label>Detalhes (nível, dano, preço, peso...)</label>
            <input type="text" value={manual.extra} placeholder="Ex.: 3º círculo, 8d6, elétrico" onChange={e => setManual({ ...manual, extra: e.target.value })} />
            <div className="btnrow"><button className="btn" onClick={saveManual}>Salvar na ficha</button></div>
          </div>
        )}
        </section>
      </>
    );
  }

  /* ---------- ficha ---------- */
  const [dmgAmount, setDmgAmount] = useState(5);
  const [dmgType, setDmgType] = useState(DATA.damageTypes[0]);
  const [meForm, setMeForm] = useState({ name: '', kind: 'damageBonus', val: '', link: '' });
  function Sheet() {
    const c = current;
    if (!c || !der) return <section className="card"><p>Personagem não encontrado.</p></section>;
    const cls = findClass(c.classId), race = findRace(c.raceId);
    const hpPct = Math.max(0, Math.min(100, Math.round(100 * c.hp / Math.max(1, der.maxHp))));
    const xpNext = XP_NEXT[c.level] || 355000;
    const xpPct = Math.max(0, Math.min(100, Math.round(100 * c.xp / Math.max(1, xpNext))));
    const upd = fn => updateChar(c.id, fn);

    function rollCheck(label, bonus, kind) {
      const r = d20Roll(der, kind, adv);
      showRoll(label, r.total + bonus, `d20 ${r.total} ${sign(bonus)}${r.label ? ' · ' + r.label : ''}${der.bless && kind !== 'check' ? ' · Bênção: +1d4 extra' : ''}`, r.total === 20);
      pushHistory(`${label}: d20 ${r.total} ${sign(bonus)} = ${r.total + bonus}`);
    }
    function applyDamage() {
      const amt = parseInt(dmgAmount) || 0; if (!amt) return;
      let final = amt;
      if (der.immunities.includes(dmgType)) final = 0;
      else if (der.resistances.includes(dmgType)) final = Math.floor(amt / 2);
      else if (der.vulnerabilities.includes(dmgType)) final = amt * 2;
      const before = c.hp;
      upd(x => {
        // PV temporários absorvem primeiro
        let rest = final;
        const absorbed = Math.min(x.tempHp || 0, rest);
        x.tempHp = (x.tempHp || 0) - absorbed; rest -= absorbed;
        x.hp = Math.max(0, x.hp - rest);
        if (x.hp > 0) x.deathSaves = { ok: 0, fail: 0 };
      });
      let msg = `Dano ${dmgType}: ${amt} → ${final} aplicado${der.immunities.includes(dmgType) ? ' (imune!)' : der.resistances.includes(dmgType) ? ' (resistência: metade)' : der.vulnerabilities.includes(dmgType) ? ' (vulnerabilidade: dobro)' : ''}. PV ${before} → ${Math.max(0, before - Math.max(0, final - (c.tempHp || 0)))}.`;
      if (c.concentrating && final > 0) msg += ` Você está concentrando em ${c.concentrating}: teste de concentração CD ${Math.max(10, Math.floor(final / 2))} (Constituição). Toque em “Testar concentração”.`;
      alert(msg);
    }
    function rest(type) {
      upd(x => {
        if (type === 'longo') {
          x.hp = der.maxHp; x.tempHp = 0; x.slots.used = 0;
          x.deathSaves = { ok: 0, fail: 0 };
          x.exhaustion = Math.max(0, (x.exhaustion || 0) - 1);
        } else {
          x.hp = Math.min(der.maxHp, x.hp + Math.max(1, Math.floor(der.maxHp / 2)));
        }
      });
      alert(type === 'longo' ? 'Descanso longo: PV e magias restaurados! Exaustão −1.' : 'Descanso curto: você recuperou metade do PV.');
    }
    function levelUp() {
      const gain = Math.max(1, Math.floor(cls.die / 2) + 1 + mod(c.attrs.con));
      upd(x => {
        x.level += 1;
        x.baseMaxHp = (x.baseMaxHp || x.maxHp) + gain;
        x.maxHp = x.baseMaxHp;
        x.hp = Math.min(computeDerived(x).maxHp, x.hp + gain);
        if (CASTERS.includes(x.classId)) x.slots.total = Math.min(4, x.slots.total + 1);
      });
      alert(`Nível ${c.level + 1}! +${gain} PV máximo. ${c.subclass ? 'Sua subclasse (' + c.subclass + ') já está ativa.' : ''}`);
    }
    function castSpell(i) {
      const s = c.spells[i]; const nm = spellName(s);
      if ((c.activeSpells || []).includes(nm)) {
        upd(x => { x.activeSpells = x.activeSpells.filter(y => y !== nm); if (x.concentrating === nm) x.concentrating = null; });
        return;
      }
      const obj = typeof s === 'object' ? s : {};
      if (obj.lv > 0 && c.slots.used >= c.slots.total) { alert('Sem espaços de magia. Faça um descanso para recuperar.'); return; }
      upd(x => {
        if (obj.lv > 0) x.slots.used += 1;
        x.activeSpells = [...(x.activeSpells || []), nm];
        if (obj.conc) x.concentrating = nm;
      });
    }
    function rollAttack(i) {
      const a = c.attacks[i];
      const r = d20Roll(der, 'attack', adv);
      const bonus = der.pb + der.mods[a.mod] + der.bonuses.attack + (a.magicBonus || 0);
      const dmgDice = (a.damage || '1d6').match(/(\d+)d(\d+)/);
      let dmg = 0; const rolls = [];
      if (dmgDice) for (let j = 0; j < +dmgDice[1]; j++) { const v = d(+dmgDice[2]); rolls.push(v); dmg += v; }
      if (r.total === 20 && dmgDice) for (let j = 0; j < +dmgDice[1]; j++) dmg += d(+dmgDice[2]);
      dmg += der.mods[a.mod] + der.bonuses.damage;
      showRoll(a.name + ' — acerto', r.total + bonus,
        `d20 ${r.total} ${sign(bonus)}${r.label ? ' · ' + r.label : ''} · dano ${Math.max(0, dmg)} (${rolls.join('+')}${sign(der.mods[a.mod])})${a.type ? ' ' + a.type : ''}`,
        r.total === 20);
      pushHistory(`${a.name}: acerto ${r.total + bonus}, dano ${Math.max(0, dmg)}`);
    }

    return (
      <>
        <div className="screen-head">
          <button className="back-circle" aria-label="Voltar para a party" onClick={() => { setCurrentId(null); setView('list'); }}>←</button>
          <div>
            <h2>{c.name}</h2>
            <div className="sub">{findOrigin(c.originId).name} · {findBg(c.backgroundId).name} · {findAlign(c.alignment).name}{c.playerName ? ' · Jogador: ' + c.playerName : ''}</div>
          </div>
        </div>
        {tab === 'ficha' && (
          <div className="sheet-frame">
            <Portrait c={c} />
            <div className="sheet-actions">
              <button className="btn ghost small" onClick={() => editChar(c.id)}>✏️ Editar</button>
              <button className="btn ghost small" onClick={() => duplicateChar(c.id)}>Duplicar</button>
              <button className="btn ghost small" onClick={() => deleteChar(c.id)}>Excluir</button>
            </div>
          </div>
        )}
        {tab !== 'dados' && <RollResult roll={roll} />}

        {tab === 'ficha' && (
          <div className="hud">
            {autoFilled > 0 && <div className="guide">✅ {autoFilled} descrição(ões) carregada(s) automaticamente da biblioteca.</div>}
            {der.warnings.map(w => <div className="guide" key={w}>⚠️ {w}</div>)}
            <div className="vida-line">
              <span className="heart">♥</span><span className="vlabel">VIDA</span>
              <span className="vnum">{c.hp}/{der.maxHp}</span>
              {c.tempHp ? <span className="vtemp">+{c.tempHp} temp.</span> : null}
            </div>
            <div className={'hp-track' + (hpPct < 30 ? ' low' : '')} style={{ marginTop: 8 }}>
              <div className="seg-hp" style={{ width: hpPct + '%' }} />
              {c.tempHp ? <div className="seg-temp" style={{ width: Math.min(100 - hpPct, Math.round(100 * c.tempHp / Math.max(1, der.maxHp))) + '%' }} /> : null}
            </div>
            <div className="level-row">
              <div className="medallion"><span className="mlabel">NÍVEL</span><span className="mnum">{c.level}</span></div>
              <div className="xp-wrap">
                <div className="small" style={{ marginBottom: 5 }}>XP {c.xp} / {xpNext} para o nível {c.level + 1}</div>
                <div className="xp-bar"><i style={{ width: xpPct + '%' }} /></div>
                <div className="btnrow">
                  <button className="btn ghost small" onClick={() => upd(x => { x.xp += 100; })}>+ XP</button>
                  <button className="btn small" onClick={levelUp}>⬆ Subir de nível</button>
                </div>
              </div>
            </div>
            <div className="rest-row">
              <button className="rest-btn" onClick={() => rest('curto')}><span className="ric">☀️</span>Descanso curto<span className="rsub">recupera metade do PV</span></button>
              <button className="rest-btn" onClick={() => rest('longo')}><span className="ric">🌙</span>Descanso longo<span className="rsub">PV e magias restaurados</span></button>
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
              <button className={'insp-btn' + (c.inspiration ? ' on' : '')}
                onClick={() => upd(x => { x.inspiration = !x.inspiration; })}>
                {c.inspiration ? '✨ Inspiração ativa' : '☆ Inspiração'}
              </button>
            </div>
            <p className="small">Valores efetivos — já com raça, itens e magias. Toque em Testar ou Salvaguarda para rolar.</p>
            <div className="attrgrid">
              {DATA.abilityKeys.map((k, i) => (
                <div className={'attr' + (der.attrs[k] > c.attrs[k] ? ' boosted' : '')} key={k}>
                  <b>{k.toUpperCase()}</b>
                  <div className="mod">{modStr(der.attrs[k])}</div>
                  <div className="abase">{der.attrs[k]}{der.attrs[k] !== c.attrs[k] ? ' (base ' + c.attrs[k] + ')' : ''}</div>
                  <div className="small">Salv. {sign(der.saves[k])}{c.saves.includes(DATA.abilities[i]) ? ' ✓' : ''}</div>
                  <button className="rollbtn" onClick={() => rollCheck('Teste de ' + DATA.abilities[i], der.mods[k], 'check')}>🎲 Testar</button>
                  <button className="rollbtn" onClick={() => rollCheck('Salvaguarda de ' + DATA.abilities[i], der.saves[k], 'save')}>🛡️ Salvaguarda</button>
                </div>
              ))}
            </div>

            <Rule>Perícias</Rule>
            <p className="muted">Toque em “Rolar”. Proficiência soma +{der.pb}; especialização soma +{der.pb * 2}.</p>
            <div className="skillgrid">
              {DATA.skills.map(s => {
                const st = c.skills[s.name] || { prof: false, exp: false };
                const total = der.skills[s.name];
                return (
                  <div className="sk" key={s.name}>
                    <span className="sname">{s.name}</span> <span className="small">({DATA.abilities[DATA.abilityKeys.indexOf(s.ab)]})</span><br />
                    <span className="smod">{sign(total)}</span> {st.exp ? '⭐ Esp.' : st.prof ? '✓ Prof.' : ''}<br />
                    <label className="small" style={{ display: 'inline' }}>
                      <input type="checkbox" checked={st.prof} onChange={e => upd(x => { x.skills[s.name] = x.skills[s.name] || { prof: false, exp: false }; x.skills[s.name].prof = e.target.checked; })} /> Prof.
                    </label>{' '}
                    <label className="small" style={{ display: 'inline' }}>
                      <input type="checkbox" checked={st.exp} onChange={e => upd(x => { x.skills[s.name] = x.skills[s.name] || { prof: false, exp: false }; x.skills[s.name].exp = e.target.checked; if (e.target.checked) x.skills[s.name].prof = true; })} /> Esp.
                    </label>{' '}
                    <button className="btn ghost small" onClick={() => rollCheck(s.name, total, 'check')}>Rolar</button>
                  </div>
                );
              })}
            </div>

            <Rule>Condições e exaustão</Rule>
            <p className="muted">Toque para ativar/desativar. O motor de regras aplica vantagem/desvantagem e deslocamento automaticamente.</p>
            <div>
              {DATA.conditions.map(cd => (
                <button key={cd.id} title={cd.desc}
                  className={'btn small condbtn' + ((c.conditions || []).includes(cd.id) ? '' : ' ghost')}
                  onClick={() => upd(x => { x.conditions = x.conditions || []; x.conditions = x.conditions.includes(cd.id) ? x.conditions.filter(y => y !== cd.id) : [...x.conditions, cd.id]; })}>
                  {cd.name}
                </button>
              ))}
            </div>
            <p><b>Exaustão:</b> nível {c.exhaustion || 0}{' '}
              <button className="btn ghost small" onClick={() => upd(x => { x.exhaustion = Math.max(0, Math.min(6, (x.exhaustion || 0) - 1)); })}>−</button>{' '}
              <button className="btn ghost small" onClick={() => upd(x => { x.exhaustion = Math.max(0, Math.min(6, (x.exhaustion || 0) + 1)); })}>＋</button>{' '}
              <span className="small">1: desvantagem em testes · 2: desloc. metade · 3: desvant. em ataques e salvaguardas · 4: PV máx. metade · 5: desloc. 0 · 6: morte</span>
            </p>
            <details>
              <summary>Efeitos aplicados e avisos</summary>
              <ul>{der.applied.length ? der.applied.map((a, i) => <li key={i}>{a}</li>) : <li>Nenhum efeito extra.</li>}</ul>
              <p className="small">Resistências: {der.resistances.join(', ') || '—'} · Imunidades: {der.immunities.join(', ') || '—'} · Vulnerabilidades: {der.vulnerabilities.join(', ') || '—'}</p>
              <h3>Efeito manual</h3>
              <p className="small">Para o que a regra deixa à sua escolha (talento, fúria, tipo de energia, homebrew). Pode ligar a um item ou magia.</p>
              <input type="text" placeholder="Ex.: Fúria (+2 dano)" value={meForm.name} onChange={e => setMeForm({ ...meForm, name: e.target.value })} />
              <select value={meForm.kind} onChange={e => setMeForm({ ...meForm, kind: e.target.value })}>
                <option value="damageBonus">+ dano em ataques</option>
                <option value="attackBonus">+ acerto</option>
                <option value="acBonus">+ CA</option>
                <option value="attrBonus">+ atributo (use o campo abaixo: for/des/con/int/sab/car)</option>
                <option value="saveBonus">+ salvaguardas</option>
                <option value="speedBonus">+ deslocamento (m)</option>
                <option value="maxHpBonus">+ PV máximo</option>
              </select>
              <input type="text" placeholder="Valor e atributo, ex.: 2 ou for:2" value={meForm.val} onChange={e => setMeForm({ ...meForm, val: e.target.value })} />
              <input type="text" placeholder="Ligado a (item ou magia, opcional)" value={meForm.link} onChange={e => setMeForm({ ...meForm, link: e.target.value })} />
              <div className="btnrow">
                <button className="btn small" onClick={() => {
                  if (!meForm.name.trim()) { alert('Dê um nome ao efeito.'); return; }
                  const effects = [];
                  if (meForm.kind === 'attrBonus') {
                    const m = meForm.val.match(/(for|des|con|int|sab|car)\s*:\s*(\d+)/);
                    effects.push(m ? { k: 'attrBonus', attr: m[1], v: parseInt(m[2], 10) } : { k: 'attrBonus', attr: 'for', v: parseInt(meForm.val) || 1 });
                  } else effects.push({ k: meForm.kind, v: parseInt(meForm.val) || 1 });
                  upd(x => { x.manualEffects = [...(x.manualEffects || []), { name: meForm.name.trim(), effects, linkedTo: meForm.link.trim() || null }]; });
                  setMeForm({ name: '', kind: 'damageBonus', val: '', link: '' });
                }}>＋ Adicionar efeito manual</button>
              </div>
              <ul>
                {(c.manualEffects || []).map((m, i) => (
                  <li key={i}>{m.name}{' '}
                    <button className="btn ghost small" onClick={() => upd(x => { x.manualEffects.splice(i, 1); })}>Remover</button>
                  </li>
                ))}
              </ul>
            </details>
          </div>
        )}

        {tab === 'ataques' && (
          <>
            <div className="hud">
              <Rule>Combate</Rule>
              <div className="combat-tiles">
                <div className="tile"><b>{der.ac}</b><span>CA</span></div>
                <div className="tile"><b>{sign(der.init)}</b><span>INICIATIVA</span>
                  <button className="btn small" onClick={() => rollCheck('Iniciativa', der.init, 'check')}>🎲 Rolar</button></div>
                <div className="tile"><b>{der.speed} m</b><span>DESLOC.</span></div>
              </div>
              <div className="vida-line">
                <span className="heart">♥</span><span className="vlabel">VIDA</span>
                <span className="vnum">{c.hp}/{der.maxHp}</span>
                {c.tempHp ? <span className="vtemp">+{c.tempHp} temp.</span> : null}
              </div>
              <div className={'hp-track' + (hpPct < 30 ? ' low' : '')} style={{ marginTop: 8 }}>
                <div className="seg-hp" style={{ width: hpPct + '%' }} />
                {c.tempHp ? <div className="seg-temp" style={{ width: Math.min(100 - hpPct, Math.round(100 * c.tempHp / Math.max(1, der.maxHp))) + '%' }} /> : null}
              </div>
              <label>Dano / cura (o tipo importa: resistência, imunidade e vulnerabilidade são aplicados)</label>
              <div className="searchrow">
                <input type="number" value={dmgAmount} onChange={e => setDmgAmount(e.target.value)} />
                <select value={dmgType} onChange={e => setDmgType(e.target.value)}>
                  {DATA.damageTypes.map(t => <option key={t}>{t}</option>)}
                </select>
              </div>
              <div className="btnrow">
                <button className="btn wine" onClick={applyDamage}>⚔️ Aplicar dano</button>
                <button className="btn" onClick={() => { const amt = parseInt(dmgAmount) || 0; if (amt) upd(x => { x.hp = Math.max(0, Math.min(der.maxHp, x.hp + amt)); if (x.hp > 0) x.deathSaves = { ok: 0, fail: 0 }; }); }}>＋ Curar</button>
                <button className="btn ghost" onClick={() => { const v = parseInt(prompt('Quantos PV temporários?', '5') || '0', 10); if (v > 0) upd(x => { x.tempHp = v; }); }}>＋ PV temp.</button>
              </div>
              <p className="small">Resistências: {der.resistances.join(', ') || '—'} · Imunidades: {der.immunities.join(', ') || '—'} · Vulnerabilidades: {der.vulnerabilities.join(', ') || '—'}</p>
              {c.concentrating ? (
                <p><b>Concentração:</b> {c.concentrating}{' '}
                  <button className="btn ghost small" onClick={() => upd(x => { x.activeSpells = (x.activeSpells || []).filter(y => y !== x.concentrating); x.concentrating = null; })}>Encerrar</button>{' '}
                  <button className="btn ghost small" onClick={() => {
                    const r = d20Roll(der, 'save', adv);
                    const total = r.total + der.saves.con;
                    const ok = total >= 10;
                    if (!ok) upd(x => { x.activeSpells = (x.activeSpells || []).filter(y => y !== x.concentrating); x.concentrating = null; });
                    alert(`Concentração: ${total} contra CD 10 — ${ok ? 'você manteve!' : 'concentração quebrada.'}`);
                  }}>Testar concentração</button>
                </p>
              ) : <p className="small">Nenhuma magia de concentração ativa.</p>}
              <Rule>Testes contra a morte</Rule>
              <div className="death">
                <span>Sucessos <span className="pips">{[1, 2, 3].map(i => (
                  <button key={i} aria-label={'Sucesso ' + i} className={'pip ok' + (c.deathSaves.ok >= i ? ' on' : '')}
                    onClick={() => upd(x => { x.deathSaves.ok = x.deathSaves.ok === i ? i - 1 : i; })} />
                ))}</span></span>
                <span>Falhas <span className="pips">{[1, 2, 3].map(i => (
                  <button key={i} aria-label={'Falha ' + i} className={'pip fail' + (c.deathSaves.fail >= i ? ' on' : '')}
                    onClick={() => upd(x => { x.deathSaves.fail = x.deathSaves.fail === i ? i - 1 : i; })} />
                ))}</span></span>
                <button className="btn ghost small" onClick={() => {
                  const r = d(20);
                  upd(x => { if (r >= 10) x.deathSaves.ok = Math.min(3, x.deathSaves.ok + 1); else x.deathSaves.fail = Math.min(3, x.deathSaves.fail + 1); });
                  alert(`Teste contra a morte: ${r} — ${r >= 10 ? 'sucesso!' : 'falha.'}`);
                }}>🎲 Rolar teste de morte</button>
              </div>
            </div>
            <div className="hud">
              <Rule>Ataques</Rule>
              {c.attacks.map((a, i) => {
                const bonus = der.pb + der.mods[a.mod] + der.bonuses.attack + (a.magicBonus || 0);
                return (
                  <div className="hudcard" key={i}>
                    <div className="card-top">
                      <span className="medal">⚔️</span>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div className="card-title">{a.name}</div>
                        <div className="small">Acerto {sign(bonus)} · dano {a.damage}{sign(der.mods[a.mod] + der.bonuses.damage)}{a.type ? ' ' + a.type : ''}</div>
                        <div className="btnrow"><button className="btn wine small" onClick={() => rollAttack(i)}>🎲 Atacar</button></div>
                      </div>
                    </div>
                  </div>
                );
              })}
              <p className="small">Novos ataques vêm dos itens da mochila: equipe uma arma e ela aparece aqui.</p>
            </div>
            <div className="hud">
              <Rule>Magias</Rule>
              <p><b>CD de magia:</b> {der.dc} · <b>Espaços:</b> {c.slots.total - c.slots.used} / {c.slots.total} restantes</p>
              <p>{Array.from({ length: Math.max(0, c.slots.total) }, (_, i) => (
                <span key={i} className={'orb' + (i < c.slots.used ? ' used' : '')}>{i < c.slots.used ? '✕' : '●'}</span>
              ))}</p>
              <div className="btnrow">
                <button className="btn small" onClick={() => upd(x => { x.slots.used = 0; })}>Recuperar espaços (descanso)</button>
              </div>
              {c.spells.length ? c.spells.map((s, i) => {
                const nm = spellName(s);
                const active = (c.activeSpells || []).includes(nm);
                const obj = typeof s === 'object' ? s : {};
                return (
                  <div className={'hudcard' + (active ? ' equipped' : '')} key={i}>
                    <div className="card-top"><span className="medal">✨</span>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <span className="card-title">{nm}</span> {active && <span className="seal active">ATIVA</span>}<br />
                    <span className="small">{obj.lv != null ? (obj.lv === 0 ? 'Truque' : obj.lv + 'º círculo') + ' · ' + (obj.school || '') + ' · ' + (obj.range || '') + ' · ' + (obj.dur || '') : ''}</span>
                    <p>{obj.desc || 'Sem descrição na biblioteca SRD.'}</p>
                    <div className="btnrow"><button className="btn small" onClick={() => castSpell(i)}>{active ? 'Encerrar efeito' : 'Conjurar'}</button></div>
                      </div>
                    </div>
                  </div>
                );
              }) : <p>Nenhuma magia no grimório.</p>}
              <div className="btnrow">
                <button className="btn" onClick={() => openLibrary(c.id, 'sheet')}>📖 Adicionar da biblioteca</button>
              </div>
            </div>
          </>
        )}

        {tab === 'dados' && (
          <div className="hud">
            <Rule>Dados</Rule>
            {DiceBox()}
          </div>
        )}

        {tab === 'mochila' && (
          <div className="hud">
            <Rule>Tesouro</Rule>
            <div className="tesouro">
              {[['platina', 'PL', 'Platina', 'pl'], ['ouro', 'PO', 'Ouro', 'po'], ['electro', 'PE', 'Electro', 'pe'], ['prata', 'PP', 'Prata', 'pp'], ['cobre', 'PC', 'Cobre', 'pc']].map(([k, ab, l, cls2]) => (
                <div className="coin-cell" key={k}>
                  <div className={'coin-disc ' + cls2}>{ab}</div>
                  <div className="cval">{c.coins[k] || 0}</div>
                  <div className="cname">{l}</div>
                  <div className="cbtns">
                    <button aria-label={'Tirar 1 ' + l} onClick={() => upd(x => { x.coins[k] = Math.max(0, (x.coins[k] || 0) - 1); })}>−</button>
                    <button aria-label={'Adicionar 1 ' + l} onClick={() => upd(x => { x.coins[k] = Math.max(0, (x.coins[k] || 0) + 1); })}>＋</button>
                  </div>
                  <button className="btn ghost small" style={{ marginTop: 6 }} onClick={() => upd(x => { x.coins[k] = Math.max(0, (x.coins[k] || 0) + 10); })}>+10</button>
                </div>
              ))}
            </div>
            <Rule>Mochila</Rule>
            <p><b>Carga:</b> {der.weight.toFixed(1)} kg / {der.carry.toFixed(0)} kg {der.weight > der.carry ? '⚠️ sobrecarregado!' : ''}</p>
            <div className="hpbar seg">
              {Array.from({ length: 10 }, (_, i) => (
                <i key={i} style={{ background: i < Math.round(10 * der.weight / Math.max(1, der.carry)) ? (der.weight > der.carry ? 'var(--red)' : 'var(--gold)') : '#3a2a12' }} />
              ))}
            </div>
            <p className="small">Sintonização: {der.attunedCount} / 3 itens mágicos</p>
            {c.items.map((it, i) => {
              const cat = findCatalogItem(it.name);
              const obj = typeof it === 'object' ? it : { name: it, qty: 1, weight: 0 };
              return (
                <div className={'hudcard' + (obj.equipped ? ' equipped' : '')} key={i}>
                  <div className="card-top">
                    <span className="medal">{cat && cat.cat === 'Armadura' ? '🛡️' : cat && cat.cat === 'Arma' ? '⚔️' : obj.requiresAttunement ? '🔮' : '🎒'}</span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <span className="card-title">{obj.name}</span> <span className="small">×{obj.qty || 1} · {(obj.weight || 0).toFixed(1)} kg</span>{' '}
                      {obj.equipped && <span className="seal active">EQUIPADO</span>}{' '}
                      {obj.attuned && <span className="seal gold">SINTONIZADO</span>}
                  <p className="small">{obj.desc || 'Sem descrição na biblioteca SRD.'}</p>
                  <div className="btnrow">
                    <button className="btn small" onClick={() => upd(x => { const item = x.items[i]; if (typeof item === 'object') item.equipped = item.equipped === false ? true : false; })}>{obj.equipped ? 'Desequipar' : 'Equipar'}</button>
                    {(obj.requiresAttunement || (cat && cat.effect && cat.effect.length)) && (
                      <button className="btn ghost small" onClick={() => upd(x => { const item = x.items[i]; item.attuned = !item.attuned; if (item.attuned) item.equipped = true; })}>{obj.attuned ? 'Quebrar sintonia' : 'Sintonizar'}</button>
                    )}
                    <button className="btn ghost small" onClick={() => upd(x => { x.items.splice(i, 1); })}>Remover</button>
                  </div>
                    </div>
                  </div>
                </div>
              );
            })}
            <div className="btnrow">
              <button className="btn" onClick={() => openLibrary(c.id, 'sheet')}>📖 Adicionar da biblioteca</button>
            </div>
            <p className="small">Equipar um item aplica o efeito dele na ficha (atributo, CA, resistência...). Itens mágicos exigem sintonização (máx. 3).</p>
          </div>
        )}

        {tab === 'historia' && (
          <>
            <section className="card">
              <Rule>Entenda seu personagem</Rule>
              <Guide title={race.name} desc={race.desc} play={race.play} />
              <Guide title={findOrigin(c.originId).name} desc={findOrigin(c.originId).desc} play={findOrigin(c.originId).play} />
              <Guide title={cls.name} desc={cls.desc} play={cls.play} />
              <Guide title={c.subclass || 'Sem subclasse'} desc="Sua especialização dentro da classe." play="Define seu estilo de jogo." />
              <Guide title={findBg(c.backgroundId).name} desc={findBg(c.backgroundId).desc} play={findBg(c.backgroundId).play} />
              <Guide title={findAlign(c.alignment).name} desc={findAlign(c.alignment).desc} play={findAlign(c.alignment).play} />
            </section>
            <section className="card">
              <Rule>História e notas</Rule>
              <p className="muted">Salvamento automático enquanto você digita.</p>
              <textarea value={c.story || ''} onChange={e => upd(x => { x.story = e.target.value; })} />
              <p className="small">{warning ? '⚠️ Não consegui salvar — veja o aviso no topo e exporte um backup.' : 'Salvo neste navegador.'}</p>
            </section>
          </>
        )}
        <nav className="bottom-nav" aria-label="Abas do personagem">
          <div className="nav-inner">
            {[['ficha', '🛡️', 'FICHA'], ['ataques', '⚔️', 'ATAQUES'], ['dados', '🎲', 'DADOS'], ['mochila', '🎒', 'MOCHILA'], ['historia', '📜', 'HISTÓRIA']].map(([k, ic, l]) => (
              <button key={k} className={tab === k ? 'on' : ''} onClick={() => { setTab(k); setRoll(null); window.scrollTo(0, 0); }}>
                <span className="nic">{ic}</span>{l}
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
      <main className={view === 'sheet' ? 'with-nav' : ''}>
        {warning && (
          <div className="storage-warning" role="alert">
            ⚠️ <b>Não consegui salvar neste navegador.</b> {warning} Exporte um backup (na tela inicial, “Seus dados e backup”) e libere espaço removendo imagens grandes ou personagens antigos. Suas alterações continuam na tela, mas podem se perder ao fechar.
          </div>
        )}
        {view === 'list' && Home()}
        {view === 'choice' && (
          <>
            <div className="screen-head">
              <button className="back-circle" aria-label="Voltar" onClick={() => setView('list')}>←</button>
              <div><h2>Como quer criar?</h2><div className="sub">As duas formas criam o mesmo personagem.</div></div>
            </div>
            <button className="choice-card primary" onClick={() => { setCreateMode('direct'); setCreateStep(1); setView('create'); }}>
              <span className="ct">＋ Criar personagem</span>
              <div className="cd">Direto, sem explicações de iniciante. Só os campos e os dados: raça, origem, classe, subclasse, antecedente, tendência e atributos.</div>
            </button>
            <button className="choice-card" onClick={() => { setCreateMode('guided'); setCreateStep(1); setView('create'); }}>
              <span className="ct">🌱 Criar meu primeiro personagem</span>
              <div className="cd"><b>Novo no D&amp;D? Comece por aqui.</b> Criação guiada em 3 passos, com um cartão explicando cada escolha em linguagem simples.</div>
            </button>
          </>
        )}
        {view === 'create' && Create()}
        {view === 'edit' && Edit()}
        {view === 'library' && Library()}
        {view === 'sheet' && Sheet()}
        {view === 'prompt' && PromptView()}
      </main>
      {view !== 'sheet' && <footer>D&amp;D Creator — dados salvos só neste navegador/aparelho, neste endereço; exporte um backup para guardar ou transferir.</footer>}
    </>
  );
}
