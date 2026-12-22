// navigator.clipboard exige une page active, impossible ici : execCommand est la voie prévue.
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!msg.copy) return;
  const area = document.querySelector('textarea');
  area.value = msg.copy;
  area.select();
  reply(document.execCommand('copy'));
});
