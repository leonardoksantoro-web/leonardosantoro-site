(() => {
  const root = document.documentElement;
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const MSG = {
    ok: { it: 'Arrivato. Ti rispondo presto.', en: 'Got it. I will reply soon.' },
    ko: { it: 'Non è partito. Riprova tra poco, oppure scrivimi su LinkedIn.', en: 'It did not go through. Try again shortly, or write to me on LinkedIn.' },
  };
  const AKA = { it: ['founder', 'ricercatore', 'game designer', 'consulente'], en: ['founder', 'researcher', 'game designer', 'consultant'] };
  let lang = 'it';

  // language: Italian sits in the markup, English in data-en* attributes
  function setLang(next) {
    lang = next;
    root.lang = lang;
    $$('[data-en]').forEach((el) => {
      if (el.dataset.it === undefined) el.dataset.it = el.innerHTML;
      el.innerHTML = lang === 'en' ? el.dataset.en : el.dataset.it;
    });
    $$('*').forEach((el) => {
      for (const a of [...el.attributes]) {
        if (!a.name.startsWith('data-en-')) continue;
        const name = a.name.slice(8);
        const keep = 'data-it-' + name;
        if (!el.hasAttribute(keep)) el.setAttribute(keep, el.getAttribute(name) || '');
        el.setAttribute(name, lang === 'en' ? a.value : el.getAttribute(keep));
      }
    });
    aka.textContent = AKA[lang][n % 4];
    try { localStorage.setItem('lang', lang); } catch {}
  }
  document.getElementById('lang').addEventListener('click', () => setLang(lang === 'it' ? 'en' : 'it'));

  // theme: the head script already set it; the button flips it and remembers
  document.getElementById('theme').addEventListener('click', () => {
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('theme', root.dataset.theme); } catch {}
  });

  // green look only: the painting is the door, shown once per visit
  const intro = document.getElementById('intro');
  let seen0 = false;
  try { seen0 = sessionStorage.getItem('dentro') === '1'; } catch {}
  if (root.classList.contains('verde') && !seen0) {
    intro.addEventListener('click', () => {
      intro.classList.add('go');
      try { sessionStorage.setItem('dentro', '1'); } catch {}
    });
  } else root.classList.add('seen');

  // the name: one span per letter, so each can drop in and jump on its own
  let i = 0;
  $$('.name .w').forEach((w) => {
    w.innerHTML = [...w.textContent].map((c) => `<span class="l" style="--i:${i++}">${c}</span>`).join('');
  });

  // "aka": the four trades take turns on the yellow tag
  const aka = document.getElementById('aka');
  let n = 0;
  if (!still) setInterval(() => {
    aka.classList.add('out');
    setTimeout(() => { aka.textContent = AKA[lang][++n % 4]; aka.classList.remove('out'); }, 220);
  }, 2200);

  // entrances: siblings rise one after the other
  const seen = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.classList.add('in');
    seen.unobserve(e.target);
  }), { rootMargin: '0px 0px -10% 0px' });
  $$('.rise').forEach((el) => {
    const k = [...el.parentElement.children].filter((c) => c.classList.contains('rise')).indexOf(el);
    el.style.setProperty('--d', Math.min(k, 6) * 80 + 'ms');
    seen.observe(el);
  });

  // the clip plays only while it is on screen: nothing to download or decode before that
  const clip = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting && !still) e.target.play().catch(() => {}); else e.target.pause(); }));
  $$('video').forEach((v) => clip.observe(v));

  // contact form: Netlify Forms, sent without leaving the page
  const form = document.getElementById('form');
  const out = document.getElementById('form-msg');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    fetch(form.action, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(new FormData(form)).toString() })
      .then((r) => { if (!r.ok) throw 0; out.textContent = MSG.ok[lang]; form.reset(); })
      .catch(() => { out.textContent = MSG.ko[lang]; });
  });

  let saved = null;
  try { saved = localStorage.getItem('lang'); } catch {}
  if (saved === 'en' || (!saved && !navigator.language.toLowerCase().startsWith('it'))) setLang('en');
})();
