/**
 * Quran 16 — Digital Mushaf
 * Offline-first web application combining:
 *  - 16-Line Taj Company Mushaf PDF renderer (PDF.js)
 *  - 6,236 Arabic verses + English + Shia Urdu translations (Jawadi & Najafi)
 *  - Tajweed color rules, 11 local fonts, bookmarks, audio player, and 5 themes
 */
(() => {
  // Maps UI font keys to @font-face declarations in styles.css
  const FONT_MAP = {
    Noorehira: '"Noorehira", "IndoPakNastaliq", serif',
    Noorehidayat: '"Noorehidayat", "IndoPakNastaliq", serif',
    IndoPakNastaliq: '"IndoPakNastaliq", "AmiriQuran", serif',
    PDMSSaleem: '"PDMSSaleem", "AmiriQuran", serif',
    AlQalamMajeed: '"AlQalamMajeed", "AmiriQuran", serif',
    Muhammadi: '"Muhammadi", "AmiriQuran", serif',
    Noorehuda: '"Noorehuda", "AmiriQuran", serif',
    AmiriQuran: '"AmiriQuran", serif',
    Scheherazade: '"Scheherazade", serif',
    UthmanicHafs: '"UthmanicHafs", "AmiriQuran", serif',
    NotoNastaliq: '"NotoNastaliq", "IndoPakNastaliq", serif'
  };

  const TRANSLATION_LABELS = {
    ur_jawadi: 'Urdu — Allama Syed Zeeshan Haider Jawadi',
    ur_najafi: 'Urdu — Allama Muhammad Hussain Najafi',
    both_jawadi: 'Urdu (Allama Syed Zeeshan Haider Jawadi) + English',
    both_najafi: 'Urdu (Allama Muhammad Hussain Najafi) + English',
    en: 'English Translation',
    off: 'Arabic Only (Translation Off)'
  };

  // Standard 16-line 548-page starting page numbers for Juz 1..30
  const JUZ_PAGES_16 = [1, 20, 38, 57, 76, 94, 112, 131, 150, 168, 187, 205, 224, 242, 260, 278, 297, 315, 334, 352, 371, 389, 408, 426, 445, 463, 481, 500, 514, 528];

  // 15 Quranic prostration (Sajdah Tilawah) locations [surah, ayah, label]
  const SAJDAHS = [
    [7, 206, 'Al-Araf'], [13, 15, 'Ar-Rad'], [16, 50, 'An-Nahl'], [17, 109, 'Al-Isra'],
    [19, 58, 'Maryam'], [22, 18, 'Al-Hajj (1st)'], [22, 77, 'Al-Hajj (2nd)'], [25, 60, 'Al-Furqan'],
    [27, 26, 'An-Naml'], [32, 15, 'As-Sajdah'], [38, 24, 'Sad'], [41, 38, 'Fussilat'],
    [53, 62, 'An-Najm'], [84, 21, 'Al-Inshiqaq'], [96, 19, 'Al-Alaq']
  ];

  const STORE_KEY = 'quran16_web_v2';
  const state = {
    surahs: [],
    juzs: [],
    rukus: [],
    verses: [],
    urJawadi: [],
    urNajafi: [],
    verseIdx: {},
    bySurah: {},
    tajweedCache: {},
    currentSurah: 1,
    highlightAyah: 0,
    m16Page: 1,
    m16Total: 558,
    m16Zoom: 1,
    m16Pdf: null,
    m16Task: null,
    activeTab: 'surahs',
    searchScope: 'all',
    sheetTarget: null,
    view: 'mushaf',
    font: 'Noorehira',
    theme: 'sky',
    fontSize: 32,
    urduSize: 18,
    enSize: 15,
    arColor: '#000000',
    urColor: '#000000',
    enColor: '#000000',
    lineHeight: 2.1,
    translationMode: 'both_jawadi',
    tajweed: false,
    justifyMushaf: true,
    sidebarCollapsed: false,
    sidebarWidth: 310,
    audioPlaying: null,
    bookmarks: [],
    lastRead: null
  };

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toArabicDigits = (n) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]);
  // Strip Arabic harakat/tashkeel and normalize Alef variants for diacritic-insensitive search
  const normalizeAr = (s) => s.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '').replace(/[\u0671\u0623\u0625\u0622]/g, '\u0627');
  // Normalize Urdu/Arabic character variants (Yeh, Kaf, Heh) for reliable Urdu search
  const normalizeUr = (s) => normalizeAr(s).replace(/[\u06CC\u064A]/g, '\u06CC').replace(/[\u06A9\u0643]/g, '\u06A9').replace(/[\u06C1\u0647\u0629]/g, '\u06C1');
  // Strip Uthmani small stop/meem marks (U+06D6-U+06ED) that render as dotted-circle placeholders in IndoPak/Quranic fonts
  const cleanScript = (s) => s.replace(/[\u06D6-\u06ED]/g, '');

  function loadPrefs() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORE_KEY) || '{}');
      Object.assign(state, {
        font: saved.font && FONT_MAP[saved.font] ? saved.font : state.font,
        theme: saved.theme === 'day' ? 'sky' : (saved.theme || state.theme),
        fontSize: saved.fontSize || state.fontSize,
        urduSize: saved.urduSize || state.urduSize,
        enSize: saved.enSize || state.enSize,
        arColor: saved.arColor || state.arColor,
        urColor: saved.urColor || state.urColor,
        enColor: saved.enColor || state.enColor,
        lineHeight: saved.lineHeight || state.lineHeight,
        translationMode: saved.translationMode || state.translationMode,
        tajweed: !!saved.tajweed,
        justifyMushaf: saved.justifyMushaf !== undefined ? saved.justifyMushaf : true,
        sidebarCollapsed: !!saved.sidebarCollapsed,
        sidebarWidth: saved.sidebarWidth || 310,
        m16Page: saved.m16Page !== undefined ? saved.m16Page : 1,
        view: saved.view === 'pdf' ? 'mushaf16' : (saved.view || 'mushaf'),
        bookmarks: Array.isArray(saved.bookmarks) ? saved.bookmarks : [],
        lastRead: saved.lastRead || null
      });
    } catch (_) {}
  }

  function savePrefs() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify({
        font: state.font,
        theme: state.theme,
        fontSize: state.fontSize,
        urduSize: state.urduSize,
        enSize: state.enSize,
        arColor: state.arColor,
        urColor: state.urColor,
        enColor: state.enColor,
        lineHeight: state.lineHeight,
        translationMode: state.translationMode,
        tajweed: state.tajweed,
        justifyMushaf: state.justifyMushaf,
        sidebarCollapsed: state.sidebarCollapsed,
        sidebarWidth: state.sidebarWidth,
        m16Page: state.m16Page,
        view: state.view,
        bookmarks: state.bookmarks,
        lastRead: state.lastRead
      }));
    } catch (_) {}
  }

  function applySettings() {
    const root = document.documentElement;
    root.setAttribute('data-theme', state.theme);
    root.style.setProperty('--quran-font', FONT_MAP[state.font] || FONT_MAP.IndoPakNastaliq);
    root.style.setProperty('--quran-size', `${state.fontSize}px`);
    root.style.setProperty('--urdu-size', `${state.urduSize}px`);
    root.style.setProperty('--en-size', `${state.enSize}px`);
    root.style.setProperty('--quran-color', state.arColor);
    root.style.setProperty('--urdu-color', state.urColor);
    root.style.setProperty('--en-color', state.enColor);
    root.style.setProperty('--quran-lh', `${state.lineHeight}`);
    root.style.setProperty('--sidebar-w', `${state.sidebarWidth}px`);
    document.body.classList.toggle('sidebar-collapsed', state.sidebarCollapsed);

    $('fontSelect').value = state.font;
    $('quickFontSelect').value = state.font;
    $('fontSizeRange').value = state.fontSize;
    $('fontSizeVal').textContent = `${state.fontSize}px`;
    $('urduSizeRange').value = state.urduSize;
    $('urduSizeVal').textContent = `${state.urduSize}px`;
    $('enSizeRange').value = state.enSize;
    $('enSizeVal').textContent = `${state.enSize}px`;
    $('arColorInput').value = state.arColor;
    $('urColorInput').value = state.urColor;
    $('enColorInput').value = state.enColor;
    $('lineHeightRange').value = state.lineHeight;
    $('lineHeightVal').textContent = `${state.lineHeight}`;
    $('translationSelect').value = state.translationMode;
    $('tajweedToggle').checked = state.tajweed;
    $('justifyToggle').checked = state.justifyMushaf;
    $('tajweedLegend').classList.toggle('hidden', !state.tajweed || state.view === 'pdf');
    document.querySelectorAll('.pill-btn[data-theme]').forEach((b) => {
      b.classList.toggle('active', b.dataset.theme === state.theme);
    });
  }

  function showToast(msg) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.remove('hidden');
    clearTimeout(showToast._tid);
    showToast._tid = setTimeout(() => t.classList.add('hidden'), 2400);
  }

  async function init() {
    loadPrefs();
    applySettings();
    bindEvents();

    try {
      const [surahs, juzs, rukusData, verses, urJawadi, urNajafi] = await Promise.all([
        fetch('data/surahs.json').then((r) => r.json()),
        fetch('data/juzs.json').then((r) => r.json()),
        fetch('data/rukus.json').then((r) => r.json()),
        fetch('data/verses.json').then((r) => r.json()),
        fetch('data/ur_jawadi.json').then((r) => r.json()),
        fetch('data/ur_najafi.json').then((r) => r.json())
      ]);
      state.surahs = surahs;
      state.juzs = juzs;
      state.rukus = rukusData.rukus || [];
      state.verses = verses;
      state.urJawadi = urJawadi;
      state.urNajafi = urNajafi;
      verses.forEach((v, i) => {
        state.verseIdx[`${v[0]}:${v[1]}`] = i;
        if (!state.bySurah[v[0]]) state.bySurah[v[0]] = [];
        state.bySurah[v[0]].push(v);
      });

      if (state.lastRead && state.lastRead.surah) {
        const s = state.surahs[state.lastRead.surah - 1];
        if (s) {
          $('resumeText').textContent = `Last read: ${s.t}, Ayah ${state.lastRead.ayah}`;
          $('resumeBanner').classList.remove('hidden');
        }
      }

      renderIndex();
      state.currentSurah = state.lastRead?.surah || 1;
      state.highlightAyah = state.lastRead?.ayah || 0;
      setView(state.view);
    } catch (err) {
      $('readerContent').innerHTML = `<div class="loading-state">Could not load local Quran data. Serve this folder via HTTP (e.g. <code>npx serve .</code> or <code>python -m http.server</code>).</div>`;
    }
  }

  function renderIndex() {
    const q = $('indexFilter').value.trim().toLowerCase();
    const list = $('indexList');
    let html = '';

    if (state.activeTab === 'surahs') {
      const items = state.surahs.filter((s) =>
        !q || String(s.n) === q || s.t.toLowerCase().includes(q) || s.ar.includes(q) || s.p.toLowerCase().includes(q)
      );
      html = items.map((s) => `
        <button class="index-item ${s.n === state.currentSurah ? 'active' : ''}" data-surah="${s.n}">
          <span class="index-num">${s.n}</span>
          <span class="index-main">
            <div class="index-title">${esc(s.t)}</div>
            <div class="index-sub">${esc(s.ty)} (${s.c} verses)</div>
          </span>
          <span class="index-ar" dir="rtl" lang="ar">${esc(s.ar)}</span>
        </button>
      `).join('');
    } else if (state.activeTab === 'juzs') {
      const items = state.juzs.filter((j) =>
        !q || String(j.n) === q || j.n1.toLowerCase().includes(q) || j.n2.toLowerCase().includes(q)
      );
      html = items.map((j) => `
        <button class="index-item" data-jump-surah="${j.s1}" data-jump-ayah="${j.a1}" data-juz="${j.n}">
          <span class="index-num">${j.n}</span>
          <span class="index-main">
            <div class="index-title">Juz ${j.n}</div>
            <div class="index-sub">${esc(j.n1)} ${j.a1} to ${esc(j.n2)} ${j.a2}</div>
          </span>
        </button>
      `).join('');
    } else if (state.activeTab === 'rukus') {
      const items = state.rukus.filter((r) =>
        !q || String(r.number) === q || r.start_ayah.includes(q)
      ).slice(0, 200);
      html = items.map((r) => {
        const [s, a] = r.start_ayah.split(':').map(Number);
        const sName = state.surahs[s - 1]?.t || `Surah ${s}`;
        return `
          <button class="index-item" data-jump-surah="${s}" data-jump-ayah="${a}">
            <span class="index-num">${r.number}</span>
            <span class="index-main">
              <div class="index-title">Ruku ${r.number} (${esc(sName)})</div>
              <div class="index-sub">Starts ${esc(r.start_ayah)} (${r.ayah_count} verses)</div>
            </span>
          </button>
        `;
      }).join('');
    } else {
      const items = SAJDAHS.filter((x) => !q || x[2].toLowerCase().includes(q) || `${x[0]}:${x[1]}`.includes(q));
      html = items.map((x, idx) => `
        <button class="index-item" data-jump-surah="${x[0]}" data-jump-ayah="${x[1]}">
          <span class="index-num">${idx + 1}</span>
          <span class="index-main">
            <div class="index-title">${esc(x[2])}</div>
            <div class="index-sub">Sajdah Tilawah at ${x[0]}:${x[1]}</div>
          </span>
        </button>
      `).join('');
    }
    list.innerHTML = html || '<div class="loading-state">No matches</div>';
  }

  async function ensureTajweed(surahNum) {
    if (!state.tajweed || state.tajweedCache[surahNum]) return state.tajweedCache[surahNum] || null;
    try {
      const data = await fetch(`data/tajweed/surah_${surahNum}.json`).then((r) => r.json());
      state.tajweedCache[surahNum] = data.verse || {};
      return state.tajweedCache[surahNum];
    } catch (_) {
      return null;
    }
  }

  function formatTajweed(text, spans) {
    if (!spans || !spans.length) return esc(cleanScript(text));
    const isMark = (ch) => /[\u064B-\u065F\u0670\u06D6-\u06ED]/.test(ch);
    const sorted = [...spans].sort((a, b) => a.start - b.start);
    let out = '';
    let pos = 0;
    for (const sp of sorted) {
      let start = sp.start;
      let end = sp.end;
      if (start < pos || end > text.length) continue;
      // Keep combining marks attached to their preceding base letter so shaping never breaks
      while (start < end && isMark(text[start])) start++;
      while (end < text.length && isMark(text[end])) end++;
      if (start >= end) continue;
      if (start > pos) out += esc(cleanScript(text.slice(pos, start)));
      out += `<span class="tj-${esc(sp.rule)}">${esc(cleanScript(text.slice(start, end)))}</span>`;
      pos = end;
    }
    if (pos < text.length) out += esc(cleanScript(text.slice(pos)));
    return out;
  }

  function getTranslatorName() {
    return state.translationMode.includes('najafi')
      ? 'Allama Muhammad Hussain Najafi'
      : 'Allama Syed Zeeshan Haider Jawadi';
  }

  function getUrduText(surah, ayah) {
    const i = state.verseIdx[`${surah}:${ayah}`];
    if (i === undefined) return '';
    return state.translationMode.includes('najafi') ? (state.urNajafi[i] || '') : (state.urJawadi[i] || '');
  }

  function renderTranslationsHtml(surah, ayah, englishText) {
    const m = state.translationMode;
    if (m === 'off') return '';
    let html = '';
    if (m !== 'en') {
      const ur = getUrduText(surah, ayah);
      if (ur) html += `<div class="ayah-ur" dir="rtl" lang="ur">${esc(ur)}</div>`;
    }
    if (m === 'en' || m.startsWith('both_')) {
      html += `<div class="ayah-en">${esc(englishText)}</div>`;
    }
    return html;
  }

  function formatVerseText(surah, ayah) {
    const v = (state.bySurah[surah] || []).find((x) => x[1] === ayah);
    if (!v) return null;
    const sName = state.surahs[surah - 1]?.t || `Surah ${surah}`;
    const m = state.translationMode;
    const parts = [cleanScript(v[2])];
    if (m !== 'off' && m !== 'en') {
      const ur = getUrduText(surah, ayah);
      if (ur) parts.push(`${ur} (${getTranslatorName()})`);
    }
    if (m === 'en' || m.startsWith('both_')) parts.push(v[3]);
    parts.push(`— ${sName} ${surah}:${ayah}`);
    return { title: `${sName} ${surah}:${ayah}`, text: parts.join('\n') };
  }

  function copyVerse(surah, ayah) {
    const payload = formatVerseText(surah, ayah);
    if (!payload || !navigator.clipboard) return;
    navigator.clipboard.writeText(payload.text);
    showToast(`Copied ${surah}:${ayah}`);
  }

  function shareVerse(surah, ayah) {
    const payload = formatVerseText(surah, ayah);
    if (!payload) return;
    if (navigator.share) {
      navigator.share({ title: payload.title, text: payload.text }).catch(() => {});
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(payload.text);
      showToast(`Ready to share (copied ${surah}:${ayah})`);
    }
  }

  function openAyahSheet(surah, ayah) {
    const v = (state.bySurah[surah] || []).find((x) => x[1] === ayah);
    if (!v) return;
    state.sheetTarget = { surah, ayah };
    const sName = state.surahs[surah - 1]?.t || `Surah ${surah}`;
    $('sheetRef').textContent = `${sName} ${surah}:${ayah}`;
    const isSaved = state.bookmarks.some((b) => b.surah === surah && b.ayah === ayah);
    $('sheetBmBtn').textContent = isSaved ? 'Saved' : 'Bookmark';
    const ur = getUrduText(surah, ayah);
    $('sheetBody').innerHTML =
      `<div class="ayah-ar" dir="rtl" lang="ar">${esc(cleanScript(v[2]))}</div>` +
      (ur ? `<div class="ayah-ur" dir="rtl" lang="ur">${esc(ur)}</div>` : '') +
      `<div class="ayah-en">${esc(v[3])}</div>`;
    $('ayahSheet').classList.remove('hidden');
  }

  async function openSurah(surahNum, ayahToScroll = 0) {
    state.currentSurah = surahNum;
    state.highlightAyah = ayahToScroll;
    const surah = state.surahs[surahNum - 1];
    if (!surah) return;

    const verses = state.bySurah[surahNum] || [];
    const totalDone = state.surahs.slice(0, surahNum).reduce((acc, s) => acc + s.c, 0);
    const pct = state.verses.length ? Math.round((totalDone * 100) / state.verses.length) : 0;
    $('currentMeta').textContent = `${surah.n}. ${surah.t}`;
    $('pagerLabel').textContent = `Surah ${surah.n} of 114 (${pct}%)`;
    $('prevSurahBtn').disabled = surahNum <= 1;
    $('nextSurahBtn').disabled = surahNum >= 114;

    state.lastRead = { surah: surahNum, ayah: ayahToScroll || 1 };
    savePrefs();
    renderIndex();

    const tjMap = await ensureTajweed(surahNum);
    const bmSet = new Set(state.bookmarks.filter((b) => b.surah === surahNum).map((b) => b.ayah));

    const finialSvg = `
      <svg class="cartouche-finial" viewBox="0 0 110 76" aria-hidden="true">
        <defs>
          <linearGradient id="finialGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="var(--gold-soft)" stop-opacity="0.9"/>
            <stop offset="100%" stop-color="var(--surface-alt)" stop-opacity="0.6"/>
          </linearGradient>
        </defs>
        <path d="M2,38 L10,33 L10,27 C14,26 18,22 20,17 C25,18 30,15 34,10 C40,12 46,10 52,5 C62,8 74,4 88,4 L110,4 L110,72 L88,72 C74,72 62,68 52,71 C46,66 40,64 34,66 C30,61 25,58 20,59 C18,54 14,50 10,49 L10,43 Z" fill="url(#finialGrad)" stroke="none"/>
        <path d="M110,4 L88,4 C74,4 62,8 52,5 C46,10 40,12 34,10 C30,15 25,18 20,17 C18,22 14,26 10,27 L10,33 L2,38 L10,43 L10,49 C14,50 18,54 20,59 C25,58 30,61 34,66 C40,64 46,66 52,71 C62,68 74,72 88,72 L110,72" fill="none" stroke="var(--gold)" stroke-width="1.6" stroke-linejoin="round"/>
        <path d="M110,11 L86,11 C72,11 60,15 50,12 C44,17 38,22 32,20 C27,26 22,33 16,38 C22,43 27,50 32,56 C38,54 44,59 50,64 C60,61 72,65 86,65 L110,65" fill="var(--surface)" fill-opacity="0.55" stroke="var(--border)" stroke-width="1"/>
        <path d="M36,38 C44,28 54,23 68,23 C58,28 54,33 54,38 C54,43 58,48 68,53 C54,53 44,48 36,38 Z" fill="var(--gold)" fill-opacity="0.22" stroke="var(--gold)" stroke-width="1"/>
        <path d="M68,20 C76,26 84,30 96,30 C86,33 82,36 82,38 C82,40 86,43 96,46 C84,46 76,50 68,56" fill="none" stroke="var(--gold)" stroke-width="1.1" opacity="0.75"/>
        <circle cx="24" cy="38" r="2.8" fill="var(--gold)"/>
        <circle cx="66" cy="38" r="3" fill="var(--gold)" opacity="0.8"/>
        <circle cx="96" cy="14" r="1.8" fill="var(--gold)" opacity="0.7"/>
        <circle cx="96" cy="62" r="1.8" fill="var(--gold)" opacity="0.7"/>
      </svg>`;

    const headerHtml = `
      <div class="surah-banner">
        <div class="surah-cartouche">
          ${finialSvg}
          <div class="cartouche-center">
            <div class="surah-banner-ar" dir="rtl" lang="ar">${esc(surah.ar)}</div>
          </div>
          <div class="cartouche-mirror">${finialSvg}</div>
        </div>
        <div class="surah-banner-en">${surah.n}. ${esc(surah.t)}</div>
        <div class="surah-banner-meta">${esc(surah.ty)}, ${surah.c} verses, Juz ${surah.j.join(', ')}</div>
        <div class="surah-trans-label">${esc(TRANSLATION_LABELS[state.translationMode] || '')}</div>
        <div class="surah-banner-actions">
          <button class="btn-ghost btn-sm" id="playSurahBtn">Play Surah</button>
          <button class="btn-ghost btn-sm" id="quickTajweedBtn">Tajweed: ${state.tajweed ? 'ON' : 'OFF'}</button>
          <label class="inline-check" title="Show or hide English translation">
            <input type="checkbox" id="quickEnToggle" ${state.translationMode === 'en' || state.translationMode.startsWith('both_') ? 'checked' : ''}>
            <span>English</span>
          </label>
          <button class="btn-ghost btn-sm" id="bannerFsBtn">Full Screen</button>
        </div>
      </div>
      ${surahNum !== 1 && surahNum !== 9 ? '<div class="bismillah" dir="rtl" lang="ar">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</div>' : ''}
    `;

    if (state.view === 'mushaf') {
      const flow = verses.map((v) => {
        const arHtml = tjMap ? formatTajweed(v[2], tjMap[`verse_${v[1]}`]) : esc(cleanScript(v[2]));
        const marked = bmSet.has(v[1]);
        return `<span class="mushaf-ayah" data-surah="${surahNum}" data-ayah="${v[1]}" title="Tap to bookmark ${surahNum}:${v[1]}">${arHtml}<span class="ayah-marker">${marked ? '★' : ''}﴿${toArabicDigits(v[1])}﴾</span></span>`;
      }).join(' ');
      $('readerContent').innerHTML = `${headerHtml}<article class="mushaf-page ${state.justifyMushaf ? '' : 'align-right'}" lang="ar">${flow}</article>`;
    } else {
      const cards = verses.map((v) => {
        const arHtml = tjMap ? formatTajweed(v[2], tjMap[`verse_${v[1]}`]) : esc(cleanScript(v[2]));
        const marked = bmSet.has(v[1]);
        return `
          <article class="ayah-card" id="ayah-${v[1]}" data-ayah="${v[1]}">
            <div class="ayah-head">
              <span class="ayah-badge">${surahNum}:${v[1]}</span>
            </div>
            <div class="ayah-ar" dir="rtl" lang="ar">${arHtml}</div>
            ${renderTranslationsHtml(surahNum, v[1], v[3])}
            <div class="ayah-foot">
              <div class="ayah-actions">
                <button class="ayah-icon-btn play-ayah" data-surah="${surahNum}" data-ayah="${v[1]}" aria-label="Play ${surahNum}:${v[1]}" title="Play">
                  <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"/></svg>
                </button>
                <button class="ayah-icon-btn copy-ayah" data-surah="${surahNum}" data-ayah="${v[1]}" aria-label="Copy ${surahNum}:${v[1]}" title="Copy">
                  <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
                </button>
                <button class="ayah-icon-btn share-ayah" data-surah="${surahNum}" data-ayah="${v[1]}" aria-label="Share ${surahNum}:${v[1]}" title="Share">
                  <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>
                </button>
                <button class="ayah-icon-btn bm-ayah ${marked ? 'is-saved' : ''}" data-surah="${surahNum}" data-ayah="${v[1]}" aria-label="Save bookmark ${surahNum}:${v[1]}" title="${marked ? 'Saved' : 'Save'}">
                  <svg viewBox="0 0 24 24" width="15" height="15" fill="${marked ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>
                </button>
              </div>
            </div>
          </article>
        `;
      }).join('');
      $('readerContent').innerHTML = headerHtml + cards;
    }

    if (ayahToScroll > 0) {
      const el = document.getElementById(`ayah-${ayahToScroll}`) || document.querySelector(`[data-ayah="${ayahToScroll}"]`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } else {
      window.scrollTo({ top: 0 });
    }
    observeReadingPosition(surahNum);
  }

  let ayahObserver = null;
  let savePosTimer = null;
  function observeReadingPosition(surahNum) {
    if (ayahObserver) ayahObserver.disconnect();
    if (!('IntersectionObserver' in window) || state.view === 'mushaf16') return;
    const targets = $('readerContent').querySelectorAll('[data-ayah]');
    if (!targets.length) return;
    // Wait for a real user scroll after initial load/jump so saved position isn't overwritten
    setTimeout(() => {
      if (state.currentSurah !== surahNum) return;
      const attach = () => {
        if (state.currentSurah !== surahNum) return;
        ayahObserver = new IntersectionObserver((entries) => {
          const visible = entries.find((e) => e.isIntersecting);
          if (!visible) return;
          const ayah = Number(visible.target.dataset.ayah);
          if (!ayah) return;
          clearTimeout(savePosTimer);
          savePosTimer = setTimeout(() => {
            state.lastRead = { surah: surahNum, ayah };
            state.highlightAyah = ayah;
            savePrefs();
          }, 300);
        }, { rootMargin: '-15% 0px -70% 0px', threshold: 0 });
        targets.forEach((el) => ayahObserver.observe(el));
      };
      window.addEventListener('scroll', attach, { once: true, passive: true });
    }, 600);
  }

  function setView(view) {
    state.view = view;
    savePrefs();
    document.querySelectorAll('.mode-btn').forEach((b) => b.classList.toggle('active', b.dataset.view === view));
    const is16 = view === 'mushaf16';
    $('readerContent').classList.toggle('hidden', is16);
    $('mushaf16Content').classList.toggle('hidden', !is16);
    document.querySelector('.surah-pager').classList.toggle('hidden', is16);
    $('tajweedLegend').classList.toggle('hidden', !state.tajweed || is16);
    if (is16) {
      renderMushaf16Page(state.m16Page);
    } else if (state.surahs.length) {
      openSurah(state.currentSurah, state.highlightAyah);
    }
  }

  async function renderMushaf16Page(pageNum) {
    const p = Math.max(0, Math.min(state.m16Total, Number(pageNum) || 0));
    state.m16Page = p;
    savePrefs();
    $('m16PageLabel').textContent = p === 0 ? 'Cover (0)' : `Page ${p} / ${state.m16Total}`;
    $('m16JumpInput').value = p;
    $('currentMeta').textContent = p === 0 ? '16-Line Cover' : `16-Line p.${p}`;
    $('m16PrevBtn').disabled = p <= 0;
    $('m16NextBtn').disabled = p >= state.m16Total;

    const statusEl = $('m16Status');
    const canvas = $('mushaf16Canvas');
    try {
      if (!state.m16Pdf) {
        statusEl.classList.remove('hidden');
        statusEl.textContent = 'Loading 16-Line Taj Company Mushaf...';
        const pdfjs = await import('./lib/pdf.min.mjs');
        pdfjs.GlobalWorkerOptions.workerSrc = './lib/pdf.worker.min.mjs';
        state.m16Pdf = await pdfjs.getDocument('data/quran16.pdf').promise;
        state.m16Total = state.m16Pdf.numPages - 1;
      }
      if (state.m16Task) {
        try { state.m16Task.cancel(); } catch (_) {}
      }
      const page = await state.m16Pdf.getPage(p + 1);
      const frameW = Math.max(300, $('m16Frame').clientWidth - 24);
      const baseVp = page.getViewport({ scale: 1 });
      const scale = (frameW / baseVp.width) * state.m16Zoom;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const vp = page.getViewport({ scale: scale * dpr });

      canvas.width = Math.floor(vp.width);
      canvas.height = Math.floor(vp.height);
      canvas.style.width = `${Math.floor(vp.width / dpr)}px`;
      canvas.style.height = `${Math.floor(vp.height / dpr)}px`;

      const ctx = canvas.getContext('2d');
      state.m16Task = page.render({ canvasContext: ctx, viewport: vp });
      await state.m16Task.promise;
      statusEl.classList.add('hidden');
    } catch (err) {
      if (err?.name !== 'RenderingCancelledException') {
        statusEl.classList.remove('hidden');
        statusEl.textContent = `Could not render 16-line page: ${err?.message || err}`;
      }
    }
  }

  function toggleBookmark(surah, ayah) {
    const idx = state.bookmarks.findIndex((b) => b.surah === surah && b.ayah === ayah);
    if (idx >= 0) {
      state.bookmarks.splice(idx, 1);
      showToast(`Removed bookmark ${surah}:${ayah}`);
    } else {
      state.bookmarks.unshift({ surah, ayah, ts: Date.now() });
      showToast(`Saved bookmark ${surah}:${ayah}`);
    }
    savePrefs();
    const btn = document.querySelector(`.bm-ayah[data-surah="${surah}"][data-ayah="${ayah}"]`);
    if (btn) {
      const saved = idx < 0;
      btn.classList.toggle('is-saved', saved);
      btn.title = saved ? 'Saved' : 'Save';
      const svg = btn.querySelector('svg');
      if (svg) svg.setAttribute('fill', saved ? 'currentColor' : 'none');
    }
  }

  function renderBookmarks() {
    const box = $('bookmarksList');
    if (!state.bookmarks.length) {
      box.innerHTML = '<div class="loading-state">No bookmarks yet. Tap Save on any verse.</div>';
      return;
    }
    box.innerHTML = state.bookmarks.map((b, idx) => {
      const s = state.surahs[b.surah - 1];
      const v = (state.bySurah[b.surah] || []).find((x) => x[1] === b.ayah);
      return `
        <div class="bookmark-item">
          <div class="ayah-head">
            <span class="ayah-badge">${esc(s ? s.t : `Surah ${b.surah}`)} ${b.surah}:${b.ayah}</span>
            <div class="ayah-actions">
              <button class="btn-primary btn-sm open-bm" data-surah="${b.surah}" data-ayah="${b.ayah}">Open</button>
              <button class="btn-ghost btn-sm del-bm" data-idx="${idx}">Delete</button>
            </div>
          </div>
          ${v ? `<div class="search-item-ar" dir="rtl" lang="ar">${esc(v[2])}</div>` : ''}
        </div>
      `;
    }).join('');
  }

  function runVerseSearch() {
    const raw = $('verseSearchInput').value.trim();
    const status = $('searchStatus');
    const out = $('searchResults');
    if (raw.length < 2) {
      status.textContent = 'Type at least 2 characters (or surah:ayah like 2:255)';
      out.innerHTML = '';
      return;
    }
    const ref = /^(\d+):(\d+)$/.exec(raw);
    let hits;
    if (ref) {
      const s = Number(ref[1]);
      const a = Number(ref[2]);
      hits = state.verses.filter((v) => v[0] === s && v[1] === a);
    } else {
      const qLow = raw.toLowerCase();
      const qAr = normalizeAr(raw);
      const qUr = normalizeUr(raw);
      const sc = state.searchScope;
      hits = [];
      for (let i = 0; i < state.verses.length; i++) {
        const v = state.verses[i];
        const matchUr = (sc === 'all' || sc === 'urdu' || sc === 'translations') && (
          normalizeUr(state.urJawadi[i] || '').includes(qUr) ||
          normalizeUr(state.urNajafi[i] || '').includes(qUr)
        );
        const matchAr = (sc === 'all' || sc === 'arabic') && normalizeAr(v[2]).includes(qAr);
        const matchEn = (sc === 'all' || sc === 'english' || sc === 'translations') && v[3].toLowerCase().includes(qLow);
        if (matchUr || matchAr || matchEn) {
          hits.push(v);
          if (hits.length >= 80) break;
        }
      }
    }
    status.textContent = hits.length === 80 ? 'Showing first 80 matches' : `${hits.length} match(es)`;
    out.innerHTML = hits.map((v) => {
      const s = state.surahs[v[0] - 1];
      const ur = getUrduText(v[0], v[1]);
      return `
        <div class="search-item">
          <div class="ayah-head">
            <span class="ayah-badge">${esc(s ? s.t : `Surah ${v[0]}`)} ${v[0]}:${v[1]}</span>
            <button class="btn-primary btn-sm jump-search" data-surah="${v[0]}" data-ayah="${v[1]}">Go to Verse</button>
          </div>
          <div class="search-item-ar" dir="rtl" lang="ar">${esc(cleanScript(v[2]))}</div>
          ${ur ? `<div class="ayah-ur" dir="rtl" lang="ur">${esc(ur)}</div>` : ''}
          <div class="ayah-en">${esc(v[3])}</div>
        </div>
      `;
    }).join('') || '<div class="loading-state">No matching verses found</div>';
  }

  function playAyah(surah, ayah) {
    const audio = $('ayahAudio');
    const pad = (n) => String(n).padStart(3, '0');
    state.audioPlaying = { surah, ayah };
    const sName = state.surahs[surah - 1]?.t || `Surah ${surah}`;
    $('audioLabel').textContent = `Playing ${sName} ${surah}:${ayah}`;
    $('audioToggleBtn').textContent = 'Pause';
    $('audioBar').classList.remove('hidden');

    audio.src = `https://everyayah.com/data/Alafasy_128kbps/${pad(surah)}${pad(ayah)}.mp3`;
    document.querySelectorAll('.ayah-card.active-audio').forEach((el) => el.classList.remove('active-audio'));
    document.getElementById(`ayah-${ayah}`)?.classList.add('active-audio');
    audio.play().catch(() => showToast('Audio requires internet connection'));
  }

  function stopAudio() {
    const audio = $('ayahAudio');
    audio.pause();
    audio.removeAttribute('src');
    state.audioPlaying = null;
    $('audioBar').classList.add('hidden');
    document.querySelectorAll('.ayah-card.active-audio').forEach((el) => el.classList.remove('active-audio'));
  }

  function setFullscreen(on) {
    document.body.classList.toggle('fullscreen-mode', on);
    $('exitFullscreenBtn').classList.toggle('hidden', !on);
    if (on) { $('sidebar').classList.remove('open'); $('sidebarBackdrop').classList.add('hidden'); }
  }

  function toggleFullscreen() {
    setFullscreen(!document.body.classList.contains('fullscreen-mode'));
  }

  function openModal(id) { $(id).classList.remove('hidden'); }
  function closeModals() { document.querySelectorAll('.modal').forEach((m) => m.classList.add('hidden')); }

  function bindEvents() {
    const toggleSidebar = (force) => {
      if (window.innerWidth >= 960) {
        state.sidebarCollapsed = force !== undefined ? !force : !state.sidebarCollapsed;
        document.body.classList.toggle('sidebar-collapsed', state.sidebarCollapsed);
        savePrefs();
        return;
      }
      const open = force !== undefined ? force : !$('sidebar').classList.contains('open');
      $('sidebar').classList.toggle('open', open);
      $('sidebarBackdrop').classList.toggle('hidden', !open);
    };
    $('menuBtn').addEventListener('click', () => toggleSidebar());
    $('sidebarBackdrop').addEventListener('click', () => toggleSidebar(false));

    const resizer = $('sidebarResizer');
    let resizing = false;
    resizer.addEventListener('pointerdown', (e) => {
      resizing = true;
      resizer.setPointerCapture(e.pointerId);
    });
    resizer.addEventListener('pointermove', (e) => {
      if (!resizing) return;
      const w = Math.max(190, Math.min(480, Math.round(e.clientX)));
      state.sidebarWidth = w;
      document.documentElement.style.setProperty('--sidebar-w', `${w}px`);
    });
    resizer.addEventListener('pointerup', () => {
      if (resizing) { resizing = false; savePrefs(); }
    });

    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.activeTab = btn.dataset.tab;
        document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b === btn));
        renderIndex();
      });
    });

    $('indexFilter').addEventListener('input', renderIndex);

    $('indexList').addEventListener('click', (e) => {
      const btn = e.target.closest('.index-item');
      if (!btn) return;
      toggleSidebar(false);
      if (state.view === 'mushaf16' && btn.dataset.juz) {
        const jNum = Number(btn.dataset.juz);
        if (JUZ_PAGES_16[jNum - 1] !== undefined) return renderMushaf16Page(JUZ_PAGES_16[jNum - 1]);
      }
      if (state.view === 'mushaf16') setView('mushaf');
      if (btn.dataset.surah) openSurah(Number(btn.dataset.surah), 0);
      else if (btn.dataset.jumpSurah) openSurah(Number(btn.dataset.jumpSurah), Number(btn.dataset.jumpAyah));
    });

    document.querySelectorAll('.mode-btn').forEach((btn) => {
      btn.addEventListener('click', () => setView(btn.dataset.view));
    });

    $('prevSurahBtn').addEventListener('click', () => state.currentSurah > 1 && openSurah(state.currentSurah - 1));
    $('nextSurahBtn').addEventListener('click', () => state.currentSurah < 114 && openSurah(state.currentSurah + 1));

    $('resumeBtn').addEventListener('click', () => {
      if (state.lastRead) openSurah(state.lastRead.surah, state.lastRead.ayah);
      $('resumeBanner').classList.add('hidden');
    });

    $('readerContent').addEventListener('click', (e) => {
      if (e.target.id === 'playSurahBtn') return playAyah(state.currentSurah, 1);
      if (e.target.id === 'bannerFsBtn') return toggleFullscreen();
      if (e.target.id === 'quickTajweedBtn') {
        state.tajweed = !state.tajweed;
        applySettings();
        savePrefs();
        openSurah(state.currentSurah, state.highlightAyah);
        return;
      }
      if (e.target.id === 'quickEnToggle') {
        const show = e.target.checked;
        const m = state.translationMode;
        if (show) {
          state.translationMode = m === 'ur_najafi' ? 'both_najafi' : (m === 'off' ? 'en' : (m === 'en' ? 'en' : 'both_jawadi'));
        } else {
          state.translationMode = m === 'both_najafi' ? 'ur_najafi' : (m === 'en' ? 'off' : (m === 'both_jawadi' ? 'ur_jawadi' : m));
        }
        applySettings();
        savePrefs();
        openSurah(state.currentSurah, state.highlightAyah);
        return;
      }
      const bm = e.target.closest('.bm-ayah');
      if (bm) return toggleBookmark(Number(bm.dataset.surah), Number(bm.dataset.ayah));
      const mushafAyah = e.target.closest('.mushaf-ayah');
      if (mushafAyah) {
        openAyahSheet(Number(mushafAyah.dataset.surah), Number(mushafAyah.dataset.ayah));
        return;
      }
      const cp = e.target.closest('.copy-ayah');
      if (cp) return copyVerse(Number(cp.dataset.surah), Number(cp.dataset.ayah));
      const sh = e.target.closest('.share-ayah');
      if (sh) return shareVerse(Number(sh.dataset.surah), Number(sh.dataset.ayah));
      const pl = e.target.closest('.play-ayah');
      if (pl) playAyah(Number(pl.dataset.surah), Number(pl.dataset.ayah));
    });

    $('fullscreenBtn').addEventListener('click', toggleFullscreen);
    $('exitFullscreenBtn').addEventListener('click', () => setFullscreen(false));
    $('searchOpenBtn').addEventListener('click', () => { openModal('searchModal'); $('verseSearchInput').focus(); });
    $('quickBookmarkBtn').addEventListener('click', () => {
      toggleBookmark(state.currentSurah, state.highlightAyah || 1);
      if (state.view === 'mushaf') openSurah(state.currentSurah, state.highlightAyah);
    });
    $('addCurrentBmBtn').addEventListener('click', () => {
      toggleBookmark(state.currentSurah, state.highlightAyah || 1);
      renderBookmarks();
      if (state.view === 'mushaf') openSurah(state.currentSurah, state.highlightAyah);
    });
    $('bookmarksOpenBtn').addEventListener('click', () => { renderBookmarks(); openModal('bookmarksModal'); });
    $('settingsOpenBtn').addEventListener('click', () => openModal('settingsModal'));

    document.querySelectorAll('.mnav-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const act = btn.dataset.action;
        if (act === 'index') toggleSidebar();
        else if (act === 'search') { openModal('searchModal'); $('verseSearchInput').focus(); }
        else if (act === 'pdf') setView(state.view === 'mushaf16' ? 'mushaf' : 'mushaf16');
        else if (act === 'bookmarks') { renderBookmarks(); openModal('bookmarksModal'); }
        else if (act === 'settings') openModal('settingsModal');
      });
    });

    document.querySelectorAll('.close-modal').forEach((b) => b.addEventListener('click', closeModals));
    document.querySelectorAll('.modal').forEach((m) => {
      m.addEventListener('click', (e) => { if (e.target === m) closeModals(); });
    });

    $('verseSearchInput').addEventListener('input', runVerseSearch);
    document.querySelectorAll('.chip-btn[data-scope]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.searchScope = btn.dataset.scope;
        document.querySelectorAll('.chip-btn[data-scope]').forEach((b) => b.classList.toggle('active', b === btn));
        runVerseSearch();
      });
    });

    $('sheetCloseBtn').addEventListener('click', () => $('ayahSheet').classList.add('hidden'));
    $('sheetPlayBtn').addEventListener('click', () => {
      if (state.sheetTarget) playAyah(state.sheetTarget.surah, state.sheetTarget.ayah);
    });
    $('sheetCopyBtn').addEventListener('click', () => {
      if (state.sheetTarget) copyVerse(state.sheetTarget.surah, state.sheetTarget.ayah);
    });
    $('sheetBmBtn').addEventListener('click', () => {
      if (!state.sheetTarget) return;
      const { surah, ayah } = state.sheetTarget;
      toggleBookmark(surah, ayah);
      const isSaved = state.bookmarks.some((b) => b.surah === surah && b.ayah === ayah);
      $('sheetBmBtn').textContent = isSaved ? 'Saved' : 'Bookmark';
      if (state.view === 'mushaf') openSurah(state.currentSurah, state.highlightAyah);
    });
    $('searchResults').addEventListener('click', (e) => {
      const btn = e.target.closest('.jump-search');
      if (!btn) return;
      closeModals();
      if (state.view === 'mushaf16') setView('mushaf');
      openSurah(Number(btn.dataset.surah), Number(btn.dataset.ayah));
    });

    $('bookmarksList').addEventListener('click', (e) => {
      const open = e.target.closest('.open-bm');
      if (open) {
        closeModals();
        if (state.view === 'mushaf16') setView('mushaf');
        openSurah(Number(open.dataset.surah), Number(open.dataset.ayah));
      }
      const del = e.target.closest('.del-bm');
      if (del) {
        state.bookmarks.splice(Number(del.dataset.idx), 1);
        savePrefs();
        renderBookmarks();
      }
    });

    const onFontChange = (e) => {
      state.font = e.target.value;
      applySettings();
      savePrefs();
    };
    $('fontSelect').addEventListener('change', onFontChange);
    $('quickFontSelect').addEventListener('change', onFontChange);
    document.querySelectorAll('.pill-btn[data-theme]').forEach((b) => {
      b.addEventListener('click', () => {
        state.theme = b.dataset.theme;
        applySettings();
        savePrefs();
      });
    });
    $('fontSizeRange').addEventListener('input', (e) => {
      state.fontSize = Number(e.target.value);
      applySettings();
      savePrefs();
    });
    $('urduSizeRange').addEventListener('input', (e) => {
      state.urduSize = Number(e.target.value);
      applySettings();
      savePrefs();
    });
    $('enSizeRange').addEventListener('input', (e) => {
      state.enSize = Number(e.target.value);
      applySettings();
      savePrefs();
    });
    $('arColorInput').addEventListener('input', (e) => {
      state.arColor = e.target.value;
      applySettings();
      savePrefs();
    });
    $('urColorInput').addEventListener('input', (e) => {
      state.urColor = e.target.value;
      applySettings();
      savePrefs();
    });
    $('enColorInput').addEventListener('input', (e) => {
      state.enColor = e.target.value;
      applySettings();
      savePrefs();
    });
    $('resetColorsBtn').addEventListener('click', () => {
      state.arColor = '#000000';
      state.urColor = '#000000';
      state.enColor = '#000000';
      applySettings();
      savePrefs();
    });
    $('lineHeightRange').addEventListener('input', (e) => {
      state.lineHeight = Number(e.target.value);
      applySettings();
      savePrefs();
    });
    $('translationSelect').addEventListener('change', (e) => {
      state.translationMode = e.target.value;
      savePrefs();
      openSurah(state.currentSurah, state.highlightAyah);
    });
    $('tajweedToggle').addEventListener('change', (e) => {
      state.tajweed = e.target.checked;
      applySettings();
      savePrefs();
      openSurah(state.currentSurah, state.highlightAyah);
    });
    $('justifyToggle').addEventListener('change', (e) => {
      state.justifyMushaf = e.target.checked;
      savePrefs();
      openSurah(state.currentSurah, state.highlightAyah);
    });

    const audio = $('ayahAudio');
    audio.addEventListener('ended', () => {
      if (!state.audioPlaying) return;
      const { surah, ayah } = state.audioPlaying;
      const maxAyah = state.surahs[surah - 1]?.c || 0;
      if (ayah < maxAyah) playAyah(surah, ayah + 1);
      else stopAudio();
    });
    $('audioToggleBtn').addEventListener('click', () => {
      if (audio.paused) { audio.play(); $('audioToggleBtn').textContent = 'Pause'; }
      else { audio.pause(); $('audioToggleBtn').textContent = 'Resume'; }
    });
    $('audioPrevBtn').addEventListener('click', () => {
      if (state.audioPlaying && state.audioPlaying.ayah > 1) playAyah(state.audioPlaying.surah, state.audioPlaying.ayah - 1);
    });
    $('audioNextBtn').addEventListener('click', () => {
      if (!state.audioPlaying) return;
      const maxAyah = state.surahs[state.audioPlaying.surah - 1]?.c || 0;
      if (state.audioPlaying.ayah < maxAyah) playAyah(state.audioPlaying.surah, state.audioPlaying.ayah + 1);
    });
    $('audioStopBtn').addEventListener('click', stopAudio);

    $('m16PrevBtn').addEventListener('click', () => state.m16Page > 0 && renderMushaf16Page(state.m16Page - 1));
    $('m16NextBtn').addEventListener('click', () => state.m16Page < state.m16Total && renderMushaf16Page(state.m16Page + 1));
    $('m16JumpBtn').addEventListener('click', () => renderMushaf16Page($('m16JumpInput').value));
    $('m16JumpInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') renderMushaf16Page($('m16JumpInput').value); });
    $('m16ZoomInBtn').addEventListener('click', () => { state.m16Zoom = Math.min(2.2, +(state.m16Zoom + 0.2).toFixed(1)); renderMushaf16Page(state.m16Page); });
    $('m16ZoomOutBtn').addEventListener('click', () => { state.m16Zoom = Math.max(0.8, +(state.m16Zoom - 0.2).toFixed(1)); renderMushaf16Page(state.m16Page); });
    $('m16FsBtn').addEventListener('click', toggleFullscreen);

    let touchX = 0;
    $('m16Frame').addEventListener('touchstart', (e) => { touchX = e.changedTouches[0].clientX; }, { passive: true });
    $('m16Frame').addEventListener('touchend', (e) => {
      const dx = e.changedTouches[0].clientX - touchX;
      if (Math.abs(dx) < 55 || state.m16Zoom > 1.05) return;
      if (dx > 0 && state.m16Page < state.m16Total) renderMushaf16Page(state.m16Page + 1);
      else if (dx < 0 && state.m16Page > 0) renderMushaf16Page(state.m16Page - 1);
    }, { passive: true });

    document.addEventListener('keydown', (e) => {
      if (e.target.matches('input, select, textarea')) return;
      if (e.key === '/') { e.preventDefault(); openModal('searchModal'); $('verseSearchInput').focus(); }
      else if (e.key === 'f' || e.key === 'F') toggleFullscreen();
      else if (e.key === 'Escape' && document.body.classList.contains('fullscreen-mode')) setFullscreen(false);
      else if (e.key === 'ArrowLeft') {
        if (state.view === 'mushaf16' && state.m16Page < state.m16Total) renderMushaf16Page(state.m16Page + 1);
        else if (state.view !== 'mushaf16' && state.currentSurah < 114) openSurah(state.currentSurah + 1);
      } else if (e.key === 'ArrowRight') {
        if (state.view === 'mushaf16' && state.m16Page > 0) renderMushaf16Page(state.m16Page - 1);
        else if (state.view !== 'mushaf16' && state.currentSurah > 1) openSurah(state.currentSurah - 1);
      }
    });
  }

  init();
})();
