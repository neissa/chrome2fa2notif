// Il faut un mot d'authentification (sinon colis, tickets, promos passent).
const AUTH = /v[ée]rifi|verify|s[ée]curit|security|connexion|connecter|log.?in|sign.?in|identifi|authenti|activation|code de confirmation|confirmation code|otp\b|one.?time|usage unique|facteurs|two.?factor|2fa|passcode|code pin|sudo|validation|votre code est|your code is/i;
// Nombre isolé : pas collé à une lettre, un #, un * ni à un autre nombre (montants, dates, IP, n° masqués).
const NUM = String.raw`(?<![\w#*+]|\d[.,:/-])(\d{3} \d{3}|\d{4,10})(?!\w|[.,:/-]\d)`;
const AFTER_KEY = new RegExp(String.raw`(?:code|otp|pin|passcode)\b[^\n]{0,60}?` + NUM, 'i');
const BEFORE_KEY = new RegExp(NUM + String.raw`\s*(?:-|:|est|is)\s*(?:votre |your )?code`, 'i');
const ALNUM = /(?:[Cc]ode|CODE)[^\n:：]{0,40}[:：]\s*([A-Z0-9]{5,8})(?![\w-])/; // Battle.net, Xplor…
const LONE6 = new RegExp(NUM.replace(String.raw`\d{4,10}`, String.raw`\d{6}`));

const extractCode = (text) => {
  if (!AUTH.test(text)) return null;
  const m = AFTER_KEY.exec(text) || BEFORE_KEY.exec(text) || ALNUM.exec(text) || LONE6.exec(text);
  return m ? m[1].replace(' ', '') : null;
};

// Corps du mail : le code est seul sur sa ligne (Netflix, Steam, GOG, Binance), dans le haut du message.
const LONE_LINE = /^([A-Za-z0-9]{4,10}|\d{3} \d{3})$/;
const bodyCode = (text) => {
  const lines = text.split('\n').map((l) => l.trim()).slice(0, 15); // le bas = pièces jointes, mentions légales
  const i = lines.findIndex((l, n) => LONE_LINE.test(l) && !/^\d+[KM]$/.test(l) // taille de pièce jointe
    && (/^[A-Z\d ]*\d[A-Z\d ]*$/.test(l) // majuscules + chiffre : sûr ; sinon il faut « code » juste au-dessus
      || (/\d|^[A-Z]+$/.test(l) && /code/i.test(lines.slice(Math.max(0, n - 4), n).join(' ')))));
  return i < 0 ? null : lines[i].replace(' ', '');
};

// HTML de la vue « imprimer » de Gmail → texte du dernier message (sans DOMParser : Gmail impose Trusted Types).
const decode = (s) => s.replace(/&nbsp;/g, ' ').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(n))
  .replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)))
  .replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const htmlToText = (html) => {
  const parts = html.split(/class="?message/);
  return decode(parts[parts.length - 1].replace(/^[^>]*>/, '')
    .replace(/<(style|script|head)[\s\S]*?<\/\1>/gi, '')
    .replace(/<br\s*\/?>|<\/(p|div|tr|td|table|h\d|li)>/gi, '\n').replace(/<[^>]+>/g, ' '))
    .replace(/[ \t\u00a0\u200b-\u200f\u034f\u00ad]+/g, ' ').replace(/\s*\n\s*/g, '\n');
};

// Flux Atom de Gmail : les 20 derniers non lus, tous onglets confondus (Principale, Notifications…).
const parseFeed = (xml) => [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(([, e]) => {
  const get = (tag) => decode((e.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`)) || [])[1] || '');
  return {
    id: (e.match(/message_id=([\da-f]+)/) || [])[1],
    from: get('name'),
    text: `${get('name')}\n${get('title')}\n - ${get('summary')}`,
    ts: Date.parse(get('issued')) || Date.now(),
  };
});

// Données embarquées dans la page Gmail : les mails récents de chaque onglet (Notifications compris), lus ou non.
// shortcut: format interne non documenté ; s'il change, on obtient une liste vide et seul le flux des non lus reste.
const parsePage = (html) => {
  const mails = [];
  const walk = (node, path) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node) && typeof node[0] === 'string' && /^msg-[af]:/.test(node[0]) && Array.isArray(node[1])) {
      if (!node[3]?.includes('^i') || node[3].includes('^f')) return; // boîte de réception, pas mes envois
      const from = node[1][2] || node[1][1] || '';
      const subject = path.at(-2)?.[0]?.[1]; // [[id du fil, objet, …], [messages]]
      mails.push({ id: node[27], from, text: `${from}\n${typeof subject === 'string' ? subject : ''}\n - ${node[10] || ''}`, ts: node[2] });
      return;
    }
    Object.values(node).forEach((x) => walk(x, [...path, node]));
  };
  for (const [literal] of html.matchAll(/"(?:[^"\\\n]|\\.)*"/g)) {
    if (!literal.includes('msg-')) continue;
    try { walk(JSON.parse(JSON.parse(literal)), []); } catch { /* chaîne sans rapport */ }
  }
  return mails;
};
// Plus récents d'abord, sans doublon, 5 au maximum.
const mergeCodes = (fresh, old) => [...fresh, ...old]
  .filter((c, i, all) => all.findIndex((x) => x.code === c.code) === i)
  .sort((a, b) => b.ts - a.ts).slice(0, 5);
// Clé de session de Gmail, exigée par la vue « imprimer ».
const parseIk = (html) => (/GLOBALS\s*=\s*\[(?:[^,\[\]]*,){9}\s*"([0-9a-f]+)"/.exec(html) || [])[1];

if (typeof module !== 'undefined') module.exports = { extractCode, bodyCode, htmlToText, parseFeed, parsePage, parseIk, mergeCodes };
