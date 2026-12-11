// The board look (?stile=tela): the sections of the page are laid in strips around a drum.
// The wheel (or a drag) rolls the drum without end, it drifts by itself when left alone,
// tiles with more than one picture change it now and then, and a click on a tile opens
// the real element of the page: nothing is copied.
(() => {
  const root = document.documentElement;
  if (!root.classList.contains('tela')) return;
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const make = (tag, cls, html = '') => { const el = document.createElement(tag); el.className = cls; el.innerHTML = html; return el; };
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ITEMS = '.prod, .story, .offs, .note, .pubs, .game, .rows details, .cv-col, .skills, .letter, .coupon';
  // the drum: strip height, radius, the angle that sits on the bottom edge of the screen (tela.css places it there),
  // and how far below that edge a strip lives on before it goes round to the horizon
  const BH = 212, R = 1500, T0 = 25 * Math.PI / 180, UNDER = 2.5 * BH;

  const view = make('div', 'tela-view');
  document.querySelector('main').before(view);
  const back = make('button', 'tela-x', '← torna alla tela');
  back.type = 'button'; back.dataset.en = '← back to the board';
  const cred = make('button', 'tela-cred', 'crediti');
  cred.type = 'button'; cred.dataset.en = 'credits';
  const hint = make('p', 'tela-hint', 'Scorri, trascina, clicca');
  hint.dataset.en = 'Scroll, drag, click';
  document.body.append(back, cred, hint);
  $$('.rise').forEach((el) => el.classList.add('in')); // hidden sections never meet the observer

  // a label that keeps the English of the heading it comes from
  const label = (el, src) => { el.innerHTML = src.innerHTML; if (src.dataset.en) el.dataset.en = src.dataset.en; return el; };

  // one group per section with a heading; the sections without (about, contact) join the last one.
  // A product or a game takes up to three tiles, one picture each; everything else takes one.
  const groups = [], items = [], shows = [];
  const at = {}; // section id -> where a "#id" link goes
  $$('main > section').forEach((sec) => {
    const h = sec.querySelector('.sec-head h2');
    if (h) at[sec.id] = groups[groups.push({ h, lead: sec.querySelector('.sec-head .lead'), tiles: [] }) - 1];
    const g = groups[groups.length - 1];
    $$(ITEMS, sec).forEach((el) => {
      const logo = el.querySelector('.prod-logo');
      const src = el.querySelector('h3, h2, summary b, .cv-h') || el.previousElementSibling;
      const pics = $$('img:not(.prod-logo):not(.mascot)', el).map((i) => i.getAttribute('src').replace(/^assets\/(img|shot)\//, 'assets/mini/$1-')); // 640px copies: a tile is 300px wide
      const n = el.matches('.prod, .game') ? Math.min(3, pics.length) : 1;
      const i = items.length;
      items.push({ el, g, extra: logo || el.contains(src) ? null : src }); // a heading that sits just before the thing comes along
      for (let k = 0; k < n; k++) {
        const list = pics.filter((_, j) => j % n === k);
        const tile = make('button', 'tile' + (list.length ? '' : ' txt') + (el.matches('.coupon') ? ' go' : ''),
          list.length ? `<img class="a" src="${list[0]}" alt="" decoding="async"><img class="b" alt="" decoding="async">` : '');
        tile.type = 'button'; tile.dataset.i = i;
        if (k) { tile.tabIndex = -1; tile.setAttribute('aria-hidden', 'true'); } // one name and one tab stop per thing
        else {
          const name = document.createElement('span');
          if (logo) name.textContent = logo.alt; else label(name, src);
          tile.append(name); items[i].tile = tile;
        }
        if (list.length > 1) shows.push({ tile, list, n: 0 });
        g.tiles.push(tile); // shortcut: a group shows six tiles at most, the rest is dropped; add a third strip if a section grows
      }
      if (!h && !at[sec.id]) at[sec.id] = items[i];
    });
  });

  // three strips per group, far to near: name + three tiles, lead + three tiles, an empty one
  const strips = [];
  const strip = (pos, cells) => {
    const el = make('div', 'strip', '<div class="cells"></div>');
    el.firstChild.append(...cells); view.append(el); strips.push({ el, pos });
  };
  groups.forEach((g, k) => {
    g.pos = k * 3 * BH;
    const name = make('h2', 'cell-name', '<button type="button"></button>');
    label(name.firstChild, g.h).addEventListener('click', () => { if (!moved) goTo(g); });
    strip(g.pos + BH, [name, ...g.tiles.slice(0, 3)]);
    strip(g.pos, [label(make('p', 'cell-lead'), g.lead), ...g.tiles.slice(3, 6)]);
    strip(g.pos + 2 * BH, []);
  });
  const L = groups.length * 3 * BH; // once round

  // where we are: distance rolled (pos runs after target) and a sideways shift
  let target = -320, pos = still ? target : target - 900, tx = 0, px = 0, par = 0, maxX = 0;
  let moved = false, drag = null, hot = -1, touched = 0, cur = null;
  const size = () => { maxX = Math.max(0, (1560 * .9 - view.clientWidth) / 2 + 40); tx = Math.max(-maxX, Math.min(maxX, tx)); };
  size(); addEventListener('resize', size);
  function goTo(g) { // the short way round
    target += ((g.pos - 320 - target + L / 2) % L + L) % L - L / 2;
  }
  let then = 0, drawn = Infinity, drawnX = 0;
  function frame(now) {
    const dt = Math.min(now - then, 100); then = now; // by the clock, so it moves the same at any frame rate
    if (!cur) {
      if (!still && !drag && hot < 0 && now - touched > 2500) target += dt * .024; // left alone, it drifts
      const k = still ? 1 : 1 - Math.exp(-dt / 190);
      pos += (target - pos) * k;
      px += (tx + par - px) * k;
      if (Math.abs(pos - drawn) + Math.abs(px - drawnX) > .05) for (const s of strips) { // nothing moved, nothing to write
        const d = ((s.pos - pos + UNDER) % L + L) % L - UNDER;
        const a = T0 + d / R;
        const on = a < 1.64; // past the horizon it is on the back of the drum
        if (on !== s.on) s.el.style.display = (s.on = on) ? '' : 'none';
        if (!on) continue;
        s.el.style.opacity = Math.min(1, (1.62 - a) / .5);
        s.el.style.transform = `translateX(${px}px) translateZ(${-R}px) rotateX(${a}rad) translateZ(${R}px)`;
      }
      drawn = pos; drawnX = px;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  view.addEventListener('pointerdown', (e) => { drag = { px: e.clientX, py: e.clientY, target, tx }; moved = false; });
  addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.px, dy = e.clientY - drag.py;
    if (!moved && Math.hypot(dx, dy) < 6) return; // a click that trembles is still a click
    moved = true; touched = performance.now();
    target = drag.target + dy * 1.4; tx = Math.max(-maxX, Math.min(maxX, drag.tx + dx));
  });
  ['pointerup', 'pointercancel'].forEach((t) => addEventListener(t, () => { drag = null; }));
  view.addEventListener('wheel', (e) => {
    e.preventDefault(); touched = performance.now();
    target += e.deltaY; tx = Math.max(-maxX, Math.min(maxX, tx - e.deltaX));
  }, { passive: false });
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape') return close();
    if (cur || !['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp'].includes(e.key)) return;
    e.preventDefault(); touched = performance.now();
    target += (e.key.endsWith('Down') ? 1 : -1) * (e.key.startsWith('Page') ? 3 : 1) * BH;
  });

  // the thing under the pointer gets a ring, all its tiles together
  const lift = (i) => { if (i === hot) return; hot = i; $$('.tile', view).forEach((t) => t.classList.toggle('hot', +t.dataset.i === i)); };
  view.addEventListener('pointerover', (e) => { const t = e.target.closest('.tile'); lift(t ? +t.dataset.i : -1); });
  view.addEventListener('pointerleave', () => lift(-1));
  view.addEventListener('click', (e) => { const t = e.target.closest('.tile'); if (t && !moved) open(items[t.dataset.i], t); });
  // keyboard: a tile reached with Tab rolls its group into view
  view.addEventListener('focusin', (e) => {
    view.scrollTop = view.scrollLeft = 0;
    if (e.target.matches('.tile:focus-visible')) goTo(items[e.target.dataset.i].g);
  });

  // tiles with more than one picture: every few seconds one of them slides to its next
  let turn = 0;
  if (!still && shows.length) setInterval(() => {
    if (cur || document.hidden) return;
    const s = shows[turn++ % shows.length];
    const flip = s.tile.classList.contains('flip');
    s.tile.querySelector(flip ? '.a' : '.b').src = s.list[++s.n % s.list.length];
    s.tile.classList.toggle('flip');
  }, 4200);

  // walking in and out
  function open(it, from) {
    close(true);
    const sec = it.el.closest('.sec, .foot');
    const r = from.getBoundingClientRect();
    it.el.classList.add('open'); if (it.extra) it.extra.classList.add('open');
    sec.classList.add('open-sec'); root.classList.add('zoomed');
    if (it.el.tagName === 'DETAILS') it.el.open = true;
    const s = sec.getBoundingClientRect();
    sec.style.transformOrigin = `${r.left + r.width / 2 - s.left}px ${r.top + r.height / 2 - s.top}px`;
    sec.scrollTop = 0;
    cur = { it, sec, from: it.tile || from };
    back.focus();
  }
  function close(silent) {
    if (!cur) return;
    cur.it.el.classList.remove('open'); if (cur.it.extra) cur.it.extra.classList.remove('open');
    cur.sec.classList.remove('open-sec'); root.classList.remove('zoomed');
    cur.sec.querySelectorAll('video').forEach((v) => v.pause()); // a hidden clip would go on decoding
    if (!silent) cur.from.focus({ preventScroll: true });
    cur = null; touched = performance.now();
  }
  back.addEventListener('click', () => close());
  cred.addEventListener('click', () => open({ el: document.querySelector('.foot') }, cred));
  // links to a section: roll to its group, or open the thing itself (about, contact)
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    const to = a && at[a.getAttribute('href').slice(1)];
    if (!to) return;
    e.preventDefault();
    if (to.el) open(to, to.tile); else { close(true); goTo(to); touched = performance.now(); }
  });
})();
