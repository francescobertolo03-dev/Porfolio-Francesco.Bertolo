/**
 * Francesco Bertolo — Portfolio
 * Main interactions, stable scroll animations, mobile menu, works filter, dynamic project data, and IT/EN toggle
 */

(function () {
  'use strict';

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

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

    const observer = new IntersectionObserver(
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
      {
        threshold: 0.01,
        rootMargin: '0px',
      }
    );

    animatedEls.forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.98) {
        const delay = parseInt(el.dataset.delay || '0', 10);
        if (delay > 0) {
          el.style.setProperty('--anim-delay', `${delay}ms`);
        }
        requestAnimationFrame(() => el.classList.add('is-visible'));
      } else {
        observer.observe(el);
      }
    });
  }

  /* ----------------------------------------
     2. Mobile Menu Toggle
     ---------------------------------------- */
  let currentLang = 'en';

  function getMenuLabel(isOpen) {
    if (currentLang === 'it') {
      return isOpen ? 'Chiudi menu' : 'Apri menu';
    }
    return isOpen ? 'Close menu' : 'Open menu';
  }

  function initMobileMenu() {
    const navToggle = document.getElementById('navToggle');
    const mobileMenu = document.getElementById('mobileMenu');
    if (!navToggle || !mobileMenu) return;

    const menuLinks = mobileMenu.querySelectorAll('.mobile-menu__link');

    function setMenuOpen(isOpen) {
      mobileMenu.classList.toggle('is-open', isOpen);
      navToggle.setAttribute('aria-expanded', String(isOpen));
      navToggle.setAttribute('aria-label', getMenuLabel(isOpen));
      navToggle.textContent = isOpen ? 'close' : 'menu';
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
     3. Works Page Category Filter
     ---------------------------------------- */
  function initWorksFilter() {
    const filterTags = document.querySelectorAll('.filter-tag[data-filter]');
    const gridItems = document.querySelectorAll('.works-grid__item[data-category]');
    const resetBtn = document.getElementById('filterReset');
    if (!filterTags.length || !gridItems.length) return;

    const validFilters = new Set(Array.from(filterTags).map((t) => t.dataset.filter));
    let activeFilters = new Set();

    function renderFilters() {
      const isAll = activeFilters.size === 0;

      filterTags.forEach((t) => {
        const slug = t.dataset.filter;
        const active = isAll ? slug === 'all' : activeFilters.has(slug);
        t.classList.toggle('filter-tag--active', active);
      });

      gridItems.forEach((item) => {
        const categories = (item.dataset.category || '').split(/\s+/);
        const matches = isAll || categories.some((cat) => activeFilters.has(cat));
        item.classList.toggle('is-hidden', !matches);
        if (matches) {
          item.classList.add('is-visible');
        }
      });

      if (resetBtn) {
        resetBtn.hidden = isAll;
      }
    }

    function resetAll() {
      activeFilters.clear();
      renderFilters();
    }

    const initialFilter = new URLSearchParams(window.location.search).get('filter');
    if (initialFilter) {
      initialFilter
        .split(',')
        .map((s) => s.trim())
        .filter((s) => s && s !== 'all' && validFilters.has(s))
        .forEach((s) => activeFilters.add(s));
    }
    renderFilters();

    filterTags.forEach((tag) => {
      tag.addEventListener('click', (e) => {
        e.preventDefault();
        const slug = tag.dataset.filter;

        if (slug === 'all') {
          resetAll();
          return;
        }

        if (activeFilters.has(slug)) {
          activeFilters.delete(slug);
        } else {
          activeFilters.add(slug);
        }
        renderFilters();
      });
    });

    if (resetBtn) {
      resetBtn.addEventListener('click', resetAll);
    }
  }

  /* ----------------------------------------
     4. Dynamic Project Detail Loader
     ---------------------------------------- */
    const projectsData = {
    'multi-3-5': {
      title: 'Multi [3][5]',
      description: 'Ambienti Sonori explores the intersection of sound and spatial acoustics through modular product architecture.',
      client: 'Ambienti Sonori',
      category: 'Freelance',
      role: 'Product design / Brand identity / visual Design / Editorial',
      year: '2025',
      next: 'sottosuola',
    },
    sottosuola: {
      title: 'Sottosuola [Research]',
      description: 'An experimental research project studying circular construction techniques and bio-based soles for everyday urban footwear.',
      client: 'Personal Research',
      category: 'Case Study',
      role: 'Product design / Material research / Brand identity',
      year: '2025',
      next: 'ursus',
    },
    ursus: {
      title: 'Ursus — Work experience',
      description: 'Art direction, editorial layout, and technical graphic system developed during work experience for precision cycling hardware.',
      client: 'Ursus Cycling',
      category: 'Work Experience',
      role: 'Graphic Design / Editorial / Art Direction',
      year: '2024',
      next: 'vnc-ring',
    },
    'vnc-ring': {
      title: 'Vnc 925 Silver ring',
      description: 'Lost-wax cast 925 sterling silver ring combining organic surface erosion with architectural geometry.',
      client: 'High Society',
      category: 'Freelance',
      role: 'Product Design / 3D Modeling / Prototyping',
      year: '2025',
      next: 'cubo',
    },
    cubo: {
      title: 'Cubo — Sottosuola',
      description: 'Interlocking raw aluminum and recycled rubber display system designed for pop-up installations.',
      client: 'Sottosuola',
      category: 'Exhibit Design',
      role: 'Product Design / Exhibit Design',
      year: '2025',
      next: 'vnc-bracelet',
    },
    'vnc-bracelet': {
      title: 'Vnc 925 Silver bracelet',
      description: 'Custom-engineered clasp and modular silver links crafted for balanced weight and daily wear.',
      client: 'High Society',
      category: 'Freelance',
      role: 'Product Design / 3D / Prototyping',
      year: '2025',
      next: 'flintstones',
    },
    flintstones: {
      title: 'Flintstones',
      description: 'Generative motion study translating stone-carved proportions into responsive web graphics.',
      client: 'Personal Project',
      category: 'Experimental',
      role: 'Digital / Experimental / Graphic Design',
      year: '2024',
      next: 'la-voce-del-sid',
    },
    'la-voce-del-sid': {
      title: 'La voce del Sid',
      description: 'Visual identity and print poster series built around bold typographic contrast and rhythm.',
      client: 'Sid Studio',
      category: 'Adv',
      role: 'Adv / Poster / Brand Identity',
      year: '2024',
      next: 'kodama',
    },
    kodama: {
      title: 'Kodama',
      description: 'Minimalist identity system pairing tactile paper stocks with restrained typographic hierarchy.',
      client: 'Kodama',
      category: 'Brand Identity',
      role: 'Brand Identity / Editorial / Packaging',
      year: '2025',
      next: 'texture-research',
    },
    'texture-research': {
      title: 'Texture Research',
      description: 'Exploration of raw minerals, casting textures, and surface treatments for industrial applications.',
      client: 'Personal Research',
      category: 'Experimental',
      role: 'Material Research / Experimental',
      year: '2025',
      next: 'area-ecotonale',
    },
    'area-ecotonale': {
      title: 'Area Ecotonale',
      description: 'Site-specific exhibition structure investigating ecological transitions between alpine materials.',
      client: 'DC× Cortina Design Weekend',
      category: 'Exhibit Design',
      role: 'Exhibit Design / Spatial Architecture',
      year: '2025',
      next: 'cx-01',
    },
    'cx-01': {
      title: 'CX-01',
      description: 'Precision-milled aluminum housing and ergonomic interface engineered for studio environments.',
      client: 'Personal Project',
      category: 'Product Design',
      role: 'Product Design / Prototyping',
      year: '2025',
      next: '816-custom',
    },
    '816-custom': {
      title: '816 custom — Ambienti Sonori',
      description: 'Bespoke acoustic enclosure balancing warm timber resonance with modular metal hardware.',
      client: 'Ambienti Sonori',
      category: 'Product Design',
      role: 'Product Design / Acoustic Engineering',
      year: '2026',
      next: 'anatomia-del-peccato',
    },
    'anatomia-del-peccato': {
      title: 'Anatomia Del Peccato',
      description: 'Editorial advertising series built around dramatic chiaroscuro photography and stark typography.',
      client: 'Editorial Campaign',
      category: 'Adv',
      role: 'Adv / Art Direction / Graphic Design',
      year: '2024',
      next: 'traforo-belts',
    },
    'traforo-belts': {
      title: 'Traforo Belts — High Society',
      description: 'Custom-cast metal hardware paired with precision-punched vegetable-tanned leather.',
      client: 'High Society',
      category: 'Product Design',
      role: 'Product Design / Hardware Design',
      year: '2025',
      next: 'interferenza',
    },
    interferenza: {
      title: 'Interferenza',
      description: 'Architectural installation exploring perception, acoustic reflections, and visitor movement.',
      client: 'DC× Cortina Design Weekend',
      category: 'Exhibit Design',
      role: 'Exhibit Design / Spatial Design',
      year: '2024',
      next: 'multi-3-5',
    },
  };

  function initProjectDetail() {
    const titleEl = document.getElementById('projectTitle');
    if (!titleEl) return;

    const params = new URLSearchParams(window.location.search);
    const slug = params.get('project') || 'multi-3-5';
    const data = projectsData[slug] || projectsData['multi-3-5'];

    titleEl.textContent = data.title;
    const descEl = document.getElementById('projectDescription');
    const desc2El = document.getElementById('projectDescription2');
    const clientEl = document.getElementById('projectClient');
    const categoryEl = document.getElementById('projectCategory');
    const roleEl = document.getElementById('projectRole');
    const yearEl = document.getElementById('projectYear');
    const nextLink = document.getElementById('nextProjectLink');

    if (descEl) descEl.textContent = data.description;
    if (desc2El && data.description2) {
      desc2El.textContent = data.description2;
    }
    if (clientEl) clientEl.textContent = data.client;
    if (categoryEl) categoryEl.textContent = data.category;
    if (roleEl) roleEl.textContent = data.role;
    if (yearEl) yearEl.textContent = data.year;
    if (nextLink && data.next) {
      nextLink.href = `project.html?project=${data.next}`;
    }
  }

  /* ----------------------------------------
     5. Language Selector (IT / EN)
     ---------------------------------------- */
  const translations = {
    en: {
      navWorks: 'works',
      navAbout: 'about',
      navContacts: 'contacts',
      heroCta: 'Selected Works<br><span class="arrow arrow--down">↓</span>',
      moreWorks: '<span class="arrow arrow--right">→</span> More Works <span class="arrow arrow--left">←</span>',
      workTogether: '<span class="arrow arrow--right">→</span> Work Together <span class="arrow arrow--left">←</span>',
      aboutExperience: 'Experience',
      aboutEducation: 'Education',
      aboutLanguage: 'Language',
      aboutWorkTogether: '<span class="arrow arrow--down">↓</span><br>Work Together',
      contactsTitle: 'Contacts',
      filterAll: 'All',
      filterReset: 'Reset filters ✕',
      backToWorks: '<span class="arrow arrow--left">←</span> Prev',
      nextProject: 'Next <span class="arrow arrow--right">→</span>',
    },
    it: {
      navWorks: 'progetti',
      navAbout: 'chi sono',
      navContacts: 'contatti',
      heroCta: 'Progetti Selezionati<br><span class="arrow arrow--down">↓</span>',
      moreWorks: '<span class="arrow arrow--right">→</span> Altri Progetti <span class="arrow arrow--left">←</span>',
      workTogether: '<span class="arrow arrow--right">→</span> Lavoriamo Insieme <span class="arrow arrow--left">←</span>',
      aboutExperience: 'Esperienze',
      aboutEducation: 'Formazione',
      aboutLanguage: 'Lingue',
      aboutWorkTogether: '<span class="arrow arrow--down">↓</span><br>Lavoriamo Insieme',
      contactsTitle: 'Contatti',
      filterAll: 'Tutti',
      filterReset: 'Reset filtri ✕',
      backToWorks: '<span class="arrow arrow--left">←</span> Prec',
      nextProject: 'Succ <span class="arrow arrow--right">→</span>',
    },
  };

  function initLanguageSelector() {
    const buttons = document.querySelectorAll('.lang-btn[data-lang]');
    const navToggle = document.getElementById('navToggle');
    const mobileMenu = document.getElementById('mobileMenu');
    if (!buttons.length) return;

    function applyLanguage(lang) {
      currentLang = translations[lang] ? lang : 'en';
      const dict = translations[currentLang];
      document.documentElement.lang = currentLang;
      localStorage.setItem('fb_lang', currentLang);

      buttons.forEach((btn) => {
        btn.classList.toggle('lang-btn--active', btn.dataset.lang === currentLang);
      });

      document.querySelectorAll('[data-i18n]').forEach((el) => {
        const key = el.dataset.i18n;
        if (dict[key]) {
          el.innerHTML = dict[key];
        }
      });

      if (navToggle && mobileMenu) {
        const isOpen = mobileMenu.classList.contains('is-open');
        navToggle.setAttribute('aria-label', getMenuLabel(isOpen));
      }
    }

    const savedLang = localStorage.getItem('fb_lang') || 'en';
    applyLanguage(savedLang);

    buttons.forEach((btn) => {
      btn.addEventListener('click', () => {
        applyLanguage(btn.dataset.lang);
      });
    });
  }

  /* ----------------------------------------
     6. Project Hover Preview Slideshow
     ---------------------------------------- */
  function initHoverSlideshow() {
    const hoverContainers = document.querySelectorAll('.project__image[data-hover="true"], .project-detail__hero-image[data-hover="true"]');
    if (!hoverContainers.length) return;

    const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (!canHover || prefersReducedMotion) return;

    hoverContainers.forEach((container) => {
      let slides = container.querySelectorAll('.project__slide');
      if (!slides.length) {
        // Build 4-step preview cycle dynamically matching the Figma component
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

      let index = 0;
      let timer = null;
      let startDelay = null;

      function showSlide(nextIdx) {
        slides[index].classList.remove('is-active');
        index = nextIdx % slides.length;
        slides[index].classList.add('is-active');
      }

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
    });
  }

  /* ----------------------------------------
     7. Hide Navbar on Scroll Down, Show on Scroll Up
     ---------------------------------------- */
  function initNavbarScroll() {
    const navbar = document.getElementById('navbar');
    const mobileMenu = document.getElementById('mobileMenu');
    if (!navbar) return;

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
     Init
     ---------------------------------------- */
  document.addEventListener('DOMContentLoaded', () => {
    initScrollAnimations();
    initMobileMenu();
    initWorksFilter();
    initProjectDetail();
    initLanguageSelector();
    initHoverSlideshow();
    initNavbarScroll();
  });
})();
