# Schema & Architecture — Portfolio Francesco Bertolo

Portfolio statico bilingue (`IT` / `EN`) in vanilla HTML/CSS/JS guidato da JSON, pronto per GitHub Pages.

## Struttura File

```text
.
├── index.html          # Home (Hero + Selected Works featured)
├── works.html          # Archivio progetti con filtri, ricerca live e sync URL
├── project.html        # Template dinamico scheda progetto (?slug=...) + Prev/Next
├── about.html          # Pagina About (testi, esperienze, formazione, lingue)
├── contacts.html       # Pagina Contatti
├── css/style.css       # Stili del prototipo + classi additive per blocchi/filtri
├── data/
│   ├── site.json       # Testi globali IT/EN, categorie, servizi, nav, hero, about, contatti, footer
│   └── projects.json   # Lista progetti con metadati e blocks[] modulari
├── js/
│   ├── renderer.js     # Renderer modulare riutilizzabile (anche per futuro /admin)
│   └── main.js         # Loader JSON anti-cache, routing/filtri, switch IT/EN senza reload
├── fonts/              # Font locali Favorit
├── img/                # Asset locali (percorsi relativi ./img/... o ./assets/...)
├── .gitignore          # Esclude .env, .env.*, *.local.js, secrets.*, .DS_Store
└── .nojekyll           # Disabilita Jekyll su GitHub Pages
```

> Tutti i percorsi sono relativi (`./data/...`, `./css/...`, `./js/...`). I JSON sono caricati con anti-cache (`?t=${Date.now()}`).

---

## Convenzione Bilingue (`{ "it": "...", "en": "..." }`)

Ogni testo visibile nei JSON usa un oggetto bilingue:
```json
{ "it": "Testo italiano", "en": "English text" }
```
Se una lingua è vuota (`""`), `PortfolioRenderer.t(val, lang)` applica automaticamente il fallback sull'altra lingua.
La lingua attiva è salvata in `localStorage` (`fb_lang`) e supporta `?lang=it` / `?lang=en`.

---

## Schema `data/site.json`

- `brandName`: string
- `favicon`: string (percorso relativo icona browser, es. `"./assets/favicon.png"`)
- `seo`: titoli e meta description IT/EN per tutte le pagine
- `nav`: etichette IT/EN (`works`, `about`, `contacts`, `menu`, `close`, aria-label)
- `categories[]`: `{ "id": "product" | "communication" | "experimental", "label": { "it", "en" } }`
- `services[]`: `{ "id": "product-design" | "brand-identity" | "graphic-design" | "exhibit-design" | "visual-research", "label": { "it", "en" } }`
- `home`: `heroStatement` (con link `[parola](url)`), `heroCta`, `moreWorks`, `clientLabel`, `serviceLabel`
- `works`: etichette barra filtri multi-selezione (`allCategories`, `filters[]`, `resetFilters`, `emptyState`, `workTogether`)
- `projectDetail`: etichette metadati (`clientLabel`, `categoryLabel`, `roleLabel`, `contextLabel`, `teamLabel`, `yearLabel`, `creditsLabel`, `seeMoreLabel`, `prev`, `next`, `notFoundTitle`, `notFoundText`)
- `about`: `paragraph1`, `paragraph2`, `headings`, `experiences[]`, `education[]`, `languages[]`, `cta`
- `contacts`: `emailLabel`, `email`, `phoneLabel`, `phone`, `socials[]`, `credit`
- `footer`: `links[]` (`{ "label": { "it", "en" }, "url": "..." }`)

---

## Schema `data/projects.json`

Array di oggetti progetto:

