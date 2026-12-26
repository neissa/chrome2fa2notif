importScripts('detect.js');

// shortcut: premier compte Google du navigateur seulement, à étendre s'il faut surveiller plusieurs boîtes.
const GMAIL = 'https://mail.google.com/mail/u/0/';
const FRESH = 10 * 60 * 1000; // au-delà, un code va dans la liste sans écraser le presse-papiers
const db = chrome.storage.session; // en mémoire : les codes ne sont jamais écrits sur le disque

const get = async (path) => {
  const r = await fetch(GMAIL + path, { credentials: 'include' });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.text();
};
const loadPage = async () => {
  const html = await get('?ui=2'); // avec un paramètre, sinon Gmail sert une page en cache sans les mails
  await db.set({ ik: parseIk(html) });
  return parsePage(html);
};
const fromBody = async (id) => {
  try {
    if (!(await db.get('ik')).ik) await loadPage();
    const { ik } = await db.get('ik');
    return ik && id ? bodyCode(htmlToText(await get(`?ik=${ik}&view=pt&search=all&th=${id}`))) : null;
  } catch (e) { console.warn('Lecture du mail impossible', e); return null; }
};
// Code de l'aperçu, sinon du corps si l'aperçu parle de connexion sans montrer le code.
const findCode = async (m) => extractCode(m.text) || (AUTH.test(m.text) ? fromBody(m.id) : null);
const save = async (found) => db.set({ codes: mergeCodes(found, (await db.get({ codes: [] })).codes) });
const entry = (m, code) => ({ code, from: m.from.slice(0, 30), ts: m.ts });

// Un service worker n'a pas accès au presse-papiers : une page invisible copie à sa place.
const copy = async (text) => {
  if (!(await chrome.offscreen.hasDocument())) {
    await chrome.offscreen.createDocument({ url: 'offscreen.html', reasons: ['CLIPBOARD'], justification: 'Copier le code reçu' });
  }
  if (!(await chrome.runtime.sendMessage({ copy: text }))) throw new Error('Copie refusée');
};

const check = async () => {
  const { seen, codes, filled } = await db.get(['seen', 'codes', 'filled']);
  const known = new Set(seen);
  const key = (m) => m.id + m.ts; // + date : deux codes peuvent arriver dans le même fil
  const mails = parseFeed(await get('feed/atom')).filter((m) => m.id && !known.has(key(m)));

  if (!filled) { // démarrage du navigateur : remplit la liste sans rien copier, et réessaie si Gmail ne répond pas
    const page = await loadPage().catch((e) => { console.warn('Mails déjà lus introuvables', e); return null; });
    const found = [];
    for (const m of [...mails, ...(page || [])].sort((a, b) => b.ts - a.ts)) {
      if (mergeCodes(found, []).length >= 5) break;
      const code = await findCode(m);
      if (code) found.push(entry(m, code));
    }
    await save(found);
    if (page) await db.set({ filled: true });
  }
  if (mails.length) await db.set({ seen: [...known, ...mails.map(key)].slice(-500) });
  if (!codes) return;

  for (const m of mails.sort((a, b) => a.ts - b.ts)) { // le plus récent est copié en dernier
    const code = await findCode(m);
    if (!code) continue;
    await save([entry(m, code)]);
    if (Date.now() - m.ts > FRESH) continue; // vieux non lu qui remonte dans le flux
    const copied = await copy(code).then(() => true, (e) => { console.warn(e); return false; });
    chrome.notifications.create({
      type: 'basic', iconUrl: 'icon.png',
      title: copied ? `Code ${code} copié` : `Code ${code} reçu`,
      message: m.text.split('\n').slice(0, 2).join(' — '),
    });
  }
};

let running = null;
const poll = () => {
  running ??= check()
    .then(() => db.set({ error: false }), (e) => { console.warn('Gmail illisible', e); return db.set({ error: true }); })
    .finally(() => { running = null; });
  return running;
};

// Vérification toutes les 10 s ; l'alarme relance le service worker si Chrome l'a arrêté.
setInterval(poll, 10000);
chrome.alarms.onAlarm.addListener(poll);
chrome.alarms.create('poll', { periodInMinutes: 0.5 });
chrome.runtime.onStartup.addListener(poll);
chrome.runtime.onMessage.addListener((msg) => { if (msg === 'poll') poll(); });
poll();
