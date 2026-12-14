const el = (tag, text = '', props = {}) => Object.assign(document.createElement(tag), { textContent: text, ...props });
const loginLinks = [...document.querySelectorAll('nav a.btn')];
const wrap = el('div', '', { id: 'profile', hidden: true }), avatar = el('button', '👤', { id: 'avatar', title: 'My account' }), menu = el('div', '', { id: 'menu', hidden: true });
const who = el('b'), theme = el('button');
const items = { details: 'Personal Details', farm: 'My Farm', crops: 'My Crops', ai: 'AI History', calendar: 'Activity Calendar' };
menu.append(who, theme, el('small', 'Account'), ...Object.entries(items).map(([k, v]) => el('a', v, { href: '#me-' + k })));
const out = el('button', 'Log out'); menu.append(out); wrap.append(avatar, menu); document.querySelector('nav').append(wrap);
const pop = el('dialog'), yes = el('button', 'Yes', { className: 'main' }), no = el('button', 'No');
pop.append(el('p', 'Are you sure you want to log out?'), yes, no); document.body.append(pop);
out.onclick = () => { menu.hidden = true; pop.showModal(); };
no.onclick = () => pop.close();
yes.onclick = () => { token = ''; localStorage.removeItem('token'); location.hash = '#home'; location.reload(); };
avatar.onclick = () => menu.hidden = !menu.hidden;
function setTheme(dark) { document.body.classList.toggle('dark', dark); theme.textContent = dark ? '☀️ Light mode' : '🌙 Dark mode'; try { localStorage.setItem('theme', dark ? 'dark' : 'light'); } catch {} }
theme.onclick = () => setTheme(!document.body.classList.contains('dark'));
setTheme(localStorage.getItem('theme') === 'dark');

async function refresh() {
  let email = '';
  if (token) try { email = (await api('me')).email; } catch { token = ''; localStorage.removeItem('token'); }
  wrap.hidden = !email; loginLinks.forEach(a => a.hidden = !!email); who.textContent = email; $('logout').hidden = true;
  render();
}
const load_ = async (k, fallback) => (await api('data/' + k)).value ?? fallback;
const save = (k, value) => api('data/' + k, { value });
const forms = {
  details: [['name', 'Full name'], ['phone', 'Mobile number'], ['village', 'Village'], ['district', 'District'], ['state', 'State'], ['language', 'Preferred language']],
  farm: [['land', 'Land size (acres)'], ['soil', 'Soil type'], ['irrigation', 'Irrigation (borewell, canal, rain-fed)']]
};
let month = new Date();
async function render() {
  menu.hidden = true;
  const key = location.hash.slice(4), box = $('me-body');
  if (!location.hash.startsWith('#me-') || !items[key]) return;
  $('me-title').textContent = items[key];
  if (!token) return box.replaceChildren(el('p', 'Please log in first.'));
  try {
    const data = await load_(key, forms[key] ? {} : []);
    if (location.hash !== '#me-' + key) return;
    box.replaceChildren();
    const input = (placeholder, type = 'text', value = '') => el('input', '', { placeholder, type, value, ariaLabel: placeholder });
    const button = (text, fn) => el('button', text, { className: 'main', onclick: run(fn) });
    const remove = i => el('button', 'Remove', { onclick: run(async () => { data.splice(i, 1); await save(key, data); await render(); }) });
    const row = (text, i) => { const d = el('div', text, { className: 'card' }); d.append(el('br'), remove(i)); box.append(d); };
    if (forms[key]) {
      const fields = forms[key].map(([id, label]) => { const l = el('label', label), i = input(label, 'text', data[id] || ''); l.append(i); box.append(l); return [id, i]; });
      box.append(button('Save', async () => { await save(key, Object.fromEntries(fields.map(([id, i]) => [id, i.value.trim()]))); note('Saved.'); }));
    } else if (key === 'ai') {
      if (!data.length) box.append(el('p', 'No AI questions yet.'));
      data.forEach((x, i) => row(`${x.at}\nYou: ${x.q}\n\nAgriPredict: ${x.a}`, i));
    } else {
      const calendar = key === 'calendar', date = input(calendar ? 'Date' : 'Sowing date', 'date'), text = input(calendar ? 'Activity (e.g. watering)' : 'Crop name');
      box.append(date, text, button('Add', async () => { if (!date.value || !text.value.trim()) throw new Error('Fill both boxes.'); data.push({ date: date.value, text: text.value.trim() }); data.sort((a, b) => a.date.localeCompare(b.date)); await save(key, data); await render(); }));
      if (calendar) {
        const y = month.getFullYear(), m = month.getMonth(), grid = el('div', '', { className: 'cal' });
        const move = n => () => { month = new Date(y, m + n, 1); render(); };
        const head = el('p'); head.append(el('button', '‹', { onclick: move(-1) }), ' ' + month.toLocaleString('en', { month: 'long', year: 'numeric' }) + ' ', el('button', '›', { onclick: move(1) }));
        ['S', 'M', 'T', 'W', 'T', 'F', 'S'].forEach(d => grid.append(el('b', d)));
        for (let i = 0; i < new Date(y, m, 1).getDay(); i++) grid.append(el('span'));
        for (let d = 1; d <= new Date(y, m + 1, 0).getDate(); d++) {
          const iso = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
          grid.append(el('button', d, { className: data.some(x => x.date === iso) ? 'has' : '', onclick: () => date.value = iso }));
        }
        box.append(head, grid);
      }
      data.forEach((x, i) => row(`${x.text}\n${calendar ? '' : 'Sown: '}${x.date}`, i));
    }
  } catch (e) { note(e.message); }
}
addEventListener('hashchange', render);
new MutationObserver(refresh).observe($('status'), { childList: true });
refresh();
const back = el('button', '\u2190 Back', { ariaLabel: 'Go back' });
back.style.cssText = 'position:fixed;top:88px;left:12px;z-index:3;padding:8px 14px;margin:0';
back.onclick = () => { note(''); history.length > 1 ? history.back() : location.hash = '#home'; };
document.body.append(back);
const toggleBack = () => back.hidden = !location.hash || location.hash === '#home';
addEventListener('hashchange', toggleBack); toggleBack();
