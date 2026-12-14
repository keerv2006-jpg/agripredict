const $ = id => document.getElementById(id); let token = '', messages = [];
const names = { N: 'Nitrogen (N)', P: 'Phosphorus (P)', K: 'Potassium (K)' };
for (const k in names) { const l = document.createElement('label'), i = document.createElement('input'); i.id = k; i.type = 'number'; i.min = 0; l.append(names[k], i); $('fields').append(l); }
const card = (box, text) => { const d = document.createElement('div'); d.className = 'card'; d.textContent = text; box.append(d); };
async function api(path, body) {
  const r = await fetch('/api/' + path, { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + token }, body: body && JSON.stringify(body) });
  const d = await r.json(); if (!r.ok) throw new Error(d.error); return d;
}
const note = text => { let n = $('toast'); if (!n) { n = document.createElement('p'); n.id = 'toast'; n.setAttribute('role', 'status'); n.style.cssText = 'position:fixed;bottom:16px;left:16px;right:16px;padding:14px;background:#10182b;color:#fff;border-radius:12px;z-index:9'; document.body.append(n); } n.textContent = text; n.hidden = !text; };
const run = fn => async () => { note(''); try { await fn(); } catch (e) { note(e.message); } };
document.querySelectorAll('[data-auth]').forEach(b => b.onclick = run(async () => {
  if (b.dataset.auth === 'register' && $('password').value !== $('confirm').value) throw new Error('Passwords do not match.');
  token = (await api(b.dataset.auth, { email: $('email').value, password: $('password').value, remember: $('remember').checked })).token;
  if ($('remember').checked) localStorage.setItem('token', token); else localStorage.removeItem('token'); $('status').textContent = 'You are logged in.';
}));
const json = async url => (await fetch(url, { signal: AbortSignal.timeout(8000) })).json();
async function readings() {
  const p = await new Promise((ok, no) => navigator.geolocation.getCurrentPosition(ok, () => no(new Error('Please allow location access, then try again.')), { timeout: 15000 }));
  const { latitude: a, longitude: o } = p.coords;
  const w = await json(`https://api.open-meteo.com/v1/forecast?latitude=${a}&longitude=${o}&current=temperature_2m,relative_humidity_2m&daily=precipitation_sum&past_days=30&forecast_days=1&timezone=auto`);
  let ph = null;
  try { const s = await json(`https://rest.isric.org/soilgrids/v2.0/properties/query?lat=${a}&lon=${o}&property=phh2o&depth=0-5cm&value=mean`); const v = s.properties.layers[0].depths[0].values.mean; if (v) ph = v / 10; } catch {}
  return { temperature: w.current.temperature_2m, humidity: w.current.relative_humidity_2m, ph, rainfall: +w.daily.precipitation_sum.slice(0, 30).reduce((t, v) => t + (v || 0), 0).toFixed(1) };
}
$('go').onclick = run(async () => {
  if (!token) throw new Error('Please log in first.');
  $('out').textContent = 'Reading your location...';
  try {
    const r = await readings(), body = { ...r };
    for (const k in names) body[k] = $(k).value;
    const res = await api('predict', body);
    $('out').replaceChildren();
    card($('out'), `Read automatically\nTemperature: ${r.temperature} °C\nHumidity: ${r.humidity}%\nRainfall, last 30 days: ${r.rainfall} mm\nSoil pH (map estimate): ${r.ph ?? 'not available here'}`);
    const pick = $('crop-pick').value;
    res.map((c, i) => ({ ...c, rank: i + 1 })).filter(c => !pick || c.crop === pick).forEach(c => card($('out'), `${c.rank} of ${res.length}: ${c.crop}, model score ${c.score < 0.001 ? 'under 0.1' : (c.score * 100).toFixed(1)}%`));
  } catch (e) { $('out').textContent = ''; throw e; }
});
$('hist').onclick = run(async () => { const h = await api('history'); $('out').replaceChildren(); h.forEach(x => card($('out'), x.at + ' UTC: ' + JSON.parse(x.result).slice(0, 3).map(c => c.crop).join(', '))); });
$('send').onclick = run(async () => {
  const text = $('q').value.trim(), f = $('img').files[0]; if (!text) return;
  let content = text;
  if (f) { if (f.size > 4e6) throw new Error('Choose a photo under 4 MB.');
    const url = await new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(f); });
    content = [{ type: 'image', source: { type: 'base64', media_type: f.type, data: url.split(',')[1] } }, { type: 'text', text }]; }
  const next = [...messages, { role: 'user', content }];
  bubble(text, 'me'); $('q').value = ''; bubble('typing…');
  const typing = $('chat').lastChild;
  const d = await api('chat', { messages: next }).finally(() => typing.remove());
  note('');
  messages = [...next, { role: 'assistant', content: d.text }];
  api('data/ai').then(h => api('data/ai', { value: [{ at: new Date().toLocaleString(), q: text, a: d.text.slice(0, 1500) }, ...(h.value || [])].slice(0, 30) })).catch(() => {});
  bubble(d.text); $('img').value = ''; $('file').textContent = '';
});

