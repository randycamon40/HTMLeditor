/* ===== Fitur baru: Simbol cepat, Studio (template, lompat baris, warna aksen) ===== */
(function () {
  var code = document.getElementById('codeArea');
  var studio = document.getElementById('studio');
  if (!code || !studio) return;
  var TEMPLATES = [{"name": "Dasar HTML5", "ic": "<\/>", "desc": "Kerangka kosong yang siap dipakai", "code": "<!DOCTYPE html>\n<html lang=\"id\">\n<head>\n  <meta charset=\"UTF-8\">\n  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">\n  <title>Halaman Baru<\/title>\n  <style>\n    body { font-family: system-ui, sans-serif; margin: 0; padding: 24px; }\n  <\/style>\n<\/head>\n<body>\n  <h1>Halo, dunia<\/h1>\n  <p>Mulai tulis di sini.<\/p>\n<\/body>\n<\/html>\n"}, {"name": "Landing page", "ic": "Aa", "desc": "Hero, tiga fitur, dan tombol ajakan", "code": "<!DOCTYPE html>\n<html lang=\"id\">\n<head>\n  <meta charset=\"UTF-8\">\n  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">\n  <title>Landing Page<\/title>\n  <style>\n    *{box-sizing:border-box}\n    body{margin:0;font-family:system-ui,sans-serif;color:#10242a;background:#f4f8f6}\n    .hero{padding:56px 24px;background:#0f766e;color:#fff}\n    .hero h1{font-size:34px;margin:0 0 12px}\n    .hero a{display:inline-block;margin-top:18px;padding:14px 22px;background:#f2c94c;color:#1b1503;border-radius:99px;font-weight:700;text-decoration:none}\n    .grid{display:grid;gap:14px;padding:24px}\n    .card{background:#fff;border-radius:18px;padding:20px}\n  <\/style>\n<\/head>\n<body>\n  <section class=\"hero\"><h1>Bangun lebih cepat<\/h1><p>Satu kalimat yang menjelaskan produkmu.<\/p><a href=\"#\">Mulai sekarang<\/a><\/section>\n  <section class=\"grid\">\n    <div class=\"card\"><h3>Cepat<\/h3><p>Deskripsi singkat fitur.<\/p><\/div>\n    <div class=\"card\"><h3>Ringan<\/h3><p>Deskripsi singkat fitur.<\/p><\/div>\n    <div class=\"card\"><h3>Aman<\/h3><p>Deskripsi singkat fitur.<\/p><\/div>\n  <\/section>\n<\/body>\n<\/html>\n"}, {"name": "Kartu profil", "ic": "ID", "desc": "Kartu nama dengan avatar dan tombol", "code": "<!DOCTYPE html>\n<html lang=\"id\">\n<head>\n  <meta charset=\"UTF-8\">\n  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">\n  <title>Kartu Profil<\/title>\n  <style>\n    body{margin:0;min-height:100vh;display:grid;place-items:center;background:#e9f0ee;font-family:system-ui,sans-serif}\n    .card{width:300px;background:#fff;border-radius:24px;padding:28px;text-align:center;box-shadow:0 20px 50px rgba(0,0,0,.12)}\n    .avatar{width:84px;height:84px;border-radius:50%;background:#0f766e;color:#fff;display:grid;place-items:center;font-size:30px;font-weight:700;margin:0 auto 14px}\n    button{margin-top:16px;padding:12px 22px;border:0;border-radius:99px;background:#0f766e;color:#fff;font-weight:700}\n  <\/style>\n<\/head>\n<body>\n  <div class=\"card\"><div class=\"avatar\">A<\/div><h2>Nama Kamu<\/h2><p>Pengembang web<\/p><button>Ikuti<\/button><\/div>\n<\/body>\n<\/html>\n"}, {"name": "Form kontak", "ic": "@", "desc": "Form dengan validasi sederhana", "code": "<!DOCTYPE html>\n<html lang=\"id\">\n<head>\n  <meta charset=\"UTF-8\">\n  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">\n  <title>Form Kontak<\/title>\n  <style>\n    body{margin:0;padding:24px;font-family:system-ui,sans-serif;background:#f4f8f6}\n    form{max-width:420px;margin:auto;display:grid;gap:12px}\n    input,textarea{padding:14px;border:1px solid #c9d8d3;border-radius:14px;font:inherit}\n    button{padding:14px;border:0;border-radius:14px;background:#0f766e;color:#fff;font-weight:700}\n  <\/style>\n<\/head>\n<body>\n  <form onsubmit=\"event.preventDefault();alert('Terkirim!')\">\n    <h2>Hubungi kami<\/h2>\n    <input required placeholder=\"Nama\">\n    <input required type=\"email\" placeholder=\"Email\">\n    <textarea rows=\"4\" required placeholder=\"Pesan\"><\/textarea>\n    <button>Kirim pesan<\/button>\n  <\/form>\n<\/body>\n<\/html>\n"}, {"name": "Daftar tugas", "ic": "JS", "desc": "Aplikasi to-do kecil dengan JavaScript", "code": "<!DOCTYPE html>\n<html lang=\"id\">\n<head>\n  <meta charset=\"UTF-8\">\n  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">\n  <title>Daftar Tugas<\/title>\n  <style>\n    body{margin:0;padding:24px;font-family:system-ui,sans-serif;background:#f4f8f6}\n    .box{max-width:420px;margin:auto}\n    .row{display:flex;gap:8px}\n    input{flex:1;padding:14px;border:1px solid #c9d8d3;border-radius:14px;font:inherit}\n    button{padding:0 18px;border:0;border-radius:14px;background:#0f766e;color:#fff;font-weight:700}\n    li{background:#fff;margin-top:8px;padding:14px;border-radius:14px;list-style:none}\n    li.done{text-decoration:line-through;opacity:.5}\n  <\/style>\n<\/head>\n<body>\n  <div class=\"box\"><h2>Tugas hari ini<\/h2>\n    <div class=\"row\"><input id=\"t\" placeholder=\"Tambah tugas\"><button id=\"add\">Tambah<\/button><\/div>\n    <ul id=\"list\" style=\"padding:0\"><\/ul><\/div>\n  <script>\n    var list = document.getElementById('list'), t = document.getElementById('t');\n    document.getElementById('add').onclick = function () {\n      if (!t.value.trim()) return;\n      var li = document.createElement('li');\n      li.textContent = t.value; t.value = '';\n      li.onclick = function () { li.classList.toggle('done'); };\n      list.appendChild(li);\n    };\n  <\/script>\n<\/body>\n<\/html>\n"}];

  function note(msg, type) {
    var c = document.getElementById('toastContainer'); if (!c) return;
    var el = document.createElement('div');
    el.className = 'toast ' + (type || 'info');
    el.innerHTML = '<span class="toast-msg"></span>';
    el.firstChild.textContent = msg;
    c.appendChild(el);
    setTimeout(function () { el.classList.add('fade-out'); setTimeout(function () { el.remove(); }, 260); }, 2200);
  }
  function fire() { code.dispatchEvent(new Event('input', { bubbles: true })); }
  function locked() {
    if (code.readOnly) { note('Edit sedang OFF. Aktifkan tombol Edit dulu.', 'warn'); return true; }
    return false;
  }

  /* 1) Simbol cepat */
  document.getElementById('symbar').addEventListener('mousedown', function (e) { e.preventDefault(); });
  document.getElementById('symbar').addEventListener('click', function (e) {
    var b = e.target.closest('[data-ins]'); if (!b) return;
    if (locked()) return;
    var txt = b.getAttribute('data-ins').replace('\\t', '  ');
    var back = parseInt(b.getAttribute('data-back') || '0', 10);
    var s = code.selectionStart, en = code.selectionEnd;
    code.setRangeText(txt, s, en, 'end');
    var pos = s + txt.length - back;
    code.setSelectionRange(pos, pos);
    fire();
  });

  /* Studio sheet */
  function openStudio() { studio.hidden = false; }
  function closeStudio() { studio.hidden = true; }
  document.getElementById('studioBtn').addEventListener('click', openStudio);
  document.getElementById('studioClose').addEventListener('click', closeStudio);
  document.getElementById('studioBackdrop').addEventListener('click', closeStudio);

  /* 2) Template cepat */
  var list = document.getElementById('tplList');
  TEMPLATES.forEach(function (t) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'tpl';
    b.innerHTML = '<span class="tpl-ic"></span><span><b></b><small></small></span>';
    b.querySelector('.tpl-ic').textContent = t.ic;
    b.querySelector('b').textContent = t.name;
    b.querySelector('small').textContent = t.desc;
    b.addEventListener('click', async function () {
      if (locked()) return;
      if (code.value.trim() && !await appConfirm({message:'Ganti kode di editor dengan template "' + t.name + '"?', okText:'Ganti', danger:true})) return;
      code.value = t.code; fire(); closeStudio();
      note('Template "' + t.name + '" dimuat.', 'success');
    });
    if(list)list.appendChild(b);
  });

  /* 3) Lompat ke baris */
  var gi = document.getElementById('gotoInput'), gn = document.getElementById('gotoNote');
  function total() { return code.value.split('\n').length; }
  // transitionend kosong dihapus
  document.getElementById('studioBtn').addEventListener('click', function () { gn.textContent = 'Total ' + total() + ' baris.'; });
  function go() {
    var n = parseInt(gi.value, 10), lines = code.value.split('\n');
    if (!n || n < 1 || n > lines.length) { note('Masukkan nomor baris 1 sampai ' + lines.length + '.', 'warn'); return; }
    var start = 0; for (var i = 0; i < n - 1; i++) start += lines[i].length + 1;
    var end = start + lines[n - 1].length;
    var lh = parseFloat(getComputedStyle(code).lineHeight) || 20;
    closeStudio();
    code.setSelectionRange(start, end);
    code.scrollTop = Math.max(0, (n - 1) * lh - code.clientHeight / 3);
    try { code.focus({ preventScroll: true }); } catch (e) {}
    note('Baris ' + n + ' dipilih.', 'success');
  }
  document.getElementById('gotoGo').addEventListener('click', go);
  gi.addEventListener('keydown', function (e) { if (e.key === 'Enter') go(); });

  /* 4) Warna aksen */
  var KEY = 'hp_accent', COLORS = ['#e0141c', '#ffd60a', '#e8246f', '#1f9e4b', '#8a3ffc', '#2f6bff', '#ff7a1a'];
  var sw = document.getElementById('swatches');
  function lum(h) { var r = parseInt(h.substr(1, 2), 16), g = parseInt(h.substr(3, 2), 16), b = parseInt(h.substr(5, 2), 16); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; }
  function apply(c) {
    var s = document.documentElement.style;
    if (!c) { s.removeProperty('--accent'); s.removeProperty('--accent-hover'); s.removeProperty('--on-accent'); }
    else { s.setProperty('--accent', c); s.setProperty('--accent-hover', c); s.setProperty('--on-accent', lum(c) > 0.6 ? '#10140a' : '#ffffff'); }
    if (sw) [].forEach.call(sw.children, function (el) { el.classList.toggle('on', (el.getAttribute('data-c') || '') === (c || '')); });
  }
  COLORS.forEach(function (c) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'sw'; b.style.background = c; b.setAttribute('data-c', c); b.setAttribute('aria-label', 'Aksen ' + c);
    b.addEventListener('click', function () { try { localStorage.setItem(KEY, c); } catch (e) {} apply(c); });
    if(sw)sw.appendChild(b);
  });
  var rs = document.createElement('button');
  rs.type = 'button'; rs.className = 'sw reset'; rs.textContent = '↺'; rs.setAttribute('data-c', ''); rs.setAttribute('aria-label', 'Kembali ke warna tema');
  rs.addEventListener('click', function () { try { localStorage.removeItem(KEY); } catch (e) {} apply(''); });
  if(sw)sw.appendChild(rs);
  var saved = ''; try { saved = localStorage.getItem(KEY) || ''; } catch (e) {}
  apply(saved);
})();
