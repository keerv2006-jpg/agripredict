import fs from 'fs';
const edit = (file, mark, change) => { const s = fs.readFileSync(file, 'utf8'); if (s.includes(mark)) return; const out = change(s); if (out === s) throw new Error('Could not update ' + file); fs.writeFileSync(file, out); };
edit('public/index.html', 'manifest.json', s => s.replace('<title>', '<link rel="manifest" href="/manifest.json"><meta name="theme-color" content="#14532d"><link rel="apple-touch-icon" href="/img/icon-192.png"><title>') + "\n<script>if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js')</script>\n");
edit('server.js', 'trust proxy', s => s.replace('const app = express();', "const app = express(); app.set('trust proxy', 1);"));
console.log('Ready to publish');
