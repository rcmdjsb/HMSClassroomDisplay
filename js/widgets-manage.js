/* ==========================================================================
   Hosford Classroom Display — Classroom Management Widgets (4)
   Traffic Light, Sound Level (Noise Meter), Work Symbols, Webcam
   ========================================================================== */

window.HosfordWidgets = window.HosfordWidgets || {};

(function (W, U) {
  'use strict';

  // ------------------------------------------------------------------------
  // 14. TRAFFIC LIGHT (Red / Yellow / Green with Custom Labels & Orientation)
  // ------------------------------------------------------------------------
  W.traffic = function (body, widget, ctx) {
    const d = widget.data = Object.assign({
      light: 'green',
      orientation: 'vertical',
      labels: {
        red: 'Stop & Listen',
        yellow: 'Wrap Up / Low Voices',
        green: 'Go! Active Learning'
      }
    }, widget.data);

    function render() {
      const activeText = d.labels[d.light] || '';
      body.innerHTML = `
        <div class="traffic-wrap">
          <div class="traffic-housing ${d.orientation === 'horizontal' ? 'horizontal' : ''}" role="radiogroup" aria-label="Classroom traffic light">
            <button type="button" class="tl-bulb red ${d.light === 'red' ? 'on' : ''}" data-light="red" aria-label="Red light: ${U.escapeHtml(d.labels.red)}" aria-checked="${d.light === 'red'}" role="radio"></button>
            <button type="button" class="tl-bulb yellow ${d.light === 'yellow' ? 'on' : ''}" data-light="yellow" aria-label="Yellow light: ${U.escapeHtml(d.labels.yellow)}" aria-checked="${d.light === 'yellow'}" role="radio"></button>
            <button type="button" class="tl-bulb green ${d.light === 'green' ? 'on' : ''}" data-light="green" aria-label="Green light: ${U.escapeHtml(d.labels.green)}" aria-checked="${d.light === 'green'}" role="radio"></button>
          </div>
          <input type="text" class="text-input tl-status-text" data-el="lblIn" value="${U.escapeHtml(activeText)}" aria-label="Current light status message" style="border:none;background:transparent;padding:2px 6px;">
          <button type="button" class="w-chip" data-act="orient">${d.orientation === 'horizontal' ? 'Vertical View' : 'Horizontal View'}</button>
        </div>
      `;

      body.querySelector('[data-el="lblIn"]').addEventListener('change', (e) => {
        d.labels[d.light] = e.target.value;
        ctx.save();
      });
    }

    body.addEventListener('click', (e) => {
      const bulb = e.target.closest('[data-light]');
      if (bulb) {
        d.light = bulb.dataset.light;
        U.SoundFX.play('pop');
        ctx.save();
        render();
        return;
      }
      if (e.target.closest('[data-act="orient"]')) {
        d.orientation = d.orientation === 'horizontal' ? 'vertical' : 'horizontal';
        ctx.save();
        render();
      }
    });

    render();
  };

  // ------------------------------------------------------------------------
  // 15. SOUND LEVEL (Live Microphone Noise Meter + Demo Simulator)
  // ------------------------------------------------------------------------
  W.sound = function (body, widget, ctx) {
    const d = widget.data = Object.assign({
      threshold: 68,
      sensitivity: 1.3,
      alertSound: true
    }, widget.data);

    let mode = 'idle'; // 'idle' | 'mic' | 'demo'
    let stream = null;
    let audioCtx = null;
    let analyser = null;
    let raf = null;
    let lastAlertTs = 0;

    const BAR_COUNT = 16;

    body.innerHTML = `
      <div class="w-toolbar" style="justify-content:space-between">
        <div class="btn-row" style="gap:5px">
          <button type="button" class="btn-sm primary" data-act="mic">${U.ICONS.sound} Enable Mic</button>
          <button type="button" class="btn-sm" data-act="demo">Demo</button>
        </div>
        <label class="checkbox-label" style="font-size:0.75rem">
          <input type="checkbox" data-el="bellChk" ${d.alertSound ? 'checked' : ''}> Alert Bell
        </label>
      </div>
      <div class="sound-bars" data-el="barsBox">
        ${Array.from({ length: BAR_COUNT }, () => '<div class="sound-bar" style="height:8%"></div>').join('')}
        <div class="sound-threshold-line" data-el="threshLine" style="bottom:${d.threshold}%"></div>
      </div>
      <div class="sound-alert-banner" data-el="banner">Click Enable Mic (or Demo) to monitor noise level</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:8px;font-size:0.75rem">
        <label>Max Limit: <strong data-el="threshVal">${d.threshold}%</strong>
          <input type="range" min="20" max="95" value="${d.threshold}" data-el="threshRange" style="width:100%">
        </label>
        <label>Sensitivity: <strong data-el="sensVal">${d.sensitivity.toFixed(1)}x</strong>
          <input type="range" min="0.5" max="3" step="0.1" value="${d.sensitivity}" data-el="sensRange" style="width:100%">
        </label>
      </div>
    `;

    const bars = Array.from(body.querySelectorAll('.sound-bar'));
    const threshLine = body.querySelector('[data-el="threshLine"]');
    const banner = body.querySelector('[data-el="banner"]');
    const micBtn = body.querySelector('[data-act="mic"]');
    const demoBtn = body.querySelector('[data-act="demo"]');

    function stopAll() {
      cancelAnimationFrame(raf);
      raf = null;
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
        stream = null;
      }
      if (audioCtx) {
        audioCtx.close().catch(() => {});
        audioCtx = null;
      }
      analyser = null;
      mode = 'idle';
      micBtn.innerHTML = `${U.ICONS.sound} Enable Mic`;
      demoBtn.textContent = 'Demo';
      bars.forEach((b) => { b.style.height = '8%'; b.style.background = '#10B981'; });
      banner.classList.remove('too-loud');
      banner.textContent = 'Monitoring paused';
    }

    function paintLevel(levelPct) {
      const clamped = Math.max(4, Math.min(100, levelPct));
      bars.forEach((bar, i) => {
        const wave = Math.sin(Date.now() / 160 + i * 0.55) * 8;
        const h = Math.max(6, Math.min(100, clamped * (0.75 + 0.25 * Math.sin(i / BAR_COUNT * Math.PI)) + wave));
        bar.style.height = `${h.toFixed(0)}%`;
        bar.style.background = h >= d.threshold ? '#EF4444' : h >= d.threshold * 0.72 ? '#F59E0B' : '#10B981';
      });

      if (clamped >= d.threshold) {
        banner.classList.add('too-loud');
        banner.textContent = `Too Loud! (${Math.round(clamped)}%) — Please lower voices`;
        if (d.alertSound && Date.now() - lastAlertTs > 3500) {
          lastAlertTs = Date.now();
          U.SoundFX.play('alert');
        }
      } else {
        banner.classList.remove('too-loud');
        banner.textContent = clamped < 35
          ? `Calm & Focused (${Math.round(clamped)}%)`
          : `Good Working Volume (${Math.round(clamped)}%)`;
      }
    }

    function runLoop() {
      if (mode === 'mic' && analyser) {
        const buf = new Uint8Array(analyser.frequencyBinCount);
        analyser.getByteTimeDomainData(buf);
        let sumSq = 0;
        for (let i = 0; i < buf.length; i++) {
          const norm = (buf[i] - 128) / 128;
          sumSq += norm * norm;
        }
        const rms = Math.sqrt(sumSq / buf.length);
        paintLevel(rms * 240 * d.sensitivity);
      } else if (mode === 'demo') {
        const t = Date.now() / 700;
        const sim = 38 + Math.sin(t) * 20 + Math.sin(t * 2.7) * 16 + (Math.random() * 8);
        paintLevel(sim * (d.sensitivity / 1.3));
      } else {
        return;
      }
      raf = requestAnimationFrame(runLoop);
    }

    async function startMic() {
      stopAll();
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        banner.textContent = 'Microphone API unavailable here — try Demo mode!';
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        audioCtx = new AudioCtx();
        const src = audioCtx.createMediaStreamSource(stream);
        analyser = audioCtx.createAnalyser();
        analyser.fftSize = 256;
        src.connect(analyser);
        mode = 'mic';
        micBtn.textContent = 'Stop Mic';
        runLoop();
      } catch (err) {
        banner.textContent = 'Mic access declined — use Demo mode or allow mic in browser.';
      }
    }

    body.addEventListener('click', (e) => {
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (act === 'mic') {
        if (mode === 'mic') stopAll();
        else startMic();
      } else if (act === 'demo') {
        if (mode === 'demo') stopAll();
        else {
          stopAll();
          mode = 'demo';
          demoBtn.textContent = 'Stop Demo';
          runLoop();
        }
      }
    });

    body.querySelector('[data-el="threshRange"]').addEventListener('input', (e) => {
      d.threshold = Number(e.target.value);
      body.querySelector('[data-el="threshVal"]').textContent = `${d.threshold}%`;
      threshLine.style.bottom = `${d.threshold}%`;
      ctx.save();
    });

    body.querySelector('[data-el="sensRange"]').addEventListener('input', (e) => {
      d.sensitivity = Number(e.target.value);
      body.querySelector('[data-el="sensVal"]').textContent = `${d.sensitivity.toFixed(1)}x`;
      ctx.save();
    });

    body.querySelector('[data-el="bellChk"]').addEventListener('change', (e) => {
      d.alertSound = e.target.checked;
      ctx.save();
    });

    ctx.onCleanup(() => stopAll());
  };

  // ------------------------------------------------------------------------
  // 16. WORK SYMBOLS (Silence, Whisper, Ask a Neighbor, Work Together)
  // ------------------------------------------------------------------------
  W.workSymbols = function (body, widget, ctx) {
    const MODES = {
      silence: {
        title: 'Silence',
        desc: 'Independent focus — zero voices',
        icon: U.ICONS.wsSilence,
        accent: '#0B4B5E',
        bg: 'rgba(11, 75, 94, 0.09)',
        border: 'rgba(11, 75, 94, 0.2)'
      },
      whisper: {
        title: 'Whisper',
        desc: 'Quiet indoor voice — table reach only',
        icon: U.ICONS.wsWhisper,
        accent: '#D97706',
        bg: 'rgba(217, 119, 6, 0.09)',
        border: 'rgba(217, 119, 6, 0.22)'
      },
      neighbor: {
        title: 'Ask a Neighbor',
        desc: 'Check in quietly with your table partner',
        icon: U.ICONS.wsNeighbor,
        accent: '#1B7D9B',
        bg: 'rgba(27, 125, 155, 0.09)',
        border: 'rgba(27, 125, 155, 0.24)'
      },
      together: {
        title: 'Work Together',
        desc: 'Collaborate, share ideas & lift up the pack',
        icon: U.ICONS.wsTogether,
        accent: '#059669',
        bg: 'rgba(5, 150, 105, 0.09)',
        border: 'rgba(5, 150, 105, 0.22)'
      }
    };

    const d = widget.data = Object.assign({ mode: 'neighbor' }, widget.data);

    function render() {
      const cur = MODES[d.mode] || MODES.neighbor;
      body.innerHTML = `
        <div class="work-symbol-hero" style="--ws-bg:${cur.bg};--ws-accent:${cur.accent};--ws-border:${cur.border}">
          <div class="work-symbol-icon">${cur.icon}</div>
          <h3 class="work-symbol-title">${cur.title}</h3>
          <p class="work-symbol-desc">${cur.desc}</p>
        </div>
        <div class="work-symbol-selector">
          ${Object.entries(MODES).map(([key, m]) => `
            <button type="button" class="ws-opt ${d.mode === key ? 'active' : ''}" data-mode="${key}">
              <span>${m.icon}</span>
              <span>${m.title.split(' ')[0]}</span>
            </button>
          `).join('')}
        </div>
      `;
    }

    body.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-mode]');
      if (!btn) return;
      d.mode = btn.dataset.mode;
      U.SoundFX.play('pop');
      ctx.save();
      render();
    });

    render();
  };

  // ------------------------------------------------------------------------
  // 17. WEBCAM (Mirror / Document Camera / Freeze Frame)
  // ------------------------------------------------------------------------
  W.webcam = function (body, widget, ctx) {
    let stream = null;
    let mirrored = true;
    let frozen = false;

    body.innerHTML = `
      <div class="w-toolbar" style="justify-content:space-between">
        <button type="button" class="btn-sm primary" data-act="start">${U.ICONS.webcam} Start Camera</button>
        <div class="btn-row" style="gap:4px">
          <button type="button" class="w-chip active" data-act="mirror">Mirror</button>
          <button type="button" class="w-chip" data-act="freeze">Freeze</button>
        </div>
      </div>
      <div class="webcam-stage" data-el="stage">
        <video class="webcam-video mirrored" data-el="video" autoplay playsinline muted hidden></video>
        <div class="muted-text" data-el="placeholder" style="color:#D1D5DB;text-align:center;padding:18px;">
          Click <strong>Start Camera</strong> to use as a document camera or class mirror.
        </div>
      </div>
    `;

    const video = body.querySelector('[data-el="video"]');
    const placeholder = body.querySelector('[data-el="placeholder"]');
    const startBtn = body.querySelector('[data-act="start"]');
    const mirrorBtn = body.querySelector('[data-act="mirror"]');
    const freezeBtn = body.querySelector('[data-act="freeze"]');

    function stopCam() {
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
        stream = null;
      }
      video.srcObject = null;
      video.hidden = true;
      placeholder.hidden = false;
      startBtn.innerHTML = `${U.ICONS.webcam} Start Camera`;
      frozen = false;
      freezeBtn.classList.remove('active');
    }

    async function startCam() {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        placeholder.textContent = 'Webcam API unavailable in this browser context.';
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        video.srcObject = stream;
        video.hidden = false;
        placeholder.hidden = true;
        startBtn.textContent = 'Stop Camera';
      } catch (err) {
        placeholder.textContent = 'Camera permission denied or no camera found.';
      }
    }

    body.addEventListener('click', (e) => {
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (act === 'start') {
        if (stream) stopCam();
        else startCam();
      } else if (act === 'mirror') {
        mirrored = !mirrored;
        video.classList.toggle('mirrored', mirrored);
        mirrorBtn.classList.toggle('active', mirrored);
      } else if (act === 'freeze' && stream) {
        frozen = !frozen;
        if (frozen) video.pause();
        else video.play();
        freezeBtn.classList.toggle('active', frozen);
        freezeBtn.textContent = frozen ? 'Unfreeze' : 'Freeze';
      }
    });

    ctx.onCleanup(() => stopCam());
  };
})(window.HosfordWidgets, window.HosfordUtils);
