/* Website-Check. Ohne JavaScript bleibt alles lesbar; das Skript zeichnet das Wärmebild und bedient das Formular. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

  /* ---------- Wärmebild ---------- */

  // Farben einer Wärmebildkamera, von kalt nach heiß. Gleiche Werte wie in style.css.
  const SCALE = [[0, '#07031a'], [0.14, '#160a45'], [0.3, '#4b1186'], [0.44, '#961a80'], [0.57, '#d9364f'], [0.7, '#f6731f'], [0.83, '#ffb31a'], [0.93, '#ffe36b'], [1, '#fffbe6']];

  const VERT = 'attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';
  const FRAG = `precision highp float;
    varying vec2 v;
    uniform sampler2D before, after, scale, trail;
    uniform vec2 size;
    uniform float sweep, fixed_, lod, spread, glow;
    uniform vec4 box[4];
    uniform float power[4];
    float dark(vec2 u, float b) {
      vec3 c = mix(texture2D(before, u, b).rgb, texture2D(after, u, b).rgb, fixed_);
      return 1. - dot(c, vec3(.3, .59, .11));
    }
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
      return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y);
    }
    void main() {
      float behind = sweep * 1.1 - .05 - v.x;
      if (behind < 0.) { gl_FragColor = vec4(0.); return; }
      vec2 px = v * size;
      float soft = 0., halo = 0.;
      for (int i = 0; i < 9; i++) {
        vec2 o = vec2(mod(float(i), 3.) - 1., floor(float(i) / 3.) - 1.);
        soft += dark(v + o * 5. / size, 2.6 + lod);
        halo += dark(v + o * 24. / size, 4.6 + lod);
      }
      soft /= 9.; halo /= 9.;
      float sharp = dark(v, lod - 1.);
      vec2 wob = px + 34. * (vec2(noise(px / 70.), noise(px / 70. + 9.)) - .5);
      float heat = 0.;
      for (int i = 0; i < 4; i++) {
        vec2 d = max(abs(wob - box[i].xy) - box[i].zw, 0.);
        float s = (30. + box[i].w * .5) * spread;
        heat += power[i] * exp(-dot(d, d) / (s * s));
      }
      heat = min(heat, 1.) * smoothstep(0., .3, behind + max(0., sweep - 1.) * 9.) * (1. - fixed_);
      float t = .07 + .05 * (1. - v.y) + soft * .28;
      t += heat * (.25 + glow + .58 * (1. - exp(-2.4 * halo)) + soft * .4);
      t += texture2D(trail, v).r * (.36 + soft * .3);
      if (t > .6) t = .6 + .36 * (1. - exp((.6 - t) / .36));
      t += (sharp - soft) * (.17 + .14 * heat);
      t += (hash(floor(px * .8)) - .5) * .02;
      vec3 c = texture2D(scale, vec2(clamp(t, .004, .996), .5)).rgb;
      c += vec3(1., .93, .7) * smoothstep(.005, 0., behind) * step(sweep, .999);
      gl_FragColor = vec4(c, 1.);
    }`;

  // spots: [x, y, Breite, Höhe, Stärke] in Bildpixeln
  const thermal = (canvas, { images, spots, width, height, tex = 1024, spread = 1, glow = 0 }) => {
    const gl = canvas.getContext('webgl', { premultipliedAlpha: false, antialias: false });
    if (!gl) return null;
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const p = gl.getAttribLocation(program, 'p');
    gl.enableVertexAttribArray(p);
    gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);

    const at = (name) => gl.getUniformLocation(program, name);
    const upload = (source) => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    const texture = (unit, name, source, mip) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      upload(source);
      if (mip) gl.generateMipmap(gl.TEXTURE_2D);
      gl.uniform1i(at(name), unit);
    };
    const sheet = (w, h, paint) => {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const x = c.getContext('2d');
      paint(x);
      return [c, x];
    };

    // WebGL 1 braucht für Unschärfestufen quadratische Texturen
    const picture = (img) => sheet(tex, tex, (x) => {
      x.fillStyle = '#fff';
      x.fillRect(0, 0, tex, tex);
      if (img) x.drawImage(img, 0, 0, tex, tex);
    })[0];
    texture(0, 'before', picture(images[0]), true);
    texture(1, 'after', picture(images[1] ?? images[0]), true);
    texture(2, 'scale', sheet(256, 1, (x) => {
      const g = x.createLinearGradient(0, 0, 256, 0);
      SCALE.forEach((s) => g.addColorStop(...s));
      x.fillStyle = g;
      x.fillRect(0, 0, 256, 1);
    })[0]);
    const N = 128;
    const [trail, ink] = sheet(N, N, (x) => x.fillRect(0, 0, N, N));
    texture(3, 'trail', trail);

    gl.uniform2f(at('size'), width, height);
    // Unschärfe in Bildpixeln gleich halten, egal wie groß das Bild ist
    gl.uniform1f(at('lod'), Math.max(0, Math.log2((tex / 1024) * (1138 / Math.sqrt(width * height)))));
    gl.uniform1f(at('spread'), spread);
    const shine = (value) => gl.uniform1f(at('glow'), value);
    const measure = (w, h) => gl.uniform2f(at('size'), w, h);
    shine(glow);
    const place = (list) => {
      const box = new Float32Array(16);
      const power = new Float32Array(4);
      list.forEach(([x, y, w, h, s], i) => { box.set([x + w / 2, y + h / 2, w / 2, h / 2], i * 4); power[i] = s; });
      gl.uniform4fv(at('box'), box);
      gl.uniform1fv(at('power'), power);
    };
    place(spots);

    // Eine Stelle hervorheben, die anderen treten zurück
    let level = spots.map(() => 1);
    let focusRun = 0;
    const focus = (index) => {
      cancelAnimationFrame(focusRun);
      const step = () => {
        let moving = false;
        level = level.map((v, i) => {
          const goal = index < 0 ? 1 : i === index ? 1.25 : 0.12;
          const next = reduced.matches ? goal : v + (goal - v) * 0.12;
          if (Math.abs(goal - next) > 0.01) moving = true;
          return next;
        });
        place(spots.map((s, i) => [...s.slice(0, 4), s[4] * level[i]]));
        draw();
        if (moving) focusRun = requestAnimationFrame(step);
      };
      step();
    };

    const state = { sweep: 0, fixed: 0 };
    const draw = () => {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform1f(at('sweep'), state.sweep);
      gl.uniform1f(at('fixed_'), state.fixed);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const fit = () => {
      const r = canvas.getBoundingClientRect();
      const k = Math.min(devicePixelRatio || 1, 2, Math.sqrt(2.6e6 / Math.max(1, r.width * r.height)));
      canvas.width = Math.round(r.width * k);
      canvas.height = Math.round(r.height * k);
      draw();
    };

    // Wärme, die der Zeiger hinterlässt. Kühlt von selbst ab, danach steht das Bild still.
    let warmth = 0;
    let frame = 0;
    const cool = () => {
      ink.fillStyle = 'rgba(0,0,0,.04)';
      ink.fillRect(0, 0, N, N);
      warmth -= 1;
      if (warmth <= 0) { ink.fillStyle = '#000'; ink.fillRect(0, 0, N, N); }
      gl.activeTexture(gl.TEXTURE3);
      upload(trail);
      draw();
      frame = warmth > 0 ? requestAnimationFrame(cool) : 0;
    };
    const touch = (event) => {
      if (reduced.matches || state.sweep < 1) return;
      const r = canvas.getBoundingClientRect();
      const x = (event.clientX - r.left) / r.width;
      const y = (event.clientY - r.top) / r.height;
      if (x < 0 || x > 1 || y < 0 || y > 1) return;
      const radius = clamp(r.width * 0.07, 46, 92);
      ink.save();
      ink.translate(x * N, y * N);
      ink.scale((radius / r.width) * N, (radius / r.height) * N);
      const g = ink.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, 'rgba(255,255,255,.42)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ink.fillStyle = g;
      ink.fillRect(-1, -1, 2, 2);
      ink.restore();
      warmth = 170;
      frame ||= requestAnimationFrame(cool);
    };

    const runs = {};
    const to = (key, target, ms) => new Promise((done) => {
      cancelAnimationFrame(runs[key]);
      const from = state[key];
      if (reduced.matches || !ms) { state[key] = target; draw(); return done(); }
      const begin = performance.now();
      const step = (now) => {
        const t = clamp((now - begin) / ms);
        state[key] = from + (target - from) * ease(t);
        draw();
        if (t < 1) runs[key] = requestAnimationFrame(step);
        else done();
      };
      runs[key] = requestAnimationFrame(step);
    });
    return { fit, touch, to, place, focus, shine, measure, state };
  };

  const onView = (el, run, threshold = 0.3) => {
    if (!('IntersectionObserver' in window)) return run();
    const io = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      io.disconnect();
      run();
    }, { threshold });
    io.observe(el);
  };

  const onWidth = (run) => {
    let width = innerWidth;
    addEventListener('resize', () => {
      if (innerWidth === width) return;
      width = innerWidth;
      run();
    });
  };

  const loaded = (img) => (img.complete ? Promise.resolve() : new Promise((r) => { img.onload = r; img.onerror = r; }))
    .then(() => img.decode?.()).catch(() => {});

  const press = (buttons, active) => buttons.forEach((b) => b.setAttribute('aria-pressed', String(b === active)));

  /* Eigene Website: erst normal, dann fährt die Kamera darüber */
  const hero = $('[data-heat="website"]');
  const heroSetup = async () => {
    const img = $('img', hero);
    const buttons = $$('.switch button', hero);
    const narrow = matchMedia('(max-width: 699px)');
    let view;
    const build = async () => {
      await loaded(img);
      if (!img.naturalWidth) return;
      const canvas = document.createElement('canvas');
      canvas.setAttribute('aria-hidden', 'true');
      $('canvas', hero)?.remove();
      img.closest('picture').after(canvas);
      view = narrow.matches
        ? thermal(canvas, { images: [img], width: 390, height: 844, spots: [[16, 174, 358, 115, 1], [16, 546, 358, 76, 1], [60, 737, 270, 18, 1.4]] })
        : thermal(canvas, { images: [img], width: 1440, height: 900, tex: 2048, spots: [[60, 172, 610, 190, 1], [844, 446, 446, 76, 1], [60, 622, 180, 36, 1.4]] });
      if (!view) { canvas.remove(); return; }
      view.fit();
      $('.switch', hero).hidden = false;
    };
    const show = (on, ms = 1700) => {
      hero.classList.toggle('is-hot', on);
      press(buttons, buttons[on ? 0 : 1]);
      return view?.to('sweep', on ? 1.1 : 0, ms);
    };
    await build();
    if (!view) return;
    onView($('.shot', hero), () => setTimeout(() => show(true, 1900), 350), 0.15);
    buttons.forEach((b, i) => b.addEventListener('click', () => show(i === 0, 1200)));
    hero.addEventListener('pointermove', (e) => view.touch(e), { passive: true });
    hero.addEventListener('pointerdown', (e) => view.touch(e), { passive: true });
    $$('.notes li', hero).forEach((li, i) => {
      li.addEventListener('pointerenter', () => view.focus(i));
      li.addEventListener('pointerleave', () => view.focus(-1));
    });
    onWidth(() => view.fit());
    narrow.addEventListener('change', async () => { await build(); show(buttons[0].getAttribute('aria-pressed') === 'true', 0); });
  };

  /* Befund: heiß, repariert, kalt */
  const fix = $('[data-heat="befund"]');
  const fixSetup = async () => {
    const [before, after] = $$('img', fix);
    const buttons = $$('.switch button', fix);
    await Promise.all([loaded(before), loaded(after)]);
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    $('.phone', fix).append(canvas);
    const view = before.naturalWidth && after.naturalWidth && thermal(canvas, { images: [before, after], width: 390, height: 664, spots: [[16, 475, 358, 173, 0.9]] });
    if (!view) canvas.remove();
    view?.fit();
    view?.to('sweep', 1.1, 0);
    // Erst kühlt die Stelle ab, dann zieht sich das Wärmebild zurück
    let turn = 0;
    const show = async (done) => {
      const mine = ++turn;
      fix.classList.toggle('is-fixed', done);
      press(buttons, buttons[done ? 1 : 0]);
      if (!view) return;
      if (!done) await view.to('sweep', 1.1, 900);
      if (mine === turn) await view.to('fixed', done ? 1 : 0, 1300);
      if (done && mine === turn) await view.to('sweep', 0, 1100);
    };
    let asked = false;
    buttons.forEach((b, i) => b.addEventListener('click', () => { asked = true; show(i === 1); }));
    // Einmal von selbst reparieren, danach entscheidet der Besucher
    if (!reduced.matches) onView($('.phone', fix), () => setTimeout(() => asked || show(true), 2200), 0.7);
    canvas.addEventListener('pointermove', (e) => view?.touch(e), { passive: true });
    onWidth(() => view?.fit());
  };

  /* Schluss: der wärmste Ort ist der Button */
  const end = $('.end');
  const endSetup = () => {
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    end.prepend(canvas);
    const view = thermal(canvas, { images: [null], width: 1440, height: 700, tex: 64, spread: 3.8, spots: [] });
    if (!view) return canvas.remove();
    view.state.sweep = 1.1;
    end.addEventListener('pointermove', (e) => view.touch(e), { passive: true });
    new ResizeObserver(() => {
      const a = end.getBoundingClientRect();
      const b = $('.btn', end).getBoundingClientRect();
      view.measure(a.width, a.height);
      view.place([[b.left - a.left + b.width * 0.2, b.top - a.top, b.width * 0.6, b.height, 1]]);
      // Schmal liegt Text direkt am Button: dort nur so warm, dass Weiß lesbar bleibt
      view.shine(a.width < 1100 ? 0.04 : 0.36);
      view.fit();
    }).observe(end);
  };

  if (hero) heroSetup();
  if (fix) onView(fix, fixSetup, 0);
  if (end) onView(end, endSetup, 0);

  const scores = $('.scores');
  if (scores && !reduced.matches) {
    scores.classList.add('is-waiting');
    onView(scores, () => scores.classList.remove('is-waiting'), 0.25);
  }

  /* Buttons werden dort heißer, wo der Zeiger sie berührt */
  $$('.btn').forEach((b) => b.addEventListener('pointermove', (e) => {
    const r = b.getBoundingClientRect();
    b.style.setProperty('--x', `${e.clientX - r.left}px`);
    b.style.setProperty('--y', `${e.clientY - r.top}px`);
  }, { passive: true }));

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

})();
