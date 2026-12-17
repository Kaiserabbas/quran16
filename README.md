# Quran 16 — Digital Mushaf

A fast, offline-first, mobile-friendly Quran web application featuring the **16-Line Taj Company Mushaf** alongside **6,236 searchable Arabic verses**, **Shia Urdu translations**, **English translation**, **Tajweed color rules**, **11 bundled Quranic fonts**, and **local bookmarks**.

Repository: https://github.com/Kaiserabbas/quran16

## Features

- **Three Reading Modes**
  - **Mushaf View (Default):** Continuous RTL Arabic flow inside a double-framed Mushaf border, with an ornate 3-part SVG Surah cartouche and a tap-to-inspect bottom Ayah Quick Sheet.
  - **16-Line Exact PDF View:** Renders all 559 pages (`Cover` + `1–558`) of the 16-Line Taj Company Mushaf locally via bundled PDF.js (`lib/pdf.min.mjs` + `lib/pdf.worker.min.mjs`) with RTL Prev/Next, page jump, zoom, touch swipe, Juz 1–30 page sync, and Day/Sepia/Night filters.
  - **Verses View:** Verse-by-verse cards with Arabic text, Shia Urdu translation, toggleable English translation, and lower-left icon actions (**Play**, **Copy**, **Share**, **Save**).

- **Shia Urdu Translations (100% Offline)**
  - **Allama Syed Zeeshan Haider Jawadi** (`data/ur_jawadi.json`)
  - **Allama Muhammad Hussain Najafi** (`data/ur_najafi.json`)
  - Switch between Urdu only, Urdu + English, English only, or Arabic only in Settings, plus a quick **English** checkbox in the Surah banner.

- **Comprehensive Search (`6,236` Verses)**
  - Filter by **All**, **Urdu + English**, **Urdu (Shia)**, **English**, **Arabic**, or direct `surah:ayah` references (e.g. `2:255`).
  - Diacritic-insensitive Arabic normalization and Urdu character normalization (`ی`/`ي`, `ک`/`ك`, `ہ`/`ه`/`ۃ`).

- **Typography, Themes & Ergonomics**
  - **11 Bundled Fonts (`fonts/`):** `Noorehira` (Taj 16-Line), `Noorehidayat` (Taj Classic), `IndoPakNastaliq`, `PDMSSaleem`, `AlQalamMajeed`, `Muhammadi`, `Noorehuda`, `AmiriQuran`, `Scheherazade`, `UthmanicHafs`, and `NotoNastaliq`.
  - **Independent Font Sizes & Colors:** Separate size sliders and color pickers (default `#000000`) for Arabic, Urdu, and English.
  - **5 Themes:** **Sky Blue** (default), **Ivory**, **Sage**, **Sepia**, and **Night**.
  - **Tajweed Color Rules:** Color-coded spans from `data/tajweed/` with a 6-rule legend bar.
  - **Navigation & Audio:** 114 Surahs, 30 Juz, 558 Rukus, 15 Sajdah Tilawah quick-jumps, collapsible & cursor-resizable desktop sidebar, Full Screen reading mode (`F` / `Esc`), and continuous Ayah audio playback (requires internet for `everyayah.com`).

## Data Sources

- **Quran Text, Tajweed & English:** [semarketir/quranjson](https://github.com/semarketir/quranjson)
- **Ruku Boundaries & Metadata:** [gaitco/quran-database](https://github.com/gaitco/quran-database)
- **Shia Urdu Translations:** [fawazahmed0/quran-api](https://github.com/fawazahmed0/quran-api) (Tanzil editions for Allama Syed Zeeshan Haider Jawadi & Allama Muhammad Hussain Najafi)
- **PDF Rendering:** [PDF.js](https://mozilla.github.io/pdf.js/) (`pdfjs-dist@4.10.38`)

## Running Locally

Serve the directory over HTTP (required for `fetch()` and ES module PDF.js worker):

```bash
python -m http.server 8765
```

Then open `http://localhost:8765` in your browser.

You can also serve it with another static server, for example:

```bash
npx serve .
```

## Project Structure

- `index.html` - Main application interface
- `app.js` - Application state, navigation, search, audio, and rendering
- `styles.css` - Themes, typography, layout, and responsive styles
- `manifest.json` - Progressive web app metadata
- `data/` - Surah, Juz, Ruku, verse, translation, and Tajweed data
- `fonts/` - Bundled Quranic fonts
- `lib/` - Bundled PDF.js module and worker

## Notes

- All Quran text, translations, fonts, and PDF assets are served locally.
- Ayah audio uses `everyayah.com` and therefore requires an internet connection.
- Bookmarks and reading preferences are stored in browser `localStorage`.

## Author

- **Qaisar Abbas**
- WhatsApp: `+92 335 6620276`
- Profile: https://qaisar-resume.netlify.app/
