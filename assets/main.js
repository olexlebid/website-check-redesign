/* Website-Check. Ohne JavaScript bleibt die Seite vollständig und fehlerfrei.
   Das Skript baut sechs Fehler ein, wenn jemand darum bittet, und nimmt sie wieder heraus. */
(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const komma = (n) => n.toFixed(1).replace('.', ',');

  /* ---------- Fehler an und aus ---------- */

  const tried = new Set();
  const fehler = {};

  const count = () => {
    const n = tried.size;
    $('[data-zahl]').textContent = n
      ? `Sie haben hier ${n === 6 ? 'alle sechs Fehler' : `${n} von 6 Fehlern`} ausprobiert. Welche davon auf Ihrer Seite stecken, wissen Sie in 24\u00a0Stunden.`
      : 'Tragen Sie die Adresse ein. In 24\u00a0Stunden wissen Sie es.';
    $$('.tried i').forEach((dot, i) => {
      dot.style.setProperty('--n', i);
      dot.classList.toggle('on', i < n);
    });
  };

  $$('[data-fehler]').forEach((section) => {
    const why = $('.why', section);
    const text = $('span', why);
    const name = text.textContent;
    const self = {
      section,
      on: false,
      say(message, told = false) {
        text.textContent = message || name;
        why.classList.toggle('is-told', told);
      },
      set(on, message) {
        self.on = on;
        section.classList.toggle('is-broken', on);
        self.say(message ?? (on ? self.text : ''), !on && Boolean(message));
        if (on) {
          tried.add(section.dataset.fehler);
          count();
        }
      },
      start: () => self.set(true),
      stop: () => self.set(false),
    };
    $('[data-schalter]', section).addEventListener('click', () => (self.on ? self.stop() : self.start()));
    fehler[section.dataset.fehler] = self;

    // Wer weiterliest, lässt keinen Fehler zurück
    new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting && self.on) self.stop();
    }).observe(section);
  });

  const { titel, blass, cookie, lang, suche, sprung } = fehler;

  /* 1 Leere Überschrift */
  titel.text = 'Nett. Und was gibt es hier?';
  $('[data-mehr]').addEventListener('click', () => titel.say('Mehr worüber?'));

  /* 2 Blasser Text: Der Regler läuft in Kontrastwerten, 1,2 bis 18 zu 1.
     In Ruhe steht er auf dem Wert aus dem HTML: 70 entspricht 8 zu 1 */
  {
    const dial = $('#dial');
    const out = $('output', blass.section);
    const ratio = (v) => 1.2 * 15 ** (v / 100);
    const grey = (r) => {
      const l = 1.05 / r - 0.05;
      const c = l <= 0.0031308 ? l * 12.92 : 1.055 * l ** (1 / 2.4) - 0.055;
      return Math.round(c * 255);
    };
    const verdict = (r) => (r < 2 ? 'Kaum zu sehen. Ziehen Sie den Regler nach rechts.'
      : r < 3 ? 'Mit guten Augen. Und ohne Sonne auf dem Display.'
        : r < 4.5 ? 'Fast. Normaler Text braucht 4,5 : 1.' : '');
    const paint = () => {
      const r = ratio(+dial.value);
      const c = grey(r);
      blass.section.style.setProperty('--demo', dial.value === '100' ? 'var(--ink)' : `rgb(${c} ${c} ${c})`);
      const wert = r < 9.95 ? komma(r).replace(',0', '') : Math.round(r);
      out.textContent = `${wert}\u00a0:\u00a01`;
      dial.setAttribute('aria-valuetext', `${wert} zu 1`);
      return r;
    };
    let run = 0;
    const slide = (to, ms, jerky, then) => {
      const mine = ++run;
      const from = +dial.value;
      const t0 = performance.now();
      const step = (now) => {
        if (mine !== run) return;
        let p = calm.matches ? 1 : Math.min(1, Math.max(0, (now - t0) / ms));
        const end = p === 1;
        p = jerky ? Math.floor(p * 6) / 6 : 1 - (1 - p) ** 4;
        dial.value = from + (to - from) * p;
        paint();
        if (end) then?.();
        else requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    };
    blass.start = () => {
      blass.set(true, verdict(1.3));
      slide(3, 420, true);
    };
    blass.stop = () => {
      blass.set(false);
      slide(+dial.defaultValue, 1100, false);
    };
    dial.addEventListener('input', () => {
      run++;
      const r = paint();
      const bad = r < 4.5;
      if (bad) blass.set(true, verdict(r));
      else if (blass.on) blass.set(false, 'Ab hier gut lesbar.');
    });
    $('.dial').hidden = false;
    paint();
  }

  /* 3 Cookie-Banner: so hoch, dass es genau über dem Button liegt */
  {
    const banner = $('.cookie');
    const partner = $('[data-partner]');
    const intro = partner.textContent;
    const ja = $('[data-ja]');
    const nein = $('[data-nein]');
    let n = 0;
    cookie.text = 'Der Button liegt jetzt unter dem Banner.';
    cookie.start = () => {
      n = 0;
      partner.textContent = intro;
      nein.textContent = 'Einzeln widersprechen';
      const top = $('.plan .btn').getBoundingClientRect().top;
      const h = Math.min(innerHeight * 0.62, Math.max(innerHeight * 0.42, innerHeight - top + 24));
      banner.style.setProperty('--h', `${Math.round(h)}px`);
      banner.hidden = false;
      cookie.set(true);
    };
    const close = (message) => {
      const inside = banner.contains(document.activeElement);
      banner.hidden = true;
      cookie.set(false, message);
      if (inside) $('.sw', cookie.section).focus();
    };
    cookie.stop = () => close('Besser: ein Satz, zwei gleich große Buttons.');
    ja.addEventListener('click', () => close('Zugestimmt, nur damit der Button wieder da ist.'));
    nein.addEventListener('click', () => {
      n++;
      partner.textContent = `Partner ${n} von 842. Möchten Sie wirklich widersprechen?`;
      nein.textContent = 'Ja, wirklich';
    });
  }

  /* 4 Langsames Laden: acht Sekunden, oder bis jemand geht */
  {
    const TOTAL = 8;
    const { section } = lang;
    const wait = $('.wait', section);
    const clock = $('.wait__n b', section);
    const pic = $('.me__pic', section);
    let run = 0;
    const seconds = (t) => `${komma(t)}\u00a0Sekunden`;
    // Gemessen, nicht behauptet: wann diese Seite beim Besucher sichtbar war
    const own = () => {
      const paint = performance.getEntriesByName('first-contentful-paint')[0];
      return paint ? ` Diese Seite war nach ${seconds(Math.max(0.1, paint.startTime / 1000))} da.` : '';
    };
    const finish = (message) => {
      run++;
      const inside = wait.contains(document.activeElement);
      wait.hidden = true;
      section.classList.remove('is-loading', 'is-late');
      pic.style.removeProperty('--rest');
      lang.set(false, message);
      if (inside) $('.sw', section).focus({ preventScroll: true });
    };
    lang.start = () => {
      const mine = ++run;
      const t0 = performance.now();
      lang.t = 0;
      wait.hidden = false;
      section.classList.add('is-loading');
      lang.set(true, 'So fühlen sich acht Sekunden an.');
      const tick = (now) => {
        if (mine !== run) return;
        const t = lang.t = Math.max(0, (now - t0) / 1000);
        if (t >= TOTAL) return finish(`Sie haben acht Sekunden gewartet.${own()}`);
        clock.textContent = komma(t);
        // Das Bild kommt streifenweise, der Text erst in der falschen Schrift
        const p = Math.floor(Math.min(1, Math.max(0, (t - 1.5) / 5.5)) * 14) / 14;
        pic.style.setProperty('--rest', `${100 - p * 100}%`);
        section.classList.toggle('is-late', t > 6);
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    };
    lang.stop = () => finish();
    $('[data-weg]').addEventListener('click', () => finish(`Sie sind nach ${seconds(lang.t)} gegangen.${own()}`));
  }

  /* 5 Nicht zu finden: Antworten erscheinen Wort für Wort */
  suche.text = 'Sie haben heute Notdienst. Nur weiß es niemand.';
  $$('.chat__a p').forEach((p) => {
    let n = 0;
    const walk = (node) => [...node.childNodes].forEach((child) => {
      if (child.nodeType !== 3) return walk(child);
      child.replaceWith(...child.textContent.split(/( )/).map((word) => {
        if (!word.trim()) return word;
        const span = document.createElement('span');
        span.className = 'say';
        span.style.setProperty('--n', n++);
        span.textContent = word;
        return span;
      }));
    });
    walk(p);
  });

  /* 6 Springende Seite: Das Banner kommt genau dann, wenn jemand klicken will */
  {
    const ad = $('.ad');
    const ask = $('[data-frage]');
    const missed = 'Daneben. Ein Banner kam zu spät und hat den Button verschoben.';
    sprung.text = 'Klicken Sie auf „Andere Frage stellen“.';
    const jump = () => { ad.hidden = false; };
    ask.addEventListener('pointerenter', (event) => {
      if (sprung.on && event.pointerType === 'mouse') jump();
    });
    ask.addEventListener('click', (event) => {
      if (!sprung.on || !ad.hidden) return;
      event.preventDefault();
      jump();
      sprung.say(missed);
    });
    ad.parentElement.addEventListener('click', (event) => {
      if (sprung.on && !ad.hidden && event.target !== ask) sprung.say(missed);
    });
    sprung.stop = () => {
      ad.hidden = true;
      sprung.set(false, 'Besser: Platz für das Banner von Anfang an freihalten.');
    };
  }

  /* ---------- Bericht und Weg zum Formular ---------- */

  const sheet = $('.sheet');
  if (!calm.matches) {
    sheet.classList.add('is-waiting');
    new IntersectionObserver(([entry], io) => {
      if (!entry.isIntersecting) return;
      sheet.classList.remove('is-waiting');
      io.disconnect();
    }, { threshold: 0.35 }).observe(sheet);
  }

  $$('a[href="#check"]').forEach((link) => link.addEventListener('click', (event) => {
    event.preventDefault();
    Object.values(fehler).forEach((f) => f.on && f.stop());
    $('#check').scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth' });
    // Am Handy würde der Fokus sofort die Tastatur öffnen
    if (matchMedia('(pointer: fine)').matches) $('#url-1').focus({ preventScroll: true });
  }));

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
        say('Fast geschafft.', `Ihr E-Mail-Programm öffnet sich mit der fertigen Anfrage. Bitte schicken Sie sie dort ab. Falls sich nichts öffnet, schreiben Sie an ${MAIL}.`);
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

})();
