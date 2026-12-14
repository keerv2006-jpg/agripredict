import express from 'express'; import bcrypt from 'bcryptjs'; import jwt from 'jsonwebtoken';
import crypto from 'crypto'; import fs from 'fs'; import { DatabaseSync } from 'node:sqlite';
import { load, train, predict } from './model.js';
if (!process.env.JWT_SECRET && !fs.existsSync('.jwt-secret')) fs.writeFileSync('.jwt-secret', crypto.randomBytes(32).toString('hex'));
const model = train(load()), secret = process.env.JWT_SECRET || fs.readFileSync('.jwt-secret', 'utf8');
const db = new DatabaseSync('agripredict.db');
db.exec(`create table if not exists users(id integer primary key, email text unique not null, hash text not null);
create table if not exists predictions(id integer primary key, user_id integer references users(id), input text, result text, at text default current_timestamp)`);
const app = express(); app.set('trust proxy', 1); app.use(express.json({ limit: '7mb' })); app.use(express.static('public'));
const hits = new Map(); setInterval(() => hits.clear(), 60000);
app.use('/api', (q, r, next) => { const n = (hits.get(q.ip) || 0) + 1; hits.set(q.ip, n); n > 60 ? r.status(429).json({ error: 'Too many requests. Wait a minute.' }) : next(); });
const auth = (q, r, next) => { try { q.user = jwt.verify((q.headers.authorization || '').slice(7), secret); next(); } catch { r.status(401).json({ error: 'Please log in.' }); } };
const token = (id, remember) => ({ token: jwt.sign({ id }, secret, { expiresIn: remember ? '30d' : '1d' }) });
app.post('/api/register', (q, r) => {
  const { email, password } = q.body;
  if (!/^\S+@\S+\.\S+$/.test(email) || typeof password !== 'string' || password.length < 8) return r.status(400).json({ error: 'Enter a valid email and a password of 8+ characters.' });
  try { r.json(token(Number(db.prepare('insert into users(email,hash) values(?,?)').run(email, bcrypt.hashSync(password, 10)).lastInsertRowid), q.body.remember)); }
  catch { r.status(409).json({ error: 'That email is already registered.' }); }
});
app.post('/api/login', (q, r) => {
  const u = db.prepare('select * from users where email=?').get(String(q.body.email));
  u && bcrypt.compareSync(String(q.body.password), u.hash) ? r.json(token(u.id, q.body.remember)) : r.status(401).json({ error: 'Wrong email or password.' });
});
app.get('/api/config', (q, r) => r.json({ googleClientId: process.env.GOOGLE_CLIENT_ID || '' }));
app.post('/api/google', async (q, r) => {
  try {
    const a = await fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(q.body.credential)), g = await a.json();
    if (!a.ok || !process.env.GOOGLE_CLIENT_ID || g.aud !== process.env.GOOGLE_CLIENT_ID || String(g.email_verified) !== 'true') throw new Error('rejected');
    db.prepare('insert or ignore into users(email,hash) values(?,?)').run(g.email, bcrypt.hashSync(crypto.randomBytes(32).toString('hex'), 10));
    r.json(token(db.prepare('select id from users where email=?').get(g.email).id, q.body.remember));
  } catch (e) { console.error('Google sign-in:', e.message); r.status(401).json({ error: 'Google sign-in failed.' }); }
});
app.get('/api/ranges', (q, r) => {
  const by = {}; load().forEach(x => (by[x.y] ??= []).push(x.x));
  const range = (X, i) => { const v = X.map(x => x[i]).sort((a, b) => a - b); return [0.05, 0.95].map(p => +v[Math.floor(p * (v.length - 1))].toFixed(1)); };
  r.json(Object.fromEntries(Object.entries(by).map(([c, X]) => [c, { temperature: range(X, 3), humidity: range(X, 4), ph: range(X, 5) }])));
});
db.exec('create table if not exists userdata(user_id integer references users(id), key text, value text, primary key(user_id, key))');
const keys = ['details', 'farm', 'crops', 'ai', 'calendar'];
app.get('/api/me', auth, (q, r) => { const u = db.prepare('select email from users where id=?').get(q.user.id); u ? r.json(u) : r.status(401).json({ error: 'Please log in.' }); });
app.get('/api/data/:key', auth, (q, r) => { const row = db.prepare('select value from userdata where user_id=? and key=?').get(q.user.id, q.params.key); r.json({ value: row ? JSON.parse(row.value) : null }); });
app.post('/api/data/:key', auth, (q, r) => {
  const v = JSON.stringify(q.body.value);
  if (!keys.includes(q.params.key) || !v || v.length > 100000) return r.status(400).json({ error: 'Could not save that.' });
  db.prepare('insert into userdata values(?,?,?) on conflict(user_id,key) do update set value=excluded.value').run(q.user.id, q.params.key, v);
  r.json({ ok: true });
});
app.post('/api/predict', auth, (q, r) => {
  const x = ['N', 'P', 'K', 'temperature', 'humidity', 'ph', 'rainfall'].map(k => q.body[k] == null || q.body[k] === '' ? NaN : Number(q.body[k]));
  if (![3, 4, 6].every(i => Number.isFinite(x[i])) || x.some(v => v < 0 || v === Infinity) || x[5] > 14 || x[4] > 100) return r.status(400).json({ error: 'Location readings are missing or invalid.' });
  const result = predict(model, x);
  db.prepare('insert into predictions(user_id,input,result) values(?,?,?)').run(q.user.id, JSON.stringify(x), JSON.stringify(result));
  r.json(result);
});
app.get('/api/history', auth, (q, r) => r.json(db.prepare('select result, at from predictions where user_id=? order by id desc limit 5').all(q.user.id)));
app.post('/api/chat', auth, async (q, r) => {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return r.json({ text: 'DEMO MODE: no AI is connected. Add GEMINI_API_KEY to the .env file.' });
  try {
    const part = c => c.type === 'image' ? { inlineData: { mimeType: c.source.media_type, data: c.source.data } } : { text: c.text };
    const contents = q.body.messages.slice(-11).map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: typeof m.content === 'string' ? [{ text: m.content }] : m.content.map(part) }));
    const a = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${process.env.GEMINI_MODEL || 'gemini-3.5-flash'}:generateContent`, { method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: "You are the AgriPredict assistant. Answer any reasonable question, especially on Indian farming, and always reply in the same language and script as the latest message; if it is Kannada or Hindi typed in English letters, reply the same way. Admit uncertainty. For crop photos, say when unclear and never invent pesticide doses." }] }, contents }) });
    const d = await a.json(); if (!a.ok) throw new Error(a.status + ' ' + d.error?.message);
    r.json({ text: d.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || 'No answer came back. Try rewording the question.' });
  } catch (e) { console.error(e.message); r.status(502).json({ error: 'The AI service failed. See the terminal for the reason.' }); }
});
app.listen(3000, () => console.log('AgriPredict: http://localhost:3000'));

