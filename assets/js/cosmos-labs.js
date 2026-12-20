(function () {
  'use strict';

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const prefersReducedMotion = () => reducedMotionQuery.matches;

  function getPalette() {
    const rootStyle = getComputedStyle(document.documentElement);
    const isDark = document.documentElement.getAttribute('data-bs-theme') === 'dark';
    const preset = document.documentElement.getAttribute('data-td-preset') || 'paper';
    const bg = rootStyle.getPropertyValue('--bs-body-bg').trim() || (isDark ? '#161513' : '#faf9f5');
    const ink = rootStyle.getPropertyValue('--bs-body-color').trim() || (isDark ? '#ece9e3' : '#1f1e1c');
    const muted = rootStyle.getPropertyValue('--bs-secondary-color').trim() || (isDark ? '#a8a29a' : '#5c5852');
    const cobalt = rootStyle.getPropertyValue('--cs-cobalt').trim() || (isDark ? '#7cb5f2' : '#1d4e89');
    const copper = rootStyle.getPropertyValue('--cs-copper').trim() || (isDark ? '#e6a15c' : '#a85d24');
    const grid = isDark ? 'rgba(255,255,255,0.10)' : 'rgba(29,78,137,0.12)';
    const gridStrong = isDark ? 'rgba(255,255,255,0.22)' : 'rgba(29,78,137,0.28)';
    const teal = isDark ? '#5eead4' : '#0f766e';
    const rose = isDark ? '#fda4af' : '#be123c';
    const violet = isDark ? '#c4b5fd' : '#6d28d9';
    const mono = rootStyle.getPropertyValue('--td-code-font-family').trim() || 'monospace';
    const sans = rootStyle.getPropertyValue('--td-ui-font-family').trim() || 'sans-serif';
    return { isDark, preset, bg, ink, muted, cobalt, copper, grid, gridStrong, teal, rose, violet, mono, sans };
  }

  function setupCanvas(canvas) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const cssW = Math.max(300, Math.round(rect.width || canvas.width || 760));
    const aspect = (canvas.height || 340) / (canvas.width || 760);
    const cssH = Math.max(220, Math.round(cssW * aspect));
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w: cssW, h: cssH };
  }

  function setStat(root, key, value) {
    const el = root.querySelector('[data-stat="' + key + '"]');
    if (el) el.textContent = value;
  }

  function setOut(root, key, value) {
    const el = root.querySelector('[data-out="' + key + '"]');
    if (el) el.textContent = value;
  }

  function bindVisibility(el, onChange) {
    if (!('IntersectionObserver' in window)) {
      onChange(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          onChange(entry.isIntersecting);
        }
      },
      { threshold: 0.08 }
    );
    io.observe(el);
  }

  const themeListeners = [];
  function onThemeChange(fn) {
    themeListeners.push(fn);
  }

  const themeObserver = new MutationObserver(() => {
    for (const fn of themeListeners) fn();
  });
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-bs-theme', 'data-td-preset'],
  });

  /* ------------------------------------------------------------------------
     0. 首页交互式轨道图控制
     ------------------------------------------------------------------------ */
  function initOrbit(panel) {
    const nodes = Array.from(panel.querySelectorAll('[data-orbit-label]'));
    const readout = panel.querySelector('[data-orbit-readout]');
    const toggleBtn = panel.querySelector('[data-orbit-toggle]');

    if (prefersReducedMotion()) {
      panel.setAttribute('data-paused', 'true');
      if (toggleBtn) toggleBtn.textContent = '开启波纹';
    }

    function activate(node) {
      for (const n of nodes) n.removeAttribute('data-active');
      node.setAttribute('data-active', 'true');
      if (!readout) return;
      const label = node.getAttribute('data-orbit-label') || '';
      const q = node.getAttribute('data-orbit-question') || '';
      readout.textContent = '';
      const strong = document.createElement('strong');
      strong.textContent = label;
      readout.appendChild(strong);
      readout.appendChild(document.createTextNode('：' + q));
    }

    for (const node of nodes) {
      node.addEventListener('mouseenter', () => activate(node));
      node.addEventListener('focus', () => activate(node));
    }

    if (toggleBtn) {
      toggleBtn.addEventListener('click', () => {
        const paused = panel.getAttribute('data-paused') === 'true';
        if (paused) {
          panel.removeAttribute('data-paused');
          toggleBtn.textContent = '暂停波纹';
        } else {
          panel.setAttribute('data-paused', 'true');
          toggleBtn.textContent = '开启波纹';
        }
      });
    }
  }

  /* ------------------------------------------------------------------------
     1. 光速分片与 Halo 边界交换仿真器 (light-sharding)
     ------------------------------------------------------------------------ */
  function initLightSharding(root) {
    const canvas = root.querySelector('canvas');
    if (!canvas) return;
    let { ctx, w, h } = setupCanvas(canvas);
    const cols = 16;
    const rows = 8;
    const total = cols * rows;
    let mode = 'einstein'; // 'einstein' | 'newton'
    let speed = 2;
    let tick = 0;
    let playing = !prefersReducedMotion();
    let visible = true;
    let waves = [{ cx: 4, cy: 4, startTick: 0, colorKey: 'cobalt' }];
    let flashTicks = 0;
    let lastTime = 0;

    const btnEinstein = root.querySelector('[data-action="mode-einstein"]');
    const btnNewton = root.querySelector('[data-action="mode-newton"]');
    const btnPlay = root.querySelector('[data-action="toggle-play"]');
    const btnPulse = root.querySelector('[data-action="pulse"]');
    const btnReset = root.querySelector('[data-action="reset"]');
    const speedInput = root.querySelector('[data-param="speed"]');

    if (btnPlay) btnPlay.textContent = playing ? '暂停' : '运行';

    function updateTelemetry() {
      setStat(root, 'tick', String(tick));
      if (mode === 'einstein') {
        setStat(root, 'mode', '邻域 Halo 边界交换');
        setStat(root, 'cost', 'O(4N) ≈ ' + total * 4 + ' 条局域边');
        setStat(root, 'lookahead', '安全窗口 Δt = Δx / c');
      } else {
        setStat(root, 'mode', '全局屏障广播（无分片）');
        setStat(root, 'cost', 'O(N²) ≈ ' + total * (total - 1) + ' 条全局边');
        setStat(root, 'lookahead', '0（全宇宙锁步等待）');
      }
    }

    function setMode(next) {
      mode = next;
      if (btnEinstein) {
        btnEinstein.classList.toggle('is-active', mode === 'einstein');
        btnEinstein.setAttribute('aria-pressed', String(mode === 'einstein'));
      }
      if (btnNewton) {
        btnNewton.classList.toggle('is-active', mode === 'newton');
        btnNewton.setAttribute('aria-pressed', String(mode === 'newton'));
      }
      if (mode === 'newton') flashTicks = 6;
      updateTelemetry();
      draw();
    }

    function addWave(cx, cy) {
      waves.push({
        cx,
        cy,
        startTick: tick,
        colorKey: waves.length % 2 === 0 ? 'cobalt' : 'copper',
      });
      if (waves.length > 5) waves.shift();
      if (mode === 'newton') flashTicks = 6;
      draw();
    }

    function draw() {
      const p = getPalette();
      ctx.fillStyle = p.bg;
      ctx.fillRect(0, 0, w, h);

      const padX = 24;
      const padY = 24;
      const gridW = w - padX * 2;
      const gridH = h - padY * 2;
      const cellW = gridW / cols;
      const cellH = gridH / rows;

      // Draw shard partition quadrants (4x2 macro shards)
      ctx.strokeStyle = p.gridStrong;
      ctx.lineWidth = 1.6;
      for (let gx = 0; gx <= cols; gx += 4) {
        const x = padX + gx * cellW;
        ctx.beginPath();
        ctx.moveTo(x, padY);
        ctx.lineTo(x, padY + gridH);
        ctx.stroke();
      }
      for (let gy = 0; gy <= rows; gy += 4) {
        const y = padY + gy * cellH;
        ctx.beginPath();
        ctx.moveTo(padX, y);
        ctx.lineTo(padX + gridW, y);
        ctx.stroke();
      }

      // Evaluate cells
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = padX + c * cellW;
          const y = padY + r * cellH;
          let heat = 0;
          let isFront = false;
          let tint = p.cobalt;

          if (mode === 'newton') {
            heat = flashTicks > 0 ? 0.32 : 0.14;
            tint = p.rose;
          } else {
            for (const wv of waves) {
              const dist = Math.hypot(c - wv.cx, r - wv.cy);
              const radius = (tick - wv.startTick) * (speed * 0.35);
              if (dist <= radius) {
                const age = Math.max(0, 1 - (radius - dist) / 7);
                if (age > heat) {
                  heat = age;
                  tint = wv.colorKey === 'cobalt' ? p.cobalt : p.copper;
                }
                if (Math.abs(dist - radius) < 0.85) isFront = true;
              }
            }
          }

          if (heat > 0.02) {
            ctx.fillStyle = tint;
            ctx.globalAlpha = isFront ? 0.62 : Math.min(0.38, heat * 0.42);
            ctx.fillRect(x + 1.5, y + 1.5, cellW - 3, cellH - 3);
            ctx.globalAlpha = 1;
          }

          ctx.strokeStyle = p.grid;
          ctx.lineWidth = 1;
          ctx.strokeRect(x, y, cellW, cellH);

          // Halo neighbor arrows on wavefront in Einstein mode
          if (mode === 'einstein' && isFront) {
            ctx.strokeStyle = tint;
            ctx.lineWidth = 1.6;
            ctx.strokeRect(x + 2, y + 2, cellW - 4, cellH - 4);
          }
        }
      }

      // Draw event origins and Newton global sync mesh
      ctx.save();
      ctx.beginPath();
      ctx.rect(padX, padY, gridW, gridH);
      ctx.clip();
      for (const wv of waves) {
        const ox = padX + (wv.cx + 0.5) * cellW;
        const oy = padY + (wv.cy + 0.5) * cellH;

        if (mode === 'newton') {
          ctx.strokeStyle = p.rose;
          ctx.globalAlpha = flashTicks > 0 ? 0.35 : 0.15;
          ctx.lineWidth = 1;
          for (let r = 0; r < rows; r += 2) {
            for (let c = 0; c < cols; c += 2) {
              const tx = padX + (c + 0.5) * cellW;
              const ty = padY + (r + 0.5) * cellH;
              ctx.beginPath();
              ctx.moveTo(ox, oy);
              ctx.lineTo(tx, ty);
              ctx.stroke();
            }
          }
          ctx.globalAlpha = 1;
        } else {
          const radiusPx = (tick - wv.startTick) * (speed * 0.35) * ((cellW + cellH) / 2);
          if (radiusPx > 4 && radiusPx < Math.max(gridW, gridH) * 1.15) {
            ctx.strokeStyle = wv.colorKey === 'cobalt' ? p.cobalt : p.copper;
            ctx.lineWidth = 2;
            ctx.setLineDash([5, 4]);
            ctx.beginPath();
            ctx.arc(ox, oy, radiusPx, 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);
          }
        }

        ctx.fillStyle = mode === 'newton' ? p.rose : p.copper;
        ctx.beginPath();
        ctx.arc(ox, oy, 5.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Corner legend label (responsive for narrow mobile screens)
      ctx.fillStyle = p.muted;
      ctx.font = '600 ' + (w < 460 ? '11px ' : '12px ') + p.mono;
      const banner =
        w < 460
          ? mode === 'einstein'
            ? 'EINSTEIN · 邻域 Halo 交换'
            : 'NEWTON · 全局屏障同步 (' + total + ' 节点)'
          : mode === 'einstein'
          ? 'EINSTEIN SHARDING · 仅与邻域交换边界（光锥外安全并行）'
          : 'NEWTON GLOBAL LOCK · 任一扰动瞬间拉停全部 ' + total + ' 个节点';
      ctx.fillText(banner, padX, 16);
    }

    function stepLoop(ts) {
      if (playing && visible && ts - lastTime > 260) {
        lastTime = ts;
        tick += 1;
        if (flashTicks > 0) flashTicks -= 1;
        if (mode === 'einstein' && tick % 28 === 0) {
          addWave(Math.floor(Math.random() * cols), Math.floor(Math.random() * rows));
        }
        updateTelemetry();
        draw();
      }
      requestAnimationFrame(stepLoop);
    }

    canvas.addEventListener('click', (e) => {
      const rect = canvas.getBoundingClientRect();
      const padX = 24;
      const padY = 24;
      const rx = ((e.clientX - rect.left) / rect.width) * w - padX;
      const ry = ((e.clientY - rect.top) / rect.height) * h - padY;
      const c = Math.max(0, Math.min(cols - 1, Math.floor((rx / (w - padX * 2)) * cols)));
      const r = Math.max(0, Math.min(rows - 1, Math.floor((ry / (h - padY * 2)) * rows)));
      addWave(c, r);
    });

    if (btnEinstein) btnEinstein.addEventListener('click', () => setMode('einstein'));
    if (btnNewton) btnNewton.addEventListener('click', () => setMode('newton'));
    if (speedInput) {
      speedInput.addEventListener('input', () => {
        speed = Number(speedInput.value);
        setOut(root, 'speed', speed + ' 格/步');
        draw();
      });
    }
    if (btnPlay) {
      btnPlay.addEventListener('click', () => {
        playing = !playing;
        btnPlay.textContent = playing ? '暂停' : '运行';
      });
    }
    if (btnPulse) {
      btnPulse.addEventListener('click', () => {
        addWave(Math.floor(Math.random() * cols), Math.floor(Math.random() * rows));
      });
    }
    if (btnReset) {
      btnReset.addEventListener('click', () => {
        tick = 0;
        waves = [{ cx: 4, cy: 4, startTick: 0, colorKey: 'cobalt' }];
        updateTelemetry();
        draw();
      });
    }

    window.addEventListener('resize', () => {
      ({ ctx, w, h } = setupCanvas(canvas));
      draw();
    });
    onThemeChange(draw);
    bindVisibility(root, (v) => {
      visible = v;
    });

    updateTelemetry();
    draw();
    requestAnimationFrame(stepLoop);
  }

  /* ------------------------------------------------------------------------
     2. 闵可夫斯基光锥与洛伦兹变换仿真器 (minkowski-cone)
     ------------------------------------------------------------------------ */
  function initMinkowskiCone(root) {
    const canvas = root.querySelector('canvas');
    if (!canvas) return;
    let { ctx, w, h } = setupCanvas(canvas);
    let beta = 0;

    const betaInput = root.querySelector('[data-param="beta"]');
    const btnNeg = root.querySelector('[data-action="preset-neg"]');
    const btnZero = root.querySelector('[data-action="preset-zero"]');
    const btnPos = root.querySelector('[data-action="preset-pos"]');

    const events = [
      { id: 'O', x: 0, t: 0, kind: 'origin', label: 'O (0, 0)' },
      { id: 'A', x: 0.25, t: 0.65, kind: 'timelike', label: 'A (未来光锥内)' },
      { id: 'P', x: -0.62, t: 0.12, kind: 'spacelike', label: 'P (类空左侧)' },
      { id: 'Q', x: 0.62, t: 0.12, kind: 'spacelike', label: 'Q (类空右侧)' },
    ];

    function lorentz(ev, b) {
      const gamma = 1 / Math.sqrt(1 - b * b);
      return {
        x: gamma * (ev.x - b * ev.t),
        t: gamma * (ev.t - b * ev.x),
      };
    }

    function updatePresets() {
      if (btnNeg) btnNeg.classList.toggle('is-active', Math.abs(beta + 0.6) < 0.02);
      if (btnZero) btnZero.classList.toggle('is-active', Math.abs(beta) < 0.02);
      if (btnPos) btnPos.classList.toggle('is-active', Math.abs(beta - 0.6) < 0.02);
    }

    function draw() {
      const p = getPalette();
      ctx.fillStyle = p.bg;
      ctx.fillRect(0, 0, w, h);

      const cx = w * 0.5;
      const cy = h * 0.56;
      const scale = Math.min(w * 0.34, h * 0.42);
      const gamma = 1 / Math.sqrt(1 - beta * beta);

      // Light cone shaded regions (future & past)
      ctx.fillStyle = p.cobalt;
      ctx.globalAlpha = 0.09;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx - scale * 1.1, cy - scale * 1.1);
      ctx.lineTo(cx + scale * 1.1, cy - scale * 1.1);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx - scale * 0.85, cy + scale * 0.85);
      ctx.lineTo(cx + scale * 0.85, cy + scale * 0.85);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;

      // Rest axes (x, ct)
      ctx.strokeStyle = p.gridStrong;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(cx - scale * 1.35, cy);
      ctx.lineTo(cx + scale * 1.35, cy);
      ctx.moveTo(cx, cy + scale * 0.85);
      ctx.lineTo(cx, cy - scale * 1.15);
      ctx.stroke();

      // Light cone rays (x = ±ct)
      ctx.strokeStyle = p.copper;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(cx - scale * 1.05, cy - scale * 1.05);
      ctx.lineTo(cx + scale * 0.8, cy + scale * 0.8);
      ctx.moveTo(cx + scale * 1.05, cy - scale * 1.05);
      ctx.lineTo(cx - scale * 0.8, cy + scale * 0.8);
      ctx.stroke();
      ctx.setLineDash([]);

      // Moving observer axes (x', ct') — scissor angle = atan(beta)
      const len = scale * 1.05;
      ctx.strokeStyle = p.cobalt;
      ctx.lineWidth = 2;
      // ct' axis: x = beta * t
      ctx.beginPath();
      ctx.moveTo(cx - beta * len * 0.65, cy + len * 0.65);
      ctx.lineTo(cx + beta * len, cy - len);
      ctx.stroke();
      // x' axis (simultaneity slice t' = 0): t = beta * x
      ctx.beginPath();
      ctx.moveTo(cx - len * 1.15, cy + beta * len * 1.15);
      ctx.lineTo(cx + len * 1.15, cy - beta * len * 1.15);
      ctx.stroke();

      // Simultaneity guide lines through P and Q
      const pL = lorentz(events[2], beta);
      const qL = lorentz(events[3], beta);
      ctx.strokeStyle = p.violet;
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = 1.2;
      ctx.setLineDash([3, 4]);
      for (const ev of [events[2], events[3]]) {
        const ex = cx + ev.x * scale;
        const ey = cy - ev.t * scale;
        // line parallel to x' axis
        ctx.beginPath();
        ctx.moveTo(ex - scale * 0.55, ey + beta * scale * 0.55);
        ctx.lineTo(ex + scale * 0.55, ey - beta * scale * 0.55);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;

      // Axis labels
      ctx.fillStyle = p.muted;
      ctx.font = '600 12px ' + p.mono;
      ctx.fillText('ct', cx + 6, cy - scale * 1.04);
      ctx.fillText('x', cx + scale * 1.24, cy - 6);
      ctx.fillStyle = p.copper;
      ctx.fillText('光锥 x = +ct', cx + scale * 0.64, cy - scale * 0.92);
      ctx.fillStyle = p.cobalt;
      ctx.fillText("ct' (观察者世界线)", cx + beta * len + 8, cy - len + 6);
      ctx.fillText("x' (同时面 t'=0)", cx + len * 0.62, cy - beta * len * 0.62 - 8);

      // Draw events
      for (const ev of events) {
        const ex = cx + ev.x * scale;
        const ey = cy - ev.t * scale;
        const tr = lorentz(ev, beta);
        ctx.fillStyle =
          ev.kind === 'origin' ? p.copper : ev.kind === 'timelike' ? p.teal : p.violet;
        ctx.beginPath();
        ctx.arc(ex, ey, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = p.bg;
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = p.ink;
        ctx.font = '600 12px ' + p.sans;
        const offsetX = ev.x < 0 ? -125 : 11;
        const offsetY = ev.id === 'O' ? 18 : -6;
        ctx.fillText(ev.label + "  t'=" + tr.t.toFixed(2), ex + offsetX, ey + offsetY);
      }

      // Causal arrow O -> A
      ctx.strokeStyle = p.teal;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + events[1].x * scale, cy - events[1].t * scale);
      ctx.stroke();

      // Telemetry
      const aL = lorentz(events[1], beta);
      setStat(root, 'gamma', gamma.toFixed(3));
      setStat(root, 'timelike', "O → A 恒成立 (t'_A = " + aL.t.toFixed(2) + ' > 0)');
      const diffPQ = qL.t - pL.t;
      if (Math.abs(diffPQ) < 0.02) {
        setStat(root, 'spacelike', "P 与 Q 同时 (Δt' = 0.00)");
        setStat(root, 'lamport', 'P ∥ Q（无因果偏序）');
      } else if (diffPQ > 0) {
        setStat(root, 'spacelike', "P 先于 Q (t'_P < t'_Q)");
        setStat(root, 'lamport', 'P ∥ Q（参考系重排）');
      } else {
        setStat(root, 'spacelike', "Q 先于 P (t'_Q < t'_P)");
        setStat(root, 'lamport', 'P ∥ Q（参考系翻转！）');
      }
      updatePresets();
    }

    function setBeta(next) {
      beta = Math.max(-0.8, Math.min(0.8, next));
      if (betaInput) betaInput.value = String(Math.round(beta * 100));
      setOut(root, 'beta', (beta >= 0 ? '+' : '') + beta.toFixed(2) + ' c');
      draw();
    }

    if (betaInput) {
      betaInput.addEventListener('input', () => setBeta(Number(betaInput.value) / 100));
    }
    if (btnNeg) btnNeg.addEventListener('click', () => setBeta(-0.6));
    if (btnZero) btnZero.addEventListener('click', () => setBeta(0));
    if (btnPos) btnPos.addEventListener('click', () => setBeta(0.6));

    window.addEventListener('resize', () => {
      ({ ctx, w, h } = setupCanvas(canvas));
      draw();
    });
    onThemeChange(draw);
    setBeta(0);
  }

  /* ------------------------------------------------------------------------
     3. 四维速度预算圆与固有时双时钟 (time-budget)
     ------------------------------------------------------------------------ */
  function initTimeBudget(root) {
    const canvas = root.querySelector('canvas');
    if (!canvas) return;
    let { ctx, w, h } = setupCanvas(canvas);
    let beta = 0.6;
    let coordTime = 0;
    let properTime = 0;
    let playing = !prefersReducedMotion();
    let visible = true;
    let lastTs = 0;

    const betaInput = root.querySelector('[data-param="beta"]');
    const btnPlay = root.querySelector('[data-action="toggle-play"]');
    if (btnPlay) btnPlay.textContent = playing ? '暂停' : '运行';

    function drawClock(cx, cy, r, angle, title, sub, accent, p) {
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();

      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        ctx.strokeStyle = p.gridStrong;
        ctx.lineWidth = i % 3 === 0 ? 2 : 1;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * (r - 8), cy + Math.sin(a) * (r - 8));
        ctx.lineTo(cx + Math.cos(a) * (r - 2), cy + Math.sin(a) * (r - 2));
        ctx.stroke();
      }

      const handA = angle - Math.PI / 2;
      ctx.strokeStyle = accent;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(handA) * (r - 13), cy + Math.sin(handA) * (r - 13));
      ctx.stroke();

      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(cx, cy, 4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = p.ink;
      ctx.font = '700 13px ' + p.sans;
      ctx.textAlign = 'center';
      ctx.fillText(title, cx, cy + r + 22);
      ctx.fillStyle = p.muted;
      ctx.font = '600 12px ' + p.mono;
      ctx.fillText(sub, cx, cy + r + 39);
      ctx.textAlign = 'left';
    }

    function draw() {
      const p = getPalette();
      ctx.fillStyle = p.bg;
      ctx.fillRect(0, 0, w, h);

      const dtau = Math.sqrt(Math.max(0, 1 - beta * beta));
      const gamma = dtau > 0.0001 ? 1 / dtau : Infinity;

      // Left side: Quarter-circle budget diagram
      const ox = Math.min(72, w * 0.1);
      const oy = h - 54;
      const radius = Math.min(w * 0.34, h - 98);

      // Axes
      ctx.strokeStyle = p.gridStrong;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(ox + radius + 24, oy);
      ctx.moveTo(ox, oy);
      ctx.lineTo(ox, oy - radius - 22);
      ctx.stroke();

      // Quarter circle arc
      ctx.strokeStyle = p.cobalt;
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(ox, oy, radius, -Math.PI / 2, 0);
      ctx.stroke();
      ctx.setLineDash([]);

      // Vector endpoint
      const vx = ox + beta * radius;
      const vy = oy - dtau * radius;

      // Projections
      ctx.strokeStyle = p.copper;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(vx, oy);
      ctx.stroke();

      ctx.strokeStyle = p.teal;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(vx, oy);
      ctx.lineTo(vx, vy);
      ctx.stroke();

      // Hypotenuse (fixed budget c)
      ctx.strokeStyle = p.cobalt;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(vx, vy);
      ctx.stroke();

      ctx.fillStyle = p.cobalt;
      ctx.beginPath();
      ctx.arc(vx, vy, 6.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = p.ink;
      ctx.font = '600 12px ' + p.mono;
      ctx.fillText('内部时钟预算 c·dτ/dt', ox - 8, oy - radius - 28);
      ctx.fillText('空间位移预算 v', ox + radius - 45, oy + 22);
      ctx.fillStyle = p.cobalt;
      ctx.fillText('总预算 = c', ox + beta * radius * 0.45 + 10, oy - dtau * radius * 0.55);

      // Right side: Two clocks
      const rightStart = ox + radius + 58;
      const availW = Math.max(180, w - rightStart - 20);
      const clockR = Math.min(54, availW * 0.21, h * 0.26);
      const c1x = rightStart + availW * 0.28;
      const c2x = rightStart + availW * 0.76;
      const cy = h * 0.44;

      drawClock(c1x, cy, clockR, coordTime, '静止参考钟 t', coordTime.toFixed(1) + ' rad', p.cobalt, p);
      drawClock(
        c2x,
        cy,
        clockR,
        properTime,
        beta >= 0.999 ? '光子时钟 τ (冻结)' : '飞船固有时 τ',
        properTime.toFixed(1) + ' rad',
        beta >= 0.999 ? p.rose : p.teal,
        p
      );

      setStat(root, 'vx', beta.toFixed(3) + ' c');
      setStat(root, 'vt', dtau.toFixed(3) + ' c');
      setStat(root, 'sum', (beta * beta + dtau * dtau).toFixed(3) + ' c²');
      setStat(root, 'gamma', Number.isFinite(gamma) ? gamma.toFixed(3) + '×' : '∞（无内部更新）');
    }

    function setBeta(next) {
      beta = Math.max(0, Math.min(1, next));
      if (betaInput) betaInput.value = String(Math.round(beta * 100));
      setOut(root, 'beta', beta.toFixed(2) + ' c');
      draw();
    }

    function loop(ts) {
      if (lastTs && playing && visible) {
        const dt = Math.min(0.05, (ts - lastTs) / 1000);
        const rate = 1.6;
        const dtau = Math.sqrt(Math.max(0, 1 - beta * beta));
        coordTime += dt * rate;
        properTime += dt * rate * dtau;
        draw();
      }
      lastTs = ts;
      requestAnimationFrame(loop);
    }

    if (betaInput) {
      betaInput.addEventListener('input', () => setBeta(Number(betaInput.value) / 100));
    }
    const p0 = root.querySelector('[data-action="preset-0"]');
    const p866 = root.querySelector('[data-action="preset-866"]');
    const p99 = root.querySelector('[data-action="preset-99"]');
    const p100 = root.querySelector('[data-action="preset-100"]');
    if (p0) p0.addEventListener('click', () => setBeta(0));
    if (p866) p866.addEventListener('click', () => setBeta(0.866));
    if (p99) p99.addEventListener('click', () => setBeta(0.99));
    if (p100) p100.addEventListener('click', () => setBeta(1.0));
    if (btnPlay) {
      btnPlay.addEventListener('click', () => {
        playing = !playing;
        btnPlay.textContent = playing ? '暂停' : '运行';
      });
    }

    window.addEventListener('resize', () => {
      ({ ctx, w, h } = setupCanvas(canvas));
      draw();
    });
    onThemeChange(draw);
    bindVisibility(root, (v) => {
      visible = v;
    });
    setBeta(0.6);
    requestAnimationFrame(loop);
  }

  /* ------------------------------------------------------------------------
     4. 位置 ↔ 动量傅里叶双视图仪 (fourier-wavepacket)
     ------------------------------------------------------------------------ */
  function initFourierWavepacket(root) {
    const canvas = root.querySelector('canvas');
    if (!canvas) return;
    let { ctx, w, h } = setupCanvas(canvas);
    let sigma = 3.2; // in [0.8, 9.0]

    const input = root.querySelector('[data-param="sigma"]');
    const bNarrow = root.querySelector('[data-action="preset-narrow"]');
    const bMid = root.querySelector('[data-action="preset-mid"]');
    const bWide = root.querySelector('[data-action="preset-wide"]');

    function drawPanel(x0, y0, pw, ph, title, subtitle, fnEnv, fnWave, accent, p) {
      // Frame
      ctx.strokeStyle = p.gridStrong;
      ctx.lineWidth = 1;
      ctx.strokeRect(x0, y0, pw, ph);

      // Baseline
      const baseY = y0 + ph - 30;
      const midX = x0 + pw / 2;
      ctx.strokeStyle = p.gridStrong;
      ctx.beginPath();
      ctx.moveTo(x0 + 14, baseY);
      ctx.lineTo(x0 + pw - 14, baseY);
      ctx.moveTo(midX, y0 + 36);
      ctx.lineTo(midX, baseY + 6);
      ctx.stroke();

      // Envelope fill
      const samples = 180;
      ctx.beginPath();
      ctx.moveTo(x0 + 14, baseY);
      for (let i = 0; i <= samples; i++) {
        const u = (i / samples) * 2 - 1; // [-1, 1]
        const px = x0 + 14 + (i / samples) * (pw - 28);
        const val = fnEnv(u);
        const py = baseY - val * (ph - 84);
        ctx.lineTo(px, py);
      }
      ctx.lineTo(x0 + pw - 14, baseY);
      ctx.closePath();
      ctx.fillStyle = accent;
      ctx.globalAlpha = 0.18;
      ctx.fill();
      ctx.globalAlpha = 1;

      // Envelope stroke
      ctx.beginPath();
      for (let i = 0; i <= samples; i++) {
        const u = (i / samples) * 2 - 1;
        const px = x0 + 14 + (i / samples) * (pw - 28);
        const py = baseY - fnEnv(u) * (ph - 84);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // Oscillatory real part if provided
      if (fnWave) {
        const waveMid = y0 + ph * 0.56;
        ctx.beginPath();
        for (let i = 0; i <= samples; i++) {
          const u = (i / samples) * 2 - 1;
          const px = x0 + 14 + (i / samples) * (pw - 28);
          const py = waveMid - fnWave(u) * (ph * 0.25);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.strokeStyle = p.ink;
        ctx.globalAlpha = 0.42;
        ctx.lineWidth = 1.25;
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      // Titles
      ctx.fillStyle = p.ink;
      ctx.font = '700 13px ' + p.sans;
      ctx.fillText(title, x0 + 14, y0 + 22);
      ctx.fillStyle = p.muted;
      ctx.font = '600 11px ' + p.mono;
      ctx.fillText(subtitle, x0 + 14, y0 + 38);
    }

    function draw() {
      const p = getPalette();
      ctx.fillStyle = p.bg;
      ctx.fillRect(0, 0, w, h);

      const gap = 18;
      const pad = 16;
      const pw = (w - pad * 2 - gap) / 2;
      const ph = h - pad * 2;

      const sxNorm = sigma / 10; // ~0.08..0.90
      const spNorm = 0.085 / sxNorm; // inverse proportional!
      const dp = 0.5 / sigma;

      drawPanel(
        pad,
        pad,
        pw,
        ph,
        '位置视图 |ψ(x)|²',
        w < 460 ? 'Δx = ' + sigma.toFixed(2) : 'Δx = ' + sigma.toFixed(2) + '（空间局域化）',
        (u) => Math.exp(-(u * u) / (2 * (sxNorm * 0.42) * (sxNorm * 0.42))),
        (u) => Math.exp(-(u * u) / (2 * (sxNorm * 0.42) * (sxNorm * 0.42))) * Math.cos(u * 26),
        p.cobalt,
        p
      );

      drawPanel(
        pad + pw + gap,
        pad,
        pw,
        ph,
        w < 460 ? '动量视图 |φ(p)|²' : '动量视图 |φ(p)|² = |ℱ{ψ}|²',
        w < 460 ? 'Δp = ' + dp.toFixed(3) + ' ℏ' : 'Δp = ' + dp.toFixed(3) + ' ℏ（频率展宽）',
        (u) => Math.exp(-(u * u) / (2 * (spNorm * 0.45) * (spNorm * 0.45))),
        null,
        p.copper,
        p
      );

      // Center Fourier transform arrow
      ctx.fillStyle = p.ink;
      ctx.font = '700 16px ' + p.mono;
      ctx.textAlign = 'center';
      ctx.fillText('⇄', w / 2, h / 2 + 5);
      ctx.textAlign = 'left';

      setStat(root, 'dx', sigma.toFixed(2));
      setStat(root, 'dp', dp.toFixed(3) + ' ℏ');
      setStat(root, 'prod', (sigma * dp).toFixed(3) + ' ℏ（海森堡极限）');
    }

    function setSigma(val) {
      sigma = Math.max(0.8, Math.min(9.0, val));
      if (input) input.value = String(Math.round(sigma * 10));
      setOut(root, 'sigma', 'σₓ = ' + sigma.toFixed(1));
      if (bNarrow) bNarrow.classList.toggle('is-active', sigma < 1.5);
      if (bMid) bMid.classList.toggle('is-active', sigma >= 1.5 && sigma <= 5.5);
      if (bWide) bWide.classList.toggle('is-active', sigma > 5.5);
      draw();
    }

    if (input) input.addEventListener('input', () => setSigma(Number(input.value) / 10));
    if (bNarrow) bNarrow.addEventListener('click', () => setSigma(1.0));
    if (bMid) bMid.addEventListener('click', () => setSigma(3.2));
    if (bWide) bWide.addEventListener('click', () => setSigma(8.0));

    window.addEventListener('resize', () => {
      ({ ctx, w, h } = setupCanvas(canvas));
      draw();
    });
    onThemeChange(draw);
    setSigma(3.2);
  }

  /* ------------------------------------------------------------------------
     5. CHSH 默契游戏与 Tsirelson 2√2 配额仿真器 (chsh-game)
     ------------------------------------------------------------------------ */
  function initChshGame(root) {
    const canvas = root.querySelector('canvas');
    if (!canvas) return;
    let { ctx, w, h } = setupCanvas(canvas);
    let regime = 'quantum'; // 'classical' | 'quantum' | 'pr'
    let angleDeg = 45;
    let trials = 0;
    let wins = 0;
    let bobUps = 0;

    const bCls = root.querySelector('[data-action="regime-classical"]');
    const bQ = root.querySelector('[data-action="regime-quantum"]');
    const bPr = root.querySelector('[data-action="regime-pr"]');
    const bSample = root.querySelector('[data-action="sample"]');
    const bReset = root.querySelector('[data-action="reset"]');
    const angleInput = root.querySelector('[data-param="angle"]');

    function computeScore() {
      const rad = (angleDeg * Math.PI) / 180;
      if (regime === 'classical') {
        return 2.0 * Math.abs(Math.cos(rad * 0.5));
      }
      if (regime === 'pr') {
        return 4.0;
      }
      // Quantum singlet CHSH for symmetric angle theta: |3 cos(theta) - cos(3*theta)| / ...
      // Standard CHSH with settings 0, 2t and t, 3t => S(t) = |3 cos(t) - cos(3t)| (max 2√2 at t=45°)
      return Math.abs(3 * Math.cos(rad) - Math.cos(3 * rad));
    }

    function draw() {
      const p = getPalette();
      ctx.fillStyle = p.bg;
      ctx.fillRect(0, 0, w, h);

      const score = computeScore();
      const winProb = 0.5 + score / 8;

      const padX = 36;
      const barY = 74;
      const barW = w - padX * 2;
      const barH = 34;

      // Title
      ctx.fillStyle = p.ink;
      ctx.font = '700 13px ' + p.sans;
      ctx.fillText('CHSH 非局域关联强度标尺（S ∈ [0, 4]）', padX, 34);

      // Regions: [0..2] Classical, [2..2.828] Quantum, [2.828..3.27] Super-quantum, [3.27..4] Collapse
      const xAt = (s) => padX + (s / 4) * barW;
      const zones = [
        { from: 0, to: 2.0, color: p.teal, label: '经典局域 (≤2)' },
        { from: 2.0, to: Math.SQRT2 * 2, color: p.cobalt, label: '量子区 (≤2√2)' },
        { from: Math.SQRT2 * 2, to: 3.27, color: p.copper, label: '超量子禁区' },
        { from: 3.27, to: 4.0, color: p.rose, label: '通信坍缩' },
      ];

      for (const z of zones) {
        const zx = xAt(z.from);
        const zw = xAt(z.to) - zx;
        ctx.fillStyle = z.color;
        ctx.globalAlpha = 0.22;
        ctx.fillRect(zx, barY, zw, barH);
        ctx.globalAlpha = 1;
        ctx.strokeStyle = z.color;
        ctx.lineWidth = 1.4;
        ctx.strokeRect(zx, barY, zw, barH);

        ctx.fillStyle = p.muted;
        ctx.font = '600 11px ' + p.sans;
        ctx.fillText(z.label, zx + 4, barY - 10);
      }

      // Tsirelson hard wall line
      const tx = xAt(2 * Math.SQRT2);
      ctx.strokeStyle = p.cobalt;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(tx, barY - 22);
      ctx.lineTo(tx, barY + barH + 22);
      ctx.stroke();
      ctx.fillStyle = p.cobalt;
      ctx.font = '700 11px ' + p.mono;
      ctx.fillText('Tsirelson 2√2 ≈ 2.828', tx - 62, barY + barH + 38);

      // Current score marker
      const sx = xAt(Math.min(4, score));
      ctx.fillStyle = regime === 'pr' ? p.rose : regime === 'quantum' ? p.cobalt : p.teal;
      ctx.beginPath();
      ctx.moveTo(sx, barY - 4);
      ctx.lineTo(sx - 8, barY - 16);
      ctx.lineTo(sx + 8, barY - 16);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(sx - 2, barY, 4, barH);

      // Lower section: Alice/Bob no-signaling & Monte Carlo verification
      const boxY = 178;
      const boxH = h - boxY - 24;
      const halfW = (barW - 20) / 2;

      // Left box: Empirical vs theoretical win rate
      ctx.strokeStyle = p.gridStrong;
      ctx.lineWidth = 1;
      ctx.strokeRect(padX, boxY, halfW, boxH);
      ctx.fillStyle = p.ink;
      ctx.font = '700 12px ' + p.sans;
      ctx.fillText('异地默契胜率（无通信合作）', padX + 12, boxY + 22);

      const empWin = trials > 0 ? wins / trials : winProb;
      const meterW = halfW - 24;
      ctx.fillStyle = p.grid;
      ctx.fillRect(padX + 12, boxY + 42, meterW, 20);
      ctx.fillStyle = regime === 'pr' ? p.rose : p.cobalt;
      ctx.fillRect(padX + 12, boxY + 42, meterW * empWin, 20);
      ctx.fillStyle = p.muted;
      ctx.font = '600 12px ' + p.mono;
      ctx.fillText(
        trials > 0
          ? '已采样 ' + trials + ' 局 · 实测胜率 ' + (empWin * 100).toFixed(1) + '%'
          : '理论胜率 ' + (winProb * 100).toFixed(1) + '%（点击「采样 200 局」验证）',
        padX + 12,
        boxY + 84
      );

      // Right box: Bob marginal distribution (always 50/50!)
      const rx = padX + halfW + 20;
      ctx.strokeStyle = p.gridStrong;
      ctx.strokeRect(rx, boxY, halfW, boxH);
      ctx.fillStyle = p.ink;
      ctx.font = '700 12px ' + p.sans;
      ctx.fillText('鲍勃本地统计（不可通信定理锁定 50/50）', rx + 12, boxY + 22);

      const upFrac = trials > 0 ? bobUps / trials : 0.5;
      ctx.fillStyle = p.copper;
      ctx.globalAlpha = 0.75;
      ctx.fillRect(rx + 12, boxY + 42, meterW * upFrac, 20);
      ctx.fillStyle = p.teal;
      ctx.fillRect(rx + 12 + meterW * upFrac, boxY + 42, meterW * (1 - upFrac), 20);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = p.ink;
      ctx.beginPath();
      ctx.moveTo(rx + 12 + meterW * 0.5, boxY + 37);
      ctx.lineTo(rx + 12 + meterW * 0.5, boxY + 67);
      ctx.stroke();

      ctx.fillStyle = p.muted;
      ctx.font = '600 12px ' + p.mono;
      ctx.fillText(
        '↑ ' + (upFrac * 100).toFixed(1) + '%  /  ↓ ' + ((1 - upFrac) * 100).toFixed(1) + '%（无法携带爱丽丝的 1 bit）',
        rx + 12,
        boxY + 84
      );

      setStat(root, 'score', score.toFixed(3));
      setStat(root, 'winrate', (winProb * 100).toFixed(1) + '%');
      setStat(root, 'marginal', (upFrac * 100).toFixed(1) + '%（无超光速信号）');
      setStat(
        root,
        'regime',
        regime === 'pr'
          ? '通信复杂度坍缩（仅 1 bit 算万物）'
          : regime === 'quantum'
          ? '信息因果性红线内'
          : '经典局域隐变量区'
      );
    }

    function setRegime(next) {
      regime = next;
      trials = 0;
      wins = 0;
      bobUps = 0;
      for (const [btn, key] of [
        [bCls, 'classical'],
        [bQ, 'quantum'],
        [bPr, 'pr'],
      ]) {
        if (btn) {
          btn.classList.toggle('is-active', regime === key);
          btn.setAttribute('aria-pressed', String(regime === key));
        }
      }
      draw();
    }

    if (bCls) bCls.addEventListener('click', () => setRegime('classical'));
    if (bQ) bQ.addEventListener('click', () => setRegime('quantum'));
    if (bPr) bPr.addEventListener('click', () => setRegime('pr'));
    if (angleInput) {
      angleInput.addEventListener('input', () => {
        angleDeg = Number(angleInput.value);
        setOut(root, 'angle', angleDeg + '°');
        trials = 0;
        wins = 0;
        bobUps = 0;
        draw();
      });
    }
    if (bSample) {
      bSample.addEventListener('click', () => {
        const winProb = 0.5 + computeScore() / 8;
        for (let i = 0; i < 200; i++) {
          trials += 1;
          if (Math.random() < winProb) wins += 1;
          if (Math.random() < 0.5) bobUps += 1;
        }
        draw();
      });
    }
    if (bReset) {
      bReset.addEventListener('click', () => {
        trials = 0;
        wins = 0;
        bobUps = 0;
        draw();
      });
    }

    window.addEventListener('resize', () => {
      ({ ctx, w, h } = setupCanvas(canvas));
      draw();
    });
    onThemeChange(draw);
    setRegime('quantum');
  }

  /* ------------------------------------------------------------------------
     6. 微观可逆与“打散”时间之箭仿真器 (entropy-reversibility)
     ------------------------------------------------------------------------ */
  function initEntropyReversibility(root) {
    const canvas = root.querySelector('canvas');
    if (!canvas) return;
    let { ctx, w, h } = setupCanvas(canvas);
    const N = 64;
    const rad = 5.5;
    let particles = [];
    let playing = !prefersReducedMotion();
    let visible = true;
    let direction = '正向演化 →';
    let history = [];

    const btnPlay = root.querySelector('[data-action="toggle-play"]');
    const btnRevExact = root.querySelector('[data-action="reverse-exact"]');
    const btnRevNoisy = root.querySelector('[data-action="reverse-noisy"]');
    const btnReset = root.querySelector('[data-action="reset"]');
    if (btnPlay) btnPlay.textContent = playing ? '暂停' : '运行';

    function boxBounds() {
      return { x0: 24, y0: 26, bw: w - 48, bh: h - 52 };
    }

    function resetParticles() {
      const { x0, y0, bw, bh } = boxBounds();
      particles = [];
      history = [];
      direction = '正向演化 →';
      const cols = 8;
      const rows = 8;
      for (let i = 0; i < N; i++) {
        const c = i % cols;
        const r = Math.floor(i / cols);
        const px = x0 + 20 + (c + 0.5) * ((bw * 0.44) / cols);
        const py = y0 + 18 + (r + 0.5) * ((bh - 36) / rows);
        const angle = ((i * 137.5) % 360) * (Math.PI / 180);
        const spd = 2.1 + (i % 5) * 0.25;
        particles.push({
          x: px,
          y: py,
          vx: Math.cos(angle) * spd,
          vy: Math.sin(angle) * spd,
        });
      }
      draw();
    }

    function stepPhysics() {
      const { x0, y0, bw, bh } = boxBounds();
      // Move & wall bounce
      for (const pt of particles) {
        pt.x += pt.vx;
        pt.y += pt.vy;
        if (pt.x < x0 + rad) {
          pt.x = x0 + rad;
          pt.vx = Math.abs(pt.vx);
        } else if (pt.x > x0 + bw - rad) {
          pt.x = x0 + bw - rad;
          pt.vx = -Math.abs(pt.vx);
        }
        if (pt.y < y0 + rad) {
          pt.y = y0 + rad;
          pt.vy = Math.abs(pt.vy);
        } else if (pt.y > y0 + bh - rad) {
          pt.y = y0 + bh - rad;
          pt.vy = -Math.abs(pt.vy);
        }
      }
      // Elastic collisions
      for (let i = 0; i < N; i++) {
        for (let j = i + 1; j < N; j++) {
          const a = particles[i];
          const b = particles[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const d2 = dx * dx + dy * dy;
          const minD = rad * 2;
          if (d2 > 0 && d2 < minD * minD) {
            const d = Math.sqrt(d2);
            const nx = dx / d;
            const ny = dy / d;
            const overlap = (minD - d) * 0.5;
            a.x -= nx * overlap;
            a.y -= ny * overlap;
            b.x += nx * overlap;
            b.y += ny * overlap;
            const dvx = a.vx - b.vx;
            const dvy = a.vy - b.vy;
            const vn = dvx * nx + dvy * ny;
            if (vn > 0) {
              a.vx -= vn * nx;
              a.vy -= vn * ny;
              b.vx += vn * nx;
              b.vy += vn * ny;
            }
          }
        }
      }
    }

    function computeEntropy() {
      const { x0, bw } = boxBounds();
      const mid = x0 + bw / 2;
      let left = 0;
      for (const pt of particles) {
        if (pt.x < mid) left += 1;
      }
      const right = N - left;
      const pL = left / N;
      const pR = right / N;
      let H = 0;
      if (pL > 0) H -= pL * Math.log2(pL);
      if (pR > 0) H -= pR * Math.log2(pR);
      return { left, right, bits: H * N };
    }

    function draw() {
      const p = getPalette();
      ctx.fillStyle = p.bg;
      ctx.fillRect(0, 0, w, h);

      const { x0, y0, bw, bh } = boxBounds();
      const mid = x0 + bw / 2;

      // Left chamber tint
      ctx.fillStyle = p.cobalt;
      ctx.globalAlpha = 0.05;
      ctx.fillRect(x0, y0, bw / 2, bh);
      ctx.globalAlpha = 1;

      // Chamber box and divider line
      ctx.strokeStyle = p.gridStrong;
      ctx.lineWidth = 1.6;
      ctx.strokeRect(x0, y0, bw, bh);

      ctx.strokeStyle = p.copper;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(mid, y0);
      ctx.lineTo(mid, y0 + bh);
      ctx.stroke();
      ctx.setLineDash([]);

      // Particles
      for (const pt of particles) {
        ctx.fillStyle = pt.x < mid ? p.cobalt : p.copper;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, rad, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = p.muted;
      ctx.font = '600 11px ' + p.mono;
      ctx.fillText('左室（低熵初始快照区）', x0 + 10, y0 - 8);
      ctx.fillText('右室（扩散打散区）', mid + 10, y0 - 8);

      const { left, right, bits } = computeEntropy();
      setStat(root, 'split', left + ' / ' + right);
      setStat(root, 'entropy', bits.toFixed(1) + ' bits');
      setStat(root, 'dir', direction);
    }

    let rewindMode = 'none'; // 'none' | 'exact'
    function tickFrame() {
      if (playing && visible) {
        if (rewindMode === 'exact' && history.length > 0) {
          const snap = history.pop();
          for (let i = 0; i < N; i++) {
            particles[i].x = snap[i * 4];
            particles[i].y = snap[i * 4 + 1];
            particles[i].vx = -snap[i * 4 + 2];
            particles[i].vy = -snap[i * 4 + 3];
          }
          if (history.length === 0) {
            rewindMode = 'none';
            direction = '已精确回滚至初态';
            playing = false;
            if (btnPlay) btnPlay.textContent = '运行';
          }
        } else {
          // Record snapshot for exact reversibility demo
          if (history.length < 420) {
            const snap = new Float32Array(N * 4);
            for (let i = 0; i < N; i++) {
              snap[i * 4] = particles[i].x;
              snap[i * 4 + 1] = particles[i].y;
              snap[i * 4 + 2] = particles[i].vx;
              snap[i * 4 + 3] = particles[i].vy;
            }
            history.push(snap);
          }
          stepPhysics();
        }
        draw();
      }
      requestAnimationFrame(tickFrame);
    }

    if (btnPlay) {
      btnPlay.addEventListener('click', () => {
        playing = !playing;
        btnPlay.textContent = playing ? '暂停' : '运行';
      });
    }
    if (btnRevExact) {
      btnRevExact.addEventListener('click', () => {
        rewindMode = 'exact';
        direction = '← 精确速度反演（零信息丢失）';
        playing = true;
        if (btnPlay) btnPlay.textContent = '暂停';
      });
    }
    if (btnRevNoisy) {
      btnRevNoisy.addEventListener('click', () => {
        rewindMode = 'none';
        history = [];
        for (const pt of particles) {
          pt.vx = -pt.vx + (Math.random() - 0.5) * 0.28;
          pt.vy = -pt.vy + (Math.random() - 0.5) * 0.28;
        }
        direction = '← 含 1 bit 微扰反演（回滚失灵）';
        playing = true;
        if (btnPlay) btnPlay.textContent = '暂停';
      });
    }
    if (btnReset) btnReset.addEventListener('click', resetParticles);

    window.addEventListener('resize', () => {
      ({ ctx, w, h } = setupCanvas(canvas));
      resetParticles();
    });
    onThemeChange(draw);
    bindVisibility(root, (v) => {
      visible = v;
    });
    resetParticles();
    requestAnimationFrame(tickFrame);
  }

  /* ------------------------------------------------------------------------
     7. Wolfram 一维元胞自动机演算机 (wolfram-ca)
     ------------------------------------------------------------------------ */
  function initWolframCA(root) {
    const canvas = root.querySelector('canvas');
    if (!canvas) return;
    let { ctx, w, h } = setupCanvas(canvas);
    let rule = 110;
    let randomSeed = false;
    let playing = !prefersReducedMotion();
    let visible = true;
    const cols = 152;
    const maxRows = 76;
    let rows = [];
    let lastTs = 0;

    const ruleInput = root.querySelector('[data-param="rule"]');
    const btnSeed = root.querySelector('[data-action="toggle-seed"]');
    const btnPlay = root.querySelector('[data-action="toggle-play"]');
    const btnReset = root.querySelector('[data-action="reset"]');
    const presets = {
      110: root.querySelector('[data-action="rule-110"]'),
      30: root.querySelector('[data-action="rule-30"]'),
      90: root.querySelector('[data-action="rule-90"]'),
      184: root.querySelector('[data-action="rule-184"]'),
    };
    if (btnPlay) btnPlay.textContent = playing ? '暂停' : '运行';

    function classifyRule(r) {
      if (r === 110 || r === 54) return 'Class IV · 复杂边缘（图灵完备）';
      if (r === 30 || r === 45 || r === 73) return 'Class III · 混沌伪随机';
      if (r === 90 || r === 150 || r === 60) return 'Class II/III · 自相似分形';
      if (r === 184) return 'Class II · 粒子守恒交通流';
      if (r === 0 || r === 255) return 'Class I · 迅速冻结';
      return '自定义 8-bit 局域规则';
    }

    function nextRow(prev) {
      const out = new Uint8Array(cols);
      for (let i = 0; i < cols; i++) {
        const l = prev[(i - 1 + cols) % cols];
        const c = prev[i];
        const r = prev[(i + 1) % cols];
        const idx = (l << 2) | (c << 1) | r;
        out[i] = (rule >> idx) & 1;
      }
      return out;
    }

    function resetCA() {
      const first = new Uint8Array(cols);
      if (randomSeed) {
        for (let i = 0; i < cols; i++) first[i] = Math.random() < 0.5 ? 1 : 0;
      } else {
        first[rule === 110 ? cols - 12 : Math.floor(cols / 2)] = 1;
      }
      rows = [first];
      // Pre-compute initial chunk so page opens with rich pattern even under reduced motion
      const initialSteps = prefersReducedMotion() ? maxRows - 1 : 18;
      for (let s = 0; s < initialSteps; s++) {
        rows.push(nextRow(rows[rows.length - 1]));
      }
      updateStats();
      draw();
    }

    function updateStats() {
      setStat(root, 'rule', 'Rule ' + rule);
      setStat(root, 'bits', rule.toString(2).padStart(8, '0'));
      setStat(root, 'wclass', classifyRule(rule));
      setStat(root, 'gen', String(rows.length - 1));
      setOut(root, 'rule', 'Rule ' + rule);
      for (const [k, btn] of Object.entries(presets)) {
        if (btn) btn.classList.toggle('is-active', Number(k) === rule);
      }
    }

    function draw() {
      const p = getPalette();
      ctx.fillStyle = p.bg;
      ctx.fillRect(0, 0, w, h);

      // Top lookup strip showing the 8 3-bit rules
      const topH = 44;
      const boxW = Math.min(72, (w - 32) / 8);
      const startX = (w - boxW * 8) / 2;
      for (let k = 7; k >= 0; k--) {
        const pos = 7 - k;
        const bx = startX + pos * boxW;
        const outBit = (rule >> k) & 1;
        for (let b = 0; b < 3; b++) {
          const bit = (k >> (2 - b)) & 1;
          ctx.fillStyle = bit ? p.cobalt : p.bg;
          ctx.strokeStyle = p.gridStrong;
          ctx.fillRect(bx + 12 + b * 12, 8, 10, 10);
          ctx.strokeRect(bx + 12 + b * 12, 8, 10, 10);
        }
        ctx.fillStyle = outBit ? p.copper : p.bg;
        ctx.strokeStyle = p.gridStrong;
        ctx.fillRect(bx + 24, 22, 10, 10);
        ctx.strokeRect(bx + 24, 22, 10, 10);
      }

      // Main spacetime evolution canvas
      const padX = 16;
      const gridW = w - padX * 2;
      const gridH = h - topH - 14;
      const cellW = gridW / cols;
      const cellH = gridH / maxRows;

      ctx.strokeStyle = p.grid;
      ctx.strokeRect(padX, topH, gridW, gridH);

      for (let r = 0; r < rows.length; r++) {
        const row = rows[r];
        const y = topH + r * cellH;
        const isLast = r === rows.length - 1;
        ctx.fillStyle = isLast ? p.copper : p.cobalt;
        for (let c = 0; c < cols; c++) {
          if (row[c]) {
            ctx.fillRect(padX + c * cellW, y, Math.ceil(cellW), Math.ceil(cellH));
          }
        }
      }
    }

    function loop(ts) {
      if (playing && visible && ts - lastTs > 65) {
        lastTs = ts;
        if (rows.length < maxRows) {
          rows.push(nextRow(rows[rows.length - 1]));
          setStat(root, 'gen', String(rows.length - 1));
          draw();
        }
      }
      requestAnimationFrame(loop);
    }

    function setRule(r) {
      rule = Math.max(0, Math.min(255, r));
      if (ruleInput) ruleInput.value = String(rule);
      resetCA();
    }

    for (const [k, btn] of Object.entries(presets)) {
      if (btn) btn.addEventListener('click', () => setRule(Number(k)));
    }
    if (ruleInput) ruleInput.addEventListener('input', () => setRule(Number(ruleInput.value)));
    if (btnSeed) {
      btnSeed.addEventListener('click', () => {
        randomSeed = !randomSeed;
        btnSeed.textContent = randomSeed ? '切换单点初态' : '切换随机初态';
        resetCA();
      });
    }
    if (btnPlay) {
      btnPlay.addEventListener('click', () => {
        playing = !playing;
        btnPlay.textContent = playing ? '暂停' : '运行';
      });
    }
    if (btnReset) btnReset.addEventListener('click', resetCA);

    window.addEventListener('resize', () => {
      ({ ctx, w, h } = setupCanvas(canvas));
      draw();
    });
    onThemeChange(draw);
    bindVisibility(root, (v) => {
      visible = v;
    });
    resetCA();
    requestAnimationFrame(loop);
  }

  /* ------------------------------------------------------------------------
     8. 康威生命游戏微型宇宙沙盘 (life-universe)
     ------------------------------------------------------------------------ */
  function initLifeUniverse(root) {
    const canvas = root.querySelector('canvas');
    if (!canvas) return;
    let { ctx, w, h } = setupCanvas(canvas);
    const cols = 64;
    const rows = 30;
    let grid = new Uint8Array(cols * rows);
    let gen = 0;
    let playing = !prefersReducedMotion();
    let visible = true;
    let lastTs = 0;

    const btnGun = root.querySelector('[data-action="preset-gun"]');
    const btnGliders = root.querySelector('[data-action="preset-gliders"]');
    const btnPulsar = root.querySelector('[data-action="preset-pulsar"]');
    const btnSoup = root.querySelector('[data-action="preset-soup"]');
    const btnPlay = root.querySelector('[data-action="toggle-play"]');
    const btnStep = root.querySelector('[data-action="step"]');
    const btnClear = root.querySelector('[data-action="clear"]');
    if (btnPlay) btnPlay.textContent = playing ? '暂停' : '运行';

    function setCell(x, y, val) {
      if (x >= 0 && x < cols && y >= 0 && y < rows) {
        grid[y * cols + x] = val;
      }
    }

    function loadCoords(coords, ox, oy) {
      grid.fill(0);
      gen = 0;
      for (const [x, y] of coords) setCell(ox + x, oy + y, 1);
      draw();
    }

    function setActivePreset(activeBtn) {
      for (const b of [btnGun, btnGliders, btnPulsar, btnSoup]) {
        if (b) b.classList.toggle('is-active', b === activeBtn);
      }
    }

    function presetGun() {
      const gun = [
        [0, 4], [0, 5], [1, 4], [1, 5],
        [10, 4], [10, 5], [10, 6], [11, 3], [11, 7], [12, 2], [12, 8], [13, 2], [13, 8],
        [14, 5], [15, 3], [15, 7], [16, 4], [16, 5], [16, 6], [17, 5],
        [20, 2], [20, 3], [20, 4], [21, 2], [21, 3], [21, 4], [22, 1], [22, 5],
        [24, 0], [24, 1], [24, 5], [24, 6],
        [34, 2], [34, 3], [35, 2], [35, 3],
      ];
      setActivePreset(btnGun);
      loadCoords(gun, 3, 4);
    }

    function presetGliders() {
      const pair = [
        [1, 0], [2, 1], [0, 2], [1, 2], [2, 2],
        [22, 0], [21, 1], [23, 2], [22, 2], [21, 2],
        [11, 12], [12, 12], [11, 13], [12, 13],
      ];
      setActivePreset(btnGliders);
      loadCoords(pair, 16, 6);
    }

    function presetPulsar() {
      const q = [
        [2, 0], [3, 0], [4, 0],
        [0, 2], [0, 3], [0, 4],
        [5, 2], [5, 3], [5, 4],
        [2, 5], [3, 5], [4, 5],
      ];
      const all = [];
      for (const [x, y] of q) {
        all.push([x, y], [-x, y], [x, -y], [-x, -y]);
      }
      setActivePreset(btnPulsar);
      loadCoords(all, Math.floor(cols / 2), Math.floor(rows / 2));
    }

    function presetSoup() {
      setActivePreset(btnSoup);
      grid.fill(0);
      gen = 0;
      for (let i = 0; i < grid.length; i++) {
        grid[i] = Math.random() < 0.28 ? 1 : 0;
      }
      draw();
    }

    function stepLife() {
      const next = new Uint8Array(cols * rows);
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          let nb = 0;
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              if (dx === 0 && dy === 0) continue;
              const nx = (x + dx + cols) % cols;
              const ny = (y + dy + rows) % rows;
              nb += grid[ny * cols + nx];
            }
          }
          const alive = grid[y * cols + x];
          next[y * cols + x] = alive ? (nb === 2 || nb === 3 ? 1 : 0) : nb === 3 ? 1 : 0;
        }
      }
      grid = next;
      gen += 1;
      draw();
    }

    function draw() {
      const p = getPalette();
      ctx.fillStyle = p.bg;
      ctx.fillRect(0, 0, w, h);

      const pad = 16;
      const gw = w - pad * 2;
      const gh = h - pad * 2;
      const cw = gw / cols;
      const ch = gh / rows;

      let pop = 0;
      ctx.strokeStyle = p.grid;
      ctx.lineWidth = 0.7;

      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const px = pad + x * cw;
          const py = pad + y * ch;
          if (grid[y * cols + x]) {
            pop += 1;
            ctx.fillStyle = p.cobalt;
            ctx.fillRect(px + 1, py + 1, Math.max(2, cw - 2), Math.max(2, ch - 2));
          }
          ctx.strokeRect(px, py, cw, ch);
        }
      }

      setStat(root, 'gen', String(gen));
      setStat(root, 'pop', String(pop));
    }

    canvas.addEventListener('click', (e) => {
      const rect = canvas.getBoundingClientRect();
      const pad = 16;
      const rx = ((e.clientX - rect.left) / rect.width) * w - pad;
      const ry = ((e.clientY - rect.top) / rect.height) * h - pad;
      const cx = Math.floor((rx / (w - pad * 2)) * cols);
      const cy = Math.floor((ry / (h - pad * 2)) * rows);
      if (cx >= 0 && cx < cols && cy >= 0 && cy < rows) {
        grid[cy * cols + cx] = grid[cy * cols + cx] ? 0 : 1;
        draw();
      }
    });

    function loop(ts) {
      if (playing && visible && ts - lastTs > 130) {
        lastTs = ts;
        stepLife();
      }
      requestAnimationFrame(loop);
    }

    if (btnGun) btnGun.addEventListener('click', presetGun);
    if (btnGliders) btnGliders.addEventListener('click', presetGliders);
    if (btnPulsar) btnPulsar.addEventListener('click', presetPulsar);
    if (btnSoup) btnSoup.addEventListener('click', presetSoup);
    if (btnPlay) {
      btnPlay.addEventListener('click', () => {
        playing = !playing;
        btnPlay.textContent = playing ? '暂停' : '运行';
      });
    }
    if (btnStep) btnStep.addEventListener('click', stepLife);
    if (btnClear) {
      btnClear.addEventListener('click', () => {
        grid.fill(0);
        gen = 0;
        draw();
      });
    }

    window.addEventListener('resize', () => {
      ({ ctx, w, h } = setupCanvas(canvas));
      draw();
    });
    onThemeChange(draw);
    bindVisibility(root, (v) => {
      visible = v;
    });
    presetGun();
    requestAnimationFrame(loop);
  }

  /* ------------------------------------------------------------------------
     启动全部挂载点
     ------------------------------------------------------------------------ */
  const registry = {
    'light-sharding': initLightSharding,
    'minkowski-cone': initMinkowskiCone,
    'time-budget': initTimeBudget,
    'fourier-wavepacket': initFourierWavepacket,
    'chsh-game': initChshGame,
    'entropy-reversibility': initEntropyReversibility,
    'wolfram-ca': initWolframCA,
    'life-universe': initLifeUniverse,
  };

  function boot() {
    document.querySelectorAll('[data-cosmos-orbit]').forEach(initOrbit);
    document.querySelectorAll('[data-cosmos-lab]').forEach((el) => {
      const id = el.getAttribute('data-cosmos-lab');
      const init = registry[id];
      if (init) init(el);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
