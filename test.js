// Cas inventés (codes factices).
const assert = require('assert');
const { extractCode, bodyCode, htmlToText, parseFeed, parsePage, parseIk, mergeCodes } = require('./extension/detect.js');
const t = (text, exp) => assert.strictEqual(extractCode(text), exp, text);

// À copier
t('Epic Games\nCode de connexion à 2 facteurs\n - Votre code de connexion à 2 facteurs : 123456 Bonjour\n07:44', '123456');
t('GitHub\n[GitHub] Sudo email verification code\n - Here is your GitHub sudo authentication code: 12345678 This code', '12345678');
t('cPanel\nAccount password reset\n - Your password reset security code is: 1234567890 Someone', '1234567890');
t('Xiaomi\nXiaomi Account verification\n - For your account 10****000, your verification code is: 246810 Don\'t', '246810');
t('HONOR ID\nVérification de l\'adresse e-mail\n - Bonjour , 135790 - code de vérification. (+33 12*****34)', '135790');
t('Supercell\nConnexion Supercell ID [982 111]\n - 982 111 - Utilisez le code de vérification', '982111');
t('Battle.net\nVérification de votre compte Battle.net\n - Si Joueur#2408 n\'est pas votre BattleTag… Votre code de sécurité : AB2CDE Salutations', 'AB2CDE');
t('Xplor Active\nCode de confirmation : QWERTY\n - Confirmer votre adresse e-mail', 'QWERTY');
t('Pacha\nCode Pacha : 4321. Ce code expire dans 4 minutes.\n - Votre code de connexion', '4321');
t('Google\nG-583920 est votre code de validation', '583920');
t('Uber\nYour code is 9876', '9876');

// À ignorer
t('Chronopost\nVotre colis est en cours de livraison\n - présentez ce Chrono Pass au livreur en lui communiquant le code 102030', null);
t('Mondial Relay\nVotre colis 10203040 est disponible\n - CODE DE RETRAIT 405060 LOCKER', null);
t('Support\n[#112233] - Warranty claim\n - Your support ticket 112233 has been created', null);
t('Binance\nUSDC Withdrawal Successful\n - You have successfully withdrawn 123.456789 USDC', null);
t('Binance\nConnexion réussie à partir d\'une nouvelle adresse IP 203.0.113.10 - 2020-01-02 03:04:05(UTC)', null);
t('Natixis\nVos fonds évoluent\n - Connectez-vous à votre Espace Code serveur : 12345678', null);
t('Thingiverse\nBLACK FRIDAY\n - Sale with code: PROMO20 Last', null);
t('La Pastourelle\nConfirmation d\'inscription\n - Code d\'inscription : ABC12345678', null);
// Corps du mail (vue « imprimer » de Gmail)
const b = (html, exp) => assert.strictEqual(bodyCode(htmlToText(html)), exp, html);
b('<table class="message"><tr><td>Saisissez ce code pour vous identifier</td></tr><tr><td><b>4321</b></td></tr></table>', '4321');
b('<div class="message">Bonjour,<br>Origine de la requête :<br>France<br><h2>AB3CD</h2></div>', 'AB3CD');
b('<div class="message">Code de vérification :<br>123456<br>Le code expirera dans 30 minutes</div>', '123456');
b('<div class="message">Votre code de sécurité:<br>VWXYZ</div>', 'VWXYZ');
b('<div class="message">old</div><div class="message">Saisissez ce code<br>9753</div>', '9753'); // dernier message du fil
b('<div class="message">Nouvelle connexion<br>BONJOUR<br>Pièce jointe :<br>247K</div>', null);
b('<div class="message">Alerte de sécurité<br>Siège social : 123 456 789 R.C.S. Paris<br>Code Postal : 12345</div>', null);
b('<div class="message">Bonjour,<br>Saisissez ce code de vérification pour valider votre compte :<br>7k21bXz4<br>Si vous</div>', '7k21bXz4'); // MedGPT
b('<div class="message">Votre code arrive<br>Bonjour<br>Merci</div>', null);
b('<div class="message">Nouvelle connexion au compte<br>joueur42<br>Bordeaux</div>', null);

// Historique du menu
const c = (code, from, ts) => ({ code, from, ts });
assert.deepStrictEqual(
  mergeCodes([c('1', 'A', 9), c('3', 'C', 7)], [c('2', 'B', 8), c('3', 'C', 7), c('4', 'D', 6), c('5', 'E', 5), c('6', 'F', 4)]).map((x) => x.code),
  ['1', '2', '3', '4', '5']); // trié par date, pas de doublon, 5 au maximum

// Flux Atom
const [f] = parseFeed(`<feed><fullcount>1</fullcount><entry><title>Votre code d&#39;identification</title><summary>Saisissez ce code</summary>
<link rel="alternate" href="https://mail.google.com/mail?account_id=x&amp;message_id=00000000000000ab&amp;view=conv"/>
<issued>2026-12-21T17:30:05Z</issued><author><name>Netflix</name><email>info@netflix.com</email></author></entry></feed>`);
assert.deepStrictEqual(f, { id: '00000000000000ab', from: 'Netflix', text: "Netflix\nVotre code d'identification\n - Saisissez ce code", ts: Date.parse('2026-12-21T17:30:05Z') });
// Données embarquées dans la page Gmail
const msg = (labels, name, snippet, id) => Object.assign(Array(28).fill(null), { 0: 'msg-f:1', 1: [1, 'a@b.c', name], 2: 1000, 3: labels, 10: snippet, 27: id });
const thread = (subject, m) => [['thread-f:1', subject, m[10]], [m]];
const data = [['sils', thread('Code de "connexion"', msg(['^i', '^smartlabel_notification'], 'Epic', 'Votre code : 123456', 'abc')),
  thread('Re: code', msg(['^i', '^f'], 'Moi', 'code 999999', 'def'))]];
assert.deepStrictEqual(parsePage(`<script>x({"k":${JSON.stringify(JSON.stringify(data))}})</script>`),
  [{ id: 'abc', from: 'Epic', text: 'Epic\nCode de "connexion"\n - Votre code : 123456', ts: 1000 }]);
// Conversation de plusieurs mails : chacun est lu
const two = [thread('Validez votre compte', msg(['^i'], 'MedGPT', 'Premier', 'm1'))];
two[0][1].push(msg(['^i'], 'MedGPT', 'Second', 'm2'));
assert.deepStrictEqual(parsePage(JSON.stringify(JSON.stringify(two))).map((m) => m.id + m.text.split('\n')[1]), ['m1Validez votre compte', 'm2Validez votre compte']);
assert.deepStrictEqual(parsePage('<html>"rien"</html>'), []);
assert.strictEqual(parseIk('var GLOBALS=[null,1,"a",null,,"x","y",7,"z","0a1b2c3d4e",[1]]'), '0a1b2c3d4e');
console.log('ok');
