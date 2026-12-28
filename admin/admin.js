(function () {
  'use strict';

  const SESSION_STORAGE_KEY = 'fb_portfolio_admin_session_v1';
  const LOCAL_STORAGE_KEY = 'fb_portfolio_admin_local_v1';
  const GITHUB_API = 'https://api.github.com';
  const WEBP_MAX_DIMENSION = 2600;
  const WEBP_QUALITY = 0.92;

  const BLOCK_TYPES = [
    {
      type: 'text',
      label: 'Testo',
      desc: 'Titolo + paragrafo',
      svg: '<svg viewBox="0 0 44 28" fill="none" stroke="currentColor" stroke-width="1.6"><line x1="6" y1="7" x2="18" y2="7"/><line x1="6" y1="13" x2="38" y2="13"/><line x1="6" y1="18" x2="38" y2="18"/><line x1="6" y1="23" x2="28" y2="23"/></svg>',
    },
    {
      type: 'image-single',
      label: 'Immagine',
      desc: '1 foto singola',
      svg: '<svg viewBox="0 0 44 28" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="4" y="4" width="36" height="20" rx="2"/><circle cx="13" cy="11" r="2"/><path d="M8 21l8-7 6 5 5-4 9 6"/></svg>',
    },
    {
      type: 'image-grid',
      label: 'Griglia',
      desc: '2, 3 o 4 colonne',
      svg: '<svg viewBox="0 0 44 28" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="4" y="5" width="10" height="18" rx="1.5"/><rect x="17" y="5" width="10" height="18" rx="1.5"/><rect x="30" y="5" width="10" height="18" rx="1.5"/></svg>',
    },
    {
      type: 'special',
      label: 'Asimmetrico',
      desc: '2 SX + 1 alta DX',
      svg: '<svg viewBox="0 0 44 28" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="4" y="4" width="17" height="9" rx="1.5"/><rect x="4" y="15" width="17" height="9" rx="1.5"/><rect x="23" y="4" width="17" height="20" rx="1.5"/></svg>',
    },
    {
      type: 'split',
      label: 'Split',
      desc: 'Media + testo',
      svg: '<svg viewBox="0 0 44 28" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="4" y="4" width="17" height="20" rx="1.5"/><line x1="25" y1="8" x2="35" y2="8"/><line x1="25" y1="14" x2="40" y2="14"/><line x1="25" y1="19" x2="40" y2="19"/><line x1="25" y1="24" x2="34" y2="24"/></svg>',
    },
    {
      type: 'video',
      label: 'Video',
      desc: 'MP4 o YouTube/Vimeo',
      svg: '<svg viewBox="0 0 44 28" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="4" y="4" width="36" height="20" rx="2"/><polygon points="19,10 19,18 27,14" fill="currentColor" stroke="none"/></svg>',
    },
    {
      type: 'spacer',
      label: 'Spaziatore',
      desc: 'Spazio verticale',
      svg: '<svg viewBox="0 0 44 28" fill="none" stroke="currentColor" stroke-width="1.5"><line x1="6" y1="5" x2="38" y2="5" stroke-dasharray="3 2"/><line x1="6" y1="23" x2="38" y2="23" stroke-dasharray="3 2"/><line x1="22" y1="9" x2="22" y2="19"/><polyline points="19,12 22,9 25,12"/><polyline points="19,16 22,19 25,16"/></svg>',
    },
  ];

  const LAYOUT_WIDTHS = ['wide', 'narrow', 'full-bleed'];
  const LAYOUT_SPACINGS = ['none', 'small', 'medium', 'large'];
  const LAYOUT_ALIGNS = ['left', 'center', 'right'];
  const LAYOUT_ASPECTS = ['auto', '16-9', '4-3', '1-1', '4-5', '7-8', '9-16'];
  const LAYOUT_RATIOS = ['50-50', '40-60', '60-40', '30-70'];

  const state = {
    auth: {
      owner: 'francescobertolo03-dev',
      repo: 'Prova-portfolio-1',
      branch: 'main',
      token: '',
      remember: false,
      userLogin: '',
    },
    site: null,
    projects: [],
    shas: {
      site: null,
      projects: null,
    },
    activeTab: 'site',
    activeSiteSection: 'home',
    selectedProjectIndex: 0,
    projectFilterQuery: '',
    projectStatusFilter: 'all',
    autoSync: {
      slug: false,
      id: false,
    },
    collapsedBlocks: new Set(),
    pendingAssets: new Map(), // jsonPath -> { jsonPath, repoPath, blob, base64, objectUrl, sizeKB, originalSizeKB, width, height }
    publishedCache: new Map(), // jsonPath -> objectUrl (keeps preview working during GitHub Pages 30-60s rebuild)
    isDirty: false,
    preview: {
      open: false,
      device: 'desktop',
      lang: 'it',
      page: 'project',
    },
    visual: {
      selectedTarget: 'meta',
      device: 'desktop',
      lang: 'it',
      scrollY: 0,
    },
    linkEditor: null, // { textarea, onChange, rangeStart, rangeEnd, existingMatch }
  };

  /* ==========================================================================
   * DOM REFERENCES
   * ========================================================================== */
  const els = {
    loginView: document.getElementById('loginView'),
    loginForm: document.getElementById('loginForm'),
    loginOwner: document.getElementById('loginOwner'),
    loginRepo: document.getElementById('loginRepo'),
    loginBranch: document.getElementById('loginBranch'),
    loginToken: document.getElementById('loginToken'),
    toggleTokenVisibility: document.getElementById('toggleTokenVisibility'),
    loginRemember: document.getElementById('loginRemember'),
    loginStatus: document.getElementById('loginStatus'),
    loginSubmitBtn: document.getElementById('loginSubmitBtn'),

    appView: document.getElementById('appView'),
    repoBadge: document.getElementById('repoBadge'),
    syncBadge: document.getElementById('syncBadge'),
    projectsCountBadge: document.getElementById('projectsCountBadge'),
    tabButtons: Array.from(document.querySelectorAll('.tab-btn')),
    panelSite: document.getElementById('panelSite'),
    panelProjects: document.getElementById('panelProjects'),
    panelEditor: document.getElementById('panelEditor'),
    panelVisual: document.getElementById('panelVisual'),
    mainContainer: document.querySelector('.main-container'),

    btnPreview: document.getElementById('btnPreview'),
    btnJsonMenu: document.getElementById('btnJsonMenu'),
    btnReload: document.getElementById('btnReload'),
    btnPublish: document.getElementById('btnPublish'),
    btnLogout: document.getElementById('btnLogout'),

    linkPopover: document.getElementById('linkPopover'),
    lpClose: document.getElementById('lpClose'),
    lpText: document.getElementById('lpText'),
    lpType: document.getElementById('lpType'),
    lpTargetSelectWrap: document.getElementById('lpTargetSelectWrap'),
    lpTargetSelect: document.getElementById('lpTargetSelect'),
    lpCustomWrap: document.getElementById('lpCustomWrap'),
    lpCustomInput: document.getElementById('lpCustomInput'),
    lpUrl: document.getElementById('lpUrl'),
    lpRemove: document.getElementById('lpRemove'),
    lpCancel: document.getElementById('lpCancel'),
    lpApply: document.getElementById('lpApply'),

    jsonModal: document.getElementById('jsonModal'),
    jsonModalClose: document.getElementById('jsonModalClose'),
    btnExportSite: document.getElementById('btnExportSite'),
    btnExportProjects: document.getElementById('btnExportProjects'),
    btnExportBundle: document.getElementById('btnExportBundle'),
    jsonImportInput: document.getElementById('jsonImportInput'),
    jsonImportFeedback: document.getElementById('jsonImportFeedback'),

    publishModal: document.getElementById('publishModal'),
    publishModalClose: document.getElementById('publishModalClose'),
    publishSummary: document.getElementById('publishSummary'),
    publishLog: document.getElementById('publishLog'),
    publishDoneBanner: document.getElementById('publishDoneBanner'),
    publishCancelBtn: document.getElementById('publishCancelBtn'),
    publishConfirmBtn: document.getElementById('publishConfirmBtn'),

    previewOverlay: document.getElementById('previewOverlay'),
    pvPageSelect: document.getElementById('pvPageSelect'),
    pvProjectSelect: document.getElementById('pvProjectSelect'),
    pvStage: document.getElementById('pvStage'),
    pvFrame: document.getElementById('pvFrame'),
    pvRefreshBtn: document.getElementById('pvRefreshBtn'),
    pvCloseBtn: document.getElementById('pvCloseBtn'),

    toastContainer: document.getElementById('toastContainer'),
  };

  /* ==========================================================================
   * UTILITIES
   * ========================================================================== */
  function escapeHtml(str) {
    if (str == null) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function slugify(value) {
    return String(value || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .replace(/-{2,}/g, '-');
  }

  function sanitizeFilename(name) {
    const base = String(name || 'image').replace(/\.[^.]+$/, '');
    return slugify(base) || 'image';
  }

  function ensureBi(val, fallback) {
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      return {
        it: typeof val.it === 'string' ? val.it : '',
        en: typeof val.en === 'string' ? val.en : '',
      };
    }
    if (typeof val === 'string') {
      return { it: val, en: val };
    }
    const def = typeof fallback === 'string' ? fallback : '';
    return { it: def, en: def };
  }

  function base64ToUtf8(b64) {
    const clean = String(b64 || '').replace(/\s+/g, '');
    const bin = atob(clean);
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return new TextDecoder('utf-8').decode(bytes);
  }

  function utf8ToBase64(str) {
    const bytes = new TextEncoder().encode(str);
    return uint8ToBase64(bytes);
  }

  function uint8ToBase64(bytes) {
    let bin = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(bin);
  }

  function toRepoPath(src) {
    return String(src || '')
      .trim()
      .replace(/^\.\//, '')
      .replace(/^\/+/, '');
  }

  function toJsonAssetPath(repoPath) {
    const clean = toRepoPath(repoPath);
    return clean ? `./${clean}` : '';
  }

  function normalizeMediaJsonPath(raw) {
    const val = String(raw || '').trim();
    if (!val) return '';
    if (/^https?:\/\//i.test(val)) return val;
    if (/^\/(assets|img)\//i.test(val)) return '.' + val;
    if (/^\.\.\/(assets|img)\//i.test(val)) return './' + val.slice(3);
    if (/^(assets|img)\//i.test(val)) return './' + val;
    return val;
  }

  function getSiteRootUrl() {
    let href = window.location.href.split('#')[0].split('?')[0];
    if (/\/admin$/i.test(href)) {
      href += '/';
    }
    return new URL('../', href).href;
  }

  function resolveAssetUrlForDisplay(src) {
    const trimmed = String(src || '').trim();
    if (!trimmed) return '';
    if (state.pendingAssets.has(trimmed)) {
      return state.pendingAssets.get(trimmed).objectUrl;
    }
    const normalizedDot = `./${toRepoPath(trimmed)}`;
    if (state.pendingAssets.has(normalizedDot)) {
      return state.pendingAssets.get(normalizedDot).objectUrl;
    }
    if (state.publishedCache.has(trimmed)) {
      return state.publishedCache.get(trimmed);
    }
    if (state.publishedCache.has(normalizedDot)) {
      return state.publishedCache.get(normalizedDot);
    }
    if (/^https?:\/\//i.test(trimmed)) {
      return trimmed;
    }
    const repoPath = toRepoPath(trimmed);
    return new URL(repoPath, getSiteRootUrl()).href;
  }

  function getRawGithubFallbackUrl(src) {
    if (!state.auth || !state.auth.owner || !state.auth.repo) return '';
    const repoPath = toRepoPath(src);
    if (!repoPath) return '';
    return `https://raw.githubusercontent.com/${encodeURIComponent(state.auth.owner)}/${encodeURIComponent(state.auth.repo)}/${encodeURIComponent(state.auth.branch)}/${encodeRepoPath(repoPath)}`;
  }

  function showToast(message, type) {
    const toast = document.createElement('div');
    toast.className = `toast toast--${type || 'info'}`;
    toast.textContent = message;
    els.toastContainer.appendChild(toast);
    setTimeout(() => {
      toast.remove();
    }, 4500);
  }

  let visualRefreshTimer = null;
  function scheduleVisualCanvasRefresh() {
    if (state.activeTab !== 'visual') return;
    clearTimeout(visualRefreshTimer);
    visualRefreshTimer = setTimeout(() => {
      if (typeof renderVisualCanvas === 'function') {
        renderVisualCanvas();
      }
    }, 100);
  }

  function markDirty(flag) {
    state.isDirty = flag !== false;
    updateSyncStatusUI();
    if (flag !== false && state.activeTab === 'visual') {
      scheduleVisualCanvasRefresh();
    }
  }

  function updateSyncStatusUI() {
    if (!els.syncBadge) return;
    const pendingCount = getReferencedPendingAssets().length;
    if (state.isDirty || pendingCount > 0) {
      els.syncBadge.className = 'status-pill status-pill--dirty';
      els.syncBadge.textContent =
        pendingCount > 0
          ? `Modifiche non pubblicate (${pendingCount} img)`
          : 'Modifiche non pubblicate';
    } else {
      els.syncBadge.className = 'status-pill status-pill--clean';
      els.syncBadge.textContent = 'Sincronizzato';
    }
    if (els.projectsCountBadge) {
      els.projectsCountBadge.textContent = String(state.projects.length);
    }
  }

  function el(tag, attrs, children) {
    const node = document.createElement(tag);
    if (attrs) {
      Object.entries(attrs).forEach(([key, val]) => {
        if (val === undefined || val === null || val === false) return;
        if (key === 'className') node.className = val;
        else if (key === 'text') node.textContent = val;
        else if (key === 'html') node.innerHTML = val;
        else if (key === 'value') node.value = val;
        else if (key === 'checked') node.checked = Boolean(val);
        else if (key.startsWith('on') && typeof val === 'function') {
          node.addEventListener(key.slice(2).toLowerCase(), val);
        } else if (key === 'dataset' && typeof val === 'object') {
          Object.entries(val).forEach(([dk, dv]) => {
            node.dataset[dk] = dv;
          });
        } else {
          node.setAttribute(key, val === true ? '' : String(val));
        }
      });
    }
    if (Array.isArray(children)) {
      children.forEach((child) => {
        if (child == null || child === false) return;
        node.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
      });
    } else if (children != null && children !== false) {
      node.appendChild(typeof children === 'string' ? document.createTextNode(children) : children);
    }
    return node;
  }

  /* ==========================================================================
   * DATA NORMALIZATION & DEFAULTS
   * ========================================================================== */
  function normalizeSiteData(raw) {
    const s = raw && typeof raw === 'object' ? deepClone(raw) : {};
    s.brandName = typeof s.brandName === 'string' ? s.brandName : '';
    s.favicon =
      typeof s.favicon === 'string' && s.favicon.trim()
        ? s.favicon.trim()
        : './assets/favicon.png';

    s.seo = s.seo && typeof s.seo === 'object' ? s.seo : {};
    [
      'homeTitle',
      'homeDescription',
      'worksTitle',
      'worksDescription',
      'aboutTitle',
      'aboutDescription',
      'contactsTitle',
      'contactsDescription',
      'projectTitleSuffix',
    ].forEach((k) => {
      s.seo[k] = ensureBi(s.seo[k]);
    });

    s.nav = s.nav && typeof s.nav === 'object' ? s.nav : {};
    ['works', 'about', 'contacts', 'menu', 'close', 'openMenuAria', 'closeMenuAria'].forEach((k) => {
      s.nav[k] = ensureBi(s.nav[k]);
    });

    s.categories = Array.isArray(s.categories)
      ? s.categories.map((c) => ({
          id: String((c && c.id) || ''),
          label: ensureBi(c && c.label),
        }))
      : [];

    s.services = Array.isArray(s.services)
      ? s.services.map((sv) => ({
          id: String((sv && sv.id) || ''),
          label: ensureBi(sv && sv.label),
        }))
      : [];

    s.home = s.home && typeof s.home === 'object' ? s.home : {};
    ['heroStatement', 'heroCta', 'moreWorks', 'clientLabel', 'serviceLabel'].forEach((k) => {
      s.home[k] = ensureBi(s.home[k]);
    });

    s.works = s.works && typeof s.works === 'object' ? s.works : {};
    [
      'allCategories',
      'allServices',
      'searchPlaceholder',
      'searchAria',
      'serviceAria',
      'resetFilters',
      'countSingular',
      'countPlural',
      'emptyState',
      'workTogether',
    ].forEach((k) => {
      s.works[k] = ensureBi(s.works[k]);
    });
    s.works.filters = Array.isArray(s.works.filters)
      ? s.works.filters.map((f) => ({
          id: String((f && f.id) || ''),
          label: ensureBi(f && f.label),
        }))
      : [];

    s.projectDetail = s.projectDetail && typeof s.projectDetail === 'object' ? s.projectDetail : {};
    [
      'clientLabel',
      'categoryLabel',
      'roleLabel',
      'contextLabel',
      'teamLabel',
      'yearLabel',
      'creditsLabel',
      'seeMoreLabel',
      'prev',
      'next',
      'notFoundTitle',
      'notFoundText',
    ].forEach((k) => {
      s.projectDetail[k] = ensureBi(s.projectDetail[k]);
    });

    s.about = s.about && typeof s.about === 'object' ? s.about : {};
    s.about.paragraph1 = ensureBi(s.about.paragraph1);
    s.about.paragraph2 = ensureBi(s.about.paragraph2);
    s.about.cta = ensureBi(s.about.cta);
    s.about.headings = s.about.headings && typeof s.about.headings === 'object' ? s.about.headings : {};
    ['experience', 'education', 'language'].forEach((k) => {
      s.about.headings[k] = ensureBi(s.about.headings[k]);
    });
    s.about.experiences = Array.isArray(s.about.experiences)
      ? s.about.experiences.map((ex) => ({
          company: ensureBi(ex && ex.company),
          url: String((ex && ex.url) || ''),
          role: ensureBi(ex && ex.role),
          type: ensureBi(ex && ex.type),
          year: String((ex && ex.year) || ''),
        }))
      : [];
    s.about.education = Array.isArray(s.about.education)
      ? s.about.education.map((ed) => ({
          school: ensureBi(ed && ed.school),
          degree: ensureBi(ed && ed.degree),
        }))
      : [];
    s.about.languages = Array.isArray(s.about.languages)
      ? s.about.languages.map((lang) => ensureBi(lang))
      : [];

    s.contacts = s.contacts && typeof s.contacts === 'object' ? s.contacts : {};
    s.contacts.emailLabel = ensureBi(s.contacts.emailLabel);
    s.contacts.email = String(s.contacts.email || '');
    s.contacts.phoneLabel = ensureBi(s.contacts.phoneLabel);
    s.contacts.phone = String(s.contacts.phone || '');
    s.contacts.credit = ensureBi(s.contacts.credit);
    s.contacts.socials = Array.isArray(s.contacts.socials)
      ? s.contacts.socials.map((sc) => ({
          label: ensureBi(sc && sc.label),
          url: String((sc && sc.url) || ''),
        }))
      : [];

    s.footer = s.footer && typeof s.footer === 'object' ? s.footer : {};
    s.footer.links = Array.isArray(s.footer.links)
      ? s.footer.links.map((lk) => ({
          label: ensureBi(lk && lk.label),
          url: String((lk && lk.url) || ''),
        }))
      : [];

    return s;
  }

  function createEmptyBlock(type) {
    switch (type) {
      case 'text':
        return {
          type: 'text',
          label: { it: '', en: '' },
          text: { it: '', en: '' },
          layout: { width: 'wide', spacing: 'medium', textAlign: 'left' },
        };
      case 'image-single':
        return {
          type: 'image-single',
          src: '',
          alt: { it: '', en: '' },
          caption: { it: '', en: '' },
          layout: { width: 'wide', spacing: 'medium', aspectRatio: 'auto' },
        };
      case 'image-grid':
        return {
          type: 'image-grid',
          columns: 2,
          items: [
            { src: '', alt: { it: '', en: '' }, caption: { it: '', en: '' } },
            { src: '', alt: { it: '', en: '' }, caption: { it: '', en: '' } },
          ],
          layout: { width: 'wide', spacing: 'medium', aspectRatio: 'auto' },
        };
      case 'special':
      case 'image-asymmetric':
        return {
          type: 'special',
          items: [
            { src: '', alt: { it: '', en: '' } },
            { src: '', alt: { it: '', en: '' } },
            { src: '', alt: { it: '', en: '' } },
          ],
          layout: { width: 'wide', spacing: 'medium' },
        };
      case 'split':
        return {
          type: 'split',
          src: '',
          alt: { it: '', en: '' },
          caption: { it: '', en: '' },
          label: { it: '', en: '' },
          text: { it: '', en: '' },
          layout: {
            width: 'wide',
            ratio: '50-50',
            reverse: false,
            spacing: 'medium',
            textAlign: 'left',
            aspectRatio: 'auto',
          },
        };
      case 'video':
        return {
          type: 'video',
          src: '',
          poster: '',
          alt: { it: '', en: '' },
          caption: { it: '', en: '' },
          autoplay: true,
          loop: true,
          muted: true,
          controls: false,
          layout: { width: 'wide', spacing: 'medium', aspectRatio: '16-9' },
        };
      case 'spacer':
        return {
          type: 'spacer',
          layout: { spacing: 'medium' },
        };
      default:
        return createEmptyBlock('text');
    }
  }

  function normalizeCropPosition(rawPos) {
    if (typeof rawPos !== 'string') return '';
    const match = rawPos.trim().match(/^(\d{1,3}(?:\.\d+)?)\s*%\s+(\d{1,3}(?:\.\d+)?)\s*%$/);
    if (!match) return '';
    const x = Math.round(Math.max(0, Math.min(100, parseFloat(match[1]))));
    const y = Math.round(Math.max(0, Math.min(100, parseFloat(match[2]))));
    if (x === 50 && y === 50) return '';
    return `${x}% ${y}%`;
  }

  function parseCropXY(rawPos) {
    const norm = normalizeCropPosition(rawPos);
    if (!norm) return { x: 50, y: 50 };
    const parts = norm.split(/\s+/);
    return { x: parseInt(parts[0], 10) || 50, y: parseInt(parts[1], 10) || 50 };
  }

  function normalizeBlock(raw) {
    if (!raw || typeof raw !== 'object') return createEmptyBlock('text');
    const type = raw.type === 'image-asymmetric' ? 'special' : raw.type;
    const layout = raw.layout && typeof raw.layout === 'object' ? raw.layout : {};

    switch (type) {
      case 'text':
        return {
          type: 'text',
          label: ensureBi(raw.label),
          text: ensureBi(raw.text),
          layout: {
            width: LAYOUT_WIDTHS.includes(layout.width) ? layout.width : 'wide',
            spacing: LAYOUT_SPACINGS.includes(layout.spacing) ? layout.spacing : 'medium',
            textAlign: LAYOUT_ALIGNS.includes(layout.textAlign) ? layout.textAlign : 'left',
          },
        };
      case 'image-single':
        return {
          type: 'image-single',
          src: String(raw.src || ''),
          position: normalizeCropPosition(raw.position),
          audioToggle: Boolean(raw.audioToggle),
          muted: raw.muted !== false,
          alt: ensureBi(raw.alt),
          caption: ensureBi(raw.caption),
          layout: {
            width: LAYOUT_WIDTHS.includes(layout.width) ? layout.width : 'wide',
            spacing: LAYOUT_SPACINGS.includes(layout.spacing) ? layout.spacing : 'medium',
            aspectRatio: LAYOUT_ASPECTS.includes(layout.aspectRatio) ? layout.aspectRatio : 'auto',
          },
        };
      case 'image-grid': {
        const colsRaw = parseInt(raw.columns, 10);
        const columns = colsRaw >= 2 && colsRaw <= 4 ? colsRaw : 2;
        const items = Array.isArray(raw.items)
          ? raw.items.map((it) => ({
              src: String((it && it.src) || ''),
              position: normalizeCropPosition(it && it.position),
              aspectRatio: LAYOUT_ASPECTS.includes(it && it.aspectRatio) ? it.aspectRatio : '',
              audioToggle: Boolean(it && it.audioToggle),
              muted: !it || it.muted !== false,
              alt: ensureBi(it && it.alt),
              caption: ensureBi(it && it.caption),
            }))
          : [];
        return {
          type: 'image-grid',
          columns,
          items: items.length
            ? items
            : [
                { src: '', position: '', aspectRatio: '', audioToggle: false, muted: true, alt: { it: '', en: '' }, caption: { it: '', en: '' } },
                { src: '', position: '', aspectRatio: '', audioToggle: false, muted: true, alt: { it: '', en: '' }, caption: { it: '', en: '' } },
              ],
          layout: {
            width: LAYOUT_WIDTHS.includes(layout.width) ? layout.width : 'wide',
            spacing: LAYOUT_SPACINGS.includes(layout.spacing) ? layout.spacing : 'medium',
            aspectRatio: LAYOUT_ASPECTS.includes(layout.aspectRatio) ? layout.aspectRatio : 'auto',
            gridAlign: LAYOUT_ALIGNS.includes(layout.gridAlign) ? layout.gridAlign : 'left',
          },
        };
      }
      case 'special': {
        const srcItems = Array.isArray(raw.items) ? raw.items : [];
        const items = [0, 1, 2].map((i) => {
          const it = srcItems[i] || {};
          return {
            src: String(it.src || ''),
            position: normalizeCropPosition(it.position),
            aspectRatio: LAYOUT_ASPECTS.includes(it.aspectRatio) ? it.aspectRatio : '',
            audioToggle: Boolean(it.audioToggle),
            muted: it.muted !== false,
            alt: ensureBi(it.alt),
          };
        });
        return {
          type: raw.type === 'image-asymmetric' ? 'image-asymmetric' : 'special',
          items,
          layout: {
            width: LAYOUT_WIDTHS.includes(layout.width) ? layout.width : 'wide',
            spacing: LAYOUT_SPACINGS.includes(layout.spacing) ? layout.spacing : 'medium',
          },
        };
      }
      case 'split':
        return {
          type: 'split',
          src: String(raw.src || ''),
          position: normalizeCropPosition(raw.position),
          audioToggle: Boolean(raw.audioToggle),
          muted: raw.muted !== false,
          alt: ensureBi(raw.alt),
          caption: ensureBi(raw.caption),
          label: ensureBi(raw.label),
          text: ensureBi(raw.text),
          layout: {
            width: LAYOUT_WIDTHS.includes(layout.width) ? layout.width : 'wide',
            ratio: LAYOUT_RATIOS.includes(layout.ratio) ? layout.ratio : '50-50',
            reverse: Boolean(layout.reverse),
            spacing: LAYOUT_SPACINGS.includes(layout.spacing) ? layout.spacing : 'medium',
            textAlign: LAYOUT_ALIGNS.includes(layout.textAlign) ? layout.textAlign : 'left',
            aspectRatio: LAYOUT_ASPECTS.includes(layout.aspectRatio) ? layout.aspectRatio : 'auto',
          },
        };
      case 'video':
        return {
          type: 'video',
          src: String(raw.src || ''),
          poster: String(raw.poster || ''),
          alt: ensureBi(raw.alt),
          caption: ensureBi(raw.caption),
          autoplay: raw.autoplay !== false,
          loop: raw.loop !== false,
          muted: raw.muted !== false,
          controls: Boolean(raw.controls),
          layout: {
            width: LAYOUT_WIDTHS.includes(layout.width) ? layout.width : 'wide',
            spacing: LAYOUT_SPACINGS.includes(layout.spacing) ? layout.spacing : 'medium',
            aspectRatio: LAYOUT_ASPECTS.includes(layout.aspectRatio) ? layout.aspectRatio : '16-9',
          },
        };
      case 'spacer':
        return {
          type: 'spacer',
          layout: {
            spacing: LAYOUT_SPACINGS.includes(layout.spacing) ? layout.spacing : 'medium',
          },
        };
      default:
        return createEmptyBlock('text');
    }
  }

  function normalizeProject(raw, index) {
    const p = raw && typeof raw === 'object' ? deepClone(raw) : {};
    const meta = p.meta && typeof p.meta === 'object' ? p.meta : {};
    return {
      id: String(p.id || p.slug || `project-${index + 1}`),
      slug: String(p.slug || p.id || `project-${index + 1}`),
      status: p.status === 'draft' ? 'draft' : 'published',
      featured: Boolean(p.featured),
      aiUsed: Boolean(p.aiUsed),
      aiNote: ensureBi(p.aiNote),
      order: Number.isFinite(Number(p.order)) ? Number(p.order) : index + 1,
      title: ensureBi(p.title),
      subtitle: ensureBi(p.subtitle),
      client: ensureBi(p.client),
      year: String(p.year != null ? p.year : new Date().getFullYear()),
      cover: normalizeMediaJsonPath(p.cover),
      coverPosition: normalizeCropPosition(p.coverPosition),
      coverVideo: normalizeMediaJsonPath(p.coverVideo),
      coverVideoAudio: Boolean(p.coverVideoAudio),
      heroMedia: normalizeMediaJsonPath(p.heroMedia),
      heroPosition: normalizeCropPosition(p.heroPosition),
      heroMediaAudio: Boolean(p.heroMediaAudio),
      hoverSlides: Array.isArray(p.hoverSlides) ? p.hoverSlides.map((s) => normalizeMediaJsonPath(s)) : [],
      categories: Array.isArray(p.categories) ? p.categories.map((c) => String(c)) : [],
      service: String(p.service || ''),
      searchFilters: Array.isArray(p.searchFilters) ? p.searchFilters.map((f) => String(f)) : [],
      tags: Array.isArray(p.tags) ? p.tags.map((tg) => ensureBi(tg)) : [],
      meta: {
        roleOrCourse: ensureBi(meta.roleOrCourse),
        context: ensureBi(meta.context),
        team: ensureBi(meta.team),
      },
      credits: ensureBi(p.credits),
      seeMore: Array.isArray(p.seeMore)
        ? p.seeMore
            .map((sm) => {
              if (typeof sm === 'string') {
                return { label: { it: sm, en: sm }, url: `project.html?slug=${sm}` };
              }
              if (sm && typeof sm === 'object') {
                return { label: ensureBi(sm.label), url: String(sm.url || '') };
              }
              return null;
            })
            .filter(Boolean)
        : [],
      blocks: Array.isArray(p.blocks) ? p.blocks.map(normalizeBlock) : [],
    };
  }

  function createDefaultProject() {
    const maxOrder = state.projects.reduce((max, p) => Math.max(max, Number(p.order) || 0), 0);
    const defaultCat = state.site && state.site.categories[0] ? [state.site.categories[0].id] : [];
    const defaultSvc = state.site && state.site.services[0] ? state.site.services[0].id : 'product-design';
    const baseSlug = ensureUniqueSlug(`nuovo-progetto-${state.projects.length + 1}`, -1);

    return {
      id: baseSlug,
      slug: baseSlug,
      status: 'published',
      featured: false,
      aiUsed: false,
      aiNote: { it: '', en: '' },
      order: maxOrder + 1,
      title: { it: '', en: '' },
      subtitle: { it: '', en: '' },
      client: { it: '', en: '' },
      year: String(new Date().getFullYear()),
      cover: '',
      coverVideo: '',
      coverVideoAudio: false,
      heroMedia: '',
      heroMediaAudio: false,
      hoverSlides: [],
      categories: defaultCat,
      service: defaultSvc,
      searchFilters: [],
      tags: [],
      meta: {
        roleOrCourse: { it: '', en: '' },
        context: { it: '', en: '' },
        team: { it: '', en: '' },
      },
      credits: { it: '', en: '' },
      seeMore: [],
      blocks: [],
    };
  }

  function ensureUniqueSlug(candidate, ignoreIndex) {
    const base = slugify(candidate) || 'progetto';
    let slug = base;
    let counter = 2;
    while (state.projects.some((p, idx) => idx !== ignoreIndex && p.slug === slug)) {
      slug = `${base}-${counter++}`;
    }
    return slug;
  }

  function ensureUniqueId(candidate, ignoreIndex) {
    const base = slugify(candidate) || 'progetto';
    let id = base;
    let counter = 2;
    while (state.projects.some((p, idx) => idx !== ignoreIndex && p.id === id)) {
      id = `${base}-${counter++}`;
    }
    return id;
  }

  function sortProjectsByOrder() {
    const currentProj = state.projects[state.selectedProjectIndex] || null;
    state.projects.sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));
    if (currentProj) {
      const nextIdx = state.projects.indexOf(currentProj);
      if (nextIdx >= 0) state.selectedProjectIndex = nextIdx;
    }
  }

  /* ==========================================================================
   * GITHUB REST API & AUTHENTICATION
   * ========================================================================== */
  function readStoredAuth() {
    try {
      const sRaw = sessionStorage.getItem(SESSION_STORAGE_KEY);
      if (sRaw) {
        return { ...JSON.parse(sRaw), remember: false };
      }
      const lRaw = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (lRaw) {
        return { ...JSON.parse(lRaw), remember: true };
      }
    } catch (_) {
      // Ignore storage parsing errors
    }
    return null;
  }

  function writeStoredAuth(auth) {
    clearStoredAuth();
    const payload = JSON.stringify({
      owner: auth.owner,
      repo: auth.repo,
      branch: auth.branch,
      token: auth.token,
    });
    if (auth.remember) {
      localStorage.setItem(LOCAL_STORAGE_KEY, payload);
    } else {
      sessionStorage.setItem(SESSION_STORAGE_KEY, payload);
    }
  }

  function clearStoredAuth() {
    try {
      sessionStorage.removeItem(SESSION_STORAGE_KEY);
      localStorage.removeItem(LOCAL_STORAGE_KEY);
    } catch (_) {
      // Ignore storage errors
    }
  }

  function encodeRepoPath(path) {
    return toRepoPath(path)
      .split('/')
      .filter(Boolean)
      .map(encodeURIComponent)
      .join('/');
  }

  async function githubRequest(url, options) {
    const opts = options || {};
    const headers = Object.assign(
      {
        Authorization: `Bearer ${state.auth.token}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
      },
      opts.headers || {}
    );

    const response = await fetch(url, {
      method: opts.method || 'GET',
      headers,
      body: opts.body,
      cache: 'no-store',
    });

    const text = await response.text();
    let json = null;
    if (text) {
      try {
        json = JSON.parse(text);
      } catch (_) {
        json = null;
      }
    }

    if (!response.ok) {
      const apiMsg = json && json.message ? json.message : response.statusText;
      const err = new Error(formatGithubError(response.status, apiMsg, response.headers));
      err.status = response.status;
      err.apiMessage = apiMsg;
      throw err;
    }

    return json;
  }

  function formatGithubError(status, apiMsg, headers) {
    if (status === 401) {
      return 'Token GitHub non valido o scaduto (401). Verifica il Personal Access Token.';
    }
    if (status === 403) {
      if (headers && headers.get('x-ratelimit-remaining') === '0') {
        return 'Limite richieste API GitHub raggiunto (403). Riprova tra qualche minuto.';
      }
      return `Accesso negato (403): ${apiMsg || 'verifica che il token abbia permesso Contents: Read & Write.'}`;
    }
    if (status === 404) {
      return 'Repository, branch o file non trovato (404). Controlla Username, Repo e Branch.';
    }
    if (status === 409) {
      return 'Conflitto SHA su GitHub (409). Ricarica o riprova a pubblicare.';
    }
    return `Errore GitHub (${status}): ${apiMsg || 'richiesta fallita'}`;
  }

  async function fetchRepoContent(path) {
    const { owner, repo, branch } = state.auth;
    const encoded = encodeRepoPath(path);
    const url = `${GITHUB_API}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encoded}?ref=${encodeURIComponent(branch)}`;
    const data = await githubRequest(url);

    let textContent = '';
    if (data && typeof data.content === 'string' && data.content.length > 0) {
      textContent = base64ToUtf8(data.content);
    } else if (data && data.sha) {
      const blobUrl = `${GITHUB_API}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/blobs/${encodeURIComponent(data.sha)}`;
      const blobData = await githubRequest(blobUrl);
      textContent = base64ToUtf8(blobData.content || '');
    }

    return {
      sha: data.sha,
      text: textContent,
    };
  }

  async function fetchOptionalFileSha(path) {
    const { owner, repo, branch } = state.auth;
    const encoded = encodeRepoPath(path);
    const url = `${GITHUB_API}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encoded}?ref=${encodeURIComponent(branch)}`;
    try {
      const data = await githubRequest(url);
      return data && data.sha ? data.sha : null;
    } catch (err) {
      if (err && err.status === 404) return null;
      throw err;
    }
  }

  async function putRepoFile(path, base64Content, message, knownSha) {
    const { owner, repo, branch } = state.auth;
    const encoded = encodeRepoPath(path);
    const url = `${GITHUB_API}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encoded}`;
    const body = {
      message,
      content: base64Content,
      branch,
    };
    if (knownSha) {
      body.sha = knownSha;
    }
    return githubRequest(url, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  }

  async function verifyAndLoadFromGithub(creds) {
    state.auth.owner = creds.owner.trim();
    state.auth.repo = creds.repo.trim();
    state.auth.branch = creds.branch.trim();
    state.auth.token = creds.token.trim();
    state.auth.remember = Boolean(creds.remember);

    // 1. Verify token via /user
    const user = await githubRequest(`${GITHUB_API}/user`);
    state.auth.userLogin = user && user.login ? user.login : state.auth.owner;

    // 2. Verify repository & push permissions
    const repoInfo = await githubRequest(
      `${GITHUB_API}/repos/${encodeURIComponent(state.auth.owner)}/${encodeURIComponent(state.auth.repo)}`
    );
    if (repoInfo && repoInfo.permissions && repoInfo.permissions.push === false) {
      throw new Error('Questo token ha solo accesso in lettura: serve permesso di scrittura (Contents: Read and write).');
    }

    // 3. Verify branch exists
    await githubRequest(
      `${GITHUB_API}/repos/${encodeURIComponent(state.auth.owner)}/${encodeURIComponent(state.auth.repo)}/branches/${encodeURIComponent(state.auth.branch)}`
    );

    // 4. Load site.json and projects.json
    const [siteFile, projectsFile] = await Promise.all([
      fetchRepoContent('data/site.json'),
      fetchRepoContent('data/projects.json'),
    ]);

    state.shas.site = siteFile.sha;
    state.shas.projects = projectsFile.sha;

    const parsedSite = JSON.parse(siteFile.text);
    const parsedProjects = JSON.parse(projectsFile.text);

    state.site = normalizeSiteData(parsedSite);
    state.projects = Array.isArray(parsedProjects)
      ? parsedProjects.map((p, idx) => normalizeProject(p, idx))
      : [];
    sortProjectsByOrder();
    state.selectedProjectIndex = 0;
    state.autoSync = { slug: false, id: false };
    clearPendingAssets();
    markDirty(false);
  }

  function showLoginError(msg) {
    if (!msg) {
      els.loginStatus.hidden = true;
      els.loginStatus.textContent = '';
      return;
    }
    els.loginStatus.textContent = msg;
    els.loginStatus.hidden = false;
  }

  function openEditorShell() {
    els.loginView.hidden = true;
    els.appView.hidden = false;
    els.repoBadge.textContent = `${state.auth.owner}/${state.auth.repo}@${state.auth.branch}`;
    updateSyncStatusUI();
    switchTab(state.activeTab || 'site');
  }

  function logoutAndClearToken() {
    if (state.isDirty && !window.confirm('Ci sono modifiche non pubblicate. Vuoi davvero disconnetterti e cancellare il token?')) {
      return;
    }
    clearStoredAuth();
    clearPendingAssets();
    state.publishedCache.forEach((url) => URL.revokeObjectURL(url));
    state.publishedCache.clear();
    state.auth.token = '';
    state.auth.userLogin = '';
    state.site = null;
    state.projects = [];
    state.shas = { site: null, projects: null };
    state.isDirty = false;
    closePreview();
    closeLinkPopover();
    els.loginToken.value = '';
    els.loginRemember.checked = false;
    showLoginError('');
    els.appView.hidden = true;
    els.loginView.hidden = false;
    showToast('Disconnesso. Token cancellato dal browser.', 'info');
  }

  /* ==========================================================================
   * WEBP CLIENT-SIDE COMPRESSION & PENDING ASSETS
   * ========================================================================== */
  function clearPendingAssets() {
    state.pendingAssets.forEach((asset) => {
      if (asset.objectUrl) {
        URL.revokeObjectURL(asset.objectUrl);
      }
    });
    state.pendingAssets.clear();
  }

  function isImageFile(file) {
    if (!file) return false;
    if (file.type && file.type.startsWith('image/')) return true;
    return /\.(webp|png|jpe?g|gif|bmp|avif|svg)$/i.test(file.name || '');
  }

  function compressImageToWebP(file) {
    return new Promise((resolve, reject) => {
      if (!isImageFile(file)) {
        reject(new Error('Seleziona un file immagine valido (.webp, .png, .jpg).'));
        return;
      }

      const sourceUrl = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        try {
          const origW = img.naturalWidth || img.width;
          const origH = img.naturalHeight || img.height;
          if (!origW || !origH) {
            URL.revokeObjectURL(sourceUrl);
            reject(new Error('Impossibile leggere le dimensioni dell’immagine.'));
            return;
          }

          const maxSide = Math.max(origW, origH);
          const scale = maxSide > WEBP_MAX_DIMENSION ? WEBP_MAX_DIMENSION / maxSide : 1;
          const targetW = Math.max(1, Math.round(origW * scale));
          const targetH = Math.max(1, Math.round(origH * scale));

          const canvas = document.createElement('canvas');
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext('2d');
          ctx.clearRect(0, 0, targetW, targetH);
          ctx.drawImage(img, 0, 0, targetW, targetH);

          canvas.toBlob(
            async (blob) => {
              URL.revokeObjectURL(sourceUrl);
              if (!blob) {
                reject(new Error('Compressione WebP non riuscita in questo browser.'));
                return;
              }
              const arrayBuf = await blob.arrayBuffer();
              const base64 = uint8ToBase64(new Uint8Array(arrayBuf));
              const objectUrl = URL.createObjectURL(blob);
              const sizeKB = Math.max(1, Math.round(blob.size / 1024));
              const originalSizeKB = Math.max(1, Math.round(file.size / 1024));

              resolve({
                blob,
                base64,
                objectUrl,
                sizeKB,
                originalSizeKB,
                width: targetW,
                height: targetH,
              });
            },
            'image/webp',
            WEBP_QUALITY
          );
        } catch (err) {
          URL.revokeObjectURL(sourceUrl);
          reject(err);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(sourceUrl);
        reject(new Error('Errore durante il caricamento dell’immagine.'));
      };
      img.src = sourceUrl;
    });
  }

  function buildUniquePendingAssetPath(slug, originalFilename) {
    const cleanSlug = slugify(slug) || 'project';
    const baseName = sanitizeFilename(originalFilename);
    let candidate = `./assets/projects/${cleanSlug}/${baseName}.webp`;
    let counter = 2;
    const usedPaths = new Set(state.pendingAssets.keys());
    state.projects.forEach((p) => {
      if (p.cover) usedPaths.add(p.cover);
      if (p.coverVideo) usedPaths.add(p.coverVideo);
      if (p.heroMedia) usedPaths.add(p.heroMedia);
      (p.hoverSlides || []).forEach((hs) => usedPaths.add(hs));
      (p.blocks || []).forEach((b) => {
        if (b.src) usedPaths.add(b.src);
        if (b.poster) usedPaths.add(b.poster);
        if (Array.isArray(b.items)) {
          b.items.forEach((it) => {
            if (it && it.src) usedPaths.add(it.src);
          });
        }
      });
    });

    while (usedPaths.has(candidate)) {
      candidate = `./assets/projects/${cleanSlug}/${baseName}-${counter++}.webp`;
    }
    return candidate;
  }

  async function processUploadedImageForProject(file, projectSlug) {
    const compressed = await compressImageToWebP(file);
    const jsonPath = buildUniquePendingAssetPath(projectSlug, file.name);
    const repoPath = toRepoPath(jsonPath);
    state.pendingAssets.set(jsonPath, {
      jsonPath,
      repoPath,
      ...compressed,
    });
    return jsonPath;
  }

  async function processUploadedVideoForProject(file, projectSlug) {
    if (!file) throw new Error('Nessun file video selezionato.');
    const extMatch = String(file.name || '').match(/\.(mp4|webm|mov|m4v|ogv)$/i);
    const ext = extMatch ? extMatch[1].toLowerCase() : 'mp4';
    const cleanSlug = slugify(projectSlug) || 'project';
    const baseName = sanitizeFilename(file.name);
    let candidate = `./assets/projects/${cleanSlug}/${baseName}.${ext}`;
    let counter = 2;
    while (state.pendingAssets.has(candidate)) {
      candidate = `./assets/projects/${cleanSlug}/${baseName}-${counter++}.${ext}`;
    }

    const arrayBuf = await file.arrayBuffer();
    const base64 = uint8ToBase64(new Uint8Array(arrayBuf));
    const objectUrl = URL.createObjectURL(file);
    const sizeKB = Math.max(1, Math.round(file.size / 1024));

    state.pendingAssets.set(candidate, {
      jsonPath: candidate,
      repoPath: toRepoPath(candidate),
      blob: file,
      base64,
      objectUrl,
      sizeKB,
      originalSizeKB: sizeKB,
      width: 0,
      height: 0,
    });
    return candidate;
  }

  function migrateProjectPendingAssetSlug(project, oldSlug, newSlug) {
    if (!project || !oldSlug || !newSlug || oldSlug === newSlug) return;
    const oldPrefix = `./assets/projects/${oldSlug}/`;
    const newPrefix = `./assets/projects/${newSlug}/`;

    const rewritePath = (src) => {
      if (typeof src !== 'string' || !src.startsWith(oldPrefix)) return src;
      const nextSrc = newPrefix + src.slice(oldPrefix.length);
      if (state.pendingAssets.has(src)) {
        const entry = state.pendingAssets.get(src);
        state.pendingAssets.delete(src);
        entry.jsonPath = nextSrc;
        entry.repoPath = toRepoPath(nextSrc);
        state.pendingAssets.set(nextSrc, entry);
      }
      return nextSrc;
    };

    project.cover = rewritePath(project.cover);
    project.coverVideo = rewritePath(project.coverVideo);
    project.heroMedia = rewritePath(project.heroMedia);
    project.hoverSlides = (project.hoverSlides || []).map(rewritePath);
    (project.blocks || []).forEach((b) => {
      if (b.src) b.src = rewritePath(b.src);
      if (b.poster) b.poster = rewritePath(b.poster);
      if (Array.isArray(b.items)) {
        b.items.forEach((it) => {
          if (it && it.src) it.src = rewritePath(it.src);
        });
      }
    });
  }

  function getReferencedPendingAssets() {
    const referenced = new Set();
    if (state.site && state.site.favicon) {
      referenced.add(String(state.site.favicon).trim());
    }
    state.projects.forEach((p) => {
      if (p.cover) referenced.add(p.cover.trim());
      if (p.coverVideo) referenced.add(String(p.coverVideo).trim());
      if (p.heroMedia) referenced.add(String(p.heroMedia).trim());
      (p.hoverSlides || []).forEach((s) => {
        if (s) referenced.add(String(s).trim());
      });
      (p.blocks || []).forEach((b) => {
        if (b.src) referenced.add(String(b.src).trim());
        if (b.poster) referenced.add(String(b.poster).trim());
        if (Array.isArray(b.items)) {
          b.items.forEach((it) => {
            if (it && it.src) referenced.add(String(it.src).trim());
          });
        }
      });
    });

    const list = [];
    state.pendingAssets.forEach((asset, jsonPath) => {
      if (referenced.has(jsonPath)) {
        list.push(asset);
      }
    });
    return list;
  }

  /* ==========================================================================
   * REUSABLE FORM BUILDERS (BILINGUAL, RICH TEXT + LINK, WEBP UPLOADER)
   * ========================================================================== */
  function createSeeMoreEditor(proj) {
    proj.seeMore = Array.isArray(proj.seeMore) ? proj.seeMore : [];
    const wrap = el('div', { className: 'stack' });
    const listEl = el('div', { className: 'list-editor' });

    function drawSeeMoreList() {
      listEl.innerHTML = '';
      if (!proj.seeMore.length) {
        listEl.appendChild(
          el('p', {
            className: 'muted',
            text: 'Nessun link personalizzato: sul sito verranno mostrati automaticamente i primi 6 progetti pubblicati.',
          })
        );
        return;
      }
      proj.seeMore.forEach((item, idx) => {
        const urlInp = el('input', {
          type: 'text',
          className: 'input input--sm mono',
          placeholder: 'https://... oppure project.html?slug=...',
          value: item.url || '',
        });
        urlInp.addEventListener('input', () => {
          item.url = urlInp.value.trim();
          markDirty(true);
        });

        listEl.appendChild(
          el('div', { className: 'list-item-card' }, [
            el('div', { className: 'list-item-card__bar' }, [
              el('strong', { text: `See more #${idx + 1}` }),
              el('div', { className: 'list-item-card__controls' }, [
                el('button', {
                  type: 'button',
                  className: 'icon-btn',
                  text: '↑',
                  disabled: idx === 0,
                  onClick: () => {
                    [proj.seeMore[idx - 1], proj.seeMore[idx]] = [proj.seeMore[idx], proj.seeMore[idx - 1]];
                    markDirty(true);
                    drawSeeMoreList();
                  },
                }),
                el('button', {
                  type: 'button',
                  className: 'icon-btn',
                  text: '↓',
                  disabled: idx === proj.seeMore.length - 1,
                  onClick: () => {
                    [proj.seeMore[idx + 1], proj.seeMore[idx]] = [proj.seeMore[idx], proj.seeMore[idx + 1]];
                    markDirty(true);
                    drawSeeMoreList();
                  },
                }),
                el('button', {
                  type: 'button',
                  className: 'icon-btn icon-btn--danger',
                  text: '✕',
                  onClick: () => {
                    proj.seeMore.splice(idx, 1);
                    markDirty(true);
                    drawSeeMoreList();
                  },
                }),
              ]),
            ]),
            createBiField({ label: 'Testo Link', obj: item.label }),
            el('div', { className: 'field' }, [
              el('label', { className: 'field__label', text: 'URL destinazione (interno o https://...)' }),
              urlInp,
            ]),
          ])
        );
      });
    }

    const quickProjSel = el(
      'select',
      { className: 'select select--sm', style: 'width:auto;max-width:240px;' },
      [
        el('option', { value: '', text: '+ Aggiungi progetto esistente...' }),
        ...state.projects
          .filter((p) => p.slug !== proj.slug)
          .map((p) =>
            el('option', { value: p.slug, text: p.title.it || p.title.en || p.slug })
          ),
      ]
    );
    quickProjSel.addEventListener('change', () => {
      const slug = quickProjSel.value;
      if (!slug) return;
      const found = state.projects.find((p) => p.slug === slug);
      if (found) {
        proj.seeMore.push({
          label: { it: found.title.it || found.title.en || slug, en: found.title.en || found.title.it || slug },
          url: `project.html?slug=${slug}`,
        });
        markDirty(true);
        drawSeeMoreList();
      }
      quickProjSel.value = '';
    });

    const addExternalBtn = el('button', {
      type: 'button',
      className: 'btn btn--secondary btn--xs',
      text: '+ Aggiungi link esterno',
      onClick: () => {
        proj.seeMore.push({ label: { it: '', en: '' }, url: 'https://' });
        markDirty(true);
        drawSeeMoreList();
      },
    });

    drawSeeMoreList();

    wrap.appendChild(
      el('div', { className: 'bi-field__head' }, [
        el('span', { className: 'field__label', text: 'See more: (progetti correlati o link esterni)' }),
        el('div', { className: 'btn-group' }, [quickProjSel, addExternalBtn]),
      ])
    );
    wrap.appendChild(listEl);
    return wrap;
  }

  function renderSeeMoreLinksHtml(proj, lang, R) {
    const customItems = Array.isArray(proj.seeMore) ? proj.seeMore : [];
    let linksHtml = '';
    if (customItems.length) {
      linksHtml = customItems
        .map((item) => {
          if (typeof item === 'string') {
            const found = state.projects.find((p) => p.slug === item && p.slug !== proj.slug);
            if (!found) return '';
            return `<a href="project.html?slug=${encodeURIComponent(found.slug)}" class="project-detail__see-more-link">${escapeHtml(R.t(found.title, lang))}</a>`;
          }
          if (!item || typeof item !== 'object') return '';
          const safe = R.sanitizeUrl(item.url);
          if (!safe) return '';
          const label = R.t(item.label, lang) || safe.href;
          const target = safe.isExternal ? ' target="_blank" rel="noopener noreferrer"' : '';
          return `<a href="${escapeHtml(safe.href)}"${target} class="project-detail__see-more-link">${escapeHtml(label)}</a>`;
        })
        .filter(Boolean)
        .join('');
    }
    if (!linksHtml) {
      const others = state.projects.filter((p) => p.slug !== proj.slug && p.status === 'published').slice(0, 6);
      linksHtml = others
        .map((p) => `<a href="project.html?slug=${encodeURIComponent(p.slug)}" class="project-detail__see-more-link">${escapeHtml(R.t(p.title, lang))}</a>`)
        .join('');
    }
    return linksHtml;
  }

  function createBiField({ label, obj, multiline, rich, rows, onUpdate }) {
    const target = obj;
    let itInput;
    let enInput;

    const makeInput = (lang) => {
      const tag = multiline ? 'textarea' : 'input';
      const classes = multiline ? 'textarea' : 'input';
      const inputEl = el(tag, {
        className: classes,
        ...(multiline ? { rows: rows || 3 } : { type: 'text' }),
        value: target[lang] || '',
      });
      if (!multiline) inputEl.value = target[lang] || '';
      else inputEl.value = target[lang] || '';

      inputEl.addEventListener('input', () => {
        target[lang] = inputEl.value;
        markDirty(true);
        if (onUpdate) onUpdate(lang, inputEl.value);
      });
      return inputEl;
    };

    itInput = makeInput('it');
    enInput = makeInput('en');

    const copyItToEnBtn = el('button', {
      type: 'button',
      className: 'btn btn--ghost btn--xs',
      text: 'IT → EN',
      title: 'Copia testo italiano su inglese',
      onClick: () => {
        target.en = itInput.value;
        enInput.value = target.en;
        markDirty(true);
        if (onUpdate) onUpdate('en', target.en);
        showToast('Copiato IT → EN', 'info');
      },
    });

    const copyEnToItBtn = el('button', {
      type: 'button',
      className: 'btn btn--ghost btn--xs',
      text: 'EN → IT',
      title: 'Copia testo inglese su italiano',
      onClick: () => {
        target.it = enInput.value;
        itInput.value = target.it;
        markDirty(true);
        if (onUpdate) onUpdate('it', target.it);
        showToast('Copiato EN → IT', 'info');
      },
    });

    const makeLangCol = (lang, inputEl) => {
      const barChildren = [el('span', { className: 'lang-tag', text: lang.toUpperCase() })];
      if (rich) {
        const linkBtn = el('button', {
          type: 'button',
          className: 'btn btn--link-tool btn--xs',
          text: '🔗 Link',
          title: 'Inserisci, modifica o rimuovi [parola](url)',
        });
        // Prevent textarea blur before reading selection range
        linkBtn.addEventListener('mousedown', (e) => {
          e.preventDefault();
        });
        linkBtn.addEventListener('click', (e) => {
          openLinkPopover(e.currentTarget, inputEl, (nextVal) => {
            target[lang] = nextVal;
            markDirty(true);
            if (onUpdate) onUpdate(lang, nextVal);
          });
        });
        barChildren.push(linkBtn);
      }
      return el('div', { className: 'lang-box' }, [
        el('div', { className: 'lang-box__bar' }, barChildren),
        inputEl,
      ]);
    };

    return el('div', { className: 'bi-field' }, [
      el('div', { className: 'bi-field__head' }, [
        el('span', { className: 'bi-field__label', text: label }),
        el('div', { className: 'bi-field__actions' }, [copyItToEnBtn, copyEnToItBtn]),
      ]),
      el('div', { className: 'bi-field__cols' }, [
        makeLangCol('it', itInput),
        makeLangCol('en', enInput),
      ]),
    ]);
  }

  function createCropPositionControl({ getPos, setPos, onPreviewUpdate }) {
    const ctrl = el('div', { className: 'crop-pos-ctrl' });
    const anchors = [
      [0, 0, 'Alto Sinistra'],
      [50, 0, 'Alto Centro'],
      [100, 0, 'Alto Destra'],
      [0, 50, 'Centro Sinistra'],
      [50, 50, 'Centro'],
      [100, 50, 'Centro Destra'],
      [0, 100, 'Basso Sinistra'],
      [50, 100, 'Basso Centro'],
      [100, 100, 'Basso Destra'],
    ];
    const grid = el('div', { className: 'crop-pos-grid' });
    const dotBtns = anchors.map(([ax, ay, title]) => {
      const btn = el('button', {
        type: 'button',
        className: 'crop-pos-dot',
        title: `Posizione crop: ${title}`,
        onClick: () => applyPos(ax, ay),
      });
      grid.appendChild(btn);
      return { btn, ax, ay };
    });

    const xSlider = el('input', { type: 'range', min: '0', max: '100', step: '1' });
    const ySlider = el('input', { type: 'range', min: '0', max: '100', step: '1' });
    const xValEl = el('span', { className: 'crop-pos-val' });
    const yValEl = el('span', { className: 'crop-pos-val' });
    const resetBtn = el('button', {
      type: 'button',
      className: 'btn btn--ghost btn--xs',
      text: 'Centro',
      title: 'Ripristina posizione crop al centro (50% 50%)',
      onClick: () => applyPos(50, 50),
    });

    function syncUi() {
      const { x, y } = parseCropXY(getPos());
      xSlider.value = String(x);
      ySlider.value = String(y);
      xValEl.textContent = `${x}%`;
      yValEl.textContent = `${y}%`;
      dotBtns.forEach(({ btn, ax, ay }) => {
        btn.classList.toggle('is-active', x === ax && y === ay);
      });
    }

    function applyPos(x, y) {
      const norm = x === 50 && y === 50 ? '' : `${x}% ${y}%`;
      setPos(norm);
      markDirty(true);
      syncUi();
      if (onPreviewUpdate) onPreviewUpdate();
      if (activeVisualFrame) renderVisualCanvas();
    }

    xSlider.addEventListener('input', () => applyPos(parseInt(xSlider.value, 10), parseInt(ySlider.value, 10)));
    ySlider.addEventListener('input', () => applyPos(parseInt(xSlider.value, 10), parseInt(ySlider.value, 10)));

    ctrl.appendChild(grid);
    ctrl.appendChild(
      el('div', { className: 'crop-pos-sliders' }, [
        el('div', { className: 'crop-pos-slider-row' }, [el('span', { text: 'Crop X' }), xSlider, xValEl]),
        el('div', { className: 'crop-pos-slider-row' }, [el('span', { text: 'Crop Y' }), ySlider, yValEl]),
      ])
    );
    ctrl.appendChild(resetBtn);
    syncUi();
    return ctrl;
  }

  function createWebpUploader({ label, getSrc, setSrc, getSlug, onClear, allowVideo = false, getPos, setPos, getAudio, setAudio }) {
    const isVideoPath = (v) => /\.(mp4|webm|mov|m4v|ogv)(\?.*)?$/i.test((v || '').trim());
    const isEmbedPath = (v) =>
      /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/|vimeo\.com\/|player\.vimeo\.com\/video\/)/i.test((v || '').trim());
    const isVideoFileObj = (f) =>
      Boolean(f && ((f.type && f.type.startsWith('video/')) || /\.(mp4|webm|mov|m4v|ogv)$/i.test(f.name || '')));

    const currentSrc = getSrc() || '';
    const wrapper = el('div', { className: 'uploader' });
    const previewBox = el('div', { className: 'uploader__preview' });
    const pathInput = el('input', {
      type: 'text',
      className: 'input input--sm mono',
      placeholder: allowVideo
        ? './assets/projects/slug/media.webp oppure video.mp4 (o URL YouTube/Vimeo)'
        : './assets/projects/slug/immagine.webp',
      value: currentSrc,
    });
    const metaRow = el('div', { className: 'uploader__meta' });
    const fileInput = el('input', {
      type: 'file',
      accept: allowVideo
        ? 'image/*,video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov,.m4v'
        : 'image/*',
      hidden: true,
    });

    const audioRow = el('div', { style: 'margin-top: 2px;', hidden: true });
    if (allowVideo && getAudio && setAudio) {
      const audioCb = el('input', { type: 'checkbox', checked: Boolean(getAudio()) });
      audioCb.addEventListener('change', () => {
        setAudio(audioCb.checked);
        markDirty(true);
        if (activeVisualFrame) renderVisualCanvas();
      });
      audioRow.appendChild(
        el('label', { className: 'checkbox-row' }, [
          audioCb,
          el('span', { text: 'Attiva pulsante Audio (Audio: ON/OFF) sul video' }),
        ])
      );
    }

    function refreshPreviewAndMeta() {
      const val = (getSrc() || '').trim();
      previewBox.innerHTML = '';
      metaRow.innerHTML = '';

      const isVid = allowVideo && isVideoPath(val);
      const isEmbed = allowVideo && isEmbedPath(val);
      if (allowVideo && getAudio && setAudio) {
        audioRow.hidden = !isVid;
      }

      const { x: posX, y: posY } = getPos ? parseCropXY(getPos()) : { x: 50, y: 50 };
      const objPos = `${posX}% ${posY}%`;

      if (val && isVid) {
        const vEl = el('video', {
          src: resolveAssetUrlForDisplay(val),
          autoplay: true,
          muted: true,
          loop: true,
          playsinline: true,
          style: `width:100%;height:100%;object-fit:cover;object-position:${objPos};`,
        });
        vEl.addEventListener('error', () => {
          if (!vEl.dataset.rawTried && !/^https?:\/\//i.test(val)) {
            const rawUrl = getRawGithubFallbackUrl(val);
            if (rawUrl) {
              vEl.dataset.rawTried = 'true';
              vEl.src = rawUrl;
              return;
            }
          }
          previewBox.innerHTML = '';
          previewBox.appendChild(el('span', { text: 'Video non trovato' }));
        });
        previewBox.appendChild(vEl);
      } else if (val && isEmbed) {
        previewBox.appendChild(el('span', { text: 'Video Embed' }));
      } else if (val) {
        const img = el('img', {
          src: resolveAssetUrlForDisplay(val),
          alt: 'Anteprima immagine',
          style: `object-position:${objPos};`,
        });
        img.addEventListener('error', () => {
          if (!img.dataset.rawTried && !/^https?:\/\//i.test(val)) {
            const rawUrl = getRawGithubFallbackUrl(val);
            if (rawUrl) {
              img.dataset.rawTried = 'true';
              img.src = rawUrl;
              return;
            }
          }
          previewBox.innerHTML = '';
          previewBox.appendChild(el('span', { text: 'Non trovata' }));
        });
        previewBox.appendChild(img);
      } else {
        previewBox.appendChild(el('span', { text: allowVideo ? 'Nessun media' : 'Nessuna immagine' }));
      }

      const pending =
        state.pendingAssets.get(val) || state.pendingAssets.get(`./${toRepoPath(val)}`);
      if (pending) {
        metaRow.appendChild(
          el('span', {
            className: 'badge badge--blue',
            text: isVid
              ? `Video pronto: ${pending.sizeKB > 1024 ? (pending.sizeKB / 1024).toFixed(1) + ' MB' : pending.sizeKB + ' KB'}`
              : `WebP pronta: ${pending.sizeKB} KB (${pending.width}×${pending.height}px, da ${pending.originalSizeKB} KB)`,
          })
        );
      } else if (val) {
        metaRow.appendChild(
          el('span', {
            className: 'badge badge--neutral',
            text: isEmbed ? 'Video Embed (YouTube/Vimeo)' : isVid ? 'Video (repo)' : 'Percorso repository',
          })
        );
      } else {
        metaRow.appendChild(
          el('span', {
            className: 'muted',
            text: allowVideo
              ? 'Trascina una foto (compressa in .webp) o un video (.mp4/.webm), oppure incolla un URL.'
              : 'Trascina un’immagine qui o clicca per comprimere in .webp (max 2600px, q 0.92)',
          })
        );
      }
    }

    async function handleFiles(files) {
      const file = files && files[0];
      if (!file) return;
      try {
        const isVideo = isVideoFileObj(file);
        if (isVideo && !allowVideo) {
          throw new Error('Questo campo accetta solo immagini.');
        }
        metaRow.innerHTML = '';
        metaRow.appendChild(
          el('span', {
            className: 'badge badge--amber',
            text: isVideo ? 'Lettura video in corso...' : 'Compressione WebP in corso...',
          })
        );
        const jsonPath = isVideo
          ? await processUploadedVideoForProject(file, getSlug())
          : await processUploadedImageForProject(file, getSlug());
        setSrc(jsonPath);
        pathInput.value = jsonPath;
        markDirty(true);
        refreshPreviewAndMeta();
        const asset = state.pendingAssets.get(jsonPath);
        showToast(
          isVideo
            ? `Video pronto (${asset.sizeKB > 1024 ? (asset.sizeKB / 1024).toFixed(1) + ' MB' : asset.sizeKB + ' KB'})`
            : `Immagine WebP pronta (${asset.sizeKB} KB)`,
          'success'
        );
      } catch (err) {
        refreshPreviewAndMeta();
        showToast(err.message || 'Errore caricamento media', 'error');
      }
    }

    pathInput.addEventListener('input', () => {
      const normalized = normalizeMediaJsonPath(pathInput.value);
      setSrc(normalized);
      markDirty(true);
      refreshPreviewAndMeta();
    });
    pathInput.addEventListener('blur', () => {
      const normalized = normalizeMediaJsonPath(pathInput.value);
      pathInput.value = normalized;
      setSrc(normalized);
    });

    fileInput.addEventListener('change', () => {
      if (fileInput.files && fileInput.files.length) {
        handleFiles(fileInput.files);
        fileInput.value = '';
      }
    });

    const uploadBtn = el('button', {
      type: 'button',
      className: 'btn btn--secondary btn--xs',
      text: allowVideo ? 'Carica Foto o Video' : 'Carica / Sostituisci Immagine',
      onClick: () => fileInput.click(),
    });

    const clearBtn = el('button', {
      type: 'button',
      className: 'btn btn--ghost btn--xs',
      text: 'Rimuovi',
      onClick: () => {
        setSrc('');
        pathInput.value = '';
        markDirty(true);
        refreshPreviewAndMeta();
        if (onClear) onClear();
      },
    });

    wrapper.addEventListener('dragover', (e) => {
      e.preventDefault();
      wrapper.classList.add('is-dragover');
    });
    wrapper.addEventListener('dragleave', () => {
      wrapper.classList.remove('is-dragover');
    });
    wrapper.addEventListener('drop', (e) => {
      e.preventDefault();
      wrapper.classList.remove('is-dragover');
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
        handleFiles(e.dataTransfer.files);
      }
    });

    const topLabel = label
      ? el('div', { className: 'field__label', text: label })
      : null;

    const browseGithubPanel = el('div', { className: 'gh-picker', hidden: true });

    const browseGithubBtn = el('button', {
      type: 'button',
      className: 'btn btn--ghost btn--xs',
      text: 'Scegli da GitHub',
      title: 'Mostra anteprima dei file già presenti su GitHub in assets/',
      onClick: async () => {
        if (!browseGithubPanel.hidden) {
          browseGithubPanel.hidden = true;
          return;
        }
        browseGithubBtn.disabled = true;
        browseGithubBtn.textContent = 'Caricamento...';
        try {
          const { owner, repo, branch } = state.auth;
          const slug = slugify(getSlug()) || 'project';
          const dirs = [`assets/projects/${slug}`, 'assets'];
          const files = [];
          for (const dir of dirs) {
            try {
              const res = await githubRequest(
                `${GITHUB_API}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodeRepoPath(dir)}?ref=${encodeURIComponent(branch)}`
              );
              if (Array.isArray(res)) {
                res.forEach((entry) => {
                  const isAllowed = allowVideo
                    ? /\.(webp|png|jpe?g|gif|svg|mp4|webm|mov|m4v|ogv)$/i.test(entry.name)
                    : /\.(webp|png|jpe?g|gif|svg)$/i.test(entry.name);
                  if (entry && entry.type === 'file' && isAllowed) {
                    files.push({
                      jsonPath: `./${entry.path}`,
                      name: entry.name,
                      isVideo: isVideoPath(entry.name),
                      thumbUrl: entry.download_url || resolveAssetUrlForDisplay(`./${entry.path}`),
                    });
                  }
                });
              }
            } catch (_) {}
          }
          browseGithubPanel.innerHTML = '';
          browseGithubPanel.appendChild(
            el('div', { className: 'gh-picker__head' }, [
              el('strong', { text: `Immagini su GitHub (${files.length})` }),
              el('button', {
                type: 'button',
                className: 'btn btn--ghost btn--xs',
                text: 'Chiudi',
                onClick: () => {
                  browseGithubPanel.hidden = true;
                },
              }),
            ])
          );
          if (!files.length) {
            browseGithubPanel.appendChild(
              el('p', { className: 'muted', style: 'margin:0;font-size:12px;', text: 'Nessuna immagine trovata su GitHub in questa cartella.' })
            );
          } else {
            const currentVal = (getSrc() || '').trim();
            const grid = el(
              'div',
              { className: 'gh-picker__grid' },
              files.map((item) =>
                el(
                  'button',
                  {
                    type: 'button',
                    className: `gh-picker__item ${currentVal === item.jsonPath ? 'is-selected' : ''}`,
                    title: item.jsonPath,
                    onClick: () => {
                      setSrc(item.jsonPath);
                      pathInput.value = item.jsonPath;
                      markDirty(true);
                      refreshPreviewAndMeta();
                      browseGithubPanel.hidden = true;
                    },
                  },
                  [
                    item.isVideo
                      ? el('video', {
                          className: 'gh-picker__thumb',
                          src: item.thumbUrl,
                          muted: true,
                          preload: 'metadata',
                        })
                      : el('img', {
                          className: 'gh-picker__thumb',
                          src: item.thumbUrl,
                          alt: item.name,
                          loading: 'lazy',
                        }),
                    el('span', { className: 'gh-picker__name', text: item.name }),
                  ]
                )
              )
            );
            browseGithubPanel.appendChild(grid);
          }
          browseGithubPanel.hidden = false;
        } finally {
          browseGithubBtn.disabled = false;
          browseGithubBtn.textContent = 'Scegli da GitHub';
        }
      },
    });

    const mainRow = el('div', { className: 'uploader__main' }, [
      previewBox,
      el('div', { className: 'uploader__controls' }, [
        el('div', { className: 'btn-group' }, [uploadBtn, browseGithubBtn, clearBtn]),
        pathInput,
        metaRow,
      ]),
    ]);

    if (topLabel) wrapper.appendChild(topLabel);
    wrapper.appendChild(fileInput);
    wrapper.appendChild(mainRow);
    if (getPos && setPos) {
      wrapper.appendChild(
        createCropPositionControl({
          getPos,
          setPos,
          onPreviewUpdate: refreshPreviewAndMeta,
        })
      );
    }
    if (allowVideo && getAudio && setAudio) {
      wrapper.appendChild(audioRow);
    }
    wrapper.appendChild(browseGithubPanel);
    refreshPreviewAndMeta();

    return wrapper;
  }

  function createVideoUploader({ label, placeholder, hintText, allowEmbed, getSrc, setSrc, getSlug }) {
    const videoUploader = el('div', { className: 'uploader' });
    const previewBox = el('div', { className: 'uploader__preview', title: 'Passa con il mouse per testare il video' });
    const pathInput = el('input', {
      type: 'text',
      className: 'input input--sm mono',
      placeholder: placeholder || './assets/projects/slug/video.mp4',
      value: getSrc() || '',
    });
    const metaRow = el('div', { className: 'uploader__meta' });
    const fileInput = el('input', {
      type: 'file',
      accept: 'video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov,.m4v',
      hidden: true,
    });

    function refreshVideoUi() {
      const val = (getSrc() || '').trim();
      previewBox.innerHTML = '';
      metaRow.innerHTML = '';
      const pending =
        state.pendingAssets.get(val) || state.pendingAssets.get(`./${toRepoPath(val)}`);
      if (pending) {
        const vEl = el('video', {
          src: pending.objectUrl,
          muted: true,
          loop: true,
          playsinline: true,
          style: 'width:100%;height:100%;object-fit:cover;',
        });
        previewBox.appendChild(vEl);
        const mb = (pending.sizeKB / 1024).toFixed(1);
        metaRow.appendChild(
          el('span', {
            className: 'badge badge--blue',
            text: `Video pronto: ${pending.sizeKB > 1024 ? mb + ' MB' : pending.sizeKB + ' KB'}`,
          })
        );
        if (pending.sizeKB > 25600) {
          metaRow.appendChild(
            el('span', {
              className: 'badge badge--amber',
              text: 'File > 25 MB: per video pesanti è consigliato YouTube/Vimeo',
            })
          );
        }
      } else if (allowEmbed && /youtube\.com|youtu\.be|vimeo\.com/i.test(val)) {
        previewBox.appendChild(el('span', { text: 'Embed' }));
        metaRow.appendChild(el('span', { className: 'badge badge--green', text: 'Link YouTube / Vimeo rilevato' }));
      } else if (val) {
        const vEl = el('video', {
          src: resolveAssetUrlForDisplay(val),
          muted: true,
          loop: true,
          playsinline: true,
          style: 'width:100%;height:100%;object-fit:cover;',
        });
        previewBox.appendChild(vEl);
        metaRow.appendChild(el('span', { className: 'badge badge--neutral', text: 'Percorso video' }));
      } else {
        previewBox.appendChild(el('span', { text: 'Nessun video' }));
        metaRow.appendChild(
          el('span', {
            className: 'muted',
            text: hintText || 'Trascina un file .mp4/.webm/.mov oppure incolla un percorso.',
          })
        );
      }
    }

    previewBox.addEventListener('mouseenter', () => {
      const v = previewBox.querySelector('video');
      if (v) {
        const p = v.play();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      }
    });
    previewBox.addEventListener('mouseleave', () => {
      const v = previewBox.querySelector('video');
      if (v) {
        v.pause();
        v.currentTime = 0;
      }
    });

    async function handleVideoFiles(files) {
      const file = files && files[0];
      if (!file) return;
      try {
        metaRow.innerHTML = '';
        metaRow.appendChild(el('span', { className: 'badge badge--amber', text: 'Lettura file video...' }));
        const jsonPath = await processUploadedVideoForProject(file, getSlug());
        setSrc(jsonPath);
        pathInput.value = jsonPath;
        markDirty(true);
        refreshVideoUi();
        showToast('Video pronto per la pubblicazione.', 'success');
      } catch (err) {
        refreshVideoUi();
        showToast(err.message || 'Errore caricamento video', 'error');
      }
    }

    pathInput.addEventListener('input', () => {
      setSrc(pathInput.value.trim());
      markDirty(true);
      refreshVideoUi();
    });
    fileInput.addEventListener('change', () => {
      if (fileInput.files && fileInput.files.length) {
        handleVideoFiles(fileInput.files);
        fileInput.value = '';
      }
    });
    videoUploader.addEventListener('dragover', (e) => {
      e.preventDefault();
      videoUploader.classList.add('is-dragover');
    });
    videoUploader.addEventListener('dragleave', () => videoUploader.classList.remove('is-dragover'));
    videoUploader.addEventListener('drop', (e) => {
      e.preventDefault();
      videoUploader.classList.remove('is-dragover');
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
        handleVideoFiles(e.dataTransfer.files);
      }
    });

    if (label) {
      videoUploader.appendChild(el('div', { className: 'field__label', text: label }));
    }
    videoUploader.appendChild(fileInput);
    videoUploader.appendChild(
      el('div', { className: 'uploader__main' }, [
        previewBox,
        el('div', { className: 'uploader__controls' }, [
          el('div', { className: 'btn-group' }, [
            el('button', {
              type: 'button',
              className: 'btn btn--secondary btn--xs',
              text: 'Carica Video',
              onClick: () => fileInput.click(),
            }),
            el('button', {
              type: 'button',
              className: 'btn btn--ghost btn--xs',
              text: 'Rimuovi',
              onClick: () => {
                setSrc('');
                pathInput.value = '';
                markDirty(true);
                refreshVideoUi();
              },
            }),
          ]),
          pathInput,
          metaRow,
        ]),
      ])
    );
    refreshVideoUi();
    return videoUploader;
  }

  /* ==========================================================================
   * FLOATING LINK POPOVER ([parola](url))
   * ========================================================================== */
  function findMarkdownLinkAtSelection(text, start, end) {
    const regex = /\[([^\]]*)\]\(([^)]*)\)/g;
    let match;
    while ((match = regex.exec(text)) !== null) {
      const mStart = match.index;
      const mEnd = match.index + match[0].length;
      if (
        (start >= mStart && start <= mEnd) ||
        (end >= mStart && end <= mEnd) ||
        (start <= mStart && end >= mEnd)
      ) {
        return {
          start: mStart,
          end: mEnd,
          label: match[1],
          url: match[2],
        };
      }
    }
    return null;
  }

  function detectWordBounds(text, pos) {
    const leftSlice = text.slice(0, pos);
    const rightSlice = text.slice(pos);
    const leftMatch = leftSlice.match(/[^\s.,;:!?()[\]"'«»]+$/);
    const rightMatch = rightSlice.match(/^[^\s.,;:!?()[\]"'«»]+/);
    if (!leftMatch && !rightMatch) return null;
    const start = leftMatch ? pos - leftMatch[0].length : pos;
    const end = rightMatch ? pos + rightMatch[0].length : pos;
    if (end <= start) return null;
    return { start, end, text: text.slice(start, end) };
  }

  function populateLinkTargets(type, preselectUrl) {
    els.lpTargetSelect.innerHTML = '';
    const isCustom = type === 'custom';
    els.lpTargetSelectWrap.hidden = isCustom;
    els.lpCustomWrap.hidden = !isCustom;

    if (type === 'category') {
      const cats = (state.site && state.site.categories) || [];
      cats.forEach((cat) => {
        const val = `works.html?cat=${cat.id}`;
        const label = `${cat.label.it || cat.label.en || cat.id} (${val})`;
        els.lpTargetSelect.appendChild(el('option', { value: val, text: label }));
      });
    } else if (type === 'service') {
      const svcs = (state.site && state.site.services) || [];
      svcs.forEach((svc) => {
        const val = `works.html?service=${svc.id}`;
        const label = `${svc.label.it || svc.label.en || svc.id} (${val})`;
        els.lpTargetSelect.appendChild(el('option', { value: val, text: label }));
      });
    } else if (type === 'project') {
      state.projects.forEach((p) => {
        const val = `project.html?slug=${p.slug}`;
        const title = p.title.it || p.title.en || p.slug;
        els.lpTargetSelect.appendChild(el('option', { value: val, text: `${title} (${p.slug})` }));
      });
    } else if (type === 'page') {
      const pages = [
        { url: 'index.html', label: 'Home (index.html)' },
        { url: 'works.html', label: 'Archivio Progetti (works.html)' },
        { url: 'about.html', label: 'About / Chi sono (about.html)' },
        { url: 'contacts.html', label: 'Contatti (contacts.html)' },
      ];
      pages.forEach((pg) => {
        els.lpTargetSelect.appendChild(el('option', { value: pg.url, text: pg.label }));
      });
    }

    if (preselectUrl) {
      if (isCustom) {
        els.lpCustomInput.value = preselectUrl;
        els.lpUrl.value = preselectUrl;
      } else {
        const found = Array.from(els.lpTargetSelect.options).some((opt) => opt.value === preselectUrl);
        if (found) {
          els.lpTargetSelect.value = preselectUrl;
        }
        els.lpUrl.value = preselectUrl;
      }
    } else if (!isCustom && els.lpTargetSelect.options.length > 0) {
      els.lpUrl.value = els.lpTargetSelect.value;
    } else if (isCustom) {
      els.lpCustomInput.value = '';
      els.lpUrl.value = '';
    }
  }

  function inferLinkTypeFromUrl(url) {
    const u = String(url || '').trim();
    if (/^works\.html\?cat=/i.test(u)) return 'category';
    if (/^works\.html\?(service|filter)=/i.test(u)) return 'service';
    if (/^project\.html\?slug=/i.test(u)) return 'project';
    if (/^(index|works|about|contacts)\.html$/i.test(u)) return 'page';
    return 'custom';
  }

  function openLinkPopover(anchorEl, textarea, onChange) {
    const value = textarea.value || '';
    let selStart = typeof textarea.selectionStart === 'number' ? textarea.selectionStart : value.length;
    let selEnd = typeof textarea.selectionEnd === 'number' ? textarea.selectionEnd : value.length;

    const existing = findMarkdownLinkAtSelection(value, selStart, selEnd);
    let initialText = '';
    let initialUrl = '';

    if (existing) {
      selStart = existing.start;
      selEnd = existing.end;
      initialText = existing.label;
      initialUrl = existing.url;
    } else if (selEnd > selStart) {
      initialText = value.slice(selStart, selEnd);
    } else {
      const word = detectWordBounds(value, selStart);
      if (word) {
        selStart = word.start;
        selEnd = word.end;
        initialText = word.text;
      }
    }

    state.linkEditor = {
      textarea,
      onChange,
      rangeStart: selStart,
      rangeEnd: selEnd,
      existingMatch: existing,
    };

    const inferredType = existing ? inferLinkTypeFromUrl(initialUrl) : 'category';
    els.lpText.value = initialText;
    els.lpType.value = inferredType;
    populateLinkTargets(inferredType, existing ? initialUrl : null);
    els.lpRemove.hidden = !existing;

    els.linkPopover.hidden = false;

    // Position near anchor button within viewport bounds
    const rect = anchorEl.getBoundingClientRect();
    const popRect = els.linkPopover.getBoundingClientRect();
    const top = Math.min(
      window.innerHeight - popRect.height - 12,
      Math.max(12, rect.bottom + 6)
    );
    const left = Math.min(
      window.innerWidth - popRect.width - 12,
      Math.max(12, rect.right - popRect.width)
    );
    els.linkPopover.style.top = `${top}px`;
    els.linkPopover.style.left = `${left}px`;

    if (!initialText) {
      els.lpText.focus();
    } else if (inferredType === 'custom') {
      els.lpCustomInput.focus();
    } else {
      els.lpTargetSelect.focus();
    }
  }

  function closeLinkPopover() {
    els.linkPopover.hidden = true;
    state.linkEditor = null;
  }

  function applyLinkPopover() {
    if (!state.linkEditor) return;
    const { textarea, onChange, rangeStart, rangeEnd } = state.linkEditor;
    const text = els.lpText.value.trim();
    const url = els.lpUrl.value.trim();

    if (!text) {
      showToast('Inserisci la parola o il testo del link.', 'error');
      els.lpText.focus();
      return;
    }
    if (!url) {
      showToast('Inserisci o seleziona una destinazione URL.', 'error');
      els.lpUrl.focus();
      return;
    }

    const md = `[${text}](${url})`;
    const prev = textarea.value;
    const next = prev.slice(0, rangeStart) + md + prev.slice(rangeEnd);
    textarea.value = next;
    onChange(next);

    const cursorPos = rangeStart + md.length;
    textarea.focus();
    textarea.setSelectionRange(cursorPos, cursorPos);
    closeLinkPopover();
  }

  function removeLinkPopover() {
    if (!state.linkEditor || !state.linkEditor.existingMatch) return;
    const { textarea, onChange, rangeStart, rangeEnd } = state.linkEditor;
    const plain = els.lpText.value.trim() || state.linkEditor.existingMatch.label;
    const prev = textarea.value;
    const next = prev.slice(0, rangeStart) + plain + prev.slice(rangeEnd);
    textarea.value = next;
    onChange(next);
    textarea.focus();
    textarea.setSelectionRange(rangeStart, rangeStart + plain.length);
    closeLinkPopover();
  }

  /* ==========================================================================
   * TAB 1: SITO & TASSONOMIA
   * ========================================================================== */
  function renderSiteTab() {
    const s = state.site;
    if (!s) return;
    const container = els.panelSite;
    container.innerHTML = '';

    const sections = [
      {
        id: 'home',
        label: 'Hero & Home',
        guide: 'In questa sezione puoi modificare il nome del brand, la frase principale della Hero (con parole cliccabili tramite “🔗 Link”), il titolo della sezione Progetti Selezionati e le etichette di Home in italiano e inglese.',
      },
      {
        id: 'favicon',
        label: 'Favicon / Icona Browser',
        guide: 'In questa sezione puoi caricare un’immagine (.png, .jpg o .webp) per convertirla automaticamente in icona quadrata 192×192 px (.png), controllarne l’anteprima a 32×32 e 64×64 px e pubblicarla in assets/favicon.png.',
      },
      {
        id: 'about',
        label: 'About / Chi sono',
        guide: 'In questa sezione puoi modificare i due paragrafi di presentazione (con link rapidi), personalizzare i titoli di sezione e aggiungere, riordinare (↑/↓) o eliminare Esperienze lavorative, Formazione e Lingue.',
      },
      {
        id: 'contacts',
        label: 'Contatti & Footer',
        guide: 'In questa sezione puoi aggiornare email, telefono e nota crediti, e aggiungere, riordinare o rimuovere i collegamenti ai profili Social e i link nel Footer del sito.',
      },
      {
        id: 'taxonomy',
        label: 'Categorie, Servizi & Filtri',
        guide: 'In questa sezione puoi creare, rinominare, riordinare o eliminare le Categorie principali, i Servizi offerti e i tag/filtri visibili nella pagina Archivio Progetti (works).',
      },
      {
        id: 'ui',
        label: 'UI & Navigazione',
        guide: 'In questa sezione puoi tradurre o personalizzare le voci del menu di navigazione, i pulsanti/contatori della pagina Progetti e le etichette della scheda di dettaglio progetto.',
      },
      {
        id: 'seo',
        label: 'SEO Pagine',
        guide: 'In questa sezione puoi impostare i titoli della scheda browser (<title>) e le descrizioni per i motori di ricerca (meta description) di tutte le pagine pubbliche in IT/EN.',
      },
    ];

    container.appendChild(
      el('div', { className: 'section-header' }, [
        el('h2', { text: 'Sito & Tassonomia' }),
        el('span', {
          className: 'muted',
          text: 'Campi bilingue IT / EN affiancati. Usa “🔗 Link” per inserire link rapidi.',
        }),
      ])
    );

    const subnav = el(
      'div',
      { className: 'subnav' },
      sections.map((sec) =>
        el('button', {
          type: 'button',
          className: `subnav__btn ${state.activeSiteSection === sec.id ? 'is-active' : ''}`,
          text: sec.label,
          onClick: () => {
            state.activeSiteSection = sec.id;
            renderSiteTab();
          },
        })
      )
    );
    container.appendChild(subnav);

    const currentSec = sections.find((sec) => sec.id === state.activeSiteSection) || sections[0];
    container.appendChild(
      el('div', { className: 'section-guide' }, [
        el('strong', { text: `${currentSec.label}: ` }),
        el('span', { text: currentSec.guide }),
      ])
    );

    const body = el('div', { className: 'stack' });
    container.appendChild(body);

    switch (state.activeSiteSection) {
      case 'home':
        renderSiteHomeSection(body, s);
        break;
      case 'favicon':
        renderSiteFaviconSection(body, s);
        break;
      case 'about':
        renderSiteAboutSection(body, s);
        break;
      case 'contacts':
        renderSiteContactsSection(body, s);
        break;
      case 'taxonomy':
        renderSiteTaxonomySection(body, s);
        break;
      case 'ui':
        renderSiteUiSection(body, s);
        break;
      case 'seo':
        renderSiteSeoSection(body, s);
        break;
    }
  }

  function renderSiteHomeSection(container, s) {
    const brandInput = el('input', {
      type: 'text',
      className: 'input',
      value: s.brandName,
    });
    brandInput.addEventListener('input', () => {
      s.brandName = brandInput.value;
      markDirty(true);
    });

    container.appendChild(
      el('div', { className: 'card stack' }, [
        el('div', { className: 'card__header' }, [
          el('h3', { className: 'card__title', text: 'Brand & Home (Hero)' }),
        ]),
        el('div', { className: 'field' }, [
          el('label', { className: 'field__label', text: 'Brand Name' }),
          brandInput,
        ]),
        createBiField({
          label: 'Hero Statement (supporta [parola](url))',
          obj: s.home.heroStatement,
          multiline: true,
          rich: true,
          rows: 3,
        }),
        createBiField({ label: 'Hero CTA (Selected Works)', obj: s.home.heroCta }),
        createBiField({ label: 'Etichetta "Altri Progetti" (More Works)', obj: s.home.moreWorks }),
        createBiField({ label: 'Etichetta Client', obj: s.home.clientLabel }),
        createBiField({ label: 'Etichetta Service', obj: s.home.serviceLabel }),
      ])
    );
  }

  function convertImageToFaviconPng(file) {
    return new Promise((resolve, reject) => {
      if (!isImageFile(file)) {
        reject(new Error('Seleziona un file immagine valido (.png, .jpg, .webp).'));
        return;
      }

      const sourceUrl = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        try {
          const origW = img.naturalWidth || img.width;
          const origH = img.naturalHeight || img.height;
          if (!origW || !origH) {
            URL.revokeObjectURL(sourceUrl);
            reject(new Error('Impossibile leggere le dimensioni dell’immagine.'));
            return;
          }

          const size = 192;
          const canvas = document.createElement('canvas');
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext('2d');
          ctx.clearRect(0, 0, size, size);

          const scale = Math.min(size / origW, size / origH);
          const drawW = Math.round(origW * scale);
          const drawH = Math.round(origH * scale);
          const offsetX = Math.round((size - drawW) / 2);
          const offsetY = Math.round((size - drawH) / 2);
          ctx.drawImage(img, offsetX, offsetY, drawW, drawH);

          canvas.toBlob(async (blob) => {
            URL.revokeObjectURL(sourceUrl);
            if (!blob) {
              reject(new Error('Conversione PNG 192×192 non riuscita.'));
              return;
            }
            const arrayBuf = await blob.arrayBuffer();
            const base64 = uint8ToBase64(new Uint8Array(arrayBuf));
            const objectUrl = URL.createObjectURL(blob);
            const sizeKB = Math.max(1, Math.round(blob.size / 1024));
            const originalSizeKB = Math.max(1, Math.round(file.size / 1024));

            resolve({
              blob,
              base64,
              objectUrl,
              sizeKB,
              originalSizeKB,
              width: size,
              height: size,
            });
          }, 'image/png');
        } catch (err) {
          URL.revokeObjectURL(sourceUrl);
          reject(err);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(sourceUrl);
        reject(new Error('Errore durante il caricamento dell’immagine.'));
      };
      img.src = sourceUrl;
    });
  }

  function renderSiteFaviconSection(container, s) {
    const FAVICON_JSON_PATH = './assets/favicon.png';
    const FAVICON_REPO_PATH = 'assets/favicon.png';

    const previewsWrap = el('div', { className: 'favicon-previews' });
    const statusRow = el('div', { className: 'uploader__meta' });

    const pathInput = el('input', {
      type: 'text',
      className: 'input input--sm mono',
      value: s.favicon || FAVICON_JSON_PATH,
      placeholder: FAVICON_JSON_PATH,
    });

    const fileInput = el('input', {
      type: 'file',
      accept: '.png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp',
      hidden: true,
    });

    function refreshFaviconUi() {
      const val = (s.favicon || '').trim();
      previewsWrap.innerHTML = '';
      statusRow.innerHTML = '';

      const displayUrl = val ? resolveAssetUrlForDisplay(val) : '';

      [32, 64].forEach((px) => {
        const frame = el('div', {
          className: `favicon-preview-frame favicon-preview-frame--${px}`,
        });
        if (displayUrl) {
          const img = el('img', {
            src: displayUrl,
            alt: `Anteprima favicon ${px}x${px}`,
          });
          img.addEventListener('error', () => {
            frame.innerHTML = '';
            frame.appendChild(el('span', { className: 'muted', style: 'font-size:10px;', text: '—' }));
          });
          frame.appendChild(img);
        } else {
          frame.appendChild(el('span', { className: 'muted', style: 'font-size:10px;', text: '—' }));
        }

        previewsWrap.appendChild(
          el('div', { className: 'favicon-preview-item' }, [
            frame,
            el('span', { className: 'field__hint mono', text: `${px}×${px} px` }),
          ])
        );
      });

      const pending =
        state.pendingAssets.get(val) || state.pendingAssets.get(FAVICON_JSON_PATH);
      if (pending) {
        statusRow.appendChild(
          el('span', {
            className: 'badge badge--blue',
            text: `PNG 192×192 pronto: ${pending.sizeKB} KB (da ${pending.originalSizeKB} KB) · verrà caricato in ${FAVICON_REPO_PATH}`,
          })
        );
      } else if (val) {
        statusRow.appendChild(
          el('span', {
            className: 'badge badge--neutral',
            text: `Icona attuale: ${val}`,
          })
        );
      } else {
        statusRow.appendChild(
          el('span', { className: 'muted', text: 'Nessuna favicon impostata.' })
        );
      }
    }

    async function handleFaviconFile(files) {
      const file = files && files[0];
      if (!file) return;
      try {
        statusRow.innerHTML = '';
        statusRow.appendChild(
          el('span', { className: 'badge badge--amber', text: 'Conversione 192×192 PNG in corso...' })
        );
        const converted = await convertImageToFaviconPng(file);
        const prev = state.pendingAssets.get(FAVICON_JSON_PATH);
        if (prev && prev.objectUrl) {
          URL.revokeObjectURL(prev.objectUrl);
        }
        state.pendingAssets.set(FAVICON_JSON_PATH, {
          jsonPath: FAVICON_JSON_PATH,
          repoPath: FAVICON_REPO_PATH,
          ...converted,
        });
        s.favicon = FAVICON_JSON_PATH;
        pathInput.value = FAVICON_JSON_PATH;
        markDirty(true);
        refreshFaviconUi();
        showToast(`Favicon 192×192 PNG pronta (${converted.sizeKB} KB).`, 'success');
      } catch (err) {
        refreshFaviconUi();
        showToast(err.message || 'Errore durante la conversione favicon.', 'error');
      }
    }

    pathInput.addEventListener('input', () => {
      s.favicon = pathInput.value.trim();
      markDirty(true);
      refreshFaviconUi();
    });

    fileInput.addEventListener('change', () => {
      if (fileInput.files && fileInput.files.length) {
        handleFaviconFile(fileInput.files);
        fileInput.value = '';
      }
    });

    const dropZone = el('div', { className: 'uploader' }, [
      fileInput,
      el('div', { className: 'btn-group' }, [
        el('button', {
          type: 'button',
          className: 'btn btn--primary btn--sm',
          text: 'Carica Immagine (.png, .jpg, .webp)',
          onClick: () => fileInput.click(),
        }),
      ]),
      el('div', { className: 'field' }, [
        el('label', { className: 'field__label', text: 'Percorso salvato in site.json' }),
        pathInput,
      ]),
      statusRow,
    ]);

    dropZone.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropZone.classList.add('is-dragover');
    });
    dropZone.addEventListener('dragleave', () => {
      dropZone.classList.remove('is-dragover');
    });
    dropZone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropZone.classList.remove('is-dragover');
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
        handleFaviconFile(e.dataTransfer.files);
      }
    });

    container.appendChild(
      el('div', { className: 'card stack' }, [
        el('div', { className: 'card__header' }, [
          el('h3', { className: 'card__title', text: 'Favicon / Icona Browser' }),
        ]),
        el('p', {
          className: 'muted',
          text: 'Carica un’immagine (.png, .jpg, .webp): verrà convertita automaticamente nel browser in un quadrato 192×192 px in formato .png e caricata in assets/favicon.png al salvataggio su GitHub.',
        }),
        el('div', { className: 'field' }, [
          el('span', { className: 'field__label', text: 'Anteprima dimensioni reali' }),
          previewsWrap,
        ]),
        dropZone,
      ])
    );

    refreshFaviconUi();
  }

  function renderRepeatableListCard({ title, items, createItem, renderItemFields, onRefresh }) {
    const listWrap = el('div', { className: 'list-editor' });

    function drawList() {
      listWrap.innerHTML = '';
      if (!items.length) {
        listWrap.appendChild(el('p', { className: 'muted', text: 'Nessun elemento presente.' }));
      }
      items.forEach((item, idx) => {
        const upBtn = el('button', {
          type: 'button',
          className: 'icon-btn',
          text: '↑',
          disabled: idx === 0,
          title: 'Sposta su',
          onClick: () => {
            [items[idx - 1], items[idx]] = [items[idx], items[idx - 1]];
            markDirty(true);
            drawList();
          },
        });
        const downBtn = el('button', {
          type: 'button',
          className: 'icon-btn',
          text: '↓',
          disabled: idx === items.length - 1,
          title: 'Sposta giù',
          onClick: () => {
            [items[idx + 1], items[idx]] = [items[idx], items[idx + 1]];
            markDirty(true);
            drawList();
          },
        });
        const delBtn = el('button', {
          type: 'button',
          className: 'icon-btn icon-btn--danger',
          text: '✕',
          title: 'Elimina voce',
          onClick: () => {
            items.splice(idx, 1);
            markDirty(true);
            drawList();
            if (onRefresh) onRefresh();
          },
        });

        const itemCard = el('div', { className: 'list-item-card' }, [
          el('div', { className: 'list-item-card__bar' }, [
            el('strong', { text: `#${idx + 1}` }),
            el('div', { className: 'list-item-card__controls' }, [upBtn, downBtn, delBtn]),
          ]),
          ...renderItemFields(item, idx, drawList),
        ]);
        listWrap.appendChild(itemCard);
      });
    }

    drawList();

    return el('div', { className: 'card stack' }, [
      el('div', { className: 'card__header' }, [
        el('h3', { className: 'card__title', text: title }),
        el('button', {
          type: 'button',
          className: 'btn btn--secondary btn--sm',
          text: '+ Aggiungi voce',
          onClick: () => {
            items.push(createItem());
            markDirty(true);
            drawList();
            if (onRefresh) onRefresh();
          },
        }),
      ]),
      listWrap,
    ]);
  }

  function renderSiteAboutSection(container, s) {
    container.appendChild(
      el('div', { className: 'card stack' }, [
        el('div', { className: 'card__header' }, [
          el('h3', { className: 'card__title', text: 'Testi Principali About' }),
        ]),
        createBiField({
          label: 'Paragrafo 1 (supporta [parola](url))',
          obj: s.about.paragraph1,
          multiline: true,
          rich: true,
          rows: 4,
        }),
        createBiField({
          label: 'Paragrafo 2 (supporta [parola](url))',
          obj: s.about.paragraph2,
          multiline: true,
          rich: true,
          rows: 3,
        }),
        createBiField({ label: 'Bottone CTA About', obj: s.about.cta }),
      ])
    );

    container.appendChild(
      el('div', { className: 'card stack' }, [
        el('div', { className: 'card__header' }, [
          el('h3', { className: 'card__title', text: 'Titoli Sezioni About' }),
        ]),
        createBiField({ label: 'Titolo Esperienze', obj: s.about.headings.experience }),
        createBiField({ label: 'Titolo Formazione', obj: s.about.headings.education }),
        createBiField({ label: 'Titolo Lingue', obj: s.about.headings.language }),
      ])
    );

    container.appendChild(
      renderRepeatableListCard({
        title: 'Esperienze (about.experiences)',
        items: s.about.experiences,
        createItem: () => ({
          company: { it: '', en: '' },
          url: '',
          role: { it: '', en: '' },
          type: { it: '', en: '' },
          year: String(new Date().getFullYear()),
        }),
        renderItemFields: (item) => {
          const urlInput = el('input', { type: 'text', className: 'input', value: item.url || '' });
          urlInput.addEventListener('input', () => {
            item.url = urlInput.value;
            markDirty(true);
          });
          const yearInput = el('input', { type: 'text', className: 'input', value: item.year || '' });
          yearInput.addEventListener('input', () => {
            item.year = yearInput.value;
            markDirty(true);
          });
          return [
            el('div', { className: 'form-row-2' }, [
              el('div', { className: 'field' }, [
                el('label', { className: 'field__label', text: 'URL Azienda / Progetto' }),
                urlInput,
              ]),
              el('div', { className: 'field' }, [
                el('label', { className: 'field__label', text: 'Anno' }),
                yearInput,
              ]),
            ]),
            createBiField({ label: 'Azienda / Ente', obj: item.company }),
            createBiField({ label: 'Ruolo', obj: item.role }),
            createBiField({ label: 'Tipologia (es. Internship / Freelancer)', obj: item.type }),
          ];
        },
      })
    );

    container.appendChild(
      renderRepeatableListCard({
        title: 'Formazione (about.education)',
        items: s.about.education,
        createItem: () => ({
          school: { it: '', en: '' },
          degree: { it: '', en: '' },
        }),
        renderItemFields: (item) => [
          createBiField({ label: 'Scuola / Università', obj: item.school }),
          createBiField({ label: 'Titolo di studio', obj: item.degree }),
        ],
      })
    );

    container.appendChild(
      renderRepeatableListCard({
        title: 'Lingue (about.languages)',
        items: s.about.languages,
        createItem: () => ({ it: '', en: '' }),
        renderItemFields: (item) => [createBiField({ label: 'Lingua', obj: item })],
      })
    );
  }

  function renderSiteContactsSection(container, s) {
    const emailInput = el('input', { type: 'email', className: 'input', value: s.contacts.email });
    emailInput.addEventListener('input', () => {
      s.contacts.email = emailInput.value;
      markDirty(true);
    });
    const phoneInput = el('input', { type: 'text', className: 'input', value: s.contacts.phone });
    phoneInput.addEventListener('input', () => {
      s.contacts.phone = phoneInput.value;
      markDirty(true);
    });

    container.appendChild(
      el('div', { className: 'card stack' }, [
        el('div', { className: 'card__header' }, [
          el('h3', { className: 'card__title', text: 'Contatti Diretti' }),
        ]),
        el('div', { className: 'form-row-2' }, [
          el('div', { className: 'field' }, [
            el('label', { className: 'field__label', text: 'Indirizzo Email' }),
            emailInput,
          ]),
          el('div', { className: 'field' }, [
            el('label', { className: 'field__label', text: 'Telefono' }),
            phoneInput,
          ]),
        ]),
        createBiField({ label: 'Etichetta Email', obj: s.contacts.emailLabel }),
        createBiField({ label: 'Etichetta Telefono', obj: s.contacts.phoneLabel }),
        createBiField({
          label: 'Nota / Credit Contatti (supporta [parola](url))',
          obj: s.contacts.credit,
          multiline: true,
          rich: true,
          rows: 2,
        }),
      ])
    );

    container.appendChild(
      renderRepeatableListCard({
        title: 'Social Links (contacts.socials)',
        items: s.contacts.socials,
        createItem: () => ({ label: { it: '', en: '' }, url: '' }),
        renderItemFields: (item) => {
          const urlInput = el('input', { type: 'text', className: 'input', value: item.url || '' });
          urlInput.addEventListener('input', () => {
            item.url = urlInput.value;
            markDirty(true);
          });
          return [
            createBiField({ label: 'Etichetta Social', obj: item.label }),
            el('div', { className: 'field' }, [
              el('label', { className: 'field__label', text: 'URL' }),
              urlInput,
            ]),
          ];
        },
      })
    );

    container.appendChild(
      renderRepeatableListCard({
        title: 'Link Footer (footer.links)',
        items: s.footer.links,
        createItem: () => ({ label: { it: '', en: '' }, url: '' }),
        renderItemFields: (item) => {
          const urlInput = el('input', { type: 'text', className: 'input', value: item.url || '' });
          urlInput.addEventListener('input', () => {
            item.url = urlInput.value;
            markDirty(true);
          });
          return [
            createBiField({ label: 'Testo Link', obj: item.label }),
            el('div', { className: 'field' }, [
              el('label', { className: 'field__label', text: 'URL (mailto:, tel:, https://...)' }),
              urlInput,
            ]),
          ];
        },
      })
    );
  }

  function renderTaxonomyListCard({ title, items, placeholderId }) {
    return renderRepeatableListCard({
      title,
      items,
      createItem: () => ({ id: '', label: { it: '', en: '' } }),
      renderItemFields: (item) => {
        let manualId = Boolean(item.id);
        const idInput = el('input', {
          type: 'text',
          className: 'input mono',
          placeholder: placeholderId,
          value: item.id || '',
        });
        idInput.addEventListener('input', () => {
          manualId = true;
          item.id = slugify(idInput.value);
          markDirty(true);
        });
        idInput.addEventListener('blur', () => {
          idInput.value = item.id;
        });

        return [
          el('div', { className: 'field' }, [
            el('label', { className: 'field__label', text: 'ID univoco (usato nei progetti e nei filtri URL)' }),
            idInput,
          ]),
          createBiField({
            label: 'Etichetta visibile',
            obj: item.label,
            onUpdate: () => {
              if (!manualId) {
                const auto = slugify(item.label.en || item.label.it);
                item.id = auto;
                idInput.value = auto;
              }
            },
          }),
        ];
      },
    });
  }

  function renderSiteTaxonomySection(container, s) {
    container.appendChild(
      renderTaxonomyListCard({
        title: 'Categorie (site.categories)',
        items: s.categories,
        placeholderId: 'es. product',
      })
    );
    container.appendChild(
      renderTaxonomyListCard({
        title: 'Servizi (site.services)',
        items: s.services,
        placeholderId: 'es. product-design',
      })
    );
    container.appendChild(
      renderTaxonomyListCard({
        title: 'Filtri Pagina Works (site.works.filters)',
        items: s.works.filters,
        placeholderId: 'es. prototyping',
      })
    );
  }

  function renderSiteUiSection(container, s) {
    container.appendChild(
      el('div', { className: 'card stack' }, [
        el('div', { className: 'card__header' }, [
          el('h3', { className: 'card__title', text: 'Navigazione Principale (nav)' }),
        ]),
        createBiField({ label: 'Voce Works / Progetti', obj: s.nav.works }),
        createBiField({ label: 'Voce About / Chi sono', obj: s.nav.about }),
        createBiField({ label: 'Voce Contacts / Contatti', obj: s.nav.contacts }),
        createBiField({ label: 'Etichetta Menu (mobile)', obj: s.nav.menu }),
        createBiField({ label: 'Etichetta Chiudi (mobile)', obj: s.nav.close }),
        createBiField({ label: 'ARIA Apri Menu', obj: s.nav.openMenuAria }),
        createBiField({ label: 'ARIA Chiudi Menu', obj: s.nav.closeMenuAria }),
      ])
    );

    container.appendChild(
      el('div', { className: 'card stack' }, [
        el('div', { className: 'card__header' }, [
          el('h3', { className: 'card__title', text: 'Archivio Progetti UI (works)' }),
        ]),
        createBiField({ label: 'Tutte le categorie', obj: s.works.allCategories }),
        createBiField({ label: 'Reset filtri', obj: s.works.resetFilters }),
        createBiField({ label: 'Contatore singolare', obj: s.works.countSingular }),
        createBiField({ label: 'Contatore plurale', obj: s.works.countPlural }),
        createBiField({ label: 'Stato vuoto (nessun risultato)', obj: s.works.emptyState }),
        createBiField({ label: 'Bottone "Lavoriamo Insieme"', obj: s.works.workTogether }),
      ])
    );

    container.appendChild(
      el('div', { className: 'card stack' }, [
        el('div', { className: 'card__header' }, [
          el('h3', { className: 'card__title', text: 'Etichette Scheda Progetto (projectDetail)' }),
        ]),
        createBiField({ label: 'Client Label', obj: s.projectDetail.clientLabel }),
        createBiField({ label: 'Category Label', obj: s.projectDetail.categoryLabel }),
        createBiField({ label: 'Role Label', obj: s.projectDetail.roleLabel }),
        createBiField({ label: 'Context Label', obj: s.projectDetail.contextLabel }),
        createBiField({ label: 'Year Label', obj: s.projectDetail.yearLabel }),
        createBiField({ label: 'Credits Label', obj: s.projectDetail.creditsLabel }),
        createBiField({ label: 'Precedente (Prev)', obj: s.projectDetail.prev }),
        createBiField({ label: 'Successivo (Next)', obj: s.projectDetail.next }),
      ])
    );
  }

  function renderSiteSeoSection(container, s) {
    container.appendChild(
      el('div', { className: 'card stack' }, [
        el('div', { className: 'card__header' }, [
          el('h3', { className: 'card__title', text: 'Titoli & Meta Description SEO' }),
        ]),
        createBiField({ label: 'Home Title', obj: s.seo.homeTitle }),
        createBiField({ label: 'Home Description', obj: s.seo.homeDescription, multiline: true, rows: 2 }),
        createBiField({ label: 'Works Title', obj: s.seo.worksTitle }),
        createBiField({ label: 'Works Description', obj: s.seo.worksDescription, multiline: true, rows: 2 }),
        createBiField({ label: 'About Title', obj: s.seo.aboutTitle }),
        createBiField({ label: 'About Description', obj: s.seo.aboutDescription, multiline: true, rows: 2 }),
        createBiField({ label: 'Contacts Title', obj: s.seo.contactsTitle }),
        createBiField({ label: 'Contacts Description', obj: s.seo.contactsDescription, multiline: true, rows: 2 }),
        createBiField({ label: 'Suffisso Titolo Progetto', obj: s.seo.projectTitleSuffix }),
      ])
    );
  }

  /* ==========================================================================
   * TAB 2: PROGETTI (LISTA, RIORDINO, DUPLICA, ELIMINA, TOGGLE RAPIDI)
   * ========================================================================== */
  function renormalizeOrders() {
    state.projects.forEach((p, idx) => {
      p.order = idx + 1;
    });
  }

  function moveProject(index, delta) {
    const target = index + delta;
    if (target < 0 || target >= state.projects.length) return;
    const selected = state.projects[state.selectedProjectIndex];
    const [moved] = state.projects.splice(index, 1);
    state.projects.splice(target, 0, moved);
    renormalizeOrders();
    if (selected) {
      state.selectedProjectIndex = state.projects.indexOf(selected);
    }
    markDirty(true);
    renderProjectsTab();
  }

  function duplicateProject(index) {
    const src = state.projects[index];
    if (!src) return;
    const copy = deepClone(src);
    copy.slug = ensureUniqueSlug(`${src.slug}-copy`, -1);
    copy.id = ensureUniqueId(`${src.id}-copy`, -1);
    copy.status = 'draft';
    copy.featured = false;
    copy.title = {
      it: src.title.it ? `${src.title.it} (Copia)` : 'Nuova copia',
      en: src.title.en ? `${src.title.en} (Copy)` : 'New copy',
    };
    // Keep same references or clear? Keeping existing non-pending paths is convenient for templates;
    // if referencing pending asset, copy entry for new slug if needed.
    state.projects.splice(index + 1, 0, copy);
    renormalizeOrders();
    state.selectedProjectIndex = index + 1;
    markDirty(true);
    renderProjectsTab();
    showToast(`Progetto duplicato in bozza: ${copy.slug}`, 'success');
  }

  function deleteProject(index) {
    const p = state.projects[index];
    if (!p) return;
    const label = p.title.it || p.title.en || p.slug;
    if (!window.confirm(`Eliminare definitivamente il progetto "${label}"?`)) return;
    state.projects.splice(index, 1);
    renormalizeOrders();
    if (state.selectedProjectIndex >= state.projects.length) {
      state.selectedProjectIndex = Math.max(0, state.projects.length - 1);
    }
    markDirty(true);
    renderProjectsTab();
    showToast('Progetto eliminato.', 'info');
  }

  function createNewProjectAndOpen() {
    const fresh = createDefaultProject();
    state.projects.push(fresh);
    renormalizeOrders();
    state.selectedProjectIndex = state.projects.length - 1;
    state.autoSync = { slug: true, id: true };
    markDirty(true);
    switchTab('editor');
    showToast('Nuovo progetto creato con valori predefiniti.', 'success');
  }

  function renderProjectsTab() {
    const container = els.panelProjects;
    container.innerHTML = '';

    container.appendChild(
      el('div', { className: 'section-header' }, [
        el('h2', { text: `Progetti (${state.projects.length})` }),
        el('button', {
          type: 'button',
          className: 'btn btn--primary',
          text: '+ Nuovo Progetto',
          onClick: createNewProjectAndOpen,
        }),
      ])
    );

    container.appendChild(
      el('div', { className: 'section-guide' }, [
        el('strong', { text: 'Cosa puoi fare qui: ' }),
        el('span', {
          text: 'creare un nuovo progetto, cercare o filtrare per stato, pubblicare o mettere in bozza al volo (Published/Draft), mettere in evidenza in Home (Featured), cambiare l’ordine di visualizzazione (↑/↓ o numero), aprire l’editor, duplicare come bozza o eliminare progetti.',
        }),
      ])
    );

    const searchInput = el('input', {
      type: 'search',
      className: 'input',
      style: 'max-width: 320px;',
      placeholder: 'Filtra per titolo, slug, cliente, anno...',
      value: state.projectFilterQuery,
    });
    const statusSelect = el('select', { className: 'select', style: 'width: auto;' }, [
      el('option', { value: 'all', text: 'Tutti gli stati' }),
      el('option', { value: 'published', text: 'Solo Published' }),
      el('option', { value: 'draft', text: 'Solo Draft' }),
      el('option', { value: 'featured', text: 'Solo Featured (Home)' }),
    ]);
    statusSelect.value = state.projectStatusFilter;

    const listWrap = el('div', { className: 'projects-list' });

    function drawRows() {
      listWrap.innerHTML = '';
      const q = state.projectFilterQuery.trim().toLowerCase();
      const filterMode = state.projectStatusFilter;
      const isFiltered = Boolean(q) || filterMode !== 'all';

      const rows = state.projects
        .map((p, idx) => ({ p, idx }))
        .filter(({ p }) => {
          if (filterMode === 'published' && p.status !== 'published') return false;
          if (filterMode === 'draft' && p.status !== 'draft') return false;
          if (filterMode === 'featured' && !p.featured) return false;
          if (!q) return true;
          const hay = [
            p.title.it,
            p.title.en,
            p.slug,
            p.client.it,
            p.client.en,
            p.year,
            p.service,
          ]
            .join(' ')
            .toLowerCase();
          return hay.includes(q);
        });

      if (!rows.length) {
        listWrap.appendChild(
          el('div', { className: 'card' }, [
            el('p', { className: 'muted', text: 'Nessun progetto corrisponde ai filtri.' }),
          ])
        );
        return;
      }

      rows.forEach(({ p, idx }) => {
        const thumb = el('div', { className: 'project-row__thumb' });
        if (p.cover) {
          const img = el('img', { src: resolveAssetUrlForDisplay(p.cover), alt: p.title.it || p.slug });
          img.addEventListener('error', () => {
            thumb.textContent = 'No cover';
          });
          thumb.appendChild(img);
        } else {
          thumb.textContent = 'No cover';
        }

        const titleText = p.title.it || p.title.en || '(Senza titolo)';
        const statusBtn = el('button', {
          type: 'button',
          className: `toggle-pill ${p.status === 'published' ? 'is-published' : 'is-draft'}`,
          text: p.status === 'published' ? '● Published' : '○ Draft',
          title: 'Cambia stato published / draft',
          onClick: () => {
            p.status = p.status === 'published' ? 'draft' : 'published';
            markDirty(true);
            drawRows();
          },
        });

        const featuredBtn = el('button', {
          type: 'button',
          className: `toggle-pill ${p.featured ? 'is-featured' : ''}`,
          text: p.featured ? '★ Featured' : '☆ Home',
          title: 'Mostra o nascondi in Selected Works (Home)',
          onClick: () => {
            p.featured = !p.featured;
            markDirty(true);
            drawRows();
          },
        });

        const orderInput = el('input', {
          type: 'number',
          min: '1',
          className: 'input input--sm',
          style: 'width: 58px; text-align: center;',
          value: p.order,
          title: 'Numero d’ordine',
        });
        orderInput.addEventListener('change', () => {
          p.order = Math.max(1, parseInt(orderInput.value, 10) || 1);
          sortProjectsByOrder();
          markDirty(true);
          drawRows();
        });

        const upBtn = el('button', {
          type: 'button',
          className: 'icon-btn',
          text: '↑',
          disabled: isFiltered || idx === 0,
          title: isFiltered ? 'Pulisci i filtri per riordinare' : 'Sposta su',
          onClick: () => moveProject(idx, -1),
        });

        const downBtn = el('button', {
          type: 'button',
          className: 'icon-btn',
          text: '↓',
          disabled: isFiltered || idx === state.projects.length - 1,
          title: isFiltered ? 'Pulisci i filtri per riordinare' : 'Sposta giù',
          onClick: () => moveProject(idx, 1),
        });

        const editBtn = el('button', {
          type: 'button',
          className: 'btn btn--primary btn--sm',
          text: 'Modifica',
          onClick: () => {
            state.selectedProjectIndex = idx;
            state.autoSync = { slug: false, id: false };
            switchTab('editor');
          },
        });

        const dupBtn = el('button', {
          type: 'button',
          className: 'btn btn--secondary btn--sm',
          text: 'Duplica',
          onClick: () => duplicateProject(idx),
        });

        const delBtn = el('button', {
          type: 'button',
          className: 'btn btn--danger-outline btn--sm',
          text: 'Elimina',
          onClick: () => deleteProject(idx),
        });

        const rowEl = el(
          'div',
          {
            className: `project-row ${idx === state.selectedProjectIndex ? 'is-selected' : ''}`,
          },
          [
            thumb,
            el('div', { className: 'project-row__info' }, [
              el('div', { className: 'project-row__title-line' }, [
                el('span', { className: 'order-badge', text: `#${p.order}` }),
                el('span', { className: 'project-row__title', text: titleText }),
                el('span', { className: 'mono-pill', text: p.slug }),
              ]),
              el('div', { className: 'project-row__meta' }, [
                el('span', { text: `${p.client.it || p.client.en || '—'} · ${p.year || '—'}` }),
                el('span', { text: `Servizio: ${p.service || '—'}` }),
                el('span', { text: `Categorie: ${(p.categories || []).join(', ') || '—'}` }),
                el('span', { text: `${(p.blocks || []).length} blocchi` }),
              ]),
            ]),
            el('div', { className: 'project-row__actions' }, [
              statusBtn,
              featuredBtn,
              orderInput,
              upBtn,
              downBtn,
              editBtn,
              dupBtn,
              delBtn,
            ]),
          ]
        );
        listWrap.appendChild(rowEl);
      });
    }

    searchInput.addEventListener('input', () => {
      state.projectFilterQuery = searchInput.value;
      drawRows();
    });
    statusSelect.addEventListener('change', () => {
      state.projectStatusFilter = statusSelect.value;
      drawRows();
    });

    container.appendChild(
      el('div', { className: 'projects-toolbar' }, [
        el('div', { className: 'projects-toolbar__filters' }, [searchInput, statusSelect]),
      ])
    );
    container.appendChild(listWrap);
    drawRows();
  }

  /* ==========================================================================
   * TAB 3: EDITOR PROGETTO & BLOCCHI
   * ========================================================================== */
  function copyProjectDirection(project, fromLang, toLang) {
    const copyBi = (obj) => {
      if (obj && typeof obj === 'object') {
        obj[toLang] = obj[fromLang] || '';
      }
    };
    copyBi(project.title);
    copyBi(project.subtitle);
    copyBi(project.client);
    copyBi(project.credits);
    if (project.meta) {
      copyBi(project.meta.roleOrCourse);
      copyBi(project.meta.context);
      copyBi(project.meta.team);
    }
    (project.tags || []).forEach(copyBi);
    (project.blocks || []).forEach((b) => {
      copyBi(b.label);
      copyBi(b.text);
      copyBi(b.alt);
      copyBi(b.caption);
      if (Array.isArray(b.items)) {
        b.items.forEach((it) => {
          copyBi(it.alt);
          copyBi(it.caption);
        });
      }
    });
  }

  function renderEditorTab() {
    const container = els.panelEditor;
    container.innerHTML = '';

    if (!state.projects.length) {
      container.appendChild(
        el('div', { className: 'card stack' }, [
          el('h3', { className: 'card__title', text: 'Nessun progetto presente' }),
          el('p', { className: 'muted', text: 'Crea il tuo primo progetto per iniziare.' }),
          el('div', {}, [
            el('button', {
              type: 'button',
              className: 'btn btn--primary',
              text: '+ Crea Nuovo Progetto',
              onClick: createNewProjectAndOpen,
            }),
          ]),
        ])
      );
      return;
    }

    if (state.selectedProjectIndex >= state.projects.length) {
      state.selectedProjectIndex = 0;
    }
    const proj = state.projects[state.selectedProjectIndex];

    // Project selector topbar
    const projSelect = el(
      'select',
      { className: 'select' },
      state.projects.map((p, idx) =>
        el('option', {
          value: String(idx),
          text: `#${p.order} · ${p.title.it || p.title.en || p.slug} [${p.status}]`,
        })
      )
    );
    projSelect.value = String(state.selectedProjectIndex);
    projSelect.addEventListener('change', () => {
      state.selectedProjectIndex = parseInt(projSelect.value, 10) || 0;
      state.autoSync = { slug: false, id: false };
      renderEditorTab();
    });

    const copyProjItEn = el('button', {
      type: 'button',
      className: 'btn btn--secondary btn--sm',
      text: 'Copia Progetto IT → EN',
      onClick: () => {
        copyProjectDirection(proj, 'it', 'en');
        markDirty(true);
        renderEditorTab();
        showToast('Tutti i campi del progetto copiati da IT a EN.', 'success');
      },
    });
    const copyProjEnIt = el('button', {
      type: 'button',
      className: 'btn btn--secondary btn--sm',
      text: 'Copia Progetto EN → IT',
      onClick: () => {
        copyProjectDirection(proj, 'en', 'it');
        markDirty(true);
        renderEditorTab();
        showToast('Tutti i campi del progetto copiati da EN a IT.', 'success');
      },
    });
    const previewProjBtn = el('button', {
      type: 'button',
      className: 'btn btn--primary btn--sm',
      text: 'Anteprima Progetto',
      onClick: () => openPreview('project'),
    });

    container.appendChild(
      el('div', { className: 'editor-topbar' }, [
        el('div', { className: 'editor-topbar__select' }, [
          el('strong', { text: 'Progetto:' }),
          projSelect,
          el('button', {
            type: 'button',
            className: 'btn btn--ghost btn--sm',
            text: '+ Nuovo',
            onClick: createNewProjectAndOpen,
          }),
        ]),
        el('div', { className: 'btn-group' }, [copyProjItEn, copyProjEnIt, previewProjBtn]),
      ])
    );

    container.appendChild(
      el('div', { className: 'section-guide' }, [
        el('strong', { text: 'Cosa puoi fare qui: ' }),
        el('span', {
          text: 'modificare titolo, slug/ID, copertina WebP, descrizione (con “🔗 Link”), categorie, servizio e crediti, copiare tutti i testi da IT ↔ EN, vedere l’Anteprima Live e costruire la pagina progetto aggiungendo, riordinando, duplicando o personalizzando blocchi di testo, immagini, griglie, split, video e spaziatori.',
        }),
      ])
    );

    // METADATA CARD
    const slugInput = el('input', {
      type: 'text',
      className: 'input mono',
      value: proj.slug,
      readOnly: state.autoSync.slug,
    });
    const idInput = el('input', {
      type: 'text',
      className: 'input mono',
      value: proj.id,
      readOnly: state.autoSync.id,
    });

    const slugToggleBtn = el('button', {
      type: 'button',
      className: 'btn btn--secondary btn--xs',
      text: state.autoSync.slug ? 'Auto (Modifica)' : 'Manuale (Auto)',
      onClick: () => {
        state.autoSync.slug = !state.autoSync.slug;
        slugInput.readOnly = state.autoSync.slug;
        slugToggleBtn.textContent = state.autoSync.slug ? 'Auto (Modifica)' : 'Manuale (Auto)';
        if (state.autoSync.slug) {
          const oldSlug = proj.slug;
          const nextSlug = ensureUniqueSlug(proj.title.en || proj.title.it || proj.slug, state.selectedProjectIndex);
          proj.slug = nextSlug;
          slugInput.value = nextSlug;
          migrateProjectPendingAssetSlug(proj, oldSlug, nextSlug);
          markDirty(true);
        } else {
          slugInput.focus();
        }
      },
    });

    const idToggleBtn = el('button', {
      type: 'button',
      className: 'btn btn--secondary btn--xs',
      text: state.autoSync.id ? 'Auto (Modifica)' : 'Manuale (Auto)',
      onClick: () => {
        state.autoSync.id = !state.autoSync.id;
        idInput.readOnly = state.autoSync.id;
        idToggleBtn.textContent = state.autoSync.id ? 'Auto (Modifica)' : 'Manuale (Auto)';
        if (state.autoSync.id) {
          const nextId = ensureUniqueId(proj.title.en || proj.title.it || proj.id, state.selectedProjectIndex);
          proj.id = nextId;
          idInput.value = nextId;
          markDirty(true);
        } else {
          idInput.focus();
        }
      },
    });

    slugInput.addEventListener('input', () => {
      const oldSlug = proj.slug;
      const nextSlug = slugify(slugInput.value);
      proj.slug = nextSlug;
      migrateProjectPendingAssetSlug(proj, oldSlug, nextSlug);
      markDirty(true);
    });
    slugInput.addEventListener('blur', () => {
      const oldSlug = proj.slug;
      const unique = ensureUniqueSlug(proj.slug, state.selectedProjectIndex);
      if (unique !== oldSlug) {
        proj.slug = unique;
        migrateProjectPendingAssetSlug(proj, oldSlug, unique);
      }
      slugInput.value = proj.slug;
    });

    idInput.addEventListener('input', () => {
      proj.id = slugify(idInput.value);
      markDirty(true);
    });
    idInput.addEventListener('blur', () => {
      proj.id = ensureUniqueId(proj.id, state.selectedProjectIndex);
      idInput.value = proj.id;
    });

    const statusSelect = el('select', { className: 'select' }, [
      el('option', { value: 'published', text: 'Published (visibile)' }),
      el('option', { value: 'draft', text: 'Draft (nascosto)' }),
    ]);
    statusSelect.value = proj.status;
    statusSelect.addEventListener('change', () => {
      proj.status = statusSelect.value === 'draft' ? 'draft' : 'published';
      markDirty(true);
    });

    const yearInput = el('input', { type: 'text', className: 'input', value: proj.year || '' });
    yearInput.addEventListener('input', () => {
      proj.year = yearInput.value;
      markDirty(true);
    });

    const orderInput = el('input', { type: 'number', min: '1', className: 'input', value: proj.order });
    orderInput.addEventListener('change', () => {
      proj.order = Math.max(1, parseInt(orderInput.value, 10) || 1);
      markDirty(true);
    });

    const featuredCheckbox = el('input', { type: 'checkbox', checked: proj.featured });
    featuredCheckbox.addEventListener('change', () => {
      proj.featured = featuredCheckbox.checked;
      markDirty(true);
    });

    const aiNoteWrap = el('div', { hidden: !proj.aiUsed }, [
      createBiField({
        label: 'Descrizione utilizzo AI (pop-up al click sul badge)',
        obj: proj.aiNote,
        multiline: true,
        rows: 2,
      }),
    ]);

    const aiUsedCheckbox = el('input', { type: 'checkbox', checked: Boolean(proj.aiUsed) });
    aiUsedCheckbox.addEventListener('change', () => {
      proj.aiUsed = aiUsedCheckbox.checked;
      aiNoteWrap.hidden = !proj.aiUsed;
      markDirty(true);
    });

    // Categories checkboxes
    const allCats = [...((state.site && state.site.categories) || [])];
    (proj.categories || []).forEach((cid) => {
      if (!allCats.some((c) => c.id === cid)) {
        allCats.push({ id: cid, label: { it: cid, en: cid } });
      }
    });
    const categoriesWrap = el(
      'div',
      { className: 'pill-checks' },
      allCats.map((cat) => {
        const cb = el('input', {
          type: 'checkbox',
          checked: proj.categories.includes(cat.id),
        });
        cb.addEventListener('change', () => {
          if (cb.checked) {
            if (!proj.categories.includes(cat.id)) proj.categories.push(cat.id);
          } else {
            proj.categories = proj.categories.filter((c) => c !== cat.id);
          }
          markDirty(true);
        });
        return el('label', { className: 'pill-check' }, [
          cb,
          el('span', { text: cat.label.it || cat.label.en || cat.id }),
        ]);
      })
    );

    // Visible filter / service dropdown (services + works.filters)
    const allServices = [];
    const seenSvc = new Set();
    [
      ...((state.site && state.site.services) || []),
      ...((state.site && state.site.works && state.site.works.filters) || []),
    ].forEach((item) => {
      if (item && item.id && !seenSvc.has(item.id)) {
        seenSvc.add(item.id);
        allServices.push(item);
      }
    });
    if (proj.service && !seenSvc.has(proj.service)) {
      allServices.push({ id: proj.service, label: { it: proj.service, en: proj.service } });
    }
    const serviceSelect = el(
      'select',
      { className: 'select' },
      [
        el('option', { value: '', text: '— Seleziona filtro visibile —' }),
        ...allServices.map((sv) =>
          el('option', {
            value: sv.id,
            text: sv.label.it || sv.label.en || sv.id,
          })
        ),
      ]
    );
    serviceSelect.value = proj.service || '';
    serviceSelect.addEventListener('change', () => {
      proj.service = serviceSelect.value;
      markDirty(true);
    });

    // Cover & Hover slides
    const coverUploader = createWebpUploader({
      label: 'Immagine Cover (progetto & card Home/Works)',
      getSrc: () => proj.cover,
      setSrc: (val) => {
        proj.cover = val;
      },
      getPos: () => proj.coverPosition,
      setPos: (pos) => {
        proj.coverPosition = pos;
      },
      getSlug: () => proj.slug || proj.id,
    });

    const coverVideoUploader = createVideoUploader({
      label: 'Video Cover su Hover (Home / Works, si attiva con la freccia)',
      placeholder: './assets/projects/slug/cover-hover.mp4 oppure URL .mp4/.webm',
      hintText: 'In Home e Works parte quando passi con la freccia e si ferma quando esci.',
      allowEmbed: false,
      getSrc: () => proj.coverVideo,
      setSrc: (val) => {
        proj.coverVideo = val;
      },
      getSlug: () => proj.slug || proj.id,
    });

    const heroMediaUploader = (() => {
      const box = el('div', { className: 'uploader' });
      const previewBox = el('div', { className: 'uploader__preview' });
      const pathInput = el('input', {
        type: 'text',
        className: 'input input--sm mono',
        placeholder: './assets/projects/slug/hero.webp oppure hero.mp4 (se vuoto usa Cover)',
        value: proj.heroMedia || '',
      });
      const metaRow = el('div', { className: 'uploader__meta' });
      const fileInput = el('input', {
        type: 'file',
        accept: 'image/*,video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov,.m4v',
        hidden: true,
      });

      function refreshHeroUi() {
        const val = (proj.heroMedia || '').trim();
        previewBox.innerHTML = '';
        metaRow.innerHTML = '';
        const pending =
          state.pendingAssets.get(val) || state.pendingAssets.get(`./${toRepoPath(val)}`);
        const isVid = /\.(mp4|webm|mov|m4v|ogv)(\?.*)?$/i.test(val);

        const { x: heroPosX, y: heroPosY } = parseCropXY(proj.heroPosition || proj.coverPosition);
        const heroObjPos = `${heroPosX}% ${heroPosY}%`;

        if (val && isVid) {
          const vEl = el('video', {
            src: pending ? pending.objectUrl : resolveAssetUrlForDisplay(val),
            autoplay: true,
            muted: true,
            loop: true,
            playsinline: true,
            style: `width:100%;height:100%;object-fit:cover;object-position:${heroObjPos};`,
          });
          previewBox.appendChild(vEl);
        } else if (val) {
          const img = el('img', {
            src: pending ? pending.objectUrl : resolveAssetUrlForDisplay(val),
            alt: 'Anteprima Hero progetto',
            style: `object-position:${heroObjPos};`,
          });
          img.addEventListener('error', () => {
            previewBox.innerHTML = '';
            previewBox.appendChild(el('span', { text: 'Non trovata' }));
          });
          previewBox.appendChild(img);
        } else {
          previewBox.appendChild(el('span', { text: 'Usa Cover' }));
        }

        if (pending) {
          metaRow.appendChild(
            el('span', {
              className: 'badge badge--blue',
              text: isVid
                ? `Video Hero pronto: ${pending.sizeKB > 1024 ? (pending.sizeKB / 1024).toFixed(1) + ' MB' : pending.sizeKB + ' KB'}`
                : `WebP Hero pronta: ${pending.sizeKB} KB (${pending.width}×${pending.height}px)`,
            })
          );
        } else if (val) {
          metaRow.appendChild(
            el('span', { className: 'badge badge--neutral', text: isVid ? 'Video Hero (repo)' : 'Foto Hero (repo)' })
          );
        } else {
          metaRow.appendChild(
            el('span', {
              className: 'muted',
              text: 'Carica una foto o un video dedicato per la grande Hero in cima alla scheda progetto (indipendente dalla Cover).',
            })
          );
        }
      }

      async function handleHeroFiles(files) {
        const file = files && files[0];
        if (!file) return;
        try {
          const isVideo =
            (file.type && file.type.startsWith('video/')) ||
            /\.(mp4|webm|mov|m4v|ogv)$/i.test(file.name || '');
          metaRow.innerHTML = '';
          metaRow.appendChild(
            el('span', {
              className: 'badge badge--amber',
              text: isVideo ? 'Lettura video Hero...' : 'Compressione WebP Hero...',
            })
          );
          const jsonPath = isVideo
            ? await processUploadedVideoForProject(file, proj.slug || proj.id)
            : await processUploadedImageForProject(file, proj.slug || proj.id);
          proj.heroMedia = jsonPath;
          pathInput.value = jsonPath;
          markDirty(true);
          refreshHeroUi();
          showToast('Media Hero progetto pronto.', 'success');
        } catch (err) {
          refreshHeroUi();
          showToast(err.message || 'Errore caricamento media Hero', 'error');
        }
      }

      pathInput.addEventListener('input', () => {
        proj.heroMedia = pathInput.value.trim();
        markDirty(true);
        refreshHeroUi();
      });
      fileInput.addEventListener('change', () => {
        if (fileInput.files && fileInput.files.length) {
          handleHeroFiles(fileInput.files);
          fileInput.value = '';
        }
      });
      box.addEventListener('dragover', (e) => {
        e.preventDefault();
        box.classList.add('is-dragover');
      });
      box.addEventListener('dragleave', () => box.classList.remove('is-dragover'));
      box.addEventListener('drop', (e) => {
        e.preventDefault();
        box.classList.remove('is-dragover');
        if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
          handleHeroFiles(e.dataTransfer.files);
        }
      });

      box.appendChild(
        el('div', {
          className: 'field__label',
          text: 'Prima Foto o Video del Progetto (Hero in cima alla scheda progetto)',
        })
      );
      box.appendChild(fileInput);
      box.appendChild(
        el('div', { className: 'uploader__main' }, [
          previewBox,
          el('div', { className: 'uploader__controls' }, [
            el('div', { className: 'btn-group' }, [
              el('button', {
                type: 'button',
                className: 'btn btn--secondary btn--xs',
                text: 'Carica Foto o Video',
                onClick: () => fileInput.click(),
              }),
              el('button', {
                type: 'button',
                className: 'btn btn--ghost btn--xs',
                text: 'Rimuovi',
                onClick: () => {
                  proj.heroMedia = '';
                  pathInput.value = '';
                  markDirty(true);
                  refreshHeroUi();
                },
              }),
            ]),
            pathInput,
            metaRow,
          ]),
        ])
      );
      box.appendChild(
        createCropPositionControl({
          getPos: () => proj.heroPosition,
          setPos: (v) => {
            proj.heroPosition = v;
          },
          onPreviewUpdate: refreshHeroUi,
        })
      );
      box.appendChild(
        el('div', { style: 'margin-top: 4px;' }, [
          (() => {
            const cb = el('input', { type: 'checkbox', checked: Boolean(proj.heroMediaAudio) });
            cb.addEventListener('change', () => {
              proj.heroMediaAudio = cb.checked;
              markDirty(true);
            });
            return el('label', { className: 'checkbox-row' }, [
              cb,
              el('span', { text: 'Attiva pulsante Audio (Audio: ON/OFF) sul video Hero' }),
            ]);
          })(),
        ])
      );
      refreshHeroUi();
      return box;
    })();

    const coverVideoAudioWrap = el('div', { style: 'margin-top: -6px;' }, [
      (() => {
        const cb = el('input', { type: 'checkbox', checked: Boolean(proj.coverVideoAudio) });
        cb.addEventListener('change', () => {
          proj.coverVideoAudio = cb.checked;
          markDirty(true);
        });
        return el('label', { className: 'checkbox-row' }, [
          cb,
          el('span', { text: 'Attiva audio / pulsante Audio su Video Cover' }),
        ]);
      })(),
    ]);

    const hoverSlidesWrap = el('div', { className: 'stack' });
    function renderHoverSlidesList() {
      hoverSlidesWrap.innerHTML = '';
      if (!proj.hoverSlides.length) {
        hoverSlidesWrap.appendChild(
          el('p', { className: 'muted', text: 'Nessuna hover slide impostata (opzionale).' })
        );
      }
      proj.hoverSlides.forEach((slideSrc, sIdx) => {
        const card = el('div', { className: 'list-item-card' }, [
          el('div', { className: 'list-item-card__bar' }, [
            el('strong', { text: `Hover Slide #${sIdx + 1}` }),
            el('button', {
              type: 'button',
              className: 'icon-btn icon-btn--danger',
              text: '✕',
              title: 'Rimuovi slide',
              onClick: () => {
                proj.hoverSlides.splice(sIdx, 1);
                markDirty(true);
                renderHoverSlidesList();
              },
            }),
          ]),
          createWebpUploader({
            getSrc: () => proj.hoverSlides[sIdx] || '',
            setSrc: (val) => {
              proj.hoverSlides[sIdx] = val;
            },
            getSlug: () => proj.slug || proj.id,
          }),
        ]);
        hoverSlidesWrap.appendChild(card);
      });
    }
    renderHoverSlidesList();

    const identityCard = el('div', { className: 'card stack' }, [
      el('div', { className: 'card__header' }, [
        el('h3', { className: 'card__title', text: '1. Identità & Pubblicazione' }),
      ]),
      createBiField({
        label: 'Titolo Progetto',
        obj: proj.title,
        onUpdate: () => {
          const titleSeed = proj.title.en || proj.title.it;
          if (!titleSeed) return;
          if (state.autoSync.slug) {
            const oldSlug = proj.slug;
            const nextSlug = ensureUniqueSlug(titleSeed, state.selectedProjectIndex);
            proj.slug = nextSlug;
            slugInput.value = nextSlug;
            migrateProjectPendingAssetSlug(proj, oldSlug, nextSlug);
          }
          if (state.autoSync.id) {
            const nextId = ensureUniqueId(titleSeed, state.selectedProjectIndex);
            proj.id = nextId;
            idInput.value = nextId;
          }
        },
      }),
      el('div', { className: 'form-row-2' }, [
        el('div', { className: 'field' }, [
          el('label', { className: 'field__label', text: 'Slug URL (?slug=...)' }),
          el('div', { className: 'input-with-action' }, [slugInput, slugToggleBtn]),
        ]),
        el('div', { className: 'field' }, [
          el('label', { className: 'field__label', text: 'ID Univoco' }),
          el('div', { className: 'input-with-action' }, [idInput, idToggleBtn]),
        ]),
      ]),
      el('div', { className: 'form-row-4' }, [
        el('div', { className: 'field' }, [
          el('label', { className: 'field__label', text: 'Stato' }),
          statusSelect,
        ]),
        el('div', { className: 'field' }, [
          el('label', { className: 'field__label', text: 'Anno' }),
          yearInput,
        ]),
        el('div', { className: 'field' }, [
          el('label', { className: 'field__label', text: 'Ordine (order)' }),
          orderInput,
        ]),
        el('div', { className: 'field', style: 'justify-content: flex-end; padding-bottom: 6px;' }, [
          el('div', { className: 'btn-group', style: 'gap: 14px;' }, [
            el('label', { className: 'checkbox-row' }, [
              featuredCheckbox,
              el('span', { text: 'Featured in Home' }),
            ]),
            el('label', { className: 'checkbox-row' }, [
              aiUsedCheckbox,
              el('span', { text: 'Badge AI' }),
            ]),
          ]),
        ]),
      ]),
      aiNoteWrap,
    ]);

    const mediaCard = el('div', { className: 'card stack' }, [
      el('div', { className: 'card__header' }, [
        el('h3', { className: 'card__title', text: '2. Copertina & Hero Progetto' }),
      ]),
      coverUploader,
      coverVideoUploader,
      coverVideoAudioWrap,
      heroMediaUploader,
      el('div', { className: 'stack' }, [
        el('div', { className: 'bi-field__head' }, [
          el('span', { className: 'field__label', text: 'Hover Slides (opzionale)' }),
          el('button', {
            type: 'button',
            className: 'btn btn--secondary btn--xs',
            text: '+ Aggiungi Slide',
            onClick: () => {
              proj.hoverSlides.push('');
              markDirty(true);
              renderHoverSlidesList();
            },
          }),
        ]),
        hoverSlidesWrap,
      ]),
    ]);

    container.appendChild(
      el('div', { className: 'editor-hero-grid' }, [identityCard, mediaCard])
    );

    const detailsCard = el('div', { className: 'card stack' }, [
      el('div', { className: 'card__header' }, [
        el('h3', { className: 'card__title', text: '3. Descrizione, Categorie & Crediti' }),
      ]),
      createBiField({
        label: 'Sottotitolo / Descrizione introduttiva (supporta [parola](url))',
        obj: proj.subtitle,
        multiline: true,
        rich: true,
        rows: 4,
      }),
      el('div', { className: 'form-row-2' }, [
        el('div', { className: 'field' }, [
          el('label', { className: 'field__label', text: 'Categorie (categories[])' }),
          categoriesWrap,
        ]),
        el('div', { className: 'field' }, [
          el('label', {
            className: 'field__label',
            text: 'Filtro Visibile (accanto al nome progetto nelle anteprime)',
          }),
          serviceSelect,
        ]),
      ]),
      (() => {
        const allFilters = [
          ...((state.site && state.site.works && state.site.works.filters) || []),
        ];
        (proj.searchFilters || []).forEach((fid) => {
          if (!allFilters.some((f) => f.id === fid)) {
            allFilters.push({ id: fid, label: { it: fid, en: fid } });
          }
        });
        return el('div', { className: 'field' }, [
          el('label', {
            className: 'field__label',
            text: 'Filtri di Ricerca Aggiuntivi (nascosti nelle anteprime, attivi nella ricerca Works)',
          }),
          el(
            'div',
            { className: 'pill-checks' },
            allFilters.map((flt) => {
              const cb = el('input', {
                type: 'checkbox',
                checked: (proj.searchFilters || []).includes(flt.id),
              });
              cb.addEventListener('change', () => {
                proj.searchFilters = proj.searchFilters || [];
                if (cb.checked) {
                  if (!proj.searchFilters.includes(flt.id)) proj.searchFilters.push(flt.id);
                } else {
                  proj.searchFilters = proj.searchFilters.filter((id) => id !== flt.id);
                }
                markDirty(true);
              });
              return el('label', { className: 'pill-check' }, [
                cb,
                el('span', { text: flt.label.it || flt.label.en || flt.id }),
              ]);
            })
          ),
        ]);
      })(),
      createBiField({ label: 'Cliente', obj: proj.client }),
      createBiField({ label: 'Ruolo / Corso (meta.roleOrCourse)', obj: proj.meta.roleOrCourse }),
      createBiField({ label: 'Contesto (meta.context)', obj: proj.meta.context }),
      createBiField({
        label: 'Crediti (credits)',
        obj: proj.credits,
        multiline: true,
        rich: true,
        rows: 2,
      }),
      createSeeMoreEditor(proj),
    ]);

    container.appendChild(detailsCard);

    // PAGE BUILDER CARD (blocks[])
    const blocksWrap = el('div', { className: 'blocks-list' });

    function addBlockAt(type, insertIdx) {
      const next = createEmptyBlock(type);
      const targetIdx = typeof insertIdx === 'number' ? insertIdx : proj.blocks.length;
      proj.blocks.splice(targetIdx, 0, next);
      state.collapsedBlocks.delete(targetIdx);
      markDirty(true);
      drawBlocks();
      const cards = blocksWrap.querySelectorAll('.block-card');
      if (cards[targetIdx]) {
        cards[targetIdx].scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }

    function makeBlockPalette(titleText, insertIdx) {
      return el('div', { className: 'block-palette' }, [
        el('span', { className: 'block-palette__label', text: titleText }),
        el(
          'div',
          { className: 'block-palette-grid' },
          BLOCK_TYPES.map((bt) =>
            el('button', {
              type: 'button',
              className: 'block-tile',
              onClick: () => addBlockAt(bt.type, insertIdx),
            }, [
              el('span', { className: 'block-tile__icon', html: bt.svg }),
              el('span', { className: 'block-tile__name', text: `+ ${bt.label}` }),
              el('span', { className: 'block-tile__desc', text: bt.desc }),
            ])
          )
        ),
      ]);
    }

    function drawBlocks() {
      blocksWrap.innerHTML = '';
      if (!proj.blocks.length) {
        blocksWrap.appendChild(
          el('div', { className: 'card' }, [
            el('p', {
              className: 'muted',
              text: 'Nessun blocco inserito. Scegli un blocco visuale qui sopra per iniziare a costruire la pagina progetto.',
            }),
          ])
        );
        return;
      }

      proj.blocks.forEach((block, bIdx) => {
        const normType = block.type === 'image-asymmetric' ? 'special' : block.type;
        const blockMeta = BLOCK_TYPES.find((t) => t.type === normType) || { label: block.type, svg: '' };
        const isCollapsed = state.collapsedBlocks.has(bIdx);

        const summaryText =
          normType === 'text' || normType === 'split'
            ? (block.text && (block.text.it || block.text.en)) || ''
            : normType === 'image-single'
            ? block.src || 'Immagine vuota'
            : normType === 'video'
            ? block.src || 'Video vuoto'
            : normType === 'image-grid'
            ? `${block.columns || 2} colonne · ${(block.items || []).length} media`
            : normType === 'spacer'
            ? `Spaziatura: ${(block.layout && block.layout.spacing) || 'medium'}`
            : '3 slot asimmetrici';

        const thumbSrc =
          normType === 'image-single' || normType === 'split'
            ? block.src
            : normType === 'video'
            ? block.poster
            : (normType === 'image-grid' || normType === 'special') && Array.isArray(block.items) && block.items[0]
            ? block.items[0].src
            : '';

        const headerThumb =
          thumbSrc && !/\.(mp4|webm|mov|m4v|ogv)$/i.test(thumbSrc)
            ? el('img', {
                className: 'block-card__thumb',
                src: resolveAssetUrlForDisplay(thumbSrc),
                alt: '',
              })
            : null;

        const toggleCollapse = () => {
          if (state.collapsedBlocks.has(bIdx)) state.collapsedBlocks.delete(bIdx);
          else state.collapsedBlocks.add(bIdx);
          drawBlocks();
        };

        const collapseBtn = el('button', {
          type: 'button',
          className: 'icon-btn',
          text: isCollapsed ? '▸' : '▾',
          title: isCollapsed ? 'Espandi blocco' : 'Comprimi blocco',
          onClick: (e) => {
            e.stopPropagation();
            toggleCollapse();
          },
        });

        const moveUpBtn = el('button', {
          type: 'button',
          className: 'icon-btn',
          text: '↑',
          disabled: bIdx === 0,
          title: 'Sposta blocco su',
          onClick: (e) => {
            e.stopPropagation();
            [proj.blocks[bIdx - 1], proj.blocks[bIdx]] = [proj.blocks[bIdx], proj.blocks[bIdx - 1]];
            markDirty(true);
            drawBlocks();
          },
        });

        const moveDownBtn = el('button', {
          type: 'button',
          className: 'icon-btn',
          text: '↓',
          disabled: bIdx === proj.blocks.length - 1,
          title: 'Sposta blocco giù',
          onClick: (e) => {
            e.stopPropagation();
            [proj.blocks[bIdx + 1], proj.blocks[bIdx]] = [proj.blocks[bIdx], proj.blocks[bIdx + 1]];
            markDirty(true);
            drawBlocks();
          },
        });

        const dupBtn = el('button', {
          type: 'button',
          className: 'btn btn--ghost btn--xs',
          text: 'Duplica',
          onClick: (e) => {
            e.stopPropagation();
            proj.blocks.splice(bIdx + 1, 0, deepClone(block));
            markDirty(true);
            drawBlocks();
          },
        });

        const delBtn = el('button', {
          type: 'button',
          className: 'icon-btn icon-btn--danger',
          text: '✕',
          title: 'Elimina blocco',
          onClick: (e) => {
            e.stopPropagation();
            proj.blocks.splice(bIdx, 1);
            state.collapsedBlocks.clear();
            markDirty(true);
            drawBlocks();
          },
        });

        const cardBody = el('div', { className: 'block-card__body', hidden: isCollapsed });
        if (!isCollapsed) {
          cardBody.appendChild(renderBlockLayoutControls(block, proj, drawBlocks));
          cardBody.appendChild(renderBlockContentFields(block, proj, drawBlocks));
        }

        const headerEl = el('div', { className: 'block-card__header' }, [
          el('div', { className: 'block-card__title' }, [
            collapseBtn,
            el('span', { className: 'order-badge', text: `#${bIdx + 1}` }),
            blockMeta.svg ? el('span', { className: 'block-card__icon', html: blockMeta.svg }) : null,
            headerThumb,
            el('span', { className: 'badge badge--neutral', text: blockMeta.label }),
            el('span', { className: 'block-card__summary', text: summaryText }),
          ]),
          el('div', { className: 'block-card__actions' }, [
            moveUpBtn,
            moveDownBtn,
            dupBtn,
            delBtn,
          ]),
        ]);
        headerEl.addEventListener('click', toggleCollapse);

        const blockCard = el('div', { className: `block-card block-card--type-${normType}` }, [
          headerEl,
          cardBody,
        ]);

        blocksWrap.appendChild(blockCard);
      });
    }

    drawBlocks();

    const builderCard = el('div', { className: 'card stack' }, [
      el('div', { className: 'card__header' }, [
        el('h3', { className: 'card__title', text: `4. Page Builder Blocchi (${proj.blocks.length})` }),
        el('div', { className: 'btn-group' }, [
          el('button', {
            type: 'button',
            className: 'btn btn--ghost btn--xs',
            text: 'Espandi tutti',
            onClick: () => {
              state.collapsedBlocks.clear();
              drawBlocks();
            },
          }),
          el('button', {
            type: 'button',
            className: 'btn btn--ghost btn--xs',
            text: 'Comprimi tutti',
            onClick: () => {
              proj.blocks.forEach((_, idx) => state.collapsedBlocks.add(idx));
              drawBlocks();
            },
          }),
        ]),
      ]),
      makeBlockPalette('Aggiungi blocco visuale:', undefined),
      blocksWrap,
      proj.blocks.length > 0 ? makeBlockPalette('Aggiungi in fondo:', undefined) : null,
    ]);

    container.appendChild(builderCard);
  }

  function createSelectField(label, options, value, onChange) {
    const sel = el(
      'select',
      { className: 'select select--sm' },
      options.map((opt) => {
        const val = typeof opt === 'object' ? opt.value : String(opt);
        const txt = typeof opt === 'object' ? opt.label : String(opt);
        return el('option', { value: val, text: txt });
      })
    );
    sel.value = String(value);
    sel.addEventListener('change', () => {
      onChange(sel.value);
      markDirty(true);
    });
    return el('div', { className: 'field' }, [
      el('label', { className: 'field__label', text: label }),
      sel,
    ]);
  }

  function renderBlockLayoutControls(block, proj, drawBlocks) {
    block.layout = block.layout || {};
    const bar = el('div', { className: 'layout-bar' });
    const normType = block.type === 'image-asymmetric' ? 'special' : block.type;

    if (normType !== 'spacer') {
      bar.appendChild(
        createSelectField('Larghezza (width)', LAYOUT_WIDTHS, block.layout.width || 'wide', (v) => {
          block.layout.width = v;
        })
      );
    }

    bar.appendChild(
      createSelectField('Spaziatura (spacing)', LAYOUT_SPACINGS, block.layout.spacing || 'medium', (v) => {
        block.layout.spacing = v;
      })
    );

    if (normType === 'image-single' || normType === 'image-grid' || normType === 'split' || normType === 'video') {
      bar.appendChild(
        createSelectField(
          'Aspect Ratio',
          LAYOUT_ASPECTS,
          block.layout.aspectRatio || (normType === 'video' ? '16-9' : 'auto'),
          (v) => {
            block.layout.aspectRatio = v;
          }
        )
      );
    }

    if (normType === 'text' || normType === 'split') {
      bar.appendChild(
        createSelectField(
          'Allineamento testo',
          LAYOUT_ALIGNS,
          block.layout.textAlign || 'left',
          (v) => {
            block.layout.textAlign = v;
          }
        )
      );
    }

    if (normType === 'image-grid') {
      bar.appendChild(
        createSelectField(
          'Colonne griglia',
          [
            { value: '2', label: '2 colonne' },
            { value: '3', label: '3 colonne' },
            { value: '4', label: '4 colonne' },
          ],
          String(block.columns || 2),
          (v) => {
            block.columns = parseInt(v, 10) || 2;
            if (activeVisualFrame) renderVisualCanvas();
          }
        )
      );
      bar.appendChild(
        createSelectField(
          'Posizione nella griglia',
          [
            { value: 'left', label: 'Sinistra (default)' },
            { value: 'center', label: 'Al centro' },
            { value: 'right', label: 'A destra' },
          ],
          block.layout.gridAlign || 'left',
          (v) => {
            block.layout.gridAlign = v;
            if (activeVisualFrame) renderVisualCanvas();
          }
        )
      );
    }

    if (normType === 'split') {
      bar.appendChild(
        createSelectField('Ratio Split', LAYOUT_RATIOS, block.layout.ratio || '50-50', (v) => {
          block.layout.ratio = v;
        })
      );
      const revCb = el('input', { type: 'checkbox', checked: Boolean(block.layout.reverse) });
      revCb.addEventListener('change', () => {
        block.layout.reverse = revCb.checked;
        markDirty(true);
      });
      bar.appendChild(
        el('div', { className: 'field', style: 'justify-content: flex-end; padding-bottom: 5px;' }, [
          el('label', { className: 'checkbox-row' }, [
            revCb,
            el('span', { text: 'Inverti (reverse)' }),
          ]),
        ])
      );
    }

    return bar;
  }

  function createSlotAspectRatioField(item, inheritLabel) {
    const aspectOpts = [
      ['', inheritLabel || 'Eredita dal blocco'],
      ['auto', 'Auto (originale)'],
      ['16-9', '16:9'],
      ['4-3', '4:3'],
      ['1-1', '1:1'],
      ['4-5', '4:5'],
      ['7-8', '7:8 (690×788)'],
      ['9-16', '9:16 (453×805)'],
    ];
    const sel = el(
      'select',
      { className: 'select select--sm' },
      aspectOpts.map(([val, lbl]) => el('option', { value: val, text: lbl }))
    );
    sel.value = LAYOUT_ASPECTS.includes(item.aspectRatio) ? item.aspectRatio : '';
    sel.addEventListener('change', () => {
      item.aspectRatio = sel.value;
      markDirty(true);
      if (activeVisualFrame) renderVisualCanvas();
    });
    return el('div', { className: 'field' }, [
      el('label', { className: 'field__label', text: 'Proporzioni slot (Aspect Ratio)' }),
      sel,
    ]);
  }

  function renderBlockContentFields(block, proj, drawBlocks) {
    const wrap = el('div', { className: 'stack' });
    const normType = block.type === 'image-asymmetric' ? 'special' : block.type;
    const getSlug = () => proj.slug || proj.id;

    if (normType === 'text') {
      wrap.appendChild(createBiField({ label: 'Etichetta laterale (opzionale)', obj: block.label }));
      wrap.appendChild(
        createBiField({
          label: 'Testo (supporta [parola](url))',
          obj: block.text,
          multiline: true,
          rich: true,
          rows: 4,
        })
      );
      return wrap;
    }

    if (normType === 'image-single') {
      wrap.appendChild(
        createWebpUploader({
          label: 'Foto o Video',
          getSrc: () => block.src,
          setSrc: (v) => {
            block.src = v;
          },
          getPos: () => block.position,
          setPos: (p) => {
            block.position = p;
          },
          getAudio: () => Boolean(block.audioToggle || block.muted === false),
          setAudio: (a) => {
            block.audioToggle = a;
            block.muted = !a;
          },
          getSlug,
          allowVideo: true,
        })
      );
      wrap.appendChild(createBiField({ label: 'Testo Alternativo (alt)', obj: block.alt }));
      wrap.appendChild(
        createBiField({
          label: 'Didascalia / Caption (opzionale, supporta [parola](url))',
          obj: block.caption,
          multiline: true,
          rich: true,
          rows: 2,
        })
      );
      return wrap;
    }

    if (normType === 'image-grid') {
      const items = Array.isArray(block.items) ? block.items : (block.items = []);
      const multiInput = el('input', {
        type: 'file',
        accept: 'image/*,video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov,.m4v',
        multiple: true,
        hidden: true,
      });
      multiInput.addEventListener('change', async () => {
        const files = Array.from(multiInput.files || []);
        if (!files.length) return;
        for (const f of files) {
          try {
            const isVid =
              (f.type && f.type.startsWith('video/')) ||
              /\.(mp4|webm|mov|m4v|ogv)$/i.test(f.name || '');
            const jsonPath = isVid
              ? await processUploadedVideoForProject(f, getSlug())
              : await processUploadedImageForProject(f, getSlug());
            items.push({
              src: jsonPath,
              position: '',
              aspectRatio: '',
              alt: { it: '', en: '' },
              caption: { it: '', en: '' },
            });
          } catch (err) {
            showToast(err.message || 'Errore caricamento media', 'error');
          }
        }
        multiInput.value = '';
        markDirty(true);
        drawBlocks();
        showToast(`Caricati ${files.length} media nella griglia.`, 'success');
      });

      wrap.appendChild(
        el('div', { className: 'bi-field__head' }, [
          el('span', { className: 'field__label', text: `Elementi griglia (${items.length})` }),
          el('div', { className: 'btn-group' }, [
            multiInput,
            el('button', {
              type: 'button',
              className: 'btn btn--secondary btn--xs',
              text: '+ Carica più Foto / Video',
              onClick: () => multiInput.click(),
            }),
            el('button', {
              type: 'button',
              className: 'btn btn--secondary btn--xs',
              text: '+ Aggiungi slot vuoto',
              onClick: () => {
                items.push({ src: '', position: '', aspectRatio: '', alt: { it: '', en: '' }, caption: { it: '', en: '' } });
                markDirty(true);
                drawBlocks();
              },
            }),
          ]),
        ])
      );

      const gridWrap = el('div', { className: 'grid-items-wrap' });
      items.forEach((item, idx) => {
        gridWrap.appendChild(
          el('div', { className: 'grid-item-box' }, [
            el('div', { className: 'list-item-card__bar' }, [
              el('strong', { text: `Slot #${idx + 1}` }),
              el('div', { className: 'list-item-card__controls' }, [
                el('button', {
                  type: 'button',
                  className: 'icon-btn',
                  text: '←',
                  disabled: idx === 0,
                  onClick: () => {
                    [items[idx - 1], items[idx]] = [items[idx], items[idx - 1]];
                    markDirty(true);
                    drawBlocks();
                  },
                }),
                el('button', {
                  type: 'button',
                  className: 'icon-btn',
                  text: '→',
                  disabled: idx === items.length - 1,
                  onClick: () => {
                    [items[idx + 1], items[idx]] = [items[idx], items[idx + 1]];
                    markDirty(true);
                    drawBlocks();
                  },
                }),
                el('button', {
                  type: 'button',
                  className: 'icon-btn icon-btn--danger',
                  text: '✕',
                  onClick: () => {
                    items.splice(idx, 1);
                    markDirty(true);
                    drawBlocks();
                  },
                }),
              ]),
            ]),
            createWebpUploader({
              getSrc: () => item.src,
              setSrc: (v) => {
                item.src = v;
              },
              getPos: () => item.position,
              setPos: (p) => {
                item.position = p;
              },
              getAudio: () => Boolean(item.audioToggle || item.muted === false),
              setAudio: (a) => {
                item.audioToggle = a;
                item.muted = !a;
              },
              getSlug,
              allowVideo: true,
            }),
            createSlotAspectRatioField(item, 'Eredita dal blocco'),
            createBiField({ label: 'Alt', obj: item.alt }),
            createBiField({
              label: 'Didascalia (supporta [parola](url))',
              obj: item.caption,
              multiline: true,
              rich: true,
              rows: 2,
            }),
          ])
        );
      });
      wrap.appendChild(gridWrap);
      return wrap;
    }

    if (normType === 'special') {
      const slotNames = [
        'Slot 1 — Meta Sinistra Alto (halfTop)',
        'Slot 2 — Meta Sinistra Basso (halfBottom)',
        'Slot 3 — Colonna Destra Alta (tallRight)',
      ];
      const gridWrap = el('div', { className: 'grid-items-wrap' });
      [0, 1, 2].forEach((idx) => {
        if (!block.items[idx]) block.items[idx] = { src: '', alt: { it: '', en: '' } };
        const item = block.items[idx];
        gridWrap.appendChild(
          el('div', { className: 'grid-item-box' }, [
            el('strong', { text: slotNames[idx] }),
            createWebpUploader({
              getSrc: () => item.src,
              setSrc: (v) => {
                item.src = v;
              },
              getPos: () => item.position,
              setPos: (p) => {
                item.position = p;
              },
              getAudio: () => Boolean(item.audioToggle || item.muted === false),
              setAudio: (a) => {
                item.audioToggle = a;
                item.muted = !a;
              },
              getSlug,
              allowVideo: true,
            }),
            createSlotAspectRatioField(item, 'Default (allineato)'),
            createBiField({ label: 'Alt', obj: item.alt }),
          ])
        );
      });
      wrap.appendChild(gridWrap);
      return wrap;
    }

    if (normType === 'split') {
      wrap.appendChild(
        createWebpUploader({
          label: 'Foto o Video Split',
          getSrc: () => block.src,
          setSrc: (v) => {
            block.src = v;
          },
          getPos: () => block.position,
          setPos: (p) => {
            block.position = p;
          },
          getAudio: () => Boolean(block.audioToggle || block.muted === false),
          setAudio: (a) => {
            block.audioToggle = a;
            block.muted = !a;
          },
          getSlug,
          allowVideo: true,
        })
      );
      wrap.appendChild(createBiField({ label: 'Alt Immagine', obj: block.alt }));
      wrap.appendChild(
        createBiField({
          label: 'Didascalia Immagine (supporta [parola](url))',
          obj: block.caption,
          multiline: true,
          rich: true,
          rows: 2,
        })
      );
      wrap.appendChild(createBiField({ label: 'Titolo / Etichetta Testo Split', obj: block.label }));
      wrap.appendChild(
        createBiField({
          label: 'Testo Split (supporta [parola](url))',
          obj: block.text,
          multiline: true,
          rich: true,
          rows: 4,
        })
      );
      return wrap;
    }

    if (normType === 'video') {
      wrap.appendChild(
        createVideoUploader({
          label: 'Video (.mp4, .webm, .mov) o URL YouTube/Vimeo',
          placeholder: './assets/projects/slug/video.mp4 oppure URL YouTube / Vimeo',
          hintText: 'Trascina un file .mp4/.webm/.mov oppure incolla un link YouTube / Vimeo.',
          allowEmbed: true,
          getSrc: () => block.src || '',
          setSrc: (v) => {
            block.src = v;
          },
          getSlug,
        })
      );

      const makeOptCheck = (labelText, key, defVal) => {
        const cb = el('input', {
          type: 'checkbox',
          checked: block[key] !== undefined ? Boolean(block[key]) : defVal,
        });
        cb.addEventListener('change', () => {
          block[key] = cb.checked;
          markDirty(true);
        });
        return el('label', { className: 'checkbox-row' }, [cb, el('span', { text: labelText })]);
      };

      wrap.appendChild(
        el('div', { className: 'btn-group' }, [
          makeOptCheck('Autoplay', 'autoplay', true),
          makeOptCheck('Loop', 'loop', true),
          (() => {
            const cb = el('input', { type: 'checkbox', checked: block.muted === false });
            cb.addEventListener('change', () => {
              block.muted = !cb.checked;
              block.audioToggle = cb.checked;
              markDirty(true);
            });
            return el('label', { className: 'checkbox-row' }, [
              cb,
              el('span', { text: 'Attiva audio (pulsante Audio ON/OFF)' }),
            ]);
          })(),
          makeOptCheck('Mostra controlli', 'controls', false),
        ])
      );

      wrap.appendChild(
        createWebpUploader({
          label: 'Immagine Anteprima / Poster (opzionale)',
          getSrc: () => block.poster || '',
          setSrc: (v) => {
            block.poster = v;
          },
          getSlug,
        })
      );
      wrap.appendChild(createBiField({ label: 'Titolo / Testo Alternativo (alt)', obj: block.alt }));
      wrap.appendChild(
        createBiField({
          label: 'Didascalia / Caption (opzionale, supporta [parola](url))',
          obj: block.caption,
          multiline: true,
          rich: true,
          rows: 2,
        })
      );
      return wrap;
    }

    if (normType === 'spacer') {
      wrap.appendChild(
        el('p', {
          className: 'muted',
          text: 'Blocco spaziatore verticale: controlla la dimensione tramite “Spaziatura (spacing)” qui sopra.',
        })
      );
      return wrap;
    }

    return wrap;
  }

  /* ==========================================================================
   * TAB SWITCHING
   * ========================================================================== */
  function switchTab(tabId) {
    state.activeTab = tabId;
    els.tabButtons.forEach((btn) => {
      const active = btn.dataset.tab === tabId;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    });

    els.panelSite.hidden = tabId !== 'site';
    els.panelProjects.hidden = tabId !== 'projects';
    els.panelEditor.hidden = tabId !== 'editor';
    if (els.panelVisual) els.panelVisual.hidden = tabId !== 'visual';
    if (els.mainContainer) {
      els.mainContainer.classList.toggle('is-visual-mode', tabId === 'visual');
    }

    if (tabId === 'site') renderSiteTab();
    else if (tabId === 'projects') renderProjectsTab();
    else if (tabId === 'editor') renderEditorTab();
    else if (tabId === 'visual') renderVisualTab();
  }

  /* ==========================================================================
   * TAB 4: SHOPIFY-STYLE VISUAL EDITOR (LIVE SPLIT PREVIEW + INLINE EDITING)
   * ========================================================================== */
  let activeVisualFrame = null;

  function renderVisualCanvas() {
    if (!activeVisualFrame || !state.site) return;
    const R = window.PortfolioRenderer;
    if (!R) return;

    const proj = state.projects[state.selectedProjectIndex] || state.projects[0];
    if (!proj) {
      activeVisualFrame.srcdoc = '<!DOCTYPE html><html><body style="font-family:sans-serif;padding:32px;">Nessun progetto disponibile.</body></html>';
      return;
    }

    try {
      if (activeVisualFrame.contentWindow) {
        state.visual.scrollY = activeVisualFrame.contentWindow.scrollY || 0;
      }
    } catch (_) {
      // Ignore if iframe not ready
    }

    const s = state.site;
    const lang = state.visual.lang;
    const siteRootUrl = getSiteRootUrl();
    const pd = s.projectDetail || {};

    const getCatLabel = (cid) => {
      const found = (s.categories || []).find((c) => c.id === cid);
      return found ? R.t(found.label, lang) : cid;
    };
    const getSvcLabel = (sid) => {
      const found =
        (s.services || []).find((sv) => sv.id === sid) ||
        ((s.works && s.works.filters) || []).find((f) => f.id === sid);
      return found ? R.t(found.label, lang) : sid;
    };

    const catNames = (proj.categories || []).map(getCatLabel).join(' / ');
    const serviceName = getSvcLabel(proj.service);
    const roleText = R.t(proj.meta && proj.meta.roleOrCourse, lang);
    const contextText = R.t(proj.meta && proj.meta.context, lang);

    const heroMediaVal = (proj.heroMedia || proj.cover || '').trim();
    const isHeroVideo = /\.(mp4|webm|mov|m4v|ogv)(\?.*)?$/i.test(heroMediaVal);
    const heroPosCss = R.sanitizeObjectPosition(proj.heroPosition || proj.coverPosition);
    const heroStyleAttr = heroPosCss ? ` style="${heroPosCss}"` : '';
    const heroInner = heroMediaVal
      ? isHeroVideo
        ? `<video src="${escapeHtml(heroMediaVal)}"${heroStyleAttr} autoplay loop muted playsinline preload="metadata"></video>${proj.heroMediaAudio ? '<button type="button" class="video-audio-btn" aria-pressed="false">Audio: OFF</button>' : ''}`
        : `<img src="${escapeHtml(heroMediaVal)}" alt="${escapeHtml(R.t(proj.title, lang))}"${heroStyleAttr}>`
      : `<div class="project-detail__hero-placeholder">${state.selectedProjectIndex + 1}</div>`;

    const rawSubtitle = R.t(proj.subtitle, lang);
    const paragraphs = rawSubtitle ? rawSubtitle.split(/\n\s*\n/) : [];
    const subtitleHtml = paragraphs
      .map((p) => `<p class="project-detail__description">${R.renderRichText(p.trim(), { linkClass: 'rich-link' })}</p>`)
      .join('');

    const blocksHtml = (proj.blocks || [])
      .map((block, bIdx) => {
        const rendered = R.renderBlock(block, lang, { animate: false });
        const normType = block.type === 'image-asymmetric' ? 'special' : block.type;
        const meta = BLOCK_TYPES.find((t) => t.type === normType) || { label: block.type };
        const isSel = state.visual.selectedTarget === bIdx;
        return `<div class="ve-node${isSel ? ' is-ve-selected' : ''}" data-ve-block="${bIdx}" data-ve-label="Blocco #${bIdx + 1} · ${escapeHtml(meta.label)}">${rendered}</div>`;
      })
      .join('');

    const navHtml = `
      <nav class="navbar">
        <a href="index.html" class="logo">${escapeHtml(s.brandName)}</a>
        <div class="nav-links nav-links--desktop">
          <a href="works.html" class="nav-link nav-link--active">${escapeHtml(R.t(s.nav.works, lang))}</a>
          <a href="about.html" class="nav-link">${escapeHtml(R.t(s.nav.about, lang))}</a>
          <a href="contacts.html" class="nav-link">${escapeHtml(R.t(s.nav.contacts, lang))}</a>
        </div>
        <button class="nav-toggle" type="button">${escapeHtml(R.t(s.nav.menu, lang))}</button>
      </nav>
    `;

    const isHeroSel = state.visual.selectedTarget === 'hero';
    const isMetaSel = state.visual.selectedTarget === 'meta';
    const creditsText = R.t(proj.credits, lang) || roleText;

    const rawBody = `
      ${navHtml}
      <main>
        <section class="project-detail">
          <div class="project-detail__hero ve-node${isHeroSel ? ' is-ve-selected' : ''}" data-ve-target="hero" data-ve-label="Prima Foto / Video Hero">
            <div class="project-detail__hero-image">${heroInner}</div>
          </div>
          <div class="ve-node${isMetaSel ? ' is-ve-selected' : ''}" data-ve-target="meta" data-ve-label="Titolo, Descrizione & Metadati">
            <div class="project-detail__info">
              <div class="project-detail__info-left">
                <h1 class="project-detail__title" data-ve-inline="title" title="Doppio click per modificare il titolo">${escapeHtml(R.t(proj.title, lang) || 'Titolo progetto')}${R.renderAiBadge(proj, lang)}</h1>
              </div>
              <div class="project-detail__info-right" data-ve-inline="subtitle" title="Doppio click per modificare la descrizione">
                ${subtitleHtml || '<p class="project-detail__description" style="opacity:0.45;">Doppio click per aggiungere descrizione...</p>'}
              </div>
            </div>
            <div class="project-detail__meta-row">
              <div class="project-detail__meta-left">
                <span class="project-detail__meta-item"><span class="project__meta-label">${escapeHtml(R.t(pd.clientLabel, lang))}</span> <em>${escapeHtml(R.t(proj.client, lang) || '—')}</em></span>
                <span class="project-detail__meta-item"><span class="project__meta-label">${escapeHtml(R.t(pd.categoryLabel, lang))}</span> <em>${escapeHtml(contextText || catNames || serviceName || '—')}</em></span>
              </div>
              <div class="project-detail__meta-right">
                <span class="project-detail__meta-item"><span class="project__meta-label">${escapeHtml(R.t(pd.roleLabel, lang))}</span> <em>${escapeHtml(roleText || serviceName || '—')}</em></span>
                <span class="project-detail__meta-item"><span class="project__meta-label">${escapeHtml(R.t(pd.yearLabel, lang))}</span> <em>${escapeHtml(proj.year || '—')}</em></span>
              </div>
            </div>
          </div>
          <div class="project-detail__gallery">
            ${blocksHtml || '<p style="text-align:center;opacity:0.5;padding:40px 0;">Nessun blocco nella pagina. Aggiungine uno dalla barra a sinistra.</p>'}
          </div>
          <div class="project-detail__footer">
            <div class="project-detail__credits">
              ${creditsText ? `<p class="project-detail__credits-label">${escapeHtml(R.t(pd.creditsLabel, lang))}</p><p>${R.renderRichText(creditsText, { linkClass: 'rich-link' })}</p>` : ''}
            </div>
            <div class="project-detail__see-more ve-node${isMetaSel ? ' is-ve-selected' : ''}" data-ve-target="meta" data-ve-label="See more">
              <span class="project-detail__see-more-label">${escapeHtml(R.t(pd.seeMoreLabel, lang))}</span>
              ${renderSeeMoreLinksHtml(proj, lang, R)}
            </div>
          </div>
        </section>
      </main>
    `;

    const resolvedHtml = replacePendingMediaSrcInHtml(rawBody);
    const docHtml = `<!DOCTYPE html>
<html lang="${lang}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <base href="${escapeHtml(siteRootUrl)}">
  <link rel="stylesheet" href="css/style.css">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;700;800&display=swap" rel="stylesheet">
  <style>
    .ve-node {
      position: relative;
      cursor: pointer;
      transition: outline-color 0.12s ease;
    }
    .ve-node:hover {
      outline: 2px dashed rgba(37, 99, 235, 0.7);
      outline-offset: -2px;
    }
    .ve-node.is-ve-selected {
      outline: 2px solid #2563eb;
      outline-offset: -2px;
    }
    .ve-node:hover::after,
    .ve-node.is-ve-selected::after {
      content: attr(data-ve-label);
      position: absolute;
      top: 6px;
      left: 6px;
      z-index: 30;
      background: #2563eb;
      color: #fff;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      font-size: 11px;
      font-weight: 600;
      padding: 3px 8px;
      border-radius: 4px;
      pointer-events: none;
      box-shadow: 0 2px 6px rgba(0,0,0,0.2);
    }
    [contenteditable="true"] {
      outline: 2px solid #15803d !important;
      background: rgba(220, 252, 231, 0.25);
      border-radius: 4px;
      cursor: text;
    }
  </style>
</head>
<body data-page="project">
  ${resolvedHtml}
</body>
</html>`;

    activeVisualFrame.srcdoc = docHtml;
    activeVisualFrame.onload = () => {
      try {
        const doc = activeVisualFrame.contentDocument;
        const win = activeVisualFrame.contentWindow;
        if (!doc || !win) return;

        if (state.visual.scrollY > 0) {
          win.scrollTo(0, state.visual.scrollY);
        }

        doc.addEventListener('click', (e) => {
          const audioBtn = e.target.closest('.video-audio-btn');
          if (audioBtn) {
            e.preventDefault();
            e.stopPropagation();
            const wrap = audioBtn.parentElement;
            const v = wrap && wrap.querySelector('video');
            if (v) {
              v.muted = !v.muted;
              audioBtn.setAttribute('aria-pressed', String(!v.muted));
              audioBtn.textContent = v.muted ? 'Audio: OFF' : 'Audio: ON';
              if (v.paused) v.play().catch(() => {});
            }
            return;
          }

          if (e.target.closest('[contenteditable="true"]')) return;
          const anchor = e.target.closest('a');
          if (anchor) e.preventDefault();

          const blockEl = e.target.closest('[data-ve-block]');
          if (blockEl) {
            const idx = parseInt(blockEl.dataset.veBlock, 10);
            if (!Number.isNaN(idx) && state.visual.selectedTarget !== idx) {
              state.visual.selectedTarget = idx;
              renderVisualTab(true);
            }
            return;
          }

          const targetEl = e.target.closest('[data-ve-target]');
          if (targetEl) {
            const tName = targetEl.dataset.veTarget;
            if (state.visual.selectedTarget !== tName) {
              state.visual.selectedTarget = tName;
              renderVisualTab(true);
            }
          }
        });

        // Double-click inline editing on Title, Subtitle, or Text block
        doc.addEventListener('dblclick', (e) => {
          const inlineEl = e.target.closest('[data-ve-inline]');
          if (inlineEl) {
            const kind = inlineEl.dataset.veInline;
            inlineEl.setAttribute('contenteditable', 'true');
            if (kind === 'subtitle') {
              inlineEl.innerText = proj.subtitle[lang] || '';
            }
            inlineEl.focus();
            inlineEl.addEventListener(
              'blur',
              () => {
                inlineEl.removeAttribute('contenteditable');
                const val = inlineEl.innerText.trim();
                if (kind === 'title') proj.title[lang] = val;
                else if (kind === 'subtitle') proj.subtitle[lang] = val;
                state.isDirty = true;
                updateSyncStatusUI();
                renderVisualTab(true);
                renderVisualCanvas();
              },
              { once: true }
            );
            return;
          }

          const textBlockEl = e.target.closest('[data-ve-block]');
          if (textBlockEl) {
            const idx = parseInt(textBlockEl.dataset.veBlock, 10);
            const blk = proj.blocks[idx];
            if (blk && (blk.type === 'text' || blk.type === 'split')) {
              const pEl = textBlockEl.querySelector('.project-detail__desc-right p, .project-block__split-text');
              if (pEl) {
                pEl.setAttribute('contenteditable', 'true');
                pEl.innerText = (blk.text && blk.text[lang]) || '';
                pEl.focus();
                pEl.addEventListener(
                  'blur',
                  () => {
                    pEl.removeAttribute('contenteditable');
                    blk.text = blk.text || { it: '', en: '' };
                    blk.text[lang] = pEl.innerText.trim();
                    state.isDirty = true;
                    updateSyncStatusUI();
                    renderVisualTab(true);
                    renderVisualCanvas();
                  },
                  { once: true }
                );
              }
            }
          }
        });
      } catch (_) {
        // Ignore iframe access error
      }
    };
  }

  function renderVisualTab(keepCanvas) {
    const container = els.panelVisual;
    if (!container) return;

    if (!state.projects.length) {
      container.innerHTML = '';
      container.appendChild(
        el('div', { className: 'card stack', style: 'margin: 24px;' }, [
          el('h3', { className: 'card__title', text: 'Nessun progetto presente' }),
          el('button', {
            type: 'button',
            className: 'btn btn--primary',
            text: '+ Crea Nuovo Progetto',
            onClick: createNewProjectAndOpen,
          }),
        ])
      );
      return;
    }

    if (state.selectedProjectIndex >= state.projects.length) {
      state.selectedProjectIndex = 0;
    }
    const proj = state.projects[state.selectedProjectIndex];

    // If keepCanvas === true and editor already mounted, only rebuild sidebar + update selected classes in iframe
    let sidebarEl = container.querySelector('.shopify-sidebar');
    if (!keepCanvas || !sidebarEl || !activeVisualFrame) {
      container.innerHTML = '';
      sidebarEl = el('aside', { className: 'shopify-sidebar' });

      const stageWrap = el('div', {
        className: `shopify-canvas__stage ${
          state.visual.device === 'mobile' ? 'shopify-canvas__stage--mobile' : ''
        }`,
      });
      const viewport = el('div', { className: 'shopify-canvas__viewport' });
      const iframe = el('iframe', {
        className: 'shopify-canvas__frame',
        title: 'Editor Visuale Live',
      });
      activeVisualFrame = iframe;
      viewport.appendChild(iframe);
      stageWrap.appendChild(viewport);

      const desktopBtn = el('button', {
        type: 'button',
        className: `segmented__btn ${state.visual.device === 'desktop' ? 'is-active' : ''}`,
        text: 'Desktop',
        onClick: () => {
          state.visual.device = 'desktop';
          desktopBtn.classList.add('is-active');
          mobileBtn.classList.remove('is-active');
          stageWrap.classList.remove('shopify-canvas__stage--mobile');
        },
      });
      const mobileBtn = el('button', {
        type: 'button',
        className: `segmented__btn ${state.visual.device === 'mobile' ? 'is-active' : ''}`,
        text: 'Mobile',
        onClick: () => {
          state.visual.device = 'mobile';
          mobileBtn.classList.add('is-active');
          desktopBtn.classList.remove('is-active');
          stageWrap.classList.add('shopify-canvas__stage--mobile');
        },
      });

      const itBtn = el('button', {
        type: 'button',
        className: `segmented__btn ${state.visual.lang === 'it' ? 'is-active' : ''}`,
        text: 'IT',
        onClick: () => {
          state.visual.lang = 'it';
          itBtn.classList.add('is-active');
          enBtn.classList.remove('is-active');
          renderVisualCanvas();
        },
      });
      const enBtn = el('button', {
        type: 'button',
        className: `segmented__btn ${state.visual.lang === 'en' ? 'is-active' : ''}`,
        text: 'EN',
        onClick: () => {
          state.visual.lang = 'en';
          enBtn.classList.add('is-active');
          itBtn.classList.remove('is-active');
          renderVisualCanvas();
        },
      });

      const canvasEl = el('div', { className: 'shopify-canvas' }, [
        el('div', { className: 'shopify-canvas__bar' }, [
          el('span', {
            className: 'muted',
            style: 'color:#cfcfc8;',
            text: 'Clicca un blocco per selezionarlo · Doppio click su titoli o testi per modificare dal vivo',
          }),
          el('div', { className: 'btn-group' }, [
            el('div', { className: 'segmented' }, [desktopBtn, mobileBtn]),
            el('div', { className: 'segmented' }, [itBtn, enBtn]),
          ]),
        ]),
        stageWrap,
      ]);

      container.appendChild(
        el('div', { className: 'shopify-editor' }, [sidebarEl, canvasEl])
      );
    }

    // Build Left Sidebar (Shopify-style tree + active inspector)
    sidebarEl.innerHTML = '';

    const projSelect = el(
      'select',
      { className: 'select select--sm' },
      state.projects.map((p, idx) =>
        el('option', {
          value: String(idx),
          text: `#${p.order} · ${p.title.it || p.title.en || p.slug} [${p.status}]`,
        })
      )
    );
    projSelect.value = String(state.selectedProjectIndex);
    projSelect.addEventListener('change', () => {
      state.selectedProjectIndex = parseInt(projSelect.value, 10) || 0;
      state.visual.selectedTarget = 'meta';
      state.visual.scrollY = 0;
      renderVisualTab();
    });

    const statusPill = el('button', {
      type: 'button',
      className: `toggle-pill ${proj.status === 'published' ? 'is-published' : 'is-draft'}`,
      text: proj.status === 'published' ? '● Published' : '○ Draft',
      onClick: () => {
        proj.status = proj.status === 'published' ? 'draft' : 'published';
        markDirty(true);
        renderVisualTab(true);
      },
    });
    const featPill = el('button', {
      type: 'button',
      className: `toggle-pill ${proj.featured ? 'is-featured' : ''}`,
      text: proj.featured ? '★ Featured' : '☆ Home',
      onClick: () => {
        proj.featured = !proj.featured;
        markDirty(true);
        renderVisualTab(true);
      },
    });

    sidebarEl.appendChild(
      el('div', { className: 'shopify-sidebar__section' }, [
        el('div', { className: 'bi-field__head' }, [
          el('strong', { style: 'font-size:12px;', text: 'Progetto attivo' }),
          el('div', { className: 'btn-group' }, [statusPill, featPill]),
        ]),
        projSelect,
      ])
    );

    // Structure Tree
    const tree = el('div', { className: 'shopify-tree' });
    const makeTreeRow = (targetVal, iconSvg, labelText, trailingBtns) => {
      const isSel = state.visual.selectedTarget === targetVal;
      const row = el(
        'div',
        {
          className: `shopify-tree__item ${isSel ? 'is-selected' : ''}`,
          onClick: () => {
            state.visual.selectedTarget = targetVal;
            renderVisualTab(true);
            try {
              const doc = activeVisualFrame && activeVisualFrame.contentDocument;
              if (doc) {
                doc.querySelectorAll('.ve-node').forEach((n) => n.classList.remove('is-ve-selected'));
                const selAttr =
                  typeof targetVal === 'number'
                    ? `[data-ve-block="${targetVal}"]`
                    : `[data-ve-target="${targetVal}"]`;
                const targetNode = doc.querySelector(selAttr);
                if (targetNode) {
                  targetNode.classList.add('is-ve-selected');
                  targetNode.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
              }
            } catch (_) {}
          },
        },
        [
          el('div', { className: 'shopify-tree__item-main' }, [
            iconSvg ? el('span', { className: 'block-card__icon', html: iconSvg }) : null,
            el('span', { className: 'shopify-tree__label', text: labelText }),
          ]),
          trailingBtns ? el('div', { className: 'list-item-card__controls' }, trailingBtns) : null,
        ]
      );
      return row;
    };

    tree.appendChild(makeTreeRow('hero', BLOCK_TYPES[1].svg, 'Prima Foto / Video & Cover', null));
    tree.appendChild(makeTreeRow('meta', BLOCK_TYPES[0].svg, 'Titolo, Descrizione & Metadati', null));

    (proj.blocks || []).forEach((blk, bIdx) => {
      const normType = blk.type === 'image-asymmetric' ? 'special' : blk.type;
      const meta = BLOCK_TYPES.find((t) => t.type === normType) || { label: blk.type, svg: '' };
      const upBtn = el('button', {
        type: 'button',
        className: 'icon-btn',
        text: '↑',
        disabled: bIdx === 0,
        onClick: (e) => {
          e.stopPropagation();
          [proj.blocks[bIdx - 1], proj.blocks[bIdx]] = [proj.blocks[bIdx], proj.blocks[bIdx - 1]];
          if (state.visual.selectedTarget === bIdx) state.visual.selectedTarget = bIdx - 1;
          else if (state.visual.selectedTarget === bIdx - 1) state.visual.selectedTarget = bIdx;
          markDirty(true);
          renderVisualTab(true);
          renderVisualCanvas();
        },
      });
      const downBtn = el('button', {
        type: 'button',
        className: 'icon-btn',
        text: '↓',
        disabled: bIdx === proj.blocks.length - 1,
        onClick: (e) => {
          e.stopPropagation();
          [proj.blocks[bIdx + 1], proj.blocks[bIdx]] = [proj.blocks[bIdx], proj.blocks[bIdx + 1]];
          if (state.visual.selectedTarget === bIdx) state.visual.selectedTarget = bIdx + 1;
          else if (state.visual.selectedTarget === bIdx + 1) state.visual.selectedTarget = bIdx;
          markDirty(true);
          renderVisualTab(true);
          renderVisualCanvas();
        },
      });
      const delBtn = el('button', {
        type: 'button',
        className: 'icon-btn icon-btn--danger',
        text: '✕',
        onClick: (e) => {
          e.stopPropagation();
          proj.blocks.splice(bIdx, 1);
          if (state.visual.selectedTarget === bIdx) state.visual.selectedTarget = 'meta';
          else if (typeof state.visual.selectedTarget === 'number' && state.visual.selectedTarget > bIdx) {
            state.visual.selectedTarget -= 1;
          }
          markDirty(true);
          renderVisualTab(true);
          renderVisualCanvas();
        },
      });
      tree.appendChild(
        makeTreeRow(bIdx, meta.svg, `#${bIdx + 1} · ${meta.label}`, [upBtn, downBtn, delBtn])
      );
    });

    const addSelect = el('select', { className: 'select select--sm' }, [
      el('option', { value: '', text: '+ Aggiungi blocco...' }),
      ...BLOCK_TYPES.map((bt) => el('option', { value: bt.type, text: `+ ${bt.label} (${bt.desc})` })),
    ]);
    addSelect.addEventListener('change', () => {
      if (!addSelect.value) return;
      proj.blocks.push(createEmptyBlock(addSelect.value));
      state.visual.selectedTarget = proj.blocks.length - 1;
      addSelect.value = '';
      markDirty(true);
      renderVisualTab(true);
      renderVisualCanvas();
    });

    sidebarEl.appendChild(
      el('div', { className: 'shopify-sidebar__section' }, [
        el('div', { className: 'bi-field__head' }, [
          el('strong', { style: 'font-size:12px;', text: `Struttura Pagina (${proj.blocks.length} blocchi)` }),
        ]),
        tree,
        addSelect,
      ])
    );

    // Active Inspector
    const inspector = el('div', { className: 'shopify-inspector' });
    const sel = state.visual.selectedTarget;

    if (sel === 'hero') {
      inspector.appendChild(
        el('div', { className: 'shopify-inspector__header' }, [
          el('strong', { text: 'Prima Foto / Video & Cover' }),
        ])
      );
      inspector.appendChild(
        createWebpUploader({
          label: 'Immagine Cover (Home / Works)',
          getSrc: () => proj.cover,
          setSrc: (v) => {
            proj.cover = v;
          },
          getPos: () => proj.coverPosition,
          setPos: (p) => {
            proj.coverPosition = p;
          },
          getSlug: () => proj.slug || proj.id,
        })
      );
      inspector.appendChild(
        createVideoUploader({
          label: 'Video Cover su Hover (Home / Works)',
          placeholder: './assets/projects/slug/cover-hover.mp4',
          allowEmbed: false,
          getSrc: () => proj.coverVideo,
          setSrc: (v) => {
            proj.coverVideo = v;
          },
          getSlug: () => proj.slug || proj.id,
        })
      );
      inspector.appendChild(
        createWebpUploader({
          label: 'Prima Foto Hero Progetto (per video usa Tab 3)',
          getSrc: () => proj.heroMedia,
          setSrc: (v) => {
            proj.heroMedia = v;
          },
          getPos: () => proj.heroPosition,
          setPos: (p) => {
            proj.heroPosition = p;
          },
          getSlug: () => proj.slug || proj.id,
        })
      );
      const heroVidInp = el('input', {
        type: 'text',
        className: 'input input--sm mono',
        placeholder: './assets/projects/slug/hero.mp4 (o carica video in Tab 3)',
        value: proj.heroMedia || '',
      });
      heroVidInp.addEventListener('input', () => {
        proj.heroMedia = heroVidInp.value.trim();
        markDirty(true);
      });
      inspector.appendChild(
        el('div', { className: 'field' }, [
          el('label', { className: 'field__label', text: 'Percorso Hero Media diretto (foto o .mp4)' }),
          heroVidInp,
        ])
      );
    } else if (typeof sel === 'number' && proj.blocks[sel]) {
      const blk = proj.blocks[sel];
      const normType = blk.type === 'image-asymmetric' ? 'special' : blk.type;
      const meta = BLOCK_TYPES.find((t) => t.type === normType) || { label: blk.type };

      inspector.appendChild(
        el('div', { className: 'shopify-inspector__header' }, [
          el('strong', { text: `Blocco #${sel + 1} · ${meta.label}` }),
          el('button', {
            type: 'button',
            className: 'btn btn--ghost btn--xs',
            text: 'Duplica',
            onClick: () => {
              proj.blocks.splice(sel + 1, 0, deepClone(blk));
              state.visual.selectedTarget = sel + 1;
              markDirty(true);
              renderVisualTab(true);
              renderVisualCanvas();
            },
          }),
        ])
      );
      const refreshInspectorAndCanvas = () => {
        renderVisualTab(true);
        renderVisualCanvas();
      };
      inspector.appendChild(renderBlockLayoutControls(blk, proj, refreshInspectorAndCanvas));
      inspector.appendChild(renderBlockContentFields(blk, proj, refreshInspectorAndCanvas));
    } else {
      inspector.appendChild(
        el('div', { className: 'shopify-inspector__header' }, [
          el('strong', { text: 'Titolo, Descrizione & Metadati' }),
        ])
      );
      inspector.appendChild(createBiField({ label: 'Titolo Progetto', obj: proj.title }));
      (() => {
        const aiNoteField = el('div', { hidden: !proj.aiUsed }, [
          createBiField({
            label: 'Descrizione utilizzo AI (pop-up)',
            obj: proj.aiNote,
            multiline: true,
            rows: 2,
          }),
        ]);
        const aiCb = el('input', { type: 'checkbox', checked: Boolean(proj.aiUsed) });
        aiCb.addEventListener('change', () => {
          proj.aiUsed = aiCb.checked;
          aiNoteField.hidden = !proj.aiUsed;
          markDirty(true);
          renderVisualCanvas();
        });
        inspector.appendChild(
          el('label', { className: 'checkbox-row', style: 'margin: -4px 0 6px;' }, [
            aiCb,
            el('span', { text: 'Mostra badge AI accanto al titolo' }),
          ])
        );
        inspector.appendChild(aiNoteField);
      })();
      inspector.appendChild(
        createBiField({
          label: 'Descrizione (supporta [parola](url))',
          obj: proj.subtitle,
          multiline: true,
          rich: true,
          rows: 4,
        })
      );
      inspector.appendChild(createBiField({ label: 'Cliente', obj: proj.client }));
      const yInp = el('input', { type: 'text', className: 'input input--sm', value: proj.year || '' });
      yInp.addEventListener('input', () => {
        proj.year = yInp.value;
        markDirty(true);
      });
      inspector.appendChild(
        el('div', { className: 'field' }, [
          el('label', { className: 'field__label', text: 'Anno' }),
          yInp,
        ])
      );
      inspector.appendChild(createBiField({ label: 'Ruolo / Corso', obj: proj.meta.roleOrCourse }));
      inspector.appendChild(createBiField({ label: 'Contesto', obj: proj.meta.context }));
      const allVisOptions = [];
      const seenVis = new Set();
      [
        ...((state.site && state.site.services) || []),
        ...((state.site && state.site.works && state.site.works.filters) || []),
      ].forEach((item) => {
        if (item && item.id && !seenVis.has(item.id)) {
          seenVis.add(item.id);
          allVisOptions.push(item);
        }
      });
      if (proj.service && !seenVis.has(proj.service)) {
        allVisOptions.push({ id: proj.service, label: { it: proj.service, en: proj.service } });
      }
      const svcSel = el(
        'select',
        { className: 'select select--sm' },
        [
          el('option', { value: '', text: '— Nessuno —' }),
          ...allVisOptions.map((sv) =>
            el('option', { value: sv.id, text: sv.label.it || sv.label.en || sv.id })
          ),
        ]
      );
      svcSel.value = proj.service || '';
      svcSel.addEventListener('change', () => {
        proj.service = svcSel.value;
        markDirty(true);
      });
      inspector.appendChild(
        el('div', { className: 'field' }, [
          el('label', { className: 'field__label', text: 'Filtro Visibile (nelle anteprime)' }),
          svcSel,
        ])
      );
      const visFilters = (state.site && state.site.works && state.site.works.filters) || [];
      inspector.appendChild(
        el('div', { className: 'field' }, [
          el('label', { className: 'field__label', text: 'Filtri Aggiuntivi (nascosti, per ricerca)' }),
          el(
            'div',
            { className: 'pill-checks' },
            visFilters.map((flt) => {
              const cb = el('input', {
                type: 'checkbox',
                checked: (proj.searchFilters || []).includes(flt.id),
              });
              cb.addEventListener('change', () => {
                proj.searchFilters = proj.searchFilters || [];
                if (cb.checked) {
                  if (!proj.searchFilters.includes(flt.id)) proj.searchFilters.push(flt.id);
                } else {
                  proj.searchFilters = proj.searchFilters.filter((id) => id !== flt.id);
                }
                markDirty(true);
              });
              return el('label', { className: 'pill-check' }, [
                cb,
                el('span', { text: flt.label.it || flt.label.en || flt.id }),
              ]);
            })
          ),
        ])
      );
      inspector.appendChild(
        createBiField({ label: 'Crediti', obj: proj.credits, multiline: true, rich: true, rows: 2 })
      );
      inspector.appendChild(createSeeMoreEditor(proj));
    }

    sidebarEl.appendChild(inspector);

    if (!keepCanvas) {
      renderVisualCanvas();
    }
  }

  /* ==========================================================================
   * EXPORT / IMPORT JSON
   * ========================================================================== */
  function downloadJsonFile(filename, dataObj) {
    const jsonStr = JSON.stringify(dataObj, null, 2) + '\n';
    const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function openJsonModal() {
    els.jsonImportFeedback.hidden = true;
    els.jsonImportFeedback.textContent = '';
    els.jsonModal.hidden = false;
  }

  function closeJsonModal() {
    els.jsonModal.hidden = true;
  }

  function handleJsonImportFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ''));
        if (Array.isArray(parsed)) {
          state.projects = parsed.map((p, idx) => normalizeProject(p, idx));
          sortProjectsByOrder();
          state.selectedProjectIndex = 0;
          markDirty(true);
          switchTab(state.activeTab);
          els.jsonImportFeedback.className = 'alert alert--success';
          els.jsonImportFeedback.textContent = `Importati ${state.projects.length} progetti (projects.json). Ricorda di pubblicare su GitHub.`;
          els.jsonImportFeedback.hidden = false;
        } else if (parsed && typeof parsed === 'object' && parsed.site && Array.isArray(parsed.projects)) {
          state.site = normalizeSiteData(parsed.site);
          state.projects = parsed.projects.map((p, idx) => normalizeProject(p, idx));
          sortProjectsByOrder();
          state.selectedProjectIndex = 0;
          markDirty(true);
          switchTab(state.activeTab);
          els.jsonImportFeedback.className = 'alert alert--success';
          els.jsonImportFeedback.textContent = `Importato backup completo (site.json + ${state.projects.length} progetti). Ricorda di pubblicare su GitHub.`;
          els.jsonImportFeedback.hidden = false;
        } else if (parsed && typeof parsed === 'object' && (parsed.home || parsed.about || parsed.categories)) {
          state.site = normalizeSiteData(parsed);
          markDirty(true);
          switchTab(state.activeTab);
          els.jsonImportFeedback.className = 'alert alert--success';
          els.jsonImportFeedback.textContent = 'Importato site.json. Ricorda di pubblicare su GitHub.';
          els.jsonImportFeedback.hidden = false;
        } else {
          throw new Error('Formato JSON non riconosciuto come site.json, projects.json o backup completo.');
        }
      } catch (err) {
        els.jsonImportFeedback.className = 'alert alert--error';
        els.jsonImportFeedback.textContent = err.message || 'File JSON non valido.';
        els.jsonImportFeedback.hidden = false;
      }
    };
    reader.readAsText(file, 'utf-8');
  }

  /* ==========================================================================
   * PUBLISH TO GITHUB (FRESH SHA + WEBP ASSETS + site.json + projects.json)
   * ========================================================================== */
  function validateBeforePublish() {
    const errors = [];
    const seenSlugs = new Set();
    const seenIds = new Set();

    state.projects.forEach((p, idx) => {
      if (!p.slug) errors.push(`Progetto #${idx + 1}: slug mancante.`);
      else if (seenSlugs.has(p.slug)) errors.push(`Slug duplicato: "${p.slug}".`);
      seenSlugs.add(p.slug);

      if (!p.id) errors.push(`Progetto #${idx + 1}: id mancante.`);
      else if (seenIds.has(p.id)) errors.push(`ID duplicato: "${p.id}".`);
      seenIds.add(p.id);
    });

    return errors;
  }

  function appendPublishLog(text) {
    const line = el('div', { text });
    els.publishLog.appendChild(line);
    els.publishLog.scrollTop = els.publishLog.scrollHeight;
  }

  function openPublishModal() {
    const errors = validateBeforePublish();
    if (errors.length) {
      showToast(errors[0], 'error');
      return;
    }

    const pendingAssets = getReferencedPendingAssets();
    els.publishLog.innerHTML = '';
    els.publishDoneBanner.hidden = true;
    els.publishConfirmBtn.hidden = false;
    els.publishConfirmBtn.disabled = false;
    els.publishCancelBtn.disabled = false;

    els.publishSummary.innerHTML = '';
    els.publishSummary.appendChild(
      el('div', {
        html: `Repository di destinazione: <code>${escapeHtml(state.auth.owner)}/${escapeHtml(state.auth.repo)}</code> (branch <code>${escapeHtml(state.auth.branch)}</code>)`,
      })
    );
    els.publishSummary.appendChild(
      el('div', {
        text: `Verranno caricati: ${pendingAssets.length} file media (WebP / Favicon PNG), data/site.json e data/projects.json (con recupero SHA aggiornato prima di ogni commit).`,
      })
    );

    if (pendingAssets.length) {
      const list = el(
        'ul',
        { style: 'margin: 4px 0 0 18px; padding: 0; font-size: 12px;' },
        pendingAssets.map((a) =>
          el('li', { text: `${a.repoPath} (${a.sizeKB} KB)` })
        )
      );
      els.publishSummary.appendChild(list);
    }

    els.publishModal.hidden = false;
  }

  function closePublishModal() {
    if (els.publishConfirmBtn.disabled && !els.publishConfirmBtn.hidden) return;
    els.publishModal.hidden = true;
  }

  async function executePublishToGithub() {
    const pendingAssets = getReferencedPendingAssets();
    els.publishConfirmBtn.disabled = true;
    els.publishCancelBtn.disabled = true;
    els.publishLog.innerHTML = '';
    els.publishDoneBanner.hidden = true;

    try {
      // 1. Upload pending WebP images sequentially into assets/projects/<slug>/
      for (let i = 0; i < pendingAssets.length; i++) {
        const asset = pendingAssets[i];
        appendPublishLog(`[${i + 1}/${pendingAssets.length}] Controllo SHA per ${asset.repoPath}...`);
        const existingSha = await fetchOptionalFileSha(asset.repoPath);
        appendPublishLog(`[${i + 1}/${pendingAssets.length}] Caricamento ${asset.repoPath} (${asset.sizeKB} KB)...`);
        await putRepoFile(
          asset.repoPath,
          asset.base64,
          `assets(admin): upload ${asset.repoPath}`,
          existingSha
        );
        if (asset.objectUrl) {
          state.publishedCache.set(asset.jsonPath, asset.objectUrl);
        }
        state.pendingAssets.delete(asset.jsonPath);
      }

      // 2. Always fetch fresh SHA and commit data/site.json
      appendPublishLog('Recupero SHA aggiornato per data/site.json...');
      const latestSiteSha = await fetchOptionalFileSha('data/site.json');
      const siteJsonStr = JSON.stringify(state.site, null, 2) + '\n';
      appendPublishLog('Commit data/site.json...');
      const siteRes = await putRepoFile(
        'data/site.json',
        utf8ToBase64(siteJsonStr),
        'content(admin): update data/site.json',
        latestSiteSha
      );
      if (siteRes && siteRes.content && siteRes.content.sha) {
        state.shas.site = siteRes.content.sha;
      }

      // 3. Always fetch fresh SHA and commit data/projects.json
      appendPublishLog('Recupero SHA aggiornato per data/projects.json...');
      const latestProjectsSha = await fetchOptionalFileSha('data/projects.json');
      sortProjectsByOrder();
      const projectsJsonStr = JSON.stringify(state.projects, null, 2) + '\n';
      appendPublishLog('Commit data/projects.json...');
      const projRes = await putRepoFile(
        'data/projects.json',
        utf8ToBase64(projectsJsonStr),
        'content(admin): update data/projects.json',
        latestProjectsSha
      );
      if (projRes && projRes.content && projRes.content.sha) {
        state.shas.projects = projRes.content.sha;
      }

      appendPublishLog('Pubblicazione completata con successo!');
      markDirty(false);
      els.publishConfirmBtn.hidden = true;
      els.publishCancelBtn.disabled = false;

      els.publishDoneBanner.innerHTML =
        '<strong>Pubblicato su GitHub!</strong><br>GitHub Pages ricostruisce e aggiorna il sito pubblico automaticamente in <strong>30–60 secondi</strong>.';
      els.publishDoneBanner.hidden = false;
      showToast('Pubblicato! GitHub Pages aggiorna il sito in 30–60s.', 'success');

      // Refresh active tab thumbnails/status
      switchTab(state.activeTab);
    } catch (err) {
      appendPublishLog(`ERRORE: ${err.message || 'pubblicazione fallita'}`);
      els.publishConfirmBtn.disabled = false;
      els.publishCancelBtn.disabled = false;
      showToast(err.message || 'Errore durante la pubblicazione.', 'error');
    }
  }

  /* ==========================================================================
   * LIVE PREVIEW (USING ../css/style.css & ../js/renderer.js)
   * ========================================================================== */
  function replacePendingMediaSrcInHtml(html) {
    if (!state.pendingAssets.size && !state.publishedCache.size) return html;
    const temp = document.createElement('div');
    temp.innerHTML = html;
    const resolveLocal = (attrVal) => {
      if (!attrVal) return null;
      const norm = `./${toRepoPath(attrVal)}`;
      const pending = state.pendingAssets.get(attrVal) || state.pendingAssets.get(norm);
      if (pending) return pending.objectUrl;
      return state.publishedCache.get(attrVal) || state.publishedCache.get(norm) || null;
    };
    temp.querySelectorAll('img, video').forEach((mediaEl) => {
      const resolvedSrc = resolveLocal(mediaEl.getAttribute('src'));
      if (resolvedSrc) {
        mediaEl.setAttribute('src', resolvedSrc);
      }
      const resolvedPoster = resolveLocal(mediaEl.getAttribute('poster'));
      if (resolvedPoster) {
        mediaEl.setAttribute('poster', resolvedPoster);
      }
    });
    return temp.innerHTML;
  }

  function renderPreviewDocument() {
    const R = window.PortfolioRenderer;
    const lang = state.preview.lang;
    const s = state.site;
    const siteRootUrl = getSiteRootUrl();
    const page = state.preview.page;

    let bodyHtml = '';
    const activeNav = page === 'project' ? 'works' : page;

    const navHtml = `
      <nav class="navbar">
        <a href="index.html" class="logo">${escapeHtml(s.brandName)}</a>
        <div class="nav-links nav-links--desktop">
          <a href="works.html" class="nav-link${activeNav === 'works' ? ' nav-link--active' : ''}">${escapeHtml(R.t(s.nav.works, lang))}</a>
          <a href="about.html" class="nav-link${activeNav === 'about' ? ' nav-link--active' : ''}">${escapeHtml(R.t(s.nav.about, lang))}</a>
          <a href="contacts.html" class="nav-link${activeNav === 'contacts' ? ' nav-link--active' : ''}">${escapeHtml(R.t(s.nav.contacts, lang))}</a>
        </div>
        <button class="nav-toggle" type="button">${escapeHtml(R.t(s.nav.menu, lang))}</button>
      </nav>
    `;

    const footerHtml = `
      <footer class="site-footer">
        <div class="site-footer__inner">
          ${(s.footer.links || [])
            .map((lk) => {
              const safe = R.sanitizeUrl(lk.url);
              const lbl = escapeHtml(R.t(lk.label, lang));
              if (!safe) return `<span class="site-footer__link">${lbl}</span>`;
              const target = safe.isExternal ? ' target="_blank" rel="noopener noreferrer"' : '';
              return `<a href="${escapeHtml(safe.href)}"${target} class="site-footer__link">${lbl}</a>`;
            })
            .join('')}
        </div>
      </footer>
    `;

    const getCatLabel = (cid) => {
      const found = (s.categories || []).find((c) => c.id === cid);
      return found ? R.t(found.label, lang) : cid;
    };
    const getSvcLabel = (sid) => {
      const found =
        (s.services || []).find((sv) => sv.id === sid) ||
        ((s.works && s.works.filters) || []).find((f) => f.id === sid);
      return found ? R.t(found.label, lang) : sid;
    };

    if (page === 'project') {
      const proj = state.projects[state.selectedProjectIndex] || state.projects[0];
      if (!proj) {
        bodyHtml = `${navHtml}<main><section class="project-detail"><p>Nessun progetto disponibile.</p></section></main>${footerHtml}`;
      } else {
        const pd = s.projectDetail || {};
        const catNames = (proj.categories || []).map(getCatLabel).join(' / ');
        const serviceName = getSvcLabel(proj.service);
        const roleText = R.t(proj.meta && proj.meta.roleOrCourse, lang);
        const contextText = R.t(proj.meta && proj.meta.context, lang);

        const heroMediaVal = (proj.heroMedia || proj.cover || '').trim();
        const isHeroVideo = /\.(mp4|webm|mov|m4v|ogv)(\?.*)?$/i.test(heroMediaVal);
        const heroPosCss = R.sanitizeObjectPosition(proj.heroPosition || proj.coverPosition);
        const heroStyleAttr = heroPosCss ? ` style="${heroPosCss}"` : '';
        const heroInner = heroMediaVal
          ? isHeroVideo
            ? `<video src="${escapeHtml(heroMediaVal)}"${heroStyleAttr} autoplay loop muted playsinline preload="metadata"></video>${proj.heroMediaAudio ? '<button type="button" class="video-audio-btn" aria-pressed="false">Audio: OFF</button>' : ''}`
            : `<img src="${escapeHtml(heroMediaVal)}" alt="${escapeHtml(R.t(proj.title, lang))}"${heroStyleAttr}>`
          : `<div class="project-detail__hero-placeholder">${state.selectedProjectIndex + 1}</div>`;

        const rawSubtitle = R.t(proj.subtitle, lang);
        const paragraphs = rawSubtitle ? rawSubtitle.split(/\n\s*\n/) : [];
        const subtitleHtml = paragraphs
          .map((p) => `<p class="project-detail__description">${R.renderRichText(p.trim(), { linkClass: 'rich-link' })}</p>`)
          .join('');

        const blocksHtml = R.renderProjectBlocks(proj.blocks, lang, { animate: false });
        const creditsText = R.t(proj.credits, lang) || roleText;
        const others = state.projects.filter((p) => p.slug !== proj.slug).slice(0, 6);

        bodyHtml = `
          ${navHtml}
          <main>
            ${
              proj.status === 'draft'
                ? '<div class="pv-draft-banner">ANTEPRIMA BOZZA (status: draft)</div>'
                : ''
            }
            <section class="project-detail">
              <div class="project-detail__hero">
                <div class="project-detail__hero-image">${heroInner}</div>
              </div>
              <div class="project-detail__info">
                <div class="project-detail__info-left">
                  <h1 class="project-detail__title">${escapeHtml(R.t(proj.title, lang))}${R.renderAiBadge(proj, lang)}</h1>
                </div>
                <div class="project-detail__info-right">
                  ${subtitleHtml}
                </div>
              </div>
              <div class="project-detail__meta-row">
                <div class="project-detail__meta-left">
                  <span class="project-detail__meta-item"><span class="project__meta-label">${escapeHtml(R.t(pd.clientLabel, lang))}</span> <em>${escapeHtml(R.t(proj.client, lang))}</em></span>
                  <span class="project-detail__meta-item"><span class="project__meta-label">${escapeHtml(R.t(pd.categoryLabel, lang))}</span> <em>${escapeHtml(contextText || catNames || serviceName)}</em></span>
                </div>
                <div class="project-detail__meta-right">
                  <span class="project-detail__meta-item"><span class="project__meta-label">${escapeHtml(R.t(pd.roleLabel, lang))}</span> <em>${escapeHtml(roleText || serviceName)}</em></span>
                  <span class="project-detail__meta-item"><span class="project__meta-label">${escapeHtml(R.t(pd.yearLabel, lang))}</span> <em>${escapeHtml(proj.year)}</em></span>
                </div>
              </div>
              <div class="project-detail__gallery">
                ${blocksHtml}
              </div>
              <div class="project-detail__footer">
                <div class="project-detail__credits">
                  ${creditsText ? `<p class="project-detail__credits-label">${escapeHtml(R.t(pd.creditsLabel, lang))}</p><p>${R.renderRichText(creditsText, { linkClass: 'rich-link' })}</p>` : ''}
                </div>
                <div class="project-detail__see-more">
                  <span class="project-detail__see-more-label">${escapeHtml(R.t(pd.seeMoreLabel, lang))}</span>
                  ${renderSeeMoreLinksHtml(proj, lang, R)}
                </div>
              </div>
              <div class="project-detail__cta">
                <a href="works.html" class="project-detail__cta-link"><span class="arrow arrow--left">←</span> ${escapeHtml(R.t(pd.prev, lang))}</a>
                <a href="works.html" class="project-detail__cta-link">${escapeHtml(R.t(pd.next, lang))} <span class="arrow arrow--right">→</span></a>
              </div>
            </section>
          </main>
          ${footerHtml}
        `;
      }
    } else if (page === 'home') {
      const featuredProjects = state.projects
        .filter((p) => p.status === 'published' && p.featured)
        .sort((a, b) => (a.order || 0) - (b.order || 0));

      const clientLabel = escapeHtml(R.t(s.home && s.home.clientLabel, lang) || 'Client:');
      const serviceLabel = escapeHtml(R.t(s.home && s.home.serviceLabel, lang) || 'Service:');

      const cardsHtml = featuredProjects
        .map((p, idx) => {
          const svcLabel = getSvcLabel(p.service);
          const coverPosCss = R.sanitizeObjectPosition(p.coverPosition);
          const coverStyleAttr = coverPosCss ? ` style="${coverPosCss}"` : '';
          const hoverVideoTag = p.coverVideo
            ? `<video class="project__cover-video" src="${escapeHtml(p.coverVideo)}"${coverStyleAttr} muted loop playsinline preload="metadata"></video>${p.coverVideoAudio ? '<button type="button" class="video-audio-btn" aria-pressed="false">Audio: OFF</button>' : ''}`
            : '';
          const mediaInner = p.cover
            ? `<img src="${escapeHtml(p.cover)}" alt="${escapeHtml(R.t(p.title, lang))}"${coverStyleAttr}>${hoverVideoTag}`
            : `<div class="project__image-placeholder">${idx + 1}</div>${hoverVideoTag}`;

          return `
            <article class="project">
              <div class="project__header">
                <h2 class="project__title">${escapeHtml(R.t(p.title, lang))}${R.renderAiBadge(p, lang)}</h2>
                <div class="project__meta">
                  <span class="project__meta-item"><span class="project__meta-label">${clientLabel}</span> <em>${escapeHtml(R.t(p.client, lang))}</em></span>
                  <span class="project__meta-item"><span class="project__meta-label">${serviceLabel}</span> <em>${escapeHtml(svcLabel)}</em></span>
                </div>
              </div>
              <a href="project.html?slug=${encodeURIComponent(p.slug)}" class="project__image-link">
                <div class="project__image" data-hover="true">
                  ${mediaInner}
                </div>
              </a>
            </article>
          `;
        })
        .join('');

      bodyHtml = `
        ${navHtml}
        <main>
          <section class="hero">
            <h1 class="hero__statement">${R.renderRichText(R.t(s.home.heroStatement, lang), {
              linkClass: 'hero__word hero__word--underline',
              breaks: false,
            })}</h1>
            <div class="hero__cta">
              <a href="#projects" class="hero__cta-link">${escapeHtml(R.t(s.home.heroCta, lang))}<br><span class="arrow arrow--down">↓</span></a>
            </div>
          </section>
          <section class="projects" id="projects">
            ${cardsHtml || '<p>Nessun progetto featured pubblicato.</p>'}
            <div class="projects__more">
              <a href="works.html" class="projects__more-link"><span class="arrow arrow--right">→</span> ${escapeHtml(R.t(s.home.moreWorks, lang))} <span class="arrow arrow--left">←</span></a>
            </div>
          </section>
        </main>
        ${footerHtml}
      `;
    } else if (page === 'works') {
      const publishedProjects = state.projects
        .filter((p) => p.status === 'published')
        .sort((a, b) => (a.order || 0) - (b.order || 0));

      const filtersList = (s.works && Array.isArray(s.works.filters) ? s.works.filters : []);
      const filterPillsHtml = [
        `<button type="button" class="filter-tag filter-tag--active">${escapeHtml(R.t(s.works && s.works.allCategories, lang) || 'All')}</button>`,
        ...filtersList.map(
          (f) => `<button type="button" class="filter-tag">${escapeHtml(R.t(f.label, lang) || f.id)}</button>`
        ),
      ].join('');

      const gridItemsHtml = publishedProjects
        .map((p, idx) => {
          const coverPosCss = R.sanitizeObjectPosition(p.coverPosition);
          const coverStyleAttr = coverPosCss ? ` style="${coverPosCss}"` : '';
          const mediaInner = p.cover
            ? `<img src="${escapeHtml(p.cover)}" alt="${escapeHtml(R.t(p.title, lang))}"${coverStyleAttr} loading="lazy">`
            : `<div class="works-grid__placeholder">${idx + 1}</div>`;
          return `
            <article class="works-grid__item is-visible">
              <a href="project.html?slug=${encodeURIComponent(p.slug)}" class="works-grid__image-link">
                <div class="works-grid__image" data-hover="true">
                  ${mediaInner}
                </div>
              </a>
              <div class="works-grid__info">
                <h2 class="works-grid__title">${escapeHtml(R.t(p.title, lang))}${R.renderAiBadge(p, lang)}</h2>
                <span class="works-grid__category">${escapeHtml(getSvcLabel(p.service))}</span>
              </div>
            </article>
          `;
        })
        .join('');

      bodyHtml = `
        ${navHtml}
        <main>
          <section class="works-hero">
            <div class="works-filter">
              <div class="works-filter__row">${filterPillsHtml}</div>
            </div>
          </section>
          <section class="works-grid">
            <div class="works-grid__container">
              ${gridItemsHtml || `<p class="works-empty">${escapeHtml(R.t(s.works && s.works.emptyState, lang) || 'No projects.')}</p>`}
            </div>
            <div class="projects__more">
              <a href="contacts.html" class="projects__more-link"><span class="arrow arrow--right">→</span> ${escapeHtml(R.t(s.works && s.works.workTogether, lang) || 'Work Together')} <span class="arrow arrow--left">←</span></a>
            </div>
          </section>
        </main>
        ${footerHtml}
      `;
    } else if (page === 'about') {
      const expHtml = (s.about.experiences || [])
        .map((ex) => {
          const safe = R.sanitizeUrl(ex.url);
          const companyHtml = safe
            ? `<a href="${escapeHtml(safe.href)}"${safe.isExternal ? ' target="_blank" rel="noopener noreferrer"' : ''} class="about-table__cell about-table__cell--strong">${escapeHtml(R.t(ex.company, lang))}</a>`
            : `<span class="about-table__cell about-table__cell--strong">${escapeHtml(R.t(ex.company, lang))}</span>`;
          return `
            <div class="about-table__row">
              ${companyHtml}
              <span class="about-table__cell">${escapeHtml(R.t(ex.role, lang))}</span>
              <span class="about-table__cell about-table__cell--italic">${escapeHtml(R.t(ex.type, lang))}</span>
              <span class="about-table__cell">${escapeHtml(ex.year)}</span>
            </div>
          `;
        })
        .join('');
      const eduHtml = (s.about.education || [])
        .map(
          (ed) => `
          <div class="about-edu__item">
            <p class="about-edu__school">${escapeHtml(R.t(ed.school, lang))}</p>
            <p class="about-edu__degree">${escapeHtml(R.t(ed.degree, lang))}</p>
          </div>`
        )
        .join('');

      bodyHtml = `
        ${navHtml}
        <main class="page-about">
          <section class="about-hero">
            <h1 class="about-hero__copy">
              <span class="about-hero__text">${R.renderRichText(R.t(s.about.paragraph1, lang), {
                linkClass: 'about-hero__link',
                breaks: false,
              })}</span>
              <span class="about-hero__text">${R.renderRichText(R.t(s.about.paragraph2, lang), {
                linkClass: 'about-hero__link',
                breaks: false,
              })}</span>
            </h1>
            <div class="about-arrow">
              <a href="#experience" class="about-arrow__link"><span class="arrow arrow--down arrow--down-lg">↓</span></a>
            </div>
          </section>
          <section class="about-section about-section--experience" id="experience">
            <h2 class="about-section__heading">${escapeHtml(R.t(s.about.headings.experience, lang))}</h2>
            <div class="about-table">${expHtml}</div>
          </section>
          <section class="about-columns">
            <div class="about-section">
              <h2 class="about-section__heading">${escapeHtml(R.t(s.about.headings.education, lang))}</h2>
              <div class="about-edu">${eduHtml}</div>
            </div>
            <div class="about-section">
              <h2 class="about-section__heading">${escapeHtml(R.t(s.about.headings.language, lang))}</h2>
              <ul class="about-lang-list">${(s.about.languages || []).map((l) => `<li>${escapeHtml(R.t(l, lang))}</li>`).join('')}</ul>
            </div>
          </section>
          <div class="about-cta">
            <a href="contacts.html" class="about-cta__link"><span class="arrow arrow--down">↓</span><br>${escapeHtml(R.t(s.about.cta, lang))}</a>
          </div>
        </main>
        ${footerHtml}
      `;
    } else if (page === 'contacts') {
      const socialsHtml = (s.contacts.socials || [])
        .map((sc) => {
          const safe = R.sanitizeUrl(sc.url);
          if (!safe) return '';
          const target = safe.isExternal ? ' target="_blank" rel="noopener noreferrer"' : '';
          return `<a href="${escapeHtml(safe.href)}"${target} class="contacts-link contacts-link--underline">${escapeHtml(R.t(sc.label, lang))}</a>`;
        })
        .join('');

      bodyHtml = `
        ${navHtml}
        <main class="page-contacts">
          <section class="contacts-block">
            <div class="contacts-block__group">
              <p class="contacts-block__line">${escapeHtml(R.t(s.contacts.emailLabel, lang))} <a href="mailto:${escapeHtml(s.contacts.email)}" class="contacts-link contacts-link--underline">${escapeHtml(s.contacts.email)}</a></p>
              <p class="contacts-block__line">${escapeHtml(R.t(s.contacts.phoneLabel, lang))} <a href="tel:${escapeHtml(s.contacts.phone.replace(/\s+/g, ''))}" class="contacts-link">${escapeHtml(s.contacts.phone)}</a></p>
            </div>
            <div class="contacts-block__social">${socialsHtml}</div>
            <p class="contacts-block__credit">${R.renderRichText(R.t(s.contacts.credit, lang), { linkClass: 'rich-link' })}</p>
          </section>
        </main>
      `;
    }

    const resolvedBodyHtml = replacePendingMediaSrcInHtml(bodyHtml);

    const docHtml = `<!DOCTYPE html>
<html lang="${lang}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <base href="${escapeHtml(siteRootUrl)}">
  <link rel="stylesheet" href="css/style.css">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;700;800&display=swap" rel="stylesheet">
  <style>
    .pv-draft-banner {
      background: #fef3c7;
      color: #92400e;
      padding: 8px 14px;
      font-size: 12px;
      font-weight: 600;
      text-align: center;
      margin: 12px 24px 0;
      border-radius: 6px;
    }
  </style>
</head>
<body data-page="${escapeHtml(page)}">
  ${resolvedBodyHtml}
  <script src="js/renderer.js"><\/script>
</body>
</html>`;

    els.pvFrame.srcdoc = docHtml;
    els.pvFrame.onload = () => {
      try {
        const doc = els.pvFrame.contentDocument;
        if (!doc) return;
        doc.querySelectorAll('.project__cover-video').forEach((v) => {
          const box = v.parentElement;
          if (!box) return;
          box.addEventListener('mouseenter', () => {
            v.classList.add('is-active');
            const p = v.play();
            if (p && typeof p.catch === 'function') p.catch(() => {});
          });
          box.addEventListener('mouseleave', () => {
            v.classList.remove('is-active');
            v.pause();
            v.currentTime = 0;
          });
        });
        doc.addEventListener('click', (e) => {
          const audioBtn = e.target.closest('.video-audio-btn');
          if (audioBtn) {
            e.preventDefault();
            e.stopPropagation();
            const wrap = audioBtn.parentElement;
            const v = wrap && wrap.querySelector('video');
            if (v) {
              v.muted = !v.muted;
              audioBtn.setAttribute('aria-pressed', String(!v.muted));
              audioBtn.textContent = v.muted ? 'Audio: OFF' : 'Audio: ON';
              if (v.paused) v.play().catch(() => {});
            }
            return;
          }
          const anchor = e.target.closest('a');
          if (!anchor) return;
          const href = anchor.getAttribute('href') || '';
          if (/^https?:\/\//i.test(href) || /^(mailto:|tel:)/i.test(href)) return;
          e.preventDefault();
          if (href.startsWith('project.html?slug=')) {
            const slug = decodeURIComponent(href.split('slug=')[1].split('&')[0]);
            const idx = state.projects.findIndex((p) => p.slug === slug);
            if (idx >= 0) {
              state.selectedProjectIndex = idx;
              state.preview.page = 'project';
              syncPreviewToolbar();
              renderPreviewDocument();
            } else {
              showToast(`Anteprima: progetto "${slug}" non trovato.`, 'info');
            }
          } else if (href.startsWith('about.html')) {
            state.preview.page = 'about';
            syncPreviewToolbar();
            renderPreviewDocument();
          } else if (href.startsWith('contacts.html')) {
            state.preview.page = 'contacts';
            syncPreviewToolbar();
            renderPreviewDocument();
          } else if (href.startsWith('index.html')) {
            state.preview.page = 'home';
            syncPreviewToolbar();
            renderPreviewDocument();
          } else if (href.startsWith('works.html')) {
            state.preview.page = 'works';
            syncPreviewToolbar();
            renderPreviewDocument();
          }
        });
      } catch (_) {
        // Ignore cross-origin frame access if blocked
      }
    };
  }

  function syncPreviewToolbar() {
    els.pvPageSelect.value = state.preview.page;
    els.pvProjectSelect.innerHTML = '';
    state.projects.forEach((p, idx) => {
      els.pvProjectSelect.appendChild(
        el('option', {
          value: String(idx),
          text: `${p.title.it || p.title.en || p.slug}`,
        })
      );
    });
    els.pvProjectSelect.value = String(state.selectedProjectIndex);
    els.pvProjectSelect.hidden = state.preview.page !== 'project';

    document.querySelectorAll('[data-pv-device]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.pvDevice === state.preview.device);
    });
    document.querySelectorAll('[data-pv-lang]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.pvLang === state.preview.lang);
    });

    els.pvStage.classList.toggle('preview-stage--desktop', state.preview.device === 'desktop');
    els.pvStage.classList.toggle('preview-stage--mobile', state.preview.device === 'mobile');
  }

  function openPreview(defaultPage) {
    if (!state.site) return;
    if (defaultPage) {
      state.preview.page = defaultPage;
    } else if (state.activeTab === 'editor') {
      state.preview.page = 'project';
    } else if (state.activeTab === 'projects') {
      state.preview.page = 'works';
    } else if (state.activeTab === 'site') {
      if (state.activeSiteSection === 'about') state.preview.page = 'about';
      else if (state.activeSiteSection === 'contacts') state.preview.page = 'contacts';
      else if (state.activeSiteSection === 'taxonomy') state.preview.page = 'works';
      else state.preview.page = 'home';
    } else {
      state.preview.page = 'project';
    }

    state.preview.open = true;
    els.previewOverlay.hidden = false;
    syncPreviewToolbar();
    renderPreviewDocument();
  }

  function closePreview() {
    state.preview.open = false;
    els.previewOverlay.hidden = true;
  }

  /* ==========================================================================
   * EVENT WIRING & BOOTSTRAP
   * ========================================================================== */
  function bindEvents() {
    // Password show/hide
    els.toggleTokenVisibility.addEventListener('click', () => {
      const isPwd = els.loginToken.type === 'password';
      els.loginToken.type = isPwd ? 'text' : 'password';
      els.toggleTokenVisibility.textContent = isPwd ? 'Nascondi' : 'Mostra';
    });

    // Login form submit
    els.loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      showLoginError('');
      const owner = els.loginOwner.value.trim();
      const repo = els.loginRepo.value.trim();
      const branch = els.loginBranch.value.trim();
      const token = els.loginToken.value.trim();
      const remember = els.loginRemember.checked;

      if (!owner || !repo || !branch || !token) {
        showLoginError('Compila Username, Repo, Branch e Token GitHub.');
        return;
      }

      els.loginSubmitBtn.disabled = true;
      els.loginSubmitBtn.textContent = 'Verifica in corso...';

      try {
        await verifyAndLoadFromGithub({ owner, repo, branch, token, remember });
        writeStoredAuth(state.auth);
        openEditorShell();
        showToast(`Connesso come ${state.auth.userLogin}`, 'success');
      } catch (err) {
        showLoginError(err.message || 'Verifica GitHub fallita.');
      } finally {
        els.loginSubmitBtn.disabled = false;
        els.loginSubmitBtn.textContent = 'Verifica Token e Accedi';
      }
    });

    // Topbar actions
    els.tabButtons.forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    els.btnLogout.addEventListener('click', logoutAndClearToken);
    els.btnPublish.addEventListener('click', openPublishModal);
    els.btnPreview.addEventListener('click', () => openPreview());
    els.btnJsonMenu.addEventListener('click', openJsonModal);

    els.btnReload.addEventListener('click', async () => {
      if (state.isDirty && !window.confirm('Ricaricando da GitHub perderai le modifiche non pubblicate. Continuare?')) {
        return;
      }
      els.btnReload.disabled = true;
      try {
        await verifyAndLoadFromGithub(state.auth);
        switchTab(state.activeTab);
        showToast('Dati ricaricati da GitHub.', 'success');
      } catch (err) {
        showToast(err.message || 'Errore ricaricamento.', 'error');
      } finally {
        els.btnReload.disabled = false;
      }
    });

    // Link Popover controls
    els.lpClose.addEventListener('click', closeLinkPopover);
    els.lpCancel.addEventListener('click', closeLinkPopover);
    els.lpApply.addEventListener('click', applyLinkPopover);
    els.lpRemove.addEventListener('click', removeLinkPopover);

    els.lpType.addEventListener('change', () => {
      populateLinkTargets(els.lpType.value, null);
    });
    els.lpTargetSelect.addEventListener('change', () => {
      els.lpUrl.value = els.lpTargetSelect.value;
    });
    els.lpCustomInput.addEventListener('input', () => {
      let val = els.lpCustomInput.value.trim();
      if (val && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val) && !val.startsWith('mailto:')) {
        val = `mailto:${val}`;
      }
      els.lpUrl.value = val;
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (!els.linkPopover.hidden) closeLinkPopover();
        else if (!els.jsonModal.hidden) closeJsonModal();
        else if (!els.publishModal.hidden) closePublishModal();
        else if (!els.previewOverlay.hidden) closePreview();
      }
    });

    // JSON modal
    els.jsonModalClose.addEventListener('click', closeJsonModal);
    els.jsonModal.addEventListener('click', (e) => {
      if (e.target === els.jsonModal) closeJsonModal();
    });
    els.btnExportSite.addEventListener('click', () => {
      if (state.site) downloadJsonFile('site.json', state.site);
    });
    els.btnExportProjects.addEventListener('click', () => {
      sortProjectsByOrder();
      downloadJsonFile('projects.json', state.projects);
    });
    els.btnExportBundle.addEventListener('click', () => {
      sortProjectsByOrder();
      downloadJsonFile('portfolio-backup.json', {
        exportedAt: new Date().toISOString(),
        site: state.site,
        projects: state.projects,
      });
    });
    els.jsonImportInput.addEventListener('change', () => {
      const f = els.jsonImportInput.files && els.jsonImportInput.files[0];
      if (f) handleJsonImportFile(f);
      els.jsonImportInput.value = '';
    });

    // Publish modal
    els.publishModalClose.addEventListener('click', closePublishModal);
    els.publishCancelBtn.addEventListener('click', closePublishModal);
    els.publishConfirmBtn.addEventListener('click', executePublishToGithub);

    // Live Preview controls
    els.pvCloseBtn.addEventListener('click', closePreview);
    els.pvRefreshBtn.addEventListener('click', renderPreviewDocument);
    els.pvPageSelect.addEventListener('change', () => {
      state.preview.page = els.pvPageSelect.value;
      syncPreviewToolbar();
      renderPreviewDocument();
    });
    els.pvProjectSelect.addEventListener('change', () => {
      state.selectedProjectIndex = parseInt(els.pvProjectSelect.value, 10) || 0;
      renderPreviewDocument();
    });
    document.querySelectorAll('[data-pv-device]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.preview.device = btn.dataset.pvDevice;
        syncPreviewToolbar();
      });
    });
    document.querySelectorAll('[data-pv-lang]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.preview.lang = btn.dataset.pvLang;
        syncPreviewToolbar();
        renderPreviewDocument();
      });
    });

    // Unsaved changes guard
    window.addEventListener('beforeunload', (e) => {
      if (state.isDirty || getReferencedPendingAssets().length > 0) {
        e.preventDefault();
        e.returnValue = '';
      }
    });
  }

  async function init() {
    bindEvents();

    const stored = readStoredAuth();
    if (stored && stored.token) {
      els.loginOwner.value = stored.owner || 'francescobertolo03-dev';
      els.loginRepo.value = stored.repo || 'Prova-portfolio-1';
      els.loginBranch.value = stored.branch || 'main';
      els.loginToken.value = stored.token;
      els.loginRemember.checked = Boolean(stored.remember);

      els.loginSubmitBtn.disabled = true;
      els.loginSubmitBtn.textContent = 'Verifica sessione in corso...';
      try {
        await verifyAndLoadFromGithub({
          owner: els.loginOwner.value,
          repo: els.loginRepo.value,
          branch: els.loginBranch.value,
          token: stored.token,
          remember: stored.remember,
        });
        openEditorShell();
      } catch (err) {
        clearStoredAuth();
        els.loginToken.value = '';
        showLoginError(`Sessione precedente non valida: ${err.message}`);
      } finally {
        els.loginSubmitBtn.disabled = false;
        els.loginSubmitBtn.textContent = 'Verifica Token e Accedi';
      }
    }
  }

  init();
})();
