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
  }

  /* ----------------------------------------
     3. Works Page Category Filter
     ---------------------------------------- */
  function initWorksFilter() {
    const filterTags = document.querySelectorAll('.filter-tag[data-filter]');
    const gridItems = document.querySelectorAll('.works-grid__item[data-category]');
    if (!filterTags.length || !gridItems.length) return;

    filterTags.forEach((tag) => {
      tag.addEventListener('click', (e) => {
        e.preventDefault();
        const selected = tag.dataset.filter;

        filterTags.forEach((t) => t.classList.remove('filter-tag--active'));
        tag.classList.add('filter-tag--active');

        gridItems.forEach((item) => {
          const categories = (item.dataset.category || '').split(/\s+/);
          const matches = selected === 'all' || categories.includes(selected);
          item.classList.toggle('is-hidden', !matches);
          if (matches) {
            item.classList.add('is-visible');
          }
        });
      });
    });
  }

  /* ----------------------------------------
     4. Dynamic Project Detail Loader
     ---------------------------------------- */
  const projectsData = {
    'multi-3-5': {
      title: 'Ambienti Sonori is a project that explores the intersection of sound and space.',
      description: 'The project aims to create immersive environments where acoustic design becomes a tool for shaping spatial experiences and emotional responses.',
      client: 'Ambienti Sonori',
      category: 'Freelance',
      role: 'Product design / Brand identity / Visual Design / Editorial',
      year: '2025',
      next: 'sottosuola',
    },
    sottosuola: {
      title: 'Sottosuola [Research] investigates material reuse and modular footwear.',
      description: 'An experimental research project studying circular construction techniques and bio-based soles for everyday urban footwear.',
      client: 'Personal Research',
      category: 'Case Study',
      role: 'Product design / Material research / Brand identity',
      year: '2025',
      next: 'ursus',
    },
    ursus: {
      title: 'Ursus — Visual communication and catalog system for cycling components.',
      description: 'Art direction, editorial layout, and technical graphic system developed during work experience for precision cycling hardware.',
      client: 'Ursus Cycling',
      category: 'Work Experience',
      role: 'Graphic Design / Editorial / Art Direction',
      year: '2024',
      next: 'vnc-ring',
    },
    'vnc-ring': {
      title: 'Vnc 925 Silver ring — High Society sculptural jewelry piece.',
      description: 'Lost-wax cast 925 sterling silver ring combining organic surface erosion with architectural geometry.',
      client: 'High Society',
      category: 'Freelance',
      role: 'Product Design / 3D Modeling / Prototyping',
      year: '2025',
      next: 'cubo',
    },
    cubo: {
      title: 'Cubo — Sottosuola modular exhibition plinth and display system.',
      description: 'Interlocking raw aluminum and recycled rubber display system designed for pop-up installations.',
      client: 'Sottosuola',
      category: 'Exhibit Design',
      role: 'Product Design / Exhibit Design',
      year: '2025',
      next: 'vnc-bracelet',
    },
    'vnc-bracelet': {
      title: 'Vnc 925 Silver bracelet — High Society articulated link study.',
      description: 'Custom-engineered clasp and modular silver links crafted for balanced weight and daily wear.',
      client: 'High Society',
      category: 'Freelance',
      role: 'Product Design / 3D / Prototyping',
      year: '2025',
      next: 'flintstones',
    },
    flintstones: {
      title: 'Flintstones — Experimental digital typography and kinetic poster series.',
      description: 'Generative motion study translating stone-carved proportions into responsive web graphics.',
      client: 'Personal Project',
      category: 'Experimental',
      role: 'Digital / Experimental / Graphic Design',
      year: '2024',
      next: 'la-voce-del-sid',
    },
    'la-voce-del-sid': {
      title: 'La voce del Sid — Editorial campaign and poster system.',
      description: 'Visual identity and print poster series built around bold typographic contrast and rhythm.',
      client: 'Sid Studio',
      category: 'Adv',
      role: 'Adv / Poster / Brand Identity',
      year: '2024',
      next: 'kodama',
    },
    kodama: {
      title: 'Kodama — Brand identity and packaging for botanical acoustics.',
      description: 'Minimalist identity system pairing tactile paper stocks with restrained typographic hierarchy.',
      client: 'Kodama',
      category: 'Brand Identity',
      role: 'Brand Identity / Editorial / Packaging',
      year: '2025',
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
    const clientEl = document.getElementById('projectClient');
    const categoryEl = document.getElementById('projectCategory');
    const roleEl = document.getElementById('projectRole');
    const yearEl = document.getElementById('projectYear');
    const nextLink = document.getElementById('nextProjectLink');

    if (descEl) descEl.textContent = data.description;
    if (clientEl) clientEl.textContent = `Client: ${data.client}`;
    if (categoryEl) categoryEl.textContent = `Category: ${data.category}`;
    if (roleEl) roleEl.textContent = `Role: ${data.role}`;
    if (yearEl) yearEl.textContent = `Year: ${data.year}`;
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
      heroCta: 'Selected works<br>↓',
      moreWorks: '→ More Works ←',
      aboutTitle: 'About',
      aboutText:
        'Product and communication designer blending an experimental mindset with a practical, material driven approach.',
      contactsTitle: 'Contacts',
      filterAll: 'All',
      backToWorks: '← Back to works',
      nextProject: 'Next project →',
    },
    it: {
      navWorks: 'progetti',
      navAbout: 'chi sono',
      navContacts: 'contatti',
      heroCta: 'Progetti selezionati<br>↓',
      moreWorks: '→ Altri Progetti ←',
      aboutTitle: 'Chi sono',
      aboutText:
        'Designer di prodotto e comunicazione che unisce un approccio sperimentale a una sensibilità pratica e materica.',
      contactsTitle: 'Contatti',
      filterAll: 'Tutti',
      backToWorks: '← Torna ai progetti',
      nextProject: 'Progetto successivo →',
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
     Init
     ---------------------------------------- */
  document.addEventListener('DOMContentLoaded', () => {
    initScrollAnimations();
    initMobileMenu();
    initWorksFilter();
    initProjectDetail();
    initLanguageSelector();
  });
})();
