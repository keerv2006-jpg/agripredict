// crop: [soil, ready to harvest when, after harvest]
const G = {
rice:['Clay or clay loam','most grains turn golden','Dry grain to about 12–14% moisture before storing'],
maize:['Well-drained loam','husks are dry and kernels hard','Dry cobs well before shelling and storing'],
chickpea:['Well-drained sandy loam','leaves yellow and pods dry','Dry seed well; store airtight against pulse beetle'],
kidneybeans:['Well-drained loam','pods turn dry and yellow','Dry seed well; store airtight'],
pigeonpeas:['Well-drained loam','most pods turn brown','Dry pods, thresh, and store seed airtight'],
mothbeans:['Sandy loam','pods turn brown','Dry seed well; store airtight'],
mungbean:['Sandy loam','pods turn brown or black (pick in rounds)','Dry seed well; store airtight'],
blackgram:['Loam or clay loam','pods turn black','Dry seed well; store airtight'],
lentil:['Well-drained loam','plants yellow and pods rattle','Dry seed well; store airtight'],
pomegranate:['Well-drained loam','skin colours fully and fruit sounds metallic when tapped','Keep shaded and cool; avoid bruising'],
banana:['Rich, well-drained loam','fingers become rounded','Cut carefully; keep shaded and do not stack heavily'],
mango:['Deep, well-drained loam','fruit shoulders fill out','Pick with a short stalk so sap does not burn the skin'],
grapes:['Well-drained sandy loam','berries taste sweet (they do not ripen after picking)','Handle by the stalk; keep cool'],
watermelon:['Sandy loam','the nearby tendril dries and the underside turns yellow','Keep shaded; do not drop or stack high'],
muskmelon:['Sandy loam','fruit smells sweet and the stem separates easily','Sell soon; keep cool'],
apple:['Deep, well-drained loam','fruit lifts off the spur easily','Sort out damaged fruit; store cold'],
orange:['Well-drained sandy loam','colour and taste are right','Clip with stalk; keep ventilated'],
papaya:['Well-drained loam','a yellow streak appears on the skin','Wrap individually and handle gently'],
coconut:['Sandy loam or laterite','nuts are about 12 months old and browning','Store dry and ventilated'],
cotton:['Black soil','bolls open fully','Pick dry cotton after dew dries; keep free of trash'],
jute:['Alluvial loam','plants reach flowering or small-pod stage','Ret in clean water, then wash and dry the fibre'],
coffee:['Rich, well-drained loam','cherries turn red','Pick ripe cherries and dry or process promptly']};
let ranges;
function section(title, lines) { const d = document.createElement('div'); d.className = 'card'; const h = document.createElement('h3'); h.textContent = title; d.append(h, lines.map(l => '• ' + l).join('\n')); $('out').append(d); return d; }
$('crop-pick').onchange = run(async () => {
  const crop = $('crop-pick').value; $('out').replaceChildren(); if (!crop) return;
  $('out').textContent = 'Checking weather at your location...';
  ranges ??= await json('/api/ranges');
  let r = null; try { r = await readings(); } catch (e) { note(e.message); }
  if ($('crop-pick').value !== crop) return;
  $('out').replaceChildren();
  const [soil, ready, after] = G[crop], keys = [['temperature', 'Temperature', '°C'], ['humidity', 'Humidity', '%'], ['ph', 'Soil pH', '']];
  const outside = c => keys.filter(([k]) => r[k] != null && (r[k] < ranges[c][k][0] || r[k] > ranges[c][k][1]));
  if (r) {
    const bad = outside(crop);
    section(bad.length ? `⚠️ Conditions are not ideal for ${crop} now` : `✅ Conditions suit ${crop} now`, [...keys.filter(([k]) => r[k] != null).map(([k, n, u]) => `${n}: ${r[k]}${u} (crop range ${ranges[crop][k][0]}–${ranges[crop][k][1]}${u})`), `Rain, last 30 days: ${r.rainfall} mm (plan irrigation if the season is dry)`, `Soil type needed: ${soil}. Confirm yours with a soil test.`]);
    if (bad.length) { const alt = Object.keys(G).filter(c => c !== crop && !outside(c).length); section('Other crops that fit these readings', alt.length ? alt.map(c => `${c} (soil: ${G[c][0]})`) : ['No close match. Ask your local Krishi Vigyan Kendra.']); }
  } else section('Weather check unavailable', [`Soil type needed: ${soil}`]);
  const ask = section('Which stage do you want help with?', []);
  const stages = {
    'Pre-harvest': () => photoButton(section('Pre-harvest: preparing and sowing', [`Test your soil; this crop prefers ${soil.toLowerCase()}`, 'Use certified seed or healthy planting material', 'Make sure water can drain away', 'Apply fertiliser according to the soil report', 'Seed test: keep 100 seeds in a damp cloth and count how many sprout']), `These are my ${crop} seeds. Do they look good or defective? Point out any damage, holes, mould or discolouration.`, '📷 Check my seeds'),
    'Growing & harvest': () => {
      const grow = section('Growing and harvest care', ['Check plants twice a week for pests and spots', 'Water by soil moisture; avoid waterlogging', 'Remove weeds early', 'Ask an expert before spraying, and follow the label', `Harvest when ${ready}`]);
      const when = document.createElement('p'); when.textContent = 'Checking harvest weather...'; grow.append(when);
      harvestDay().then(t => when.textContent = t, e => when.textContent = e.message);
      photoButton(grow, `This is my ${crop} plant. What growth stage is it, is it healthy, and what precautions should I take now?`);
    },
    'Post-harvest': () => photoButton(section('Post-harvest', [after, 'Remove damaged or diseased produce', 'Keep storage clean, dry and safe from rats and insects', 'Compare mandi prices before selling']), `This is my ${crop}. Was it at the right stage for harvest? Check ripeness and any damage, and tell me how to handle it.`, '📷 Check harvest stage')
  };
  for (const [name, show] of Object.entries(stages)) {
    const b = document.createElement('button'); b.textContent = name;
    b.onclick = () => { [...ask.querySelectorAll('button')].forEach(x => x.className = x === b ? 'main' : ''); $('out').querySelectorAll('.stage').forEach(x => x.remove()); show(); $('out').lastChild.classList.add('stage'); };
    ask.append(b);
  }
});
async function harvestDay() {
  const p = await new Promise((ok, no) => {
    const fail = () => no(new Error('Could not get your location. Open the site in Chrome and allow location.'));
    setTimeout(fail, 20000); navigator.geolocation.getCurrentPosition(ok, fail, { timeout: 15000 });
  });
  const { daily: d } = await json(`https://api.open-meteo.com/v1/forecast?latitude=${p.coords.latitude}&longitude=${p.coords.longitude}&daily=precipitation_sum,precipitation_probability_max&forecast_days=7&timezone=auto`);
  const dry = d.time.map((_, i) => d.precipitation_sum[i] < 2 && d.precipitation_probability_max[i] < 40);
  const next = dry.indexOf(true, 1);
  return (dry[0] ? '✅ Weather is suitable for harvesting today.' : '⚠️ Do not harvest today: rain risk.') + (next > 0 ? ` Next dry day: ${d.time[next]}.` : ' No other dry day in the next 6 days.') + ' This checks rain only, not whether the crop is ripe.';
}
function photoButton(box, question, label = '📷 Share a plant photo') {
  const b = document.createElement('button'); b.textContent = label;
  b.onclick = () => { openChat(true); $('q').value = question; $('img').click(); };
  box.append(document.createElement('br'), b);
}
