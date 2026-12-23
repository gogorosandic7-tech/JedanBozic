// Zaključava stranicu: src/ -> index.html, f/, v/. Pokretanje: node tools/seal.mjs (pita za lozinku ili čita JB_PW)
import fs from 'fs'; import path from 'path'; import zlib from 'zlib'; import { webcrypto as wc } from 'crypto'; import { execFileSync } from 'child_process'; import { fileURLToPath, pathToFileURL } from 'url'; import readline from 'readline';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), src = path.join(root, 'src'), v = path.join(root, 'v'), f = path.join(root, 'f'), ITER = 1000000;
const ask = q => new Promise(r => { const i = readline.createInterface({ input: process.stdin, output: process.stdout }); i.question(q, a => { i.close(); r(a.trim()); }); });
const pw = process.env.JB_PW || await ask('Lozinka: '); if (!pw) process.exit(1);
process.chdir(src); const { bundle, css } = await import(pathToFileURL(path.join(src, 'dev.mjs')));
const salt = wc.getRandomValues(new Uint8Array(16)), base = await wc.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey']), key = await wc.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITER }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
const enc = async d => { const iv = wc.getRandomValues(new Uint8Array(12)); return Buffer.concat([iv, Buffer.from(await wc.subtle.encrypt({ name: 'AES-GCM', iv }, key, d))]); };
fs.rmSync(v, { recursive: true, force: true }); fs.mkdirSync(v); fs.mkdirSync(f, { recursive: true });
const map = {}, names = fs.readdirSync('dist_audio').filter(n => n.endsWith('.mp3')).sort(() => Math.random() - .5); for (const [i, n] of names.entries()) { map[n.slice(0, -4)] = `b${i + 1}.bin`; fs.writeFileSync(path.join(v, `b${i + 1}.bin`), await enc(fs.readFileSync('dist_audio/' + n))); }
const app = { js: await bundle(false), css: css(), content: JSON.parse(fs.readFileSync('content.json', 'utf8')), map }; fs.writeFileSync(path.join(v, 'a.bin'), await enc(zlib.gzipSync(Buffer.from(JSON.stringify(app)), { level: 9 })));
const tar = execFileSync('tar', ['czf', '-', '--exclude=node_modules', '--exclude=dev', '--exclude=audio', '--exclude=dist_audio', '--exclude=msgs.json', '--exclude=content.py', '--exclude=PLAN.md', '--exclude=*.bak.js', '--exclude=__pycache__', '.'], { maxBuffer: 1 << 28 }); fs.writeFileSync(path.join(v, 's.bin'), await enc(tar));
fs.writeFileSync(path.join(v, 'k.json'), JSON.stringify({ s: Buffer.from(salt).toString('base64'), i: ITER }));
for (const [a, b] of [['y', '@fontsource/yeseva-one/files/yeseva-one-latin-400-normal'], ['y-x', '@fontsource/yeseva-one/files/yeseva-one-latin-ext-400-normal'], ['g', '@fontsource-variable/figtree/files/figtree-latin-wght-normal'], ['g-x', '@fontsource-variable/figtree/files/figtree-latin-ext-wght-normal']]) fs.copyFileSync(`node_modules/${b}.woff2`, path.join(f, a + '.woff2'));
fs.copyFileSync('lock.html', path.join(root, 'index.html')); fs.writeFileSync(path.join(root, 'robots.txt'), 'User-agent: *\nDisallow: /\n'); fs.writeFileSync(path.join(root, '.nojekyll'), '');
console.log('Zaključano.', names.length, 'zvukova,', (fs.statSync(path.join(v, 'a.bin')).size / 1024 | 0) + ' KB');
