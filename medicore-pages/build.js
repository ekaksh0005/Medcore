// Encrypts the MediCore demo in ./src with your username and password,
// and writes the files GitHub Pages will serve into ./docs.
//
// Run:  node build.js
// ./src stays on your computer only (it is in .gitignore). Push ./docs to GitHub.
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const zlib = require('zlib');
const readline = require('readline');

const SRC = path.join(__dirname, 'src');
const OUT = path.join(__dirname, 'docs');
const ITERATIONS = 600000; // PBKDF2-SHA256 rounds: makes each password guess slow

// ---- Ask for username and password (password hidden) -----------------------
const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: !!process.stdin.isTTY });
let muted = false;
rl._writeToOutput = text => { if (!muted) process.stdout.write(text); };
const queued = []; let waiting = null;
rl.on('line', line => { if (waiting) { const w = waiting; waiting = null; w(line); } else queued.push(line); });
function ask(question, hide) {
  muted = false; process.stdout.write(question); muted = !!hide;
  return new Promise(resolve => {
    const done = a => { muted = false; if (hide) process.stdout.write('\n'); resolve(a); };
    if (queued.length) done(queued.shift()); else waiting = done;
  });
}

// ---- Put the whole demo into one HTML document ------------------------------
function bundle() {
  let html = fs.readFileSync(path.join(SRC, 'index.html'), 'utf8');
  html = html.replace(/<script\s+src="([^"]+)"\s*><\/script>/g, (tag, file) => {
    const full = path.normalize(path.join(SRC, file));
    if (!full.startsWith(SRC + path.sep) || !fs.existsSync(full)) throw new Error(`Script not found in src: ${file}`);
    const js = fs.readFileSync(full, 'utf8').replace(/<\/script/gi, '<\\/script');
    return `<script>/* ${file} */\n${js}\n</script>`;
  });
  // Adds a "Lock and sign out" button to the bottom of the sidebar.
  const lock = `<script>(function(){var f=document.querySelector('.sidefoot');var b=document.createElement('button');b.type='button';b.textContent='Lock and sign out';b.addEventListener('click',function(){try{sessionStorage.removeItem('mc_key')}catch(e){}location.replace(location.pathname)});if(f){f.appendChild(b)}else{b.style.cssText='position:fixed;right:12px;bottom:12px;z-index:9999;padding:8px 12px';document.body.appendChild(b)}})();</script>`;
  if (!/<\/body>/i.test(html)) throw new Error('src/index.html has no </body> tag');
  return html.replace(/<\/body>/i, `${lock}\n</body>`);
}

