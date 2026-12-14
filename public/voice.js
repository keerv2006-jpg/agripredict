(() => {
const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
const q = document.getElementById('q'), send = document.getElementById('send');
if (!q || !send) return;
const mic = document.createElement('button');
mic.textContent = '🎤'; mic.type = 'button'; mic.title = 'Speak your question'; mic.setAttribute('aria-label', mic.title);
send.before(mic);
let rec = null;
mic.onclick = () => {
  if (rec) return rec.stop();
  if (!Speech) return note('Voice input is not supported here. Use Google Chrome.');
  const code = (document.cookie.match(/googtrans=\/en\/([\w-]+)/) || [])[1] || 'en';
  rec = new Speech();
  rec.lang = code.includes('-') ? code : code === 'en' ? 'en-IN' : ['kn', 'hi', 'ta', 'te', 'ml', 'mr', 'bn', 'gu', 'pa', 'ur'].includes(code) ? code + '-IN' : code;
  rec.interimResults = true;
  const before = q.value ? q.value + ' ' : '';
  rec.onresult = e => { q.value = before + [...e.results].map(r => r[0].transcript).join(''); };
  rec.onerror = e => note(e.error === 'not-allowed' ? 'Allow microphone access for this site.' : e.error === 'no-speech' ? 'I did not hear anything. Try again.' : 'Voice input failed: ' + e.error);
  rec.onend = () => { rec = null; mic.textContent = '🎤'; q.focus(); };
  note(''); mic.textContent = '⏹️'; rec.start();
};
})();
