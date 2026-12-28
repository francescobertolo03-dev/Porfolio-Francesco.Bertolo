/**
 * Francesco Bertolo — Portfolio Modular Renderer
 * Reusable in the public site and future /admin live preview.
 */
(function (global) {
  'use strict';

  const ALLOWED_WIDTHS = new Set(['full-bleed', 'wide', 'narrow']);
  const ALLOWED_RATIOS = new Set(['50-50', '40-60', '60-40', '30-70']);
  const ALLOWED_SPACINGS = new Set(['none', 'small', 'medium', 'large']);
  const ALLOWED_ALIGNS = new Set(['left', 'center', 'right']);
  const ALLOWED_ASPECTS = new Set(['auto', '16-9', '4-3', '1-1', '4-5', '7-8', '9-16']);

  function escapeHtml(str) {
    if (str == null) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function sanitizeUrl(rawUrl) {
    if (typeof rawUrl !== 'string') return null;
    const trimmed = rawUrl.trim();
    if (!trimmed) return null;

    // Strip control chars and whitespace before checking scheme
    const normalized = trimmed.replace(/[\u0000-\u0020]+/g, '').toLowerCase();
    if (
      normalized.startsWith('javascript:') ||
      normalized.startsWith('data:') ||
      normalized.startsWith('vbscript:')
    ) {
      return null;
    }

    const isHttp = /^https?:\/\//i.test(trimmed);
    const isContact = /^(mailto:|tel:)/i.test(trimmed);
    const isRelative =
      trimmed.startsWith('./') ||
      trimmed.startsWith('../') ||
      trimmed.startsWith('/') ||
      trimmed.startsWith('#') ||
      !/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed);

    if (!isHttp && !isContact && !isRelative) {
      return null;
    }

    let normalizedHref = trimmed;
    if (/^\/(assets|img|data)\//i.test(normalizedHref)) {
      normalizedHref = '.' + normalizedHref;
    } else if (/^\.\.\/(assets|img|data)\//i.test(normalizedHref)) {
      normalizedHref = './' + normalizedHref.slice(3);
    } else if (/^(assets|img)\//i.test(normalizedHref)) {
      normalizedHref = './' + normalizedHref;
    }

    return {
      href: normalizedHref,
      isExternal: isHttp,
    };
  }

  /**
   * Resolve a bilingual value { it, en } with fallback to the other language.
   */
  function t(value, lang) {
    if (value == null) return '';
    if (typeof value === 'string' || typeof value === 'number') {
      return String(value);
    }
    if (typeof value === 'object') {
      const targetLang = lang === 'it' ? 'it' : 'en';
      const fallbackLang = targetLang === 'it' ? 'en' : 'it';
      const primary = typeof value[targetLang] === 'string' ? value[targetLang].trim() : '';
      if (primary) return value[targetLang];
      const fallback = typeof value[fallbackLang] === 'string' ? value[fallbackLang].trim() : '';
      return fallback ? value[fallbackLang] : '';
    }
    return '';
  }

  /**
   * Safely render rich text with inline [label](url) links.
   * Escapes HTML and blocks javascript:/data:/vbscript: URLs.
   */
  function renderRichText(str, options) {
    if (str == null) return '';
    const opts = options || {};
    const linkClass = opts.linkClass ? String(opts.linkClass) : 'rich-link';
    const allowBreaks = opts.breaks !== false;
    const input = String(str);
    const pattern = /\[([^\]]+)\]\(([^)]+)\)/g;

    let result = '';
    let lastIndex = 0;
    let match;

    while ((match = pattern.exec(input)) !== null) {
      const plainChunk = escapeHtml(input.slice(lastIndex, match.index));
      result += allowBreaks ? plainChunk.replace(/\n/g, '<br>') : plainChunk;

      const linkText = escapeHtml(match[1]);
      const safe = sanitizeUrl(match[2]);
      if (safe) {
        const targetAttr = safe.isExternal ? ' target="_blank" rel="noopener noreferrer"' : '';
        const classAttr = linkClass ? ` class="${escapeHtml(linkClass)}"` : '';
        result += `<a href="${escapeHtml(safe.href)}"${classAttr}${targetAttr}>${linkText}</a>`;
      } else {
        result += linkText;
      }

      lastIndex = pattern.lastIndex;
    }

    const tail = escapeHtml(input.slice(lastIndex));
    result += allowBreaks ? tail.replace(/\n/g, '<br>') : tail;
    return result;
  }

  function buildBlockClasses(baseClass, layout, extraClasses) {
    const cfg = layout || {};
    const width = ALLOWED_WIDTHS.has(cfg.width) ? cfg.width : 'wide';
    const spacing = ALLOWED_SPACINGS.has(cfg.spacing) ? cfg.spacing : 'medium';
    const textAlign = ALLOWED_ALIGNS.has(cfg.textAlign) ? cfg.textAlign : 'left';
    const aspectRatio = ALLOWED_ASPECTS.has(cfg.aspectRatio) ? cfg.aspectRatio : 'auto';

    const classes = [
      'project-block',
      baseClass,
      `block--width-${width}`,
      `block--spacing-${spacing}`,
      `block--align-${textAlign}`,
      `block--aspect-${aspectRatio}`,
    ];

    if (Array.isArray(extraClasses)) {
      extraClasses.forEach((cls) => {
        if (cls) classes.push(cls);
      });
    }

    return classes.join(' ');
  }

  function sanitizeObjectPosition(rawPos) {
    if (typeof rawPos !== 'string') return '';
    const match = rawPos.trim().match(/^(\d{1,3}(?:\.\d+)?)\s*%\s+(\d{1,3}(?:\.\d+)?)\s*%$/);
    if (!match) return '';
    const x = Math.max(0, Math.min(100, parseFloat(match[1])));
    const y = Math.max(0, Math.min(100, parseFloat(match[2])));
    if (x === 50 && y === 50) return '';
    return `object-position: ${x}% ${y}%;`;
  }

  function getEmbedVideoUrl(rawUrl) {
    if (typeof rawUrl !== 'string') return null;
    const trimmed = rawUrl.trim();
    if (!trimmed) return null;
    const ytMatch = trimmed.match(
      /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/i
    );
    if (ytMatch) {
      return `https://www.youtube-nocookie.com/embed/${ytMatch[1]}`;
    }
    const vimeoMatch = trimmed.match(/(?:vimeo\.com\/(?:video\/)?|player\.vimeo\.com\/video\/)(\d{4,})/i);
    if (vimeoMatch) {
      return `https://player.vimeo.com/video/${vimeoMatch[1]}`;
    }
    return null;
  }

  function isVideoFileUrl(rawUrl) {
    if (typeof rawUrl !== 'string') return false;
    const clean = rawUrl.trim().split('#')[0].split('?')[0];
    return /\.(mp4|webm|mov|m4v|ogv)$/i.test(clean);
  }

  function renderVideoElement(item, lang, extraClass) {
    const src = item && typeof item.src === 'string' ? item.src.trim() : '';
    const embedUrl = getEmbedVideoUrl(src);
    const alt = escapeHtml(t(item && item.alt, lang));
    const itemAspect =
      item && typeof item.aspectRatio === 'string' && ALLOWED_ASPECTS.has(item.aspectRatio)
        ? ` media--aspect-${item.aspectRatio}`
        : '';
    const extraCls = extraClass ? ` ${extraClass}` : '';
    if (embedUrl) {
      return `<div class="project-block__media project-block__media--embed${extraCls}${itemAspect}"><iframe src="${escapeHtml(embedUrl)}" title="${alt || 'Video'}" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen loading="lazy"></iframe></div>`;
    }
    const safeMedia = src ? sanitizeUrl(src) : null;
    if (!safeMedia) {
      return `<div class="project-block__media${extraCls}${itemAspect}"><div class="project-detail__gallery-placeholder"></div></div>`;
    }
    const posterRaw = item && typeof item.poster === 'string' ? item.poster.trim() : '';
    const safePoster = posterRaw ? sanitizeUrl(posterRaw) : null;
    const posterAttr = safePoster ? ` poster="${escapeHtml(safePoster.href)}"` : '';
    const autoplay = item.autoplay !== false;
    const loop = item.loop !== false;
    const wantAudio = item.muted === false;
    const showAudioBtn = wantAudio || Boolean(item.audioToggle);
    const startMuted = wantAudio ? autoplay : true;
    const controls = Boolean(item.controls);
    const attrs = [
      autoplay ? 'autoplay' : '',
      loop ? 'loop' : '',
      startMuted ? 'muted' : '',
      controls ? 'controls' : '',
      'playsinline',
      'preload="metadata"',
    ]
      .filter(Boolean)
      .join(' ');
    const posCss = sanitizeObjectPosition(item && item.position);
    const styleAttr = posCss ? ` style="${posCss}"` : '';
    const audioBtnHtml = showAudioBtn
      ? `<button type="button" class="video-audio-btn" aria-pressed="${startMuted ? 'false' : 'true'}">${startMuted ? 'Audio: OFF' : 'Audio: ON'}</button>`
      : '';
    return `<div class="project-block__media${extraCls}${itemAspect}${showAudioBtn ? ' video-audio-wrap' : ''}"><video src="${escapeHtml(safeMedia.href)}"${posterAttr}${styleAttr} ${attrs}${wantAudio ? ' data-audio="true"' : ''} aria-label="${alt}"></video>${audioBtnHtml}</div>`;
  }

  function renderMediaFrame(item, lang) {
    const src = item && typeof item.src === 'string' ? item.src.trim() : '';
    const safeMedia = src ? sanitizeUrl(src) : null;
    const alt = escapeHtml(t(item && item.alt, lang));
    const captionRaw = t(item && item.caption, lang);
    const captionHtml = captionRaw
      ? `<figcaption class="project-block__caption">${renderRichText(captionRaw, { linkClass: 'rich-link' })}</figcaption>`
      : '';

    let mediaEl;
    if (getEmbedVideoUrl(src) || isVideoFileUrl(src)) {
      mediaEl = renderVideoElement(item, lang);
    } else {
      const posCss = sanitizeObjectPosition(item && item.position);
      const styleAttr = posCss ? ` style="${posCss}"` : '';
      const itemAspect =
        item && typeof item.aspectRatio === 'string' && ALLOWED_ASPECTS.has(item.aspectRatio)
          ? ` media--aspect-${item.aspectRatio}`
          : '';
      mediaEl = safeMedia
        ? `<div class="project-block__media${itemAspect}"><img src="${escapeHtml(safeMedia.href)}" alt="${alt}"${styleAttr} loading="lazy" onerror="this.style.display='none'"></div>`
        : `<div class="project-block__media${itemAspect}"><div class="project-detail__gallery-placeholder"></div></div>`;
    }

    return `<figure class="project-block__figure">${mediaEl}${captionHtml}</figure>`;
  }

  function renderBlock(block, lang, options) {
    if (!block || typeof block !== 'object') return '';
    const animateAttr = options && options.animate === false ? '' : ' data-anim="fade-up"';
    const layout = block.layout || {};

    switch (block.type) {
      case 'text': {
        const label = t(block.label, lang);
        const text = t(block.text, lang);
        const cls = buildBlockClasses('project-block--text', layout);
        const labelHtml = label
          ? `<div class="project-detail__desc-left"><span class="project-detail__desc-label">${escapeHtml(label)}</span></div>`
          : '';
        const bodyHtml = `<div class="project-detail__desc-right"><p>${renderRichText(text, { linkClass: 'rich-link' })}</p></div>`;
        return `<div class="${cls}"${animateAttr}><div class="project-detail__desc-block project-block__text-inner">${labelHtml}${bodyHtml}</div></div>`;
      }

      case 'image-single': {
        const cls = buildBlockClasses('project-block--image-single', layout);
        return `<div class="${cls}"${animateAttr}>${renderMediaFrame(block, lang)}</div>`;
      }

      case 'image-grid': {
        const colsRaw = parseInt(block.columns, 10);
        const cols = colsRaw >= 2 && colsRaw <= 4 ? colsRaw : 2;
        const items = Array.isArray(block.items) ? block.items : [];
        const extra = [`block--cols-${cols}`];
        if (layout.gridAlign === 'center' || layout.gridAlign === 'right') {
          extra.push(`block--grid-align-${layout.gridAlign}`);
        }
        const cls = buildBlockClasses('project-block--image-grid', layout, extra);
        const frames = items.map((item) => renderMediaFrame(item, lang)).join('');
        return `<div class="${cls}"${animateAttr}><div class="project-block__grid">${frames}</div></div>`;
      }

      case 'special':
      case 'image-asymmetric': {
        const items = Array.isArray(block.items) ? block.items : [];
        const cls = buildBlockClasses('project-block--special', layout);
        const renderSlot = (item, extraClass) => {
          const src = item && typeof item.src === 'string' ? item.src.trim() : '';
          const safeMedia = src ? sanitizeUrl(src) : null;
          const alt = escapeHtml(t(item && item.alt, lang));
          const embedUrl = getEmbedVideoUrl(src);
          const posCss = sanitizeObjectPosition(item && item.position);
          const styleAttr = posCss ? ` style="${posCss}"` : '';
          const itemAspect =
            item && typeof item.aspectRatio === 'string' && ALLOWED_ASPECTS.has(item.aspectRatio)
              ? ` media--aspect-${item.aspectRatio}`
              : '';
          if (embedUrl || (safeMedia && isVideoFileUrl(src))) {
            return renderVideoElement(item, lang, extraClass);
          }
          if (safeMedia) {
            return `<div class="project-block__media ${extraClass}${itemAspect}"><img src="${escapeHtml(safeMedia.href)}" alt="${alt}"${styleAttr} loading="lazy" onerror="this.style.display='none'"></div>`;
          }
          return `<div class="project-detail__gallery-placeholder ${extraClass}${itemAspect}"></div>`;
        };
        return `<div class="${cls}"${animateAttr}>
          <div class="project-detail__gallery-special project-block__special-inner">
            <div class="project-detail__gallery-col">
              ${renderSlot(items[0], 'project-detail__gallery-placeholder--half')}
              ${renderSlot(items[1], 'project-detail__gallery-placeholder--half')}
            </div>
            ${renderSlot(items[2], 'project-detail__gallery-placeholder--tall')}
          </div>
        </div>`;
      }

      case 'split': {
        const ratio = ALLOWED_RATIOS.has(layout.ratio) ? layout.ratio : '50-50';
        const extra = [`block--ratio-${ratio}`];
        if (layout.reverse) extra.push('block--reverse');
        const cls = buildBlockClasses('project-block--split', layout, extra);
        const label = t(block.label, lang);
        const text = t(block.text, lang);
        const labelHtml = label ? `<h3 class="project-block__split-label">${escapeHtml(label)}</h3>` : '';
        const textHtml = `<p class="project-block__split-text">${renderRichText(text, { linkClass: 'rich-link' })}</p>`;

        return `<div class="${cls}"${animateAttr}>
          <div class="project-block__split-inner">
            <div class="project-block__split-media">${renderMediaFrame(block, lang)}</div>
            <div class="project-block__split-content">${labelHtml}${textHtml}</div>
          </div>
        </div>`;
      }

      case 'video': {
        const cls = buildBlockClasses('project-block--video', layout);
        const captionRaw = t(block.caption, lang);
        const captionHtml = captionRaw
          ? `<figcaption class="project-block__caption">${renderRichText(captionRaw, { linkClass: 'rich-link' })}</figcaption>`
          : '';
        return `<div class="${cls}"${animateAttr}><figure class="project-block__figure">${renderVideoElement(block, lang)}${captionHtml}</figure></div>`;
      }

      case 'spacer': {
        const spacing = ALLOWED_SPACINGS.has(layout.spacing) ? layout.spacing : 'medium';
        return `<div class="project-block project-block--spacer block--spacing-${spacing}" aria-hidden="true"></div>`;
      }

      default:
        return '';
    }
  }

  function renderAiBadge(project, lang) {
    if (!project || !project.aiUsed) return '';
    const isIt = lang === 'it';
    const note = t(project.aiNote, lang) || (isIt
      ? 'Progetto realizzato con il supporto di strumenti di intelligenza artificiale.'
      : 'Project developed with the support of AI tools.');
    const projTitle = t(project.title, lang) || '';
    const aria = isIt ? 'Mostra dettagli utilizzo AI' : 'Show AI usage details';
    return `<button type="button" class="project-ai-badge" data-ai-note="${escapeHtml(note)}" data-ai-title="${escapeHtml(projTitle)}" aria-label="${escapeHtml(aria)}" aria-expanded="false">AI</button>`;
  }

  function renderProjectBlocks(blocks, lang, options) {
    if (!Array.isArray(blocks) || !blocks.length) return '';
    return blocks.map((block) => renderBlock(block, lang, options)).join('');
  }

  global.PortfolioRenderer = {
    escapeHtml: escapeHtml,
    sanitizeUrl: sanitizeUrl,
    sanitizeObjectPosition: sanitizeObjectPosition,
    t: t,
    renderRichText: renderRichText,
    renderAiBadge: renderAiBadge,
    renderBlock: renderBlock,
    renderProjectBlocks: renderProjectBlocks,
  };
})(window);
