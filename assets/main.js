/* Website-Check. Ohne JavaScript bleibt alles lesbar; das Skript zeichnet den Stift, misst die Seite und bedient das Formular. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const NS = 'http://www.w3.org/2000/svg';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- Stift ---------- */

  // Fester Zufall je Markierung, damit der Strich beim Skalieren gleich bleibt
  const random = (seed) => () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };

  const smooth = (p) => {
    let d = `M${p[0].map((n) => n.toFixed(1)).join(' ')}`;
    for (let i = 1; i < p.length - 1; i++) {
      const mid = [(p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2];
      d += `Q${[...p[i], ...mid].map((n) => n.toFixed(1)).join(' ')}`;
    }
    return `${d}T${p.at(-1).map((n) => n.toFixed(1)).join(' ')}`;
  };

  const circle = (w, h, rnd, pad) => {
    const pts = [];
    const rx = w / 2 + pad;
    const ry = h / 2 + pad;
    for (let i = 0; i <= 26; i++) {
      const a = -2.2 + (i / 26) * (Math.PI * 2 + 0.55);
      // Superellipse: folgt der Form von Button und Text besser als eine reine Ellipse
      const c = Math.cos(a), s = Math.sin(a), k = 0.72;
      const grow = 1 + (i / 26) * 0.035 + (rnd() - 0.5) * 0.02;
      pts.push([w / 2 + Math.sign(c) * Math.abs(c) ** k * rx * grow, h / 2 + Math.sign(s) * Math.abs(s) ** k * ry * (grow + 0.02)]);
    }
    return smooth(pts);
  };

  const underline = (x, y, w, rnd) => {
    const pts = [];
    const n = Math.max(3, Math.round(w / 70));
    for (let i = 0; i <= n; i++) pts.push([x + (w * i) / n, y + (rnd() - 0.5) * 3.5 - (i / n) * 2]);
    return smooth(pts);
  };

  const draw = (el, animate) => {
    const old = $(':scope > .pen', el);
    const svg = document.createElementNS(NS, 'svg');
    svg.classList.add('pen');
    svg.setAttribute('aria-hidden', 'true');
    svg.style.cssText = 'left:0;top:0;width:1px;height:1px';
    const rnd = random((el.dataset.seed ||= 7 + $$('[data-mark]').indexOf(el) * 131));
    const box = el.getBoundingClientRect();
    let paths;
    if (el.dataset.mark === 'line') {
      const first = el.getClientRects()[0];
      paths = [...el.getClientRects()].map((r) => underline(r.left - first.left, r.bottom - first.top + 1, r.width, rnd));
    } else {
      paths = [circle(box.width, box.height, rnd, el.matches('label') ? -1 : 11)];
    }
    paths.forEach((d, i) => {
      const p = document.createElementNS(NS, 'path');
      p.setAttribute('d', d);
      p.setAttribute('pathLength', '1');
      p.style.setProperty('--d', `${i * 0.35}s`);
      svg.append(p);
    });
    old?.remove();
    el.append(svg);
    if (animate) play(svg);
    return svg;
  };

  const play = (svg) => {
    if (reduced.matches) return svg.classList.remove('is-blank');
    svg.classList.add('is-blank');
    svg.getBoundingClientRect();
    svg.classList.add('is-drawing');
    svg.classList.remove('is-blank');
  };

  const marks = $$('[data-mark]');
  const drawn = new WeakSet();
  const inks = $$('[data-draw]');
  inks.forEach((svg) => $$('path', svg).forEach((p, i) => p.style.setProperty('--d', `${i * 0.22}s`)));

  const start = () => {
    if (!('IntersectionObserver' in window) || reduced.matches) {
      marks.forEach((m) => { draw(m); drawn.add(m); });
      return;
    }
    inks.forEach((s) => s.classList.add('is-blank'));
    const io = new IntersectionObserver((entries) => {
      entries.filter((e) => e.isIntersecting).forEach(({ target }) => {
        io.unobserve(target);
        if (target.matches('[data-draw]')) return play(target);
        drawn.add(target);
        draw(target, true);
      });
    }, { threshold: 0.35 });
    [...marks, ...inks].forEach((el) => io.observe(el));
  };

  // Nur ein scrollbarer Bereich braucht einen eigenen Tab-Stopp
  const sheets = $('.sheets');
  const sheetsFocus = () => { sheets.tabIndex = sheets.scrollWidth > sheets.clientWidth + 1 ? 0 : -1; };
  sheetsFocus();

  let width = innerWidth;
  addEventListener('resize', () => {
    if (innerWidth === width) return;
    width = innerWidth;
    marks.filter((m) => drawn.has(m)).forEach((m) => draw(m));
    markGoal();
    sheetsFocus();
  });

  /* ---------- Ziel ---------- */

  const GOALS = {
    calls: ['Wer anrufen soll, muss die Nummer mit einem Fingertipp wählen können.', ['Telefonnummer am Handy antippbar', 'Haupt-Button im ersten Bildschirm am Handy']],
    bookings: ['Wer buchen soll, braucht den Weg zur Buchung sofort vor Augen.', ['Online-Buchung oder Kontaktformular vorhanden', 'Haupt-Button im ersten Bildschirm am Handy']],
    inquiries: ['Wer anfragen soll, darf nicht an einem langen Formular scheitern.', ['Kontaktformular vorhanden', 'Formular kurz genug', 'Haupt-Button im ersten Bildschirm am Handy']],
    sales: ['Wer kaufen soll, wartet nicht. Jede Sekunde Ladezeit kostet Käufer.', ['Ladezeit am Handy', 'Seite springt beim Laden nicht', 'Haupt-Button im ersten Bildschirm am Handy']],
    visits: ['Wer vorbeikommen soll, muss Sie finden und wissen, wann Sie geöffnet haben.', ['In Google Maps auffindbar', 'Adresse und Telefon überall gleich', 'Öffnungszeiten für Suchmaschinen lesbar']],
  };

  const goals = $('.goals');
  function markGoal(animate) {
    $$('.pen', goals).forEach((p) => p.remove());
    const label = $('input:checked', goals)?.closest('label');
    if (!label) return;
    label.dataset.mark = 'circle';
    draw(label, animate);
  }

  const showGoal = (animate) => {
    const [why, checks] = GOALS[$('input:checked', goals).value];
    $('.weigh__why').textContent = why;
    const tick = $('.weigh li svg').cloneNode(true);
    $('.weigh ul').replaceChildren(...checks.map((text) => {
      const li = document.createElement('li');
      const span = document.createElement('span');
      span.textContent = text;
      li.append(tick.cloneNode(true), span);
      return li;
    }));
    markGoal(animate);
  };

  goals.addEventListener('change', () => showGoal(true));
  // Zurück und Neuladen: Browser stellen die letzte Auswahl wieder her
  addEventListener('pageshow', () => showGoal(false));

  /* ---------- Selbsttest ---------- */

  const de = (n, digits = 1) => n.toLocaleString('de-DE', { minimumFractionDigits: digits, maximumFractionDigits: digits });

  const luminance = (css) => {
    const [r, g, b] = css.match(/[\d.]+/g).map((v) => {
      const c = v / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };

  let lcp = 0;
  try {
    new PerformanceObserver((list) => { lcp = list.getEntries().at(-1).startTime; }).observe({ type: 'largest-contentful-paint', buffered: true });
  } catch { /* ältere Browser: siehe Ersatzwert unten */ }

  const selfTest = () => {
    const box = $('[data-self]');
    const set = (name, text, ok) => {
      const li = $(`[data-t="${name}"]`, box);
      $('b', li).textContent = text;
      li.classList.toggle('is-weak', !ok);
    };

    const [a, b] = [luminance(getComputedStyle($('h1')).color), luminance(getComputedStyle(document.body).backgroundColor)].sort((x, y) => y - x);
    const contrast = (a + 0.05) / (b + 0.05);
    set('contrast', `${de(contrast)}\u00a0:\u00a01`, contrast >= 4.5);

    const fcp = performance.getEntriesByName('first-contentful-paint')[0]?.startTime;
    const seconds = (lcp || fcp || performance.getEntriesByType('navigation')[0]?.domContentLoadedEventEnd || 0) / 1000;
    set('speed', `${de(Math.max(seconds, 0.1))}\u00a0s`, seconds <= 2.5);

    const foreign = new Set(performance.getEntriesByType('resource').map((r) => new URL(r.name).origin).filter((o) => o.startsWith('http') && o !== location.origin)).size;
    set('third', foreign ? `${foreign} ${foreign === 1 ? 'fremder' : 'fremde'} Server` : 'Keine fremden Server', !foreign);

    const fields = $$('.form--bar .field input').length;
    set('fields', `${fields <= 3 ? 'Nur ' : ''}${fields} Felder im Formular`, fields <= 3);

    const seen = $('.form--bar .btn').getBoundingClientRect().bottom + scrollY <= innerHeight;
    set('button', seen ? 'Button im ersten Bildschirm' : 'Button erst nach dem Scrollen', seen);
  };

  /* ---------- Formular ---------- */

  const MAIL = 'hi@olexlebid.de';

  const parseUrl = (raw) => {
    const value = raw.trim();
    if (!value || /[\s@]/.test(value)) return null;
    try {
      const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
      return /\.[^.]{2,}$/.test(url.hostname) ? url.href : null;
    } catch {
      return null;
    }
  };

  $$('[data-check]').forEach((form) => {
    const url = form.elements.namedItem('url');
    const email = form.elements.namedItem('email');
    const button = $('.btn', form);
    const status = $('.status', form);
    const label = button.textContent;
    let busy = false;

    const error = (input, text) => {
      document.getElementById(input.getAttribute('aria-describedby')).textContent = text;
      if (text) input.setAttribute('aria-invalid', 'true');
      else input.removeAttribute('aria-invalid');
      return !text;
    };

    const checkUrl = () => error(url, parseUrl(url.value) ? '' : url.value.includes('@')
      ? 'Das ist eine E-Mail-Adresse. Hier gehört die Website hin, zum Beispiel www.ihr-betrieb.de.'
      : 'Bitte geben Sie eine Adresse wie www.ihr-betrieb.de ein.');
    const emailOk = () => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.value.trim());
    const checkEmail = () => error(email, emailOk()
      ? '' : 'Bitte geben Sie eine gültige E-Mail-Adresse ein.');

    // Ein gemeldeter Fehler verschwindet, sobald er behoben ist
    url.addEventListener('input', () => url.hasAttribute('aria-invalid') && parseUrl(url.value) && checkUrl());
    email.addEventListener('input', () => email.hasAttribute('aria-invalid') && emailOk() && checkEmail());

    const say = (title, text) => {
      const b = document.createElement('b');
      b.textContent = title;
      status.replaceChildren(b, text);
    };

    const done = (to) => {
      $$('.field, .go, .fine', form).forEach((n) => { n.hidden = true; });
      say('Danke. Ihre Anfrage ist da.', `Ich schicke Ihnen den Bericht innerhalb von 24\u00a0Stunden an ${to}. Schauen Sie notfalls im Spam-Ordner nach.`);
      status.focus();
    };

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (busy) return;
      status.replaceChildren();
      const okUrl = checkUrl();
      const okEmail = checkEmail();
      if (!okUrl) return url.focus();
      if (!okEmail) return email.focus();

      const to = email.value.trim();
      if (form.elements.namedItem('nicht_ausfuellen').value) return done(to);

      // Ohne Server (GitHub Pages) geht die Anfrage als fertige E-Mail raus
      if (!form.dataset.endpoint) {
        const body = `Guten Tag,\n\nich möchte den kostenlosen Website-Check anfordern.\n\nWebsite: ${url.value.trim()}\nBericht an: ${to}\n`;
        say('Fast geschafft.', `Ihr E-Mail-Programm öffnet sich mit der fertigen Anfrage. Bitte dort noch auf Senden tippen. Falls sich nichts öffnet, schreiben Sie an ${MAIL}.`);
        location.href = `mailto:${MAIL}?subject=${encodeURIComponent('Website-Check anfordern')}&body=${encodeURIComponent(body)}`;
        return;
      }

      busy = true;
      button.setAttribute('aria-disabled', 'true');
      button.textContent = 'Wird gesendet …';
      try {
        const res = await fetch(form.dataset.endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: parseUrl(url.value), email: to, lang: 'de' }),
        });
        if (!res.ok) throw new Error(res.status);
        // Gleiches Signal wie auf der bisherigen Seite, für die Messung nach Einwilligung
        document.dispatchEvent(new CustomEvent('olex:goal', { detail: { g: 'check_submit' } }));
        done(to);
      } catch {
        say('Das hat leider nicht geklappt.', `Bitte versuchen Sie es noch einmal oder schreiben Sie an ${MAIL}.`);
      } finally {
        busy = false;
        button.removeAttribute('aria-disabled');
        button.textContent = label;
      }
    });
  });

  /* ---------- Kleinigkeiten ---------- */

  const menu = $('.menu');
  const nav = $('#nav');
  const toggle = (open) => {
    nav.classList.toggle('is-open', open);
    menu.setAttribute('aria-expanded', String(open));
  };
  menu.addEventListener('click', () => toggle(menu.getAttribute('aria-expanded') !== 'true'));
  nav.addEventListener('click', (e) => e.target.closest('a') && toggle(false));
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || menu.getAttribute('aria-expanded') !== 'true') return;
    toggle(false);
    menu.focus();
  });

  $$('[data-copy]').forEach((btn) => {
    if (!navigator.clipboard) return;
    btn.hidden = false;
    btn.setAttribute('aria-live', 'polite');
    const text = btn.textContent;
    let timer;
    btn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(btn.dataset.copy);
        btn.textContent = 'Kopiert';
      } catch {
        btn.textContent = 'Bitte von Hand kopieren';
      }
      clearTimeout(timer);
      timer = setTimeout(() => { btn.textContent = text; }, 2000);
    });
  });

  selfTest();
  // Schrift muss stehen, bevor der Stift Maß nimmt
  (document.fonts?.ready ?? Promise.resolve()).then(() => { markGoal(); start(); });
  addEventListener('load', () => setTimeout(selfTest, 300));
})();
