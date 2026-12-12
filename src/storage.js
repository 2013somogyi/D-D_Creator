import { sanitizeChars, arr } from './rules.js';

export const KEY = 'dnd-creator-chars-v1';
export const HKEY = 'dnd-creator-dice-history-v1';
export const DRAFT_KEY = 'dnd-creator-draft-v1';

let warningHandler = null;
export function onStorageWarning(fn) { warningHandler = fn; }
export function showStorageWarning(msg) {
  if (warningHandler) warningHandler(msg);
}
export function storageSet(key, value) {
  try { localStorage.setItem(key, value); return true; }
  catch (e) {
    const quota = e && (e.name === 'QuotaExceededError' || e.code === 22 || e.code === 1014);
    showStorageWarning(quota
      ? 'O espaço de armazenamento local deste site neste navegador encheu (geralmente imagens grandes).'
      : 'O navegador recusou o salvamento (' + (e && e.name ? e.name : 'erro desconhecido') + ').');
    return false;
  }
}
export function loadStored(key, fallback) {
  let raw = null;
  try { raw = localStorage.getItem(key); } catch (e) { return fallback; }
  if (raw == null) return fallback;
  try { return JSON.parse(raw); }
  catch (e) {
    try { localStorage.setItem(key + '-corrompido', raw); } catch (_) {}
    setTimeout(() => showStorageWarning('Encontrei dados salvos ilegíveis e comecei com uma lista vazia. Uma cópia bruta foi guardada neste navegador; se tinha personagens, importe seu backup.'), 0);
    return fallback;
  }
}
export const loadChars = () => sanitizeChars(loadStored(KEY, []));
export const loadHistory = () => arr(loadStored(HKEY, [])).filter(x => typeof x === 'string').slice(0, 50);
export function saveChars(chars) {
  const clean = chars.map(c => { const x = { ...c }; delete x._autoFilled; return x; });
  return storageSet(KEY, JSON.stringify(clean));
}
export function saveHistory(history) {
  return storageSet(HKEY, JSON.stringify(history.slice(0, 50)));
}
export function readDrafts() {
  const d = loadStored(DRAFT_KEY, {});
  return (d && typeof d === 'object' && !Array.isArray(d)) ? d : {};
}
export function writeDrafts(drafts) { return storageSet(DRAFT_KEY, JSON.stringify(drafts)); }

export function makeBackup(chars, diceHistory) {
  return {
    app: 'dnd-creator', tipo: 'backup-personagens', versao: 1,
    exportadoEm: new Date().toISOString(),
    characters: chars.map(c => { const x = { ...c }; delete x._autoFilled; return x; }),
    diceHistory,
  };
}
// Retorna {imported, diceHistory} ou {error} — arquivo inválido não altera nada.
export function parseBackup(text) {
  let data;
  try { data = JSON.parse(String(text)); } catch (e) { return { error: 'Arquivo inválido: não é um backup JSON do D&D Creator.' }; }
  const list = Array.isArray(data) ? data : (data && (data.characters || data.personagens || data.chars));
  if (!Array.isArray(list)) return { error: 'Arquivo inválido: não encontrei a lista de personagens nesse backup. Nada foi alterado.' };
  const imported = sanitizeChars(list);
  if (!imported.length && list.length) return { error: 'Arquivo inválido: nenhum personagem válido nesse backup. Nada foi alterado.' };
  return {
    imported,
    diceHistory: (data && Array.isArray(data.diceHistory))
      ? data.diceHistory.filter(x => typeof x === 'string').slice(0, 50) : null,
  };
}
export function mergeImported(chars, imported) {
  const ids = new Set(chars.map(c => c.id));
  const out = [...chars];
  imported.forEach(c => {
    const copy = { ...c };
    if (ids.has(copy.id)) copy.id = 'c' + Date.now().toString(36) + Math.floor(Math.random() * 9999);
    out.push(copy);
  });
  return out;
}

// Reduz/comprime a imagem antes de salvar (máx. ~800px, JPEG ~0,82).
export function compressImageFile(file) {
  return new Promise((resolve, reject) => {
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) { reject(new Error('Envie um arquivo JPG, PNG ou WebP.')); return; }
    if (file.size > 20000000) { reject(new Error('Imagem muito grande (máx. 20 MB). Escolha uma foto menor.')); return; }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Não consegui ler essa imagem. Tente outro arquivo JPG, PNG ou WebP.')); };
    img.onload = () => {
      URL.revokeObjectURL(url);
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
      resolve(dataUrl);
    };
    img.src = url;
  });
}