```json
{
  "id": "multi-3-5",
  "slug": "multi-3-5",
  "status": "published",
  "featured": true,
  "order": 1,
  "title": { "it": "...", "en": "..." },
  "subtitle": { "it": "...", "en": "..." },
  "client": { "it": "...", "en": "..." },
  "year": "2025",
  "cover": "./assets/multi-cover.jpg",
  "coverVideo": "./assets/projects/multi-3-5/cover-hover.mp4",
  "heroMedia": "./assets/projects/multi-3-5/hero.webp",
  "hoverSlides": [],
  "categories": ["product"],
  "service": "product-design",
  "searchFilters": ["prototyping", "3d"],
  "tags": [{ "it": "prototipazione", "en": "prototyping" }],
  "meta": {
    "roleOrCourse": { "it": "...", "en": "..." },
    "context": { "it": "...", "en": "..." },
    "team": { "it": "...", "en": "..." }
  },
  "credits": { "it": "...", "en": "..." },
  "seeMore": [
    { "label": { "it": "Sottosuola", "en": "Sottosuola" }, "url": "project.html?slug=sottosuola" },
    { "label": { "it": "Behance", "en": "Behance" }, "url": "https://www.behance.net/..." }
  ],
  "blocks": []
}
```

- `status`: `"published"` (visibile su Home, Works, Project) oppure `"draft"` (nascosto).
- `featured`: `true` per comparire in `Selected works` nella Home, ordinati per `order`.

### Moduli in `blocks[]`

1. **`text`**: `{ "type": "text", "label": {it,en}, "text": {it,en}, "layout": {...} }`
2. **`image-single`**: `{ "type": "image-single", "src": "...", "alt": {it,en}, "caption": {it,en}, "layout": {...} }`
3. **`image-grid`**: `{ "type": "image-grid", "columns": 2|3|4, "items": [{ "src", "alt", "caption" }], "layout": {...} }`
4. **`special`** (`image-asymmetric`): `{ "type": "special", "items": [halfTop, halfBottom, tallRight], "layout": {...} }`
5. **`split`**: `{ "type": "split", "src": "...", "alt": {it,en}, "caption": {it,en}, "label": {it,en}, "text": {it,en}, "layout": {...} }`
6. **`video`**: `{ "type": "video", "src": "...", "poster": "...", "alt": {it,en}, "caption": {it,en}, "autoplay": true, "loop": true, "muted": true, "controls": false, "layout": {...} }` (supporta file `.mp4`/`.webm`/`.mov` o URL YouTube/Vimeo)
7. **`spacer`**: `{ "type": "spacer", "layout": { "spacing": "none"|"small"|"medium"|"large" } }`

### Opzioni `layout` per blocco (classi CSS)

- `width`: `"full-bleed"` | `"wide"` | `"narrow"` → `.block--width-*`
- `ratio` (`split`): `"50-50"` | `"40-60"` | `"60-40"` | `"30-70"` → `.block--ratio-*` (+ `"reverse": true` → `.block--reverse`)
- `spacing`: `"none"` | `"small"` | `"medium"` | `"large"` → `.block--spacing-*`
- `textAlign`: `"left"` | `"center"` | `"right"` → `.block--align-*`
- `aspectRatio`: `"auto"` | `"16-9"` | `"4-3"` | `"1-1"` | `"4-5"` | `"7-8"` | `"9-16"` → `.block--aspect-*`

---

## Sintassi `[testo](url)` e `js/renderer.js`

`js/renderer.js` espone `window.PortfolioRenderer`:

- `PortfolioRenderer.t(value, lang)` — risolve `{ it, en }` con fallback automatico.
- `PortfolioRenderer.renderRichText(str, options)` — esegue escape HTML, blocca schemi non sicuri (`javascript:`, `data:`, `vbscript:`) e converte `[parola](url)` in `<a>`:
  - Link interni (`works.html?cat=product`, `#sezione`, `./...`): stessa scheda.
  - Link esterni (`http://`, `https://`): `target="_blank" rel="noopener noreferrer"`.
  - `mailto:` e `tel:`: supportati nella stessa scheda.
  - `options.linkClass`: classe CSS applicata ai link (es. `"hero__word hero__word--underline"`, `"about-hero__link"`, `"rich-link"`).
- `PortfolioRenderer.renderProjectBlocks(blocks, lang, options)` — genera l'HTML dei blocchi modulari (`options.animate = false` utile per l'anteprima live in `/admin`).
