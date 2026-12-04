// WRATH website: CRT screen with a wheel of VHS tapes.
(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const screen = document.getElementById('screen');
  const $ = id => document.getElementById(id);

  // ---------------------------------------------------------------------------
  // HUD: running timecode, local clock, black & white switch
  // ---------------------------------------------------------------------------
  const t0 = performance.now();
  const pad = n => String(n).padStart(2, '0');
  setInterval(() => {
    const s = Math.floor((performance.now() - t0) / 1000);
    $('timecode').textContent = `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
  }, 250);

  const clockFmt = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZoneName: 'short' });
  const tick = () => { $('clock').textContent = clockFmt.format(new Date()).replace(/GMT\+?0?$/, 'GMT'); };
  tick(); setInterval(tick, 10000);

  $('bw').addEventListener('click', () => {
    const on = screen.classList.toggle('bw');
    $('bw').textContent = `B&W [${on ? 'ON' : 'OFF'}]`;
  });

  // ---------------------------------------------------------------------------
  // Hell sky behind the tapes: drifting fire-lit clouds, embers, lightning
  // ---------------------------------------------------------------------------
  const cv = $('sky'), cx = cv.getContext('2d'), PIX = 4;
  let W = 0, H = 0, clouds, embers = [], flash = 0, nextStrike = 3;

  function noise(per) {
    const R = new Float32Array(per * 64).map(() => Math.random());
    const at = (x, y) => R[((y % 64) * per) + (((x % per) + per) % per)];
    const s = v => v * v * (3 - 2 * v);
    return (x, y) => {
      const xi = Math.floor(x), yi = Math.floor(y), xf = s(x - xi), yf = s(y - yi);
      const a = at(xi, yi), b = at(xi + 1, yi), c = at(xi, yi + 1), d = at(xi + 1, yi + 1);
      return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
    };
  }
  function buildClouds() {
    const off = document.createElement('canvas'); off.width = W; off.height = H;
    const ox = off.getContext('2d'), img = ox.createImageData(W, H), d = img.data;
    const octs = [12, 24, 48].map(p => noise(p));
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let v = 0, amp = .55;
      octs.forEach((n, k) => { const p = [12, 24, 48][k]; v += n(x / W * p, y / W * p * 2) * amp; amp *= .5; });
      v = Math.max(0, (v - .45) * 2.2);
      const fy = y / H, i = (y * W + x) * 4;
      d[i] = 150; d[i + 1] = 28 + 40 * v; d[i + 2] = 14;
      d[i + 3] = Math.min(255, 255 * v * (.15 + fy * .7));
    }
    ox.putImageData(img, 0, 0); return off;
  }
  const ember = any => ({ x: Math.random() * W, y: any ? Math.random() * H : H + 2, v: 3 + Math.random() * 9, p: Math.random() * 6.3 });
  function resizeSky() {
    W = Math.ceil(cv.clientWidth / PIX); H = Math.ceil(cv.clientHeight / PIX);
    cv.width = W; cv.height = H; clouds = buildClouds();
    embers = Array.from({ length: Math.round(W * .25) }, () => ember(true));
  }
  function drawSky(t, dt) {
    cx.clearRect(0, 0, W, H);
    const sx = -((t * 1.6) % W);
    cx.drawImage(clouds, sx, 0); cx.drawImage(clouds, sx + W, 0);
    cx.globalCompositeOperation = 'lighter';
    for (const e of embers) {
      e.y -= e.v * dt; e.x += Math.sin(t + e.p) * 4 * dt;
      if (e.y < -2) Object.assign(e, ember(false));
      const b = .5 + .5 * Math.sin(t * 6 + e.p * 3);
      cx.fillStyle = `rgba(255,${90 + b * 70 | 0},30,${(e.y / H) * (.35 + b * .65)})`;
      cx.fillRect(e.x | 0, e.y | 0, 1, 1);
    }
    cx.globalCompositeOperation = 'source-over';
    if (!reduced) {
      nextStrike -= dt;
      if (nextStrike <= 0) {
        flash = 1; nextStrike = 5 + Math.random() * 7;
        screen.classList.add('flash'); setTimeout(() => screen.classList.remove('flash'), 90);
      }
    }
    if (flash > 0) { cx.fillStyle = `rgba(255,215,205,${flash * flash * .3})`; cx.fillRect(0, 0, W, H); flash = Math.max(0, flash - dt * 3); }
  }
  resizeSky();

  // ---------------------------------------------------------------------------
  // Tape wheel
  // ---------------------------------------------------------------------------
  const stage = $('stage');
  const tapes = [...stage.querySelectorAll('.tape')];
  const n = tapes.length;
  let pos = 0, target = 0, shown = -1;
  const wrap = d => ((d % n) + n + n / 2) % n - n / 2;          // -n/2 .. n/2
  const current = () => ((Math.round(target) % n) + n) % n;

  function layout() {
    const tw = tapes[0].offsetWidth, R = tw * 4.3, STEP = .3;
    tapes.forEach((t, i) => {
      const d = wrap(i - pos), ad = Math.abs(d), a = d * STEP;
      const x = Math.sin(a) * R, y = (1 - Math.cos(a)) * R;
      t.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${a.toFixed(4)}rad) scale(${(1 - Math.min(ad, 3) * .03).toFixed(3)})`;
      t.style.filter = `brightness(${Math.max(.12, 1 - ad * .72).toFixed(3)})`;
      t.style.opacity = ad > 2.4 ? Math.max(0, 1 - (ad - 2.4) * 1.6).toFixed(3) : 1;
      t.style.zIndex = 100 - Math.round(ad * 10);
      t.setAttribute('aria-hidden', ad > .5);
    });
  }

  const cap = document.querySelector('.caption');
  function caption() {
    const i = current();
    if (i === shown) return;
    shown = i;
    const t = tapes[i];
    $('capName').textContent = t.dataset.name;
    $('capDesc').textContent = t.dataset.desc;
    $('capTags').textContent = t.dataset.tags;
    cap.dataset.accent = t.dataset.accent;
    cap.classList.remove('swap'); void cap.offsetWidth; cap.classList.add('swap');
  }

  function go(i) { target += wrap(i - target); caption(); }
  function step(dir) { target = Math.round(target) + dir; caption(); }

  // wheel / trackpad
  let acc = 0, lock = 0;
  stage.addEventListener('wheel', e => {
    e.preventDefault();
    if (!player.hidden) return;
    acc += Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
    const now = performance.now();
    if (Math.abs(acc) > 35 && now > lock) { step(Math.sign(acc)); acc = 0; lock = now + 260; }
  }, { passive: false });

  // drag / swipe, and click
  let drag = null;
  stage.addEventListener('pointerdown', e => {
    drag = { x: e.clientX, start: target, moved: false, id: e.pointerId };
  });
  addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    if (Math.abs(dx) > 6) { drag.moved = true; stage.classList.add('dragging'); }
    if (drag.moved) target = drag.start - dx / (tapes[0].offsetWidth * 1.25);
  });
  addEventListener('pointerup', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const wasDrag = drag.moved; drag = null; stage.classList.remove('dragging');
    if (wasDrag) { target = Math.round(target); caption(); return; }
    const tape = e.target.closest && e.target.closest('.tape');
    if (!tape) return;
    const i = tapes.indexOf(tape);
    if (i === current()) open(i); else go(i);
  });

  document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', e => {
    e.preventDefault(); close(); go(+b.dataset.go);
  }));

  addEventListener('keydown', e => {
    if (e.key === 'Escape') return close();
    if (!player.hidden) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') step(1);
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') step(-1);
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(current()); }
  });

  // ---------------------------------------------------------------------------
  // Player: the tape opens on the screen
  // ---------------------------------------------------------------------------
  const player = $('player'), body = $('playerBody');
  function open(i) {
    const t = tapes[i];
    body.replaceChildren(document.getElementById('tape-' + i).content.cloneNode(true));
    player.dataset.accent = t.dataset.accent;
    $('playName').textContent = `Tape 0${i + 1} — ${t.dataset.name}`;
    player.hidden = false;
    body.scrollTop = 0;
    wireTracks();
    $('eject').focus({ preventScroll: true });
  }
  function close() {
    if (player.hidden) return;
    stopAudio();
    player.hidden = true;
  }
  $('eject').addEventListener('click', close);

  // soundtrack
  const audio = new Audio(); audio.preload = 'none';
  let playing = null;
  const fmt = s => `${Math.floor(s / 60)}:${pad(Math.floor(s % 60))}`;
  function wireTracks() {
    body.querySelectorAll('.track').forEach(tr => {
      const time = tr.querySelector('time'); tr.dataset.total = time.textContent;
      tr.querySelector('.play').addEventListener('click', () => {
        if (playing === tr) { audio.paused ? audio.play() : audio.pause(); return; }
        if (playing) reset(playing);
        playing = tr; audio.src = tr.dataset.src; audio.play();
      });
      const bar = tr.querySelector('.bar');
      bar.addEventListener('click', e => { if (playing === tr && audio.duration) audio.currentTime = e.offsetX / bar.clientWidth * audio.duration; });
    });
  }
  function reset(tr) { tr.classList.remove('playing'); tr.querySelector('.bar i').style.width = 0; tr.querySelector('time').textContent = tr.dataset.total; }
  function stopAudio() { audio.pause(); if (playing) reset(playing); playing = null; }
  audio.addEventListener('play', () => playing && playing.classList.add('playing'));
  audio.addEventListener('pause', () => playing && playing.classList.remove('playing'));
  audio.addEventListener('ended', () => { if (playing) reset(playing); playing = null; });
  audio.addEventListener('timeupdate', () => {
    if (!playing || !audio.duration) return;
    playing.querySelector('.bar i').style.width = (audio.currentTime / audio.duration * 100) + '%';
    playing.querySelector('time').textContent = fmt(audio.currentTime);
  });

  // ---------------------------------------------------------------------------
  // Main loop
  // ---------------------------------------------------------------------------
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    pos += (target - pos) * (reduced ? 1 : Math.min(1, dt * 9));
    if (Math.abs(target - pos) < .0005) pos = target;
    layout();
    if (!document.hidden) drawSky((now - t0) / 1000, dt);
    requestAnimationFrame(frame);
  }
  new ResizeObserver(() => { resizeSky(); layout(); }).observe(screen);
  caption(); layout(); requestAnimationFrame(frame);
})();
