/**
 * Francesco Bertolo — Portfolio
 * JSON-driven, bilingual (IT/EN) portfolio with modular blocks, live filtering, and stable animations.
 */

(function () {
  'use strict';

  const R = window.PortfolioRenderer;
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const state = {
    lang: 'en',
    site: null,
    projects: [],
    worksFilter: {
      selected: new Set(),
    },
    scrollObserver: null,
    mobileMenuBound: false,
    navbarScrollBound: false,
    worksControlsBound: false,
  };

  function t(val) {
    return R ? R.t(val, state.lang) : (typeof val === 'string' ? val : '');
  }

  function esc(str) {
    return R ? R.escapeHtml(str) : String(str || '');
  }

  function sanitizeMediaUrl(src) {
    if (!src || !R) return '';
    const safe = R.sanitizeUrl(src);
    return safe ? safe.href : '';
  }

  function getPublishedProjects() {
    return state.projects
      .filter((p) => p && p.status === 'published')
      .slice()
      .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));
  }

  function getCategoryLabel(catId) {
    const list = (state.site && state.site.categories) || [];
    const found = list.find((c) => c.id === catId);
    return found ? t(found.label) : catId;
  }

  function getServiceLabel(serviceId) {
    const services = (state.site && state.site.services) || [];
    const filters = (state.site && state.site.works && state.site.works.filters) || [];
    const found = services.find((s) => s.id === serviceId) || filters.find((f) => f.id === serviceId);
    return found ? t(found.label) : serviceId;
  }

  /* ----------------------------------------
     1. Scroll Reveal Animations (Stable)
     ---------------------------------------- */
  function initScrollAnimations() {
    const animatedEls = document.querySelectorAll('[data-anim="fade-up"]');
    if (!animatedEls.length) return;

    if (prefersReducedMotion || !('IntersectionObserver' in window)) {
      animatedEls.forEach((el) => el.classList.add('is-visible'));
      return;
    }

    if (state.scrollObserver) {
      state.scrollObserver.disconnect();
    }

    state.scrollObserver = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const el = entry.target;
          const delay = parseInt(el.dataset.delay || '0', 10);
          if (delay > 0) {
            el.style.setProperty('--anim-delay', `${delay}ms`);
          }
          el.classList.add('is-visible');
          obs.unobserve(el);
        });
      },
      { threshold: 0.01, rootMargin: '0px' }
    );

    animatedEls.forEach((el) => {
      if (el.classList.contains('is-visible')) return;
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.98) {
        const delay = parseInt(el.dataset.delay || '0', 10);
        if (delay > 0) {
          el.style.setProperty('--anim-delay', `${delay}ms`);
        }
        requestAnimationFrame(() => el.classList.add('is-visible'));
      } else {
        state.scrollObserver.observe(el);
      }
    });
  }

  /* ----------------------------------------
     2. Mobile Menu Toggle
     ---------------------------------------- */
  function getMenuLabel(isOpen) {
    if (state.site && state.site.nav) {
      return isOpen ? t(state.site.nav.closeMenuAria) : t(state.site.nav.openMenuAria);
    }
    if (state.lang === 'it') {
      return isOpen ? 'Chiudi menu' : 'Apri menu';
    }
    return isOpen ? 'Close menu' : 'Open menu';
  }

  function initMobileMenu() {
    if (state.mobileMenuBound) return;
    const navToggle = document.getElementById('navToggle');
    const mobileMenu = document.getElementById('mobileMenu');
    if (!navToggle || !mobileMenu) return;

    state.mobileMenuBound = true;
    const menuLinks = mobileMenu.querySelectorAll('.mobile-menu__link');

    function setMenuOpen(isOpen) {
      mobileMenu.classList.toggle('is-open', isOpen);
      navToggle.setAttribute('aria-expanded', String(isOpen));
      navToggle.setAttribute('aria-label', getMenuLabel(isOpen));
      const openText = state.site && state.site.nav ? t(state.site.nav.menu) : 'menu';
      const closeText = state.site && state.site.nav ? t(state.site.nav.close) : 'close';
      navToggle.textContent = isOpen ? closeText : openText;
      document.body.style.overflow = isOpen ? 'hidden' : '';
    }

    navToggle.addEventListener('click', () => {
      const isOpen = mobileMenu.classList.contains('is-open');
      setMenuOpen(!isOpen);
    });

    menuLinks.forEach((link) => {
      link.addEventListener('click', () => setMenuOpen(false));
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && mobileMenu.classList.contains('is-open')) {
        setMenuOpen(false);
        navToggle.focus();
      }
    });

    window.addEventListener('resize', () => {
      if (window.innerWidth > 767 && mobileMenu.classList.contains('is-open')) {
        setMenuOpen(false);
      }
    });
  }

  /* ----------------------------------------
     3. Hover Preview Slideshow
     ---------------------------------------- */
  function initHoverSlideshow() {
    const hoverContainers = document.querySelectorAll(
      '.project__image[data-hover="true"], .works-grid__image[data-hover="true"], .project-detail__hero-image[data-hover="true"]'
    );
    if (!hoverContainers.length) return;

    if (prefersReducedMotion) return;
    const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

    let mobileObserver = null;
    const visibleRatios = new Map();
    let activeMobileContainer = null;

    if (!canHover && 'IntersectionObserver' in window) {
      mobileObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting && entry.intersectionRatio >= 0.25) {
              visibleRatios.set(entry.target, entry.intersectionRatio);
            } else {
              visibleRatios.delete(entry.target);
            }
          });

          let bestContainer = null;
          let bestRatio = 0;
          visibleRatios.forEach((ratio, target) => {
            if (ratio > bestRatio) {
              bestRatio = ratio;
              bestContainer = target;
            }
          });

          if (bestContainer !== activeMobileContainer) {
            if (activeMobileContainer && activeMobileContainer._mobileSlideCtrl) {
              activeMobileContainer._mobileSlideCtrl.stop();
            }
            activeMobileContainer = bestContainer;
            if (activeMobileContainer && activeMobileContainer._mobileSlideCtrl) {
              activeMobileContainer._mobileSlideCtrl.start();
            }
          }
        },
        { threshold: [0, 0.25, 0.5, 0.75, 1] }
      );
    }

    hoverContainers.forEach((container) => {
      if (container.dataset.hoverBound === 'true') return;
      container.dataset.hoverBound = 'true';

      let slides = container.querySelectorAll('.project__slide');
      const coverVideo = container.querySelector('.project__cover-video');

      if (coverVideo) {
        const startVideo = () => {
          coverVideo.classList.add('is-active');
          if (coverVideo.dataset.audio === 'true' && coverVideo.dataset.userMuted !== 'true') {
            coverVideo.muted = false;
          }
          const playPromise = coverVideo.play();
          if (playPromise && typeof playPromise.catch === 'function') {
            playPromise.catch(() => {
              coverVideo.muted = true;
              const btn = container.querySelector('.video-audio-btn');
              if (btn) {
                btn.textContent = 'Audio: OFF';
                btn.setAttribute('aria-pressed', 'false');
              }
              coverVideo.play().catch(() => {});
            });
          }
        };
        const stopVideo = () => {
          coverVideo.classList.remove('is-active');
          coverVideo.pause();
          coverVideo.currentTime = 0;
        };

        if (canHover) {
          container.addEventListener('mouseenter', startVideo);
          container.addEventListener('mouseleave', stopVideo);
        } else if (mobileObserver) {
          container._mobileSlideCtrl = { start: startVideo, stop: stopVideo };
          mobileObserver.observe(container);
        } else {
          startVideo();
        }
        return;
      }

      if (!slides.length && !container.querySelector('img')) {
        const baseLabel =
          container.querySelector('.project__image-placeholder, .works-grid__placeholder, .project-detail__hero-placeholder')?.textContent?.trim() || '1';
        const frag = document.createDocumentFragment();
        for (let i = 1; i <= 4; i += 1) {
          const slide = document.createElement('div');
          slide.className = `project__slide project__slide--${i}${i === 1 ? ' is-active' : ''}`;
          slide.textContent = i === 1 ? baseLabel : String(i);
          frag.appendChild(slide);
        }
        container.appendChild(frag);
        slides = container.querySelectorAll('.project__slide');
      }

      if (!slides.length) return;

      let index = 0;
      let timer = null;
      let startDelay = null;

      function showSlide(nextIdx) {
        slides[index].classList.remove('is-active');
        index = nextIdx % slides.length;
        slides[index].classList.add('is-active');
      }

      if (canHover) {
        container.addEventListener('mouseenter', () => {
          clearTimeout(startDelay);
          clearInterval(timer);
          startDelay = setTimeout(() => {
            showSlide(1);
            timer = setInterval(() => {
              showSlide(index + 1);
            }, 750);
          }, 220);
        });

        container.addEventListener('mouseleave', () => {
          clearTimeout(startDelay);
          clearInterval(timer);
          showSlide(0);
        });
      } else {
        const startAuto = () => {
          if (timer) return;
          timer = setInterval(() => {
            showSlide(index + 1);
          }, 1000);
        };
        const stopAuto = () => {
          clearInterval(timer);
          timer = null;
          showSlide(0);
        };

        if (mobileObserver) {
          container._mobileSlideCtrl = { start: startAuto, stop: stopAuto };
          mobileObserver.observe(container);
        } else {
          startAuto();
        }
      }
    });
  }

  /* ----------------------------------------
     4. Hide Navbar on Scroll Down
     ---------------------------------------- */
  function initNavbarScroll() {
    if (state.navbarScrollBound) return;
    const navbar = document.getElementById('navbar');
    const mobileMenu = document.getElementById('mobileMenu');
    if (!navbar) return;

    state.navbarScrollBound = true;
    let lastY = Math.max(window.scrollY || window.pageYOffset || 0, 0);
    let ticking = false;

    function updateNavbar() {
      const currentY = Math.max(window.scrollY || window.pageYOffset || 0, 0);
      const isMenuOpen = mobileMenu && mobileMenu.classList.contains('is-open');

      if (isMenuOpen || currentY <= 10) {
        navbar.classList.remove('navbar--hidden');
        lastY = currentY;
        ticking = false;
        return;
      }

      const delta = currentY - lastY;
      if (Math.abs(delta) > 6) {
        if (delta > 0 && currentY > 70) {
          navbar.classList.add('navbar--hidden');
        } else if (delta < 0) {
          navbar.classList.remove('navbar--hidden');
        }
        lastY = currentY;
      }

      ticking = false;
    }

    window.addEventListener(
      'scroll',
      () => {
        if (!ticking) {
          requestAnimationFrame(updateNavbar);
          ticking = true;
        }
      },
      { passive: true }
    );
  }

  /* ----------------------------------------
     5. Shared Chrome (Nav, Footer, SEO)
     ---------------------------------------- */
  function renderSharedChrome() {
    const site = state.site;
    if (!site) return;

    const logo = document.getElementById('siteLogo');
    if (logo && site.brandName) {
      logo.textContent = site.brandName;
    }

    const faviconHref = sanitizeMediaUrl(site.favicon);
    if (faviconHref) {
      document
        .querySelectorAll('link[rel="icon"], link[rel="apple-touch-icon"]')
        .forEach((linkEl) => {
          linkEl.setAttribute('href', faviconHref);
        });
    }

    document.querySelectorAll('[data-nav]').forEach((el) => {
      const key = el.dataset.nav;
      if (site.nav && site.nav[key]) {
        el.textContent = t(site.nav[key]);
      }
    });

    const navToggle = document.getElementById('navToggle');
    const mobileMenu = document.getElementById('mobileMenu');
    if (navToggle && mobileMenu && site.nav) {
      const isOpen = mobileMenu.classList.contains('is-open');
      navToggle.textContent = isOpen ? t(site.nav.close) : t(site.nav.menu);
      navToggle.setAttribute('aria-label', getMenuLabel(isOpen));
    }

    const footerEl = document.getElementById('siteFooter');
    if (footerEl && site.footer && Array.isArray(site.footer.links)) {
      footerEl.innerHTML = site.footer.links
        .map((item) => {
          const safe = R.sanitizeUrl(item.url);
          if (!safe) return '';
          const targetAttr = safe.isExternal ? ' target="_blank" rel="noopener noreferrer"' : '';
          return `<a href="${esc(safe.href)}"${targetAttr} class="site-footer__link">${esc(t(item.label))}</a>`;
        })
        .join('');
    }

    // Update page <title> and <meta name="description"> for non-project pages
    const page = document.body.dataset.page;
    const descMeta = document.querySelector('meta[name="description"]');
    if (site.seo) {
      if (page === 'home') {
        document.title = t(site.seo.homeTitle);
        if (descMeta) descMeta.setAttribute('content', t(site.seo.homeDescription));
      } else if (page === 'works') {
        document.title = t(site.seo.worksTitle);
        if (descMeta) descMeta.setAttribute('content', t(site.seo.worksDescription));
      } else if (page === 'about') {
        document.title = t(site.seo.aboutTitle);
        if (descMeta) descMeta.setAttribute('content', t(site.seo.aboutDescription));
      } else if (page === 'contacts') {
        document.title = t(site.seo.contactsTitle);
        if (descMeta) descMeta.setAttribute('content', t(site.seo.contactsDescription));
      }
    }
  }

  /* ----------------------------------------
     6. Media Helper (Cover + Hover Slides)
     ---------------------------------------- */
  function renderCardMedia(project, indexNumber, placeholderClass) {
    const coverSrc = sanitizeMediaUrl(project.cover);
    const coverVideoSrc = sanitizeMediaUrl(project.coverVideo);
    const slides = Array.isArray(project.hoverSlides)
      ? project.hoverSlides.map(sanitizeMediaUrl).filter(Boolean)
      : [];

    const wantAudio = Boolean(project.coverVideoAudio);
    const coverPosCss = R.sanitizeObjectPosition(project.coverPosition);
    const coverStyleAttr = coverPosCss ? ` style="${coverPosCss}"` : '';
    const videoHtml = coverVideoSrc
      ? `<video class="project__cover-video" src="${esc(coverVideoSrc)}"${coverStyleAttr} muted loop playsinline preload="metadata"${wantAudio ? ' data-audio="true"' : ''}></video>${wantAudio ? '<button type="button" class="video-audio-btn" aria-pressed="false">Audio: OFF</button>' : ''}`
      : '';

    if (coverSrc) {
      const altText = esc(t(project.title));
      const slidesHtml = !coverVideoSrc && slides.length
        ? [coverSrc, ...slides]
            .map(
              (src, idx) =>
                `<div class="project__slide${idx === 0 ? ' is-active' : ''}"><img src="${esc(src)}" alt="${altText}"${coverStyleAttr} loading="lazy" onerror="this.style.display='none'"></div>`
            )
            .join('')
        : '';
      return `<img src="${esc(coverSrc)}" alt="${altText}"${coverStyleAttr} loading="lazy" onerror="this.style.display='none'">${slidesHtml}${videoHtml}`;
    }

    return `<div class="${placeholderClass}">${indexNumber}</div>${videoHtml}`;
  }

  function isVideoAssetUrl(url) {
    if (typeof url !== 'string') return false;
    const clean = url.trim().split('#')[0].split('?')[0];
    return /\.(mp4|webm|mov|m4v|ogv)$/i.test(clean);
  }

  function renderStaticCoverMedia(project, indexNumber, placeholderClass) {
    const coverSrc = sanitizeMediaUrl(project.cover);
    const coverPosCss = R.sanitizeObjectPosition(project.coverPosition);
    const coverStyleAttr = coverPosCss ? ` style="${coverPosCss}"` : '';
    if (coverSrc) {
      return `<img src="${esc(coverSrc)}" alt="${esc(t(project.title))}"${coverStyleAttr} loading="lazy" onerror="this.style.display='none'">`;
    }
    return `<div class="${placeholderClass}">${indexNumber}</div>`;
  }

  function renderProjectHeroMedia(project, indexNumber, placeholderClass) {
    const heroSrc = sanitizeMediaUrl(project.heroMedia) || sanitizeMediaUrl(project.cover);
    if (!heroSrc) {
      return `<div class="${placeholderClass}">${indexNumber}</div>`;
    }
    const heroPosCss = R.sanitizeObjectPosition(project.heroPosition || project.coverPosition);
    const heroStyleAttr = heroPosCss ? ` style="${heroPosCss}"` : '';
    if (isVideoAssetUrl(heroSrc)) {
      const altText = esc(t(project.title));
      const wantHeroAudio = Boolean(project.heroMediaAudio);
      const btnHtml = wantHeroAudio
        ? '<button type="button" class="video-audio-btn" aria-pressed="false">Audio: OFF</button>'
        : '';
      return `<video src="${esc(heroSrc)}"${heroStyleAttr} autoplay loop muted playsinline preload="metadata"${wantHeroAudio ? ' data-audio="true"' : ''} aria-label="${altText}"></video>${btnHtml}`;
    }
    return `<img src="${esc(heroSrc)}" alt="${esc(t(project.title))}"${heroStyleAttr} loading="eager" onerror="this.style.display='none'">`;
  }

  /* ----------------------------------------
     7. Home Page
     ---------------------------------------- */
  function renderHome() {
    const site = state.site;
    if (!site) return;

    const heroStatementEl = document.getElementById('heroStatement');
    if (heroStatementEl && site.home) {
      heroStatementEl.innerHTML = R.renderRichText(t(site.home.heroStatement), {
        linkClass: 'hero__word hero__word--underline',
        breaks: false,
      });
    }

    const heroCtaEl = document.getElementById('heroCta');
    if (heroCtaEl && site.home) {
      heroCtaEl.innerHTML = `${esc(t(site.home.heroCta))}<br><span class="arrow arrow--down">↓</span>`;
    }

    const moreWorksEl = document.getElementById('moreWorksLink');
    if (moreWorksEl && site.home) {
      moreWorksEl.innerHTML = `<span class="arrow arrow--right">→</span> ${esc(t(site.home.moreWorks))} <span class="arrow arrow--left">←</span>`;
    }

    const listEl = document.getElementById('selectedWorksList');
    if (listEl) {
      const featured = getPublishedProjects().filter((p) => p.featured === true);
      const clientLabel = esc(t(site.home && site.home.clientLabel) || 'Client:');
      const serviceLabel = esc(t(site.home && site.home.serviceLabel) || 'Service:');

      listEl.innerHTML = featured
        .map((p, idx) => {
          const num = idx + 1;
          const title = esc(t(p.title));
          const client = esc(t(p.client));
          const service = esc(getServiceLabel(p.service));
          const href = `./project.html?slug=${encodeURIComponent(p.slug)}`;

          return `
            <article class="project" data-anim="fade-up">
              <div class="project__header">
                <h2 class="project__title">${title}${R.renderAiBadge(p, state.lang)}</h2>
                <div class="project__meta">
                  <span class="project__meta-item"><span class="project__meta-label">${clientLabel}</span> <em>${client}</em></span>
                  <span class="project__meta-item"><span class="project__meta-label">${serviceLabel}</span> <em>${service}</em></span>
                </div>
              </div>
              <a href="${href}" class="project__image-link">
                <div class="project__image" data-hover="true">
                  ${renderCardMedia(p, num, 'project__image-placeholder')}
                </div>
              </a>
            </article>
          `;
        })
        .join('');
    }
  }

  /* ----------------------------------------
     8. Works Page (Multi-select Prototype Filter Bar + URL Sync)
     ---------------------------------------- */
  const CATEGORY_TO_FILTERS = {
    product: ['product-design', '3d', 'prototyping', 'exhibit-design'],
    communication: ['graphic-design', 'brand-identity', 'adv', 'editorial', 'poster', 'digital'],
    experimental: ['experimental'],
  };

  function normalizeSlug(val) {
    return String(val || '')
      .trim()
      .toLowerCase()
      .replace(/\s+/g, '-');
  }

  function getProjectFilterTokens(project) {
    const tokens = new Set();
    if (project.service) tokens.add(normalizeSlug(project.service));
    (project.categories || []).forEach((c) => tokens.add(normalizeSlug(c)));
    (project.searchFilters || []).forEach((f) => tokens.add(normalizeSlug(f)));
    (project.tags || []).forEach((tag) => {
      if (typeof tag === 'string') {
        tokens.add(normalizeSlug(tag));
      } else if (tag && typeof tag === 'object') {
        if (tag.en) tokens.add(normalizeSlug(tag.en));
        if (tag.it) tokens.add(normalizeSlug(tag.it));
      }
    });
    const ctxEn = project.meta && project.meta.context && project.meta.context.en;
    if (ctxEn) {
      const ctxSlug = normalizeSlug(ctxEn);
      tokens.add(ctxSlug);
      if (ctxSlug === 'freelance') tokens.add('freelancer');
    }
    if (tokens.has('freelance')) tokens.add('freelancer');
    return tokens;
  }

  function syncWorksUrl() {
    const params = new URLSearchParams(window.location.search);
    params.delete('cat');
    if (state.worksFilter.selected.size > 0) {
      params.set('filter', Array.from(state.worksFilter.selected).join(','));
    } else {
      params.delete('filter');
    }
    const qs = params.toString();
    const newUrl = `${window.location.pathname}${qs ? '?' + qs : ''}`;
    window.history.replaceState(null, '', newUrl);
  }

  function matchesWorksFilter(project) {
    const selected = state.worksFilter.selected;
    if (selected.size === 0) return true;
    const tokens = getProjectFilterTokens(project);
    for (const slug of selected) {
      if (tokens.has(slug)) return true;
    }
    return false;
  }

  function renderWorksGridOnly() {
    const gridEl = document.getElementById('worksGridContainer');
    const resetBtn = document.getElementById('filterReset');
    if (!gridEl) return;

    const published = getPublishedProjects();
    const filtered = published.filter(matchesWorksFilter);

    if (resetBtn) {
      resetBtn.hidden = state.worksFilter.selected.size === 0;
    }

    if (!filtered.length) {
      const emptyText = state.site && state.site.works ? t(state.site.works.emptyState) : 'No projects found.';
      gridEl.innerHTML = `<p class="works-empty">${esc(emptyText)}</p>`;
      return;
    }

    gridEl.innerHTML = filtered
      .map((p, idx) => {
        const title = esc(t(p.title));
        const serviceLabel = esc(getServiceLabel(p.service));
        const href = `./project.html?slug=${encodeURIComponent(p.slug)}`;

        return `
          <article class="works-grid__item is-visible" data-anim="fade-up">
            <a href="${href}" class="works-grid__image-link">
              <div class="works-grid__image" data-hover="true">
                ${renderCardMedia(p, idx + 1, 'works-grid__placeholder')}
              </div>
            </a>
            <div class="works-grid__info">
              <h2 class="works-grid__title">${title}${R.renderAiBadge(p, state.lang)}</h2>
              <span class="works-grid__category">${serviceLabel}</span>
            </div>
          </article>
        `;
      })
      .join('');

    initHoverSlideshow();
    initVideoVisibilityAudio();
  }

  function renderWorks() {
    const site = state.site;
    if (!site) return;

    const catRow = document.getElementById('worksCategoryFilters');
    const resetBtn = document.getElementById('filterReset');
    const bottomCta = document.getElementById('worksBottomCta');
    const srTitle = document.getElementById('worksSrTitle');

    if (srTitle && site.seo) {
      srTitle.textContent = t(site.seo.worksTitle);
    }

    if (bottomCta && site.works) {
      bottomCta.innerHTML = `<span class="arrow arrow--right">→</span> ${esc(t(site.works.workTogether))} <span class="arrow arrow--left">←</span>`;
    }

    if (resetBtn && site.works) {
      resetBtn.textContent = t(site.works.resetFilters);
    }

    if (catRow) {
      const allLabel = esc(t(site.works.allCategories));
      const filterList = (site.works && Array.isArray(site.works.filters)) ? site.works.filters : [];
      const items = [{ id: 'all', label: allLabel }].concat(
        filterList.map((f) => ({ id: f.id, label: esc(t(f.label)) }))
      );
      const isAll = state.worksFilter.selected.size === 0;

      catRow.innerHTML = items
        .map((item, idx) => {
          const isActive = item.id === 'all' ? isAll : state.worksFilter.selected.has(item.id);
          const activeClass = isActive ? ' filter-tag--active' : ' filter-tag--underline';
          const sep = idx > 0 ? '<span class="filter-sep">/</span>' : '';
          return `${sep}<a href="#" class="filter-tag${activeClass}" data-filter="${esc(item.id)}">${item.label}</a>`;
        })
        .join('');

      catRow.querySelectorAll('.filter-tag[data-filter]').forEach((tag) => {
        tag.addEventListener('click', (e) => {
          e.preventDefault();
          const slug = tag.dataset.filter;
          if (slug === 'all') {
            state.worksFilter.selected.clear();
          } else if (state.worksFilter.selected.has(slug)) {
            state.worksFilter.selected.delete(slug);
          } else {
            state.worksFilter.selected.add(slug);
          }
          syncWorksUrl();
          renderWorks();
        });
      });
    }

    if (!state.worksControlsBound) {
      state.worksControlsBound = true;
      if (resetBtn) {
        resetBtn.addEventListener('click', () => {
          state.worksFilter.selected.clear();
          syncWorksUrl();
          renderWorks();
        });
      }
    }

    renderWorksGridOnly();
  }

  function initWorksParamsFromUrl() {
    const params = new URLSearchParams(window.location.search);
    const filterList = (state.site.works && Array.isArray(state.site.works.filters)) ? state.site.works.filters : [];
    const validFilters = new Set(filterList.map((f) => f.id));

    const filterParam = params.get('filter');
    if (filterParam) {
      filterParam
        .split(',')
        .map((s) => s.trim())
        .filter((s) => s && s !== 'all' && validFilters.has(s))
        .forEach((s) => state.worksFilter.selected.add(s));
    }

    const catParam = params.get('cat');
    if (catParam && CATEGORY_TO_FILTERS[catParam]) {
      CATEGORY_TO_FILTERS[catParam].forEach((slug) => {
        if (validFilters.has(slug)) state.worksFilter.selected.add(slug);
      });
    }
  }

  /* ----------------------------------------
     9. Project Detail Page
     ---------------------------------------- */
  function renderProjectDetail() {
    const site = state.site;
    const published = getPublishedProjects();
    if (!site || !published.length) return;

    const params = new URLSearchParams(window.location.search);
    const requestedSlug = params.get('slug') || params.get('project');
    let currentIndex = requestedSlug
      ? published.findIndex((p) => p.slug === requestedSlug || p.id === requestedSlug)
      : 0;

    const titleEl = document.getElementById('projectTitle');
    const subtitleEl = document.getElementById('projectSubtitle');
    const heroImageEl = document.getElementById('projectHeroImage');
    const metaLeftEl = document.getElementById('projectMetaLeft');
    const metaRightEl = document.getElementById('projectMetaRight');
    const galleryEl = document.getElementById('projectGallery');
    const creditsEl = document.getElementById('projectCredits');
    const seeMoreEl = document.getElementById('projectSeeMore');
    const prevLink = document.getElementById('prevProjectLink');
    const nextLink = document.getElementById('nextProjectLink');

    if (currentIndex === -1) {
      if (titleEl) titleEl.textContent = t(site.projectDetail.notFoundTitle);
      if (subtitleEl) {
        subtitleEl.innerHTML = R.renderRichText(t(site.projectDetail.notFoundText), { linkClass: 'rich-link' });
      }
      if (galleryEl) galleryEl.innerHTML = '';
      if (metaLeftEl) metaLeftEl.innerHTML = '';
      if (metaRightEl) metaRightEl.innerHTML = '';
      if (creditsEl) creditsEl.innerHTML = '';
      return;
    }

    const project = published[currentIndex];
    const pd = site.projectDetail || {};

    document.title = `${t(project.title)}${t(site.seo && site.seo.projectTitleSuffix)}`;
    const descMeta = document.querySelector('meta[name="description"]');
    if (descMeta) descMeta.setAttribute('content', t(project.subtitle));

    if (heroImageEl) {
      heroImageEl.removeAttribute('data-hover');
      heroImageEl.dataset.hoverBound = '';
      heroImageEl.innerHTML = renderProjectHeroMedia(project, currentIndex + 1, 'project-detail__hero-placeholder');
    }

    if (titleEl) titleEl.innerHTML = `${esc(t(project.title))}${R.renderAiBadge(project, state.lang)}`;
    const subtitleWrapEl = document.getElementById('projectSubtitleWrap');
    if (subtitleWrapEl) {
      const rawSubtitle = t(project.subtitle);
      const paragraphs = rawSubtitle ? rawSubtitle.split(/\n\s*\n/) : [];
      subtitleWrapEl.innerHTML = paragraphs
        .map((p) => `<p class="project-detail__description">${R.renderRichText(p.trim(), { linkClass: 'rich-link' })}</p>`)
        .join('');
    } else if (subtitleEl) {
      subtitleEl.innerHTML = R.renderRichText(t(project.subtitle), { linkClass: 'rich-link' });
    }

    if (metaLeftEl && metaRightEl) {
      const catNames = (project.categories || []).map(getCategoryLabel).join(' / ');
      const serviceName = getServiceLabel(project.service);
      const roleText = t(project.meta && project.meta.roleOrCourse);
      const contextText = t(project.meta && project.meta.context);

      metaLeftEl.innerHTML = `
        <span class="project-detail__meta-item"><span class="project__meta-label">${esc(t(pd.clientLabel))}</span> <em>${esc(t(project.client))}</em></span>
        <span class="project-detail__meta-item"><span class="project__meta-label">${esc(t(pd.categoryLabel))}</span> <em>${esc(contextText || catNames || serviceName)}</em></span>
      `;

      metaRightEl.innerHTML = `
        <span class="project-detail__meta-item"><span class="project__meta-label">${esc(t(pd.roleLabel))}</span> <em>${esc(roleText || serviceName)}</em></span>
        <span class="project-detail__meta-item"><span class="project__meta-label">${esc(t(pd.yearLabel))}</span> <em>${esc(project.year)}</em></span>
      `;
    }

    if (galleryEl) {
      galleryEl.innerHTML = R.renderProjectBlocks(project.blocks, state.lang);
    }

    if (creditsEl) {
      const creditsText = t(project.credits) || t(project.meta && project.meta.roleOrCourse);
      creditsEl.innerHTML = creditsText
        ? `<p class="project-detail__credits-label">${esc(t(pd.creditsLabel))}</p><p>${esc(creditsText)}</p>`
        : '';
    }

    if (seeMoreEl) {
      const customItems = Array.isArray(project.seeMore) ? project.seeMore : [];
      let linksHtml = '';
      if (customItems.length) {
        linksHtml = customItems
          .map((item) => {
            if (typeof item === 'string') {
              const found = published.find((p) => p.slug === item && p.slug !== project.slug);
              if (!found) return '';
              return `<a href="./project.html?slug=${encodeURIComponent(found.slug)}" class="project-detail__see-more-link">${esc(t(found.title))}</a>`;
            }
            if (!item || typeof item !== 'object') return '';
            const safe = R.sanitizeUrl(item.url);
            if (!safe) return '';
            const label = t(item.label) || safe.href;
            const targetAttr = safe.isExternal ? ' target="_blank" rel="noopener noreferrer"' : '';
            return `<a href="${esc(safe.href)}"${targetAttr} class="project-detail__see-more-link">${esc(label)}</a>`;
          })
          .filter(Boolean)
          .join('');
      }
      if (!linksHtml) {
        const others = published.filter((p) => p.slug !== project.slug).slice(0, 6);
        linksHtml = others
          .map(
            (p) =>
              `<a href="./project.html?slug=${encodeURIComponent(p.slug)}" class="project-detail__see-more-link">${esc(t(p.title))}</a>`
          )
          .join('');
      }
      seeMoreEl.innerHTML = `
        <span class="project-detail__see-more-label">${esc(t(pd.seeMoreLabel))}</span>
        ${linksHtml}
      `;
    }

    const prevIndex = (currentIndex - 1 + published.length) % published.length;
    const nextIndex = (currentIndex + 1) % published.length;
    const prevProj = published[prevIndex];
    const nextProj = published[nextIndex];

    if (prevLink && prevProj) {
      prevLink.href = `./project.html?slug=${encodeURIComponent(prevProj.slug)}`;
      prevLink.innerHTML = `<span class="arrow arrow--left">←</span> ${esc(t(pd.prev))}`;
    }

    if (nextLink && nextProj) {
      nextLink.href = `./project.html?slug=${encodeURIComponent(nextProj.slug)}`;
      nextLink.innerHTML = `${esc(t(pd.next))} <span class="arrow arrow--right">→</span>`;
    }
  }

  /* ----------------------------------------
     10. About Page
     ---------------------------------------- */
  function renderAbout() {
    const about = state.site && state.site.about;
    if (!about) return;

    const p1 = document.getElementById('aboutParagraph1');
    const p2 = document.getElementById('aboutParagraph2');
    if (p1) {
      p1.innerHTML = R.renderRichText(t(about.paragraph1), { linkClass: 'about-hero__link', breaks: false });
    }
    if (p2) {
      p2.innerHTML = R.renderRichText(t(about.paragraph2), { linkClass: 'about-hero__link', breaks: false });
    }

    const expHead = document.getElementById('aboutExperienceHeading');
    const eduHead = document.getElementById('aboutEducationHeading');
    const langHead = document.getElementById('aboutLanguageHeading');
    if (expHead && about.headings) expHead.textContent = t(about.headings.experience);
    if (eduHead && about.headings) eduHead.textContent = t(about.headings.education);
    if (langHead && about.headings) langHead.textContent = t(about.headings.language);

    const expTable = document.getElementById('aboutExperienceTable');
    if (expTable && Array.isArray(about.experiences)) {
      expTable.innerHTML = about.experiences
        .map((exp) => {
          const safe = R.sanitizeUrl(exp.url);
          const companyHtml = safe
            ? `<a href="${esc(safe.href)}"${safe.isExternal ? ' target="_blank" rel="noopener noreferrer"' : ''} class="about-table__cell about-table__cell--strong">${esc(t(exp.company))}</a>`
            : `<span class="about-table__cell about-table__cell--strong">${esc(t(exp.company))}</span>`;

          return `
            <div class="about-table__row">
              ${companyHtml}
              <span class="about-table__cell">${esc(t(exp.role))}</span>
              <span class="about-table__cell about-table__cell--italic">${esc(t(exp.type))}</span>
              <span class="about-table__cell">${esc(exp.year)}</span>
            </div>
          `;
        })
        .join('');
    }

    const eduList = document.getElementById('aboutEducationList');
    if (eduList && Array.isArray(about.education)) {
      eduList.innerHTML = about.education
        .map(
          (edu) => `
          <div class="about-edu__item">
            <p class="about-edu__school">${esc(t(edu.school))}</p>
            <p class="about-edu__degree">${esc(t(edu.degree))}</p>
          </div>
        `
        )
        .join('');
    }

    const langList = document.getElementById('aboutLanguageList');
    if (langList && Array.isArray(about.languages)) {
      langList.innerHTML = about.languages.map((l) => `<li>${esc(t(l))}</li>`).join('');
    }

    const ctaLink = document.getElementById('aboutWorkTogetherLink');
    if (ctaLink) {
      ctaLink.innerHTML = `<span class="arrow arrow--down">↓</span><br>${esc(t(about.cta))}`;
    }
  }

  /* ----------------------------------------
     11. Contacts Page
     ---------------------------------------- */
  function renderContacts() {
    const contacts = state.site && state.site.contacts;
    if (!contacts) return;

    const srTitle = document.getElementById('contactsSrTitle');
    if (srTitle && state.site.seo) {
      srTitle.textContent = t(state.site.seo.contactsTitle);
    }

    const block = document.getElementById('contactsBlock');
    if (!block) return;

    const socialsHtml = (contacts.socials || [])
      .map((soc) => {
        const safe = R.sanitizeUrl(soc.url);
        if (!safe) return '';
        const target = safe.isExternal ? ' target="_blank" rel="noopener noreferrer"' : '';
        return `<a href="${esc(safe.href)}"${target} class="contacts-link contacts-link--underline">${esc(t(soc.label))}</a>`;
      })
      .join('');

    block.innerHTML = `
      <div class="contacts-block__group">
        <p class="contacts-block__line">
          ${esc(t(contacts.emailLabel))} <a href="mailto:${esc(contacts.email)}" class="contacts-link contacts-link--underline">${esc(contacts.email)}</a>
        </p>
        <p class="contacts-block__line">
          ${esc(t(contacts.phoneLabel))} <a href="tel:${esc(contacts.phone.replace(/\s+/g, ''))}" class="contacts-link">${esc(contacts.phone)}</a>
        </p>
      </div>
      <div class="contacts-block__social">${socialsHtml}</div>
      <p class="contacts-block__credit">${R.renderRichText(t(contacts.credit), { linkClass: 'rich-link' })}</p>
    `;
  }

  /* ----------------------------------------
     12. Language Selector & Page Render Dispatch
     ---------------------------------------- */
  function syncVideoAudioButton(video, isMuted) {
    if (!video || !video.parentElement) return;
    const btn = video.parentElement.querySelector('.video-audio-btn');
    if (!btn) return;
    btn.setAttribute('aria-pressed', String(!isMuted));
    btn.textContent = isMuted ? 'Audio: OFF' : 'Audio: ON';
  }

  function initVideoVisibilityAudio() {
    if (state.videoVisibilityObserver) {
      state.videoVisibilityObserver.disconnect();
      state.videoVisibilityObserver = null;
    }

    const videos = Array.from(document.querySelectorAll('video'));
    if (!videos.length) return;

    if (!state.videoTabVisibilityBound) {
      state.videoTabVisibilityBound = true;
      document.addEventListener('visibilitychange', () => {
        document.querySelectorAll('video').forEach((v) => {
          if (document.hidden) {
            if (!v.muted) {
              v.muted = true;
              v.dataset.autoMuted = 'true';
              syncVideoAudioButton(v, true);
            }
          } else if (
            v.dataset.isVisible === 'true' &&
            v.dataset.autoMuted === 'true' &&
            v.dataset.userMuted !== 'true'
          ) {
            v.muted = false;
            delete v.dataset.autoMuted;
            syncVideoAudioButton(v, false);
          }
        });
      });
    }

    if (!('IntersectionObserver' in window)) return;

    state.videoVisibilityObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const v = entry.target;
          const visible = entry.isIntersecting && entry.intersectionRatio >= 0.15;
          v.dataset.isVisible = visible ? 'true' : 'false';
          if (!visible) {
            if (!v.muted) {
              v.muted = true;
              v.dataset.autoMuted = 'true';
              syncVideoAudioButton(v, true);
            }
          } else if (
            !document.hidden &&
            v.dataset.autoMuted === 'true' &&
            v.dataset.userMuted !== 'true'
          ) {
            v.muted = false;
            delete v.dataset.autoMuted;
            syncVideoAudioButton(v, false);
          }
        });
      },
      { threshold: [0, 0.15, 0.5] }
    );

    videos.forEach((v) => {
      state.videoVisibilityObserver.observe(v);
    });
  }

  function renderCurrentPage() {
    renderSharedChrome();

    if (!state.aiBadgeBound) {
      state.aiBadgeBound = true;
      let activePopover = null;
      let activeTrigger = null;

      const closeAiPopover = () => {
        if (activePopover) {
          activePopover.remove();
          activePopover = null;
        }
        if (activeTrigger) {
          activeTrigger.setAttribute('aria-expanded', 'false');
          activeTrigger = null;
        }
      };

      document.addEventListener('click', (e) => {
        const badge = e.target.closest('.project-ai-badge');
        if (badge) {
          e.preventDefault();
          e.stopPropagation();
          if (activeTrigger === badge) {
            closeAiPopover();
            return;
          }
          closeAiPopover();
          const note = badge.dataset.aiNote || '';
          const projTitle = badge.dataset.aiTitle || '';
          const headerText = projTitle ? `AI · ${projTitle}` : 'AI';

          const pop = document.createElement('div');
          pop.className = 'project-ai-popover';
          pop.setAttribute('role', 'dialog');
          pop.innerHTML = `
            <div class="project-ai-popover__head">
              <span>${esc(headerText)}</span>
              <button type="button" class="project-ai-popover__close" aria-label="Close">×</button>
            </div>
            <p class="project-ai-popover__body">${esc(note)}</p>
          `;
          pop.style.visibility = 'hidden';
          document.body.appendChild(pop);

          const rect = badge.getBoundingClientRect();
          const popRect = pop.getBoundingClientRect();
          let left = rect.left;
          if (left + popRect.width > window.innerWidth - 12) {
            left = Math.max(12, window.innerWidth - popRect.width - 12);
          }
          let top = rect.bottom + 8;
          if (top + popRect.height > window.innerHeight - 12) {
            top = Math.max(12, rect.top - popRect.height - 8);
          }
          pop.style.left = `${left}px`;
          pop.style.top = `${top}px`;
          pop.style.visibility = 'visible';

          badge.setAttribute('aria-expanded', 'true');
          activePopover = pop;
          activeTrigger = badge;

          const closeBtn = pop.querySelector('.project-ai-popover__close');
          if (closeBtn) closeBtn.addEventListener('click', closeAiPopover);
          return;
        }

        if (activePopover && !e.target.closest('.project-ai-popover')) {
          closeAiPopover();
        }
      });

      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeAiPopover();
      });
    }

    if (!state.videoAudioBound) {
      state.videoAudioBound = true;
      document.addEventListener('click', (e) => {
        const btn = e.target.closest('.video-audio-btn');
        if (!btn) return;
        e.preventDefault();
        e.stopPropagation();
        const wrap = btn.parentElement;
        const video = wrap && wrap.querySelector('video');
        if (!video) return;
        video.muted = !video.muted;
        video.dataset.userMuted = video.muted ? 'true' : 'false';
        delete video.dataset.autoMuted;
        syncVideoAudioButton(video, video.muted);
        if (video.paused) {
          video.play().catch(() => {});
        }
      });
    }

    const page = document.body.dataset.page;
    if (page === 'home') renderHome();
    else if (page === 'works') renderWorks();
    else if (page === 'project') renderProjectDetail();
    else if (page === 'about') renderAbout();
    else if (page === 'contacts') renderContacts();

    initScrollAnimations();
    initHoverSlideshow();
    initVideoVisibilityAudio();
  }

  function applyLanguage(lang, updateUrl) {
    state.lang = lang === 'it' ? 'it' : 'en';
    document.documentElement.lang = state.lang;
    localStorage.setItem('fb_lang', state.lang);

    document.querySelectorAll('.lang-btn[data-lang]').forEach((btn) => {
      btn.classList.toggle('lang-btn--active', btn.dataset.lang === state.lang);
    });

    if (updateUrl) {
      const params = new URLSearchParams(window.location.search);
      if (params.has('lang')) {
        params.set('lang', state.lang);
        const qs = params.toString();
        window.history.replaceState(null, '', `${window.location.pathname}${qs ? '?' + qs : ''}`);
      }
    }

    if (state.site) {
      renderCurrentPage();
    }
  }

  function initLanguageSelector() {
    const params = new URLSearchParams(window.location.search);
    const urlLang = params.get('lang');
    const savedLang = localStorage.getItem('fb_lang');
    const initialLang =
      urlLang === 'it' || urlLang === 'en'
        ? urlLang
        : savedLang === 'it' || savedLang === 'en'
          ? savedLang
          : 'en';

    applyLanguage(initialLang, false);

    document.querySelectorAll('.lang-btn[data-lang]').forEach((btn) => {
      btn.addEventListener('click', () => {
        applyLanguage(btn.dataset.lang, true);
      });
    });
  }

  /* ----------------------------------------
     13. Bootstrap (Fetch JSON with anti-cache)
     ---------------------------------------- */
  async function loadData() {
    const cacheBust = Date.now();
    const [siteRes, projectsRes] = await Promise.all([
      fetch(`./data/site.json?t=${cacheBust}`, { cache: 'no-store' }),
      fetch(`./data/projects.json?t=${cacheBust}`, { cache: 'no-store' }),
    ]);

    if (!siteRes.ok || !projectsRes.ok) {
      throw new Error('Failed to load portfolio JSON data');
    }

    state.site = await siteRes.json();
    const projectsJson = await projectsRes.json();
    state.projects = Array.isArray(projectsJson) ? projectsJson : [];
  }

  document.addEventListener('DOMContentLoaded', async () => {
    initMobileMenu();
    initNavbarScroll();
    initLanguageSelector();

    try {
      await loadData();
      if (document.body.dataset.page === 'works') {
        initWorksParamsFromUrl();
      }
      renderCurrentPage();
    } catch (err) {
      console.error(err);
      initScrollAnimations();
    }
  });
})();
