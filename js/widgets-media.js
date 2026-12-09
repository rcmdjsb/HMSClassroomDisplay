/* ==========================================================================
   Hosford Classroom Display — Lesson Delivery & Media Widgets (8)
   Text, Draw (Whiteboard), Image, Video, Embed, QR Code, Hyperlink, PDF
   ========================================================================== */

window.HosfordWidgets = window.HosfordWidgets || {};

(function (W, U) {
  'use strict';

  // ------------------------------------------------------------------------
  // 18. TEXT (Rich Instructions, Objectives & Daily Agenda)
  // ------------------------------------------------------------------------
  W.text = function (body, widget, ctx) {
    const d = widget.data = Object.assign({
      html: '<h3>Instructions</h3><p>Type your directions, warm-up, or learning target here...</p>',
      fontSize: 17
    }, widget.data);

    body.innerHTML = `
      <div class="rich-toolbar">
        <button type="button" class="rich-btn" data-cmd="bold" title="Bold"><strong>B</strong></button>
        <button type="button" class="rich-btn" data-cmd="italic" title="Italic"><em>I</em></button>
        <button type="button" class="rich-btn" data-cmd="underline" title="Underline"><u>U</u></button>
        <button type="button" class="rich-btn" data-cmd="insertUnorderedList" title="Bullet List">• List</button>
        <button type="button" class="rich-btn" data-cmd="insertOrderedList" title="Numbered List">1. List</button>
        <button type="button" class="rich-btn" data-act="sizeDown" title="Decrease font size">A−</button>
        <button type="button" class="rich-btn" data-act="sizeUp" title="Increase font size">A+</button>
        <button type="button" class="rich-btn" data-color="#2088A8" title="Hosford Teal text" style="color:#2088A8">A</button>
        <button type="button" class="rich-btn" data-color="#059669" title="Green text" style="color:#059669">A</button>
        <button type="button" class="rich-btn" data-color="#2563EB" title="Blue text" style="color:#2563EB">A</button>
      </div>
      <div class="rich-editor" contenteditable="true" data-el="editor" style="font-size:${d.fontSize}px"></div>
    `;

    const editor = body.querySelector('[data-el="editor"]');
    editor.innerHTML = U.sanitizeHtml(d.html);

    body.querySelector('.rich-toolbar').addEventListener('mousedown', (e) => {
      if (e.target.closest('button')) e.preventDefault(); // preserve text selection
    });

    body.querySelector('.rich-toolbar').addEventListener('click', (e) => {
      const btn = e.target.closest('button');
      if (!btn) return;
      editor.focus();
      if (btn.dataset.cmd) {
        document.execCommand(btn.dataset.cmd, false, null);
      } else if (btn.dataset.color) {
        document.execCommand('foreColor', false, btn.dataset.color);
      } else if (btn.dataset.act === 'sizeUp') {
        d.fontSize = Math.min(38, d.fontSize + 2);
        editor.style.fontSize = `${d.fontSize}px`;
      } else if (btn.dataset.act === 'sizeDown') {
        d.fontSize = Math.max(12, d.fontSize - 2);
        editor.style.fontSize = `${d.fontSize}px`;
      }
      d.html = U.sanitizeHtml(editor.innerHTML);
      ctx.save();
    });

    editor.addEventListener('input', () => {
      d.html = U.sanitizeHtml(editor.innerHTML);
      ctx.save();
    });
  };

  // ------------------------------------------------------------------------
  // 19. DRAW (Interactive Whiteboard Canvas + Grid/Lined/Dots + Undo/PNG)
  // ------------------------------------------------------------------------
  W.draw = function (body, widget, ctx) {
    const d = widget.data = Object.assign({
      paper: 'blank',
      imageData: ''
    }, widget.data);

    let tool = 'pen'; // pen | highlighter | eraser
    let color = '#1F242E';
    let size = 4;
    let drawing = false;
    const history = [];

    body.innerHTML = `
      <div class="w-toolbar" style="justify-content:space-between">
        <div class="btn-row" style="gap:4px;flex-wrap:wrap">
          <button type="button" class="w-chip active" data-tool="pen">Pen</button>
          <button type="button" class="w-chip" data-tool="highlighter">Highlight</button>
          <button type="button" class="w-chip" data-tool="eraser">Eraser</button>
          <input type="color" data-el="colorIn" value="${color}" style="width:26px;height:24px;border:none;background:none;cursor:pointer" title="Stroke color">
          <input type="range" data-el="sizeIn" min="2" max="24" value="${size}" style="width:66px" title="Stroke width">
        </div>
        <div class="btn-row" style="gap:4px">
          <select class="select-input" data-el="paperSel" style="width:auto;padding:3px 6px;font-size:0.74rem" aria-label="Paper style">
            <option value="blank" ${d.paper === 'blank' ? 'selected' : ''}>Blank</option>
            <option value="grid" ${d.paper === 'grid' ? 'selected' : ''}>Grid</option>
            <option value="lined" ${d.paper === 'lined' ? 'selected' : ''}>Lined</option>
            <option value="dots" ${d.paper === 'dots' ? 'selected' : ''}>Dots</option>
          </select>
          <button type="button" class="w-chip" data-act="undo">Undo</button>
          <button type="button" class="w-chip" data-act="clear">Clear</button>
          <button type="button" class="w-chip" data-act="export">PNG</button>
        </div>
      </div>
      <div class="draw-canvas-wrap paper-${d.paper}" data-el="wrap">
        <canvas class="draw-canvas" data-el="canvas"></canvas>
      </div>
    `;

    const wrap = body.querySelector('[data-el="wrap"]');
    const canvas = body.querySelector('[data-el="canvas"]');
    const c2d = canvas.getContext('2d');

    function initCanvasSize() {
      const rect = wrap.getBoundingClientRect();
      const targetW = Math.max(320, Math.floor(rect.width || 460));
      const targetH = Math.max(200, Math.floor(rect.height || 280));
      if (canvas.width === targetW && canvas.height === targetH) return;
      const snapshot = canvas.width > 0 ? canvas.toDataURL() : d.imageData;
      canvas.width = targetW;
      canvas.height = targetH;
      if (snapshot) {
        const img = new Image();
        img.onload = () => c2d.drawImage(img, 0, 0);
        img.src = snapshot;
      }
    }

    function pushHistory() {
      if (history.length > 20) history.shift();
      history.push(canvas.toDataURL());
    }

    function posFromEvent(e) {
      const rect = canvas.getBoundingClientRect();
      return {
        x: (e.clientX - rect.left) * (canvas.width / rect.width),
        y: (e.clientY - rect.top) * (canvas.height / rect.height)
      };
    }

    canvas.addEventListener('pointerdown', (e) => {
      canvas.setPointerCapture(e.pointerId);
      pushHistory();
      drawing = true;
      const pt = posFromEvent(e);
      c2d.beginPath();
      c2d.moveTo(pt.x, pt.y);
      c2d.lineCap = 'round';
      c2d.lineJoin = 'round';
      if (tool === 'eraser') {
        c2d.globalCompositeOperation = 'destination-out';
        c2d.lineWidth = size * 3;
        c2d.globalAlpha = 1;
      } else if (tool === 'highlighter') {
        c2d.globalCompositeOperation = 'source-over';
        c2d.strokeStyle = color === '#1F242E' ? '#FBBF24' : color;
        c2d.lineWidth = size * 3.2;
        c2d.globalAlpha = 0.28;
      } else {
        c2d.globalCompositeOperation = 'source-over';
        c2d.strokeStyle = color;
        c2d.lineWidth = size;
        c2d.globalAlpha = 1;
      }
    });

    canvas.addEventListener('pointermove', (e) => {
      if (!drawing) return;
      const pt = posFromEvent(e);
      c2d.lineTo(pt.x, pt.y);
      c2d.stroke();
    });

    const endStroke = () => {
      if (!drawing) return;
      drawing = false;
      c2d.closePath();
      c2d.globalCompositeOperation = 'source-over';
      c2d.globalAlpha = 1;
      try {
        d.imageData = canvas.toDataURL('image/png');
        ctx.save();
      } catch (_) {}
    };
    canvas.addEventListener('pointerup', endStroke);
    canvas.addEventListener('pointercancel', endStroke);

    body.addEventListener('click', (e) => {
      const tBtn = e.target.closest('[data-tool]');
      if (tBtn) {
        tool = tBtn.dataset.tool;
        body.querySelectorAll('[data-tool]').forEach((b) => b.classList.toggle('active', b === tBtn));
        return;
      }
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (act === 'clear') {
        pushHistory();
        c2d.clearRect(0, 0, canvas.width, canvas.height);
        d.imageData = '';
        ctx.save();
      } else if (act === 'undo' && history.length) {
        const prev = history.pop();
        const img = new Image();
        img.onload = () => {
          c2d.clearRect(0, 0, canvas.width, canvas.height);
          c2d.drawImage(img, 0, 0);
          d.imageData = prev;
          ctx.save();
        };
        img.src = prev;
      } else if (act === 'export') {
        const a = document.createElement('a');
        a.download = `hosford-whiteboard-${Date.now()}.png`;
        a.href = canvas.toDataURL('image/png');
        a.click();
      }
    });

    body.querySelector('[data-el="colorIn"]').addEventListener('input', (e) => { color = e.target.value; });
    body.querySelector('[data-el="sizeIn"]').addEventListener('input', (e) => { size = Number(e.target.value); });
    body.querySelector('[data-el="paperSel"]').addEventListener('change', (e) => {
      d.paper = e.target.value;
      wrap.className = `draw-canvas-wrap paper-${d.paper}`;
      ctx.save();
    });

    const ro = new ResizeObserver(() => initCanvasSize());
    ro.observe(wrap);
    requestAnimationFrame(() => initCanvasSize());
    ctx.onCleanup(() => ro.disconnect());
  };

  // ------------------------------------------------------------------------
  // 20. IMAGE (Upload Local Image or Paste URL)
  // ------------------------------------------------------------------------
  W.image = function (body, widget, ctx) {
    const d = widget.data = Object.assign({ src: '', caption: '' }, widget.data);

    function render() {
      body.innerHTML = `
        <div class="w-toolbar">
          <input type="url" class="text-input" data-el="urlIn" placeholder="Paste image URL..." value="${d.src.startsWith('http') ? U.escapeHtml(d.src) : ''}" style="flex:1;padding:5px 8px;font-size:0.78rem">
          <button type="button" class="btn-sm primary" data-act="loadUrl">Load</button>
          <label class="btn-sm" style="cursor:pointer">Upload<input type="file" data-el="fileIn" accept="image/*" hidden></label>
        </div>
        ${d.src ? `
          <div class="image-preview-box">
            <img src="${U.escapeHtml(d.src)}" alt="${U.escapeHtml(d.caption || 'Classroom display image')}">
          </div>
          <input type="text" class="text-input" data-el="capIn" placeholder="Optional caption..." value="${U.escapeHtml(d.caption)}" style="margin-top:8px;padding:5px 8px;font-size:0.8rem;text-align:center;">
        ` : `
          <div class="media-dropzone">
            <div style="font-size:1.8rem">🖼️</div>
            <div><strong>Display an Anchor Chart or Photo</strong></div>
            <div class="muted-text">Upload an image from your computer or paste an image URL above.</div>
          </div>
        `}
      `;

      body.querySelector('[data-el="fileIn"]').addEventListener('change', (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          d.src = String(reader.result);
          ctx.save();
          render();
        };
        reader.readAsDataURL(file);
      });

      const capIn = body.querySelector('[data-el="capIn"]');
      if (capIn) {
        capIn.addEventListener('change', () => { d.caption = capIn.value; ctx.save(); });
      }
    }

    body.addEventListener('click', (e) => {
      if (e.target.closest('[data-act="loadUrl"]')) {
        const url = U.safeUrl(body.querySelector('[data-el="urlIn"]').value);
        if (!url) { U.toast('Enter a valid http(s) image URL.'); return; }
        d.src = url;
        ctx.save();
        render();
      }
    });

    render();
  };

  // ------------------------------------------------------------------------
  // 21. VIDEO (YouTube, Vimeo, or Local Video File)
  // ------------------------------------------------------------------------
  W.video = function (body, widget, ctx) {
    const d = widget.data = Object.assign({ url: '' }, widget.data);
    let localObjUrl = '';

    function toEmbedUrl(raw) {
      const clean = U.safeUrl(raw);
      if (!clean) return '';
      try {
        const u = new URL(clean);
        if (u.hostname.includes('youtu.be')) {
          const id = u.pathname.slice(1).split('/')[0];
          return id ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}` : '';
        }
        if (u.hostname.includes('youtube.com')) {
          const id = u.searchParams.get('v') || (u.pathname.startsWith('/shorts/') ? u.pathname.split('/')[2] : u.pathname.startsWith('/embed/') ? u.pathname.split('/')[2] : '');
          return id ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}` : '';
        }
        if (u.hostname.includes('vimeo.com')) {
          const id = u.pathname.split('/').filter(Boolean).pop();
          return id ? `https://player.vimeo.com/video/${encodeURIComponent(id)}` : '';
        }
      } catch (_) {}
      return clean;
    }

    function render() {
      const embedUrl = toEmbedUrl(d.url);
      body.innerHTML = `
        <div class="w-toolbar">
          <input type="url" class="text-input" data-el="urlIn" placeholder="Paste YouTube or Vimeo link..." value="${U.escapeHtml(d.url)}" style="flex:1;padding:5px 8px;font-size:0.78rem">
          <button type="button" class="btn-sm primary" data-act="load">Load</button>
          <label class="btn-sm" style="cursor:pointer">File<input type="file" data-el="fileIn" accept="video/*" hidden></label>
        </div>
        ${localObjUrl ? `
          <video class="media-frame" src="${localObjUrl}" controls></video>
        ` : embedUrl ? `
          <iframe class="media-frame" src="${U.escapeHtml(embedUrl)}" title="Embedded classroom video" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>
        ` : `
          <div class="media-dropzone">
            <div style="font-size:1.8rem">🎬</div>
            <div><strong>Play Classroom Videos</strong></div>
            <div class="muted-text">Paste any YouTube / Vimeo link or pick a local MP4 video file.</div>
          </div>
        `}
      `;

      body.querySelector('[data-el="fileIn"]').addEventListener('change', (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (localObjUrl) URL.revokeObjectURL(localObjUrl);
        localObjUrl = URL.createObjectURL(file);
        render();
      });
    }

    body.addEventListener('click', (e) => {
      if (e.target.closest('[data-act="load"]')) {
        if (localObjUrl) { URL.revokeObjectURL(localObjUrl); localObjUrl = ''; }
        d.url = body.querySelector('[data-el="urlIn"]').value.trim();
        ctx.save();
        render();
      }
    });

    render();
    ctx.onCleanup(() => { if (localObjUrl) URL.revokeObjectURL(localObjUrl); });
  };

  // ------------------------------------------------------------------------
  // 22. EMBED (Canva, Desmos, PhET, Slides, Interactive Web Tools)
  // ------------------------------------------------------------------------
  W.embed = function (body, widget, ctx) {
    const d = widget.data = Object.assign({ url: '' }, widget.data);

    const TRUSTED_UNSANDBOXED_HOSTS = [
      'canva.com',
      'canva.site',
      'canva.link',
      'desmos.com',
      'phet.colorado.edu',
      'docs.google.com',
      'drive.google.com',
      'youtube.com',
      'youtube-nocookie.com',
      'vimeo.com',
      'padlet.com',
      'genially.com',
      'view.genially.com',
      'genial.ly'
    ];

    function hostMatches(hostname, allowed) {
      const h = String(hostname || '').toLowerCase();
      return allowed.some((dom) => h === dom || h.endsWith('.' + dom));
    }

    function normalizeEmbedInput(raw) {
      const str = String(raw || '').trim();
      if (!str) return { embedUrl: '', openUrl: '', provider: '', note: '', trusted: false };

      // 1. Support pasting full HTML embed snippets (e.g. Canva "HTML embed code")
      let extracted = str;
      const iframeSrcMatch = str.match(/<iframe[^>]+src\s*=\s*["']([^"']+)["']/i);
      if (iframeSrcMatch) {
        extracted = iframeSrcMatch[1].replace(/&amp;/gi, '&').trim();
      } else if (/[\s<>]/.test(str)) {
        const urlMatch = str.match(/https?:\/\/[^\s"'<>]+/i);
        if (urlMatch) extracted = urlMatch[0].replace(/&amp;/gi, '&').trim();
      }

      const clean = U.safeUrl(extracted);
      if (!clean) return { embedUrl: '', openUrl: '', provider: '', note: '', trusted: false };

      try {
        const u = new URL(clean);
        const host = u.hostname.toLowerCase();
        const trusted = hostMatches(host, TRUSTED_UNSANDBOXED_HOSTS);

        // 2. Canva public share links, view/edit/watch/present URLs & Canva sites
        if (host === 'canva.com' || host.endsWith('.canva.com')) {
          const parts = u.pathname.split('/').filter(Boolean);
          const designIdx = parts.indexOf('design');
          if (designIdx !== -1 && parts[designIdx + 1]) {
            const designId = parts[designIdx + 1];
            const actionWords = new Set(['view', 'edit', 'watch', 'present', 'preview', 'view2']);
            const seg2 = parts[designIdx + 2] || '';
            const token = seg2 && !actionWords.has(seg2.toLowerCase()) ? seg2 : '';
            const basePath = token
              ? `/design/${designId}/${token}/view`
              : `/design/${designId}/view`;
            const extraParams = new URLSearchParams();
            if (u.searchParams.has('token')) extraParams.set('token', u.searchParams.get('token'));
            const extraQs = extraParams.toString();
            const embedUrl = `https://www.canva.com${basePath}?embed${extraQs ? '&' + extraQs : ''}${u.hash || ''}`;
            const openUrl = `https://www.canva.com${basePath}${extraQs ? '?' + extraQs : ''}${u.hash || ''}`;
            return {
              embedUrl,
              openUrl,
              provider: 'canva',
              note: 'Canva embed ready — set Canva Share to "Anyone with the link" or "Public view link" if prompted.',
              trusted: true
            };
          }
          return {
            embedUrl: clean,
            openUrl: clean,
            provider: 'canva',
            note: 'Tip: Paste a Canva design link (canva.com/design/...) or Canva HTML embed code.',
            trusted: true
          };
        }

        if (host.endsWith('.canva.site') || host === 'canva.site') {
          return {
            embedUrl: clean,
            openUrl: clean,
            provider: 'canva',
            note: 'Canva Website loaded.',
            trusted: true
          };
        }

        if (host === 'canva.link' || host.endsWith('.canva.link')) {
          return {
            embedUrl: clean,
            openUrl: clean,
            provider: 'canva',
            note: 'Short canva.link detected — if Canva blocks framing, open the link and paste the full canva.com/design/... URL.',
            trusted: true
          };
        }

        // 3. Google Slides share links -> embed viewer
        if (host === 'docs.google.com' && u.pathname.includes('/presentation/d/')) {
          if (u.pathname.includes('/d/e/')) {
            const pubEmbed = clean.replace(/\/pub(\b|\?|$)/i, '/embed$1');
            return { embedUrl: pubEmbed, openUrl: clean, provider: 'slides', note: '', trusted: true };
          }
          const m = u.pathname.match(/\/presentation\/d\/([A-Za-z0-9_-]+)/);
          if (m) {
            const embedUrl = `https://docs.google.com/presentation/d/${m[1]}/embed?start=false&loop=false&delayms=3000`;
            return { embedUrl, openUrl: clean, provider: 'slides', note: '', trusted: true };
          }
        }

        return { embedUrl: clean, openUrl: clean, provider: '', note: '', trusted };
      } catch (_) {
        return { embedUrl: clean, openUrl: clean, provider: '', note: '', trusted: false };
      }
    }

    function render() {
      const info = normalizeEmbedInput(d.url);
      const valid = info.embedUrl;
      const sandboxAttr = info.trusted
        ? ''
        : ' sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-presentation"';

      body.innerHTML = `
        <form class="w-toolbar" data-el="embedForm">
          <input type="text" class="text-input" data-el="urlIn" placeholder="Paste Canva public link, embed code, Desmos, PhET, or Slides URL..." value="${U.escapeHtml(d.url)}" style="flex:1;padding:5px 8px;font-size:0.78rem">
          <button type="submit" class="btn-sm primary" data-act="go">Embed</button>
          ${valid ? `<a class="btn-sm" href="${U.escapeHtml(info.openUrl || valid)}" target="_blank" rel="noopener noreferrer" title="Open in new tab" style="text-decoration:none;white-space:nowrap">Open ↗</a>` : ''}
        </form>
        <div class="w-pill-row" style="justify-content:flex-start;margin-bottom:6px">
          <button type="button" class="w-chip" data-preset="https://www.desmos.com/calculator">Desmos Graph</button>
          <button type="button" class="w-chip" data-preset="https://www.desmos.com/scientific">Scientific Calc</button>
          <button type="button" class="w-chip" data-preset="https://phet.colorado.edu/sims/html/build-an-atom/latest/build-an-atom_en.html">PhET Atom Sim</button>
          ${info.provider === 'canva' ? '<span class="embed-provider-pill is-canva">Canva Embed</span>' : ''}
        </div>
        ${info.note ? `<div class="embed-hint-bar">${U.escapeHtml(info.note)}</div>` : ''}
        ${valid ? `
          <iframe class="media-frame" src="${U.escapeHtml(valid)}" style="background:#FFF" title="Embedded web tool"
            allow="fullscreen; autoplay; clipboard-write; encrypted-media; picture-in-picture"
            allowfullscreen="allowfullscreen"
            referrerpolicy="strict-origin-when-cross-origin"
            loading="lazy"${sandboxAttr}></iframe>
        ` : `
          <div class="media-dropzone">
            <div style="font-size:1.8rem">🌐</div>
            <div><strong>Embed Canva, Slides &amp; Interactive Tools</strong></div>
            <div class="muted-text">Paste any public <strong>Canva link</strong> (auto-converts to embed mode), Canva HTML embed code, Google Slides, Desmos, or PhET URL.</div>
          </div>
        `}
      `;

      body.querySelector('[data-el="embedForm"]')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const raw = body.querySelector('[data-el="urlIn"]').value.trim();
        if (!raw) {
          d.url = '';
          ctx.save();
          render();
          return;
        }
        const parsed = normalizeEmbedInput(raw);
        if (!parsed.embedUrl) {
          U.toast('Enter a valid URL or paste a Canva / iframe embed code.');
          return;
        }
        d.url = parsed.embedUrl;
        ctx.save();
        render();
        if (parsed.provider === 'canva') {
          U.toast('Canva link converted for embedding!');
        }
      });
    }

    body.addEventListener('click', (e) => {
      const pre = e.target.closest('[data-preset]');
      if (pre) {
        d.url = pre.dataset.preset;
        ctx.save();
        render();
      }
    });

    render();
  };

  // ------------------------------------------------------------------------
  // 23. QR CODE (100% Offline Pure-JS Standard QR Code Generator)
  // ------------------------------------------------------------------------
  W.qr = function (body, widget, ctx) {
    const d = widget.data = Object.assign({
      url: 'https://www.pps.net/hosford',
      label: 'Hosford Middle School'
    }, widget.data);

    body.innerHTML = `
      <div class="w-toolbar">
        <input type="text" class="text-input" data-el="urlIn" value="${U.escapeHtml(d.url)}" placeholder="Enter URL or join code..." style="flex:1;padding:5px 8px;font-size:0.78rem">
      </div>
      <div class="qr-canvas-box">
        <canvas data-el="qrCanvas" aria-label="Scannable QR Code"></canvas>
        <input type="text" class="text-input qr-caption" data-el="lblIn" value="${U.escapeHtml(d.label)}" placeholder="Label under QR code..." style="border:none;background:transparent;padding:2px 4px;">
      </div>
    `;

    const urlIn = body.querySelector('[data-el="urlIn"]');
    const lblIn = body.querySelector('[data-el="lblIn"]');
    const canvas = body.querySelector('[data-el="qrCanvas"]');

    function drawQr() {
      U.QRCodeEngine.renderToCanvas(canvas, d.url || 'https://www.pps.net/hosford', 180);
    }

    urlIn.addEventListener('input', () => {
      d.url = urlIn.value;
      drawQr();
      ctx.save();
    });

    lblIn.addEventListener('input', () => {
      d.label = lblIn.value;
      ctx.save();
    });

    drawQr();
  };

  // ------------------------------------------------------------------------
  // 24. HYPERLINK (Classroom Bookmark Resource Cards)
  // ------------------------------------------------------------------------
  W.link = function (body, widget, ctx) {
    const d = widget.data = Object.assign({
      links: [
        { id: U.uid('lk'), title: 'Hosford Middle School (PPS)', url: 'https://www.pps.net/hosford' },
        { id: U.uid('lk'), title: 'Google Classroom', url: 'https://classroom.google.com' },
        { id: U.uid('lk'), title: 'Desmos Graphing Calculator', url: 'https://www.desmos.com/calculator' }
      ]
    }, widget.data);

    function render() {
      body.innerHTML = `
        <div class="links-list">
          ${d.links.map((lk) => `
            <div style="display:flex;align-items:center;gap:6px" data-lk-id="${lk.id}">
              <a class="link-card" href="${U.escapeHtml(U.safeUrl(lk.url) || '#')}" target="_blank" rel="noopener noreferrer" style="flex:1">
                <span style="display:inline-flex;align-items:center;gap:8px">${U.ICONS.link} ${U.escapeHtml(lk.title)}</span>
                <span class="muted-text" style="font-size:0.75rem">↗</span>
              </a>
              <button type="button" class="w-btn" data-act="del" title="Remove link">✕</button>
            </div>
          `).join('')}
        </div>
        <form data-el="addForm" style="display:flex;flex-direction:column;gap:5px;margin-top:8px;padding-top:8px;border-top:1px solid var(--widget-border);">
          <div style="display:flex;gap:5px">
            <input type="text" data-el="titleIn" class="text-input" placeholder="Link title..." style="padding:5px 8px;font-size:0.78rem">
            <input type="text" data-el="urlIn" class="text-input" placeholder="https://..." style="padding:5px 8px;font-size:0.78rem">
            <button type="submit" class="btn-sm primary">+</button>
          </div>
        </form>
      `;

      body.querySelector('[data-el="addForm"]').addEventListener('submit', (e) => {
        e.preventDefault();
        const title = body.querySelector('[data-el="titleIn"]').value.trim();
        const url = U.safeUrl(body.querySelector('[data-el="urlIn"]').value.trim());
        if (!title || !url) { U.toast('Enter both a title and a valid URL.'); return; }
        d.links.push({ id: U.uid('lk'), title, url });
        ctx.save();
        render();
      });
    }

    body.addEventListener('click', (e) => {
      if (e.target.closest('[data-act="del"]')) {
        const id = e.target.closest('[data-lk-id]').dataset.lkId;
        d.links = d.links.filter((l) => l.id !== id);
        ctx.save();
        render();
      }
    });

    render();
  };

  // ------------------------------------------------------------------------
  // 25. PDF VIEWER (Upload & View Local PDF Documents)
  // ------------------------------------------------------------------------
  W.pdf = function (body, widget, ctx) {
    let blobUrl = '';
    let fileName = '';

    function render() {
      body.innerHTML = `
        <div class="w-toolbar" style="justify-content:space-between">
          <label class="btn-sm primary" style="cursor:pointer">${U.ICONS.pdf} Open PDF File<input type="file" data-el="fileIn" accept="application/pdf" hidden></label>
          ${blobUrl ? `<a class="btn-sm" href="${blobUrl}" target="_blank" rel="noopener noreferrer" style="text-decoration:none">Open Full Tab ↗</a>` : ''}
        </div>
        ${blobUrl ? `
          <div class="muted-text" style="margin-bottom:6px;font-weight:700">${U.escapeHtml(fileName)}</div>
          <iframe class="media-frame" src="${blobUrl}" style="background:#FFF" title="PDF Document Viewer"></iframe>
        ` : `
          <div class="media-dropzone">
            <div style="font-size:1.8rem">📑</div>
            <div><strong>Project a PDF Reading or Worksheet</strong></div>
            <div class="muted-text">Select any PDF file from your computer to display right on the classroom screen.</div>
          </div>
        `}
      `;

      body.querySelector('[data-el="fileIn"]').addEventListener('change', (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (blobUrl) URL.revokeObjectURL(blobUrl);
        blobUrl = URL.createObjectURL(file);
        fileName = file.name;
        render();
      });
    }

    render();
    ctx.onCleanup(() => { if (blobUrl) URL.revokeObjectURL(blobUrl); });
  };
})(window.HosfordWidgets, window.HosfordUtils);