const pages = ['home', 'features', 'how', 'account', 'crop', 'me'];
function showPage() {
  const signup = location.hash === '#signup';
  const now = location.hash.startsWith('#me-') ? 'me' : signup ? 'account' : pages.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'home';
  $('title').textContent = signup ? 'Create account' : 'Welcome back';
  $('confirm').hidden = $('up').hidden = !signup; $('in').hidden = signup;
  $('swap').innerHTML = signup ? 'Have an account? <a href="#account">Log in</a>' : "Don't have an account? <a href=\"#signup\">Sign up</a>";
  pages.forEach(id => $(id).hidden = id !== now);
  scrollTo({ top: 0, behavior: 'instant' });
}
addEventListener('hashchange', showPage); showPage();
try { token = localStorage.getItem('token') || ''; } catch {}
if (token) $('status').textContent = 'You are logged in.';
$('logout').onclick = () => { token = ''; localStorage.removeItem('token'); $('status').textContent = 'You are logged out.'; };
fetch('/api/config').then(r => r.json()).then(({ googleClientId }) => {
  if (!googleClientId) return;
  const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client';
  s.onload = () => {
    google.accounts.id.initialize({ client_id: googleClientId, callback: async ({ credential }) => run(async () => {
      token = (await api('google', { credential, remember: $('remember').checked })).token;
      if ($('remember').checked) localStorage.setItem('token', token); else localStorage.removeItem('token');
      $('status').textContent = 'You are logged in.';
    })() });
    google.accounts.id.renderButton($('google'), { theme: 'outline', size: 'large', width: 380, text: 'signin_with' });
  };
  document.head.append(s);
});
function bubble(text, who = '') { const d = document.createElement('div'); d.className = 'msg ' + who; d.textContent = text; d.dataset.meta = (who ? 'You ✓✓ ' : 'AgriPredict ') + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); $('chat').append(d); $('chat').scrollTop = $('chat').scrollHeight; }
const openChat = open => { $('ai').hidden = !open; if (open) $('q').focus(); };
$('bubble').onclick = () => openChat($('ai').hidden);
$('close').onclick = () => openChat(false);
document.querySelectorAll('a[href="#ai"]').forEach(a => a.onclick = e => { e.preventDefault(); openChat(true); });
document.querySelectorAll('.chip').forEach(c => c.onclick = () => { $('q').value = c.textContent; $('send').click(); });
$('q').onkeydown = e => { if (e.key === 'Enter') $('send').click(); };
$('img').onchange = () => { $('file').textContent = $('img').files[0]?.name || ''; };
function live() {
  const fail = () => { ['lt', 'lh', 'lr', 'lu'].forEach(i => $(i).textContent = '—'); $('ls').textContent = 'Live weather unavailable. Allow location and refresh.'; };
  if (!navigator.geolocation) return fail();
  navigator.geolocation.getCurrentPosition(async p => {
    try {
      const w = await json(`https://api.open-meteo.com/v1/forecast?latitude=${p.coords.latitude}&longitude=${p.coords.longitude}&current=temperature_2m,relative_humidity_2m&daily=precipitation_sum&forecast_days=1&timezone=auto`);
      $('lt').textContent = w.current.temperature_2m + ' °C'; $('lh').textContent = w.current.relative_humidity_2m + '%';
      $('lr').textContent = w.daily.precipitation_sum[0] + ' mm'; $('lu').textContent = w.current.time.slice(11);
      $('ls').textContent = 'Weather model data for your location. Source: Open-Meteo.';
    } catch { fail(); }
  }, fail, { timeout: 15000 });
}
live(); setInterval(live, 900000);
