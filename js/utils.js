/* ==========================================================================
   Hosford Middle School Classroom Display — Utilities, Audio, Icons & QR Code
   ========================================================================== */

window.HosfordUtils = (function () {
  'use strict';

  // ---- Unique ID helper ----
  function uid(prefix = 'id') {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return `${prefix}_${window.crypto.randomUUID().slice(0, 8)}`;
    }
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  // ---- Strict Initials-Only Validator (Prevents Full Names / PII) ----
  function parseInitialsOnly(raw) {
    const cleaned = String(raw || '').trim();
    if (!cleaned) return { ok: false, error: 'Enter student initials (e.g., A.M.).' };
    // Reject obvious full names: any single word longer than 4 letters, or spaces separating long words
    const tokens = cleaned.split(/[\s.,/-]+/).filter(Boolean);
    if (!tokens.length) return { ok: false, error: 'Enter student initials (e.g., A.M.).' };
    // Allow 1-4 initials (e.g. "AM", "A.M.", "J R K", "A.M.S.") — each token must be 1 letter, OR single 1-4 letter cluster like "AM"
    const allLettersOnly = tokens.every((t) => /^[a-zA-Z]+$/.test(t));
    if (!allLettersOnly) {
      return { ok: false, error: 'Initials only (letters, e.g., A.M.) — no numbers or full names.' };
    }
    let letters = '';
    if (tokens.length === 1) {
      if (tokens[0].length > 3) {
        return { ok: false, error: 'Initials only (max 3 letters, e.g., A.M.) — no full names for student privacy.' };
      }
      letters = tokens[0].toUpperCase();
    } else {
      if (tokens.length > 4 || tokens.some((t) => t.length > 1)) {
        return { ok: false, error: 'Please enter initials only (e.g., A.M. or J.R.K.) — no full names (No PII).' };
      }
      letters = tokens.join('').toUpperCase();
    }
    const formatted = letters.split('').join('.') + '.';
    return { ok: true, value: formatted };
  }

  // ---- Safe HTML escaping & light rich-text sanitization ----
  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function sanitizeHtml(dirty) {
    const template = document.createElement('template');
    template.innerHTML = String(dirty ?? '');
    const allowedTags = new Set([
      'B', 'STRONG', 'I', 'EM', 'U', 'S', 'BR', 'P', 'DIV', 'SPAN',
      'UL', 'OL', 'LI', 'H1', 'H2', 'H3', 'H4', 'BLOCKQUOTE', 'HR', 'FONT'
    ]);
    const allowedAttrs = new Set(['style', 'color', 'align']);

    function clean(node) {
      const children = Array.from(node.childNodes);
      for (const child of children) {
        if (child.nodeType === Node.ELEMENT_NODE) {
          if (!allowedTags.has(child.tagName)) {
            const text = document.createTextNode(child.textContent || '');
            child.replaceWith(text);
            continue;
          }
          for (const attr of Array.from(child.attributes)) {
            const name = attr.name.toLowerCase();
            if (!allowedAttrs.has(name)) {
              child.removeAttribute(attr.name);
            } else if (name === 'style') {
              // Strip dangerous CSS expressions/urls
              const safeStyle = attr.value.replace(/expression\s*\(|url\s*\(|javascript:/gi, '');
              child.setAttribute('style', safeStyle);
            }
          }
          clean(child);
        } else if (child.nodeType === Node.COMMENT_NODE) {
          child.remove();
        }
      }
    }
    clean(template.content);
    return template.innerHTML;
  }

  // ---- Safe URL validation ----
  function safeUrl(raw) {
    const trimmed = String(raw || '').trim();
    if (!trimmed) return '';
    try {
      const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
      const parsed = new URL(candidate);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return parsed.href;
      }
    } catch (_) {
      return '';
    }
    return '';
  }

  // ---- Date & Time formatting ----
  function formatHeaderDate(date = new Date()) {
    const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'long' }).format(date);
    const fullDate = new Intl.DateTimeFormat('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric'
    }).format(date);
    return { weekday, fullDate };
  }

  function formatTime(date = new Date(), { hour24 = false, showSeconds = false } = {}) {
    return new Intl.DateTimeFormat('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      second: showSeconds ? '2-digit' : undefined,
      hour12: !hour24
    }).format(date);
  }

  function formatDurationMMSS(totalSeconds) {
    const s = Math.max(0, Math.floor(totalSeconds));
    const hrs = Math.floor(s / 3600);
    const mins = Math.floor((s % 3600) / 60);
    const secs = s % 60;
    const pad = (n) => String(n).padStart(2, '0');
    return hrs > 0 ? `${hrs}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
  }

  // ---- Toast Notification ----
  function toast(message, duration = 2600) {
    const region = document.getElementById('toast-region');
    if (!region) return;
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = message;
    region.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateX(14px)';
      el.style.transition = 'opacity 0.2s, transform 0.2s';
      setTimeout(() => el.remove(), 220);
    }, duration);
  }

  // ---- Web Audio Synthesizer (Zero External Audio Dependencies) ----
  const SoundFX = {
    ctx: null,
    enabled: true,
    ensure() {
      if (!this.enabled) return null;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!this.ctx) this.ctx = new AudioCtx();
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    },
    play(preset = 'chime') {
      const ctx = this.ensure();
      if (!ctx) return;
      const now = ctx.currentTime;

      const tone = (freq, start, dur, type = 'sine', gainVal = 0.16) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now + start);
        gain.gain.setValueAtTime(0.001, now + start);
        gain.gain.exponentialRampToValueAtTime(gainVal, now + start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + start + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + start);
        osc.stop(now + start + dur + 0.02);
      };

      if (preset === 'bell') {
        tone(880, 0, 0.7, 'sine', 0.2);
        tone(1320, 0.02, 0.55, 'triangle', 0.1);
        tone(1760, 0.04, 0.4, 'sine', 0.07);
      } else if (preset === 'marimba') {
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, i * 0.11, 0.35, 'triangle', 0.18));
      } else if (preset === 'gong') {
        tone(220, 0, 1.4, 'sine', 0.24);
        tone(330, 0.03, 1.1, 'triangle', 0.12);
        tone(440, 0.05, 0.9, 'sine', 0.08);
      } else if (preset === 'alert') {
        tone(660, 0, 0.14, 'square', 0.08);
        tone(520, 0.16, 0.18, 'square', 0.08);
      } else if (preset === 'pop') {
        tone(540, 0, 0.08, 'sine', 0.1);
        tone(760, 0.05, 0.1, 'sine', 0.1);
      } else if (preset === 'fanfare') {
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, i * 0.09, 0.45, 'triangle', 0.18));
        tone(1046.5, 0.36, 0.7, 'sine', 0.16);
      } else if (preset === 'micdrop') {
        // Low dramatic bass thud + metallic ring
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(160, now);
        osc.frequency.exponentialRampToValueAtTime(38, now + 0.32);
        gain.gain.setValueAtTime(0.32, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.45);
        tone(1200, 0.08, 0.25, 'triangle', 0.05);
      } else if (preset === 'drumroll') {
        for (let i = 0; i < 20; i++) {
          const t = i * 0.065;
          const bufLen = Math.floor(ctx.sampleRate * 0.045);
          const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
          const data = buf.getChannelData(0);
          for (let j = 0; j < bufLen; j++) data[j] = (Math.random() * 2 - 1) * Math.exp(-j / (bufLen * 0.35));
          const src = ctx.createBufferSource();
          src.buffer = buf;
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.05 + (i / 20) * 0.16, now + t);
          src.connect(g);
          g.connect(ctx.destination);
          src.start(now + t);
        }
        tone(523.25, 1.32, 0.5, 'triangle', 0.2);
        tone(783.99, 1.32, 0.55, 'sine', 0.18);
      } else if (preset === 'applause') {
        for (let i = 0; i < 18; i++) {
          const t = i * 0.075 + Math.random() * 0.03;
          const bufLen = Math.floor(ctx.sampleRate * 0.08);
          const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
          const data = buf.getChannelData(0);
          for (let j = 0; j < bufLen; j++) data[j] = (Math.random() * 2 - 1) * Math.exp(-j / (bufLen * 0.4));
          const src = ctx.createBufferSource();
          src.buffer = buf;
          const flt = ctx.createBiquadFilter();
          flt.type = 'bandpass';
          flt.frequency.value = 1100 + Math.random() * 900;
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.11, now + t);
          src.connect(flt);
          flt.connect(g);
          g.connect(ctx.destination);
          src.start(now + t);
        }
      } else if (preset === 'quiet') {
        tone(528, 0, 1.1, 'sine', 0.14);
        tone(396, 0.22, 1.1, 'sine', 0.12);
      } else if (preset === 'sparkle') {
        [659.25, 880, 1174.66, 1567.98].forEach((f, i) => tone(f, i * 0.07, 0.35, 'sine', 0.14));
      } else {
        // Default pleasant classroom chime
        tone(587.33, 0, 0.45, 'sine', 0.16);
        tone(880, 0.16, 0.65, 'sine', 0.18);
      }
    }
  };

  // ---- Confetti Celebration (Hosford Cardinal, White, Slate, Gold) ----
  function launchConfetti(originX = window.innerWidth / 2, originY = window.innerHeight / 3) {
    const canvas = document.getElementById('confetti-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const colors = ['#268FAE', '#0D566B', '#94D9F0', '#FFFFFF', '#2BA2C4', '#F59E0B'];
    const particles = Array.from({ length: 65 }, () => {
      const angle = Math.random() * Math.PI * 2;
      const speed = 4 + Math.random() * 7;
      return {
        x: originX,
        y: originY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 4,
        w: 6 + Math.random() * 6,
        h: 4 + Math.random() * 4,
        rot: Math.random() * Math.PI,
        vrot: (Math.random() - 0.5) * 0.25,
        color: colors[Math.floor(Math.random() * colors.length)],
        life: 75 + Math.random() * 35
      };
    });

    let frame = 0;
    function step() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      let alive = false;
      for (const p of particles) {
        if (p.life <= 0) continue;
        alive = true;
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.22;
        p.vx *= 0.99;
        p.rot += p.vrot;
        p.life -= 1;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = Math.min(1, p.life / 25);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
      frame++;
      if (alive && frame < 140) {
        requestAnimationFrame(step);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    }
    requestAnimationFrame(step);
  }

  // ---- Canva-Style Full-Screen Classroom Reactions Overlay ----
  function triggerReaction(kind) {
    const overlay = document.getElementById('reaction-overlay');
    if (!overlay) return;

    const showBanner = (title, sub, accent = '#1B7D9B', duration = 2200) => {
      const card = document.createElement('div');
      card.className = 'reaction-banner';
      card.style.setProperty('--r-accent', accent);
      card.innerHTML = `<div class="reaction-banner-title">${escapeHtml(title)}</div>${sub ? `<div class="reaction-banner-sub">${escapeHtml(sub)}</div>` : ''}`;
      overlay.appendChild(card);
      setTimeout(() => {
        card.classList.add('out');
        setTimeout(() => card.remove(), 350);
      }, duration);
    };

    const spawnFloaters = (symbols, count = 18) => {
      for (let i = 0; i < count; i++) {
        const el = document.createElement('div');
        el.className = 'reaction-floater';
        el.textContent = symbols[i % symbols.length];
        el.style.left = `${8 + Math.random() * 84}%`;
        el.style.animationDelay = `${(Math.random() * 0.55).toFixed(2)}s`;
        el.style.fontSize = `${1.6 + Math.random() * 1.6}rem`;
        overlay.appendChild(el);
        setTimeout(() => el.remove(), 2600);
      }
    };

    if (kind === 'greatJob') {
      SoundFX.play('fanfare');
      launchConfetti(window.innerWidth * 0.3, window.innerHeight * 0.45);
      setTimeout(() => launchConfetti(window.innerWidth * 0.7, window.innerHeight * 0.4), 160);
      setTimeout(() => launchConfetti(window.innerWidth * 0.5, window.innerHeight * 0.3), 320);
      showBanner('Great Job, Huskies!', 'Friendship · Learning · Commitment', '#059669', 2400);
    } else if (kind === 'micDrop') {
      SoundFX.play('micdrop');
      const mic = document.createElement('div');
      mic.className = 'reaction-micdrop';
      mic.innerHTML = `<div class="micdrop-icon">🎤</div><div class="micdrop-ring"></div>`;
      overlay.appendChild(mic);
      setTimeout(() => mic.remove(), 1900);
      showBanner('MIC DROP!', 'Nailed it!', '#0B4B5E', 2100);
    } else if (kind === 'applause') {
      SoundFX.play('applause');
      spawnFloaters(['👏', '✨', '🌟', '🎉'], 20);
      showBanner('Standing Ovation!', 'Way to go, Pack!', '#1B7D9B', 2200);
    } else if (kind === 'drumroll') {
      SoundFX.play('drumroll');
      spawnFloaters(['🥁', '⚡', '✨'], 12);
      showBanner('Drumroll Please...', 'Big reveal incoming!', '#D97706', 1800);
    } else if (kind === 'quiet') {
      SoundFX.play('quiet');
      const wave = document.createElement('div');
      wave.className = 'reaction-ripple';
      overlay.appendChild(wave);
      setTimeout(() => wave.remove(), 2200);
      showBanner('Eyes Up · Quiet Please', 'Take a breath and listen', '#0D566B', 2400);
    } else if (kind === 'huskyPride') {
      SoundFX.play('fanfare');
      launchConfetti(window.innerWidth * 0.5, window.innerHeight * 0.4);
      spawnFloaters(['🐾', '⭐', '💙'], 18);
      showBanner('Go Huskies!', 'Proud of our Hosford Pack!', '#1B7D9B', 2400);
    } else if (kind === 'mindBlown') {
      SoundFX.play('sparkle');
      spawnFloaters(['💡', '🧠', '✨', '🚀'], 18);
      showBanner('Brilliant Thinking!', 'Curiosity & Learning in action', '#7C3AED', 2200);
    } else if (kind === 'bubbles') {
      SoundFX.play('quiet');
      for (let i = 0; i < 22; i++) {
        const b = document.createElement('div');
        b.className = 'reaction-bubble';
        const sz = 22 + Math.random() * 44;
        b.style.width = `${sz}px`;
        b.style.height = `${sz}px`;
        b.style.left = `${4 + Math.random() * 90}%`;
        b.style.animationDelay = `${(Math.random() * 0.9).toFixed(2)}s`;
        overlay.appendChild(b);
        setTimeout(() => b.remove(), 3400);
      }
      showBanner('Calm Reset', 'Breathe in... breathe out...', '#0891B2', 2300);
    }
  }

  // ---- Pure JS Standard QR Code Generator (Versions 1-6, Byte Mode, ECC-L) ----
  const QRCodeEngine = (function () {
    const EXP = new Uint8Array(512);
    const LOG = new Uint8Array(256);
    let x = 1;
    for (let i = 0; i < 255; i++) {
      EXP[i] = x;
      LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11D;
    }
    for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];

    function gfMul(a, b) {
      return a === 0 || b === 0 ? 0 : EXP[LOG[a] + LOG[b]];
    }

    function rsPoly(ecLen) {
      let poly = [1];
      for (let i = 0; i < ecLen; i++) {
        const next = new Array(poly.length + 1).fill(0);
        const factor = EXP[i];
        for (let j = 0; j < poly.length; j++) {
          next[j] ^= poly[j];
          next[j + 1] ^= gfMul(poly[j], factor);
        }
        poly = next;
      }
      return poly;
    }

    function rsEncode(data, ecLen) {
      const gen = rsPoly(ecLen);
      const res = new Uint8Array(ecLen);
      for (const byte of data) {
        const factor = byte ^ res[0];
        for (let i = 0; i < ecLen - 1; i++) res[i] = res[i + 1];
        res[ecLen - 1] = 0;
        if (factor !== 0) {
          for (let i = 0; i < ecLen; i++) {
            res[i] ^= gfMul(gen[i + 1], factor);
          }
        }
      }
      return Array.from(res);
    }

    // Version specs for ECC Level L (single block up to V5, 2 blocks for V6)
    const VERSIONS = [
      null,
      { size: 21, total: 26, ecPerBlock: 7, blocks: 1, align: [] },
      { size: 25, total: 44, ecPerBlock: 10, blocks: 1, align: [6, 18] },
      { size: 29, total: 70, ecPerBlock: 15, blocks: 1, align: [6, 22] },
      { size: 33, total: 100, ecPerBlock: 20, blocks: 1, align: [6, 26] },
      { size: 37, total: 134, ecPerBlock: 26, blocks: 1, align: [6, 30] },
      { size: 41, total: 172, ecPerBlock: 18, blocks: 2, align: [6, 34] },
      { size: 45, total: 196, ecPerBlock: 20, blocks: 2, align: [6, 22, 38] },
      { size: 49, total: 242, ecPerBlock: 24, blocks: 2, align: [6, 24, 42] }
    ];

    function generateMatrix(text) {
      const bytes = Array.from(new TextEncoder().encode(text || 'https://www.pps.net/hosford'));
      let ver = 1;
      for (let v = 1; v < VERSIONS.length; v++) {
        const spec = VERSIONS[v];
        const dataCap = spec.total - spec.ecPerBlock * spec.blocks;
        if (bytes.length + 2 <= dataCap) {
          ver = v;
          break;
        }
        ver = v;
      }
      const spec = VERSIONS[ver];
      const dataCap = spec.total - spec.ecPerBlock * spec.blocks;
      const truncated = bytes.slice(0, Math.max(0, dataCap - 2));

      // Bitstream: Mode 0100 (Byte), 8-bit length, data, terminator
      const bits = [];
      const pushBits = (val, len) => {
        for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
      };
      pushBits(0b0100, 4);
      pushBits(truncated.length, 8);
      for (const b of truncated) pushBits(b, 8);
      pushBits(0, Math.min(4, dataCap * 8 - bits.length));
      while (bits.length % 8 !== 0) bits.push(0);

      const codewords = [];
      for (let i = 0; i < bits.length; i += 8) {
        let val = 0;
        for (let j = 0; j < 8; j++) val = (val << 1) | bits[i + j];
        codewords.push(val);
      }
      const pads = [0xEC, 0x11];
      let pIdx = 0;
      while (codewords.length < dataCap) {
        codewords.push(pads[pIdx % 2]);
        pIdx++;
      }

      // Split into blocks & interleave
      const blockSize = Math.floor(dataCap / spec.blocks);
      const dataBlocks = [];
      const ecBlocks = [];
      let offset = 0;
      for (let b = 0; b < spec.blocks; b++) {
        const extra = b >= spec.blocks - (dataCap % spec.blocks) ? 1 : 0;
        const chunk = codewords.slice(offset, offset + blockSize + extra);
        offset += chunk.length;
        dataBlocks.push(chunk);
        ecBlocks.push(rsEncode(chunk, spec.ecPerBlock));
      }

      const finalBytes = [];
      const maxDataLen = Math.max(...dataBlocks.map((d) => d.length));
      for (let i = 0; i < maxDataLen; i++) {
        for (const blk of dataBlocks) if (i < blk.length) finalBytes.push(blk[i]);
      }
      for (let i = 0; i < spec.ecPerBlock; i++) {
        for (const blk of ecBlocks) if (i < blk.length) finalBytes.push(blk[i]);
      }

      const size = spec.size;
      const mat = Array.from({ length: size }, () => new Int8Array(size).fill(-1));
      const reserved = Array.from({ length: size }, () => new Uint8Array(size));

      const setMod = (r, c, val, isFunc = true) => {
        if (r < 0 || c < 0 || r >= size || c >= size) return;
        mat[r][c] = val ? 1 : 0;
        if (isFunc) reserved[r][c] = 1;
      };

      // Finder patterns + separators
      const drawFinder = (r0, c0) => {
        for (let dr = -1; dr <= 7; dr++) {
          for (let dc = -1; dc <= 7; dc++) {
            const r = r0 + dr;
            const c = c0 + dc;
            if (r < 0 || c < 0 || r >= size || c >= size) continue;
            const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
            const onBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
            const inCore = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
            setMod(r, c, inOuter && (onBorder || inCore), true);
          }
        }
      };
      drawFinder(0, 0);
      drawFinder(0, size - 7);
      drawFinder(size - 7, 0);

      // Alignment patterns
      if (spec.align.length) {
        for (const r of spec.align) {
          for (const c of spec.align) {
            if (reserved[r][c]) continue;
            for (let dr = -2; dr <= 2; dr++) {
              for (let dc = -2; dc <= 2; dc++) {
                const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
                setMod(r + dr, c + dc, dark, true);
              }
            }
          }
        }
      }

      // Timing patterns
      for (let i = 8; i < size - 8; i++) {
        if (!reserved[6][i]) setMod(6, i, i % 2 === 0, true);
        if (!reserved[i][6]) setMod(i, 6, i % 2 === 0, true);
      }

      // Dark module & reserve format areas
      setMod(size - 8, 8, 1, true);
      for (let i = 0; i <= 8; i++) {
        if (!reserved[8][i]) reserved[8][i] = 1;
        if (!reserved[i][8]) reserved[i][8] = 1;
      }
      for (let i = size - 8; i < size; i++) {
        reserved[8][i] = 1;
        reserved[i][8] = 1;
      }

      // Version info for V7+
      if (ver >= 7) {
        let rem = ver;
        for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >> 11) * 0x1F25);
        const vBits = (ver << 12) | rem;
        for (let i = 0; i < 18; i++) {
          const bit = (vBits >> i) & 1;
          const a = size - 11 + (i % 3);
          const b = Math.floor(i / 3);
          setMod(a, b, bit, true);
          setMod(b, a, bit, true);
        }
      }

      // Place data bits in zigzag + apply Mask 0: (r + c) % 2 === 0
      const allBits = [];
      for (const byte of finalBytes) {
        for (let i = 7; i >= 0; i--) allBits.push((byte >> i) & 1);
      }
      let bitIdx = 0;
      let up = true;
      for (let col = size - 1; col >= 1; col -= 2) {
        if (col === 6) col--;
        for (let step = 0; step < size; step++) {
          const r = up ? size - 1 - step : step;
          for (let dx = 0; dx < 2; dx++) {
            const c = col - dx;
            if (!reserved[r][c]) {
              const bit = bitIdx < allBits.length ? allBits[bitIdx++] : 0;
              const masked = ((r + c) % 2 === 0) ? (bit ^ 1) : bit;
              mat[r][c] = masked;
            }
          }
        }
        up = !up;
      }

      // Format info for ECC-L (01) + Mask 0 (000) => 5-bit data = 0b01000 => 15-bit BCH XOR 0x5412 = 0x77C4
      const formatBits = 0x77C4;
      const fmtCoords1 = [
        [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
        [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]
      ];
      for (let i = 0; i < 15; i++) {
        const bit = (formatBits >> (14 - i)) & 1;
        const [r1, c1] = fmtCoords1[i];
        mat[r1][c1] = bit;
        if (i < 8) mat[size - 1 - i][8] = bit;
        else mat[8][size - 15 + i] = bit;
      }

      return mat;
    }

    function renderToCanvas(canvas, text, pxSize = 210) {
      const mat = generateMatrix(text);
      const quiet = 3;
      const totalMods = mat.length + quiet * 2;
      const scale = Math.max(2, Math.floor(pxSize / totalMods));
      const actual = totalMods * scale;
      canvas.width = actual;
      canvas.height = actual;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, actual, actual);
      ctx.fillStyle = '#151820';
      for (let r = 0; r < mat.length; r++) {
        for (let c = 0; c < mat.length; c++) {
          if (mat[r][c] === 1) {
            ctx.fillRect((c + quiet) * scale, (r + quiet) * scale, scale, scale);
          }
        }
      }
    }

    return { generateMatrix, renderToCanvas };
  })();

  // ---- Official Hosford Middle School Huskies Logo ----
  const HUSKY_CREST_SVG = `<img src="assets/hosford-logo.jpg" alt="Hosford Middle School Huskies Logo" class="husky-logo-img">`;

  const ICONS = {
    clock: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>`,
    timer: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 2h4"/><path d="M12 14l3-3"/><circle cx="12" cy="14" r="8"/></svg>`,
    visualTimer: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 12V3a9 9 0 0 1 9 9h-9z" fill="currentColor" fill-opacity="0.35"/></svg>`,
    stopwatch: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 1.5"/><path d="M9 2h6"/><path d="M18 6l2-2"/></svg>`,
    countdown: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 2h12"/><path d="M6 22h12"/><path d="M7 2v4l5 5 5-5V2"/><path d="M7 22v-4l5-5 5 5v4"/></svg>`,
    calendar: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="4" width="18" height="17" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>`,
    timetable: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M8 6h13M8 12h13M8 18h13"/><circle cx="4" cy="6" r="1" fill="currentColor"/><circle cx="4" cy="12" r="1" fill="currentColor"/><circle cx="4" cy="18" r="1" fill="currentColor"/></svg>`,
    randomizer: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M16 3h5v5"/><path d="M4 20L21 3"/><path d="M21 16v5h-5"/><path d="M15 15l6 6"/><path d="M4 4l5 5"/></svg>`,
    groups: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="9" cy="8" r="3"/><path d="M3 19c0-3 2.7-5 6-5s6 2 6 5"/><circle cx="17" cy="9" r="2.5"/><path d="M17 14c2.4 0 4.5 1.5 4.5 4.2"/></svg>`,
    scoreboard: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 9H4a2 2 0 0 1 0-4h2"/><path d="M18 9h2a2 2 0 0 0 0-4h-2"/><path d="M6 4h12v6a6 6 0 0 1-12 0V4z"/><path d="M12 16v4"/><path d="M8 20h8"/></svg>`,
    dice: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.2" fill="currentColor"/><circle cx="15.5" cy="15.5" r="1.2" fill="currentColor"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/></svg>`,
    poll: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 20V10"/><path d="M12 20V4"/><path d="M6 20v-6"/></svg>`,
    stickers: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 2l2.9 6.26L22 9.27l-5 4.87L18.18 21 12 17.77 5.82 21 7 14.14 2 9.27l7.1-1.01L12 2z"/></svg>`,
    traffic: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><rect x="7" y="2" width="10" height="20" rx="4"/><circle cx="12" cy="7" r="1.6" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><circle cx="12" cy="17" r="1.6" fill="currentColor"/></svg>`,
    sound: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="2" width="6" height="11" rx="3"/><path d="M5 10a7 7 0 0 0 14 0"/><path d="M12 17v4M8 21h8"/></svg>`,
    workSymbols: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`,
    webcam: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="2" y="6" width="15" height="12" rx="2"/><path d="M17 10l5-3v10l-5-3"/></svg>`,
    text: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7V4h16v3"/><path d="M9 20h6"/><path d="M12 4v16"/></svg>`,
    draw: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>`,
    image: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg>`,
    video: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="2" y="4" width="20" height="16" rx="2"/><polygon points="10 9 16 12 10 15" fill="currentColor"/></svg>`,
    embed: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>`,
    qr: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3h-3zM19 19h2M14 20h3M20 14v3"/></svg>`,
    link: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>`,
    pdf: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><path d="M9 15h6M9 11h3"/></svg>`,
    grid: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>`,
    pen: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M17 3a2.8 2.8 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"/></svg>`,
    users: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="9" cy="7" r="3.5"/><path d="M2 20c0-3.5 3-6 7-6s7 2.5 7 6"/><circle cx="17.5" cy="8.5" r="2.5"/><path d="M18 14c2.3.4 4 2 4 5"/></svg>`,
    palette: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><circle cx="9" cy="10" r="1.2" fill="currentColor"/><circle cx="13" cy="8.5" r="1.2" fill="currentColor"/><circle cx="16" cy="11.5" r="1.2" fill="currentColor"/><circle cx="10.5" cy="14.5" r="1.2" fill="currentColor"/></svg>`,
    layout: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/></svg>`,
    maximize: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/></svg>`,
    settings: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.82-.33 1.7 1.7 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09a1.7 1.7 0 0 0-1-1.51 1.7 1.7 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.7 1.7 0 0 0 .33-1.82 1.7 1.7 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09a1.7 1.7 0 0 0 1.51-1 1.7 1.7 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.7 1.7 0 0 0 1.82.33H9a1.7 1.7 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.7 1.7 0 0 0 1 1.51 1.7 1.7 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 0 1 0 4h-.09a1.7 1.7 0 0 0-1.51 1z"/></svg>`,
    lock: `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>`,
    unlock: `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.4-2"/></svg>`,
    minus: `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M5 12h14"/></svg>`,
    chevDown: `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><polyline points="6 9 12 15 18 9"/></svg>`,
    chevLeft: `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><polyline points="15 18 9 12 15 6"/></svg>`,
    chevRight: `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><polyline points="9 18 15 12 9 6"/></svg>`,
    plus: `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>`,
    copy: `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`,
    close: `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>`,
    wsSilence: `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>`,
    wsWhisper: `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/></svg>`,
    wsNeighbor: `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="3.5"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a3.5 3.5 0 0 1 0 6.75"/></svg>`,
    wsTogether: `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="7" r="3"/><path d="M7 20v-2a5 5 0 0 1 10 0v2"/><circle cx="4.5" cy="10" r="2.2"/><path d="M2 20v-1.5A3.5 3.5 0 0 1 5.5 15"/><circle cx="19.5" cy="10" r="2.2"/><path d="M22 20v-1.5A3.5 3.5 0 0 0 18.5 15"/></svg>`,
    heart: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>`,
    bulb: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 18h6M10 22h4"/><path d="M15.09 14c.18-.98.65-1.74 1.41-2.5A4.65 4.65 0 0 0 18 8 6 6 0 0 0 6 8c0 1 .23 2.23 1.5 3.5A4.61 4.61 0 0 1 8.91 14"/></svg>`,
    award: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="8" r="6"/><path d="M15.477 12.89L17 22l-5-3-5 3 1.523-9.11"/></svg>`,
    book: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>`,
    mood: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><circle cx="9" cy="9.5" r="1" fill="currentColor"/><circle cx="15" cy="9.5" r="1" fill="currentColor"/></svg>`,
    fact: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 2l1.8 5.2L19 9l-5.2 1.8L12 16l-1.8-5.2L5 9l5.2-1.8L12 2z"/><path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15z"/></svg>`,
    brain: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><polygon points="10 8 16 12 10 16 10 8" fill="currentColor" fill-opacity="0.2"/></svg>`,
    rules: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>`,
    chart: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 3v18h18"/><rect x="7" y="12" width="3" height="6" rx="1"/><rect x="12.5" y="8" width="3" height="10" rx="1"/><rect x="18" y="5" width="3" height="13" rx="1"/></svg>`,
    schoolDays: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="4" width="18" height="17" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/><path d="M9 15l2 2 4-4"/></svg>`,
    bucks: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01M18 12h.01"/></svg>`,
    reactions: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5.8 11.3L2 22l10.7-3.8"/><path d="M4 3h.01M22 8h.01M15 2h.01M22 20h.01"/><path d="M22 2l-2.24.75a2.9 2.9 0 0 0-1.96 3.12v0c.1.86-.57 1.63-1.45 1.63h-.38c-.86 0-1.6.6-1.76 1.44L14 10"/><path d="M11 13c1.93 1.93 2.83 4.17 2 5-.83.83-3.07-.07-5-2-1.93-1.93-2.83-4.17-2-5 .83-.83 3.07.07 5 2z"/></svg>`,
    cleanUp: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>`,
    target: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/></svg>`,
    agenda: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6h.01M4 12h.01M4 18h.01"/></svg>`,
    motivation: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg>`,
    motLife: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>`,
    motMental: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>`,
    motBlock: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>`,
    motHuman: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`,
    warning: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`,
    praise: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2l2.6 5.6L21 8.5l-4.5 4.4 1.1 6.1L12 16l-5.6 3 1.1-6.1L3 8.5l6.4-.9L12 2z"/></svg>`,
    save: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>`,
    trash: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>`,
    pathways: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21V9"/><path d="M12 9L5 4"/><path d="M12 9l7-5"/><polyline points="5 8 5 4 9 4"/><polyline points="15 4 19 4 19 8"/><polyline points="9 6 12 3 15 6"/></svg>`,
    kwl: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="9" y1="3" x2="9" y2="21"/><line x1="15" y1="3" x2="15" y2="21"/><line x1="3" y1="9" x2="21" y2="9"/></svg>`,
    sentence: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/><line x1="8" y1="10" x2="16" y2="10"/><line x1="8" y1="14" x2="13" y2="14"/></svg>`,
    jobs: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/><path d="M12 12v4M10 14h4"/></svg>`,
    weather: `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.5 19H9a5 5 0 0 1-.5-9.98A6 6 0 0 1 20 11a4 4 0 0 1-2.5 8z"/></svg>`,
    exitTicket: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M13 5v2M13 17v2M13 11v2"/></svg>`,
    points: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/></svg>`,
    entryTask: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><polyline points="10 17 15 12 10 7"/><line x1="15" y1="12" x2="3" y2="12"/></svg>`,
    marbleJar: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3h8"/><path d="M7 6h10l1 3v10a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V9l1-3z"/><circle cx="10" cy="15" r="1.4"/><circle cx="14.2" cy="16" r="1.4"/><circle cx="12" cy="12.2" r="1.4"/></svg>`,
    planner: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="17" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="8" y1="2" x2="8" y2="5"/><line x1="16" y1="2" x2="16" y2="5"/><line x1="9" y1="9" x2="9" y2="21"/><line x1="15" y1="9" x2="15" y2="21"/></svg>`,
    magnet: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 15V5a2 2 0 0 1 2-2h1a2 2 0 0 1 2 2v10a1 1 0 0 0 2 0V5a2 2 0 0 1 2-2h1a2 2 0 0 1 2 2v10a6 6 0 0 1-12 0z"/><line x1="6" y1="8" x2="11" y2="8"/><line x1="13" y1="8" x2="18" y2="8"/></svg>`,
    talk: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 6h3a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2h-1v3l-3-3h-3"/><path d="M14 4H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h1v3l3-3h6a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2z"/></svg>`,
    winTime: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2l2.4 4.9 5.4.8-3.9 3.8.9 5.4L12 14.3 7.2 16.9l.9-5.4L4.2 7.7l5.4-.8L12 2z"/><path d="M8 21h8"/></svg>`,
    silentReading: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 5.5A2.5 2.5 0 0 1 4.5 3H11a3 3 0 0 1 3 3v14a2 2 0 0 0-2-2H4.5A2.5 2.5 0 0 1 2 15.5v-10z"/><path d="M22 5.5A2.5 2.5 0 0 0 19.5 3H13a3 3 0 0 0-3 3v14a2 2 0 0 1 2-2h7.5a2.5 2.5 0 0 0 2.5-2.5v-10z"/></svg>`,
    oregonCams: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 19l5.5-9 4 6 3-4.5L21 19H3z"/><circle cx="17.5" cy="6.5" r="2.2"/></svg>`,
    globe: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M3.6 9h16.8M3.6 15h16.8"/><path d="M12 3a13.5 13.5 0 0 0 0 18M12 3a13.5 13.5 0 0 1 0 18"/></svg>`,
    music: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>`,
    soundboard: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><path d="M14 17.5h2l3-2.5v5l-3-2.5h-2z"/></svg>`
  };

  // ---- Live SE Portland / Hosford Weather Helper (Keyless Open-Meteo) ----
  const WeatherService = {
    cache: null,
    lastFetch: 0,
    WMO: {
      0: { label: 'Clear Sky', icon: '☀️', rain: false },
      1: { label: 'Mostly Clear', icon: '🌤️', rain: false },
      2: { label: 'Partly Cloudy', icon: '⛅', rain: false },
      3: { label: 'Overcast', icon: '☁️', rain: false },
      45: { label: 'Foggy', icon: '🌫️', rain: false },
      48: { label: 'Freezing Fog', icon: '🌫️', rain: false },
      51: { label: 'Light Drizzle', icon: '🌦️', rain: true },
      53: { label: 'Drizzle', icon: '🌦️', rain: true },
      55: { label: 'Heavy Drizzle', icon: '🌧️', rain: true },
      61: { label: 'Light Rain', icon: '🌧️', rain: true },
      63: { label: 'Rain', icon: '🌧️', rain: true },
      65: { label: 'Heavy Rain', icon: '🌧️', rain: true },
      71: { label: 'Light Snow', icon: '🌨️', rain: true },
      73: { label: 'Snow', icon: '❄️', rain: true },
      75: { label: 'Heavy Snow', icon: '❄️', rain: true },
      80: { label: 'Rain Showers', icon: '🌦️', rain: true },
      81: { label: 'Showers', icon: '🌧️', rain: true },
      82: { label: 'Heavy Showers', icon: '⛈️', rain: true },
      95: { label: 'Thunderstorm', icon: '⛈️', rain: true }
    },
    describe(code) {
      return this.WMO[code] || { label: 'Portland Weather', icon: '🌤️', rain: false };
    },
    async fetchLive(force = false) {
      if (!force && this.cache && Date.now() - this.lastFetch < 10 * 60 * 1000) {
        return this.cache;
      }
      // Hosford Middle School, SE Portland, OR (45.5025, -122.6417) — Open-Meteo (no API key required)
      const url = 'https://api.open-meteo.com/v1/forecast?latitude=45.5025&longitude=-122.6417' +
        '&current=temperature_2m,apparent_temperature,precipitation_probability,weather_code,wind_speed_10m' +
        '&hourly=temperature_2m,precipitation_probability,weather_code' +
        '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max' +
        '&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=America%2FLos_Angeles&forecast_days=5';
      const resp = await fetch(url);
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = await resp.json();
      this.cache = data;
      this.lastFetch = Date.now();
      return data;
    }
  };

  return {
    uid,
    parseInitialsOnly,
    escapeHtml,
    sanitizeHtml,
    safeUrl,
    formatHeaderDate,
    formatTime,
    formatDurationMMSS,
    toast,
    SoundFX,
    launchConfetti,
    triggerReaction,
    WeatherService,
    QRCodeEngine,
    HUSKY_CREST_SVG,
    ICONS
  };
})();
