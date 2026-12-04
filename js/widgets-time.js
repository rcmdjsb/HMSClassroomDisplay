/* ==========================================================================
   Hosford Classroom Display — Time Management Widgets (7)
   Clock, Timer, Visual Timer, Stopwatch, Event Countdown, Calendar, Timetable
   ========================================================================== */

window.HosfordWidgets = window.HosfordWidgets || {};

(function (W, U) {
  'use strict';

  // ------------------------------------------------------------------------
  // 1. CLOCK (Digital / Analog + Live Date)
  // ------------------------------------------------------------------------
  W.clock = function (body, widget, ctx) {
    const d = widget.data = Object.assign({ mode: 'digital', hour24: false, showSeconds: true }, widget.data);

    body.innerHTML = `
      <div class="w-toolbar" style="justify-content:center">
        <button type="button" class="w-chip" data-act="mode">${d.mode === 'analog' ? 'Analog' : 'Digital'}</button>
        <button type="button" class="w-chip" data-act="h24">${d.hour24 ? '24h' : '12h'}</button>
        <button type="button" class="w-chip" data-act="sec">${d.showSeconds ? 'Sec: On' : 'Sec: Off'}</button>
      </div>
      <div class="clock-wrap" data-slot="display"></div>
    `;

    const display = body.querySelector('[data-slot="display"]');

    function renderAnalog(now) {
      const s = now.getSeconds();
      const m = now.getMinutes() + s / 60;
      const h = (now.getHours() % 12) + m / 60;
      const ticks = Array.from({ length: 12 }, (_, i) => {
        const ang = (i * 30) * Math.PI / 180;
        const x1 = 100 + Math.sin(ang) * 76;
        const y1 = 100 - Math.cos(ang) * 76;
        const x2 = 100 + Math.sin(ang) * 86;
        const y2 = 100 - Math.cos(ang) * 86;
        return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="currentColor" stroke-width="${i % 3 === 0 ? 3.5 : 1.8}" stroke-linecap="round"/>`;
      }).join('');

      const { weekday, fullDate } = U.formatHeaderDate(now);
      display.innerHTML = `
        <svg class="analog-svg" viewBox="0 0 200 200" aria-label="Analog clock">
          <circle cx="100" cy="100" r="92" fill="var(--widget-sub-bg)" stroke="var(--cardinal)" stroke-width="5"/>
          ${ticks}
          <line x1="100" y1="100" x2="100" y2="52" stroke="currentColor" stroke-width="6" stroke-linecap="round" transform="rotate(${h * 30} 100 100)"/>
          <line x1="100" y1="100" x2="100" y2="34" stroke="currentColor" stroke-width="4" stroke-linecap="round" transform="rotate(${m * 6} 100 100)"/>
          ${d.showSeconds ? `<line x1="100" y1="112" x2="100" y2="26" stroke="#2088A8" stroke-width="2.2" stroke-linecap="round" transform="rotate(${s * 6} 100 100)"/>` : ''}
          <circle cx="100" cy="100" r="5" fill="#2088A8"/>
        </svg>
        <div class="clock-digital-date">${U.escapeHtml(weekday)}, ${U.escapeHtml(fullDate)}</div>
      `;
    }

    function update() {
      const now = new Date();
      if (d.mode === 'analog') {
        renderAnalog(now);
      } else {
        const { weekday, fullDate } = U.formatHeaderDate(now);
        const timeStr = U.formatTime(now, { hour24: d.hour24, showSeconds: d.showSeconds });
        display.innerHTML = `
          <div class="big-digits clock-digital-time">${U.escapeHtml(timeStr)}</div>
          <div class="clock-digital-date">${U.escapeHtml(weekday)}, ${U.escapeHtml(fullDate)}</div>
        `;
      }
    }

    body.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-act]');
      if (!btn) return;
      const act = btn.dataset.act;
      if (act === 'mode') {
        d.mode = d.mode === 'analog' ? 'digital' : 'analog';
        btn.textContent = d.mode === 'analog' ? 'Analog' : 'Digital';
      } else if (act === 'h24') {
        d.hour24 = !d.hour24;
        btn.textContent = d.hour24 ? '24h' : '12h';
      } else if (act === 'sec') {
        d.showSeconds = !d.showSeconds;
        btn.textContent = d.showSeconds ? 'Sec: On' : 'Sec: Off';
      }
      ctx.save();
      update();
    });

    update();
    const timer = setInterval(update, 500);
    ctx.onCleanup(() => clearInterval(timer));
  };

  // ------------------------------------------------------------------------
  // 2. TIMER (Countdown Ring, Presets, Custom Input, Sound Chimes, Repeat)
  // ------------------------------------------------------------------------
  W.timer = function (body, widget, ctx) {
    const d = widget.data = Object.assign({
      totalSec: 300,
      remainingSec: 300,
      sound: 'chime',
      autoRepeat: false
    }, widget.data);

    let running = false;
    let endTs = 0;
    let iv = null;

    const R = 74;
    const CIRC = 2 * Math.PI * R;

    body.innerHTML = `
      <div class="timer-wrap">
        <div class="w-pill-row">
          <button type="button" class="w-chip" data-preset="60">1m</button>
          <button type="button" class="w-chip" data-preset="180">3m</button>
          <button type="button" class="w-chip" data-preset="300">5m</button>
          <button type="button" class="w-chip" data-preset="600">10m</button>
          <button type="button" class="w-chip" data-preset="900">15m</button>
        </div>
        <div class="timer-ring-box" data-el="ringBox">
          <svg viewBox="0 0 170 170">
            <defs>
              <linearGradient id="grad_${widget.id}" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stop-color="#2BA2C4"/>
                <stop offset="100%" stop-color="#0B4B5E"/>
              </linearGradient>
            </defs>
            <circle cx="85" cy="85" r="${R}" fill="none" stroke="var(--widget-sub-bg)" stroke-width="10"/>
            <circle data-el="progress" cx="85" cy="85" r="${R}" fill="none" stroke="url(#grad_${widget.id})" stroke-width="10"
              stroke-linecap="round" stroke-dasharray="${CIRC.toFixed(1)}" stroke-dashoffset="0"/>
          </svg>
          <div class="timer-center-readout">
            <div class="big-digits timer-digits" data-el="digits">05:00</div>
            <span class="muted-text" data-el="status">Ready</span>
          </div>
        </div>
        <div class="timer-custom-inputs">
          <input type="number" class="timer-num" data-el="minIn" min="0" max="180" value="${Math.floor(d.totalSec / 60)}" aria-label="Minutes">
          <span>:</span>
          <input type="number" class="timer-num" data-el="secIn" min="0" max="59" value="${d.totalSec % 60}" aria-label="Seconds">
          <select class="select-input" data-el="soundSel" style="width:auto;padding:5px 7px;font-size:0.78rem" aria-label="Alert sound">
            <option value="chime" ${d.sound === 'chime' ? 'selected' : ''}>Chime</option>
            <option value="bell" ${d.sound === 'bell' ? 'selected' : ''}>Bell</option>
            <option value="marimba" ${d.sound === 'marimba' ? 'selected' : ''}>Marimba</option>
            <option value="gong" ${d.sound === 'gong' ? 'selected' : ''}>Gong</option>
          </select>
        </div>
        <div class="btn-row">
          <button type="button" class="btn-sm primary" data-act="toggle">Start</button>
          <button type="button" class="btn-sm" data-act="reset">Reset</button>
          <button type="button" class="w-chip ${d.autoRepeat ? 'active' : ''}" data-act="repeat" title="Auto-repeat when finished">↻ Repeat</button>
        </div>
      </div>
    `;

    const progressEl = body.querySelector('[data-el="progress"]');
    const digitsEl = body.querySelector('[data-el="digits"]');
    const statusEl = body.querySelector('[data-el="status"]');
    const ringBox = body.querySelector('[data-el="ringBox"]');
    const minIn = body.querySelector('[data-el="minIn"]');
    const secIn = body.querySelector('[data-el="secIn"]');
    const soundSel = body.querySelector('[data-el="soundSel"]');
    const toggleBtn = body.querySelector('[data-act="toggle"]');

    function draw() {
      const ratio = d.totalSec > 0 ? Math.max(0, Math.min(1, d.remainingSec / d.totalSec)) : 0;
      progressEl.style.strokeDashoffset = (CIRC * (1 - ratio)).toFixed(1);
      digitsEl.textContent = U.formatDurationMMSS(Math.ceil(d.remainingSec));
      toggleBtn.textContent = running ? 'Pause' : (d.remainingSec < d.totalSec && d.remainingSec > 0 ? 'Resume' : 'Start');
    }

    function stopInterval() {
      clearInterval(iv);
      iv = null;
      running = false;
    }

    function tick() {
      const left = (endTs - Date.now()) / 1000;
      if (left <= 0) {
        d.remainingSec = 0;
        draw();
        U.SoundFX.play(d.sound);
        ringBox.classList.add('timer-finished-flash');
        statusEl.textContent = "Time's Up!";
        if (d.autoRepeat && d.totalSec > 0) {
          d.remainingSec = d.totalSec;
          endTs = Date.now() + d.totalSec * 1000;
          setTimeout(() => ringBox.classList.remove('timer-finished-flash'), 1400);
        } else {
          stopInterval();
          draw();
        }
        ctx.save();
        return;
      }
      d.remainingSec = left;
      draw();
    }

    function setDuration(sec) {
      stopInterval();
      ringBox.classList.remove('timer-finished-flash');
      d.totalSec = Math.max(1, sec);
      d.remainingSec = d.totalSec;
      minIn.value = Math.floor(d.totalSec / 60);
      secIn.value = d.totalSec % 60;
      statusEl.textContent = 'Ready';
      draw();
      ctx.save();
    }

    body.addEventListener('click', (e) => {
      const preset = e.target.closest('[data-preset]');
      if (preset) {
        setDuration(Number(preset.dataset.preset));
        return;
      }
      const actBtn = e.target.closest('[data-act]');
      if (!actBtn) return;
      const act = actBtn.dataset.act;
      if (act === 'toggle') {
        ringBox.classList.remove('timer-finished-flash');
        if (running) {
          stopInterval();
          statusEl.textContent = 'Paused';
          draw();
          ctx.save();
        } else {
          if (d.remainingSec <= 0) d.remainingSec = d.totalSec;
          running = true;
          statusEl.textContent = 'Running';
          endTs = Date.now() + d.remainingSec * 1000;
          iv = setInterval(tick, 150);
          draw();
        }
      } else if (act === 'reset') {
        setDuration(d.totalSec);
      } else if (act === 'repeat') {
        d.autoRepeat = !d.autoRepeat;
        actBtn.classList.toggle('active', d.autoRepeat);
        ctx.save();
      }
    });

    const onInputChange = () => {
      const mins = Math.max(0, parseInt(minIn.value, 10) || 0);
      const secs = Math.max(0, Math.min(59, parseInt(secIn.value, 10) || 0));
      setDuration(Math.max(1, mins * 60 + secs));
    };
    minIn.addEventListener('change', onInputChange);
    secIn.addEventListener('change', onInputChange);
    soundSel.addEventListener('change', () => {
      d.sound = soundSel.value;
      U.SoundFX.play(d.sound);
      ctx.save();
    });

    draw();
    ctx.onCleanup(() => stopInterval());
  };

  // ------------------------------------------------------------------------
  // 3. VISUAL TIMER (Classic Time-Timer Shrinking Pie Wedge)
  // ------------------------------------------------------------------------
  W.visualTimer = function (body, widget, ctx) {
    const d = widget.data = Object.assign({
      totalSec: 600,
      remainingSec: 600,
      color: '#2088A8',
      sound: 'gong'
    }, widget.data);

    let running = false;
    let endTs = 0;
    let iv = null;

    body.innerHTML = `
      <div class="timer-wrap">
        <div class="w-pill-row">
          <button type="button" class="w-chip" data-min="2">2m</button>
          <button type="button" class="w-chip" data-min="5">5m</button>
          <button type="button" class="w-chip" data-min="10">10m</button>
          <button type="button" class="w-chip" data-min="15">15m</button>
          <button type="button" class="w-chip" data-min="30">30m</button>
          <input type="color" data-el="colorIn" value="${d.color}" title="Wedge color" style="width:26px;height:24px;border:none;background:none;cursor:pointer;">
        </div>
        <svg class="visual-timer-disc" viewBox="0 0 200 200" aria-label="Visual countdown disc">
          <circle cx="100" cy="100" r="88" fill="var(--widget-sub-bg)" stroke="var(--widget-border)" stroke-width="3"/>
          <path data-el="wedge" fill="${d.color}" opacity="0.88"/>
          <circle cx="100" cy="100" r="10" fill="var(--widget-bg)" stroke="var(--widget-border)" stroke-width="2"/>
          <text x="100" y="24" text-anchor="middle" font-size="11" font-weight="800" fill="var(--widget-muted)">0</text>
          <text x="176" y="104" text-anchor="middle" font-size="11" font-weight="800" fill="var(--widget-muted)">15</text>
          <text x="100" y="185" text-anchor="middle" font-size="11" font-weight="800" fill="var(--widget-muted)">30</text>
          <text x="24" y="104" text-anchor="middle" font-size="11" font-weight="800" fill="var(--widget-muted)">45</text>
        </svg>
        <div class="big-digits" style="font-size:1.45rem" data-el="digits">10:00</div>
        <div class="btn-row">
          <button type="button" class="btn-sm primary" data-act="toggle">Start</button>
          <button type="button" class="btn-sm" data-act="reset">Reset</button>
        </div>
      </div>
    `;

    const wedgeEl = body.querySelector('[data-el="wedge"]');
    const digitsEl = body.querySelector('[data-el="digits"]');
    const colorIn = body.querySelector('[data-el="colorIn"]');
    const toggleBtn = body.querySelector('[data-act="toggle"]');

    function describeWedge(fraction) {
      if (fraction <= 0.001) return '';
      if (fraction >= 0.999) {
        return 'M 100 100 m -84 0 a 84 84 0 1 0 168 0 a 84 84 0 1 0 -168 0';
      }
      const angle = fraction * 360;
      const rad = (angle - 90) * Math.PI / 180;
      const x = 100 + 84 * Math.cos(rad);
      const y = 100 + 84 * Math.sin(rad);
      const largeArc = angle > 180 ? 1 : 0;
      return `M 100 100 L 100 16 A 84 84 0 ${largeArc} 1 ${x.toFixed(2)} ${y.toFixed(2)} Z`;
    }

    function draw() {
      const frac = d.totalSec > 0 ? Math.max(0, Math.min(1, d.remainingSec / d.totalSec)) : 0;
      wedgeEl.setAttribute('d', describeWedge(frac));
      wedgeEl.setAttribute('fill', d.color);
      digitsEl.textContent = U.formatDurationMMSS(Math.ceil(d.remainingSec));
      toggleBtn.textContent = running ? 'Pause' : 'Start';
    }

    function stop() {
      clearInterval(iv);
      iv = null;
      running = false;
    }

    function tick() {
      const left = (endTs - Date.now()) / 1000;
      if (left <= 0) {
        d.remainingSec = 0;
        stop();
        draw();
        U.SoundFX.play(d.sound);
        U.toast('Visual Timer finished!');
        ctx.save();
        return;
      }
      d.remainingSec = left;
      draw();
    }

    body.addEventListener('click', (e) => {
      const mBtn = e.target.closest('[data-min]');
      if (mBtn) {
        stop();
        d.totalSec = Number(mBtn.dataset.min) * 60;
        d.remainingSec = d.totalSec;
        draw();
        ctx.save();
        return;
      }
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (act === 'toggle') {
        if (running) {
          stop();
          draw();
        } else {
          if (d.remainingSec <= 0) d.remainingSec = d.totalSec;
          running = true;
          endTs = Date.now() + d.remainingSec * 1000;
          iv = setInterval(tick, 120);
          draw();
        }
      } else if (act === 'reset') {
        stop();
        d.remainingSec = d.totalSec;
        draw();
      }
    });

    colorIn.addEventListener('input', () => {
      d.color = colorIn.value;
      draw();
      ctx.save();
    });

    draw();
    ctx.onCleanup(() => stop());
  };

  // ------------------------------------------------------------------------
  // 4. STOPWATCH (Count-Up with Lap Split Recording)
  // ------------------------------------------------------------------------
  W.stopwatch = function (body, widget, ctx) {
    let running = false;
    let startTs = 0;
    let elapsedMs = 0;
    let laps = [];
    let raf = null;

    body.innerHTML = `
      <div class="big-digits stopwatch-digits" data-el="digits">00:00.00</div>
      <div class="btn-row" style="justify-content:center">
        <button type="button" class="btn-sm primary" data-act="toggle">Start</button>
        <button type="button" class="btn-sm" data-act="lap">Lap</button>
        <button type="button" class="btn-sm" data-act="reset">Reset</button>
      </div>
      <div class="laps-list" data-el="laps">
        <div class="muted-text" style="text-align:center;padding:12px 0">Press Lap while running to record split times</div>
      </div>
    `;

    const digitsEl = body.querySelector('[data-el="digits"]');
    const lapsEl = body.querySelector('[data-el="laps"]');
    const toggleBtn = body.querySelector('[data-act="toggle"]');

    function fmt(ms) {
      const totalCs = Math.floor(ms / 10);
      const cs = totalCs % 100;
      const totalSec = Math.floor(totalCs / 100);
      const sec = totalSec % 60;
      const min = Math.floor(totalSec / 60);
      const pad = (n) => String(n).padStart(2, '0');
      return `${pad(min)}:${pad(sec)}.${pad(cs)}`;
    }

    function renderLaps() {
      if (!laps.length) {
        lapsEl.innerHTML = `<div class="muted-text" style="text-align:center;padding:12px 0">Press Lap while running to record split times</div>`;
        return;
      }
      lapsEl.innerHTML = laps.map((l, idx) => `
        <div class="lap-row">
          <span>Lap ${laps.length - idx}</span>
          <span>+${fmt(l.delta)}</span>
          <strong>${fmt(l.total)}</strong>
        </div>
      `).join('');
    }

    function loop() {
      if (!running) return;
      digitsEl.textContent = fmt(elapsedMs + (performance.now() - startTs));
      raf = requestAnimationFrame(loop);
    }

    body.addEventListener('click', (e) => {
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (!act) return;
      if (act === 'toggle') {
        if (running) {
          elapsedMs += performance.now() - startTs;
          running = false;
          cancelAnimationFrame(raf);
          toggleBtn.textContent = 'Resume';
        } else {
          running = true;
          startTs = performance.now();
          toggleBtn.textContent = 'Pause';
          loop();
        }
      } else if (act === 'lap') {
        const cur = running ? elapsedMs + (performance.now() - startTs) : elapsedMs;
        if (cur <= 0) return;
        const prev = laps.length ? laps[0].total : 0;
        laps.unshift({ total: cur, delta: cur - prev });
        U.SoundFX.play('pop');
        renderLaps();
      } else if (act === 'reset') {
        running = false;
        cancelAnimationFrame(raf);
        elapsedMs = 0;
        laps = [];
        digitsEl.textContent = '00:00.00';
        toggleBtn.textContent = 'Start';
        renderLaps();
      }
    });

    ctx.onCleanup(() => cancelAnimationFrame(raf));
  };

  // ------------------------------------------------------------------------
  // 5. EVENT COUNTDOWN
  // ------------------------------------------------------------------------
  W.countdown = function (body, widget, ctx) {
    const defaultTarget = new Date(Date.now() + 14 * 86400 * 1000);
    defaultTarget.setHours(15, 45, 0, 0);
    const isoLocal = new Date(defaultTarget.getTime() - defaultTarget.getTimezoneOffset() * 60000)
      .toISOString().slice(0, 16);

    const d = widget.data = Object.assign({
      eventName: 'Husky Spirit Assembly',
      targetIso: isoLocal
    }, widget.data);

    body.innerHTML = `
      <input type="text" class="text-input" data-el="nameIn" value="${U.escapeHtml(d.eventName)}" placeholder="Event Name" style="font-weight:800;text-align:center;">
      <div class="countdown-grid">
        <div class="cd-unit"><span class="cd-val" data-cd="d">0</span><span class="cd-lbl">Days</span></div>
        <div class="cd-unit"><span class="cd-val" data-cd="h">0</span><span class="cd-lbl">Hours</span></div>
        <div class="cd-unit"><span class="cd-val" data-cd="m">0</span><span class="cd-lbl">Min</span></div>
        <div class="cd-unit"><span class="cd-val" data-cd="s">0</span><span class="cd-lbl">Sec</span></div>
      </div>
      <div style="display:flex;align-items:center;gap:8px;margin-top:auto;">
        <span class="muted-text" style="white-space:nowrap;">Target:</span>
        <input type="datetime-local" class="text-input" data-el="dateIn" value="${U.escapeHtml(d.targetIso)}" style="font-size:0.8rem;padding:5px 8px;">
      </div>
    `;

    const nameIn = body.querySelector('[data-el="nameIn"]');
    const dateIn = body.querySelector('[data-el="dateIn"]');
    const cdEls = {
      d: body.querySelector('[data-cd="d"]'),
      h: body.querySelector('[data-cd="h"]'),
      m: body.querySelector('[data-cd="m"]'),
      s: body.querySelector('[data-cd="s"]')
    };

    function update() {
      const target = new Date(d.targetIso).getTime();
      const diff = Math.max(0, Math.floor((target - Date.now()) / 1000));
      cdEls.d.textContent = Math.floor(diff / 86400);
      cdEls.h.textContent = Math.floor((diff % 86400) / 3600);
      cdEls.m.textContent = Math.floor((diff % 3600) / 60);
      cdEls.s.textContent = diff % 60;
    }

    nameIn.addEventListener('input', () => { d.eventName = nameIn.value; ctx.save(); });
    dateIn.addEventListener('change', () => { d.targetIso = dateIn.value; update(); ctx.save(); });

    update();
    const iv = setInterval(update, 1000);
    ctx.onCleanup(() => clearInterval(iv));
  };

  // ------------------------------------------------------------------------
  // 6. CALENDAR (Interactive Monthly Calendar with Day Notes)
  // ------------------------------------------------------------------------
  W.calendar = function (body, widget, ctx) {
    const today = new Date();
    const d = widget.data = Object.assign({
      year: today.getFullYear(),
      month: today.getMonth(),
      notes: {}
    }, widget.data);

    let selectedKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

    body.innerHTML = `
      <div class="cal-head">
        <button type="button" class="btn-sm" data-nav="-1" aria-label="Previous Month">‹</button>
        <span class="cal-month-title" data-el="monthTitle"></span>
        <div class="btn-row" style="gap:4px">
          <button type="button" class="btn-sm" data-nav="0" style="padding:4px 8px;font-size:0.74rem">Today</button>
          <button type="button" class="btn-sm" data-nav="1" aria-label="Next Month">›</button>
        </div>
      </div>
      <div class="cal-grid" data-el="grid"></div>
      <div class="cal-note-box">
        <input type="text" class="text-input" data-el="noteIn" placeholder="Add reminder for selected day..." style="font-size:0.8rem;padding:6px 9px;">
        <button type="button" class="btn-sm primary" data-act="saveNote">Save</button>
      </div>
    `;

    const monthTitle = body.querySelector('[data-el="monthTitle"]');
    const grid = body.querySelector('[data-el="grid"]');
    const noteIn = body.querySelector('[data-el="noteIn"]');

    function render() {
      const ref = new Date(d.year, d.month, 1);
      monthTitle.textContent = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(ref);
      const firstDow = ref.getDay();
      const daysInMonth = new Date(d.year, d.month + 1, 0).getDate();
      const prevDays = new Date(d.year, d.month, 0).getDate();
      const now = new Date();
      const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

      const dows = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      let html = dows.map((w) => `<div class="cal-dow">${w}</div>`).join('');

      for (let i = firstDow - 1; i >= 0; i--) {
        html += `<button type="button" class="cal-day other-month" disabled>${prevDays - i}</button>`;
      }
      for (let day = 1; day <= daysInMonth; day++) {
        const key = `${d.year}-${String(d.month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const cls = ['cal-day'];
        if (key === todayKey) cls.push('is-today');
        if (d.notes[key]) cls.push('has-note');
        const selStyle = key === selectedKey && key !== todayKey ? ' style="outline:2px solid var(--cardinal)"' : '';
        html += `<button type="button" class="${cls.join(' ')}" data-day-key="${key}"${selStyle} title="${U.escapeHtml(d.notes[key] || key)}">${day}</button>`;
      }
      grid.innerHTML = html;
      noteIn.value = d.notes[selectedKey] || '';
      noteIn.placeholder = `Note for ${selectedKey}...`;
    }

    body.addEventListener('click', (e) => {
      const nav = e.target.closest('[data-nav]');
      if (nav) {
        const step = Number(nav.dataset.nav);
        if (step === 0) {
          const n = new Date();
          d.year = n.getFullYear();
          d.month = n.getMonth();
          selectedKey = `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`;
        } else {
          d.month += step;
          if (d.month < 0) { d.month = 11; d.year--; }
          if (d.month > 11) { d.month = 0; d.year++; }
        }
        render();
        ctx.save();
        return;
      }
      const dayBtn = e.target.closest('[data-day-key]');
      if (dayBtn) {
        selectedKey = dayBtn.dataset.dayKey;
        render();
        return;
      }
      if (e.target.closest('[data-act="saveNote"]')) {
        const val = noteIn.value.trim();
        if (val) d.notes[selectedKey] = val;
        else delete d.notes[selectedKey];
        ctx.save();
        render();
        U.toast(`Saved calendar note for ${selectedKey}`);
      }
    });

    render();
  };

  // ------------------------------------------------------------------------
  // 7. HOSFORD BELL SCHEDULES (2026-2027 · 4 Official Schedules + Live Clock
  //    + Minutes Left in Current Period & School Day — Periods Only)
  // ------------------------------------------------------------------------
  const HOSFORD_BELL_SCHEDULES = {
    regular: {
      id: 'regular',
      label: 'Regular',
      subtitle: 'Regular Bell Schedule · First Bell 9:10 AM',
      dayStart: '09:15',
      dayEnd: '16:00',
      periods: [
        { label: 'Period 1 & Advisory', start: '09:15', end: '10:20', note: '47 + 18 min' },
        { label: 'Period 2', start: '10:24', end: '11:11', note: '47 min' },
        { label: 'Period 3', start: '11:15', end: '12:02', note: '47 min' },
        { label: 'Lunch A', start: '12:06', end: '12:36', note: '30 min', lunch: 'A' },
        { label: 'Period 4 (Lunch B)', start: '12:06', end: '12:53', note: '47 min', lunch: 'B' },
        { label: 'Period 4 (Lunch A)', start: '12:40', end: '13:27', note: '47 min', lunch: 'A' },
        { label: 'Lunch B', start: '12:57', end: '13:27', note: '30 min', lunch: 'B' },
        { label: 'Period 5', start: '13:31', end: '14:18', note: '47 min' },
        { label: 'Period 6', start: '14:22', end: '15:09', note: '47 min' },
        { label: 'Period 7', start: '15:13', end: '16:00', note: '47 min' }
      ]
    },
    earlyRelease: {
      id: 'earlyRelease',
      label: 'Early Release',
      subtitle: 'Early Release (1:45 PM) · First Bell 9:10 AM',
      dayStart: '09:15',
      dayEnd: '13:45',
      periods: [
        { label: 'Period 1 & Advisory', start: '09:15', end: '09:59', note: '28 + 16 min' },
        { label: 'Period 2', start: '10:03', end: '10:31', note: '28 min' },
        { label: 'Period 3', start: '10:35', end: '11:03', note: '28 min' },
        { label: 'Lunch A', start: '11:07', end: '11:37', note: '31 min', lunch: 'A' },
        { label: 'Period 4 (Lunch B)', start: '11:07', end: '11:35', note: '28 min', lunch: 'B' },
        { label: 'Lunch B', start: '11:39', end: '12:09', note: '31 min', lunch: 'B' },
        { label: 'Period 4 (Lunch A)', start: '11:41', end: '12:09', note: '28 min', lunch: 'A' },
        { label: 'Period 5', start: '12:13', end: '12:41', note: '28 min' },
        { label: 'Period 6', start: '12:45', end: '13:13', note: '28 min' },
        { label: 'Period 7', start: '13:17', end: '13:45', note: '28 min' }
      ]
    },
    early2pm: {
      id: 'early2pm',
      label: '2pm Release',
      subtitle: '2pm Early Release · 30m Classes, 17m Advisory',
      dayStart: '09:15',
      dayEnd: '14:00',
      periods: [
        { label: 'Planning / Duty', start: '09:00', end: '09:15', note: '15 min', staff: true },
        { label: '1st Period', start: '09:15', end: '09:45', note: '30 min' },
        { label: 'Advisory', start: '09:45', end: '10:02', note: '17 min' },
        { label: '2nd Period', start: '10:06', end: '10:36', note: '30 min' },
        { label: '3rd Period', start: '10:40', end: '11:10', note: '30 min' },
        { label: 'Lunch A', start: '11:14', end: '11:44', note: '30 min', lunch: 'A' },
        { label: '4th Period (Lunch B)', start: '11:14', end: '11:44', note: '30 min', lunch: 'B' },
        { label: '4th Period (Lunch A)', start: '11:48', end: '12:18', note: '30 min', lunch: 'A' },
        { label: 'Lunch B', start: '11:48', end: '12:18', note: '30 min', lunch: 'B' },
        { label: '5th Period', start: '12:22', end: '12:52', note: '30 min' },
        { label: '6th Period', start: '12:56', end: '13:26', note: '30 min' },
        { label: '7th Period', start: '13:30', end: '14:00', note: '30 min' },
        { label: 'Planning / Duty', start: '14:00', end: '14:15', note: '15 min', staff: true }
      ]
    },
    late2hr: {
      id: 'late2hr',
      label: '2-Hr Late',
      subtitle: '2 Hour Late Start · 30m Classes, 16m Advisory',
      dayStart: '11:15',
      dayEnd: '16:00',
      periods: [
        { label: 'Planning / Duty', start: '11:00', end: '11:15', note: '15 min', staff: true },
        { label: '1st Period', start: '11:15', end: '11:45', note: '30 min' },
        { label: 'Advisory', start: '11:45', end: '12:01', note: '16 min' },
        { label: '2nd Period', start: '12:05', end: '12:35', note: '30 min' },
        { label: '3rd Period', start: '12:39', end: '13:09', note: '30 min' },
        { label: 'Lunch A', start: '13:13', end: '13:43', note: '30 min', lunch: 'A' },
        { label: '4th Period (Lunch B)', start: '13:13', end: '13:43', note: '30 min', lunch: 'B' },
        { label: '4th Period (Lunch A)', start: '13:47', end: '14:17', note: '30 min', lunch: 'A' },
        { label: 'Lunch B', start: '13:47', end: '14:17', note: '30 min', lunch: 'B' },
        { label: '5th Period', start: '14:21', end: '14:51', note: '30 min' },
        { label: '6th Period', start: '14:55', end: '15:25', note: '30 min' },
        { label: '7th Period', start: '15:29', end: '16:00', note: '31 min' },
        { label: 'Planning / Duty', start: '16:00', end: '16:15', note: '15 min', staff: true }
      ]
    }
  };

  W.timetable = function (body, widget, ctx) {
    const d = widget.data = Object.assign({
      scheduleId: 'regular',
      lunchTrack: 'A'
    }, widget.data);

    function toSec(hhmm) {
      const [h, m] = String(hhmm || '00:00').split(':').map(Number);
      return ((h || 0) * 60 + (m || 0)) * 60;
    }

    function fmt12(hhmm) {
      const [h, m] = String(hhmm || '00:00').split(':').map(Number);
      const ampm = h >= 12 ? 'PM' : 'AM';
      const h12 = h % 12 || 12;
      return `${h12}:${String(m || 0).padStart(2, '0')} ${ampm}`;
    }

    body.innerHTML = `
      <div class="bell-schedule-bar" data-el="schedBtns">
        ${Object.values(HOSFORD_BELL_SCHEDULES).map((sc) => `
          <button type="button" class="w-chip ${d.scheduleId === sc.id ? 'active' : ''}" data-sched="${sc.id}">${sc.label}</button>
        `).join('')}
        <button type="button" class="w-chip" data-act="lunchToggle" title="Switch Lunch A / Lunch B for live Period 4 countdown" style="margin-left:auto">Lunch ${d.lunchTrack}</button>
      </div>
      <div class="bell-telemetry" data-el="telemetry"></div>
      <div class="timetable-list" data-el="list"></div>
    `;

    const telemetryEl = body.querySelector('[data-el="telemetry"]');
    const listEl = body.querySelector('[data-el="list"]');
    const schedBtns = body.querySelector('[data-el="schedBtns"]');

    function update() {
      const sched = HOSFORD_BELL_SCHEDULES[d.scheduleId] || HOSFORD_BELL_SCHEDULES.regular;
      const now = new Date();
      const nowSec = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
      const clockStr = U.formatTime(now, { hour24: false, showSeconds: true });

      // Filter periods for active lunch track when computing live period countdown
      const trackPeriods = sched.periods.filter((p) => !p.lunch || p.lunch === d.lunchTrack);
      const studentPeriods = trackPeriods.filter((p) => !p.staff);

      let currentPeriod = trackPeriods.find((p) => nowSec >= toSec(p.start) && nowSec < toSec(p.end));
      let nextPeriod = trackPeriods.find((p) => toSec(p.start) > nowSec);

      const dayStartSec = toSec(sched.dayStart);
      const dayEndSec = toSec(sched.dayEnd);

      let periodStatMain = '';
      let periodStatSub = '';
      let pct = 0;

      if (currentPeriod) {
        const startS = toSec(currentPeriod.start);
        const endS = toSec(currentPeriod.end);
        const remMin = Math.max(1, Math.ceil((endS - nowSec) / 60));
        pct = Math.max(0, Math.min(100, ((nowSec - startS) / (endS - startS)) * 100));
        periodStatMain = `${remMin} min left`;
        periodStatSub = `in ${currentPeriod.label}`;
      } else if (nextPeriod && nowSec >= dayStartSec && nowSec < dayEndSec) {
        const waitMin = Math.max(1, Math.ceil((toSec(nextPeriod.start) - nowSec) / 60));
        periodStatMain = `${waitMin} min`;
        periodStatSub = `Passing → ${nextPeriod.label}`;
      } else if (nowSec < dayStartSec) {
        const untilMin = Math.ceil((dayStartSec - nowSec) / 60);
        const hrs = Math.floor(untilMin / 60);
        const mins = untilMin % 60;
        periodStatMain = hrs > 0 ? `${hrs}h ${mins}m` : `${mins} min`;
        periodStatSub = `until ${studentPeriods[0]?.label || '1st Period'}`;
      } else {
        periodStatMain = '0 min';
        periodStatSub = 'School day complete';
      }

      let dayMain = '';
      let daySub = `Dismissal ${fmt12(sched.dayEnd)}`;
      if (nowSec < dayStartSec) {
        const totalMin = Math.round((dayEndSec - dayStartSec) / 60);
        dayMain = `${totalMin} min`;
        daySub = `Full day (${fmt12(sched.dayStart)}–${fmt12(sched.dayEnd)})`;
      } else if (nowSec < dayEndSec) {
        const remDayMin = Math.max(1, Math.ceil((dayEndSec - nowSec) / 60));
        dayMain = `${remDayMin} min left`;
        daySub = `Until ${fmt12(sched.dayEnd)}`;
      } else {
        dayMain = 'Done';
        daySub = `Dismissed at ${fmt12(sched.dayEnd)}`;
      }

      telemetryEl.innerHTML = `
        <div class="bell-tel-grid">
          <div class="bell-tel-card">
            <span class="bell-tel-lbl">Live Clock</span>
            <strong class="bell-tel-val">${U.escapeHtml(clockStr)}</strong>
            <span class="bell-tel-sub">${U.escapeHtml(sched.label)} · Lunch ${d.lunchTrack}</span>
          </div>
          <div class="bell-tel-card accent">
            <span class="bell-tel-lbl">Period Countdown</span>
            <strong class="bell-tel-val">${U.escapeHtml(periodStatMain)}</strong>
            <span class="bell-tel-sub">${U.escapeHtml(periodStatSub)}</span>
          </div>
          <div class="bell-tel-card">
            <span class="bell-tel-lbl">Day Remaining</span>
            <strong class="bell-tel-val">${U.escapeHtml(dayMain)}</strong>
            <span class="bell-tel-sub">${U.escapeHtml(daySub)}</span>
          </div>
        </div>
        ${currentPeriod ? `<div class="bell-progress"><div class="bell-progress-fill" style="width:${pct.toFixed(1)}%"></div></div>` : ''}
      `;

      // Render periods-only schedule rows
      listEl.innerHTML = sched.periods.map((p) => {
        const s = toSec(p.start);
        const e = toSec(p.end);
        const isNow = nowSec >= s && nowSec < e && (!p.lunch || p.lunch === d.lunchTrack);
        const isPast = nowSec >= e;
        const dimOtherLunch = p.lunch && p.lunch !== d.lunchTrack;
        return `
          <div class="tt-row bell-row ${isNow ? 'is-now' : ''} ${isPast ? 'is-done' : ''}" style="${dimOtherLunch ? 'opacity:0.48' : ''}">
            <span class="tt-time">${fmt12(p.start)}–${fmt12(p.end)}</span>
            <span class="bell-period-name">${U.escapeHtml(p.label)} ${isNow ? '<span class="tt-now-badge">Now</span>' : ''}</span>
            <span class="bell-dur">${U.escapeHtml(p.note)}</span>
          </div>
        `;
      }).join('');
    }

    schedBtns.addEventListener('click', (e) => {
      const sBtn = e.target.closest('[data-sched]');
      if (sBtn) {
        d.scheduleId = sBtn.dataset.sched;
        schedBtns.querySelectorAll('[data-sched]').forEach((b) => b.classList.toggle('active', b === sBtn));
        ctx.save();
        update();
        return;
      }
      const lBtn = e.target.closest('[data-act="lunchToggle"]');
      if (lBtn) {
        d.lunchTrack = d.lunchTrack === 'A' ? 'B' : 'A';
        lBtn.textContent = `Lunch ${d.lunchTrack}`;
        ctx.save();
        update();
      }
    });

    update();
    const iv = setInterval(update, 1000);
    ctx.onCleanup(() => clearInterval(iv));
  };
})(window.HosfordWidgets, window.HosfordUtils);
