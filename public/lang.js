(() => {
const codes = 'en kn hi ta te ml mr bn gu pa or as ur ne sa kok mai sd si ar zh-CN zh-TW fr de es pt it ru ja ko th vi id ms tr fa nl pl uk el sv da no fi cs hu ro he sw am my km lo ka hy az kk uz mn tl af zu'.split(' ');
// keep option values in English, so translation does not break crop selection
document.querySelectorAll('option').forEach(o => o.setAttribute('value', o.value));
['chat', 'me-body'].forEach(id => document.getElementById(id)?.setAttribute('translate', 'no'));
const current = (document.cookie.match(/googtrans=\/en\/([\w-]+)/) || [])[1] || 'en';
const select = document.createElement('select');
select.setAttribute('aria-label', 'Language'); select.setAttribute('translate', 'no');
for (const c of codes) {
  let name = c; try { name = new Intl.DisplayNames([c], { type: 'language' }).of(c); const en = new Intl.DisplayNames(['en'], { type: 'language' }).of(c); if (name !== en) name += ' (' + en + ')'; } catch {}
  select.add(new Option(name, c, false, c === current));
}
select.onchange = () => {
  const gone = 'expires=Thu, 01 Jan 1970 00:00:00 GMT';
  document.cookie = select.value === 'en' ? `googtrans=;path=/;${gone}` : `googtrans=/en/${select.value};path=/`;
  location.reload();
};
const label = document.createElement('small'); label.textContent = '🌐 Language';
document.getElementById('menu')?.querySelector('b').after(label, select);
if (current === 'en') return;
const holder = document.createElement('div'); holder.id = 'gt'; holder.hidden = true; document.body.append(holder);
const css = document.createElement('style'); css.textContent = '.skiptranslate iframe{display:none!important}body{top:0!important}'; document.head.append(css);
window.gtInit = () => new google.translate.TranslateElement({ pageLanguage: 'en', autoDisplay: false }, 'gt');
const s = document.createElement('script'); s.src = 'https://translate.google.com/translate_a/element.js?cb=gtInit'; document.head.append(s);
})();
