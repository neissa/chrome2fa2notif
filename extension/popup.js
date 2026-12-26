const db = chrome.storage.session;
const status = document.getElementById('status');
const list = document.getElementById('list');
const when = (ts) => new Date(ts).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const el = (tag, cls, text) => Object.assign(document.createElement(tag), { className: cls, textContent: text });

const draw = async () => {
  const { codes, error } = await db.get(['codes', 'error']);
  status.textContent = error ? 'Gmail est injoignable. Vérifie que tu es connecté à Gmail dans ce navigateur.'
    : !codes ? 'Lecture de Gmail…' : codes.length ? '' : 'Aucun code reçu pour l’instant.';
  status.hidden = !status.textContent;
  list.replaceChildren(...(codes || []).map((c) => {
    const button = el('button', '', '');
    const state = el('span', 'state', 'Copier');
    button.append(el('strong', '', c.code), state, el('span', 'from', c.from), el('span', 'when', when(c.ts)));
    button.onclick = async () => {
      try { await navigator.clipboard.writeText(c.code); state.textContent = 'Copié ✓'; }
      catch { state.textContent = 'Échec'; }
    };
    return button;
  }));
};
document.getElementById('version').textContent = `Version ${chrome.runtime.getManifest().version}`;
draw();
db.onChanged.addListener((changes) => { if (changes.codes || changes.error) draw(); });
chrome.runtime.sendMessage('poll'); // vérifie tout de suite à l'ouverture
