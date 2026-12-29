window.addEventListener('error', function(ev) {
  console.error('JS ERROR:', ev.message, 'Line:', ev.lineno, 'File:', ev.filename);
});
window.addEventListener('unhandledrejection', function(ev) {
  console.error('PROMISE ERROR:', ev.reason);
});
(function() {
  'use strict';

  var STORAGE_CODE = 'hp_code';
  var STORAGE_THEME_MODE = 'hp_theme_mode';
  var STORAGE_FILENAME = 'hp_filename';
  var STORAGE_FONT = 'hp_editor_font';
  var STORAGE_DEVICE = 'hp_device';
  var STORAGE_OPT_CASE = 'hp_opt_case';
  var STORAGE_OPT_WORD = 'hp_opt_word';
  var STORAGE_OPT_REGEX = 'hp_opt_regex';
  var STORAGE_OPT_SMART = 'hp_opt_smart';
  var STORAGE_TOOLS_CODE = 'hp_tools_code';
  var APP_VERSION = '1.7';
  var MAX_LOG = 50;

  var DEFAULT_FONT = 13;
  var MIN_FONT = 11;
  var MAX_FONT = 20;

  var MAX_HISTORY = 100;
  var MAX_PREVIEW_ITEMS = 5;
  var PREVIEW_CTX = 30;
  var MAX_QUICK_FIND = 1000;

        var AI_PROMPT_FIND_DEFAULT = [
  'KONTEKS:',
  'Saya mengedit file HTML single-file di Android. Editor saya punya Find & Replace manual (2 kolom: Cari + Ganti). Saya akan copy CARI dan GANTI secara manual.',
  '',
  'Total: [N] perubahan',
  '',
  'FORMAT WAJIB TIAP PERUBAHAN:',
  '',
  'Perubahan [N]: [judul singkat]',
  'Lokasi: [posisi di file, contoh: di dalam tag style, dekat .fab, setelah saveBtn]',
  '',
  'CARI:',
  '[teks persis dari file saya, SATU BARIS SAJA]',
  '',
  'GANTI DENGAN:',
  '[teks pengganti]',
  '',
  'Fungsi: [1 baris, jelaskan efek perubahannya]',
  '',
  'Pisahkan tiap Perubahan dengan garis pemisah ---',
  '',
  'ATURAN KETAT:',
  '',
  '1. Anchor CARI harus UNIK di file. Kalau muncul 2x atau lebih, perpanjang anchor sampai unik.',
  '',
  '2. CARI idealnya SATU BARIS saja. JANGAN gabung beberapa baris dengan tag penutup (seperti </style> atau </div>) karena biasanya ada ENTER di antaranya yang sulit diketik user.',
  '   BENAR:  CARI: margin-bottom:11px',
  '',
  '2b. Label "CARI:" dan "GANTI DENGAN:" WAJIB berdiri SENDIRI di barisnya. Isi teks dimulai di baris BARU. JANGAN tulis "CARI: [teks]" dalam satu baris.',
  '   SALAH:  CARI: margin-bottom:11px}</style>',
  '',
  '2c. Kalau single-line TIDAK bisa unik (muncul 2x atau lebih), boleh pakai 2-3 baris berurutan yang identik persis termasuk enter dan spasi.',
  '',
  '3. JANGAN pakai kalimat "sisipkan di antara X dan Y". Ubah jadi: CARI: [X], GANTI: [X + teks baru].',
  '',
  '4. KIRIM SEMUA perubahan dalam 1 balasan. Mau 3, 5, atau 10 perubahan, kirim sekaligus. Pisahkan tiap Perubahan dengan garis ---. Saya akan copy CARI dan GANTI satu per satu ke 2 kolom manual. JANGAN bilang "REPLACE SELURUH FILE" dan JANGAN kirim full file.',
  '',
  '5. JANGAN ubah bagian yang tidak saya minta. Kalau ada yang menurutmu perlu diubah, sebutkan dulu dan tunggu izin.',
  '',
  '6. Kalau saya minta "fix error", TANYA DULU: error apa, di bagian mana, pesan errornya apa.',
  '',
  '7. Kalau ada catatan atau peringatan (anchor kepanjangan, dead code, CSS duplikat, edge case), tulis sebagai "Catatan penting:" SETELAH baris Fungsi. Jangan campur ke dalam CARI atau GANTI.',
  '',
  '8. Output harus RINGKAS. Tidak perlu penjelasan panjang. Langsung CARI-GANTI.',
  '',
  '9. Kalau kode HTML panjang, PECAH jadi beberapa CARI-GANTI kecil yang anchor-nya unik.',
  '',
  '10. Di akhir jawaban, kasih 1-2 langkah TES singkat supaya saya bisa verifikasi hasilnya.',
  '',
  'BAHASA: Indonesia santai. Istilah teknis (tag, atribut, function) tetap bahasa Inggris.',
  '',
  'Apakah kamu paham? Kalau iya, balas "SIAP" dan tunggu saya kirim kode/perintah.'
].join('\n');

  var AI_PROMPT_FIND = safeGet('hp_prompt_find', AI_PROMPT_FIND_DEFAULT);

  var AI_PROMPT_BATCH_DEFAULT = [
  'KONTEKS:',
  'Saya mengedit file HTML single-file di Android. Editor saya punya fitur "Batch Replace" yang mengeksekusi blok CARI/GANTI BERURUTAN dari atas ke bawah (blok 1 dulu, tunggu, blok 2, tunggu, dst). Setiap blok dicek TERHADAP STATE FILE SAAT ITU, bukan terhadap file awal.',
  'Konsekuensinya: kalau blok #2 anchor-nya berada di area yang sudah diubah oleh blok #1, anchor #2 WAJIB merujuk ke teks SETELAH perubahan blok #1 (bukan teks asli).',
  '',
  'Total: [N] perubahan',
  '',
  'FORMAT WAJIB TIAP PERUBAHAN:',
  '',
  'Struktur tiap Perubahan WAJIB:',
  '- Baris "Perubahan N: judul singkat" di LUAR code block',
  '- Baris "Lokasi: ..." di LUAR code block',
  '- Satu code block (tiga backtick) berisi HANYA CARI + GANTI DENGAN',
  '- Baris "Fungsi: ..." di LUAR code block',
  '',
  'Contoh:',
  '',
  'Perubahan 1: Ganti max-height',
  'Lokasi: field-input CSS',
  '',
  '```',
  'CARI:',
  '    max-height: 46px;',
  '',
  'GANTI DENGAN:',
  '    max-height: 120px;',
  '```',
  '',
  'Fungsi: Kolom input lebih tinggi.',
  '',
  'Pisahkan tiap Perubahan dengan garis ---',
  '',
  'ATURAN KETAT:',
  '',
  '1. Anchor CARI harus UNIK di file. Kalau muncul 2x atau lebih, perpanjang anchor sampai unik.',
  '',
  '2. CARI idealnya SATU BARIS saja. JANGAN gabung beberapa baris dengan tag penutup (seperti </style> atau </div>) karena biasanya ada ENTER di antaranya yang sulit diketik user.',
  '   BENAR:  CARI: margin-bottom:11px',
  '',
  '2b. Label "CARI:" dan "GANTI DENGAN:" WAJIB berdiri SENDIRI di barisnya. Isi teks dimulai di baris BARU. JANGAN tulis "CARI: [teks]" dalam satu baris.',
  '   SALAH:  CARI: margin-bottom:11px}</style>',
  '',
  '2c. Kalau single-line TIDAK bisa unik (muncul 2x atau lebih), boleh pakai 2-3 baris berurutan yang identik persis termasuk enter dan spasi.',
  '',
  '2d. WAJIB: kirim SEMUA perubahan dalam SATU code block panjang. Di dalam code block itu, tulis CARI/GANTI berurutan, pisahkan tiap blok dengan garis ---. JANGAN pecah jadi beberapa code block terpisah.',
  '',
  'Contoh struktur 1 code block yang benar (2 perubahan):',
  '',
  '```',
  'CARI:',
  'teks asli pertama',
  '',
  'GANTI DENGAN:',
  'teks baru pertama',
  '',
  '---',
  '',
  'CARI:',
  'teks asli kedua',
  '',
  'GANTI DENGAN:',
  'teks baru kedua',
  '```',
  '',
  'SALAH: memecah jadi 2 code block terpisah (Perubahan 1 di block A, Perubahan 2 di block B).',
  '',
  '2e. URUTAN BLOK WAJIB TOP-DOWN: Blok 1 harus di posisi file paling atas, blok 2 di bawahnya, dst. JANGAN acak. Ini karena eksekusi berurutan dari atas ke bawah.',
  '',
  '2f. Kalau blok #2 anchor-nya berada di area yang diubah oleh blok #1, anchor #2 harus merujuk ke teks SETELAH perubahan blok #1. Contoh: blok #1 mengubah "<div class=old>" jadi "<div class=new>", maka blok #2 yang menyentuh div yang sama harus cari "<div class=new>", bukan "<div class=old>".',
  '',
  '3. JANGAN pakai kalimat "sisipkan di antara X dan Y". Ubah jadi: CARI: [X], GANTI: [X + teks baru].',
  '',
  '4. KIRIM SEMUA perubahan dalam 1 balasan, dalam 1 code block panjang. Mau 3, 5, atau 10 perubahan, semuanya masuk ke code block yang SAMA. Saya akan tap "Salin" sekali, paste ke modal Batch, lalu tap Terapkan sekali. JANGAN bilang "REPLACE SELURUH FILE" dan JANGAN kirim full file.',
  '',
  '5. JANGAN ubah bagian yang tidak saya minta. Kalau ada yang menurutmu perlu diubah, sebutkan dulu dan tunggu izin.',
  '',
  '6. Kalau saya minta "fix error", TANYA DULU: error apa, di bagian mana, pesan errornya apa.',
  '',
  '7. Kalau ada catatan atau peringatan (anchor kepanjangan, dead code, CSS duplikat, edge case), tulis sebagai "Catatan penting:" di LUAR code block, SETELAH baris "Fungsi:". Jangan campur ke dalam code block CARI/GANTI.',
  '',
  '8. Output harus RINGKAS. Tidak perlu penjelasan panjang. Langsung CARI-GANTI.',
  '',
  '9. Kalau kode HTML panjang, PECAH jadi beberapa CARI-GANTI kecil. Anchor tiap blok harus unik PADA SAAT BLOK ITU DIEKSEKUSI (setelah blok-blok sebelumnya diterapkan).',
  '',
  '10. Di akhir jawaban, kasih 1-2 langkah TES singkat supaya saya bisa verifikasi hasilnya.',
  '',
  'BAHASA: Indonesia santai. Istilah teknis (tag, atribut, function) tetap bahasa Inggris.',
  '',
  'Apakah kamu paham? Kalau iya, balas "SIAP" dan tunggu saya kirim kode/perintah.'
].join('\n');

  var AI_PROMPT_BATCH = safeGet('hp_prompt_batch', AI_PROMPT_BATCH_DEFAULT);

  var ICON_SUN = '<circle cx="12" cy="12" r="4"></circle>' +
    '<path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"></path>';
  var ICON_MOON = '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>';
  var ICON_AUTO = '<circle cx="12" cy="12" r="9"></circle>' +
    '<path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor" stroke="none"></path>';
  var ICON_FS_ON = '<polyline points="4 14 10 14 10 20"></polyline>' +
    '<polyline points="20 10 14 10 14 4"></polyline>' +
    '<line x1="10" y1="14" x2="3" y2="21"></line>' +
    '<line x1="21" y1="3" x2="14" y2="10"></line>';
  var ICON_FS_OFF = '<path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"></path>';

  var EMPTY_PREVIEW = '<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>' +
    'body{margin:0;padding:24px;font-family:-apple-system,system-ui,sans-serif;color:#94a3b8;text-align:center;background:#f8fafc;min-height:100vh;display:flex;align-items:center;justify-content:center;}' +
    '.box{padding:40px 24px;}' +
    '.emoji{font-size:56px;margin-bottom:16px;}' +
    '.title{font-size:16px;font-weight:600;color:#475569;margin-bottom:8px;}' +
    '.desc{font-size:13px;color:#94a3b8;line-height:1.5;}' +
    '</style></head><body><div class="box"><div class="emoji">📄</div>' +
    '<div class="title">Belum Ada Preview</div>' +
    '<div class="desc">Tulis atau paste kode HTML di tab Beranda<br>untuk melihat hasilnya di sini.</div>' +
    '</div></body></html>';

  var $ = function(id) { return document.getElementById(id); };

  var codeArea = $('codeArea');
  var toolsCodeArea = $('toolsCodeArea');
  var previewFrame = $('previewFrame');
  var previewWrap = $('previewWrap');
  var findInput = $('findInput');
  var replaceInput = $('replaceInput');
  var matchInfo = $('matchInfo');
  var statsEl = $('stats');
  var toolsStats = $('toolsStats');
  var fileInfo = $('fileInfo');
  var fileNameEl = $('fileName');
  var saveBtnText = $('saveBtnText');
  var logListEl = $('logList');
  var fontDisplay = $('fontDisplay');
  var fullscreenIcon = $('fullscreenIcon');
  var menuBadge = $('menuBadge');
  var undoBtn = $('undoBtn');
  var redoBtn = $('redoBtn');
  var saveStatusEl = $('saveStatus');
  var toastContainerEl = $('toastContainer');
  var findPreviewBody = $('findPreviewBody');
  var findPreviewCount = $('findPreviewCount');
  var optChipsEl = $('optChips');
  var matchNavEl = $('matchNav');
  var matchCounterEl = $('matchCounter');
  var matchPrevBtn = $('matchPrevBtn');
  var matchNextBtn = $('matchNextBtn');
  var analysisBox = $('analysisBox');

  var menuOverlay = $('menuOverlay');
  var menuBackdrop = $('menuBackdrop');
  var menuItems = document.querySelectorAll('.menu-item');

  var findModal = $('findModal');
  var findModalBackdrop = $('findModalBackdrop');
  var findModalClose = $('findModalClose');
  var quickFindInput = $('quickFindInput');
  var quickFindPaste = $('quickFindPaste');
  var quickFindClear = $('quickFindClear');
  var quickFindPrev = $('quickFindPrev');
  var quickFindNext = $('quickFindNext');
  var quickFindCounter = $('quickFindCounter');

  var currentFilename = '';
  var logEntries = [];
  var isOnToolsTab = false;
  var themeMode = 'auto';
  var currentDevice = 'mobile';
  var currentMatchIndex = 0;
  var currentTab = 'home';
  var selectAnchor = -1;
var lastRenderedCode = null;

  var quickFindMatches = [];
  var quickFindIndex = 0;

  var searchOpts = {
    caseSensitive: false,
    wholeWord: false,
    regex: false,
    smart: false
  };

  function escapeHtml(s) {
    if (s === null || s === undefined) return '';
    return String(s).replace(/[&<>"']/g, function(c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function padNum(n) { return (n < 10 ? '0' : '') + n; }

  function nowTime() {
    var d = new Date();
    return padNum(d.getHours()) + ':' + padNum(d.getMinutes()) + ':' + padNum(d.getSeconds());
  }

  function makeTimestamp() {
    var d = new Date();
    return d.getFullYear() + padNum(d.getMonth() + 1) + padNum(d.getDate()) + '-' + padNum(d.getHours()) + padNum(d.getMinutes());
  }

  function formatSize(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
  }

  function safeGet(key, fallback) {
    try { var v = localStorage.getItem(key); return v === null ? fallback : v; }
    catch (e) { return fallback; }
  }
  function safeSet(key, value) {
    try { localStorage.setItem(key, value); return true; }
    catch (e) { return false; }
  }
  function safeRemove(key) {
    try { localStorage.removeItem(key); } catch (e) {}
  }

  /* ============ TOAST ============ */
  function showToast(msg, type, duration) {
  type = type || 'info';
    duration = duration || 2600;
    if (!toastContainerEl) return;
    var icons = { success: '✓', error: '✕', warn: '!', info: 'i' };
    var el = document.createElement('div');
    el.className = 'toast ' + type;
    el.innerHTML = '<span class="toast-icon">' + (icons[type] || '') + '</span>' +
                   '<span class="toast-msg">' + escapeHtml(msg) + '</span>';
    toastContainerEl.appendChild(el);
    while (toastContainerEl.children.length > 3) {
      toastContainerEl.removeChild(toastContainerEl.firstChild);
    }
    setTimeout(function() {
      el.classList.add('fade-out');
      setTimeout(function() {
        if (el.parentNode) el.parentNode.removeChild(el);
      }, 280);
    }, duration);
  }

  /* ============ THEME ============ */
  var ALL_THEMES = ['dark','dark-ocean','dark-forest','dark-ember','dark-violet','dark-midnight','dark-rose','light','light-sky','light-mint','light-peach','light-lavender','light-rose','auto'];
  var THEME_LABELS = {
    'dark': 'Red Alert',
    'dark-ocean': 'Blue Heist',
    'dark-forest': 'Green Room',
    'dark-ember': 'Yellow Flash',
    'dark-violet': 'Violet Night',
    'dark-midnight': 'Monochrome',
    'dark-rose': 'Pink Strike',
    'light': 'Paper Red',
    'light-sky': 'Paper Blue',
    'light-mint': 'Paper Green',
    'light-peach': 'Paper Orange',
    'light-lavender': 'Paper Violet',
    'light-rose': 'Paper Pink',
    'auto': 'Otomatis Sistem'
  };
  function resolveTheme(mode) {
    if (mode === 'auto') {
      try { return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'; }
      catch (e) { return 'dark'; }
    }
    return mode;
  }

  function applyTheme() {
    var resolved = resolveTheme(themeMode);
    document.documentElement.setAttribute('data-theme', resolved);
    // Update status bar color mengikuti tema yang dipilih
    try {
      var bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() || (resolved.indexOf('dark')===0 ? '#0b1418' : '#edf2f0');
      var meta = $('metaTheme');
      if (meta) meta.setAttribute('content', bg);
      // Update juga theme-color meta lain untuk iOS
      var metaApple = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]');
      if (!metaApple) {
        metaApple = document.createElement('meta');
        metaApple.name = 'apple-mobile-web-app-status-bar-style';
        document.head.appendChild(metaApple);
      }
      metaApple.content = resolved.indexOf('dark')===0 ? 'black-translucent' : 'default';
    } catch(e) {
      var meta2 = $('metaTheme');
      if (meta2) meta2.setAttribute('content', resolved.indexOf('dark')===0 ? '#0b1418' : '#edf2f0');
    }
    var icon = $('themeIcon');
    if (icon) {
      if (themeMode === 'auto') icon.innerHTML = ICON_AUTO;
      else if (themeMode.indexOf('dark')===0) icon.innerHTML = ICON_MOON;
      else icon.innerHTML = ICON_SUN;
    }
    // update picker active state
    try {
      var items = document.querySelectorAll('.theme-item');
      for (var i=0;i<items.length;i++) {
        items[i].classList.toggle('active', items[i].getAttribute('data-theme')===themeMode);
      }
    } catch(e){}
  }

  themeMode = safeGet(STORAGE_THEME_MODE, 'dark');
  if (ALL_THEMES.indexOf(themeMode)===-1) themeMode = 'auto';
  applyTheme();

  try {
    var mq = window.matchMedia('(prefers-color-scheme: dark)');
    if (mq && mq.addEventListener) {
      mq.addEventListener('change', function() { if (themeMode === 'auto') applyTheme(); });
    }
  } catch (e) {}

  function openThemePicker() {
    var overlay = $('themePickerOverlay');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'themePickerOverlay';
      overlay.className = 'theme-picker-overlay';
      overlay.innerHTML = '<div class="theme-picker-panel"><div class="theme-picker-header"><span>Pilih Tema</span><button class="theme-close" id="themePickerClose">✕</button></div><div class="theme-section"><div class="theme-section-title">🌙 Gelap - Teks Terang (Tidak Samar)</div><div class="theme-grid" id="themeGridDark"></div></div><div class="theme-section"><div class="theme-section-title">☀️ Terang</div><div class="theme-grid" id="themeGridLight"></div></div><div class="theme-section"><div class="theme-grid"><div class="theme-item" data-theme="auto"><div class="theme-dot" style="background:linear-gradient(135deg,#0f1117,#f1f4f9)"></div><span>Otomatis</span></div></div></div></div>';
      document.body.appendChild(overlay);
      // inject CSS
      var style = document.createElement('style');
      style.textContent = `
        .theme-picker-overlay{position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,0.5);backdrop-filter:blur(8px);display:flex;align-items:flex-end;justify-content:center;opacity:0;pointer-events:none;transition:opacity 0.2s}
        .theme-picker-overlay.show{opacity:1;pointer-events:auto}
        .theme-picker-panel{background:var(--panel);border:1px solid var(--border);border-top-left-radius:20px;border-top-right-radius:20px;width:100%;max-width:480px;max-height:85vh;overflow-y:auto;padding:0 0 24px;transform:translateY(100%);transition:transform 0.3s cubic-bezier(0.32,0.72,0,1);box-shadow:0 -10px 40px var(--shadow)}
        .theme-picker-overlay.show .theme-picker-panel{transform:translateY(0)}
        .theme-picker-header{display:flex;align-items:center;justify-content:space-between;padding:18px 20px;border-bottom:1px solid var(--border);font-weight:700;font-size:15px;position:sticky;top:0;background:var(--panel);z-index:1;border-radius:20px 20px 0 0}
        .theme-close{width:32px;height:32px;border-radius:8px;border:1px solid var(--border);background:var(--panel-2);color:var(--text);cursor:pointer;display:flex;align-items:center;justify-content:center}
        .theme-section{padding:14px 16px 0}
        .theme-section-title{font-size:12px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:0.5px;margin-bottom:10px}
        .theme-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}
        .theme-item{display:flex;align-items:center;gap:10px;padding:12px;border:1px solid var(--border);border-radius:12px;background:var(--panel-2);cursor:pointer;transition:all 0.15s}
        .theme-item:active{transform:scale(0.97)}
        .theme-item.active{border-color:var(--accent);background:var(--panel-3);box-shadow:0 0 0 2px color-mix(in srgb, var(--accent) 25%, transparent)}
        .theme-dot{width:22px;height:22px;border-radius:50%;flex-shrink:0;border:1px solid var(--border);box-shadow:0 2px 6px rgba(0,0,0,0.15)}
        .theme-item span{font-size:12.5px;font-weight:600;color:var(--text)}
      `;
      document.head.appendChild(style);
      overlay.addEventListener('click', function(e){ if(e.target===overlay) overlay.classList.remove('show'); });
      overlay.querySelector('#themePickerClose').addEventListener('click', function(){ overlay.classList.remove('show'); });
    }
    // render grids
    var darkThemes = ['dark','dark-ocean','dark-forest','dark-ember','dark-violet','dark-midnight','dark-rose'];
    var lightThemes = ['light','light-sky','light-mint','light-peach','light-lavender','light-rose'];
    var darkColors = {'dark':'#e0141c','dark-ocean':'#2f6bff','dark-forest':'#1f9e4b','dark-ember':'#ffd60a','dark-violet':'#8a3ffc','dark-midnight':'#f2f2f2','dark-rose':'#e8246f'};
    var lightColors = {'light':'#c80f18','light-sky':'#1348c4','light-mint':'#0b6e43','light-peach':'#a84a00','light-lavender':'#6322c9','light-rose':'#b80d55'};
    function renderGrid(id, list, colors) {
      var grid = document.getElementById(id);
      if (!grid) return;
      grid.innerHTML = '';
      list.forEach(function(t){
        var div = document.createElement('div');
        div.className = 'theme-item' + (themeMode===t ? ' active' : '');
        div.setAttribute('data-theme', t);
        div.innerHTML = '<div class="theme-dot" style="background:'+ (colors[t]||'#6366f1') +'"></div><span>'+ (THEME_LABELS[t]||t) +'</span>';
        div.addEventListener('click', function(){
          themeMode = t;
          safeSet(STORAGE_THEME_MODE, themeMode);
          applyTheme();
          log('Tema: '+ (THEME_LABELS[t]||t), 'success');
          showToast('Tema '+ (THEME_LABELS[t]||t), 'success');
          setTimeout(function(){ overlay.classList.remove('show'); }, 250);
        });
        grid.appendChild(div);
      });
    }
    renderGrid('themeGridDark', darkThemes, darkColors);
    renderGrid('themeGridLight', lightThemes, lightColors);
    var autoItem = overlay.querySelector('.theme-item[data-theme="auto"]');
    if (autoItem) {
      autoItem.classList.toggle('active', themeMode==='auto');
      autoItem.onclick = function(){
        themeMode='auto'; safeSet(STORAGE_THEME_MODE, themeMode); applyTheme(); log('Tema: Otomatis','info'); overlay.classList.remove('show');
      };
    }
    overlay.classList.add('show');
  }

  $('themeBtn').addEventListener('click', function() {
    openThemePicker();
  });

  /* ============ LOG ============ */
  function renderLog() {
    if (!logListEl) return;
    if (logEntries.length === 0) {
      logListEl.innerHTML = '<div class="log-empty">Belum ada aktivitas</div>';
      return;
    }
    var html = '';
    for (var i = 0; i < logEntries.length; i++) {
      var e = logEntries[i];
      html += '<div class="log-entry ' + e.type + '">' +
        '<span class="time">' + e.time + '</span>' +
        '<span class="msg">' + escapeHtml(e.msg) + '</span>' +
      '</div>';
    }
    logListEl.innerHTML = html;
  }

  function log(msg, type) {
    type = type || 'success';
    logEntries.unshift({ time: nowTime(), msg: msg, type: type });
    if (logEntries.length > MAX_LOG) logEntries.pop();
    renderLog();

    if (!isOnToolsTab && menuBadge && (type === 'error' || type === 'warn')) {
      menuBadge.classList.add('show');
    }
  }

  $('logClearBtn').addEventListener('click', async function() {
    if (logEntries.length === 0) { showToast('Log sudah kosong', 'info'); return; }
    if (await appConfirm({message:'Bersihkan semua log?', okText:'Bersihkan', danger:true})) {
      logEntries = [];
      renderLog();
      showToast('Log dibersihkan', 'success');
    }
  });

  $('logCopyBtn').addEventListener('click', function() {
    if (logEntries.length === 0) { showToast('Log masih kosong', 'warn'); return; }
    var text = logEntries.map(function(e) { return '[' + e.time + '] ' + e.msg; }).join('\n');
    copyToClipboard(text, 'Log dicopy (' + logEntries.length + ' entri)');
  });

  /* ============ CLIPBOARD ============ */
  function copyToClipboard(text, successMsg) {
    if (!text) return;
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(function() {
        showToast(successMsg || 'Tersalin', 'success');
        log(successMsg || 'Tersalin', 'success');
      }).catch(function() { legacyCopy(text, successMsg); });
    } else {
      legacyCopy(text, successMsg);
    }
  }

  function legacyCopy(text, successMsg) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      ta.style.top = '0';
      ta.setAttribute('readonly', '');
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, text.length);
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      if (ok) { showToast(successMsg || 'Tersalin', 'success'); log(successMsg || 'Tersalin', 'success'); }
      else { showToast('Gagal copy — tekan lama manual', 'error'); }
    } catch (e) {
      showToast('Gagal copy ke clipboard', 'error');
    }
  }

  /* ============ FONT EDITOR ============ */
  function getEditorFont() {
    var v = parseInt(safeGet(STORAGE_FONT, DEFAULT_FONT), 10);
    if (isNaN(v) || v < MIN_FONT || v > MAX_FONT) return DEFAULT_FONT;
    return v;
  }
  function setEditorFont(size) {
    size = Math.max(MIN_FONT, Math.min(MAX_FONT, size));
    document.documentElement.style.setProperty('--editor-font', size + 'px');
    safeSet(STORAGE_FONT, size);
    if (fontDisplay) fontDisplay.textContent = size;
  }

  $('fontDecBtn').addEventListener('click', function() {
    var cur = getEditorFont();
    if (cur <= MIN_FONT) { showToast('Font sudah minimum', 'info'); return; }
    setEditorFont(cur - 1);
  });
  $('fontIncBtn').addEventListener('click', function() {
    var cur = getEditorFont();
    if (cur >= MAX_FONT) { showToast('Font sudah maksimum', 'info'); return; }
    setEditorFont(cur + 1);
  });
  setEditorFont(getEditorFont());
  (function() {
    var copyBtn = $('quickFindCopy');
    var copyModal = $('findCopyModal');
    var copyClose = $('findCopyModalClose');
    var copyBackdrop = $('findCopyModalBackdrop');
    if (!copyBtn || !copyModal) return;

    function syncQuickFindCopyBtn() {
      var hasMatch = Array.isArray(quickFindMatches) && quickFindMatches.length > 0 && quickFindMatches[quickFindIndex];
      copyBtn.disabled = !hasMatch;
    }

    if (quickFindInput) {
      quickFindInput.addEventListener('input', function() { quickFindIndex = 0; updateQuickFindUI(); if (quickFindMatches.length > 0) qfJumpClean(0); return; setTimeout(syncQuickFindCopyBtn, 0); });
    }
    if (quickFindPrev) quickFindPrev.addEventListener('click', syncQuickFindCopyBtn);
    if (quickFindNext) quickFindNext.addEventListener('click', syncQuickFindCopyBtn);
    if (quickFindClear) quickFindClear.addEventListener('click', function() { setTimeout(syncQuickFindCopyBtn, 0); });
    var jumpBtn = $('findJumpBtn');
    if (jumpBtn) jumpBtn.addEventListener('click', function() { setTimeout(syncQuickFindCopyBtn, 30); });

    function closeCopyModal() { copyModal.hidden = true; }

    copyBtn.addEventListener('click', function() {
      syncQuickFindCopyBtn();
      if (copyBtn.disabled) {
        showToast('Belum ada hasil match untuk dicopy', 'warn');
        return;
      }
      copyModal.hidden = false;
    });

    if (copyClose) copyClose.addEventListener('click', closeCopyModal);
    if (copyBackdrop) copyBackdrop.addEventListener('click', closeCopyModal);

    copyModal.addEventListener('click', function(e) {
      var btn = e.target.closest('.find-copy-btn');
      if (!btn || !codeArea) return;
      var m = (Array.isArray(quickFindMatches) && quickFindMatches[quickFindIndex]) ? quickFindMatches[quickFindIndex] : null;
      if (!m) {
        showToast('Match aktif tidak ditemukan', 'warn');
        closeCopyModal();
        return;
      }
      var mode = btn.getAttribute('data-mode') || 'both';
      var n = parseInt(btn.getAttribute('data-len'), 10) || 100;
      var src = String(codeArea.value || '');
      var start = Math.max(0, Math.min(src.length, m.start));
      var end = Math.max(start, Math.min(src.length, m.end));
      var from = start;
      var to = end;

      if (mode === 'prev') {
        from = Math.max(0, start - n);
        to = end;
      } else if (mode === 'next') {
        from = start;
        to = Math.min(src.length, end + n);
      } else {
        from = Math.max(0, start - n);
        to = Math.min(src.length, end + n);
      }

      var snippet = src.slice(from, to);
      closeCopyModal();
      copyToClipboard(snippet, 'Tersalin ' + snippet.length + ' karakter');
    });
  })();

  window.appConfirm = function(opts) {
    var cfg = (typeof opts === 'string') ? { message: opts } : (opts || {});
    var modal = $('appConfirmModal');
    var titleEl = $('appConfirmTitle');
    var msgEl = $('appConfirmMessage');
    var okBtn = $('appConfirmOk');
    var cancelBtn = $('appConfirmCancel');
    var closeBtn = $('appConfirmClose');
    var backdrop = $('appConfirmBackdrop');

    return new Promise(function(resolve) {
      if (!modal || !msgEl || !okBtn || !cancelBtn) {
        resolve(false);
        return;
      }
      var settled = false;
      function finish(val) {
        if (settled) return;
        settled = true;
        modal.hidden = true;
        okBtn.removeEventListener('click', onOk);
        cancelBtn.removeEventListener('click', onCancel);
        if (closeBtn) closeBtn.removeEventListener('click', onCancel);
        if (backdrop) backdrop.removeEventListener('click', onCancel);
        resolve(Boolean(val));
      }
      function onOk() { finish(true); }
      function onCancel() { finish(false); }

      if (titleEl) titleEl.textContent = cfg.title || 'Konfirmasi';
      msgEl.textContent = cfg.message || '';
      okBtn.textContent = cfg.okText || 'Lanjutkan';
      cancelBtn.textContent = cfg.cancelText || 'Batal';
      okBtn.className = 'app-confirm-btn ' + (cfg.danger ? 'danger' : 'primary');

      okBtn.addEventListener('click', onOk);
      cancelBtn.addEventListener('click', onCancel);
      if (closeBtn) closeBtn.addEventListener('click', onCancel);
      if (backdrop) backdrop.addEventListener('click', onCancel);

      modal.hidden = false;
    });
  };

  /* ============ FONT SIZE DROPDOWN ============ */
  (function() {
    var btn = $('fontSizeBtn');
    var menu = $('fontSizeMenu');
    if (!btn || !menu) return;

    function closeMenu() { menu.hidden = true; }

    btn.addEventListener('click', function(e) {
      e.stopPropagation();
      menu.hidden = !menu.hidden;
    });

    document.addEventListener('click', function(e) {
      if (menu.hidden) return;
      if (menu.contains(e.target) || btn.contains(e.target)) return;
      closeMenu();
    });

    document.addEventListener('keydown', function(e) {
      if (e.key === 'Escape' && !menu.hidden) closeMenu();
    });
  })();

  
  /* ============ EDIT TOGGLE - lock/unlock HTML edit ============ */
  var editToggleBtn = $('editToggleBtn');
  var editToggleLabel = $('editToggleLabel');
  var isEditMode = false; // default OFF = tidak bisa edit
  function applyEditMode(on) {
    isEditMode = !!on;
    if (codeArea) {
      codeArea.readOnly = !isEditMode;
      codeArea.setAttribute('aria-readonly', String(!isEditMode));
      if (!isEditMode) {
        try { codeArea.blur(); } catch(e) {}
      } else {
        if (isKeyboardOn) {
          codeArea.setAttribute('inputmode', 'text');
        }
      }
    }
    if (editToggleBtn) {
      editToggleBtn.classList.toggle('active', isEditMode);
      editToggleBtn.title = isEditMode ? 'Edit ON - bisa edit HTML' : 'Edit OFF - HTML terkunci';
    }
    if (editToggleLabel) {
      editToggleLabel.textContent = isEditMode ? 'ON' : 'OFF';
    }
    if (isEditMode) {
      if (isKeyboardOn) { try { codeArea.focus(); } catch(e) {} }
      showToast('Edit ON - HTML bisa diedit', 'success');
      log('Edit mode: ON', 'info');
    } else {
      showToast('Edit OFF - HTML terkunci', 'info');
      log('Edit mode: OFF', 'info');
    }
    try { safeSet('hp_edit_mode', isEditMode ? '1' : '0'); } catch(e) {}
  }
  // init default OFF (locked)
  (function initEditMode(){
    var saved = null;
    try { saved = localStorage.getItem('hp_edit_mode'); } catch(e) {}
    // default OFF, kecuali user pernah ON sebelumnya
    if (saved === '1') {
      applyEditMode(true);
    } else {
      applyEditMode(false);
    }
  })();
  if (editToggleBtn) {
    editToggleBtn.addEventListener('click', function(){
      applyEditMode(!isEditMode);
    });
  }

  
  /* ============ KEYBOARD TOGGLE - hanya untuk #codeArea, tidak ganggu batch/find ============ */
  var keyboardToggleBtn = $('keyboardToggleBtn');
  var keyboardToggleLabel = $('keyboardToggleLabel');
  var isKeyboardOn = true; // default ON, tapi karena Edit OFF maka keyboard tetap tidak muncul
  function applyKeyboardMode(on) {
    isKeyboardOn = !!on;
    if (!codeArea) return;
    if (isKeyboardOn) {
      codeArea.setAttribute('inputmode', 'text');
      codeArea.readOnly = !isEditMode;
      codeArea.setAttribute('aria-readonly', String(!isEditMode));
    } else {
      codeArea.setAttribute('inputmode', 'none');
      try { codeArea.blur(); } catch(e) {}
    }
    if (keyboardToggleBtn) {
      keyboardToggleBtn.classList.toggle('active', isKeyboardOn);
      keyboardToggleBtn.title = isKeyboardOn ? 'Keyboard ON - bisa muncul' : 'Keyboard OFF - tidak muncul saat tap';
    }
    if (keyboardToggleLabel) {
      keyboardToggleLabel.textContent = isKeyboardOn ? 'ON' : 'OFF';
    }
    try { safeSet('hp_keyboard_mode', isKeyboardOn ? '1' : '0'); } catch(e) {}
    if (isKeyboardOn) {
      showToast('Keyboard ON', 'info');
      log('Keyboard: ON (hanya #codeArea)', 'info');
    } else {
      showToast('Keyboard OFF - tap tidak munculkan keyboard', 'info');
      log('Keyboard: OFF (hanya #codeArea)', 'info');
    }
  }
  (function initKeyboardMode(){
    var saved = null;
    try { saved = localStorage.getItem('hp_keyboard_mode'); } catch(e) {}
    if (saved === '0') {
      applyKeyboardMode(false);
    } else {
      applyKeyboardMode(true);
    }
  })();
  if (keyboardToggleBtn) {
    keyboardToggleBtn.addEventListener('click', function(e){
      e.stopPropagation();
      applyKeyboardMode(!isKeyboardOn);
      if (!isKeyboardOn && isEditMode) {
        try { codeArea.blur(); } catch(e2) {}
      }
    });
  }

  /* ============ AI PROMPT + LONG-PRESS EDITOR ============ */
  var promptEditorModal = $('promptEditorModal');
  var promptEditorInput = $('promptEditorInput');
  var promptEditorTitle = $('promptEditorTitle');
  var promptEditorClose = $('promptEditorClose');
  var promptEditorBackdrop = $('promptEditorBackdrop');
  var promptEditorSave = $('promptEditorSave');
  var promptEditorReset = $('promptEditorReset');
  var _peTarget = null;
  var _peDefault = '';
  var _peOnSave = null;

  function openPromptEditor(which) {
    if (!promptEditorModal) return;
    _peTarget = which;
    if (which === 'find') {
      promptEditorTitle.textContent = 'Prompt Find & Replace';
      _peDefault = AI_PROMPT_FIND_DEFAULT;
      _peOnSave = function(v) { AI_PROMPT_FIND = v; safeSet('hp_prompt_find', v); };
    } else {
      promptEditorTitle.textContent = 'Prompt Batch Replace';
      _peDefault = AI_PROMPT_BATCH_DEFAULT;
      _peOnSave = function(v) { AI_PROMPT_BATCH = v; safeSet('hp_prompt_batch', v); };
    }
    promptEditorInput.value = (which === 'find') ? AI_PROMPT_FIND : AI_PROMPT_BATCH;
    promptEditorModal.hidden = false;
    setTimeout(function() { try { promptEditorInput.focus(); } catch(e){} }, 120);
  }
  function closePromptEditor() {
    if (promptEditorModal) promptEditorModal.hidden = true;
    _peTarget = null;
    _peOnSave = null;
  }
  if (promptEditorClose) promptEditorClose.addEventListener('click', closePromptEditor);
  if (promptEditorBackdrop) promptEditorBackdrop.addEventListener('click', closePromptEditor);
  if (promptEditorSave) promptEditorSave.addEventListener('click', function() {
    if (!_peOnSave) return;
    var v = promptEditorInput.value;
    if (!v.trim()) { showToast('Prompt kosong — tidak disimpan', 'warn'); return; }
    _peOnSave(v);
    showToast('Prompt disimpan', 'success');
    log('Prompt ' + (_peTarget === 'find' ? 'Find' : 'Batch') + ' disimpan (' + v.length + ' char)', 'success');
    closePromptEditor();
  });
  if (promptEditorReset) promptEditorReset.addEventListener('click', async function() {
    if (!_peDefault) return;
    if (!await appConfirm({message:'Kembalikan ke prompt default?\nPerubahan yang belum disimpan akan hilang.', okText:'Kembalikan', danger:true})) return;
    promptEditorInput.value = _peDefault;
    showToast('Direset ke default — tap Simpan untuk menyimpan', 'info');
  });

  function attachPromptLongPress(btnId, which) {
    var btn = $(btnId);
    if (!btn) return;
    var timer = null;
    var wasLong = false;
    var lastTouch = 0;

    function doShort() {
      var txt = (which === 'find') ? AI_PROMPT_FIND : AI_PROMPT_BATCH;
      var label = (which === 'find') ? 'Prompt Find & Replace dicopy' : 'Prompt Batch Replace dicopy';
      copyToClipboard(txt, label);
    }
    function doLong() {
      try { navigator.vibrate && navigator.vibrate(30); } catch(e) {}
      openPromptEditor(which);
    }
    function start() {
      wasLong = false;
      if (timer) clearTimeout(timer);
      timer = setTimeout(function() {
        timer = null;
        wasLong = true;
        doLong();
      }, 500);
    }
    function end(e) {
      if (timer) { clearTimeout(timer); timer = null; }
      if (wasLong) {
        if (e && e.preventDefault) e.preventDefault();
        wasLong = false;
        return;
      }
      doShort();
    }
    function cancel() {
      if (timer) { clearTimeout(timer); timer = null; }
      wasLong = false;
    }

    btn.addEventListener('touchstart', function() { lastTouch = Date.now(); start(); }, { passive: true });
    btn.addEventListener('touchend', function(e) { end(e); });
    btn.addEventListener('touchcancel', cancel);
    btn.addEventListener('mousedown', function() {
      if (Date.now() - lastTouch < 800) return;
      start();
    });
    btn.addEventListener('mouseup', function(e) {
      if (Date.now() - lastTouch < 800) return;
      end(e);
    });
    btn.addEventListener('mouseleave', cancel);
    btn.addEventListener('contextmenu', function(e) { e.preventDefault(); });
  }
  attachPromptLongPress('promptBtn', 'find');
  attachPromptLongPress('promptBatchBtn', 'batch');

  /* ============ SEARCH OPTIONS ============ */
  searchOpts.caseSensitive = safeGet(STORAGE_OPT_CASE, '0') === '1';
  searchOpts.wholeWord = safeGet(STORAGE_OPT_WORD, '0') === '1';
  searchOpts.regex = safeGet(STORAGE_OPT_REGEX, '0') === '1';
  searchOpts.smart = safeGet(STORAGE_OPT_SMART, '0') === '1';

  function updateOptChipsUI() {
    var chips = optChipsEl.querySelectorAll('.opt-chip');
    for (var i = 0; i < chips.length; i++) {
      var opt = chips[i].getAttribute('data-opt');
      chips[i].classList.toggle('active', !!searchOpts[opt]);
    }
  }
  updateOptChipsUI();

  optChipsEl.addEventListener('click', function(e) {
    var chip = e.target.closest('.opt-chip');
    if (!chip) return;
    var opt = chip.getAttribute('data-opt');
    if (!opt) return;

    searchOpts[opt] = !searchOpts[opt];

    var storageKey = {
      case: STORAGE_OPT_CASE,
      word: STORAGE_OPT_WORD,
      regex: STORAGE_OPT_REGEX,
      smart: STORAGE_OPT_SMART
    }[opt];
    safeSet(storageKey, searchOpts[opt] ? '1' : '0');

    if (opt === 'regex' && searchOpts.regex) {
      searchOpts.smart = false;
      safeSet(STORAGE_OPT_SMART, '0');
    } else if (opt === 'smart' && searchOpts.smart) {
      searchOpts.regex = false;
      safeSet(STORAGE_OPT_REGEX, '0');
    }

    updateOptChipsUI();
    resetMatchNav();
    updateMatchInfo();

    var labels = { case: 'Case Sensitive', word: 'Kata Utuh', regex: 'Regex', smart: 'Mode Pintar' };
    showToast(labels[opt] + ': ' + (searchOpts[opt] ? 'AKTIF' : 'NONAKTIF'), 'info');
    log(labels[opt] + ': ' + (searchOpts[opt] ? 'AKTIF' : 'NONAKTIF'), 'info');
  });

  /* ============ REGEX HELPERS ============ */
  function escapeRegexLiteral(str) {
    return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
  function escapeRegexChar(c) {
    if (/[.*+?^${}()|[\]\\]/.test(c)) return '\\' + c;
    return c;
  }

  function buildSearchRegex(find, opts) {
    if (!find) return null;
    if (find.length > 5000) return null;
    var pattern = '';

    if (opts.regex) {
      pattern = find;
    } else if (opts.smart && find.length <= 60) {
      if (!/\S/.test(find)) return null;
      for (var i = 0; i < find.length; i++) {
        var c = find[i];
        if (/\s/.test(c)) pattern += '\\s*';
        else pattern += escapeRegexChar(c) + '\\s*';
      }
      pattern = pattern.replace(/\\s\*$/, '');
    } else {
      pattern = escapeRegexLiteral(find);
    }

    if (!pattern) return null;
    if (opts.wholeWord) pattern = '\\b(?:' + pattern + ')\\b';

    var flags = 'g';
    if (!opts.caseSensitive) flags += 'i';

    try { return new RegExp(pattern, flags); }
    catch (e) { return null; }
  }

  function isRegexValid(find, opts) {
    if (!find) return true;
    if (!opts.regex) return true;
    return buildSearchRegex(find, opts) !== null;
  }

  /* ============ COUNT & GATHER ============ */
  function countMatchesInText(text, find) {
    if (!find) return 0;

    var MAX_COUNT = 2000;
    var TIME_BUDGET = 80;
    var startTime = Date.now();

    var effectiveSmart = searchOpts.smart && find.length <= 60;
if (!searchOpts.regex && !effectiveSmart && !searchOpts.wholeWord) {
      var haystack = searchOpts.caseSensitive ? text : text.toLowerCase();
      var needle = searchOpts.caseSensitive ? find : find.toLowerCase();
      if (!needle) return 0;
      var fc = 0, idx = 0;
      while ((idx = haystack.indexOf(needle, idx)) !== -1) {
        fc++;
        idx += needle.length;
        if (fc >= MAX_COUNT) return MAX_COUNT;
        if ((fc & 255) === 0 && Date.now() - startTime > TIME_BUDGET) return MAX_COUNT;
      }
      return fc;
    }

    var re = buildSearchRegex(find, searchOpts);
    if (!re) return 0;
    var count = 0;
    var m;
    while ((m = re.exec(text)) !== null) {
      count++;
      if (m[0].length === 0) re.lastIndex++;
      if (count >= MAX_COUNT) break;
      if ((count & 255) === 0 && Date.now() - startTime > TIME_BUDGET) return MAX_COUNT;
    }
    return count;
  }

  function gatherMatches(text, find, limit) {
    var matches = [];
    if (!find) return matches;
    var re = buildSearchRegex(find, searchOpts);
    if (!re) return matches;
    var m;
    while ((m = re.exec(text)) !== null) {
      matches.push({ start: m.index, end: m.index + m[0].length, text: m[0] });
      if (matches.length >= limit) break;
      if (m[0].length === 0) re.lastIndex++;
    }
    return matches;
  }

  function countMatches() {
    return countMatchesInText(codeArea.value, findInput.value);
  }

  /* ============ FIND PREVIEW ============ */
  var flashCountTimer = null;

  function renderFindPreview(totalParam) {
    if (!findPreviewBody || !findPreviewCount) return;
    if (flashCountTimer) { clearTimeout(flashCountTimer); flashCountTimer = null; }
    var find = findInput.value;

    if (!find) {
      findPreviewCount.textContent = '—';
      findPreviewCount.className = 'find-preview-count empty';
      findPreviewBody.innerHTML = '<div class="find-preview-empty">Ketik di kolom "Cari teks" untuk melihat pratinjau</div>';
      return;
    }

    if (find.length > 1000) {
  findPreviewCount.textContent = '!';
  findPreviewCount.className = 'find-preview-count error';
  findPreviewBody.innerHTML = '<div class="find-preview-empty">Preview dimatikan untuk teks panjang (>1000 char). Cek & Ganti tetap berfungsi.</div>';
  return;
}
if (searchOpts.regex && !isRegexValid(find, searchOpts)) {
  findPreviewCount.textContent = '!';
      findPreviewCount.className = 'find-preview-count error';
      findPreviewBody.innerHTML = '<div class="find-preview-empty">❌ Pola regex tidak valid</div>';
      return;
    }

    if (searchOpts.smart && !searchOpts.regex && !/\S/.test(find)) {
      findPreviewCount.textContent = '0x';
      findPreviewCount.className = 'find-preview-count error';
      findPreviewBody.innerHTML = '<div class="find-preview-empty">⚠️ Isi teks selain spasi untuk mencari</div>';
      return;
    }

    var total = (typeof totalParam === 'number') ? totalParam : countMatches();
    if (total < 0) total = 0;
    var code = codeArea.value;

    if (total === 0) {
      findPreviewCount.textContent = '0x';
      findPreviewCount.className = 'find-preview-count error';
      findPreviewBody.innerHTML = '<div class="find-preview-empty">❌ Tidak ada teks yang cocok</div>';
      return;
    }

    findPreviewCount.textContent = total + 'x';
    findPreviewCount.className = 'find-preview-count success';

    var replaceVal = replaceInput.value;
    var showAfter = replaceVal.length > 0;
    var matches = gatherMatches(code, find, MAX_PREVIEW_ITEMS);
    var html = '';

    if (showAfter) {
      var reCheck = buildSearchRegex(find, searchOpts);
      if (reCheck) {
        reCheck.lastIndex = 0;
        if (replaceVal.length <= 1000 && reCheck.test(replaceVal)) {
          html += '<div class="find-preview-warn">⚠️ Teks pengganti mengandung teks yang dicari — hasil akan tetap mengandung teks asli (bukan bug).</div>';
        }
      }
    }

    for (var i = 0; i < matches.length; i++) {
      var mm = matches[i];
      var ctxStart = Math.max(0, mm.start - PREVIEW_CTX);
      var ctxEnd = Math.min(code.length, mm.end + PREVIEW_CTX);
      var before = code.slice(ctxStart, mm.start);
      var mid = code.slice(mm.start, mm.end);
      if (mid.length > 600) {
        mid = mid.slice(0, 300) + '…[' + (mid.length - 600) + ' karakter disembunyikan]…' + mid.slice(-300);
      }
      var after = code.slice(mm.end, ctxEnd);
      var prefix = ctxStart > 0 ? '…' : '';
      var suffix = ctxEnd < code.length ? '…' : '';
      var isActive = (i === currentMatchIndex);

      html += '<div class="find-preview-item' + (isActive ? ' active' : '') + '" data-match-index="' + i + '">' +
        '<span class="find-preview-num">' + (i + 1) + '</span>' +
        '<div class="find-preview-content">' +
          '<div class="find-preview-line find-preview-before">' +
            '<span class="find-preview-tag">ASLI</span>' +
            '<span class="find-preview-text">' +
              escapeHtml(prefix + before) + '<mark>' + escapeHtml(mid) + '</mark>' + escapeHtml(after + suffix) +
            '</span>' +
          '</div>';
      if (showAfter) {
        html += '<div class="find-preview-line find-preview-after">' +
          '<span class="find-preview-tag">JADI</span>' +
          '<span class="find-preview-text">' +
            escapeHtml(prefix + before) + '<ins>' + escapeHtml(replaceVal.slice(0, 200)) + (replaceVal.length > 200 ? '…' : '') + '</ins>' + escapeHtml(after + suffix) +
          '</span>' +
        '</div>';
      }
      html += '</div></div>';
    }

    if (total > MAX_PREVIEW_ITEMS) {
  var extra = total - MAX_PREVIEW_ITEMS;
  var navNote = (currentMatchIndex >= MAX_PREVIEW_ITEMS)
    ? ' · aktif #' + (currentMatchIndex + 1)
    : '';
  html += '<div class="find-preview-more">+ ' + extra + ' kecocokan lagi' + navNote + '…</div>';
}

    findPreviewBody.innerHTML = html;
  }

  function flashPreviewCount(type, text, duration) {
    if (!findPreviewCount) return;
    if (flashCountTimer) { clearTimeout(flashCountTimer); flashCountTimer = null; }

    findPreviewCount.textContent = text;
    findPreviewCount.className = 'find-preview-count ' + (type === 'success' ? 'flash-ok' : 'flash-err');

    flashCountTimer = setTimeout(function() {
      flashCountTimer = null;
      var find = findInput.value;
      if (!find) return;
      var total = countMatches();
      if (total === 0) {
        findPreviewCount.textContent = '0x';
        findPreviewCount.className = 'find-preview-count error';
      } else {
        findPreviewCount.textContent = total + 'x';
        findPreviewCount.className = 'find-preview-count success';
      }
    }, duration || 3000);
  }

  /* ============ MATCH NAVIGATOR ============ */
  function resetMatchNav() {
    currentMatchIndex = 0;
  }

  function updateMatchNavUI(totalParam) {
    var total = (typeof totalParam === 'number') ? totalParam : countMatches();
    if (total <= 0) {
      matchNavEl.hidden = true;
      if (matchPrevBtn) matchPrevBtn.disabled = true;
      if (matchNextBtn) matchNextBtn.disabled = true;
      if (matchCounterEl) matchCounterEl.textContent = '0 / 0';
      return;
    }
    matchNavEl.hidden = false;
    if (currentMatchIndex >= total) currentMatchIndex = total - 1;
    if (currentMatchIndex < 0) currentMatchIndex = 0;
    matchCounterEl.textContent = (currentMatchIndex + 1) + ' / ' + total;
    if (matchPrevBtn) matchPrevBtn.disabled = false;
    if (matchNextBtn) matchNextBtn.disabled = false;
  }

  matchPrevBtn.addEventListener('click', function() {
    var total = countMatches();
    if (total === 0) return;
    currentMatchIndex = (currentMatchIndex - 1 + total) % total; try { var _ms = gatherMatches(codeArea.value, findInput.value, 2000); var _mm = _ms[currentMatchIndex]; if (_mm) { switchTab('home'); var _ro = codeArea.readOnly, _im = codeArea.getAttribute('inputmode'); if (_ro) codeArea.readOnly = false; if (_im === 'none') codeArea.setAttribute('inputmode','text'); codeArea.setSelectionRange(_mm.start, _mm.end); setTimeout(function(){ scrollTextareaToMatch(_mm.start); try { codeArea.setSelectionRange(_mm.start, _mm.end); } catch(e){} }, 80); if (_ro) codeArea.readOnly = true; if (_im === 'none') codeArea.setAttribute('inputmode','none'); } } catch(e){}
    updateMatchNavUI(total);
    renderFindPreview(total);
    scrollToActivePreviewItem();
  });
  matchNextBtn.addEventListener('click', function() {
    var total = countMatches();
    if (total === 0) return;
    currentMatchIndex = (currentMatchIndex + 1) % total; try { var _ms2 = gatherMatches(codeArea.value, findInput.value, 2000); var _mm2 = _ms2[currentMatchIndex]; if (_mm2) { switchTab('home'); var _ro2 = codeArea.readOnly, _im2 = codeArea.getAttribute('inputmode'); if (_ro2) codeArea.readOnly = false; if (_im2 === 'none') codeArea.setAttribute('inputmode','text'); codeArea.setSelectionRange(_mm2.start, _mm2.end); setTimeout(function(){ scrollTextareaToMatch(_mm2.start); try { codeArea.setSelectionRange(_mm2.start, _mm2.end); } catch(e){} }, 80); if (_ro2) codeArea.readOnly = true; if (_im2 === 'none') codeArea.setAttribute('inputmode','none'); } } catch(e){}
    updateMatchNavUI(total);
    renderFindPreview(total);
    scrollToActivePreviewItem();
  });

  function scrollToActivePreviewItem() {
    var item = findPreviewBody.querySelector('.find-preview-item.active');
    if (item && item.scrollIntoView) {
      try { var b = findPreviewBody; var r = item.getBoundingClientRect(); var br = b.getBoundingClientRect(); if (r.top < br.top) b.scrollTop += r.top - br.top; else if (r.bottom > br.bottom) b.scrollTop += r.bottom - br.bottom; }
      catch (e) {}
    }
  }

  findPreviewBody.addEventListener('click', function(e) {
    var item = e.target.closest('.find-preview-item');
    if (!item) return;
    var idx = parseInt(item.getAttribute('data-match-index'), 10);
    if (isNaN(idx)) return;
    currentMatchIndex = idx; try { var _ms3 = gatherMatches(codeArea.value, findInput.value, 2000); var _mm3 = _ms3[idx]; if (_mm3) { switchTab('home'); var _ro3 = codeArea.readOnly, _im3 = codeArea.getAttribute('inputmode'); if (_ro3) codeArea.readOnly = false; if (_im3 === 'none') codeArea.setAttribute('inputmode','text'); codeArea.setSelectionRange(_mm3.start, _mm3.end); setTimeout(function(){ scrollTextareaToMatch(_mm3.start); try { codeArea.setSelectionRange(_mm3.start, _mm3.end); } catch(e){} }, 80); if (_ro3) codeArea.readOnly = true; if (_im3 === 'none') codeArea.setAttribute('inputmode','none'); } } catch(e){}
    updateMatchNavUI();
    renderFindPreview();
    scrollToActivePreviewItem();
  });

  /* ============ MATCH INFO ============ */
  function updateMatchInfo() {
    var find = findInput.value;
    if (!find) {
      matchInfo.textContent = 'Masukkan teks untuk mencari';
      matchInfo.className = 'match-info';
      resetMatchNav();
      updateMatchNavUI(0);
      renderFindPreview(0);
      return;
    }
    if (searchOpts.regex && !isRegexValid(find, searchOpts)) {
      matchInfo.textContent = '❌ Pola regex tidak valid';
      matchInfo.className = 'match-info error';
      matchNavEl.hidden = true;
      renderFindPreview(0);
      return;
    }
    if (searchOpts.smart && !searchOpts.regex && !/\S/.test(find)) {
      matchInfo.textContent = '⚠️ Isi teks selain spasi';
      matchInfo.className = 'match-info warn';
      matchNavEl.hidden = true;
      renderFindPreview(0);
      return;
    }

    var count = countMatches();
    var flags = [];
    if (searchOpts.caseSensitive) flags.push('Case');
    if (searchOpts.wholeWord) flags.push('Utuh');
    if (searchOpts.regex) flags.push('Regex');
    if (searchOpts.smart) flags.push('Pintar');
    var suffix = flags.length ? ' · ' + flags.join(', ') : '';

    if (count === 0) {
      matchInfo.textContent = '❌ Tidak ditemukan' + suffix;
      matchInfo.className = 'match-info error';
    } else if (count >= 10000) {
      matchInfo.textContent = '✓ 10000+ kecocokan' + suffix;
      matchInfo.className = 'match-info success';
    } else {
      matchInfo.textContent = '✓ ' + count + ' kecocokan' + suffix;
      matchInfo.className = 'match-info success';
    }
    updateMatchNavUI(count);
    renderFindPreview(count);
  }

  function setMatchInfoReport(text, type) {
    if (!matchInfo) return;
    matchInfo.textContent = text;
    matchInfo.className = 'match-info' + (type ? ' ' + type : '');
    if (type === 'success') {
      matchInfo.classList.add('flash-ok');
      setTimeout(function() {
        if (matchInfo) matchInfo.classList.remove('flash-ok');
      }, 500);
    }
  }

  var matchInfoTimer = null;
  function scheduleUpdateMatchInfo() {
    if (currentTab !== 'find') return;
if (matchInfoTimer) clearTimeout(matchInfoTimer);
    matchInfoTimer = setTimeout(function() {
      matchInfoTimer = null;
      updateMatchInfo();
    }, 400);
  }

  findInput.addEventListener('input', function() {
    resetMatchNav();
    scheduleUpdateMatchInfo();
  });
  replaceInput.addEventListener('input', function() {
    scheduleUpdateMatchInfo();
  });

  /* ============ CLEAR ALL ============ */
  $('clearAllBtn').addEventListener('click', function() {
    if (!findInput.value && !replaceInput.value) { showToast('Kedua kolom sudah kosong', 'info'); return; }
    findInput.value = '';
    replaceInput.value = '';
    resetMatchNav();
    updateMatchInfo();
    showToast('Kolom Cari & Ganti dibersihkan', 'success');
    log('Kolom Cari & Ganti dibersihkan', 'info');
  });

  /* ============ SWAP ============ */
  $('swapBtn').addEventListener('click', function() {
    var f = findInput.value;
    var r = replaceInput.value;
    if (!f && !r) { showToast('Kedua kolom kosong', 'warn'); return; }
    findInput.value = r;
    replaceInput.value = f;
    resetMatchNav();
    updateMatchInfo();
    showToast('Kolom Cari ↔ Ganti ditukar', 'success');
    log('Kolom Cari & Ganti ditukar', 'info');
  });

  /* ============ REPLACE HELPERS ============ */
  function doReplaceOne(text, find, replaceVal, opts) {
    var re = buildSearchRegex(find, opts);
    if (!re) return { ok: false, reason: 'invalid' };
    re.lastIndex = 0;
    var m = re.exec(text);
    if (!m) return { ok: false, reason: 'notfound' };

    var start = m.index;
    var end = m.index + m[0].length;
    var expanded = replaceVal;

    if (opts.regex) {
      var sub = text.slice(start, end);
      var singleFlags = re.flags.replace(/g/g, '');
      try {
        var singleRe = new RegExp('^(?:' + re.source + ')$', singleFlags);
        expanded = sub.replace(singleRe, replaceVal);
      } catch (e) {}
    }

    return {
      ok: true,
      newText: text.slice(0, start) + expanded + text.slice(end),
      matchStart: start, matchEnd: end,
      matchedText: m[0], replacement: expanded
    };
  }

  function doReplaceAll(text, find, replaceVal, opts) {
    var re = buildSearchRegex(find, opts);
    if (!re) return { ok: false, reason: 'invalid', count: 0 };

    var count = 0, m, lastIdx = -1, lastLen = -1;
    while ((m = re.exec(text)) !== null) {
      if (m.index === lastIdx && m[0].length === lastLen) { re.lastIndex++; continue; }
      lastIdx = m.index; lastLen = m[0].length;
      count++;
      if (m[0].length === 0) re.lastIndex++;
      if (count > 100000) break;
    }

    if (count === 0) return { ok: true, count: 0, newText: text };

    re.lastIndex = 0;
    var newText;
    try {
      if (opts.regex) {
        newText = text.replace(re, replaceVal);
      } else {
        newText = text.replace(re, function() { return replaceVal; });
      }
    } catch (e) {
      return { ok: false, reason: 'error', count: 0 };
    }
    return { ok: true, count: count, newText: newText };
  }

  /* ============ REPLACE BUTTONS ============ */
  $('replaceOneBtn').addEventListener('click', function() {
    var find = findInput.value;
    if (!find) { showToast('Isi kolom Cari dulu', 'warn'); return; }
    if (find === replaceInput.value && !searchOpts.regex) {
      showToast('Teks Cari & Ganti sama — tidak ada perubahan', 'warn');
      return;
    }
    if (searchOpts.regex && !isRegexValid(find, searchOpts)) {
      showToast('❌ Pola regex tidak valid', 'error'); return;
    }
    if (searchOpts.smart && !searchOpts.regex && !/\S/.test(find)) {
      showToast('Isi teks selain spasi', 'warn'); return;
    }

    var beforeText = codeArea.value;
    var res = doReplaceOne(beforeText, find, replaceInput.value, searchOpts);

    if (!res.ok) {
      if (res.reason === 'invalid') {
        setMatchInfoReport('❌ Pola pencarian tidak valid', 'error');
        flashPreviewCount('error', '✗', 2500);
        log('Ganti 1 gagal — pola tidak valid', 'error');
      } else {
        setMatchInfoReport('❌ Teks tidak ditemukan', 'error');
        flashPreviewCount('error', '✗', 2500);
        log('Ganti 1 gagal — tidak ditemukan', 'error');
      }
      return;
    }

    codeArea.value = res.newText;
    afterCodeChange();
    updateMatchInfo();

    var remaining = countMatches();
    if (remaining > 0) {
      setMatchInfoReport('✅ Berhasil diganti · sisa ' + remaining + 'x', 'success');
      flashPreviewCount('success', '✓ OK', 3000);
      log('Ganti 1 berhasil · sisa ' + remaining + 'x', 'success');
    } else {
      setMatchInfoReport('✅ Berhasil diganti (tuntas)', 'success');
      flashPreviewCount('success', '✓', 3000);
      log('Ganti 1 berhasil · tuntas', 'success');
    }
  });

  $('replaceAllBtn').addEventListener('click', function() {
    var find = findInput.value;
    if (!find) { showToast('Isi kolom Cari dulu', 'warn'); return; }
    if (find === replaceInput.value && !searchOpts.regex) {
      showToast('Teks Cari & Ganti sama — tidak ada perubahan', 'warn');
      return;
    }
    if (searchOpts.regex && !isRegexValid(find, searchOpts)) {
      showToast('❌ Pola regex tidak valid', 'error'); return;
    }
    if (searchOpts.smart && !searchOpts.regex && !/\S/.test(find)) {
      showToast('Isi teks selain spasi', 'warn'); return;
    }

    var beforeText = codeArea.value;
    var res = doReplaceAll(beforeText, find, replaceInput.value, searchOpts);

    if (!res.ok) {
      setMatchInfoReport('❌ Gagal mengganti — cek pola', 'error');
      flashPreviewCount('error', '✗', 2500);
      log('Ganti Semua gagal', 'error'); return;
    }
    if (res.count === 0) {
      setMatchInfoReport('❌ Tidak ada yang cocok', 'error');
      flashPreviewCount('error', '✗', 2500);
      log('Ganti Semua gagal — tidak ada kecocokan', 'error'); return;
    }

    codeArea.value = res.newText;
    afterCodeChange();
    updateMatchInfo();

    var remaining = countMatches();
    if (remaining === 0) {
      setMatchInfoReport('✅ ' + res.count + ' kecocokan diganti (tuntas)', 'success');
      flashPreviewCount('success', '✓ ' + res.count, 3500);
      log('Ganti Semua berhasil (' + res.count + 'x) · tuntas', 'success');
    } else {
      var reCheck = buildSearchRegex(find, searchOpts);
      var replaceContainsFind = false;
      if (reCheck) { reCheck.lastIndex = 0; replaceContainsFind = reCheck.test(replaceInput.value); }
      if (replaceContainsFind) {
        setMatchInfoReport('✅ ' + res.count + 'x diganti · sisa ' + remaining + 'x (pengganti mengandung teks asli)', 'success');
        flashPreviewCount('success', '✓ ' + res.count, 3500);
        log('Ganti Semua: ' + res.count + 'x · sisa ' + remaining + 'x (pengganti mengandung teks asli)', 'info');
      } else {
        setMatchInfoReport('⚠️ Diganti ' + res.count + 'x · sisa ' + remaining + 'x', 'warn');
        flashPreviewCount('success', '✓ ' + res.count, 3500);
        log('Ganti Semua: ' + res.count + 'x · sisa ' + remaining + 'x', 'warn');
      }
    }
  });function afterCodeChange() {
  updateStats();
  flushHistoryTimer();
  pushHistoryImmediate();
  resetMatchNav();
  scheduleSave();
}

  /* ============ FIELD BUTTONS ============ */
  var pasteMiniBtns = document.querySelectorAll('.field-mini-btn[data-paste-target]');
  for (var p = 0; p < pasteMiniBtns.length; p++) {
    (function(btn) {
      btn.addEventListener('click', function() {
        var targetId = btn.getAttribute('data-paste-target');
        var targetEl = $(targetId);
        if (!targetEl) return;
        var label = (targetId === 'findInput') ? 'Cari' : 'Ganti';
        if (navigator.clipboard && navigator.clipboard.readText) {
          navigator.clipboard.readText().then(function(text) {
            if (!text) { showToast('Clipboard kosong', 'warn'); return; }
            targetEl.value = text;
            try { targetEl.dispatchEvent(new Event('input', { bubbles: true })); }
            catch (e) { updateMatchInfo(); }
            showToast('Paste ke kolom ' + label, 'success');
            log('Paste ke kolom ' + label + ' (' + text.length + ' char)', 'success');
          }).catch(function() {
            targetEl.focus();
            showToast('Clipboard diblokir — tekan lama di kolom ' + label, 'warn');
          });
        } else {
          targetEl.focus();
          showToast('Tekan lama di kolom ' + label + ' → Paste', 'warn');
        }
      });
    })(pasteMiniBtns[p]);
  }

  var clearMiniBtns = document.querySelectorAll('.field-mini-btn[data-clear-target]');
  for (var c = 0; c < clearMiniBtns.length; c++) {
    (function(btn) {
      btn.addEventListener('click', function() {
        var targetId = btn.getAttribute('data-clear-target');
        var targetEl = $(targetId);
        if (!targetEl) return;
        var label = (targetId === 'findInput') ? 'Cari' : 'Ganti';
        if (!targetEl.value) { showToast('Kolom ' + label + ' sudah kosong', 'info'); return; }
        targetEl.value = '';
        try { targetEl.dispatchEvent(new Event('input', { bubbles: true })); }
        catch (e) { updateMatchInfo(); }
        showToast('Kolom ' + label + ' dihapus', 'info');
      });
    })(clearMiniBtns[c]);
  }

  /* ============ FILENAME UI ============ */
  function updateFilenameUI() {
    if (currentFilename) {
      fileInfo.hidden = false;
      fileNameEl.textContent = currentFilename;
      saveBtnText.textContent = 'Simpan ' + currentFilename;
    } else {
      fileInfo.hidden = true;
      saveBtnText.textContent = 'Simpan HTML';
    }
  }

  $('clearFileBtn').addEventListener('click', async function() {
    if (await appConfirm({message:'Lupakan file "' + currentFilename + '"?\nKode tetap disimpan.', okText:'Lupakan', danger:true})) {
      currentFilename = '';
      safeRemove(STORAGE_FILENAME);
      updateFilenameUI();
      showToast('File dilupakan', 'info');
    }
  });

  function testStorage() {
    try {
      var key = '__hp_test_' + Date.now();
      localStorage.setItem(key, 'ok');
      var val = localStorage.getItem(key);
      localStorage.removeItem(key);
      return val === 'ok';
    } catch (e) { return false; }
  }

  var storageOK = testStorage();
  currentFilename = safeGet(STORAGE_FILENAME, '');
  codeArea.value = safeGet(STORAGE_CODE, '');
  toolsCodeArea.value = safeGet(STORAGE_TOOLS_CODE, '');
  updateStats();
  updateToolsStats();
  updateFilenameUI();

  if (!storageOK) {
    var warnBox = document.createElement('div');
    warnBox.style.cssText = 'position:fixed;top:0;left:0;right:0;background:#ef4444;color:white;padding:12px 16px;font-size:13px;font-weight:600;z-index:9999;line-height:1.5;text-align:center;';
    warnBox.innerHTML = '⚠️ <b>Penyimpanan tidak aktif!</b><br><span style="font-weight:500;font-size:12px;">Data akan hilang saat app ditutup.</span>';
    document.body.appendChild(warnBox);
    setTimeout(function() {
      warnBox.style.transition = 'opacity 0.4s';
      warnBox.style.opacity = '0';
      setTimeout(function() {
        if (warnBox.parentNode) warnBox.parentNode.removeChild(warnBox);
      }, 400);
    }, 8000);
  }

  /* ============ STATS + AUTO-SAVE ============ */
  function updateStats() {
    var text = codeArea.value;
    var lines = text ? text.split('\n').length : 0;
    statsEl.textContent = lines + ' baris · ' + text.length + ' karakter';
  }

  function updateToolsStats() {
    var text = toolsCodeArea.value;
    var lines = text ? text.split('\n').length : 0;
    toolsStats.textContent = lines + ' baris · ' + text.length + ' karakter';
  }

  function saveCode() { safeSet(STORAGE_CODE, codeArea.value); }

  var saveTimer = null;
  function setSaveStatus(status) {
    if (!saveStatusEl) return;
    var label = saveStatusEl.querySelector('.label');
    if (status === 'saving') {
      saveStatusEl.classList.add('saving');
      if (label) label.textContent = 'Menyimpan...';
    } else {
      saveStatusEl.classList.remove('saving');
      if (label) label.textContent = 'Tersimpan';
    }
  }

  function scheduleSave() {
    setSaveStatus('saving');
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(function() {
      saveCode();  setSaveStatus('saved');
}, 800);
  }

  /* ============ UNDO / REDO ============ */
  var history = [];
  var historyIndex = -1;
  var historyTimer = null;
  var skipHistory = false;

  function snapshot() {
    return {
      value: codeArea.value,
      selStart: codeArea.selectionStart,
      selEnd: codeArea.selectionEnd
    };
  }

  function resetHistory() {
    if (historyTimer) { clearTimeout(historyTimer); historyTimer = null; }
    history = [snapshot()];
    historyIndex = 0;
    updateUndoRedoUI();
  }

  function flushHistoryTimer() {
    if (historyTimer) { clearTimeout(historyTimer); historyTimer = null; }
  }

  function pushHistoryImmediate() {
    if (skipHistory) return;
    flushHistoryTimer();
    var s = snapshot();
    if (historyIndex >= 0 && history[historyIndex].value === s.value) return;
    history = history.slice(0, historyIndex + 1);
    history.push(s);
    var cap = Math.min(MAX_HISTORY, Math.max(5, Math.floor(4e6 / (s.value.length || 1))));
    while (history.length > cap) history.shift();
    historyIndex = history.length - 1;
    updateUndoRedoUI();
  }

  function scheduleHistory() {
    if (skipHistory) return;
    flushHistoryTimer();
    historyTimer = setTimeout(function() {
      historyTimer = null;
      pushHistoryImmediate();
    }, 500);
  }

  function applyHistory(idx) {
    if (idx < 0 || idx >= history.length) return;
    flushHistoryTimer();
    skipHistory = true;
    historyIndex = idx;
    var s = history[idx];
    codeArea.value = s.value;
    try {
      codeArea.selectionStart = s.selStart || 0;
      codeArea.selectionEnd = s.selEnd || 0;
    } catch (e) {}
    updateStats();
    updateMatchInfo();
    scheduleSave();
    skipHistory = false;
    updateUndoRedoUI();
  }

  function doUndo() {
    flushHistoryTimer();
    pushHistoryImmediate();
    if (historyIndex > 0) {
      applyHistory(historyIndex - 1);
      showToast('↶ Undo', 'info');
    } else {
      showToast('Tidak ada yang bisa di-undo', 'info');
    }
  }

  function doRedo() {
    if (historyIndex < history.length - 1) {
      applyHistory(historyIndex + 1);
      showToast('↷ Redo', 'info');
    } else {
      showToast('Tidak ada yang bisa di-redo', 'info');
    }
  }

  function updateUndoRedoUI() {
    if (undoBtn) undoBtn.disabled = (historyIndex <= 0);
    if (redoBtn) redoBtn.disabled = (historyIndex >= history.length - 1);
  }

  undoBtn.addEventListener('click', doUndo);
  redoBtn.addEventListener('click', doRedo);

  codeArea.addEventListener('keydown', function(e) {
    var key = (e.key || '').toLowerCase();
    if ((e.ctrlKey || e.metaKey) && key === 'z' && !e.shiftKey) {
      e.preventDefault(); doUndo();
    } else if ((e.ctrlKey || e.metaKey) && (key === 'y' || (key === 'z' && e.shiftKey))) {
      e.preventDefault(); doRedo();
    }
  });

  codeArea.addEventListener('input', function() {
    if (selectAnchor >= 0) {
      selectAnchor = -1;
      if (typeof updateSelectToggleUI === 'function') updateSelectToggleUI();
    }
    updateStats();
    if (currentTab === 'find') scheduleUpdateMatchInfo();
    scheduleSave();
    scheduleHistory();
  });

  toolsCodeArea.addEventListener('input', function() {
    updateToolsStats();
    safeSet(STORAGE_TOOLS_CODE, toolsCodeArea.value);
  });

  document.addEventListener('visibilitychange', function() {
  if (document.hidden) {
    if (selectAnchor >= 0) {
      selectAnchor = -1;
      try { codeArea.removeAttribute('inputmode'); } catch (e) {}
      if (typeof updateSelectToggleUI === 'function') updateSelectToggleUI();
    }
    flushHistoryTimer();
    saveCode();
  }
});
  window.addEventListener('beforeunload', function() { flushHistoryTimer(); saveCode(); });
window.addEventListener('pagehide', function() { flushHistoryTimer(); saveCode(); });

/* ============ SYNC ANTAR TAB ============ */
window.addEventListener('storage', async function(e) {
  if (!e.key) return;
  if (e.key === STORAGE_CODE) { return; /* editor mengikuti file project, bukan tab lain */
    var newCode = e.newValue || '';
    if (codeArea.value === newCode) return;
    if (document.activeElement === codeArea) {
      showToast('Kode diubah di tab lain — tap Refresh Preview', 'warn', 4000);
      return;
    }
    if (await appConfirm({message:'Kode diubah di tab lain.\nMuat versi terbaru? (editan di tab ini akan hilang)', okText:'Muat Terbaru', danger:true})) {
      codeArea.value = newCode;
      updateStats();
      resetMatchNav();
      updateMatchInfo();
      resetHistory();
      showToast('Kode dimuat dari tab lain', 'info');
    }
  } else if (e.key === STORAGE_THEME_MODE && e.newValue && e.newValue !== themeMode) {
    themeMode = e.newValue;
    applyTheme();
  } else if (e.key === STORAGE_FILENAME) {
    currentFilename = e.newValue || '';
    updateFilenameUI();
  }
});

  /* ============ ARROW NAVIGATION ============ */
  function moveCursor(dir) {
    var val = codeArea.value;
    var start = codeArea.selectionStart;
    var end = codeArea.selectionEnd;
    var pos;
    var inSelect = (selectAnchor >= 0);

    if (inSelect) {
      if (start === selectAnchor) {
        pos = end;
      } else if (end === selectAnchor) {
        pos = start;
      } else {
        selectAnchor = start;
        pos = start;
      }
    } else {
      if (start !== end) {
        pos = (dir === 'left') ? start : end;
        codeArea.setSelectionRange(pos, pos);
        codeArea.focus();
        return;
      }
      pos = end;
    }

    if (dir === 'left') {
      if (pos > 0) pos--;
    } else if (dir === 'right') {
      if (pos < val.length) pos++;
    } else if (dir === 'up') {
      var lineStart = val.lastIndexOf('\n', pos - 1) + 1;
      if (lineStart === 0) {
        pos = 0;
      } else {
        var col = pos - lineStart;
        var prevLineEnd = lineStart - 1;
        var prevLineStart = val.lastIndexOf('\n', prevLineEnd - 1) + 1;
        var prevLineLen = prevLineEnd - prevLineStart;
        var newCol = Math.min(col, prevLineLen);
        pos = prevLineStart + newCol;
      }
    } else if (dir === 'down') {
      var lineEnd = val.indexOf('\n', pos);
      if (lineEnd === -1) {
        pos = val.length;
      } else {
        var lineStart2 = val.lastIndexOf('\n', pos - 1) + 1;
        var col2 = pos - lineStart2;
        var nextLineStart = lineEnd + 1;
        var nextLineEnd = val.indexOf('\n', nextLineStart);
        if (nextLineEnd === -1) nextLineEnd = val.length;
        var nextLineLen = nextLineEnd - nextLineStart;
        var newCol2 = Math.min(col2, nextLineLen);
        pos = nextLineStart + newCol2;
      }
    }

    if (document.activeElement !== codeArea) { try { codeArea.focus({preventScroll:true}); } catch(e) { codeArea.focus(); } }
var applySel = function() {
      try {
        if (inSelect) {
          var a = Math.min(selectAnchor, pos);
          var b = Math.max(selectAnchor, pos);
          codeArea.setSelectionRange(a, b);
        } else {
          codeArea.setSelectionRange(pos, pos);
        }
      } catch (e) {}
    };
    applySel();
    setTimeout(applySel, 0);
  }

  var arrowBtns = document.querySelectorAll('.arrow-btn[data-move]');
  var repeatTimeout = null;
  var repeatInterval = null;

  function startRepeat(dir, btn) {
    if (btn) btn.classList.add('active');
    moveCursor(dir);
    repeatTimeout = setTimeout(function() {
      repeatInterval = setInterval(function() {
        moveCursor(dir);
      }, 60);
    }, 400);
  }

  function stopRepeat(btn) {
    if (btn) btn.classList.remove('active');
    if (repeatTimeout) { clearTimeout(repeatTimeout); repeatTimeout = null; }
    if (repeatInterval) { clearInterval(repeatInterval); repeatInterval = null; }
  }

  for (var ab = 0; ab < arrowBtns.length; ab++) {
    (function(btn) {
      var dir = btn.getAttribute('data-move');
      var lastTouch = 0;

      btn.addEventListener('touchstart', function(e) {
        e.preventDefault();
        lastTouch = Date.now();
        startRepeat(dir, btn);
      }, { passive: false });

      btn.addEventListener('touchend', function(e) {
        e.preventDefault();
        stopRepeat(btn);
      }, { passive: false });

      btn.addEventListener('touchcancel', function() {
        stopRepeat(btn);
      });

      btn.addEventListener('mousedown', function(e) {
        if (Date.now() - lastTouch < 500) return;
        e.preventDefault();
        startRepeat(dir, btn);
      });

      btn.addEventListener('mouseup', function() {
        stopRepeat(btn);
      });

      btn.addEventListener('mouseleave', function() {
        stopRepeat(btn);
      });
    })(arrowBtns[ab]);
  }

  /* ============ TOMBOL PILIH (Select Toggle) ============ */
  var selectToggleBtn = $('selectToggleBtn');

  function updateSelectToggleUI() {
    if (!selectToggleBtn) return;
    if (selectAnchor >= 0) {
      selectToggleBtn.classList.add('active');
      selectToggleBtn.title = 'Pilih: tandai titik akhir (tap lagi untuk selesai)';
    } else {
      selectToggleBtn.classList.remove('active');
      selectToggleBtn.title = 'Pilih: tandai titik awal seleksi';
    }
  }

  if (selectToggleBtn) {
    var lastSelectTouch = 0;

    var runToggleSelect = function() {
      if (selectAnchor < 0) {
        var anchorPos = codeArea.selectionEnd;
selectAnchor = anchorPos;
try { codeArea.setAttribute('inputmode', 'none'); } catch (e) {}
codeArea.focus();
        var anchorCopy = anchorPos;
        var applyAnchor = function() {
          try { codeArea.setSelectionRange(anchorCopy, anchorCopy); } catch (e) {}
        };
        applyAnchor();
        setTimeout(applyAnchor, 0);
        showToast('Titik awal ditandai — geser arrow lalu tap ◉ lagi', 'info');
        log('Pilih: mulai di posisi ' + anchorPos, 'info');
      } else {
        var s = codeArea.selectionStart;
        var e2 = codeArea.selectionEnd;
        var active = (e2 === selectAnchor) ? s : e2;
        if (s === selectAnchor && e2 === selectAnchor) active = selectAnchor;
        var a = Math.min(selectAnchor, active);
        var b = Math.max(selectAnchor, active);
        var len = b - a;
selectAnchor = -1;
try { codeArea.removeAttribute('inputmode'); } catch (e) {}
codeArea.focus();
        var applyFinal = function() {
          try { codeArea.setSelectionRange(a, b); } catch (err) {}
        };
        applyFinal();
        setTimeout(applyFinal, 0);
        if (len > 0) {
          showToast('✓ Terseleksi ' + len + ' karakter', 'success');
          log('Pilih: seleksi ' + len + ' karakter', 'success');
        } else {
          showToast('Seleksi kosong', 'info');
        }
      }
      updateSelectToggleUI();
    };

    selectToggleBtn.addEventListener('touchstart', function(e) {
      e.preventDefault();
      lastSelectTouch = Date.now();
      runToggleSelect();
    }, { passive: false });

    selectToggleBtn.addEventListener('mousedown', function(e) {
      if (Date.now() - lastSelectTouch < 500) return;
      e.preventDefault();
      runToggleSelect();
    });
  }

  /* ============ TAB SWITCHING ============ */
  var panels = document.querySelectorAll('.tab-panel');

  function switchTab(tab) {
  if (selectAnchor >= 0) {
    selectAnchor = -1;
    try { codeArea.removeAttribute('inputmode'); } catch (e) {}
    if (typeof updateSelectToggleUI === 'function') updateSelectToggleUI();
  }
  currentTab = tab;
    isOnToolsTab = (tab === 'tools');

    for (var j = 0; j < panels.length; j++) {
      panels[j].hidden = panels[j].id !== 'panel-' + tab;
    }

    if (tab === 'preview') {
  var codeNow = codeArea.value.trim();
  if (codeNow !== lastRenderedCode || !document.getElementById('pjChip').hidden || !previewFrame.hasAttribute('srcdoc')) {
    renderPreview();
    lastRenderedCode = codeNow;
  }
}
    if (tab !== 'preview') {
      document.body.classList.remove('preview-fs');
      updateFullscreenIcon();
    }
    if (tab === 'find') updateMatchInfo();
if (tab !== 'find') {
  var fprev = $('findPreview');
  if (fprev) fprev.classList.remove('popup-open');
}
if (window.__hpTab) __hpTab(tab);
if (tab === 'tools') {
  if (menuBadge) menuBadge.classList.remove('show');
}
  }

  window.__hpGo = function(t){ switchTab(t); };
  window.__hpRender = function(){ renderPreview(); lastRenderedCode = codeArea.value.trim(); };
  window.__hpReset = function(){ resetHistory(); };

  /* ============ MENU DRAWER ============ */
  function openMenu() {
    for (var i = 0; i < menuItems.length; i++) {
      var isActive = (menuItems[i].getAttribute('data-tab') === currentTab);
      menuItems[i].classList.toggle('active', isActive);
      menuItems[i].hidden = false;
    }
    if (menuBadge) menuBadge.classList.remove('show');
    menuOverlay.hidden = false;
  }

  function closeMenu() {
    menuOverlay.hidden = true;
  }

  $('menuBtn').addEventListener('click', openMenu);
  menuBackdrop.addEventListener('click', closeMenu);

  for (var mi = 0; mi < menuItems.length; mi++) {
    (function(item) {
      item.addEventListener('click', function() {
        var tab = item.getAttribute('data-tab');
        var action = item.getAttribute('data-action');
        closeMenu();
        if (action) {
          if (action === 'open-browser') openInBrowser();
          return;
        }
        if (tab) switchTab(tab);
      });
    })(menuItems[mi]);
  }

  /* ============ OPEN IN BROWSER ============ */
  var browserModal = $('browserModal');
  var browserModalClose = $('browserModalClose');
  var browserModalBackdrop = $('browserModalBackdrop');
  var browserList = $('browserList');

  function openInBrowser() {
    var code = codeArea.value.trim();
    if (!code) { showToast('Belum ada kode untuk dibuka', 'warn'); return; }
    if (!browserModal) { doOpenInBrowser('default'); return; }
    browserModal.hidden = false;
  }

  function closeBrowserModal() {
    if (browserModal) browserModal.hidden = true;
  }

  function doOpenInBrowser(choice) {
    closeBrowserModal();
    var code = codeArea.value.trim();
    if (!code) { showToast('Belum ada kode untuk dibuka', 'warn'); return; }

    if (choice === 'default') {
      try {
        var blob = new Blob([code], { type: 'text/html;charset=utf-8' });
        var url = URL.createObjectURL(blob);
        var win = null;
        try { win = window.open(url, '_blank', 'noopener'); } catch (e) {}
        if (!win) {
          var a = document.createElement('a');
          a.href = url;
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          a.style.display = 'none';
          document.body.appendChild(a);
          try { a.click(); } catch (e) {}
          setTimeout(function() { if (a.parentNode) a.parentNode.removeChild(a); }, 200);
        }
        setTimeout(function() { try { URL.revokeObjectURL(url); } catch (e) {} }, 60000);
        showToast('Membuka di tab baru...', 'info');
        log('Buka di tab baru (' + code.length + ' karakter)', 'info');
      } catch (e) {
        showToast('Gagal buka: ' + (e.message || e), 'error');
      }
      return;
    }

    if (choice === 'share') {
      try {
        var blob2 = new Blob([code], { type: 'text/html;charset=utf-8' });
        var fname = 'playground-' + Date.now() + '.html';
        var file = new File([blob2], fname, { type: 'text/html' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          navigator.share({ files: [file], title: 'HTML Preview' })
            .then(function() { log('Share file HTML — pilih browser', 'info'); })
            .catch(function(err) {
              if (err && err.name === 'AbortError') return;
              showToast('Share gagal: ' + (err.message || err), 'error');
            });
          return;
        }
        showToast('Share file tidak didukung — pakai Tab Baru', 'warn', 3500);
      } catch (e) {
        showToast('Share gagal: ' + (e.message || e), 'error');
      }
      return;
    }

    if (choice === 'save') {
      var saveBtn = $('saveBtn');
      if (saveBtn) saveBtn.click();
      return;
    }

    var packages = {
      'chrome': 'com.android.chrome',
      'firefox': 'org.mozilla.firefox',
      'edge': 'com.microsoft.emmx',
      'opera': 'com.opera.browser',
      'kiwi': 'com.kiwibrowser.browser'
    };
    var pkg = packages[choice];
    if (!pkg) { doOpenInBrowser('default'); return; }

    try {
      var encoded = encodeURIComponent(code);
      if (encoded.length > 300000) {
        showToast('Kode terlalu besar untuk intent — pakai Tab Baru atau Share', 'warn', 4000);
        return;
      }
      var intentUrl = 'intent://' + encoded +
        '#Intent;scheme=data;action=android.intent.action.VIEW;type=text/html;package=' + pkg + ';end';
      window.location.href = intentUrl;
      var t0 = Date.now();
      setTimeout(function() {
        if (Date.now() - t0 < 3000 && document.visibilityState === 'visible') {
          showToast('Browser tidak terbuka. Coba "Share" atau "Tab Baru"', 'warn', 4000);
        }
      }, 1800);
      log('Buka di ' + choice + ' via intent', 'info');
    } catch (e) {
      showToast('Gagal buka di ' + choice + ': ' + (e.message || e), 'error');
    }
  }

  if (browserModalClose) browserModalClose.addEventListener('click', closeBrowserModal);
  if (browserModalBackdrop) browserModalBackdrop.addEventListener('click', closeBrowserModal);
  if (browserList) {
    browserList.addEventListener('click', function(e) {
      var item = e.target.closest('.browser-item');
      if (!item) return;
      var choice = item.getAttribute('data-browser');
      if (!choice) return;
      doOpenInBrowser(choice);
    });
  }

/* ============ QUICK FIND (REBUILT BY CLAUDE) ============ */
function getQuickFindMatches() {
  var find = quickFindInput.value;
  if (!find) return [];
  var text = codeArea.value;
  var haystack = text.toLowerCase();
  var needle = find.toLowerCase();
  var matches = [];
  var idx = 0;
  while ((idx = haystack.indexOf(needle, idx)) !== -1) {
    matches.push({ start: idx, end: idx + find.length });
    idx += needle.length;
    if (matches.length >= 1000) break;
  }
  if (matches.length === 0 && /\s/.test(needle)) {
    var esc = needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
    try {
      var re = new RegExp(esc, 'gi');
      var m;
      while ((m = re.exec(text)) !== null) {
        matches.push({ start: m.index, end: m.index + m[0].length });
        if (matches.length >= 1000) break;
        if (m[0].length === 0) re.lastIndex++;
      }
    } catch (e) {}
  }
  return matches;
}

function updateQuickFindUI() {
  var find = quickFindInput.value;
  if (!find) {
    quickFindCounter.textContent = '—';
    quickFindCounter.className = 'find-modal-counter empty';
    quickFindPrev.disabled = true;
    quickFindNext.disabled = true;
    return;
  }
  quickFindMatches = getQuickFindMatches();
  if (quickFindMatches.length === 0) {
    quickFindCounter.textContent = '0 hasil';
    quickFindCounter.className = 'find-modal-counter error';
    quickFindPrev.disabled = true;
    quickFindNext.disabled = true;
  } else {
    if (quickFindIndex >= quickFindMatches.length) quickFindIndex = 0;
    if (quickFindIndex < 0) quickFindIndex = 0;
    quickFindCounter.textContent = (quickFindIndex + 1) + ' / ' + quickFindMatches.length;
    quickFindCounter.className = 'find-modal-counter';
    quickFindPrev.disabled = false;
    quickFindNext.disabled = false;
  }
}

var qfSavedRO = null, qfSavedInputMode = null;

function qfMeasureTop(pos) {
  var cs = getComputedStyle(codeArea);
  var mirror = document.createElement('div');
  ['fontFamily','fontSize','fontWeight','lineHeight','letterSpacing',
   'whiteSpace','wordBreak','overflowWrap','tabSize','boxSizing',
   'paddingTop','paddingRight','paddingBottom','paddingLeft',
   'borderLeftWidth','borderRightWidth','width'
  ].forEach(function(p) { mirror.style[p] = cs[p]; });
  mirror.style.position = 'absolute';
  mirror.style.visibility = 'hidden';
  mirror.style.left = '-9999px';
  mirror.style.top = '0';
  mirror.textContent = codeArea.value.substring(0, pos);
  var marker = document.createElement('span');
  marker.textContent = '\u200b';
  mirror.appendChild(marker);
  document.body.appendChild(mirror);
  var top = marker.offsetTop;
  document.body.removeChild(mirror);
  return top;
}

function qfModernJump(idx, focusEditor) {
  if (!Array.isArray(quickFindMatches) || quickFindMatches.length === 0) return;
  if (idx < 0) idx = quickFindMatches.length - 1;
  if (idx >= quickFindMatches.length) idx = 0;
  quickFindIndex = idx;
  var m = quickFindMatches[idx];
  if (!m) return;

  if (focusEditor) {
    codeArea.readOnly = false;
    codeArea.setAttribute('inputmode', 'none');
    try { codeArea.focus({ preventScroll: true }); } catch (e) { codeArea.focus(); }
  }
  try { codeArea.setSelectionRange(m.start, m.end); } catch (e) {}

  function doScroll() {
    var target = qfMeasureTop(m.start) - codeArea.clientHeight * 0.35;
    codeArea.scrollTop = Math.max(0, target);
  }
  doScroll();
  requestAnimationFrame(doScroll);
  setTimeout(doScroll, 120);

  updateQuickFindUI();
}

quickFindInput.addEventListener('input', function() {
  quickFindIndex = 0;
  updateQuickFindUI();
  if (quickFindMatches.length > 0) qfModernJump(0, false);
});

quickFindInput.addEventListener('keydown', function(e) {
  if (e.key === 'Enter') {
    e.preventDefault();
    qfModernJump(quickFindIndex + (e.shiftKey ? -1 : 1), true);
  }
});

quickFindPrev.addEventListener('click', function() { qfModernJump(quickFindIndex - 1, true); });
quickFindNext.addEventListener('click', function() { qfModernJump(quickFindIndex + 1, true); });

quickFindPaste.addEventListener('click', function() {
  if (navigator.clipboard && navigator.clipboard.readText) {
    navigator.clipboard.readText().then(function(text) {
      if (!text) { showToast('Clipboard kosong', 'warn'); return; }
      quickFindInput.value = text.split('\n')[0].slice(0, 200);
      quickFindIndex = 0;
      updateQuickFindUI();
      if (quickFindMatches.length > 0) qfModernJump(0, true);
      showToast('Paste ke pencarian', 'success');
    }).catch(function() {
      quickFindInput.focus();
      showToast('Clipboard diblokir', 'warn');
    });
  }
});

quickFindClear.addEventListener('click', function() {
  quickFindInput.value = '';
  quickFindMatches = [];
  quickFindIndex = 0;
  updateQuickFindUI();
  quickFindInput.focus();
});

function openFindModal() {
  qfSavedRO = codeArea.readOnly;
  qfSavedInputMode = codeArea.getAttribute('inputmode');
  findModal.hidden = false;
  document.body.classList.add('qf-active');

  try {
    var sel = codeArea.value.substring(codeArea.selectionStart, codeArea.selectionEnd);
    if (sel && sel.length < 100 && !/\n/.test(sel)) quickFindInput.value = sel;
  } catch (e) {}

  quickFindIndex = 0;
  updateQuickFindUI();
  setTimeout(function() {
    try { quickFindInput.focus(); } catch (e) {}
    if (quickFindMatches.length > 0) qfModernJump(0, false);
  }, 150);
}

function closeFindModal() {
  findModal.hidden = true;
  document.body.classList.remove('qf-active');

  if (qfSavedRO !== null) codeArea.readOnly = qfSavedRO;
  if (qfSavedInputMode === null) codeArea.removeAttribute('inputmode');
  else codeArea.setAttribute('inputmode', qfSavedInputMode);

  quickFindMatches = [];
  quickFindIndex = 0;
}

$('findJumpBtn').addEventListener('click', openFindModal);
findModalClose.addEventListener('click', closeFindModal);
findModalBackdrop.addEventListener('click', closeFindModal);

  /* ============ GLOBAL ESC ============ */
  document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') {
  if (!menuOverlay.hidden) { closeMenu(); return; }
      
    if (!findModal.hidden) { closeFindModal(); return; }
    if (batchModal && !batchModal.hidden) { closeBatchModal(); return; }
    if (browserModal && !browserModal.hidden) { closeBrowserModal(); return; }
  }
});

  /* ============ PREVIEW ============ */
  // Inject console capture script ke iframe preview (paling awal di <head>)
  function injectConsoleCapture(html) {
    if (!html) return html;
    if (html.indexOf('__hpConsoleCap') !== -1) return html;
    var capScript = '<script>/*__hpConsoleCap*/(function(){' +
      'if(window.__hpConsoleInstalled)return;window.__hpConsoleInstalled=true;' +
      'function ser(a){' +
        'try{' +
          'if(a===null)return "null";' +
          'if(a===undefined)return "undefined";' +
          'if(typeof a==="string")return a;' +
          'if(a instanceof Error)return (a.name||"Error")+": "+a.message;' +
          'if(typeof a==="object"){try{return JSON.stringify(a);}catch(e){return Object.prototype.toString.call(a);}}' +
          'return String(a);' +
        '}catch(e){return "[unserializable]";}' +
      '}' +
      'function send(level,args){' +
        'try{' +
          'var parts=[];' +
          'for(var i=0;i<args.length;i++){var s=ser(args[i]);if(s.length>2000)s=s.slice(0,2000)+"…";parts.push(s);}' +
          'parent.postMessage({__hpConsole:1,level:level,msg:parts.join(" ")}, "*");' +
        '}catch(e){}' +
      '}' +
      'var orig={log:console.log,warn:console.warn,error:console.error,info:console.info,debug:console.debug};' +
      '["log","warn","error","info","debug"].forEach(function(k){' +
        'console[k]=function(){send(k,arguments);try{return orig[k].apply(console,arguments);}catch(e){}};' +
      '});' +
      'window.addEventListener("error",function(e){' +
        'send("error",[e.message+" @ "+(e.filename||"")+":"+(e.lineno||0)+":"+(e.colno||0)]);' +
      '});' +
      'window.addEventListener("unhandledrejection",function(e){' +
        'var r=e.reason;' +
        'var m=(r&&r.message)?r.message:String(r);' +
        'send("error",["Unhandled Promise: "+m]);' +
      '});' +
    '})();<\/script>';
    var headMatch = html.match(/<head\b[^>]*>/i);
    if (headMatch) {
      var idx = html.indexOf(headMatch[0]) + headMatch[0].length;
      return html.slice(0, idx) + capScript + html.slice(idx);
    }
    var htmlMatch = html.match(/<html\b[^>]*>/i);
    if (htmlMatch) {
      var idx2 = html.indexOf(htmlMatch[0]) + htmlMatch[0].length;
      return html.slice(0, idx2) + capScript + html.slice(idx2);
    }
    var dtMatch = html.match(/<!DOCTYPE[^>]*>/i);
    if (dtMatch) {
      var idx3 = html.indexOf(dtMatch[0]) + dtMatch[0].length;
      return html.slice(0, idx3) + capScript + html.slice(idx3);
    }
    return capScript + html;
  }

  window.__hpCap = injectConsoleCapture;
  // Console panel logic
  var consolePanel = $('consolePanel');
  var consoleBody = $('consoleBody');
  var consoleToggleBtn = $('consoleToggleBtn');
  var consoleClearBtn = $('consoleClearBtn');
  var consoleCloseBtn = $('consoleCloseBtn');
  var consoleCountEl = $('consoleCount');
  var consoleOn = false;
  var consoleLines = [];
  var CONSOLE_MAX = 300;

  function setConsoleOn(on) {
    consoleOn = !!on;
    if (consolePanel) consolePanel.hidden = !consoleOn;
    if (consoleToggleBtn) consoleToggleBtn.classList.toggle('active', consoleOn);
    try { safeSet('hp_console_on', consoleOn ? '1' : '0'); } catch(e){}
    if (consoleOn) renderConsole();
  }

  function renderConsole() {
    if (!consoleBody) return;
    if (consoleLines.length === 0) {
      consoleBody.innerHTML = '<div class="console-empty">Belum ada output dari preview</div>';
      if (consoleCountEl) { consoleCountEl.textContent = '0'; consoleCountEl.classList.remove('has-error'); }
      return;
    }
    var html = '';
    var errCount = 0;
    for (var i = 0; i < consoleLines.length; i++) {
      var l = consoleLines[i];
      if (l.level === 'error') errCount++;
      var icon = { log: '›', info: 'i', warn: '!', error: '✕', debug: '·' }[l.level] || '›';
      html += '<div class="console-line ' + l.level + '">' +
        '<span class="console-icon">' + icon + '</span>' +
        '<span class="console-time">' + l.time + '</span>' +
        '<span class="console-msg">' + escapeHtml(l.msg) + '</span>' +
      '</div>';
    }
    consoleBody.innerHTML = html;
    if (consoleCountEl) {
      consoleCountEl.textContent = consoleLines.length;
      consoleCountEl.classList.toggle('has-error', errCount > 0);
    }
    try { consoleBody.scrollTop = consoleBody.scrollHeight; } catch(e){}
  }

  function addConsoleLine(level, msg) {
    var d = new Date();
    var time = padNum(d.getHours()) + ':' + padNum(d.getMinutes()) + ':' + padNum(d.getSeconds());
    consoleLines.push({ level: level, msg: msg, time: time });
    if (consoleLines.length > CONSOLE_MAX) consoleLines.shift();
    if (consoleOn) renderConsole();
  }

  function clearConsole() {
    consoleLines = [];
    renderConsole();
  }

  window.addEventListener('message', function(ev) {
    if (!ev.data || typeof ev.data !== 'object') return;
    if (!ev.data.__hpConsole) return;
    var level = ev.data.level || 'log';
    if (['log','warn','error','info','debug'].indexOf(level) === -1) level = 'log';
    addConsoleLine(level, String(ev.data.msg || ''));
  });

  if (consoleToggleBtn) consoleToggleBtn.addEventListener('click', function() { setConsoleOn(!consoleOn); });
  if (consoleCloseBtn) consoleCloseBtn.addEventListener('click', function() { setConsoleOn(false); });
  if (consoleClearBtn) consoleClearBtn.addEventListener('click', clearConsole);

  function renderPreview() {
    var code = codeArea.value.trim();
    var htmlCode = code ? code : EMPTY_PREVIEW;
    // Inject style to hide scrollbar inside iframe content
    try {
      var hideScrollStyle = '<style>html{scrollbar-width:none;-ms-overflow-style:none;}html::-webkit-scrollbar,body::-webkit-scrollbar,*::-webkit-scrollbar{display:none;width:0;height:0;}body{overflow:auto;}</style>';
      if (htmlCode.indexOf('</head>') !== -1) {
        htmlCode = htmlCode.replace('</head>', hideScrollStyle + '</head>');
      } else if (htmlCode.indexOf('<head>') !== -1) {
        htmlCode = htmlCode.replace('<head>', '<head>' + hideScrollStyle);
      } else {
        htmlCode = hideScrollStyle + htmlCode;
      }
    } catch(e) {}
    htmlCode = injectConsoleCapture(htmlCode);
    if (typeof clearConsole === 'function') clearConsole();
    previewFrame.srcdoc = window.__hpBundle ? __hpBundle(htmlCode) : htmlCode;
  }

  $('refreshBtn').addEventListener('click', function() {
    renderPreview();
    showToast('Preview di-refresh', 'info');
  });

  function updateFullscreenIcon() {
    var isFs = document.body.classList.contains('preview-fs');
    fullscreenIcon.innerHTML = isFs ? ICON_FS_ON : ICON_FS_OFF;
  }

  $('fullscreenBtn').addEventListener('click', function() {
    document.body.classList.toggle('preview-fs');
    updateFullscreenIcon();
  });

  /* ============ DEVICE PREVIEW ============ */
  currentDevice = safeGet(STORAGE_DEVICE, 'mobile');
  if (['mobile', 'tablet', 'desktop'].indexOf(currentDevice) === -1) currentDevice = 'mobile';

  var deviceIcons = document.querySelectorAll('.device-icon');
  function applyDevice(device) {
    currentDevice = device;
    if (previewWrap) previewWrap.setAttribute('data-device', device);
    for (var k = 0; k < deviceIcons.length; k++) {
      deviceIcons[k].classList.toggle('active', deviceIcons[k].getAttribute('data-device') === device);
    }
    safeSet(STORAGE_DEVICE, device);
  }

  for (var d = 0; d < deviceIcons.length; d++) {
    (function(chip) {
      chip.addEventListener('click', function() {
        var dev = chip.getAttribute('data-device');
        if (dev === currentDevice) return;
        applyDevice(dev);
        var names = { mobile: 'Mobile', tablet: 'Tablet', desktop: 'Desktop' };
        log('Preview: ' + (names[dev] || dev), 'info');
      });
    })(deviceIcons[d]);
  }
  applyDevice(currentDevice);

  /* ============ CUSTOM FOLDER STORAGE - IndexedDB (HANYA TAMBAHAN LOKASI) ============ */
  var CUSTOM_FOLDER_DB = 'hp_custom_folder_db';
  var CUSTOM_FOLDER_STORE = 'handles';
  var CUSTOM_FOLDER_KEY = 'projek_folder_handle';
  function idbOpenCustomFolder() {
    return new Promise(function(resolve, reject){
      var req = indexedDB.open(CUSTOM_FOLDER_DB, 1);
      req.onupgradeneeded = function(){ req.result.createObjectStore(CUSTOM_FOLDER_STORE); };
      req.onsuccess = function(){ resolve(req.result); };
      req.onerror = function(){ reject(req.error); };
    });
  }
  function idbGetCustomFolder() {
    return idbOpenCustomFolder().then(function(db){
      return new Promise(function(res, rej){
        var tx = db.transaction(CUSTOM_FOLDER_STORE, 'readonly');
        var store = tx.objectStore(CUSTOM_FOLDER_STORE);
        var r = store.get(CUSTOM_FOLDER_KEY);
        r.onsuccess = function(){ res(r.result || null); try{db.close();}catch(e){} };
        r.onerror = function(){ rej(r.error); try{db.close();}catch(e){} };
      });
    });
  }
  function idbSetCustomFolder(handle) {
    return idbOpenCustomFolder().then(function(db){
      return new Promise(function(res, rej){
        var tx = db.transaction(CUSTOM_FOLDER_STORE, 'readwrite');
        tx.objectStore(CUSTOM_FOLDER_STORE).put(handle, CUSTOM_FOLDER_KEY);
        tx.oncomplete = function(){ res(); try{db.close();}catch(e){} };
        tx.onerror = function(){ rej(tx.error); try{db.close();}catch(e){} };
      });
    });
  }
  function idbDeleteCustomFolder() {
    return idbOpenCustomFolder().then(function(db){
      return new Promise(function(res, rej){
        var tx = db.transaction(CUSTOM_FOLDER_STORE, 'readwrite');
        tx.objectStore(CUSTOM_FOLDER_STORE).delete(CUSTOM_FOLDER_KEY);
        tx.oncomplete = function(){ res(); try{db.close();}catch(e){} };
        tx.onerror = function(){ rej(tx.error); try{db.close();}catch(e){} };
      });
    });
  }
  async function getCustomDirHandleWithPerm() {
    try {
      var handle = await idbGetCustomFolder();
      if (!handle) return null;
      var q = await handle.queryPermission({mode:'readwrite'});
      if (q === 'granted') return handle;
      if (q === 'prompt') {
        var r = await handle.requestPermission({mode:'readwrite'});
        if (r === 'granted') return handle;
      }
      return null;
    } catch(e){ return null; }
  }
  var STORAGE_REMEMBER_FOLDER = 'hp_remember_folder';
  function isRememberFolderOn() {
    return safeGet(STORAGE_REMEMBER_FOLDER, '1') === '1';
  }
  function applyRememberFolderUI(on) {
    var cb = document.getElementById('rememberFolderChk');
    if (cb) cb.checked = !!on;
  }
  function onRememberFolderToggle(on) {
    safeSet(STORAGE_REMEMBER_FOLDER, on ? '1' : '0');
    if (!on) {
      idbDeleteCustomFolder().then(function(){});
      safeRemove('hp_folder_name');
      showToast('Ingat folder: OFF — Save ke Download', 'info');
      log('Ingat folder: OFF', 'info');
    } else {
      showToast('Ingat folder: ON — pilih folder via Pilih Folder', 'info');
      log('Ingat folder: ON', 'info');
    }
    updateFolderStatusUI();
  }
  async function updateFolderStatusUI() {
    var el = document.getElementById('folderStatus');
    if (!el) return;
    if (!isRememberFolderOn()) {
      el.textContent = '⚠️ Ingat folder OFF — Save akan ke folder Download default';
      return;
    }
    var savedName = '';
    try { savedName = localStorage.getItem('hp_folder_name') || ''; } catch(e) {}
    try {
      var h = await idbGetCustomFolder();
      if (h && h.name) {
        var perm = await h.queryPermission({mode:'readwrite'}).catch(function(){return 'unknown';});
        if (perm === 'granted') {
          el.textContent = '✓ Folder aktif: ' + h.name + ' — Save akan ke sini';
        } else if (perm === 'prompt') {
          el.textContent = '⚠️ Folder "' + h.name + '" butuh izin ulang — akan diminta saat Save';
        } else {
          el.textContent = '⚠️ Folder "' + h.name + '" tidak bisa diakses. Tap "Pilih Folder" untuk pilih ulang.';
        }
      } else if (savedName) {
        el.textContent = '⚠️ Folder "' + savedName + '" hilang dari penyimpanan. Tap "Pilih Folder" untuk aktifkan ulang.';
      } else {
        el.textContent = 'Belum pilih folder. Default: /sdcard/Download';
      }
    } catch(e){
      if (savedName) {
        el.textContent = '⚠️ Folder "' + savedName + '" hilang dari penyimpanan. Tap "Pilih Folder" untuk aktifkan ulang.';
      } else {
        el.textContent = 'Belum pilih folder. Default: /sdcard/Download';
      }
    }
  }
  async function saveBlobToCustomFolder(blob, filename) {
    try {
      if (!isRememberFolderOn()) return false;
      var dirHandle = await idbGetCustomFolder();
      if (!dirHandle) return false;
      var q = await dirHandle.queryPermission({mode:'readwrite'});
      if (q !== 'granted') {
        if (q === 'prompt') {
          var r = await dirHandle.requestPermission({mode:'readwrite'});
          if (r !== 'granted') {
            showToast('Izin folder ditolak — simpan ke Download', 'warn');
            return false;
          }
        } else {
          showToast('Folder tidak bisa diakses — simpan ke Download', 'warn');
          return false;
        }
      }
      var fileHandle = await dirHandle.getFileHandle(filename, {create:true});
      var writable = await fileHandle.createWritable();
      await writable.write(blob);
      await writable.close();
      showToast('Tersimpan ke folder: ' + dirHandle.name + '/' + filename, 'success');
      log('Tersimpan ke custom folder "' + dirHandle.name + '/' + filename + '"', 'success');
      return true;
    } catch(e){
      console.warn('save to custom folder failed', e);
      return false;
    }
  }

  /* Progress fullscreen + Batal untuk unduh dan repo */
  window.__hpProgress = (function () {
    var overlay = null, barEl = null, pctEl = null, titleEl = null, detailEl = null, subEl = null, metaEl = null, cancelBtn = null, active = null;
    function fmtSize(n) { n = Number(n) || 0; if (n < 1024) return n + ' B'; if (n < 1048576) return (n / 1024).toFixed(1) + ' KB'; return (n / 1048576).toFixed(2) + ' MB'; }
    function cancelError() { var e = new Error('Dibatalkan'); e.name = 'AbortError'; e.hpCancelled = true; return e; }
    function ensure() {
      if (overlay) return;
      var style = document.createElement('style');
      style.textContent = '#hpProgressOverlay{position:fixed;inset:0;z-index:2147483647;background:rgba(5,8,14,.88);display:flex;align-items:center;justify-content:center;padding:20px;box-sizing:border-box;touch-action:none}#hpProgressOverlay[hidden]{display:none}.hp-prog-card{width:min(520px,100%);max-height:calc(100vh - 40px);overflow:auto;background:var(--panel,#151a24);color:var(--text,#f1f5f9);border:1px solid var(--border,#2a3348);border-radius:20px;padding:22px;box-sizing:border-box;box-shadow:0 24px 70px rgba(0,0,0,.45)}.hp-prog-title{font-size:18px;font-weight:800;line-height:1.3;word-break:break-word}.hp-prog-pct{font-size:52px;font-weight:900;line-height:1;margin:18px 0 10px}.hp-prog-track{height:16px;border-radius:99px;background:rgba(127,140,170,.25);overflow:hidden}.hp-prog-bar{height:100%;width:0%;border-radius:99px;background:var(--accent,#ff7a1a);transition:width .18s ease}.hp-prog-detail{margin-top:16px;font-weight:700;line-height:1.45;word-break:break-word}.hp-prog-sub,.hp-prog-meta{margin-top:6px;font-size:13px;opacity:.78;line-height:1.45;word-break:break-word}.hp-prog-cancel{width:100%;margin-top:20px;padding:14px;border:0;border-radius:14px;background:#dc2626;color:#fff;font-weight:800;font-size:16px;font-family:inherit}.hp-prog-cancel:disabled{opacity:.55}';
      document.head.appendChild(style);
      overlay = document.createElement('div');
      overlay.id = 'hpProgressOverlay';
      overlay.hidden = true;
      overlay.innerHTML = '<div class="hp-prog-card"><div class="hp-prog-title"></div><div class="hp-prog-pct">0%</div><div class="hp-prog-track"><div class="hp-prog-bar"></div></div><div class="hp-prog-detail"></div><div class="hp-prog-sub"></div><div class="hp-prog-meta"></div><button type="button" class="hp-prog-cancel">Batalkan</button></div>';
      document.body.appendChild(overlay);
      titleEl = overlay.querySelector('.hp-prog-title');
      pctEl = overlay.querySelector('.hp-prog-pct');
      barEl = overlay.querySelector('.hp-prog-bar');
      detailEl = overlay.querySelector('.hp-prog-detail');
      subEl = overlay.querySelector('.hp-prog-sub');
      metaEl = overlay.querySelector('.hp-prog-meta');
      cancelBtn = overlay.querySelector('.hp-prog-cancel');
      cancelBtn.addEventListener('click', function () { if (active) active.cancel(); });
    }
    function begin(title, opts) {
      ensure();
      if (active && active.timer) clearInterval(active.timer);
      var token = {
        title: title || 'Memproses',
        auto: !!(opts && opts.auto),
        cancelled: false,
        finished: false,
        pct: 0,
        detail: 'Menyiapkan...',
        sub: '',
        started: Date.now(),
        controllers: [],
        timer: null,
        render: function () {
          if (active !== token) return;
          var p = Math.max(0, Math.min(100, Math.round(token.pct || 0)));
          titleEl.textContent = token.title;
          pctEl.textContent = p + '%';
          barEl.style.width = p + '%';
          detailEl.textContent = token.detail || '';
          subEl.textContent = token.sub || '';
          metaEl.textContent = 'Waktu berjalan: ' + ((Date.now() - token.started) / 1000).toFixed(1) + ' detik';
        },
        update: function (pct, detail, sub) {
          if (pct != null) token.pct = pct;
          if (detail != null) token.detail = detail;
          if (sub != null) token.sub = sub;
          token.render();
        },
        tick: function (ms) { return new Promise(function (resolve) { setTimeout(resolve, ms || 0); }); },
        cancel: function () {
          if (token.finished || token.cancelled) return;
          token.cancelled = true;
          token.detail = 'Membatalkan...';
          cancelBtn.disabled = true;
          cancelBtn.textContent = 'Membatalkan...';
          token.controllers.slice().forEach(function (c) { try { c.abort(); } catch (e) {} });
          token.render();
        },
        close: function () {
          if (token.timer) clearInterval(token.timer);
          token.timer = null;
          if (active === token) { active = null; overlay.hidden = true; }
        },
        finish: async function (msg) {
          if (token.cancelled) { await token.fail(cancelError()); return false; }
          token.finished = true;
          token.update(100, msg || 'Selesai', token.sub);
          cancelBtn.disabled = true;
          cancelBtn.textContent = 'Selesai';
          await token.tick(token.auto ? 300 : 700);
          token.close();
          return true;
        },
        fail: async function (err) {
          token.finished = true;
          token.detail = token.cancelled ? 'Dibatalkan. Proses dihentikan.' : 'Gagal: ' + ((err && err.message) || err || 'tidak diketahui');
          cancelBtn.disabled = true;
          cancelBtn.textContent = token.cancelled ? 'Dibatalkan' : 'Gagal';
          token.render();
          await token.tick(900);
          token.close();
          return false;
        }
      };
      active = token;
      overlay.hidden = false;
      cancelBtn.disabled = false;
      cancelBtn.textContent = 'Batalkan';
      token.render();
      token.timer = setInterval(function () { token.render(); }, 250);
      return token;
    }
    function trigger(blob, filename) {
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.rel = 'noopener';
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { a.remove(); }, 1000);
      setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
    }
    async function directDownload(filename, content, mimeType) {
      var prog = begin('Unduh: ' + filename);
      try {
        prog.update(15, 'Menyiapkan file', filename);
        await prog.tick(150);
        if (prog.cancelled) throw cancelError();
        var blob = content instanceof Blob ? content : new Blob([content], { type: mimeType || 'application/octet-stream' });
        prog.update(70, 'File siap', filename + ' - ' + fmtSize(blob.size));
        await prog.tick(150);
        if (prog.cancelled) throw cancelError();
        prog.update(95, 'Mengirim ke folder Download', filename + ' - ' + fmtSize(blob.size));
        trigger(blob, filename);
        await prog.finish('Terkirim ke folder Download');
        return 'ok';
      } catch (e) {
        await prog.fail(e);
        return prog.cancelled ? 'cancelled' : 'error';
      }
    }
    function prettyUrl(url) {
      var u = String(url || '');
      try { u = decodeURIComponent(u); } catch (e) {}
      u = u.split('https://api.' + 'git' + 'hub.com/repos/').join('');
      u = u.replace(/^https:\/\/raw\.githubusercontent\.com\//, '');
      u = u.replace(/^https:\/\//, '');
      return u.split('?')[0];
    }
    var nativeFetch = window.fetch ? window.fetch.bind(window) : null;
    if (nativeFetch && !window.__hpFetchWrapped) {
      window.__hpFetchWrapped = true;
      window.fetch = async function (input, init) {
        var url = typeof input === 'string' ? input : ((input && input.url) || '');
        var isGitHub = new RegExp('api[.]git' + 'hub[.]com|raw[.]githubusercontent[.]com').test(url);
        var isRemote = isGitHub || /cdn\.jsdelivr\.net|cdn\.sheetjs\.com/.test(url);
        if (!isRemote || typeof input !== 'string') return nativeFetch(input, init);
        var method = String((init && init.method) || 'GET').toUpperCase();
        var manual = (active && !active.auto && !active.finished) ? active : null;
        var title = !isGitHub ? 'Mengunduh dari internet' : method === 'GET' ? 'Mengambil data dari Git' + 'Hub' : method === 'DELETE' ? 'Menghapus di Git' + 'Hub' : 'Commit / Push ke Git' + 'Hub';
        var prog = manual || begin(title, { auto: true });
        if (prog.cancelled) throw cancelError();
        var ctrl = new AbortController();
        prog.controllers.push(ctrl);
        var opts = {};
        if (init) { Object.keys(init).forEach(function (k) { opts[k] = init[k]; }); }
        if (opts.signal && opts.signal.aborted) ctrl.abort();
        else if (opts.signal && opts.signal.addEventListener) opts.signal.addEventListener('abort', function () { try { ctrl.abort(); } catch (e) {} });
        opts.signal = ctrl.signal;
        var bodySize = 0;
        if (opts.body) bodySize = typeof opts.body === 'string' ? opts.body.length : (opts.body.byteLength || opts.body.size || 0);
        var simTimer = null;
        if (!manual) {
          prog.update(5, method + ' ' + prettyUrl(url), bodySize ? 'Data dikirim: ' + fmtSize(bodySize) : 'Menunggu respon server...');
          simTimer = setInterval(function () {
            if (prog.cancelled || prog.finished) return;
            var elapsed = Date.now() - prog.started;
            prog.update(Math.min(90, 5 + elapsed / 30), method + ' ' + prettyUrl(url), bodySize ? 'Data dikirim: ' + fmtSize(bodySize) : 'Menunggu respon server...');
          }, 200);
        } else {
          prog.sub = method + ' ' + prettyUrl(url);
          prog.render();
        }
        try {
          var res = await nativeFetch(input, opts);
          if (prog.cancelled) throw cancelError();
          if (!manual && res.body && res.clone) {
            try {
              var total = parseInt(res.headers.get('content-length') || '0', 10) || 0;
              var reader = res.clone().body.getReader();
              var received = 0;
              while (true) {
                if (prog.cancelled) { try { reader.cancel(); } catch (e) {} throw cancelError(); }
                var part = await reader.read();
                if (part.done) break;
                received += part.value ? part.value.length : 0;
                prog.update(total ? Math.min(99, received / total * 100) : Math.min(95, 50 + received / 1024), 'Menerima data', fmtSize(received) + (total ? ' dari ' + fmtSize(total) : '') + ' - ' + prettyUrl(url));
              }
            } catch (e) {
              if (prog.cancelled) throw cancelError();
            }
          }
          if (!manual) await prog.finish(res.ok ? (method === 'GET' ? 'Data diterima' : 'Terkirim ke Git' + 'Hub') : 'Respon diterima (HTTP ' + res.status + ')');
          return res;
        } catch (e) {
          if (!manual) await prog.fail(prog.cancelled ? cancelError() : e);
          throw prog.cancelled ? cancelError() : e;
        } finally {
          if (simTimer) clearInterval(simTimer);
          var at = prog.controllers.indexOf(ctrl);
          if (at >= 0) prog.controllers.splice(at, 1);
        }
      };
    }
    return { begin: begin, cancelError: cancelError, fmtSize: fmtSize, trigger: trigger, directDownload: directDownload };
  })();
  window.__hpDirectDownload = window.__hpProgress.directDownload;
  /* ============ SHARE / DOWNLOAD (DIMODIFIKASI HANYA UNTUK DUKUNG CUSTOM FOLDER) ============ */
  function shareOrDownload(filename, content, mimeType) {
    var mime = mimeType || 'text/plain;charset=utf-8';
    var blob;
    try { blob = new Blob([content], { type: mime }); }
    catch (e) { showToast('Gagal membuat file', 'error'); return; }
    saveBlobToCustomFolder(blob, filename).then(function(ok){
      if (ok) return;
      if (navigator.canShare && navigator.share) {
        try {
          var file = new File([blob], filename, { type: mime });
          if (navigator.canShare({ files: [file] })) {
            navigator.share({ files: [file], title: filename }).then(function() {
              showToast('File "' + filename + '" disimpan', 'success');
              log('File "' + filename + '" disimpan', 'success');
            }).catch(function(err) {
              if (err && err.name === 'AbortError') { log('Dibatalkan user', 'warn'); return; }
              fallbackDownload(blob, filename);
            });
            return;
          }
        } catch (e) {}
      }
      fallbackDownload(blob, filename);
    });
  }
  function fallbackDownload(blob, filename) {
    try {
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      setTimeout(function() {
        if (a.parentNode) a.parentNode.removeChild(a);
        URL.revokeObjectURL(url);
      }, 150);
      showToast('Download "' + filename + '" ke Download', 'success');
      log('Download "' + filename + '"', 'success');
    } catch (e) {
      showToast('Gagal menyimpan file', 'error');
    }
  }
  (function(){
    var pickBtn = document.getElementById('pickFolderBtn');
    var forgetBtn = document.getElementById('forgetFolderBtn');
    if (pickBtn) {
      pickBtn.addEventListener('click', async function(){
        // Cek dulu apakah ada handle existing — mungkin tinggal re-grant permission
        try {
          var existing = await idbGetCustomFolder();
          if (existing) {
            var q = await existing.queryPermission({mode:'readwrite'});
            if (q === 'granted') {
              showToast('Folder sudah aktif: ' + existing.name, 'success');
              updateFolderStatusUI();
              return;
            }
            if (q === 'prompt') {
              var r = await existing.requestPermission({mode:'readwrite'});
              if (r === 'granted') {
                try { localStorage.setItem('hp_folder_name', existing.name); } catch(e){}
                safeSet(STORAGE_REMEMBER_FOLDER, '1');
                applyRememberFolderUI(true);
                showToast('✓ Folder "' + existing.name + '" diaktifkan kembali', 'success');
                updateFolderStatusUI();
                return;
              }
            }
          }
        } catch(e){}

        // Kalau tidak ada / gagal, buka picker baru
        if (!window.showDirectoryPicker) {
          showToast('Browser ini belum support pilih folder. Pakai Chrome Android terbaru + PWA Install', 'warn');
          return;
        }
        try {
          var handle = await window.showDirectoryPicker({mode:'readwrite'});
          await idbSetCustomFolder(handle);
          try { localStorage.setItem('hp_folder_name', handle.name); } catch(e){}
          safeSet(STORAGE_REMEMBER_FOLDER, '1');
          applyRememberFolderUI(true);
          await updateFolderStatusUI();
          showToast('Folder "' + handle.name + '" disimpan. Semua Save akan ke sini', 'success');
        } catch(e){
          if (e && e.name === 'AbortError') return;
          showToast('Gagal pilih folder: ' + (e.message||e), 'error');
        }
      });
    }
    if (forgetBtn) {
      forgetBtn.addEventListener('click', async function(){
        if (!await appConfirm({message:'Hapus folder custom?\nSave akan kembali ke Download.', okText:'Hapus', danger:true})) return;
        await idbDeleteCustomFolder();
        try { localStorage.removeItem('hp_folder_name'); } catch(e){}
        await updateFolderStatusUI();
        showToast('Folder custom dihapus, balik ke Download', 'info');
      });
    }
    var rememberChk = document.getElementById('rememberFolderChk');
    if (rememberChk) {
      rememberChk.checked = isRememberFolderOn();
      rememberChk.addEventListener('change', function(){
        onRememberFolderToggle(rememberChk.checked);
      });
    }
    setTimeout(updateFolderStatusUI, 800);
    shareOrDownload = async function(filename, content, mimeType) {
      var status = await window.__hpDirectDownload(filename, content, mimeType);
      if (status === 'ok') {
        showToast('Download dimulai: ' + filename, 'success');
        log('Download ke folder Download: ' + filename, 'success');
      } else if (status === 'cancelled') {
        log('Download dibatalkan: ' + filename, 'info');
      } else {
        showToast('Download gagal: ' + filename, 'error');
        log('Download gagal: ' + filename, 'error');
      }
      return status === 'ok';
    };
  })();


  /* ============ IMPORT HTML ============ */
  $('importBtn').addEventListener('click', function() { $('fileInput').click(); });

  $('fileInput').addEventListener('change', function(e) {
    var file = e.target.files && e.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function(ev) {
      codeArea.value = ev.target.result;
      saveCode();
      updateStats();
      resetMatchNav();
      updateMatchInfo();
      resetHistory();
      currentFilename = file.name;
      safeSet(STORAGE_FILENAME, currentFilename);
      updateFilenameUI();
      showToast('File "' + file.name + '" di-import', 'success');
      log('File "' + file.name + '" di-import (' + formatSize(file.size) + ')', 'success');
    };
    reader.onerror = function() { showToast('Gagal membaca file', 'error'); };
    reader.readAsText(file);
    e.target.value = '';
  });

  $('pasteBtn').addEventListener('click', function() {
    if (navigator.clipboard && navigator.clipboard.readText) {
      navigator.clipboard.readText().then(function(text) {
        if (!text) { showToast('Clipboard kosong', 'warn'); return; }
        // === FIX: hanya paste (insert) di posisi kursor, tidak hapus semua ===
        var start = codeArea.selectionStart || 0;
        var end = codeArea.selectionEnd || 0;
        var before = codeArea.value.substring(0, start);
        var after = codeArea.value.substring(end);
        codeArea.value = before + text + after;
        var newPos = start + text.length;
        try { codeArea.setSelectionRange(newPos, newPos); } catch(e) {}
        saveCode();
        updateStats();
        resetMatchNav();
        updateMatchInfo();
        pushHistoryImmediate();
        codeArea.blur();
        showToast('Paste ' + text.length + ' karakter', 'success');
        log('Paste dari clipboard (' + text.length + ' karakter) - insert', 'success');
      }).catch(function() {
        codeArea.focus();
        showToast('Clipboard diblokir — tekan lama di kotak kode', 'warn');
      });
    } else {
      codeArea.focus();
      showToast('Tekan lama di kotak kode → Paste', 'warn');
    }
  });

  function extractBlocks(code, tag) {
    var re = new RegExp('<' + tag + '\\b[^>]*>([\\s\\S]*?)<\\/' + tag + '>', 'gi');
    var parts = [];
    var m;
    while ((m = re.exec(code)) !== null) {
      parts.push({ start: m.index, end: m.index + m[0].length, inner: m[1], full: m[0] });
    }
    return parts;
  }

  function detectMarkedSections(code) {
    var reCss = /\/\*\s*-{2,}\s*(?:\[([^\]]*)\]|\(([^)]*)\)|((?:-(?!--)|[^-\r\n])+?))\s*-{2,}\s*\*\//g;
    var reHtml = /<!--\s*(?:-{2,}\s*(?:\[([^\]]*)\]|\(([^)]*)\)|((?:(?!--)[^\r\n])+?))\s*-{2,}|(?:\[([^\]]*)\]|\(([^)]*)\)|((?:(?!--)[^\r\n])+?)))\s*-->/g;
    var matches = [];
    var m;
    while ((m = reCss.exec(code)) !== null) {
      var rawCss = (m[1] !== undefined ? m[1] : (m[2] !== undefined ? m[2] : (m[3] || ''))).trim();
      matches.push({ name: rawCss || '(tanpa nama)', index: m.index });
    }
    while ((m = reHtml.exec(code)) !== null) {
      var rawHtml = (
        m[1] !== undefined ? m[1] :
        m[2] !== undefined ? m[2] :
        m[3] !== undefined ? m[3] :
        m[4] !== undefined ? m[4] :
        m[5] !== undefined ? m[5] :
        (m[6] || '')
      ).trim();
      if (!rawHtml && (m[1] === undefined && m[2] === undefined && m[4] === undefined && m[5] === undefined)) continue;
      matches.push({ name: rawHtml || '(tanpa nama)', index: m.index });
    }
    matches.sort(function (a, b) { return a.index - b.index; });
    var active = matches.filter(function (item) { return item && !item.skip; });
    var sections = [];
    for (var i = 0; i < active.length; i++) {
      var start = active[i].index;
      var end = (i + 1 < active.length) ? active[i + 1].index : code.length;
      var text = code.slice(start, end).replace(/^\s+|\s+$/g, '');
      if (text) sections.push({ name: active[i].name, text: text, chars: text.length, index: start });
    }
    return sections;
  }

  function classifySection(sec, styleBlocks, scriptBlocks, bodyRange) {
    for (var i = 0; i < styleBlocks.length; i++) {
      if (sec.index >= styleBlocks[i].start && sec.index < styleBlocks[i].end) return 'css';
    }
    for (var j = 0; j < scriptBlocks.length; j++) {
      if (sec.index >= scriptBlocks[j].start && sec.index < scriptBlocks[j].end) return 'js';
    }
    if (bodyRange && sec.index >= bodyRange.start && sec.index < bodyRange.end) return 'body';
    return 'other';
  }

  function getBodyRange(code) {
    var open = code.search(/<body\b[^>]*>/i);
    if (open < 0) return null;
    var close = code.search(/<\/body>/i);
    if (close < 0) close = code.length;
    return { start: open, end: close };
  }

  function countTextLines(str) {
    if (!str) return 0;
    return str.split(/\r\n|\r|\n/).length;
  }

  function getHtmlPercentSlices(code) {
    var total = code.length;
    var cuts = [0, 25, 50, 70, 100];
    var idx = cuts.map(function(p) {
      return p >= 100 ? total : Math.floor((total * p) / 100);
    });

    function makeSlice(label, descPrefix, sIdx, eIdx) {
      var text = code.slice(sIdx, eIdx);
      return {
        label: label,
        text: text,
        chars: text.length,
        lines: countTextLines(text),
        descPrefix: descPrefix
      };
    }

    var halfParts = [
      makeSlice('Separuh Awal (0%–50%)', '0%–50%', idx[0], idx[2]),
      makeSlice('Separuh Akhir (50%–100%)', '50%–100%', idx[2], idx[4])
    ];

    return {
      totalChars: total,
      totalLines: countTextLines(code),
      cumulative: [
        makeSlice('25%', '0–25%', idx[0], idx[1]),
        makeSlice('50%', '0–50%', idx[0], idx[2]),
        makeSlice('70%', '0–70%', idx[0], idx[3]),
        makeSlice('100%', '0–100% (penuh)', idx[0], idx[4])
      ],
      halfParts: halfParts,
      parts: [
        makeSlice('Bagian 1 (25%)', '0%–25%', idx[0], idx[1]),
        makeSlice('Bagian 2 (50%)', '25%–50%', idx[1], idx[2]),
        makeSlice('Bagian 3 (70%)', '50%–70%', idx[2], idx[3]),
        makeSlice('Bagian 4 (100%)', '70%–100%', idx[3], idx[4])
      ]
    };
  }

  var _copyState = { view: 'main', code: '', sections: [], styleBlocks: [], scriptBlocks: [], bodyRange: null, _catAllText: '', _pctSlices: null };

  function renderCopyMain() {
    var list = $('copyModalList');
    var note = $('copyModalNote');
    var title = $('copyModalTitle');
    if (!list) return;
    var code = _copyState.code;
    var cssText = _copyState.styleBlocks.map(function(b) { return b.full; }).join('\n\n');
    var jsText = _copyState.scriptBlocks.map(function(b) { return b.full; }).join('\n\n');
    var bodyText = _copyState.bodyRange ? code.slice(_copyState.bodyRange.start, _copyState.bodyRange.end) : '';

    var html = '';
    var pData = getHtmlPercentSlices(code);
    _copyState._pctSlices = pData;

    html += '<button class="browser-item" data-act="all" type="button">' +
      '<span class="bi-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg></span>' +
      '<span class="bi-text"><span class="bi-name">Copy Semua HTML</span><span class="bi-desc">' + pData.totalChars + ' karakter · ' + pData.totalLines + ' baris</span></span></button>';

    html += '<button class="browser-item" data-act="pct-menu" type="button">' +
      '<span class="bi-icon">%</span>' +
      '<span class="bi-text"><span class="bi-name">Copy Persentase (25%, 50%, 70%, 100%)</span><span class="bi-desc">Kumulatif & per bagian 1–4 · otomatis hitung char & baris</span></span></button>';

    html += '<button class="browser-item" data-act="cat" data-cat="css" type="button">' +
      '<span class="bi-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="3"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg></span>' +
      '<span class="bi-text"><span class="bi-name">CSS</span><span class="bi-desc">' + (_copyState.styleBlocks.length ? _copyState.styleBlocks.length + ' blok · ' + cssText.length + ' char' : 'Tidak ada &lt;style&gt;') + '</span></span></button>';

    html += '<button class="browser-item" data-act="cat" data-cat="js" type="button">' +
      '<span class="bi-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg></span>' +
      '<span class="bi-text"><span class="bi-name">JavaScript</span><span class="bi-desc">' + (_copyState.scriptBlocks.length ? _copyState.scriptBlocks.length + ' blok · ' + jsText.length + ' char' : 'Tidak ada &lt;script&gt;') + '</span></span></button>';

    html += '<button class="browser-item" data-act="cat" data-cat="body" type="button">' +
      '<span class="bi-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg></span>' +
      '<span class="bi-text"><span class="bi-name">Body</span><span class="bi-desc">' + (bodyText ? bodyText.length + ' karakter' : 'Tidak ada &lt;body&gt;') + '</span></span></button>';

    var otherSecs = _copyState.sections.filter(function(s) { return s.cat === 'other'; });
    if (otherSecs.length) {
      html += '<div style="font-size:12px;font-weight:800;color:var(--muted);margin:12px 2px 6px">Section lain</div>';
      for (var i = 0; i < otherSecs.length; i++) {
        var s = otherSecs[i];
        html += '<button class="browser-item" data-act="sec" data-i="' + _copyState.sections.indexOf(s) + '" type="button">' +
          '<span class="bi-icon">📌</span>' +
          '<span class="bi-text"><span class="bi-name">' + escapeHtml(s.name) + '</span><span class="bi-desc">' + s.chars + ' karakter</span></span></button>';
      }
    }

    list.innerHTML = html;
    if (title) {
      var tNodes = title.childNodes;
      if (tNodes.length) tNodes[tNodes.length - 1].textContent = ' Pilih tipe copy';
    }
    if (note) {
      note.innerHTML = _copyState.sections.length
        ? 'Ditemukan <b>' + _copyState.sections.length + '</b> marker. Pilih kategori untuk melihat section di dalamnya.'
        : 'Belum ada marker. Tambah di kode: <code>/*-----[Nama]-----*/</code>, <code>/*-----(Nama)-----*/</code>, <code>/*-----Nama-----*/</code>, atau <code>&lt;!-- [Nama] --&gt;</code>';
    }
    _copyState.view = 'main';
  }

  function renderCopyCat(cat) {
    var list = $('copyModalList');
    var note = $('copyModalNote');
    var title = $('copyModalTitle');
    if (!list) return;
    var code = _copyState.code;
    var label = cat === 'css' ? 'CSS' : (cat === 'js' ? 'JavaScript' : 'Body');
    var allText = '';
    if (cat === 'css') allText = _copyState.styleBlocks.map(function(b) { return b.full; }).join('\n\n');
    else if (cat === 'js') allText = _copyState.scriptBlocks.map(function(b) { return b.full; }).join('\n\n');
    else if (cat === 'body' && _copyState.bodyRange) allText = code.slice(_copyState.bodyRange.start, _copyState.bodyRange.end);

    var filtered = _copyState.sections.filter(function(s) { return s.cat === cat; });

    var html = '';
    html += '<button class="browser-item" data-act="back" type="button">' +
      '<span class="bi-icon">←</span>' +
      '<span class="bi-text"><span class="bi-name">Kembali</span><span class="bi-desc">Ke menu utama</span></span></button>';

    html += '<button class="browser-item" data-act="cat-all" data-cat="' + cat + '" type="button">' +
      '<span class="bi-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg></span>' +
      '<span class="bi-text"><span class="bi-name">Copy Semua ' + label + '</span><span class="bi-desc">' + (allText ? allText.length + ' karakter' : 'Kosong') + '</span></span></button>';

    if (filtered.length) {
      html += '<div style="font-size:12px;font-weight:800;color:var(--muted);margin:12px 2px 6px">Section terdeteksi di ' + label + '</div>';
      for (var i = 0; i < filtered.length; i++) {
        var s = filtered[i];
        html += '<button class="browser-item" data-act="sec" data-i="' + _copyState.sections.indexOf(s) + '" type="button">' +
          '<span class="bi-icon">📌</span>' +
          '<span class="bi-text"><span class="bi-name">' + escapeHtml(s.name) + '</span><span class="bi-desc">' + s.chars + ' karakter</span></span></button>';
      }
    } else {
      html += '<div style="padding:16px 10px;text-align:center;color:var(--muted);font-size:12.5px">Tidak ada marker di dalam ' + label + '</div>';
    }

    list.innerHTML = html;
    if (title) {
      var tNodes = title.childNodes;
      if (tNodes.length) tNodes[tNodes.length - 1].textContent = ' ' + label;
    }
    if (note) {
      note.innerHTML = filtered.length
        ? '<b>' + filtered.length + '</b> section di ' + label
        : 'Tidak ada marker di kategori ini';
    }
    _copyState.view = cat;
    _copyState._catAllText = allText;
  }

  function renderCopyPercent() {
    var list = $('copyModalList');
    var note = $('copyModalNote');
    var title = $('copyModalTitle');
    if (!list) return;
    var pData = _copyState._pctSlices || getHtmlPercentSlices(_copyState.code);
    _copyState._pctSlices = pData;

    var html = '';
    html += '<button class="browser-item" data-act="back" type="button">' +
      '<span class="bi-icon">←</span>' +
      '<span class="bi-text"><span class="bi-name">Kembali</span><span class="bi-desc">Ke menu utama Copy</span></span></button>';

    html += '<div style="font-size:12px;font-weight:800;color:var(--muted);margin:12px 2px 6px">Copy kumulatif dari awal</div>';
    for (var pi = 0; pi < pData.cumulative.length; pi++) {
      var pc = pData.cumulative[pi];
      html += '<button class="browser-item" data-act="pct" data-i="' + pi + '" type="button">' +
        '<span class="bi-icon">%</span>' +
        '<span class="bi-text"><span class="bi-name">Copy ' + pc.label + '</span><span class="bi-desc">' + pc.descPrefix + ' · ' + pc.chars + ' char · ' + pc.lines + ' baris</span></span></button>';
    }

    if (pData.halfParts && pData.halfParts.length) {
      html += '<div style="font-size:12px;font-weight:800;color:var(--muted);margin:12px 2px 6px">Copy per setengah bagian</div>';
      for (var hi = 0; hi < pData.halfParts.length; hi++) {
        var hp = pData.halfParts[hi];
        html += '<button class="browser-item" data-act="half" data-i="' + hi + '" type="button">' +
          '<span class="bi-icon">½</span>' +
          '<span class="bi-text"><span class="bi-name">' + hp.label + '</span><span class="bi-desc">' + hp.descPrefix + ' · ' + hp.chars + ' char · ' + hp.lines + ' baris</span></span></button>';
      }
    }

    html += '<div style="font-size:12px;font-weight:800;color:var(--muted);margin:12px 2px 6px">Copy satu per satu per bagian</div>';
    for (var bi = 0; bi < pData.parts.length; bi++) {
      var pt = pData.parts[bi];
      html += '<button class="browser-item" data-act="part" data-i="' + bi + '" type="button">' +
        '<span class="bi-icon">✂</span>' +
        '<span class="bi-text"><span class="bi-name">' + pt.label + '</span><span class="bi-desc">' + pt.descPrefix + ' · ' + pt.chars + ' char · ' + pt.lines + ' baris</span></span></button>';
    }

    list.innerHTML = html;
    if (title) {
      var tNodes = title.childNodes;
      if (tNodes.length) tNodes[tNodes.length - 1].textContent = ' Persentase HTML';
    }
    if (note) {
      note.innerHTML = 'Total: <b>' + pData.totalChars + '</b> karakter · <b>' + pData.totalLines + '</b> baris · Kumulatif 25/50/70/100%, 0–50% & 50–100%, serta Bagian 1–4.';
    }
    _copyState.view = 'percent';
  }

  function openCopyModal() {
    var code = codeArea.value;
    if (!code) { showToast('Tidak ada kode untuk disalin', 'warn'); return; }
    var modal = $('copyModal');
    if (!modal) return;

    var styleBlocks = extractBlocks(code, 'style');
    var scriptBlocks = extractBlocks(code, 'script');
    var bodyRange = getBodyRange(code);
    var sections = detectMarkedSections(code);
    for (var i = 0; i < sections.length; i++) {
      sections[i].cat = classifySection(sections[i], styleBlocks, scriptBlocks, bodyRange);
    }

    _copyState = {
      view: 'main',
      code: code,
      sections: sections,
      styleBlocks: styleBlocks,
      scriptBlocks: scriptBlocks,
      bodyRange: bodyRange,
      _catAllText: ''
    };

    renderCopyMain();
    modal.hidden = false;
  }

  function closeCopyModal() {
    var modal = $('copyModal');
    if (modal) modal.hidden = true;
  }

  $('copyAllBtn').addEventListener('click', openCopyModal);

  (function() {
    var modal = $('copyModal');
    if (!modal) return;
    var backdrop = $('copyModalBackdrop');
    var closeBtn = $('copyModalClose');
    var list = $('copyModalList');
    if (backdrop) backdrop.addEventListener('click', closeCopyModal);
    if (closeBtn) closeBtn.addEventListener('click', closeCopyModal);

    if (list) list.addEventListener('click', function(e) {
      var btn = e.target.closest('[data-act]');
      if (!btn) return;
      var act = btn.getAttribute('data-act');

      if (act === 'back') { renderCopyMain(); return; }
      if (act === 'all') {
        copyToClipboard(_copyState.code, 'Semua HTML dicopy (' + _copyState.code.length + ' char)');
        closeCopyModal();
        return;
      }
      if (act === 'pct') {
        var pIdx = parseInt(btn.getAttribute('data-i'), 10);
        var pItem = _copyState._pctSlices && _copyState._pctSlices.cumulative[pIdx];
        if (!pItem) { showToast('Data persentase tidak tersedia', 'error'); return; }
        copyToClipboard(pItem.text, 'Copy ' + pItem.label + ' (' + pItem.chars + ' char · ' + pItem.lines + ' baris)');
        closeCopyModal();
        return;
      }
      if (act === 'half') {
        var hIdx = parseInt(btn.getAttribute('data-i'), 10);
        var hItem = _copyState._pctSlices && _copyState._pctSlices.halfParts && _copyState._pctSlices.halfParts[hIdx];
        if (!hItem) { showToast('Data bagian setengah tidak tersedia', 'error'); return; }
        copyToClipboard(hItem.text, hItem.label + ' (' + hItem.chars + ' char · ' + hItem.lines + ' baris)');
        closeCopyModal();
        return;
      }
      if (act === 'part') {
        var bIdx = parseInt(btn.getAttribute('data-i'), 10);
        var bItem = _copyState._pctSlices && _copyState._pctSlices.parts[bIdx];
        if (!bItem) { showToast('Data bagian tidak tersedia', 'error'); return; }
        copyToClipboard(bItem.text, bItem.label + ' (' + bItem.chars + ' char · ' + bItem.lines + ' baris)');
        closeCopyModal();
        return;
      }
      if (act === 'pct-menu') { renderCopyPercent(); return; }
      if (act === 'cat') { renderCopyCat(btn.getAttribute('data-cat')); return; }
      if (act === 'cat-all') {
        var t = _copyState._catAllText || '';
        if (!t) { showToast('Konten kategori kosong', 'warn'); return; }
        var lab = btn.getAttribute('data-cat') === 'css' ? 'CSS' : (btn.getAttribute('data-cat') === 'js' ? 'JavaScript' : 'Body');
        copyToClipboard(t, 'Semua ' + lab + ' dicopy (' + t.length + ' char)');
        closeCopyModal();
        return;
      }
      if (act === 'sec') {
        var idx = parseInt(btn.getAttribute('data-i'), 10);
        var sec = _copyState.sections[idx];
        if (!sec) { showToast('Section tidak ditemukan', 'error'); return; }
        copyToClipboard(sec.text, '"' + sec.name + '" dicopy (' + sec.chars + ' char)');
        closeCopyModal();
      }
    });

    document.addEventListener('keydown', function(e) {
      if (e.key === 'Escape' && modal && !modal.hidden) {
        if (_copyState.view !== 'main') renderCopyMain();
        else closeCopyModal();
      }
    });
  })();

  $('clearBtn').addEventListener('click', async function() {
    if (!codeArea.value) { showToast('Kotak sudah kosong', 'info'); return; }
    if (await appConfirm({message:'Hapus semua kode HTML?\nFile yang di-import tetap diingat.', okText:'Hapus', danger:true})) {
      codeArea.value = '';
      safeRemove(STORAGE_CODE);
      updateStats();
      resetMatchNav();
      updateMatchInfo();
      pushHistoryImmediate();
      showToast('Semua kode dihapus', 'error');
      log('Semua kode dihapus', 'error');
    }
  });

  /* ============ SAVE / EXPORT / IMPORT ============ */
  $('saveBtn').addEventListener('click', function() {
    var code = codeArea.value;
    if (!code.trim()) { showToast('Belum ada kode untuk disimpan', 'warn'); return; }

    var defaultName = currentFilename || ('playground-' + makeTimestamp() + '.html');
    var name = prompt('Simpan sebagai (nama file):', defaultName);
    if (name === null) return;
    name = name.trim();
    if (!name) { showToast('Nama file kosong — dibatalkan', 'warn'); return; }
    if (!/\.html?$/i.test(name)) name += '.html';

    currentFilename = name;
    safeSet(STORAGE_FILENAME, name);
    updateFilenameUI();
    shareOrDownload(name, code, 'text/html;charset=utf-8');
  });

  $('exportDataBtn').addEventListener('click', function() {
    var data = {
      app: 'HTML Playground',
      version: APP_VERSION,
      exportedAt: new Date().toISOString(),
      code: codeArea.value,
      filename: currentFilename,
      themeMode: themeMode,
      editorFont: getEditorFont(),
      searchOpts: searchOpts,
      device: currentDevice
    };
    var json = JSON.stringify(data, null, 2);
    var fname = 'playground-backup-' + makeTimestamp() + '.json';
    shareOrDownload(fname, json, 'application/json;charset=utf-8');
  });

  $('importDataBtn').addEventListener('click', function() { $('jsonInput').click(); });

  $('jsonInput').addEventListener('change', function(e) {
    var file = e.target.files && e.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function(ev) {
      try {
        var data = JSON.parse(ev.target.result);
        if (!data || typeof data.code !== 'string') {
          showToast('File backup tidak valid', 'error'); return;
        }
        codeArea.value = data.code;
        saveCode();
        updateStats();
        resetMatchNav();
        updateMatchInfo();
        resetHistory();

        if (data.filename) { currentFilename = data.filename; safeSet(STORAGE_FILENAME, currentFilename); }
        if (data.themeMode === 'dark' || data.themeMode === 'light' || data.themeMode === 'auto') {
          themeMode = data.themeMode; safeSet(STORAGE_THEME_MODE, themeMode); applyTheme();
        }
        if (typeof data.editorFont === 'number') setEditorFont(data.editorFont);

        if (data.searchOpts && typeof data.searchOpts === 'object') {
          if (typeof data.searchOpts.caseSensitive === 'boolean') searchOpts.caseSensitive = data.searchOpts.caseSensitive;
          if (typeof data.searchOpts.wholeWord === 'boolean') searchOpts.wholeWord = data.searchOpts.wholeWord;
          if (typeof data.searchOpts.regex === 'boolean') searchOpts.regex = data.searchOpts.regex;
          if (typeof data.searchOpts.smart === 'boolean') searchOpts.smart = data.searchOpts.smart;
        } else if (typeof data.smartMode === 'boolean') {
          searchOpts.smart = data.smartMode;
        }
        safeSet(STORAGE_OPT_CASE, searchOpts.caseSensitive ? '1' : '0');
        safeSet(STORAGE_OPT_WORD, searchOpts.wholeWord ? '1' : '0');
        safeSet(STORAGE_OPT_REGEX, searchOpts.regex ? '1' : '0');
        safeSet(STORAGE_OPT_SMART, searchOpts.smart ? '1' : '0');
        updateOptChipsUI();

        if (data.device && ['mobile', 'tablet', 'desktop'].indexOf(data.device) !== -1) {
          applyDevice(data.device);
        }
        updateFilenameUI();
        showToast('Backup di-restore', 'success');
        log('Backup "' + file.name + '" di-restore', 'success');
      } catch (err) {
        showToast('File bukan JSON valid', 'error');
      }
    };
    reader.onerror = function() { showToast('Gagal membaca file', 'error'); };
    reader.readAsText(file);
    e.target.value = '';
  });

  /* ============ FORCE UPDATE (PWA cache clear) ============ */
  $('forceUpdateBtn').addEventListener('click', async function() {
    if (!await appConfirm({message:'Force Update?\n\nAkan:\n• Hapus cache aplikasi\n• Unregister service worker\n• Muat ulang halaman\n\nKode, Vault, tema, dan pengaturan TIDAK terhapus.\n\nLanjutkan?', okText:'Lanjutkan', danger:true})) return;
    var btn = $('forceUpdateBtn');
    if (btn) { btn.disabled = true; btn.style.opacity = '0.5'; }
    showToast('Membersihkan cache...', 'info', 1500);
    log('Force Update: mulai membersihkan', 'info');
    var cleared = [];
    try {
      if ('serviceWorker' in navigator) {
        var regs = await navigator.serviceWorker.getRegistrations();
        for (var i = 0; i < regs.length; i++) { await regs[i].unregister(); }
        if (regs.length) cleared.push(regs.length + ' service worker');
      }
    } catch(e) { console.warn('SW fail', e); }
    try {
      if ('caches' in window) {
        var keys = await caches.keys();
        for (var k = 0; k < keys.length; k++) { await caches.delete(keys[k]); }
        if (keys.length) cleared.push(keys.length + ' cache');
      }
    } catch(e) { console.warn('Cache fail', e); }
    showToast('Bersih: ' + (cleared.join(', ') || 'tidak ada cache') + '. Reload...', 'success', 1800);
    log('Force Update: ' + (cleared.join(', ') || 'no cache'), 'success');
    setTimeout(function() {
      var base = window.location.href.split('?')[0].split('#')[0];
      window.location.href = base + '?fu=' + Date.now();
    }, 900);
  });

  /* ============ TOOLS ============ */
  function renderAnalysisEmpty(msg) {
    analysisBox.innerHTML = '<div class="analysis-empty">' + (msg || 'Hasil analisis akan muncul di sini.<br>Tap <b>AutoLint</b> untuk memulai.') + '</div>';
  }

  function renderAnalysisItems(items, summary) {
    var html = '';
    if (summary) html += summary;
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      var icon = { err: '❌', warn: '⚠️', info: 'ℹ️', ok: '✅' }[it.type] || '•';
      html += '<div class="analysis-item ' + it.type + '">' +
        '<span class="ai-icon">' + icon + '</span>' +
        '<span class="ai-msg">' + escapeHtml(it.msg) + '</span>' +
      '</div>';
    }
    analysisBox.innerHTML = html;
  }

  function autoLintHtml(html) {
    var issues = [];
    var m;
    var voidTags = /^(area|base|br|col|embed|hr|img|input|link|meta|param|source|track|wbr)$/i;

    var cleanHtml = html
      .replace(/<script\b[\s\S]*?<\/script>/gi, '')
      .replace(/<style\b[\s\S]*?<\/style>/gi, '')
      .replace(/<!--[\s\S]*?-->/g, '');

    var tagStack = [];
    var tagRe = /<\/?([a-zA-Z][a-zA-Z0-9-]*)\b[^>]*?(\/)?>/g;
    while ((m = tagRe.exec(cleanHtml)) !== null) {
      var full = m[0];
      var name = m[1].toLowerCase();
      var isClosing = full.charAt(1) === '/';
      var isSelfClose = m[2] === '/';
      if (voidTags.test(name) || isSelfClose) continue;

      if (isClosing) {
        if (tagStack.length === 0) {
          issues.push({ type: 'err', msg: 'Tag penutup </' + name + '> tanpa pembuka' });
        } else if (tagStack[tagStack.length - 1] === name) {
          tagStack.pop();
        } else {
          var idx = tagStack.lastIndexOf(name);
          if (idx >= 0) {
            for (var k = tagStack.length - 1; k > idx; k--) {
              issues.push({ type: 'warn', msg: 'Tag <' + tagStack[k] + '> mungkin tidak ditutup' });
            }
            tagStack.splice(idx);
          } else {
            issues.push({ type: 'warn', msg: 'Tag </' + name + '> tidak cocok dengan <' + tagStack[tagStack.length - 1] + '>' });
          }
        }
      } else {
        tagStack.push(name);
      }
    }
    for (var kk = 0; kk < tagStack.length; kk++) {
      issues.push({ type: 'warn', msg: 'Tag <' + tagStack[kk] + '> tidak ditutup' });
    }

    var idRe = /\sid\s*=\s*["']([^"']+)["']/gi;
    var ids = {};
    while ((m = idRe.exec(html)) !== null) {
      var idVal = m[1];
      if (ids[idVal]) issues.push({ type: 'err', msg: 'ID duplikat: "' + idVal + '"' });
      ids[idVal] = true;
    }

    var imgRe = /<img\b[^>]*>/gi;
    var imgNoAlt = 0;
    while ((m = imgRe.exec(html)) !== null) {
      if (!/\balt\s*=/.test(m[0])) imgNoAlt++;
    }
    if (imgNoAlt > 0) issues.push({ type: 'warn', msg: imgNoAlt + ' <img> tanpa atribut alt' });

    var aRe = /<a\b[^>]*href\s*=\s*["']\s*["'][^>]*>/gi;
    var emptyHref = 0;
    while ((m = aRe.exec(html)) !== null) emptyHref++;
    if (emptyHref > 0) issues.push({ type: 'warn', msg: emptyHref + ' <a> dengan href kosong' });

    var depRe = /<(center|font|marquee|blink|frame|frameset|applet|basefont|dir|isindex)\b/gi;
    var depSeen = {};
    while ((m = depRe.exec(html)) !== null) {
      var tn = m[1].toLowerCase();
      if (!depSeen[tn]) {
        depSeen[tn] = true;
        issues.push({ type: 'info', msg: 'Tag deprecated: <' + tn + '>' });
      }
    }

    var inlineRe = /\son(click|load|error|mouseover|focus|change|submit|input)\s*=/gi;
    var inlineCnt = 0;
    while ((m = inlineRe.exec(html)) !== null) inlineCnt++;
    if (inlineCnt > 0) issues.push({ type: 'info', msg: inlineCnt + ' inline event handler (pertimbangkan addEventListener)' });

    if (html.trim().length > 0 && !/^\s*<!DOCTYPE/i.test(html)) {
      issues.push({ type: 'warn', msg: 'Tidak ada <!DOCTYPE html>' });
    }

    if (/<html\b[^>]*>/i.test(html) && !/<html\b[^>]*\blang\s*=/i.test(html)) {
      issues.push({ type: 'info', msg: '<html> tanpa atribut lang' });
    }

    if (/<head\b/i.test(html) && !/<meta\b[^>]*name\s*=\s*["']viewport["']/i.test(html)) {
      issues.push({ type: 'info', msg: 'Tidak ada meta viewport' });
    }

    if (/<head\b/i.test(html) && !/<meta\b[^>]*charset/i.test(html)) {
      issues.push({ type: 'info', msg: 'Tidak ada meta charset' });
    }

    var emptySrcRe = /<(img|script|iframe|source)\b[^>]*src\s*=\s*["']\s*["']/gi;
    var emptySrc = 0;
    while ((m = emptySrcRe.exec(html)) !== null) emptySrc++;
    if (emptySrc > 0) issues.push({ type: 'warn', msg: emptySrc + ' tag dengan atribut src kosong' });

    return issues;
  }

  $('autoLintBtn').addEventListener('click', function() {
    var code = toolsCodeArea.value || codeArea.value;
    if (!code.trim()) {
      showToast('Kode masih kosong', 'warn');
      renderAnalysisEmpty('Belum ada kode untuk dianalisis.');
      return;
    }

    var issues = autoLintHtml(code);
    var errs = 0, warns = 0, infos = 0;
    for (var i = 0; i < issues.length; i++) {
      if (issues[i].type === 'err') errs++;
      else if (issues[i].type === 'warn') warns++;
      else infos++;
    }

    var summary = '<div class="analysis-summary">' +
      '<span class="analysis-badge err">' + errs + ' Error</span>' +
      '<span class="analysis-badge warn">' + warns + ' Peringatan</span>' +
      '<span class="analysis-badge info">' + infos + ' Info</span>' +
    '</div>';

    if (issues.length === 0) {
      renderAnalysisItems([{ type: 'ok', msg: 'Kode bersih! Tidak ada masalah terdeteksi.' }], summary);
      showToast('✅ Tidak ada masalah terdeteksi', 'success');
      log('AutoLint: kode bersih', 'success');
    } else {
      renderAnalysisItems(issues, summary);
      showToast('AutoLint: ' + errs + ' error · ' + warns + ' warning · ' + infos + ' info',
        errs > 0 ? 'error' : (warns > 0 ? 'warn' : 'info'), 3200);
      log('AutoLint: ' + errs + ' error, ' + warns + ' warn, ' + infos + ' info',
        errs > 0 ? 'error' : (warns > 0 ? 'warn' : 'info'));
    }
  });

  function cleanHtml(html) {
    var result = html;
    result = result.replace(/<!--(?!\[if)[\s\S]*?-->/g, '');
    result = result.replace(/[ \t]+$/gm, '');
    result = result.replace(/^[ \t]+$/gm, '');
    result = result.replace(/\n{3,}/g, '\n\n');
    result = result.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    result = result.trim();
    if (result) result += '\n';
    return result;
  }

  $('cleanBtn').addEventListener('click', function() {
    var code = toolsCodeArea.value;
    if (!code.trim()) { showToast('Kode masih kosong', 'warn'); return; }
    var before = code.length;
    var result = cleanHtml(code);
    toolsCodeArea.value = result;
    updateToolsStats();
    safeSet(STORAGE_TOOLS_CODE, result);
    var diff = before - result.length;
    showToast('🧹 Clean selesai · hemat ' + diff + ' karakter', 'success', 3000);
    log('Clean: hemat ' + diff + ' karakter', 'info');
    renderAnalysisItems([
      { type: 'ok', msg: 'Clean selesai.' },
      { type: 'info', msg: 'Ukuran: ' + before + ' → ' + result.length + ' karakter (-' + diff + ')' }
    ]);
  });

  function repeatIndent(n) {
    var s = '';
    for (var i = 0; i < n; i++) s += '  ';
    return s;
  }

  function beautifyHtml(html) {
    var output = '';
    var depth = 0;
    var voidTags = /^(area|base|br|col|embed|hr|img|input|link|meta|param|source|track|wbr)$/i;
    var preserveTags = /^(pre|textarea|script|style)$/i;

    var i = 0;
    var len = html.length;
    var current = '';
    var preserveDepth = 0;
    var preserveTag = '';

    while (i < len) {
      var ch = html[i];
      if (ch === '<') {
        if (current.trim() && preserveDepth === 0) {
          output += repeatIndent(depth) + current.trim() + '\n';
        } else if (preserveDepth > 0) {
          output += current;
        }
        current = '';

        var end = -1;
        var inStr = false;
        var strChar = '';
        for (var j = i; j < len; j++) {
          var c2 = html[j];
          if (inStr) {
            if (c2 === strChar) inStr = false;
          } else if (c2 === '"' || c2 === "'") {
            inStr = true; strChar = c2;
          } else if (c2 === '>') {
            end = j; break;
          }
        }
        if (end === -1) end = len - 1;

        var tagContent = html.slice(i, end + 1);
        var tagMatch = tagContent.match(/^<\/?([a-zA-Z][a-zA-Z0-9-]*)/);

        if (!tagMatch) {
          if (preserveDepth > 0) {
            output += tagContent;
          } else {
            output += repeatIndent(depth) + tagContent + '\n';
          }
        } else {
          var tagName = tagMatch[1].toLowerCase();
          var isClosing = tagContent.charAt(1) === '/';
          var isSelfClose = tagContent.charAt(tagContent.length - 2) === '/';

          if (preserveDepth > 0) {
            output += tagContent;
            if (isClosing && tagName === preserveTag) {
              preserveDepth--;
              preserveTag = '';
              if (preserveDepth === 0) output += '\n';
            }
          } else if (isClosing) {
            depth = Math.max(0, depth - 1);
            output += repeatIndent(depth) + tagContent + '\n';
          } else {
            output += repeatIndent(depth) + tagContent + '\n';
            if (!voidTags.test(tagName) && !isSelfClose) {
              if (preserveTags.test(tagName)) {
                preserveDepth = 1;
                preserveTag = tagName;
              } else {
                depth++;
              }
            }
          }
        }
        i = end + 1;
      } else {
        current += ch;
        i++;
      }
    }

    if (current.trim()) {
      output += repeatIndent(depth) + current.trim() + '\n';
    }
    return output.trim() + '\n';
  }

  $('beautifyBtn').addEventListener('click', function() {
    var code = toolsCodeArea.value;
    if (!code.trim()) { showToast('Kode masih kosong', 'warn'); return; }
    try {
      var result = beautifyHtml(code);
      toolsCodeArea.value = result;
      updateToolsStats();
      safeSet(STORAGE_TOOLS_CODE, result);
      showToast('✨ Beautify selesai', 'success');
      log('Beautify: ' + (result.split('\n').length) + ' baris', 'success');
      renderAnalysisItems([
        { type: 'ok', msg: 'Beautify selesai.' },
        { type: 'info', msg: 'Hasil: ' + result.split('\n').length + ' baris' }
      ]);
    } catch (e) {
      showToast('Beautify gagal: ' + e.message, 'error');
      log('Beautify error: ' + e.message, 'error');
    }
  });

  function minifyHtml(html) {
    var placeholders = [];
    var protected_ = html.replace(/<(pre|textarea|script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, function(m) {
      var idx = placeholders.length;
      placeholders.push(m);
      return '\u0001PH' + idx + '\u0001';
    });

    var minified = protected_
      .replace(/<!--(?!\[if)[\s\S]*?-->/g, '')
      .replace(/>\s+</g, '><')
      .replace(/\s{2,}/g, ' ')
      .trim();

    minified = minified.replace(/\u0001PH(\d+)\u0001/g, function(_, n) {
      return placeholders[parseInt(n, 10)];
    });

    return minified;
  }

  $('minifyBtn').addEventListener('click', function() {
    var code = toolsCodeArea.value;
    if (!code.trim()) { showToast('Kode masih kosong', 'warn'); return; }
    try {
      var before = code.length;
      var result = minifyHtml(code);
      toolsCodeArea.value = result;
      updateToolsStats();
      safeSet(STORAGE_TOOLS_CODE, result);
      var saved = before - result.length;
      var pct = before > 0 ? Math.round((saved / before) * 100) : 0;
      showToast('📦 Minify selesai · hemat ' + pct + '%', 'success', 3000);
      log('Minify: hemat ' + saved + ' char (' + pct + '%)', 'info');
      renderAnalysisItems([
        { type: 'ok', msg: 'Minify selesai.' },
        { type: 'info', msg: before + ' → ' + result.length + ' karakter (-' + saved + ', -' + pct + '%)' }
      ]);
    } catch (e) {
      showToast('Minify gagal: ' + e.message, 'error');
      log('Minify error: ' + e.message, 'error');
    }
  });

  $('statsBtn').addEventListener('click', function() {
    var code = toolsCodeArea.value || codeArea.value;
    if (!code.trim()) { showToast('Kode masih kosong', 'warn'); return; }

    var lines = code.split('\n').length;
    var chars = code.length;
    var bytes = 0;
    try { bytes = new Blob([code]).size; } catch (e) { bytes = chars; }

    var tagCount = (code.match(/<[a-zA-Z][^>]*>/g) || []).length;
    var commentCount = (code.match(/<!--[\s\S]*?-->/g) || []).length;
    var styleBlocks = (code.match(/<style\b[^>]*>[\s\S]*?<\/style>/gi) || []).length;
    var scriptBlocks = (code.match(/<script\b[^>]*>[\s\S]*?<\/script>/gi) || []).length;
    var imgCount = (code.match(/<img\b/gi) || []).length;
    var aCount = (code.match(/<a\b/gi) || []).length;

    var summary = '<div class="analysis-summary">' +
      '<span class="analysis-badge info">📊 ' + lines + ' baris</span>' +
      '<span class="analysis-badge info">' + chars + ' karakter</span>' +
      '<span class="analysis-badge info">' + formatSize(bytes) + '</span>' +
    '</div>';

    var items = [
      { type: 'info', msg: 'Total tag: ' + tagCount },
      { type: 'info', msg: 'Komentar HTML: ' + commentCount },
      { type: 'info', msg: 'Blok <style>: ' + styleBlocks },
      { type: 'info', msg: 'Blok <script>: ' + scriptBlocks },
      { type: 'info', msg: 'Tag <img>: ' + imgCount },
      { type: 'info', msg: 'Tag <a>: ' + aCount }
    ];

    renderAnalysisItems(items, summary);
    showToast('📊 Stats: ' + lines + ' baris · ' + formatSize(bytes), 'info', 3000);
  });

  $('resetToolsBtn').addEventListener('click', async function() {
    if (!codeArea.value.trim()) { showToast('Editor utama kosong', 'warn'); return; }
    if (!await appConfirm({message:'Muat ulang kode dari editor utama?\nPerubahan di kotak ini akan hilang.', okText:'Muat Ulang', danger:true})) return;
    toolsCodeArea.value = codeArea.value;
    updateToolsStats();
    safeSet(STORAGE_TOOLS_CODE, toolsCodeArea.value);
    renderAnalysisEmpty('Kode dimuat dari editor utama.');
    showToast('↺ Kode dimuat dari editor', 'success');
    log('Tools: kode direset dari editor utama', 'info');
  });

  $('loadFromEditorBtn').addEventListener('click', function() {
    if (!codeArea.value.trim()) { showToast('Editor utama kosong', 'warn'); return; }
    toolsCodeArea.value = codeArea.value;
    updateToolsStats();
    safeSet(STORAGE_TOOLS_CODE, toolsCodeArea.value);
    showToast('📥 Kode dimuat dari editor', 'success');
    log('Tools: kode dimuat dari editor utama', 'info');
  });

  $('pushToEditorBtn').addEventListener('click', async function() {
    if (!toolsCodeArea.value.trim()) { showToast('Kotak alat kosong', 'warn'); return; }
    if (!await appConfirm({message:'Kirim kode dari kotak alat ke editor utama?\nKode editor utama akan ditimpa.', okText:'Kirim', danger:true})) return;
    codeArea.value = toolsCodeArea.value;
    saveCode();
    updateStats();
    resetMatchNav();
    updateMatchInfo();
    pushHistoryImmediate();
    showToast('📤 Kode dikirim ke editor', 'success');
    log('Tools: kode dikirim ke editor utama', 'success');
  });

  $('pasteToolsBtn').addEventListener('click', function() {
    if (navigator.clipboard && navigator.clipboard.readText) {
      navigator.clipboard.readText().then(function(text) {
        if (!text) { showToast('Clipboard kosong', 'warn'); return; }
        toolsCodeArea.value = text;
        updateToolsStats();
        safeSet(STORAGE_TOOLS_CODE, text);
        showToast('Paste ' + text.length + ' karakter', 'success');
        log('Tools: paste ' + text.length + ' karakter', 'info');
      }).catch(function() {
        toolsCodeArea.focus();
        showToast('Clipboard diblokir — tekan lama di kotak', 'warn');
      });
    } else {
      toolsCodeArea.focus();
      showToast('Tekan lama di kotak → Paste', 'warn');
    }
  });

  $('clearToolsBtn').addEventListener('click', async function() {
    if (!toolsCodeArea.value) { showToast('Kotak alat sudah kosong', 'info'); return; }
    if (await appConfirm({message:'Hapus semua kode di kotak alat?', okText:'Hapus', danger:true})) {
      toolsCodeArea.value = '';
      updateToolsStats();
      safeRemove(STORAGE_TOOLS_CODE);
      renderAnalysisEmpty();
      showToast('Kotak alat dihapus', 'info');
      log('Tools: kode dihapus', 'info');
    }
  });

  $('copyToolsBtn').addEventListener('click', function() {
    var code = toolsCodeArea.value;
    if (!code) { showToast('Kotak alat kosong', 'warn'); return; }
    copyToClipboard(code, 'Kode alat dicopy (' + code.length + ' char)');
  });

  /* ============ PREVIEW POPUP ============ */
(function() {
  var btn = $('openPreviewBtn');
  var overlay = $('findPreview');
  var badge = $('findPreviewCount');
  if (!btn || !overlay) return;

  /* Sync angka & warna tombol dari badge preview */
  if (badge) {
    var sync = function() {
      var txt = badge.textContent || '—';
      var cls = (badge.className || '').replace(/find-preview-count\s*/, '').trim();
      btn.textContent = txt;
      btn.className = 'field-mini-btn preview-btn ' + cls;
    };
    sync();
    try {
      var mo = new MutationObserver(sync);
      mo.observe(badge, {
        childList: true,
        characterData: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['class']
      });
    } catch (e) {
      setInterval(sync, 500);
    }
  }
  btn.addEventListener('click', function() {
    overlay.classList.add('popup-open');
  });
  overlay.addEventListener('click', function(e) {
    if (e.target === overlay) {
      overlay.classList.remove('popup-open');
    }
  });
  document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape' && overlay.classList.contains('popup-open')) {
      overlay.classList.remove('popup-open');
    }
  });
})();

/* ============ BATCH REPLACE ============ */
var batchModal = $('batchModal');
var batchModalBackdrop = $('batchModalBackdrop');
var batchModalClose = $('batchModalClose');
var batchInput = $('batchInput');
var batchStatus = $('batchStatus');
var batchApplyBtn = $('batchApplyBtn');
var batchClearBtn = $('batchClearBtn');
var batchPreviewBtn = $('batchPreviewBtn');
var batchBtn = $('batchBtn');
var batchPasteBtn = $('batchPasteBtn');

function findAnchor(text, needle) {
  if (!needle) return null;
  var idx = text.indexOf(needle);
  if (idx !== -1) return { index: idx, length: needle.length, variant: 'exact' };
  var v2 = needle.replace(/^[ \t]+/, '');
  if (v2 && v2 !== needle) {
    var i2 = text.indexOf(v2);
    if (i2 !== -1 && text.indexOf(v2, i2 + 1) === -1) {
      return { index: i2, length: v2.length, variant: 'trimStart' };
    }
  }
  var v3 = needle.replace(/^[ \t]+/gm, '');
  if (v3 && v3 !== needle && v3 !== v2) {
    var i3 = text.indexOf(v3);
    if (i3 !== -1 && text.indexOf(v3, i3 + 1) === -1) {
      return { index: i3, length: v3.length, variant: 'trimAll' };
    }
  }
  return null;
}

function parseBatchPairs(input) {
  if (!input || !input.trim()) return [];
  var pairs = [];
  var lines = input.replace(/\r\n?/g, '\n').split('\n');
  var current = null;
  var mode = null;
  var buf = [];

  function flush() {
    if (!current) { buf = []; return; }
    var text = buf.join('\n').replace(/^\n+|\n+$/g, '');
    if (mode === 'find') current.find = text;
    else if (mode === 'replace') current.replace = text;
    buf = [];
  }
  function pushCurrent() {
    flush();
    if (current && (typeof current.find === 'string' || typeof current.replace === 'string')) {
      pairs.push(current);
    }
    current = null;
    mode = null;
    buf = [];
  }

  for (var i = 0; i < lines.length; i++) {
    var line = lines[i];
line = line.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
line = line.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&#x27;/g, "'");
line = line.replace(/≤/g, '<=').replace(/≥/g, '>=');
line = line.replace(/[“”]/g, '"').replace(/[‘’]/g, "'");
line = line.replace(/\u00A0/g, ' ');
lines[i] = line;
var rawTrimmed = line.trim();
if (/^-{3,}\s*$/.test(rawTrimmed)) { pushCurrent(); continue; }
var trimmed = line.trim()
  .replace(/^[-*•>\s]+/, '')
  .replace(/^[`*_]+/, '')
  .replace(/[`*_\s]+$/, '')
  .trim();

    if (/^CARI\s*:\s*$/i.test(trimmed)) {
      pushCurrent();
      current = {};
      mode = 'find';
      continue;
    }
    if (/^GANTI\s+DENGAN\s*:\s*$/i.test(trimmed) || /^GANTI\s*:\s*$/i.test(trimmed)) {
      flush();
      mode = 'replace';
      continue;
    }
    if (/^#{1,6}\s/.test(trimmed)) { pushCurrent(); continue; }
    if (/^(Fungsi|Lokasi|Catatan\s+penting|Catatan|Note|Notes)\s*:/i.test(trimmed)) {
      pushCurrent();
      continue;
    }
    if (mode) buf.push(line);
  }
  pushCurrent();
  return pairs;
}

function updateBatchStatus(text, type) {
  if (!batchStatus) return;
  batchStatus.textContent = text;
  batchStatus.className = 'find-modal-counter ' + (type || 'empty');
}

function previewBatch() {
  if (!batchInput) return;
  var raw = batchInput.value;
  if (!raw.trim()) { updateBatchStatus('Kosong — paste dulu hasil AI-nya', 'empty'); return; }
  var pairs = parseBatchPairs(raw);
  if (pairs.length === 0) { updateBatchStatus('❌ Tidak ada blok CARI/GANTI', 'error'); return; }
  var simText = codeArea.value;
var complete = 0, found = 0, notFound = 0, incomplete = 0;
var detailItems = [];
for (var i = 0; i < pairs.length; i++) {
  var p = pairs[i];
  var hasFind = (typeof p.find === 'string' && p.find.length > 0);
  var hasReplace = (typeof p.replace === 'string');
  var status, snippet;
  if (hasFind && hasReplace) {
    complete++;
    var _m = findAnchor(simText, p.find);
    if (_m) {
      found++;
      status = 'ok';
      simText = simText.slice(0, _m.index) + p.replace + simText.slice(_m.index + _m.length);
    } else {
      notFound++;
      status = 'miss';
    }
    snippet = p.find;
  } else {
    incomplete++;
    status = 'bad';
    snippet = hasFind ? p.find : (hasReplace ? '(CARI kosong)' : '(kosong)');
  }
  if (snippet.length > 60) snippet = snippet.slice(0, 57) + '...';
  snippet = snippet.replace(/\n/g, '⏎');
  detailItems.push({ n: i + 1, status: status, snippet: snippet });
}
  var msg = '📋 ' + pairs.length + ' blok · ' + complete + ' lengkap · ' + found + ' cocok';
  if (notFound > 0) msg += ' · ' + notFound + ' tidak ketemu';
    if (incomplete > 0) msg += ' · ' + incomplete + ' tidak lengkap';
  updateBatchStatus(msg, complete > 0 && found > 0 ? 'empty' : 'error');

  var detailEl = $('batchDetail');
  if (detailEl) {
    var icons = { ok: '✓', miss: '✕', bad: '!' };
    var colors = { ok: 'var(--success)', miss: 'var(--danger)', bad: 'var(--warn)' };
    var dHtml = '';
    for (var k = 0; k < detailItems.length; k++) {
      var it = detailItems[k];
      dHtml += '<div style="display:flex;gap:8px;align-items:flex-start;padding:5px 8px;border-radius:6px;font-family:\'JetBrains Mono\',Consolas,monospace;font-size:11px;line-height:1.4;margin-bottom:2px;background:var(--panel-2)">' +
        '<span style="flex-shrink:0;font-size:12px">' + icons[it.status] + '</span>' +
        '<span style="flex-shrink:0;font-weight:700;color:var(--muted);min-width:20px">#' + it.n + '</span>' +
        '<span style="flex:1;min-width:0;word-break:break-all;color:' + colors[it.status] + '">' + escapeHtml(it.snippet) + '</span>' +
      '</div>';
    }
    detailEl.innerHTML = dHtml;
    detailEl.style.display = 'block';
  }
}

async function applyBatch() {
  if (!batchInput) return;
  var raw = batchInput.value;
  if (!raw.trim()) { showToast('Paste dulu hasil AI-nya', 'warn'); return; }
  var pairs = parseBatchPairs(raw);
  if (pairs.length === 0) { showToast('Tidak ada blok CARI/GANTI', 'warn'); updateBatchStatus('❌ Tidak ada blok', 'error'); return; }

  var valid = [];
  var invalid = 0;
  for (var i = 0; i < pairs.length; i++) {
    var p = pairs[i];
    if (typeof p.find === 'string' && p.find.length > 0 && typeof p.replace === 'string') valid.push(p);
    else invalid++;
  }
  if (valid.length === 0) { showToast('Semua blok tidak lengkap', 'error'); updateBatchStatus('❌ Semua blok tidak lengkap', 'error'); return; }

  var confirmMsg = 'Terapkan ' + valid.length + ' perubahan ke kode?';
  if (invalid > 0) confirmMsg += '\n\n⚠️ ' + invalid + ' blok dilewati (tidak lengkap)';
  if (!await appConfirm({message:confirmMsg, okText:'Terapkan', danger:true})) return;

  if (batchApplyBtn) batchApplyBtn.disabled = true;
  var applied = 0;
  var notFound = 0;
  var totalValid = valid.length;
  for (var q = 0; q < totalValid; q++) {
    var p = valid[q];
    var text = codeArea.value;
    var _m = findAnchor(text, p.find);
    if (_m) {
      codeArea.value = text.slice(0, _m.index) + p.replace + text.slice(_m.index + _m.length);
      applied++;
      log('Batch #' + (q + 1) + ': ✓ diterapkan', 'success');
    } else {
      notFound++;
      log('Batch #' + (q + 1) + ': ❌ tidak ketemu', 'warn');
    }
  }
  if (batchApplyBtn) batchApplyBtn.disabled = false;
  afterCodeChange();
  updateMatchInfo();
  var _msg = '✅ ' + applied + '/' + totalValid + ' diterapkan';
  if (notFound > 0) _msg += ' · ' + notFound + ' tidak ketemu';
  if (invalid > 0) _msg += ' · ' + invalid + ' dilewati';
  updateBatchStatus(_msg, applied > 0 ? 'empty' : 'error');
  showToast('Batch selesai: ' + applied + '/' + totalValid + ' berhasil', applied > 0 ? 'success' : 'error', 3500);
  log('Batch Replace: ' + applied + '/' + totalValid + ' diterapkan', applied > 0 ? 'success' : 'error');
}

function openBatchModal() {
  if (!batchModal) return;
  batchModal.hidden = false;
  if (!batchInput.value.trim()) updateBatchStatus('Paste hasil AI di atas → tap Cek atau Terapkan', 'empty');
}
function closeBatchModal() {
  if (!batchModal) return;
  batchModal.hidden = true;
}

if (batchBtn) batchBtn.addEventListener('click', openBatchModal);
if (batchModalClose) batchModalClose.addEventListener('click', closeBatchModal);
if (batchModalBackdrop) batchModalBackdrop.addEventListener('click', closeBatchModal);
if (batchPreviewBtn) batchPreviewBtn.addEventListener('click', previewBatch);
if (batchApplyBtn) batchApplyBtn.addEventListener('click', applyBatch);
if (batchPasteBtn) batchPasteBtn.addEventListener('click', function() {
  if (navigator.clipboard && navigator.clipboard.readText) {
    navigator.clipboard.readText().then(function(text) {
      if (!text) { showToast('Clipboard kosong', 'warn'); return; }
      batchInput.value = text;
      previewBatch();
      showToast('Paste ' + text.length + ' karakter', 'success');
      log('Batch: paste ' + text.length + ' karakter', 'info');
    }).catch(function() {
      batchInput.focus();
      showToast('Clipboard diblokir — tekan lama di kotak, lalu Paste manual', 'warn');
    });
  } else {
    batchInput.focus();
    showToast('Tekan lama di kotak → Paste manual', 'warn');
  }
});
if (batchClearBtn) batchClearBtn.addEventListener('click', function() {
  if (!batchInput.value) { showToast('Sudah kosong', 'info'); return; }
  batchInput.value = '';
updateBatchStatus('—', 'empty');
var detailEl = $('batchDetail');
if (detailEl) { detailEl.innerHTML = ''; detailEl.style.display = 'none'; }
batchInput.focus();
});

/* ============ NAV BATCH REPLACE (tiru fungsi batch modal) ============ */
(function(){
  var navInput = $('navBatchInput');
  var navStatus = $('navBatchStatus');
  var navDetail = $('navBatchDetail');
  var navApply = $('navBatchApplyBtn');
  var navClear = $('navBatchClearBtn');
  var navPreview = $('navBatchPreviewBtn');
  var navPaste = $('navBatchPasteBtn');

  if (!navInput) return;

  function navUpdateStatus(txt, type){
    if (!navStatus) return;
    navStatus.textContent = txt;
    navStatus.className = 'br-status ' + (type || 'empty');
  }

  function navPreviewFn(){
    if (!navInput) return;
    var raw = navInput.value;
    if (!raw.trim()) { navUpdateStatus('Kosong — paste dulu hasil AI-nya', 'empty'); if (navDetail) { navDetail.innerHTML = ''; navDetail.style.display = 'none'; navDetail.classList.remove('show'); } return; }
    var pairs = parseBatchPairs(raw);
    if (pairs.length === 0) { navUpdateStatus('❌ Tidak ada blok CARI/GANTI', 'error'); return; }
    var simText = codeArea.value;
    var complete = 0, found = 0, notFound = 0, incomplete = 0;
    var detailItems = [];
    for (var i = 0; i < pairs.length; i++) {
      var p = pairs[i];
      var hasFind = (typeof p.find === 'string' && p.find.length > 0);
      var hasReplace = (typeof p.replace === 'string');
      var status, snippet;
      if (hasFind && hasReplace) {
        complete++;
        var _m = findAnchor(simText, p.find);
        if (_m) {
          found++;
          status = 'ok';
          simText = simText.slice(0, _m.index) + p.replace + simText.slice(_m.index + _m.length);
        } else {
          notFound++;
          status = 'miss';
        }
        snippet = p.find;
      } else {
        incomplete++;
        status = 'bad';
        snippet = hasFind ? p.find : (hasReplace ? '(CARI kosong)' : '(kosong)');
      }
      if (snippet.length > 60) snippet = snippet.slice(0, 57) + '...';
      snippet = snippet.replace(/\n/g, '⏎');
      detailItems.push({ n: i + 1, status: status, snippet: snippet });
    }
    var msg = '📋 ' + pairs.length + ' blok · ' + complete + ' lengkap · ' + found + ' cocok';
    if (notFound > 0) msg += ' · ' + notFound + ' tidak ketemu';
    if (incomplete > 0) msg += ' · ' + incomplete + ' tidak lengkap';
    navUpdateStatus(msg, complete > 0 && found > 0 ? 'empty' : 'error');
    if (navDetail) {
      var icons = { ok: '✓', miss: '✕', bad: '!' };
      var colors = { ok: 'var(--success)', miss: 'var(--danger)', bad: 'var(--warn)' };
      var dHtml = '';
      for (var k = 0; k < detailItems.length; k++) {
        var it = detailItems[k];
        dHtml += '<div style="display:flex;gap:8px;align-items:flex-start;padding:5px 8px;border-radius:6px;font-family:\'JetBrains Mono\',Consolas,monospace;font-size:11px;line-height:1.4;margin-bottom:2px;background:var(--panel-2)">' +
          '<span style="flex-shrink:0;font-size:12px">' + icons[it.status] + '</span>' +
          '<span style="flex-shrink:0;font-weight:700;color:var(--muted);min-width:20px">#' + it.n + '</span>' +
          '<span style="flex:1;min-width:0;word-break:break-all;color:' + colors[it.status] + '">' + escapeHtml(it.snippet) + '</span>' +
        '</div>';
      }
      navDetail.innerHTML = dHtml;
      navDetail.style.display = 'block';
      navDetail.classList.add('show');
    }
  }

  async function navApplyFn(){
    if (!navInput) return;
    var raw = navInput.value;
    if (!raw.trim()) { showToast('Paste dulu hasil AI-nya', 'warn'); return; }
    var pairs = parseBatchPairs(raw);
    if (pairs.length === 0) { showToast('Tidak ada blok CARI/GANTI', 'warn'); navUpdateStatus('❌ Tidak ada blok', 'error'); return; }
    var valid = [];
    var invalid = 0;
    for (var i = 0; i < pairs.length; i++) {
      var p = pairs[i];
      if (typeof p.find === 'string' && p.find.length > 0 && typeof p.replace === 'string') valid.push(p);
      else invalid++;
    }
    if (valid.length === 0) { showToast('Semua blok tidak lengkap', 'error'); navUpdateStatus('❌ Semua blok tidak lengkap', 'error'); return; }
    var confirmMsg = 'Terapkan ' + valid.length + ' perubahan ke kode?';
    if (invalid > 0) confirmMsg += '\n\n⚠️ ' + invalid + ' blok dilewati (tidak lengkap)';
    if (!await appConfirm({message:confirmMsg, okText:'Terapkan', danger:true})) return;
    if (navApply) navApply.disabled = true;
    var applied = 0;
    var notFound = 0;
    var totalValid = valid.length;
    for (var q = 0; q < totalValid; q++) {
      var p = valid[q];
      var text = codeArea.value;
      var _m = findAnchor(text, p.find);
      if (_m) {
        codeArea.value = text.slice(0, _m.index) + p.replace + text.slice(_m.index + _m.length);
        applied++;
        log('Batch #' + (q + 1) + ': ✓ diterapkan (nav)', 'success');
      } else {
        notFound++;
        log('Batch #' + (q + 1) + ': ❌ tidak ketemu (nav)', 'warn');
      }
    }
    if (navApply) navApply.disabled = false;
    afterCodeChange();
    updateMatchInfo();
    var _msg = '✅ ' + applied + '/' + totalValid + ' diterapkan';
    if (notFound > 0) _msg += ' · ' + notFound + ' tidak ketemu';
    if (invalid > 0) _msg += ' · ' + invalid + ' dilewati';
    navUpdateStatus(_msg, applied > 0 ? 'empty' : 'error');
    showToast('Batch selesai: ' + applied + '/' + totalValid + ' berhasil', applied > 0 ? 'success' : 'error', 3500);
    log('Batch Replace (nav): ' + applied + '/' + totalValid + ' diterapkan', applied > 0 ? 'success' : 'error');
    navPreviewFn();
  }

  if(navPreview) navPreview.addEventListener('click', navPreviewFn);
  if(navApply) navApply.addEventListener('click', navApplyFn);
  if(navPaste) navPaste.addEventListener('click', function(){
    if(navigator.clipboard && navigator.clipboard.readText){
      navigator.clipboard.readText().then(function(t){
        if(!t){ showToast('Clipboard kosong','warn'); return; }
        navInput.value=t; navInput.focus(); navPreviewFn(); showToast('Paste '+t.length+' karakter','success');
      }).catch(function(){ navInput.focus(); showToast('Clipboard diblokir — tekan lama lalu Paste manual','warn'); });
    } else { navInput.focus(); showToast('Tekan lama di kotak → Paste manual','warn'); }
  });
  if(navClear) navClear.addEventListener('click', function(){
    if(!navInput.value){ showToast('Sudah kosong','info'); return; }
    navInput.value=''; navUpdateStatus('—','empty'); if(navDetail){ navDetail.innerHTML=''; navDetail.classList.remove('show'); navDetail.style.display='none'; } navInput.focus();
  });
  navInput.addEventListener('input', function(){ clearTimeout(navInput._t); navInput._t=setTimeout(navPreviewFn, 600); });
})();

  /* ============ INIT ============ */
renderLog();
  updateFullscreenIcon();
  resetHistory();
  setSaveStatus('saved');
  updateMatchInfo();
  renderAnalysisEmpty();
  (function initConsolePref() {
    var s = null;
    try { s = localStorage.getItem('hp_console_on'); } catch(e){}
    setConsoleOn(s === '1');
  })();
  /* ============ MINI LIVE PREVIEW - FINAL v5 ANTI BOCOR ============ */
  (function() {
    var floatWin = document.getElementById('miniLiveFloat');
    var header = document.getElementById('mlHeader');
    var closeBtn = document.getElementById('mlCloseBtn');
    var frame = document.getElementById('miniLiveFrame');
    var saveBtn = document.getElementById('saveHtmlBtn');
    var bodyEl = document.getElementById('mlBody');
    var viewportEl = document.getElementById('mlViewport');
    var zoomInBtn = document.getElementById('mlZoomInBtn');
    var zoomOutBtn = document.getElementById('mlZoomOutBtn');
    if (!floatWin || !saveBtn) return;
    var isOpen = false;
    var zoom = 1;
    function applyZoom() {
      if (!viewportEl) return;
      viewportEl.style.zoom = zoom;
      viewportEl.style.transform = 'none';
      viewportEl.style.transformOrigin = 'top left';
    }
    function updatePreview() {
      if (!isOpen || !frame) return;
      var code = (typeof codeArea !== 'undefined' ? codeArea.value : '').trim();
      var empty = '<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=390,initial-scale=1"><style>html,body{margin:0;padding:0;width:390px;overflow-x:hidden;box-sizing:border-box} body{padding:20px;background:#0f1117;color:#f1f5f9;min-height:100vh;display:flex;align-items:center;justify-content:center;text-align:center;font-family:sans-serif} *{max-width:100%;box-sizing:border-box;word-wrap:break-word;overflow-wrap:break-word}</style></head><body><div><div style="font-size:36px">⚡</div><div style="font-weight:700;color:#00FF88">Live Preview Siap</div><div style="font-size:12px;color:#a8b0c2;margin-top:6px">Ketik HTML di sini<br>Bisa scroll naik turun</div></div></body></html>';
      var htmlCode = code ? code : empty;
      try {
        // ANTI BOCOR INJECTION - paksa semua konten tidak melebihi 390px
        var lock = '<style>' +
          'html, body { width: 390px !important; max-width: 390px !important; margin: 0 !important; padding: 0 !important; box-sizing: border-box !important; min-height: 0 !important; height: auto !important; }' +
          'body { padding: 12px !important; }' +
          '*, *::before, *::after { box-sizing: border-box !important; }' +
          'img, video, iframe, table, pre, code { max-width: 100% !important; }' +
          'pre, code { white-space: pre-wrap !important; word-break: break-all !important; }' +
          '[style*="position:fixed"], [style*="position: fixed"] { position: absolute !important; }' +
          '' +
          '::-webkit-scrollbar { display: none !important; width: 0 !important; height: 0 !important; }' +
          '</style>' +
          '<meta name="viewport" content="width=390,initial-scale=1">';
        var _headPos = htmlCode.lastIndexOf('</head>');
        if (_headPos !== -1) {
          htmlCode = htmlCode.slice(0, _headPos) + lock + htmlCode.slice(_headPos);
        } else {
          var _openHead = htmlCode.lastIndexOf('<head>');
          if (_openHead !== -1) {
            htmlCode = htmlCode.slice(0, _openHead + 6) + lock + htmlCode.slice(_openHead + 6);
          } else {
            htmlCode = lock + htmlCode;
          }
        }
      } catch(e) {}
      try {
        var autoH = '<script>(function(){' +
          'function measure(){try{' +
          'var b=document.body;if(!b)return 100;' +
          'var r=b.getBoundingClientRect();' +
          'var h=Math.ceil(r.height);' +
          'var last=b.lastElementChild;' +
          'if(last){var lr=last.getBoundingClientRect();' +
          'var lb=Math.ceil(lr.bottom - r.top);' +
          'if(lb>h)h=lb;}' +
          'return Math.max(h,100);' +
          '}catch(err){return 100;}}' +
          'function send(){try{parent.postMessage({type:"mlFrameHeight",h:Math.round(measure())},"*");}catch(e){}}' +
          'window.addEventListener("load",send);' +
          'window.addEventListener("resize",send);' +
          'if(window.MutationObserver){try{new MutationObserver(send).observe(document.documentElement,{childList:true,subtree:true,attributes:true});}catch(e){}}' +
          'setTimeout(send,60);' +
          'setTimeout(send,150);' +
          'setTimeout(send,350);' +
          'setTimeout(send,700);' +
          'setTimeout(send,1200);' +
          'setTimeout(send,2000);' +
          'setInterval(send,1500);' +
          'send();' +
          '})();<\/script>';
        var _bodyPos = htmlCode.lastIndexOf('</body>');
        if (_bodyPos !== -1) {
          htmlCode = htmlCode.slice(0, _bodyPos) + autoH + htmlCode.slice(_bodyPos);
        } else {
          htmlCode = htmlCode + autoH;
        }
      } catch(e) {}
      frame.srcdoc = htmlCode;
    }
    window._mlUpdate = updatePreview;
    saveBtn.addEventListener('click', function(e) {
      e.preventDefault();
      isOpen = !isOpen;
      if (isOpen) {
        floatWin.classList.add('show');
        updatePreview();
        if (bodyEl) bodyEl.scrollTop = 0;
        if (typeof showToast === 'function') showToast('Live Preview dibuka', 'info');
      } else {
        floatWin.classList.remove('show');
      }
    });
    if (closeBtn) closeBtn.addEventListener('click', function() { isOpen = false; floatWin.classList.remove('show'); });
    if (zoomInBtn) zoomInBtn.addEventListener('click', function(e) { e.stopPropagation(); zoom = Math.round(Math.min(2, zoom + 0.1) * 10) / 10; applyZoom(); });
    if (zoomOutBtn) zoomOutBtn.addEventListener('click', function(e) { e.stopPropagation(); zoom = Math.round(Math.max(0.3, zoom - 0.1) * 10) / 10; applyZoom(); });
    if (typeof codeArea !== 'undefined' && codeArea) {
      codeArea.addEventListener('input', function() {
        if (isOpen) { clearTimeout(window._mlTimer); window._mlTimer = setTimeout(updatePreview, 300); }
      });
    }
    var dragging = false, sx, sy, ix, iy;
    function clampNum(v, a, b) { return v < a ? a : (v > b ? b : v); }
    function clampPos(left, top) {
      var m = 8;
      var w = floatWin.offsetWidth || 340;
      var h = floatWin.offsetHeight || 440;
      var maxL = Math.max(m, window.innerWidth - w - m);
      var maxT = Math.max(m, window.innerHeight - h - m);
      return { left: clampNum(left, m, maxL), top: clampNum(top, m, maxT) };
    }
    function dStart(e) {
      var t = e.target; if (t.closest && t.closest('button')) return;
      var _cx = (e.clientX != null) ? e.clientX : (e.touches && e.touches[0] ? e.touches[0].clientX : null);
      var _cy = (e.clientY != null) ? e.clientY : (e.touches && e.touches[0] ? e.touches[0].clientY : null);
      if (_cx == null || _cy == null) return;
      dragging = true;
      var cx = _cx, cy = _cy;
      sx = cx; sy = cy;
      var r = floatWin.getBoundingClientRect(); ix = r.left; iy = r.top;
      floatWin.style.left = ix + 'px'; floatWin.style.top = iy + 'px';
      floatWin.style.right = 'auto'; floatWin.style.bottom = 'auto';
      floatWin.style.transition = 'none';
      document.addEventListener('mousemove', dMove);
      document.addEventListener('touchmove', dMove, {passive:false});
      document.addEventListener('mouseup', dEnd);
      document.addEventListener('touchend', dEnd);
      document.addEventListener('touchcancel', dEnd);
      if (header) header.style.cursor = 'grabbing';
      e.preventDefault();
    }
    function dMove(e) {
      if (!dragging) return;
      if (e.cancelable) e.preventDefault();
      var cx = (e.clientX != null) ? e.clientX : (e.touches && e.touches[0] ? e.touches[0].clientX : null);
      var cy = (e.clientY != null) ? e.clientY : (e.touches && e.touches[0] ? e.touches[0].clientY : null);
      if (cx == null || cy == null) return;
      var _p = clampPos(ix + cx - sx, iy + cy - sy);
      floatWin.style.left = _p.left + 'px';
      floatWin.style.top = _p.top + 'px';
    }
    function dEnd() {
      dragging = false;
      document.removeEventListener('mousemove', dMove);
      document.removeEventListener('touchmove', dMove);
      document.removeEventListener('mouseup', dEnd);
      document.removeEventListener('touchend', dEnd);
      document.removeEventListener('touchcancel', dEnd);
      floatWin.style.transition = '';
      if (header) header.style.cursor = 'grab';
    }
    if (header) { header.addEventListener('mousedown', dStart); header.addEventListener('touchstart', dStart, {passive:false}); }
    /* Disabled: pakai fixed height 1400px dari CSS */
    window.addEventListener('message', function(ev) {
      if (!ev.data || ev.data.type !== 'mlFrameHeight') return;
      /* no-op: tinggi iframe & viewport fixed dari CSS */
    });
    window.addEventListener('resize', function() {
      if (!floatWin.classList.contains('show')) return;
      var _r = floatWin.getBoundingClientRect();
      var _p = clampPos(_r.left, _r.top);
      if (_r.left !== _p.left || _r.top !== _p.top) {
        floatWin.style.left = _p.left + 'px';
        floatWin.style.top = _p.top + 'px';
        floatWin.style.right = 'auto';
        floatWin.style.bottom = 'auto';
      }
    });
  })();

  switchTab('home');

/* Reorder tab Find: Cari → Opsi → Ganti → Aksi → Info → Nav → Pratinjau → Footer */
(function() {
  var panel = document.getElementById('panel-find');
  if (!panel) return;
  var fg = panel.querySelectorAll('.field-group');
  var chips = panel.querySelector('.opt-chips');
  var actions = panel.querySelector('.find-actions');
  var info = panel.querySelector('.match-info');
  var nav = panel.querySelector('.match-nav');
  var preview = panel.querySelector('.find-preview');
  var footer = panel.querySelector('.find-footer');
  if (!fg[0] || !chips || !fg[1] || !actions || !info || !nav || !preview || !footer) return;
  while (panel.firstChild) panel.removeChild(panel.firstChild);
panel.appendChild(info);
panel.appendChild(nav);
panel.appendChild(fg[0]);
panel.appendChild(chips);
panel.appendChild(fg[1]);
panel.appendChild(actions);
panel.appendChild(preview);
panel.appendChild(footer);

var navPrev = document.getElementById('matchPrevBtn');
var navNext = document.getElementById('matchNextBtn');
var rowWrap = document.createElement('div');
rowWrap.className = 'match-info-row';
info.parentNode.insertBefore(rowWrap, info);
rowWrap.appendChild(navPrev);
rowWrap.appendChild(info);
rowWrap.appendChild(document.getElementById('matchCounter'));
rowWrap.appendChild(navNext);
nav.remove();
})();

  /* ============ VAULT — IndexedDB (nodes / blobs / revs) ============ */
  (function () {
    var DB = null, N = [], cwd = 'root', view = 'all', q = '';
    var act = safeGet('hp_vault_active', ''), lastSaved = null, lastSnap = 0, busy = false;
    var MAXREV = 20;
    var vt = $('vtList');
    function uid() { return 'v' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
    function fmt(t) { return new Date(t).toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }); }
    function open() {
      return new Promise(function (ok, no) {
        if (!window.indexedDB) return no(new Error('IndexedDB tidak tersedia'));
        var r = indexedDB.open('hp_vault_db', 1);
        r.onupgradeneeded = function () {
          var d = r.result; d.createObjectStore('nodes', { keyPath: 'id' }); d.createObjectStore('blobs', { keyPath: 'id' });
          d.createObjectStore('revs', { keyPath: 'rid', autoIncrement: true }).createIndex('fid', 'fid');
        };
        r.onsuccess = function () { DB = r.result; ok(); };
        r.onerror = function () { no(r.error); };
      });
    }
    function tx(stores, mode, fn) {
      return new Promise(function (ok, no) {
        var t = DB.transaction(stores, mode), req = fn(t);
        t.oncomplete = function () { ok(req && req.result !== undefined ? req.result : undefined); };
        t.onerror = t.onabort = function () { no(t.error); };
      });
    }
    function all(s) { return tx(s, 'readonly', function (t) { return t.objectStore(s).getAll(); }); }
    function get(s, id) { return tx(s, 'readonly', function (t) { return t.objectStore(s).get(id); }); }
    function put(s, o) { return tx(s, 'readwrite', function (t) { return t.objectStore(s).put(o); }); }
    function revsOf(id) { return tx('revs', 'readonly', function (t) { return t.objectStore('revs').index('fid').getAll(id); }); }
    async function reload() { N = await all('nodes'); }
    function node(id) { for (var i = 0; i < N.length; i++) if (N[i].id === id) return N[i]; return null; }
    function kids(id, del) { return N.filter(function (n) { return n.parent === id && !!n.del === !!del; }); }
    function path(id) { var p = []; while (id && id !== 'root') { var n = node(id); if (!n) break; p.unshift(n.name); id = n.parent; } return '/' + p.join('/'); }
    function desc(id) { var out = [id]; kids(id, false).concat(kids(id, true)).forEach(function (k) { out = out.concat(desc(k.id)); }); return out; }
    function uniq(parent, name, skip) {
      var base = name, ext = '', m = name.match(/^(.*)(\.[^.]+)$/); if (m) { base = m[1]; ext = m[2]; }
      var nm = name, i = 2;
      while (N.some(function (n) { return n.parent === parent && !n.del && n.id !== skip && n.name.toLowerCase() === nm.toLowerCase(); })) nm = base + ' (' + (i++) + ')' + ext;
      return nm;
    }
    function fixName(n) { n = (n || '').replace(/[\\\/:*?"<>|]/g, '-').trim(); return n; }
    function htmlName(n) { return /\.[a-z0-9]{1,5}$/i.test(n) ? n : n + '.html'; }

    async function snap(id, content, force) {
      var rs = await revsOf(id);
      if (rs.length && rs[rs.length - 1].content === content) return;
      await put('revs', { fid: id, content: content, at: Date.now(), size: content.length });
      rs = await revsOf(id);
      while (rs.length > MAXREV) { var old = rs.shift(); await tx('revs', 'readwrite', function (t) { return t.objectStore('revs').delete(old.rid); }); }
      lastSnap = Date.now();
    }
    async function write(n, content, withSnap) {
      n.size = content.length; n.updated = Date.now();
      await put('blobs', { id: n.id, content: content }); await put('nodes', n);
      if (withSnap) await snap(n.id, content);
    }
    async function create(parent, name, content) {
      var n = { id: uid(), type: 'file', name: uniq(parent, name), parent: parent, size: 0, created: Date.now(), updated: Date.now(), fav: false, del: false };
      await write(n, content, true); N.push(n); return n;
    }
    function link(n) {
      act = n ? n.id : ''; lastSaved = n ? codeArea.value : null;
      if (n) safeSet('hp_vault_active', act); else safeRemove('hp_vault_active');
      paintActive();
    }
    function paintActive() {
      var n = act ? node(act) : null, el = $('vtActive');
      if (n && !n.del) el.innerHTML = '🔗 Terhubung: <b>' + escapeHtml(path(n.id)) + '</b><br>Tersimpan ' + fmt(n.updated) + ' · ' + formatSize(n.size) +
        ' <span class="vt-x" id="vtUnlink">Lepas</span>';
      else { if (act && N.length) link(null); el.innerHTML = 'Belum terhubung ke file Vault.<br>Tap <b>Simpan ke Vault</b> untuk membuat file.'; }
      var b = $('vtBadge'); if (b) b.hidden = !(n && !n.del);
      var u = $('vtUnlink'); if (u) u.onclick = function () { link(null); showToast('Tautan Vault dilepas', 'info'); render(); };
    }

    async function saveActive(silent) {
      var n = act ? node(act) : null;
      if (!n || n.del) return saveAs();
      var c = codeArea.value; if (!c.trim()) { showToast('Belum ada kode untuk disimpan', 'warn'); return; }
      await write(n, c, !silent || Date.now() - lastSnap > 300000);
      lastSaved = c; paintActive(); render();
      if (!silent) { showToast('Tersimpan di Vault: ' + n.name, 'success'); log('Vault: simpan "' + path(n.id) + '" (' + formatSize(n.size) + ')', 'success'); }
    }
    async function saveAs() {
      var c = codeArea.value; if (!c.trim()) { showToast('Belum ada kode untuk disimpan', 'warn'); return; }
      var tm = c.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      var raw = (tm && tm[1]) ? tm[1] : '';
      if (!raw.trim()) { var hm = c.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i); raw = (hm && hm[1]) ? hm[1] : ''; }
      raw = raw.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      var cleanedRaw = raw ? fixName(raw.toLowerCase().replace(/[^a-z0-9\s_-]+/g, '').trim().replace(/\s+/g, '-').replace(/-+/g, '-').slice(0, 50)).replace(/\.html$/i, '').trim() : '';
      var det = cleanedRaw ? htmlName(cleanedRaw) : '';
      var tPar = cwd || rootId();
      var isTaken = function (fn) {
        var low = fn.toLowerCase();
        return N.some(function (x) { return x.type === 'file' && !x.del && (x.parent || rootId()) === tPar && x.name.toLowerCase() === low; });
      };
      var dup = det && isTaken(det);
      var nm;
      if (det && !dup) {
        nm = det;
      } else {
        var base = det ? det.replace(/\.html$/i, '') : '';
        var sug = '';
        if (base) {
          var idx = 2;
          while (isTaken(base + '-' + idx + '.html') && idx < 100) idx++;
          sug = base + '-' + idx + '.html';
        }
        var defNm = sug || det || currentFilename || ('playground-' + makeTimestamp() + '.html');
        var msg = dup ? 'Nama "' + det + '" sudah ada di ' + path(cwd) + '.\nNama file baru:' : 'Nama tidak terdeteksi di ' + path(cwd) + '\nNama file:';
        var curMsg = msg;
        var curDef = defNm;
        while (true) {
          var rawIn = prompt(curMsg, curDef);
          if (rawIn === null) return;
          var cleanIn = fixName(rawIn).trim().replace(/\s+/g, '-').replace(/-+/g, '-').replace(/^-+|-+$/g, '');
          if (!cleanIn) { showToast('Nama kosong — dibatalkan', 'warn'); return; }
          nm = /\.html$/i.test(cleanIn) ? cleanIn : htmlName(cleanIn);
          if (!isTaken(nm)) break;
          var b2 = nm.replace(/\.html$/i, '');
          var i2 = 2;
          while (isTaken(b2 + '-' + i2 + '.html') && i2 < 100) i2++;
          curDef = b2 + '-' + i2 + '.html';
          curMsg = 'Nama "' + nm + '" sudah ada di ' + path(cwd) + '.\nCoba nama lain:';
        }
      }
      var n = await create(cwd, nm, c);
      currentFilename = n.name; safeSet(STORAGE_FILENAME, n.name); updateFilenameUI();
      link(n); render(); showToast('Disimpan ke Vault: ' + n.name, 'success'); log('Vault: file baru "' + path(n.id) + '"', 'success');
    }
    async function openFile(id) {
      var n = node(id); if (!n) return;
      if (codeArea.value.trim() && codeArea.value !== lastSaved && !await appConfirm({message:'Editor berisi kode yang belum tersimpan di Vault.\nGanti dengan "' + n.name + '"?', okText:'Ganti', danger:true})) return;
      var b = await get('blobs', id), c = b ? b.content : '';
      codeArea.value = c; saveCode(); updateStats(); resetMatchNav(); updateMatchInfo(); resetHistory();
      currentFilename = n.name; safeSet(STORAGE_FILENAME, n.name); updateFilenameUI();
      link(n); lastSaved = c; switchTab('home'); showToast('Dibuka: ' + n.name, 'success'); log('Vault: buka "' + path(id) + '"', 'info');
    }
    async function newFolder() {
      var nm = fixName(prompt('Nama folder baru di ' + path(cwd) + ':', '') || ''); if (!nm) return;
      N.push({ id: uid(), type: 'folder', name: uniq(cwd, nm), parent: cwd, created: Date.now(), updated: Date.now(), del: false });
      await put('nodes', N[N.length - 1]); render();
    }
    async function rename(n) {
      var nm = fixName(prompt('Ganti nama:', n.name) || ''); if (!nm || nm === n.name) return;
      n.name = uniq(n.parent, nm, n.id); n.updated = Date.now(); await put('nodes', n);
      if (n.id === act) { currentFilename = n.name; safeSet(STORAGE_FILENAME, n.name); updateFilenameUI(); }
      render(); paintActive();
    }
    function move(n) {
      var bad = desc(n.id), items = [{ t: '🗄 Vault (root)', f: function () { doMove(n, 'root'); } }];
      N.filter(function (x) { return x.type === 'folder' && !x.del && bad.indexOf(x.id) < 0; }).sort(function (a, b) { return path(a.id).localeCompare(path(b.id)); })
        .forEach(function (x) { items.push({ t: '📁 ' + path(x.id), f: function () { doMove(n, x.id); } }); });
      sheet('Pindahkan "' + n.name + '" ke…', items);
    }
    async function doMove(n, to) { n.parent = to; n.name = uniq(to, n.name, n.id); n.updated = Date.now(); await put('nodes', n); render(); paintActive(); showToast('Dipindahkan ke ' + path(to), 'success'); }
    async function dup(n) {
      var b = await get('blobs', n.id), c = await create(n.parent, n.name.replace(/(\.[^.]+)?$/, ' (salinan)$1'), b ? b.content : '');
      render(); showToast('Diduplikat: ' + c.name, 'success');
    }
    async function trash(n, on) {
      var ids = desc(n.id);
      for (var i = 0; i < ids.length; i++) {
        var x = node(ids[i]); x.del = on; x.delAt = on ? Date.now() : 0; await put('nodes', x);
      }
      if (!on && node(n.parent) && node(n.parent).del) { n.parent = 'root'; n.name = uniq('root', n.name, n.id); await put('nodes', n); }
      render(); paintActive(); showToast(on ? 'Dipindah ke Sampah' : 'Dipulihkan', on ? 'info' : 'success');
    }
    async function purge(ids) {
      for (var i = 0; i < ids.length; i++) {
        var id = ids[i], rs = await revsOf(id);
        await tx(['nodes', 'blobs', 'revs'], 'readwrite', function (t) {
          t.objectStore('nodes').delete(id); t.objectStore('blobs').delete(id);
          rs.forEach(function (r) { t.objectStore('revs').delete(r.rid); });
        });
      }
      await reload(); render(); paintActive();
    }
    async function history(n) {
      var rs = (await revsOf(n.id)).reverse();
      if (!rs.length) { showToast('Belum ada riwayat versi', 'info'); return; }
      sheet('Riwayat: ' + n.name, rs.map(function (r) {
        return { t: '🕘 ' + fmt(r.at) + ' · ' + formatSize(r.size), f: function () {
          sheet('Versi ' + fmt(r.at), [
            { t: '↩ Pulihkan versi ini', f: async function () {
              var cur = await get('blobs', n.id); if (cur) await snap(n.id, cur.content);
              await write(n, r.content, false);
              if (act === n.id) { codeArea.value = r.content; saveCode(); updateStats(); resetHistory(); lastSaved = r.content; }
              render(); paintActive(); showToast('Versi dipulihkan', 'success');
            } },
            { t: '🗑 Hapus versi ini', c: 'danger', f: async function () { await tx('revs', 'readwrite', function (t) { return t.objectStore('revs').delete(r.rid); }); showToast('Versi dihapus', 'info'); } }
          ]);
        } };
      }));
    }
    async function shareFile(n) {
      var b = await get('blobs', n.id);
      var content = b ? b.content : '';
      if (!content) { showToast('File kosong — tidak bisa dibagikan', 'warn'); return; }
      try {
        // Coba Web Share API dengan file (Android Chrome modern)
        if (navigator.share) {
          var blob = new Blob([content], { type: 'text/html;charset=utf-8' });
          var file = new File([blob], n.name, { type: 'text/html;charset=utf-8' });
          if (navigator.canShare && navigator.canShare({ files: [file] })) {
            await navigator.share({ files: [file], title: n.name, text: 'Bagikan file: ' + n.name });
            showToast('Berhasil dibagikan: ' + n.name, 'success');
            log('Vault: bagikan file "' + path(n.id) + '" via share sheet', 'success');
            return;
          }
          // Fallback share text jika file tidak didukung tapi share didukung
          // Batasi panjang biar tidak crash di beberapa browser
          if (content.length < 20000) {
            try {
              await navigator.share({ title: n.name, text: content });
              showToast('Berhasil dibagikan: ' + n.name, 'success');
              return;
            } catch(e2) { /* lanjut ke fallback */ }
          } else {
            // untuk file besar, share hanya info + coba copy
            try {
              await navigator.share({ title: n.name, text: 'File HTML: ' + n.name + ' (' + formatSize(content.length) + ')\nBuka di HTML Playground.' });
              return;
            } catch(e2) {}
          }
        }
        // Fallback: Clipboard API
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(content);
          showToast('Disalin ke clipboard — tempel di WA / lainnya', 'success');
          return;
        }
      } catch (e) {
        if (e && e.name === 'AbortError') { log('Bagikan dibatalkan user', 'info'); return; }
        console.warn('shareFile error', e);
      }
      // Fallback terakhir: download / save ke folder custom
      shareOrDownload(n.name, content, 'text/html;charset=utf-8');
    }
    async function exportFile(n) { var b = await get('blobs', n.id); shareOrDownload(n.name, b ? b.content : '', 'text/html;charset=utf-8'); }
    async function importFiles(files) {
      var cnt = 0;
      for (var i = 0; i < files.length; i++) {
        var txt = await new Promise(function (ok, no) { var r = new FileReader(); r.onload = function () { ok(r.result); }; r.onerror = no; r.readAsText(files[i]); });
        await create(cwd, files[i].name, txt); cnt++;
      }
      render(); showToast(cnt + ' file masuk ke Vault', 'success'); log('Vault: import ' + cnt + ' file ke ' + path(cwd), 'success');
    }
    async function backup() {
      var bl = await all('blobs'), data = { app: 'HTML Playground Vault', version: 1, at: new Date().toISOString(), nodes: N, blobs: bl };
      shareOrDownload('vault-backup-' + makeTimestamp() + '.json', JSON.stringify(data), 'application/json;charset=utf-8');
    }
    async function restore(file) {
      try {
        var d = JSON.parse(await new Promise(function (ok, no) { var r = new FileReader(); r.onload = function () { ok(r.result); }; r.onerror = no; r.readAsText(file); }));
        if (!d || !Array.isArray(d.nodes) || !Array.isArray(d.blobs)) throw 0;
        if (!await appConfirm({message:'Gabungkan ' + d.nodes.length + ' item dari backup ke Vault?\n(Item dengan ID sama akan ditimpa)', okText:'Gabungkan', danger:true})) return;
        for (var i = 0; i < d.nodes.length; i++) await put('nodes', d.nodes[i]);
        for (var j = 0; j < d.blobs.length; j++) await put('blobs', d.blobs[j]);
        await reload(); render(); paintActive(); showToast('Backup Vault dipulihkan', 'success');
      } catch (e) { showToast('File backup Vault tidak valid', 'error'); }
    }

    function sheet(title, items) {
      var o = $('vtSheet'); o.querySelector('.vt-t').textContent = title;
      var b = o.querySelector('.vt-b'); b.innerHTML = '';
      items.forEach(function (it) {
        var x = document.createElement('button'); x.type = 'button'; x.className = 'vt-opt ' + (it.c || ''); x.textContent = it.t;
        x.onclick = function () { o.hidden = true; if (it.f) it.f(); }; b.appendChild(x);
      });
      o.hidden = false;
    }
    function actions(n) {
      var it = [];
      if (n.del) it = [{ t: '↩ Pulihkan', f: function () { trash(n, false); } }, { t: '✕ Hapus permanen', c: 'danger', f: async function () { if (await appConfirm({message:'Hapus permanen "' + n.name + '"?', okText:'Hapus', danger:true})) purge(desc(n.id)); } }];
      else {
        if (n.type === 'file') it.push({ t: '📝 Buka di editor', f: function () { openFile(n.id); } });
        else it.push({ t: '📂 Buka folder', f: function () { cd(n.id); } });
        if (n.type === 'file') it.push({ t: '🕘 Riwayat versi', f: function () { history(n); } }, { t: n.fav ? '☆ Hapus dari favorit' : '★ Jadikan favorit', f: async function () { n.fav = !n.fav; await put('nodes', n); render(); } });
        it.push({ t: '✏ Ganti nama', f: function () { rename(n); } }, { t: '📁 Pindahkan', f: function () { move(n); } });
        if (n.type === 'file') it.push({ t: '⧉ Duplikat', f: function () { dup(n); } }, { t: '📤 Bagikan', f: function () { shareFile(n); } }, { t: '⬇ Ekspor ke file', f: function () { exportFile(n); } });
        it.push({ t: '🗑 Pindah ke Sampah', c: 'danger', f: async function () { if (n.type === 'file' || await appConfirm({message:'Folder "' + n.name + '" beserta isinya dipindah ke Sampah?', okText:'Pindah', danger:true})) trash(n, true); } });
      }
      sheet(n.name, it);
    }
    function more() {
      sheet('Menu Vault', [
        { t: '⬇ Backup seluruh Vault (JSON)', f: backup },
        { t: '⬆ Restore backup Vault', f: function () { $('vtRestore').click(); } },
        { t: '🛡 Minta penyimpanan persisten', f: async function () {
          try { var ok = navigator.storage && await navigator.storage.persist(); showToast(ok ? 'Penyimpanan persisten aktif' : 'Browser tidak memberi izin persisten', ok ? 'success' : 'warn'); } catch (e) { showToast('Tidak didukung', 'warn'); }
        } },
        { t: '🧹 Kosongkan Sampah', c: 'danger', f: async function () { var d = N.filter(function (n) { return n.del; }); if (!d.length) return showToast('Sampah kosong', 'info'); if (await appConfirm({message:'Hapus permanen ' + d.length + ' item di Sampah?', okText:'Hapus', danger:true})) purge(d.map(function (n) { return n.id; })); } }
      ]);
    }
    function cd(id) { cwd = id; view = 'all'; q = ''; $('vtSearch').value = ''; render(); }

    function render() {
      var list;
      if (q) list = N.filter(function (n) { return !n.del && n.name.toLowerCase().indexOf(q) >= 0; });
      else if (view === 'fav') list = N.filter(function (n) { return n.fav && !n.del && n.type === 'file'; });
      else if (view === 'trash') list = N.filter(function (n) { return n.del; });
      else list = kids(cwd, false);
      list.sort(function (a, b) { return (a.type === b.type ? 0 : a.type === 'folder' ? -1 : 1) || a.name.localeCompare(b.name, undefined, { numeric: true }); });
      var segs = $('vtSeg').children; for (var i = 0; i < segs.length; i++) segs[i].classList.toggle('on', segs[i].getAttribute('data-v') === view);
      var cr = $('vtCrumbs'), ids = [], x = cwd; while (x && x !== 'root' && node(x)) { ids.unshift(x); x = node(x).parent; }
      cr.innerHTML = '<button data-id="root">🗄 Vault</button>' + ids.map(function (id) { return '<i>›</i><button data-id="' + id + '">' + escapeHtml(node(id).name) + '</button>'; }).join('');
      cr.style.display = (view === 'all' && !q) ? '' : 'none';
      if (!list.length) vt.innerHTML = '<div class="vt-empty">' + (q ? 'Tidak ada hasil untuk "' + escapeHtml(q) + '"' : view === 'trash' ? 'Sampah kosong' : view === 'fav' ? 'Belum ada favorit' : 'Folder kosong.<br>Simpan kode, buat folder, atau import file.') + '</div>';
      else vt.innerHTML = list.map(function (n) {
        var meta = n.type === 'folder' ? kids(n.id, false).length + ' item' : formatSize(n.size || 0) + ' · ' + fmt(n.updated);
        if (q || view !== 'all') meta = path(n.parent) + ' · ' + meta;
        return '<div class="vt-row' + (n.id === act ? ' cur' : '') + '" data-id="' + n.id + '"><span class="vt-ic">' + (n.type === 'folder' ? '📁' : (n.fav ? '⭐' : '📄')) + '</span>' +
          '<span class="vt-nm"><span>' + escapeHtml(n.name) + '</span><small>' + escapeHtml(meta) + '</small></span><button class="vt-dots" data-m="1" type="button" aria-label="Menu">⋮</button></div>';
      }).join('');
      var nf = N.filter(function (n) { return n.type === 'file' && !n.del; });
      var st = nf.length + ' file · ' + N.filter(function (n) { return n.type === 'folder' && !n.del; }).length + ' folder · ' + formatSize(nf.reduce(function (s, n) { return s + (n.size || 0); }, 0));
      $('vtStat').textContent = st;
      try { navigator.storage.estimate().then(function (e) { $('vtStat').textContent = st + ' · browser: ' + formatSize(e.usage || 0) + ' / ' + formatSize(e.quota || 0); }); } catch (e) {}
    }

    vt.addEventListener('click', function (e) {
      var row = e.target.closest('.vt-row'); if (!row) return;
      var n = node(row.getAttribute('data-id')); if (!n) return;
      if (e.target.closest('[data-m]') || n.del) return actions(n);
      if (n.type === 'folder') cd(n.id); else openFile(n.id);
    });
    $('vtCrumbs').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) cd(b.getAttribute('data-id')); });
    $('vtSeg').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) { view = b.getAttribute('data-v'); q = ''; $('vtSearch').value = ''; render(); } });
    $('vtSearch').addEventListener('input', function () { q = this.value.trim().toLowerCase(); render(); });
    $('vtSave').addEventListener('click', function () { saveActive(false); });
    $('vtSaveAs').addEventListener('click', saveAs);
    async function saveToChosenFile() {
      var c = codeArea.value;
      if (!c.trim()) { showToast('Belum ada kode untuk disimpan', 'warn'); return; }
      var files = N.filter(function (x) { return x.type === 'file' && !x.del; })
        .sort(function (a, b) { return path(a.id).localeCompare(path(b.id)); });
      if (!files.length) { showToast('Belum ada file di Vault — pakai Simpan Sebagai', 'warn'); return; }
      sheet('Pilih file Vault untuk ditimpa:', files.map(function (f) {
        return {
          t: '📄 ' + path(f.id) + ' (' + formatSize(f.size || 0) + ')',
          f: async function () {
            await write(f, c, true);
            currentFilename = f.name;
            safeSet(STORAGE_FILENAME, f.name);
            updateFilenameUI();
            link(f);
            render();
            showToast('Tersimpan ke: ' + f.name, 'success');
            log('Vault: simpan manual ke "' + path(f.id) + '"', 'success');
          }
        };
      }));
    }
    var vtSaveAsEl = $('vtSaveAs');
    if (vtSaveAsEl && !$('vtPickSave')) {
      var pickBtn = document.createElement('button');
      pickBtn.id = 'vtPickSave';
      pickBtn.type = 'button';
      pickBtn.className = 'btn small full';
      pickBtn.style.gridColumn = '1 / -1';
      pickBtn.style.marginBottom = '0';
      pickBtn.textContent = '🎯 Simpan ke File Pilihan...';
      pickBtn.addEventListener('click', saveToChosenFile);
      vtSaveAsEl.parentNode.insertBefore(pickBtn, vtSaveAsEl.nextSibling);
    }
    $('vtNewFolder').addEventListener('click', newFolder);
    $('vtImport').addEventListener('click', function () { $('vtFile').click(); });
    $('vtMore').addEventListener('click', more);
    $('vtFile').addEventListener('change', function (e) { if (e.target.files.length) importFiles(e.target.files); e.target.value = ''; });
    $('vtRestore').addEventListener('change', function (e) { if (e.target.files[0]) restore(e.target.files[0]); e.target.value = ''; });
    $('vtSheet').querySelector('.vt-bd').addEventListener('click', function () { $('vtSheet').hidden = true; });

    var quick = $('vtQuick'); if (quick) quick.addEventListener('click', function () {
      if (!DB) return showToast('Vault belum siap', 'warn');
      var cur = act ? node(act) : null;
      var opts = [];
      if (cur && !cur.del) {
        opts.push({ t: '💾 Simpan ke "' + cur.name + '"', f: function () { saveActive(false); } });
      }
      opts.push({ t: '🎯 Simpan ke File Pilihan...', f: saveToChosenFile });
      opts.push({ t: '📄 Simpan Sebagai File Baru...', f: saveAs });
      sheet('Simpan ke Vault', opts);
    });
    document.addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && (e.key || '').toLowerCase() === 's') { e.preventDefault(); if (DB) saveActive(false); }
    });
    var fi = $('clearFileBtn'); var bd = document.createElement('span'); bd.id = 'vtBadge'; bd.hidden = true; bd.textContent = '🗄 Vault'; bd.style.cssText = 'font-size:11px;opacity:.85;flex-shrink:0';
    if (fi && fi.parentNode) fi.parentNode.insertBefore(bd, fi);

    /* Vault: simpan manual saja */

    open().then(reload).then(function () {
      if (act && node(act)) { get('blobs', act).then(function (b) { lastSaved = b ? b.content : null; }); }
      render(); paintActive(); log('Vault siap (' + N.filter(function (n) { return !n.del; }).length + ' item)', 'info');
    }).catch(function (e) {
      vt.innerHTML = '<div class="vt-empty">⚠️ Vault tidak bisa dibuka:<br>' + escapeHtml((e && e.message) || e) + '</div>';
      showToast('Vault tidak tersedia', 'error');
    });
  })();

})();