// ---- The public sign-in page ------------------------------------------------
function loaderPage(meta) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<meta name="referrer" content="no-referrer">
<title>Sign in · MediCore</title>
<style>
*{box-sizing:border-box}html,body{margin:0;min-height:100%}
body{font:16px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;background:#111418;color:#1b1f24;display:grid;place-items:center;min-height:100vh;padding:16px}
form{width:100%;max-width:380px;background:#fff;border-radius:14px;padding:32px 28px;box-shadow:0 10px 40px rgba(0,0,0,.35)}
.line{display:flex;gap:6px;margin-bottom:22px}.line i{height:6px;flex:1;border-radius:3px}
h1{font-size:26px;margin:0 0 4px;letter-spacing:-.01em}p.sub{margin:0 0 22px;color:#5b6470;font-size:15px}
label{display:block;font-size:14px;font-weight:600;margin:14px 0 6px}
input{width:100%;font:inherit;padding:11px 12px;border:1.5px solid #c9ced6;border-radius:8px}
input:focus{outline:none;border-color:#1f6feb;box-shadow:0 0 0 3px rgba(31,111,235,.2)}
button{margin-top:22px;width:100%;font:inherit;font-weight:700;padding:12px;border:0;border-radius:8px;background:#1b1f24;color:#fff;cursor:pointer}
button:disabled{opacity:.6;cursor:wait}.msg{margin:14px 0 0;padding:10px 12px;border-radius:8px;background:#fdecea;color:#8a1c12;font-size:14px}
</style>
</head>
<body>
<form id="f" autocomplete="on">
<div class="line" aria-hidden="true"><i style="background:#d7263d"></i><i style="background:#1f6feb"></i><i style="background:#f2a541"></i><i style="background:#2a9d5c"></i></div>
<h1>MediCore</h1><p class="sub">Private demo. Sign in to continue.</p>
<label for="u">Username</label><input id="u" autocomplete="username" required autofocus>
<label for="p">Password</label><input id="p" type="password" autocomplete="current-password" required>
<p class="msg" id="m" role="alert" hidden></p>
<button id="b" type="submit">Sign in</button>
</form>
<script>
(function () {
  var META = ${JSON.stringify(meta)};
  var KEY_NAME = 'mc_key';
  function b64(buf) { var s = '', a = new Uint8Array(buf); for (var i = 0; i < a.length; i++) s += String.fromCharCode(a[i]); return btoa(s); }
  function unb64(s) { var t = atob(s), a = new Uint8Array(t.length); for (var i = 0; i < t.length; i++) a[i] = t.charCodeAt(i); return a; }
  function show(text) { var m = document.getElementById('m'); m.textContent = text; m.hidden = !text; }

  async function deriveKey(user, pass) {
    var material = new TextEncoder().encode(user.trim() + '\\u0000' + pass);
    var base = await crypto.subtle.importKey('raw', material, 'PBKDF2', false, ['deriveBits']);
    return crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: unb64(META.salt), iterations: META.iterations }, base, 256);
  }
  async function openSite(rawKey) {
    var key = await crypto.subtle.importKey('raw', rawKey, 'AES-GCM', false, ['decrypt']);
    var res = await fetch(META.file + '?v=' + META.build, { cache: 'no-store' });
    if (!res.ok) throw new Error('missing');
    var plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(META.iv) }, key, await res.arrayBuffer());
    var html = await new Response(new Blob([plain]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
    document.open(); document.write(html); document.close();
  }

  // Already signed in in this tab?
  var saved = null; try { saved = sessionStorage.getItem(KEY_NAME); } catch (e) {}
  if (saved) openSite(unb64(saved)).catch(function () { try { sessionStorage.removeItem(KEY_NAME); } catch (e) {} });

  document.getElementById('f').addEventListener('submit', async function (e) {
    e.preventDefault();
    var btn = document.getElementById('b'); btn.disabled = true; btn.textContent = 'Checking…'; show('');
    try {
      if (!window.crypto || !crypto.subtle || !window.DecompressionStream) throw new Error('browser');
      var raw = await deriveKey(document.getElementById('u').value, document.getElementById('p').value);
      try { sessionStorage.setItem(KEY_NAME, b64(raw)); } catch (e2) {}
      await openSite(raw);
    } catch (err) {
      try { sessionStorage.removeItem(KEY_NAME); } catch (e3) {}
      show(err && err.message === 'browser' ? 'This browser is too old. Use a current Chrome, Edge, Safari or Firefox.'
        : err && err.message === 'missing' ? 'The site files are missing. Run build.js again and push the docs folder.'
        : 'Wrong username or password.');
      btn.disabled = false; btn.textContent = 'Sign in';
    }
  });
})();
</script>
</body>
</html>
`;
}

// ---- Main ---------------------------------------------------------------------
(async () => {
  if (!fs.existsSync(path.join(SRC, 'index.html'))) { console.error('src/index.html not found. Keep the demo files in the src folder.'); process.exit(1); }
  let user = process.env.MC_USER, pass = process.env.MC_PASS;
  if (!user || !pass) {
    user = (await ask('Choose a username: ')).trim();
    pass = await ask('Choose a password (14+ characters): ', true);
    const again = await ask('Type the password again: ', true);
    if (pass !== again) { console.error('The two passwords do not match. Nothing was changed.'); process.exit(1); }
  }
  rl.close();
  if (!user) { console.error('The username cannot be empty.'); process.exit(1); }
  if (pass.length < 14) { console.error('Use at least 14 characters (four or five random words work well). Nothing was changed.'); process.exit(1); }

  const html = bundle();
  const salt = crypto.randomBytes(16), iv = crypto.randomBytes(12);
  process.stdout.write('Encrypting (a few seconds)… ');
  const key = crypto.pbkdf2Sync(Buffer.from(user + '\u0000' + pass, 'utf8'), salt, ITERATIONS, 32, 'sha256');
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(zlib.gzipSync(Buffer.from(html, 'utf8'), { level: 9 })), cipher.final(), cipher.getAuthTag()]);

  fs.mkdirSync(OUT, { recursive: true });
  for (const f of fs.readdirSync(OUT)) if (/^site\.[0-9a-f]+\.enc$/.test(f) || f === 'site.enc') fs.unlinkSync(path.join(OUT, f));
  const build = crypto.randomBytes(4).toString('hex');
  const file = `site.${build}.enc`;
  fs.writeFileSync(path.join(OUT, file), encrypted);
  fs.writeFileSync(path.join(OUT, 'index.html'), loaderPage({ v: 1, file, build, salt: salt.toString('base64'), iv: iv.toString('base64'), iterations: ITERATIONS }));
  fs.writeFileSync(path.join(OUT, '.nojekyll'), '');
  fs.writeFileSync(path.join(OUT, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
  console.log('done.');
  console.log(`\nWrote docs/index.html and docs/${file} (${Math.round(encrypted.length / 1024)} KB, encrypted).`);
  console.log('Next: git add . && git commit -m "Update demo" && git push');
})().catch(err => { console.error('\nBuild failed:', err.message); process.exit(1); });
