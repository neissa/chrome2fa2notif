# chrome2fa2notif

Extension Chrome qui surveille Gmail, copie les codes de connexion (2FA) dès leur arrivée et affiche une notification. Il ne reste qu'à faire Ctrl+V.

- Fonctionne sans onglet Gmail ouvert : il suffit d'être connecté à Gmail dans Chrome.
- Un clic sur l'icône affiche les 5 derniers codes, avec le fournisseur et l'heure ; un clic sur un code le copie.
- Un code de plus de 10 minutes va dans la liste sans remplacer le presse-papiers.

## Installation

1. Télécharger ou cloner ce dépôt.
2. Ouvrir `chrome://extensions` et activer le **Mode développeur**.
3. Cliquer sur **Charger l'extension non empaquetée** et choisir le dossier `extension`.

Chrome 120 ou plus récent.

## Vie privée

L'extension ne communique qu'avec `mail.google.com`. Les codes restent en mémoire, jamais sur le disque, et disparaissent à la fermeture de Chrome. Un code copié est lisible par les autres applications, comme tout contenu du presse-papiers.

## Limites

- Seul le premier compte Google de Chrome est surveillé.
- La lecture s'appuie sur des formats internes de Gmail, que Google peut changer.
- La détection vise les mails en français et en anglais.

## Tests

```
node test.js
```

## Licence

[MIT](LICENSE)
