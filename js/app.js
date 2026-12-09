/* ==========================================================================
   Hosford Middle School Classroom Display — Main Application & Window Manager
   ========================================================================== */

(function () {
  'use strict';

  const U = window.HosfordUtils;
  const Store = window.HosfordStore;
  const Widgets = window.HosfordWidgets;

  let state = null;
  let maxZ = 20;
  const cleanupMap = new Map(); // widgetId -> [cleanupFns]

  // DOM References
  const stage = document.getElementById('stage');
  const bgLayer = document.getElementById('bg-layer');
  const dockItems = document.getElementById('dock-items');
  const drawer = document.getElementById('all-widgets-drawer');
  const drawerGrid = document.getElementById('drawer-grid');
  const widgetSearch = document.getElementById('widget-search');

  // ========================================================================
  // 1. Header Clock, Branding & Theme Application
  // ========================================================================
  function updateHeaderClock() {
    const now = new Date();
    const { weekday, fullDate } = U.formatHeaderDate(now);
    const wEl = document.getElementById('header-weekday');
    const dEl = document.getElementById('header-fulldate');
    const tEl = document.getElementById('header-time');
    if (wEl) wEl.textContent = weekday;
    if (dEl) dEl.textContent = fullDate;
    if (tEl) tEl.textContent = U.formatTime(now, { hour24: false, showSeconds: false });
  }

  function applySettings() {
    const s = state.settings;
    document.body.dataset.bg = s.bg || 'hosford-teal';
    document.body.dataset.surface = s.surface || 'light';
    document.documentElement.dataset.textScale = s.textScale || 'large';
    document.body.classList.toggle('compact-header', !!s.compactHeader);
    U.SoundFX.enabled = s.soundEnabled !== false;

    document.body.classList.toggle('has-custom-bg-image', Boolean(s.customBgImage));

    if (s.customBgImage) {
      bgLayer.style.backgroundImage = `url("${s.customBgImage}")`;
      bgLayer.style.backgroundSize = 'cover';
      bgLayer.style.backgroundPosition = 'center center';
      bgLayer.style.backgroundRepeat = 'no-repeat';
      bgLayer.style.backgroundColor = '#072A35';
    } else if (s.customBgColor) {
      bgLayer.style.backgroundImage = 'none';
      bgLayer.style.backgroundSize = '';
      bgLayer.style.backgroundPosition = '';
      bgLayer.style.backgroundRepeat = '';
      bgLayer.style.backgroundColor = s.customBgColor;
    } else {
      bgLayer.style.backgroundImage = '';
      bgLayer.style.backgroundSize = '';
      bgLayer.style.backgroundPosition = '';
      bgLayer.style.backgroundRepeat = '';
      bgLayer.style.backgroundColor = '';
    }

    const schoolEl = document.querySelector('.school-name');
    const spiritEl = document.querySelector('.spirit-pill');
    const valuesEl = document.querySelector('.values-row');
    if (schoolEl) schoolEl.textContent = s.schoolTitle || 'Hosford Middle School';
    if (spiritEl) {
      spiritEl.innerHTML = `<span class="spirit-dot" aria-hidden="true"></span><span class="spirit-text">${U.escapeHtml(s.spiritBadge || 'Go Huskies')}</span>`;
    }
    if (valuesEl) {
      const parts = String(s.coreValues || 'Friendship · Learning · Commitment')
        .split(/[•·]/)
        .map((p) => p.replace(/\.$/, '').trim())
        .filter(Boolean);
      valuesEl.innerHTML = parts
        .map((p) => `<span class="value-chip">${U.escapeHtml(p)}</span>`)
        .join('<span class="value-sep" aria-hidden="true">·</span>');
    }

    // Sync Help/Options modal fields
    const titleIn = document.getElementById('opt-school-title');
    const spiritIn = document.getElementById('opt-spirit-badge');
    const valIn = document.getElementById('opt-core-values');
    const sndChk = document.getElementById('opt-sound-enabled');
    const cmpChk = document.getElementById('opt-compact-header');
    if (titleIn) titleIn.value = s.schoolTitle || 'Hosford Middle School';
    if (spiritIn) spiritIn.value = s.spiritBadge || 'Go Huskies!';
    if (valIn) valIn.value = s.coreValues || 'Friendship · Learning · Commitment';
    if (sndChk) sndChk.checked = s.soundEnabled !== false;
    if (cmpChk) cmpChk.checked = !!s.compactHeader;
    const scaleVal = s.textScale || 'large';
    document.querySelectorAll('#text-scale-selector .seg-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.textScale === scaleVal);
    });
  }

  function updateScreenLabel() {
    const label = document.getElementById('current-screen-label');
    const scr = Store.getCurrentScreen();
    if (label && scr) {
      label.textContent = `${state.activeScreenIndex + 1} / ${state.screens.length} · ${scr.name}`;
    }
  }

  // ========================================================================
  // 2. Widget Window Manager (Render, Drag, Resize, Actions)
  // ========================================================================
  function cleanupAllWidgets() {
    for (const fns of cleanupMap.values()) {
      for (const fn of fns) {
        try { fn(); } catch (_) {}
      }
    }
    cleanupMap.clear();
  }

  function cleanupWidget(id) {
    const fns = cleanupMap.get(id);
    if (!fns) return;
    for (const fn of fns) {
      try { fn(); } catch (_) {}
    }
    cleanupMap.delete(id);
  }

  function bringToFront(el, widget) {
    stage.querySelectorAll('.widget.active-focus').forEach((w) => w.classList.remove('active-focus'));
    maxZ += 1;
    el.style.zIndex = String(maxZ);
    el.classList.add('active-focus');
    widget.z = maxZ;
  }

  function mountWidget(widget) {
    const cat = Store.getCatalogItem(widget.type);
    const renderer = Widgets[widget.type];
    if (!cat || !renderer) return null;

    const el = document.createElement('section');
    el.className = `widget ${widget.type === 'stickers' ? 'sticker-widget' : ''} ${widget.collapsed ? 'is-collapsed' : ''} ${widget.locked ? 'is-locked' : ''}`;
    el.dataset.widgetId = widget.id;
    el.dataset.widgetType = widget.type;
    el.dataset.wtheme = widget.bgTheme || 'default';
    if (widget.bgTheme === 'custom' && widget.bgCustom) {
      el.style.setProperty('--custom-wbg', widget.bgCustom);
    }
    el.setAttribute('aria-label', `${widget.title || cat.name} widget`);

    const zVal = Math.max(2, Number(widget.z) || 2);
    if (zVal > maxZ) maxZ = zVal;

    const stageW = stage.clientWidth || window.innerWidth || 1280;
    const clampedW = Math.min(widget.w, Math.max(220, stageW - 24));
    const clampedX = Math.max(12, Math.min(widget.x, Math.max(12, stageW - clampedW - 12)));

    el.style.left = `${clampedX}px`;
    el.style.top = `${widget.y}px`;
    el.style.width = `${clampedW}px`;
    el.style.height = `${widget.h}px`;
    el.style.zIndex = String(zVal);

    const WIDGET_THEMES = [
      { id: 'default', label: 'Default', swatch: '#FFFFFF' },
      { id: 'teal', label: 'Glacier Teal', swatch: '#D8F1F8' },
      { id: 'mint', label: 'Soft Mint', swatch: '#DCFCE7' },
      { id: 'sand', label: 'Warm Sand', swatch: '#FEF3C7' },
      { id: 'sky', label: 'Coastal Sky', swatch: '#DBEAFE' },
      { id: 'lavender', label: 'Soft Lavender', swatch: '#EDE9FE' },
      { id: 'coral', label: 'Coral Blush', swatch: '#FFE4E6' },
      { id: 'pine', label: 'Deep Pine', swatch: '#0B4B5E' },
      { id: 'slate', label: 'Midnight Slate', swatch: '#1E293B' }
    ];

    el.innerHTML = `
      <div class="widget-header" data-drag-handle>
        <div class="widget-title-group">
          <span class="widget-icon-badge" aria-hidden="true">${U.ICONS[cat.icon] || ''}</span>
          <input type="text" class="widget-title-input" value="${U.escapeHtml(widget.title || cat.name)}" aria-label="Widget title">
        </div>
        <div class="widget-actions">
          <button type="button" class="w-btn" data-wact="bg" title="Change widget background color" aria-label="Widget background color">${U.ICONS.palette}</button>
          <button type="button" class="w-btn ${widget.locked ? 'active' : ''}" data-wact="lock" title="Lock / Unlock position" aria-label="Lock position">${widget.locked ? U.ICONS.lock : U.ICONS.unlock}</button>
          <button type="button" class="w-btn" data-wact="collapse" title="Minimize / Expand" aria-label="Minimize">${widget.collapsed ? U.ICONS.chevDown : U.ICONS.minus}</button>
          <button type="button" class="w-btn" data-wact="maximize" title="Maximize / Restore" aria-label="Maximize">${U.ICONS.maximize}</button>
          <button type="button" class="w-btn" data-wact="duplicate" title="Duplicate widget" aria-label="Duplicate">${U.ICONS.copy}</button>
          <button type="button" class="w-btn close-btn" data-wact="close" title="Close widget" aria-label="Close">${U.ICONS.close}</button>
        </div>
      </div>
      <div class="widget-bg-popover" data-bg-popover hidden role="group" aria-label="Widget background theme">
        ${WIDGET_THEMES.map((t) => `
          <button type="button" class="wbg-swatch ${(widget.bgTheme || 'default') === t.id ? 'active' : ''}"
            data-set-wtheme="${t.id}" style="--sw:${t.swatch}" title="${t.label}" aria-label="${t.label}"></button>
        `).join('')}
        <label class="wbg-custom-btn" title="Pick custom background tint">
          <span>+</span>
          <input type="color" data-custom-wbg value="${U.escapeHtml(widget.bgCustom || '#E0F5FB')}" hidden>
        </label>
      </div>
      <div class="widget-body" data-widget-body></div>
      <div class="resize-handle e" data-resize="e" aria-hidden="true"></div>
      <div class="resize-handle s" data-resize="s" aria-hidden="true"></div>
      <div class="resize-handle se" data-resize="se" aria-hidden="true"></div>
    `;

    // Focus / bring to front
    el.addEventListener('pointerdown', () => bringToFront(el, widget));

    // Title editing
    const titleInput = el.querySelector('.widget-title-input');
    titleInput.addEventListener('pointerdown', (e) => e.stopPropagation());
    titleInput.addEventListener('change', () => {
      widget.title = titleInput.value.trim() || cat.name;
      Store.save();
    });

    // Per-widget background theme popover
    const bgPop = el.querySelector('[data-bg-popover]');
    bgPop.addEventListener('pointerdown', (e) => e.stopPropagation());
    bgPop.addEventListener('click', (e) => {
      const sw = e.target.closest('[data-set-wtheme]');
      if (!sw) return;
      widget.bgTheme = sw.dataset.setWtheme;
      widget.bgCustom = '';
      el.dataset.wtheme = widget.bgTheme;
      el.style.removeProperty('--custom-wbg');
      bgPop.querySelectorAll('.wbg-swatch').forEach((b) => b.classList.toggle('active', b === sw));
      Store.save();
    });
    bgPop.querySelector('[data-custom-wbg]').addEventListener('input', (e) => {
      widget.bgTheme = 'custom';
      widget.bgCustom = e.target.value;
      el.dataset.wtheme = 'custom';
      el.style.setProperty('--custom-wbg', widget.bgCustom);
      bgPop.querySelectorAll('.wbg-swatch').forEach((b) => b.classList.remove('active'));
      Store.save();
    });

    // Header actions
    el.querySelector('.widget-actions').addEventListener('pointerdown', (e) => e.stopPropagation());
    el.querySelector('.widget-actions').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-wact]');
      if (!btn) return;
      const act = btn.dataset.wact;
      const scr = Store.getCurrentScreen();

      if (act === 'bg') {
        bgPop.hidden = !bgPop.hidden;
        btn.classList.toggle('active', !bgPop.hidden);
      } else if (act === 'close') {
        cleanupWidget(widget.id);
        scr.widgets = scr.widgets.filter((w) => w.id !== widget.id);
        el.remove();
        Store.save();
      } else if (act === 'collapse') {
        widget.collapsed = !widget.collapsed;
        el.classList.toggle('is-collapsed', widget.collapsed);
        btn.innerHTML = widget.collapsed ? U.ICONS.chevDown : U.ICONS.minus;
        Store.save();
      } else if (act === 'lock') {
        widget.locked = !widget.locked;
        el.classList.toggle('is-locked', widget.locked);
        btn.classList.toggle('active', widget.locked);
        btn.innerHTML = widget.locked ? U.ICONS.lock : U.ICONS.unlock;
        Store.save();
      } else if (act === 'maximize') {
        el.classList.toggle('is-maximized');
      } else if (act === 'duplicate') {
        const clone = JSON.parse(JSON.stringify(widget));
        clone.id = U.uid('w');
        clone.x = Math.min(stage.clientWidth - 240, widget.x + 28);
        clone.y = Math.min(stage.clientHeight - 180, widget.y + 28);
        clone.z = ++maxZ;
        scr.widgets.push(clone);
        const mounted = mountWidget(clone);
        if (mounted) bringToFront(mounted, clone);
        Store.save();
      }
    });

    // Dragging
    const header = el.querySelector('[data-drag-handle]');
    header.addEventListener('pointerdown', (e) => {
      if (widget.locked || el.classList.contains('is-maximized')) return;
      if (e.target.closest('button, input')) return;
      e.preventDefault();
      header.setPointerCapture(e.pointerId);
      el.classList.add('is-dragging');
      const startX = e.clientX;
      const startY = e.clientY;
      const origX = widget.x;
      const origY = widget.y;

      const onMove = (ev) => {
        const dx = ev.clientX - startX;
        const dy = ev.clientY - startY;
        const maxX = Math.max(0, stage.clientWidth - 80);
        const maxY = Math.max(0, stage.clientHeight - 60);
        widget.x = Math.max(-widget.w + 110, Math.min(maxX, Math.round(origX + dx)));
        widget.y = Math.max(0, Math.min(maxY, Math.round(origY + dy)));
        el.style.left = `${widget.x}px`;
        el.style.top = `${widget.y}px`;
      };

      const onUp = () => {
        el.classList.remove('is-dragging');
        header.removeEventListener('pointermove', onMove);
        header.removeEventListener('pointerup', onUp);
        header.removeEventListener('pointercancel', onUp);
        Store.save();
      };

      header.addEventListener('pointermove', onMove);
      header.addEventListener('pointerup', onUp);
      header.addEventListener('pointercancel', onUp);
    });

    // Resizing
    el.querySelectorAll('[data-resize]').forEach((handle) => {
      handle.addEventListener('pointerdown', (e) => {
        if (widget.locked || el.classList.contains('is-maximized')) return;
        e.preventDefault();
        e.stopPropagation();
        handle.setPointerCapture(e.pointerId);
        const dir = handle.dataset.resize;
        const startX = e.clientX;
        const startY = e.clientY;
        const origW = widget.w;
        const origH = widget.h;
        const minW = widget.type === 'stickers' ? 120 : 220;
        const minH = widget.type === 'stickers' ? 110 : 150;

        const onMove = (ev) => {
          if (dir.includes('e')) {
            widget.w = Math.max(minW, Math.min(stage.clientWidth - widget.x - 8, Math.round(origW + (ev.clientX - startX))));
            el.style.width = `${widget.w}px`;
          }
          if (dir.includes('s')) {
            widget.h = Math.max(minH, Math.min(stage.clientHeight - widget.y - 8, Math.round(origH + (ev.clientY - startY))));
            el.style.height = `${widget.h}px`;
          }
        };

        const onUp = () => {
          handle.removeEventListener('pointermove', onMove);
          handle.removeEventListener('pointerup', onUp);
          handle.removeEventListener('pointercancel', onUp);
          Store.save();
        };

        handle.addEventListener('pointermove', onMove);
        handle.addEventListener('pointerup', onUp);
        handle.addEventListener('pointercancel', onUp);
      });
    });

    // Render widget body
    const bodyEl = el.querySelector('[data-widget-body]');
    const cleanups = [];
    cleanupMap.set(widget.id, cleanups);

    renderer(bodyEl, widget, {
      save: () => Store.save(),
      onCleanup: (fn) => cleanups.push(fn),
      getRosters: () => state.rosters,
      openRosters: () => openRostersModal()
    });

    stage.appendChild(el);
    return el;
  }

  function renderCurrentScreen() {
    cleanupAllWidgets();
    stage.innerHTML = '';
    maxZ = 20;
    const scr = Store.getCurrentScreen();
    updateScreenLabel();
    for (const w of scr.widgets) {
      mountWidget(w);
    }
  }

  function spawnWidget(type) {
    const cat = Store.getCatalogItem(type);
    if (!cat) return;
    const scr = Store.getCurrentScreen();
    const offset = (scr.widgets.length % 7) * 28;
    const w = Math.min(cat.w, stage.clientWidth - 32);
    const h = Math.min(cat.h, stage.clientHeight - 108);
    const x = Math.max(16, Math.min(stage.clientWidth - w - 16, Math.round((stage.clientWidth - w) / 2 - 40 + offset)));
    const y = Math.max(16, Math.min(stage.clientHeight - h - 92, 24 + offset));

    const widget = {
      id: U.uid('w'),
      type: cat.type,
      title: cat.name,
      x,
      y,
      w,
      h,
      z: ++maxZ,
      data: {}
    };
    scr.widgets.push(widget);
    const el = mountWidget(widget);
    if (el) bringToFront(el, widget);
    Store.save();
    closeDrawer();
    U.SoundFX.play('pop');
  }

  // ========================================================================
  // 3. Dock & All Widgets Drawer
  // ========================================================================
  function renderDock() {
    const pinned = Store.WIDGET_CATALOG.filter((w) => w.dock);
    dockItems.innerHTML = pinned.map((item) => `
      <button type="button" class="dock-item" data-spawn="${item.type}" title="${U.escapeHtml(item.name)} — ${U.escapeHtml(item.desc)}">
        <span class="dock-icon">${U.ICONS[item.icon] || ''}</span>
        <span class="dock-label">${U.escapeHtml(item.name)}</span>
      </button>
    `).join('') + `
      <div class="dock-divider" aria-hidden="true"></div>
      <button type="button" class="dock-item more-btn" id="btn-all-widgets" title="Browse all ${Store.WIDGET_CATALOG.length} Classroomscreen widgets (W)">
        <span class="dock-icon">${U.ICONS.grid}</span>
        <span class="dock-label">All (${Store.WIDGET_CATALOG.length})</span>
      </button>
    `;

    dockItems.addEventListener('click', (e) => {
      if (e.target.closest('#btn-all-widgets')) {
        toggleDrawer();
        return;
      }
      const btn = e.target.closest('[data-spawn]');
      if (btn) spawnWidget(btn.dataset.spawn);
    });
  }

  function renderDrawer(query = '') {
    const q = query.trim().toLowerCase();
    const cats = ['Hosford Tools', 'Time Management', 'Student Engagement', 'Classroom Management', 'Lesson & Media'];
    drawerGrid.innerHTML = cats.map((catName) => {
      const items = Store.WIDGET_CATALOG.filter((w) =>
        w.category === catName &&
        (!q || w.name.toLowerCase().includes(q) || w.desc.toLowerCase().includes(q) || catName.toLowerCase().includes(q))
      );
      if (!items.length) return '';
      return `
        <div>
          <h3 class="drawer-cat-title">${U.escapeHtml(catName)} (${items.length})</h3>
          <div class="drawer-cat-items">
            ${items.map((w) => `
              <button type="button" class="drawer-card" data-spawn="${w.type}">
                <span class="drawer-card-icon">${U.ICONS[w.icon] || ''}</span>
                <div>
                  <div class="drawer-card-name">${U.escapeHtml(w.name)}</div>
                  <div class="drawer-card-desc">${U.escapeHtml(w.desc)}</div>
                </div>
              </button>
            `).join('')}
          </div>
        </div>
      `;
    }).join('') || `<p class="muted-text" style="text-align:center;padding:24px">No widgets match "${U.escapeHtml(query)}".</p>`;
  }

  function toggleDrawer() {
    const isHidden = drawer.hidden;
    drawer.hidden = !isHidden;
    if (!drawer.hidden) {
      widgetSearch.value = '';
      renderDrawer('');
      setTimeout(() => widgetSearch.focus(), 40);
    }
  }

  function closeDrawer() {
    drawer.hidden = true;
  }

  // ========================================================================
  // 4. Global Screen Annotation Overlay
  // ========================================================================
  function setupAnnotationLayer() {
    const canvas = document.getElementById('annotation-canvas');
    const toolbar = document.getElementById('annotation-toolbar');
    const toggleBtn = document.getElementById('btn-annotate');
    const c2d = canvas.getContext('2d');

    let active = false;
    let tool = 'pen';
    let color = '#2088A8';
    let size = 5;
    let drawing = false;
    const undoStack = [];

    function resize() {
      const snapshot = canvas.width > 0 ? canvas.toDataURL() : null;
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      if (snapshot) {
        const img = new Image();
        img.onload = () => c2d.drawImage(img, 0, 0);
        img.src = snapshot;
      }
    }

    function setActive(on) {
      active = on;
      canvas.classList.toggle('active', on);
      toolbar.hidden = !on;
      toggleBtn.setAttribute('aria-pressed', String(on));
      if (on) closeDrawer();
    }

    toggleBtn.addEventListener('click', () => setActive(!active));
    document.getElementById('anno-done').addEventListener('click', () => setActive(false));
    document.getElementById('anno-clear').addEventListener('click', () => {
      undoStack.push(canvas.toDataURL());
      c2d.clearRect(0, 0, canvas.width, canvas.height);
    });
    document.getElementById('anno-undo').addEventListener('click', () => {
      if (!undoStack.length) return;
      const prev = undoStack.pop();
      const img = new Image();
      img.onload = () => {
        c2d.clearRect(0, 0, canvas.width, canvas.height);
        c2d.drawImage(img, 0, 0);
      };
      img.src = prev;
    });

    toolbar.addEventListener('click', (e) => {
      const tBtn = e.target.closest('[data-anno-tool]');
      if (tBtn) {
        tool = tBtn.dataset.annoTool;
        toolbar.querySelectorAll('[data-anno-tool]').forEach((b) => b.classList.toggle('active', b === tBtn));
      }
      const sw = e.target.closest('[data-anno-color]');
      if (sw) {
        color = sw.dataset.annoColor;
        toolbar.querySelectorAll('[data-anno-color]').forEach((b) => b.classList.toggle('active', b === sw));
      }
    });

    document.getElementById('anno-size').addEventListener('input', (e) => {
      size = Number(e.target.value);
    });

    canvas.addEventListener('pointerdown', (e) => {
      if (!active) return;
      canvas.setPointerCapture(e.pointerId);
      if (undoStack.length > 15) undoStack.shift();
      undoStack.push(canvas.toDataURL());
      drawing = true;
      c2d.beginPath();
      c2d.moveTo(e.clientX, e.clientY);
      c2d.lineCap = 'round';
      c2d.lineJoin = 'round';
      if (tool === 'eraser') {
        c2d.globalCompositeOperation = 'destination-out';
        c2d.lineWidth = size * 4;
        c2d.globalAlpha = 1;
      } else if (tool === 'highlighter') {
        c2d.globalCompositeOperation = 'source-over';
        c2d.strokeStyle = color;
        c2d.lineWidth = size * 3.5;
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
      c2d.lineTo(e.clientX, e.clientY);
      c2d.stroke();
    });

    const stop = () => {
      if (!drawing) return;
      drawing = false;
      c2d.closePath();
      c2d.globalCompositeOperation = 'source-over';
      c2d.globalAlpha = 1;
    };
    canvas.addEventListener('pointerup', stop);
    canvas.addEventListener('pointercancel', stop);

    window.addEventListener('resize', resize);
    resize();

    return {
      toggle: () => setActive(!active),
      close: () => setActive(false),
      clear: () => c2d.clearRect(0, 0, canvas.width, canvas.height),
      isActive: () => active
    };
  }

  // ========================================================================
  // 5. Modals: Rosters, Backgrounds, Templates, Screens, Help
  // ========================================================================
  let selectedRosterId = null;

  function openRostersModal() {
    const dlg = document.getElementById('modal-rosters');
    if (!selectedRosterId || !state.rosters.some((r) => r.id === selectedRosterId)) {
      selectedRosterId = state.rosters[0]?.id || null;
    }
    renderRostersModal();
    dlg.showModal();
  }

  function renderRostersModal() {
    const nav = document.getElementById('roster-list-nav');
    const nameIn = document.getElementById('roster-name-input');
    const namesTa = document.getElementById('roster-names-textarea');
    const badge = document.getElementById('roster-count-badge');

    nav.innerHTML = state.rosters.map((r) => `
      <button type="button" class="roster-nav-item ${r.id === selectedRosterId ? 'active' : ''}" data-rid="${U.escapeHtml(r.id)}">
        <span>${U.escapeHtml(r.name)}</span>
        <span class="muted-text">${r.names.length}</span>
      </button>
    `).join('');

    const cur = state.rosters.find((r) => r.id === selectedRosterId) || state.rosters[0];
    if (cur) {
      selectedRosterId = cur.id;
      nameIn.value = cur.name;
      namesTa.value = cur.names.join('\n');
      badge.textContent = `${cur.names.length} student${cur.names.length === 1 ? '' : 's'}`;
    }
  }

  function renderBackgroundsModal() {
    const grid = document.getElementById('bg-presets-grid');
    grid.innerHTML = Store.BG_PRESETS.map((p) => `
      <button type="button" class="bg-preset-card ${state.settings.bg === p.id && !state.settings.customBgImage && !state.settings.customBgColor ? 'active' : ''}" data-bg-id="${p.id}">
        <div class="bg-swatch-preview" style="background:${p.preview}"></div>
        <div class="bg-swatch-label">${U.escapeHtml(p.name)}</div>
      </button>
    `).join('');

    document.querySelectorAll('#surface-selector .seg-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.surface === (state.settings.surface || 'light'));
    });
  }

  function renderTemplatesModal() {
    const grid = document.getElementById('templates-grid');
    grid.innerHTML = Store.TEMPLATES.map((t) => `
      <button type="button" class="template-card" data-tpl="${t.id}">
        <h4>${U.escapeHtml(t.name)}</h4>
        <p>${U.escapeHtml(t.desc)}</p>
      </button>
    `).join('');
  }

  function renderScreensModal() {
    const list = document.getElementById('screens-list');
    list.innerHTML = state.screens.map((scr, idx) => `
      <div class="screen-row ${idx === state.activeScreenIndex ? 'active' : ''}" data-scr-idx="${idx}">
        <span class="muted-text" style="font-weight:800;min-width:24px">#${idx + 1}</span>
        <input type="text" class="screen-row-name" value="${U.escapeHtml(scr.name)}" aria-label="Screen name">
        <span class="muted-text">${scr.widgets.length} widgets</span>
        <div class="btn-row" style="gap:5px">
          <button type="button" class="btn-sm ${idx === state.activeScreenIndex ? 'primary' : ''}" data-sact="open">Open</button>
          <button type="button" class="btn-sm" data-sact="dup">Copy</button>
          ${state.screens.length > 1 ? '<button type="button" class="btn-sm danger-outline" data-sact="del">✕</button>' : ''}
        </div>
      </div>
    `).join('');

    list.querySelectorAll('.screen-row-name').forEach((inp) => {
      inp.addEventListener('change', () => {
        const idx = Number(inp.closest('[data-scr-idx]').dataset.scrIdx);
        state.screens[idx].name = inp.value.trim() || `Screen ${idx + 1}`;
        Store.save();
        updateScreenLabel();
      });
    });
  }

  function autoTileWidgets() {
    const scr = Store.getCurrentScreen();
    const n = scr.widgets.length;
    if (!n) return;
    const cols = n <= 2 ? n : n <= 4 ? 2 : 3;
    const rows = Math.ceil(n / cols);
    const pad = 18;
    const availW = stage.clientWidth - pad * (cols + 1);
    const availH = stage.clientHeight - 94 - pad * (rows + 1);
    const cellW = Math.max(240, Math.floor(availW / cols));
    const cellH = Math.max(190, Math.floor(availH / rows));

    scr.widgets.forEach((w, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      w.x = pad + col * (cellW + pad);
      w.y = pad + row * (cellH + pad);
      w.w = cellW;
      w.h = cellH;
      w.collapsed = false;
    });
    Store.save();
    renderCurrentScreen();
    U.toast('Neatly tiled all widgets!');
  }

  function cascadeWidgets() {
    const scr = Store.getCurrentScreen();
    scr.widgets.forEach((w, idx) => {
      w.x = 32 + idx * 36;
      w.y = 24 + idx * 32;
      w.z = 20 + idx;
    });
    Store.save();
    renderCurrentScreen();
  }

  // ========================================================================
  // 6. Wire Global UI & Boot
  // ========================================================================
  function wireEvents(anno) {
    // Hydrate header icons & Husky crest
    document.getElementById('husky-crest-slot').innerHTML = U.HUSKY_CREST_SVG;
    document.querySelectorAll('[data-icon]').forEach((el) => {
      el.innerHTML = U.ICONS[el.dataset.icon] || '';
    });

    // Click date or time in header -> spawn Calendar or Clock; click weather -> Live Forecast modal
    document.getElementById('btn-header-date').addEventListener('click', () => spawnWidget('calendar'));
    document.getElementById('btn-header-time').addEventListener('click', () => spawnWidget('clock'));

    // Live SE Portland / Hosford Weather Header Pill & Forecast Modal
    const weatherDlg = document.getElementById('modal-weather');
    const weatherBody = document.getElementById('weather-modal-body');
    const weatherUpdLbl = document.getElementById('weather-updated-label');
    const headerWxIcon = document.getElementById('header-weather-icon');
    const headerWxTemp = document.getElementById('header-weather-temp');

    async function refreshHeaderWeather(force = false) {
      try {
        const data = await U.WeatherService.fetchLive(force);
        const cur = data.current || {};
        const desc = U.WeatherService.describe(cur.weather_code);
        const temp = Math.round(cur.temperature_2m ?? 0);
        if (headerWxIcon) headerWxIcon.textContent = desc.icon;
        if (headerWxTemp) headerWxTemp.textContent = `${temp}°F`;
        return data;
      } catch (_) {
        if (headerWxTemp) headerWxTemp.textContent = 'Weather';
        return null;
      }
    }

    function renderWeatherModal(data) {
      const cur = data.current || {};
      const daily = data.daily || {};
      const hourly = data.hourly || {};
      const desc = U.WeatherService.describe(cur.weather_code);
      const temp = Math.round(cur.temperature_2m ?? 0);
      const feels = Math.round(cur.apparent_temperature ?? temp);
      const wind = Math.round(cur.wind_speed_10m ?? 0);
      const hi = Math.round(daily.temperature_2m_max?.[0] ?? temp);
      const lo = Math.round(daily.temperature_2m_min?.[0] ?? temp);
      const rainPct = Math.round(daily.precipitation_probability_max?.[0] ?? cur.precipitation_probability ?? 0);

      if (weatherUpdLbl) {
        weatherUpdLbl.textContent = `Updated ${U.formatTime(new Date())} · Open-Meteo Live SE Portland Forecast`;
      }

      // Pick school-day hours (9 AM, 11 AM, 12 PM Lunch, 2 PM, 4 PM) from today's hourly array
      const todayIso = (daily.time && daily.time[0]) || new Date().toISOString().slice(0, 10);
      const schoolSlots = [
        { h: '09:00', lbl: '9 AM (Bell)' },
        { h: '11:00', lbl: '11 AM' },
        { h: '12:00', lbl: '12 PM (Lunch)' },
        { h: '14:00', lbl: '2 PM' },
        { h: '16:00', lbl: '4 PM (Dismiss)' }
      ].map((slot) => {
        const idx = (hourly.time || []).indexOf(`${todayIso}T${slot.h}`);
        if (idx < 0) return '';
        const hDesc = U.WeatherService.describe(hourly.weather_code?.[idx]);
        const hTemp = Math.round(hourly.temperature_2m?.[idx] ?? 0);
        const hRain = Math.round(hourly.precipitation_probability?.[idx] ?? 0);
        return `
          <div class="wx-day-col">
            <span class="wx-day-name">${slot.lbl}</span>
            <span class="wx-day-icon">${hDesc.icon}</span>
            <strong class="wx-day-hi">${hTemp}°F</strong>
            <span class="wx-day-rain">${hRain}% rain</span>
          </div>
        `;
      }).join('');

      const daysHtml = (daily.time || []).slice(0, 5).map((iso, i) => {
        const dt = new Date(`${iso}T12:00:00`);
        const dow = i === 0 ? 'Today' : new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric' }).format(dt);
        const wd = U.WeatherService.describe(daily.weather_code?.[i]);
        const dHi = Math.round(daily.temperature_2m_max?.[i] ?? 0);
        const dLo = Math.round(daily.temperature_2m_min?.[i] ?? 0);
        const dRain = Math.round(daily.precipitation_probability_max?.[i] ?? 0);
        return `
          <div class="wx-day-col">
            <span class="wx-day-name">${dow}</span>
            <span class="wx-day-icon">${wd.icon}</span>
            <strong class="wx-day-hi">${dHi}°</strong>
            <span class="wx-day-lo">${dLo}°</span>
            <span class="wx-day-rain">${dRain}% rain</span>
          </div>
        `;
      }).join('');

      weatherBody.innerHTML = `
        <div class="wx-hero modal">
          <div class="wx-hero-left">
            <span class="wx-big-icon" style="font-size:3rem">${desc.icon}</span>
            <div>
              <div class="wx-big-temp" style="font-size:2.4rem">${temp}°F</div>
              <div class="wx-cond">${U.escapeHtml(desc.label)} · Feels like ${feels}°F</div>
            </div>
          </div>
          <div class="wx-stats">
            <span>High ${hi}°F · Low ${lo}°F</span>
            <span>Rain Chance: ${rainPct}%</span>
            <span>Wind: ${wind} mph</span>
          </div>
        </div>
        <div class="wx-advisory ${desc.rain || rainPct >= 50 ? 'is-rain' : ''}" style="margin:12px 0">
          ${desc.rain || rainPct >= 50
            ? 'Wet Weather Advisory — rain gear recommended; check covered lunch & recess areas.'
            : 'Mild Conditions — great weather for outdoor Husky recess & passing!'}
        </div>
        ${schoolSlots ? `<div class="settings-section"><h3>Today's School-Day Forecast</h3><div class="wx-5day">${schoolSlots}</div></div>` : ''}
        <div class="settings-section"><h3>5-Day SE Portland Forecast</h3><div class="wx-5day">${daysHtml}</div></div>
      `;
    }

    async function openWeatherModal(force = false) {
      weatherDlg.showModal();
      weatherBody.innerHTML = `<div class="muted-text" style="text-align:center;padding:28px">Loading live SE Portland forecast...</div>`;
      const data = await refreshHeaderWeather(force);
      if (data) {
        renderWeatherModal(data);
      } else {
        weatherBody.innerHTML = `<div class="media-dropzone"><strong>Live Weather Unavailable</strong><div class="muted-text">Could not reach Open-Meteo (check internet connection or network policy) and try Refresh.</div></div>`;
      }
    }

    document.getElementById('btn-header-weather').addEventListener('click', () => openWeatherModal(false));
    document.getElementById('btn-weather-refresh').addEventListener('click', () => openWeatherModal(true));
    document.getElementById('btn-weather-spawn').addEventListener('click', () => {
      weatherDlg.close();
      spawnWidget('weather');
    });

    refreshHeaderWeather(false);
    setInterval(() => refreshHeaderWeather(true), 15 * 60 * 1000);

    // Dock collapse toggle
    document.getElementById('btn-toggle-dock').addEventListener('click', () => {
      document.getElementById('widget-dock').classList.toggle('collapsed');
    });

    // Drawer search & click-to-spawn
    document.getElementById('btn-close-drawer').addEventListener('click', closeDrawer);
    widgetSearch.addEventListener('input', () => renderDrawer(widgetSearch.value));
    drawerGrid.addEventListener('click', (e) => {
      const card = e.target.closest('[data-spawn]');
      if (card) spawnWidget(card.dataset.spawn);
    });

    // Close drawer on outside click
    document.addEventListener('pointerdown', (e) => {
      if (!drawer.hidden && !e.target.closest('#all-widgets-drawer, #btn-all-widgets')) {
        closeDrawer();
      }
    });

    // Screen deck quick navigation
    document.getElementById('btn-prev-screen').addEventListener('click', () => {
      state.activeScreenIndex = (state.activeScreenIndex - 1 + state.screens.length) % state.screens.length;
      Store.save();
      renderCurrentScreen();
    });
    document.getElementById('btn-next-screen').addEventListener('click', () => {
      state.activeScreenIndex = (state.activeScreenIndex + 1) % state.screens.length;
      Store.save();
      renderCurrentScreen();
    });
    document.getElementById('btn-add-screen').addEventListener('click', () => {
      state.screens.push({ id: U.uid('scr'), name: `Period ${state.screens.length + 1}`, widgets: [] });
      state.activeScreenIndex = state.screens.length - 1;
      Store.save();
      renderCurrentScreen();
      U.toast(`Created Period ${state.screens.length}!`);
    });

    // Native <dialog> close buttons & backdrop click
    document.querySelectorAll('dialog.app-dialog, dialog.warning-dialog').forEach((dlg) => {
      dlg.addEventListener('click', (e) => {
        if (e.target === dlg || e.target.closest('[data-close-dialog]')) {
          dlg.close();
        }
      });
    });

    // Top-Bar Red Class Warning Screen (Initials Only — No PII)
    const warningDlg = document.getElementById('modal-warning');
    const warningMsgEl = document.getElementById('warning-message-text');
    const warningListEl = document.getElementById('warning-chips-list');
    const warningForm = document.getElementById('warning-log-form');
    const warningInitIn = document.getElementById('warning-initials-input');
    const warningActSel = document.getElementById('warning-action-select');

    function renderWarningLog() {
      if (!Array.isArray(state.warningLog)) state.warningLog = [];
      if (state.warningMessage && warningMsgEl) warningMsgEl.textContent = state.warningMessage;
      if (!state.warningLog.length) {
        warningListEl.innerHTML = `<div class="warning-empty">No student initials recorded. Enter initials above if emails, calls, or referrals need follow-up.</div>`;
        return;
      }
      warningListEl.innerHTML = state.warningLog.map((entry) => `
        <div class="warning-chip" data-wid="${entry.id}">
          <span class="warning-chip-init">${U.escapeHtml(entry.initials)}</span>
          <span class="warning-chip-act">${U.escapeHtml(entry.action)}</span>
          <button type="button" class="warning-chip-del" data-del-warn="${entry.id}" aria-label="Remove">✕</button>
        </div>
      `).join('');
    }

    document.getElementById('btn-warning-screen').addEventListener('click', () => {
      renderWarningLog();
      U.SoundFX.play('alert');
      warningDlg.showModal();
    });

    warningMsgEl.addEventListener('input', () => {
      state.warningMessage = warningMsgEl.textContent.trim();
      Store.save();
    });

    warningForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const parsed = U.parseInitialsOnly(warningInitIn.value);
      if (!parsed.ok) {
        U.toast(parsed.error, 3400);
        warningInitIn.focus();
        return;
      }
      if (!Array.isArray(state.warningLog)) state.warningLog = [];
      state.warningLog.push({
        id: U.uid('wl'),
        initials: parsed.value,
        action: warningActSel.value || 'Email Home'
      });
      warningInitIn.value = '';
      Store.save();
      renderWarningLog();
      U.SoundFX.play('pop');
    });

    warningListEl.addEventListener('click', (e) => {
      const delBtn = e.target.closest('[data-del-warn]');
      if (!delBtn) return;
      state.warningLog = (state.warningLog || []).filter((x) => x.id !== delBtn.dataset.delWarn);
      Store.save();
      renderWarningLog();
    });

    document.getElementById('btn-warning-clear').addEventListener('click', () => {
      state.warningLog = [];
      Store.save();
      renderWarningLog();
    });

    // High School Readiness Checklist Modal (8th Grade Transition)
    const HS_CHECKLIST_SECTIONS = [
      {
        title: 'Time & Responsibility',
        accent: '#1B7D9B',
        icon: 'clock',
        items: [
          { id: 'hs1', label: 'Punctuality', desc: 'Arriving to class on time and seated before the bell.' },
          { id: 'hs2', label: 'Organization', desc: 'Tracking your own assignments, tests, and project deadlines.' },
          { id: 'hs3', label: 'Self-Management', desc: 'Starting homework without needing multiple reminders.' }
        ]
      },
      {
        title: 'Mindset & Focus',
        accent: '#059669',
        icon: 'motMental',
        items: [
          { id: 'hs4', label: 'Sustained Focus', desc: 'Getting right to work and staying focused through class.' },
          { id: 'hs5', label: 'Curiosity', desc: 'Asking thoughtful questions and diving deeper into topics.' },
          { id: 'hs6', label: 'Distraction Control', desc: 'Stashing phones and devices out of sight during instruction.' }
        ]
      },
      {
        title: 'Communication & Growth',
        accent: '#7C3AED',
        icon: 'workSymbols',
        items: [
          { id: 'hs7', label: 'Self-Advocacy', desc: 'Emailing or talking to teachers directly when you need help or miss class.' },
          { id: 'hs8', label: 'Collaboration', desc: 'Working respectfully and productively in team projects.' },
          { id: 'hs9', label: 'Resilience', desc: 'Learning from mistakes and trying new study strategies when challenged.' }
        ]
      }
    ];

    const hsDlg = document.getElementById('modal-hs-checklist');
    const hsGroupsEl = document.getElementById('hs-checklist-groups');
    const hsProgressEl = document.getElementById('hs-progress-pill');
    const hsCalloutEl = document.getElementById('hs-countdown-callout');
    const hsInteractiveView = document.getElementById('hs-interactive-view');
    const hsPosterView = document.getElementById('hs-poster-view');
    const hsTabs = document.getElementById('hs-view-tabs');

    function renderHsChecklist(calloutText) {
      if (!state.hsChecklistChecks || typeof state.hsChecklistChecks !== 'object') {
        state.hsChecklistChecks = {};
      }
      if (calloutText && hsCalloutEl) hsCalloutEl.textContent = calloutText;

      const totalItems = HS_CHECKLIST_SECTIONS.reduce((sum, s) => sum + s.items.length, 0);
      const checkedCount = Object.values(state.hsChecklistChecks).filter(Boolean).length;
      if (hsProgressEl) hsProgressEl.textContent = `${checkedCount} / ${totalItems} Ready`;

      hsGroupsEl.innerHTML = HS_CHECKLIST_SECTIONS.map((sec) => `
        <section class="hs-section-card" style="--hs-accent:${sec.accent}">
          <h3 class="hs-section-title">
            <span class="hs-sec-icon">${U.ICONS[sec.icon] || ''}</span>
            ${U.escapeHtml(sec.title)}
          </h3>
          <div class="hs-items-list">
            ${sec.items.map((it) => {
              const checked = !!state.hsChecklistChecks[it.id];
              return `
                <label class="hs-item-row ${checked ? 'is-checked' : ''}">
                  <input type="checkbox" data-hs-id="${it.id}" ${checked ? 'checked' : ''}>
                  <span><strong>${U.escapeHtml(it.label)}:</strong> ${U.escapeHtml(it.desc)}</span>
                </label>
              `;
            }).join('')}
          </div>
        </section>
      `).join('');
    }

    hsGroupsEl.addEventListener('change', (e) => {
      const id = e.target.dataset?.hsId;
      if (!id) return;
      if (!state.hsChecklistChecks) state.hsChecklistChecks = {};
      state.hsChecklistChecks[id] = e.target.checked;
      if (e.target.checked) U.SoundFX.play('pop');
      Store.save();
      renderHsChecklist();
    });

    document.getElementById('btn-hs-reset').addEventListener('click', () => {
      state.hsChecklistChecks = {};
      Store.save();
      renderHsChecklist();
    });

    hsTabs.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-hs-view]');
      if (!btn) return;
      const view = btn.dataset.hsView;
      hsTabs.querySelectorAll('[data-hs-view]').forEach((b) => b.classList.toggle('active', b === btn));
      hsInteractiveView.hidden = view !== 'interactive';
      hsPosterView.hidden = view !== 'poster';
    });

    window.HosfordApp = Object.assign(window.HosfordApp || {}, {
      openHsChecklist(calloutText) {
        renderHsChecklist(calloutText);
        hsDlg.showModal();
      }
    });

    // Open Modals
    const linksDlg = document.getElementById('modal-hosford-links');
    const linksBody = document.getElementById('hosford-links-modal-body');
    const OFFICIAL_HOSFORD_SITES = [
      {
        id: 'headlines',
        title: 'Hosford Headlines (Student Website)',
        tag: 'Student Facing',
        icon: '📰',
        desc: 'Daily announcements, student news, events & resources',
        url: 'https://sites.google.com/pps.net/hosfordheadlines/home'
      },
      {
        id: 'hosford',
        title: 'Hosford Middle School Website',
        tag: 'Official PPS',
        icon: '🐾',
        desc: 'School calendar, bell schedules, staff directory & family updates',
        url: 'https://hosford.pps.net/'
      },
      {
        id: 'clubs',
        title: 'Hosford Clubs & HEAT (Fall 2026)',
        tag: 'Clubs & Activities',
        icon: '🎯',
        desc: 'After-school HEAT clubs, enrichment sign-ups & schedules',
        url: 'https://www.hosfordptsa.org/heat-fall-2026'
      },
      {
        id: 'shoutouts',
        title: 'Student & Staff Shoutouts',
        tag: 'Recognition',
        icon: '🌟',
        desc: 'Submit or read Hosford student and staff shoutouts',
        url: 'https://docs.google.com/forms/d/e/1FAIpQLSexQu1jYxirXYMCzCct4DdP60KEOGHOWijvVYg_Ceo3nH7B0w/viewform'
      }
    ];
    let activeLinkQrId = '';

    function renderHosfordLinksModal() {
      if (!linksBody) return;
      const qrSite = OFFICIAL_HOSFORD_SITES.find((s) => s.id === activeLinkQrId);
      linksBody.innerHTML = `
        <div class="hlinks-stack">
          ${OFFICIAL_HOSFORD_SITES.map((s) => `
            <div class="hlinks-card">
              <div class="hlinks-card-info">
                <div class="hlinks-card-top">
                  <span class="hlinks-ico" aria-hidden="true">${s.icon}</span>
                  <strong>${U.escapeHtml(s.title)}</strong>
                  <span class="hlinks-tag">${U.escapeHtml(s.tag)}</span>
                </div>
                <div class="hlinks-desc">${U.escapeHtml(s.desc)}</div>
                <div class="hlinks-url">${U.escapeHtml(s.url)}</div>
              </div>
              <div class="hlinks-card-actions">
                <a class="btn-sm primary hlinks-open-btn" href="${U.escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer">Open Site ↗</a>
                <button type="button" class="w-chip ${activeLinkQrId === s.id ? 'active' : ''}" data-hl-qr="${s.id}">${activeLinkQrId === s.id ? 'Hide QR' : 'QR Code'}</button>
              </div>
            </div>
          `).join('')}
        </div>
        ${qrSite ? `
          <div class="hlinks-qr-panel">
            <canvas class="hlinks-qr-canvas" id="hlinks-modal-qr" width="180" height="180" aria-label="QR code for ${U.escapeHtml(qrSite.title)}"></canvas>
            <div>
              <div class="hlinks-qr-title">${U.escapeHtml(qrSite.title)}</div>
              <div class="hlinks-qr-sub">Point a camera or Chromebook to open:</div>
              <div class="hlinks-url">${U.escapeHtml(qrSite.url)}</div>
            </div>
          </div>
        ` : ''}
      `;
      if (qrSite) {
        const cvs = document.getElementById('hlinks-modal-qr');
        if (cvs && U.QRCodeEngine?.renderToCanvas) {
          U.QRCodeEngine.renderToCanvas(cvs, qrSite.url, 175);
        }
      }
    }

    document.getElementById('btn-hosford-links')?.addEventListener('click', () => {
      renderHosfordLinksModal();
      linksDlg?.showModal();
    });

    linksBody?.addEventListener('click', (e) => {
      const qBtn = e.target.closest('[data-hl-qr]');
      if (!qBtn) return;
      activeLinkQrId = activeLinkQrId === qBtn.dataset.hlQr ? '' : qBtn.dataset.hlQr;
      U.SoundFX.play('pop');
      renderHosfordLinksModal();
    });

    document.getElementById('btn-links-spawn')?.addEventListener('click', () => {
      linksDlg?.close();
      spawnWidget('hosfordLinks');
    });

    document.getElementById('btn-rosters').addEventListener('click', openRostersModal);
    document.getElementById('btn-backgrounds').addEventListener('click', () => {
      renderBackgroundsModal();
      document.getElementById('modal-backgrounds').showModal();
    });
    document.getElementById('btn-templates').addEventListener('click', () => {
      renderTemplatesModal();
      document.getElementById('modal-templates').showModal();
    });
    document.getElementById('btn-screens-modal').addEventListener('click', () => {
      renderScreensModal();
      document.getElementById('modal-screens').showModal();
    });
    document.getElementById('btn-help').addEventListener('click', () => {
      applySettings();
      document.getElementById('modal-help').showModal();
    });

    // Quick Save & Clear Current Screen Buttons
    const quickSaveBtn = document.getElementById('btn-quick-save');
    function triggerQuickSave() {
      Store.saveNow();
      U.SoundFX.play('pop');
      const nowStr = U.formatTime(new Date());
      quickSaveBtn.classList.add('just-saved');
      quickSaveBtn.title = `Saved at ${nowStr} (Ctrl/Cmd+S)`;
      setTimeout(() => quickSaveBtn.classList.remove('just-saved'), 1200);
      U.toast(`Saved at ${nowStr} — stored in this browser.`);
    }
    quickSaveBtn.addEventListener('click', triggerQuickSave);

    document.getElementById('btn-quick-clear').addEventListener('click', () => {
      const scr = Store.getCurrentScreen();
      if (!scr.widgets.length) {
        anno.clear();
        U.toast('Screen is already clear.');
        return;
      }
      if (!window.confirm(`Clear all ${scr.widgets.length} widgets from "${scr.name}"? Your other screens and rosters stay saved.`)) {
        return;
      }
      scr.widgets = [];
      anno.clear();
      Store.saveNow();
      renderCurrentScreen();
      U.toast(`Cleared "${scr.name}".`);
    });

    // Fullscreen toggle
    document.getElementById('btn-fullscreen').addEventListener('click', () => {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => U.toast('Fullscreen blocked by browser.'));
      } else {
        document.exitFullscreen?.();
      }
    });

    // Rosters modal actions
    document.getElementById('roster-list-nav').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-rid]');
      if (!btn) return;
      selectedRosterId = btn.dataset.rid;
      renderRostersModal();
    });

    document.getElementById('btn-new-roster').addEventListener('click', () => {
      const nr = { id: U.uid('roster'), name: `Period ${state.rosters.length + 1}`, names: ['Student 1', 'Student 2', 'Student 3'] };
      state.rosters.push(nr);
      selectedRosterId = nr.id;
      Store.save();
      renderRostersModal();
    });

    document.getElementById('btn-save-roster').addEventListener('click', () => {
      const cur = state.rosters.find((r) => r.id === selectedRosterId);
      if (!cur) return;
      cur.name = document.getElementById('roster-name-input').value.trim() || 'Untitled Roster';
      cur.names = document.getElementById('roster-names-textarea').value
        .split('\n').map((s) => s.trim()).filter(Boolean);
      Store.save();
      renderRostersModal();
      renderCurrentScreen(); // refresh open Randomizer / Group Maker widgets
      U.toast(`Saved "${cur.name}" (${cur.names.length} students)`);
    });

    document.getElementById('btn-delete-roster').addEventListener('click', () => {
      if (state.rosters.length <= 1) {
        U.toast('Keep at least one class roster.');
        return;
      }
      state.rosters = state.rosters.filter((r) => r.id !== selectedRosterId);
      selectedRosterId = state.rosters[0].id;
      Store.save();
      renderRostersModal();
      renderCurrentScreen();
    });

    // Backgrounds modal actions
    document.getElementById('surface-selector').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-surface]');
      if (!btn) return;
      state.settings.surface = btn.dataset.surface;
      applySettings();
      renderBackgroundsModal();
      Store.save();
    });

    document.getElementById('bg-presets-grid').addEventListener('click', (e) => {
      const card = e.target.closest('[data-bg-id]');
      if (!card) return;
      state.settings.bg = card.dataset.bgId;
      state.settings.customBgColor = '';
      state.settings.customBgImage = '';
      applySettings();
      renderBackgroundsModal();
      Store.save();
    });

    document.getElementById('bg-solid-picker').addEventListener('input', (e) => {
      state.settings.customBgColor = e.target.value;
      state.settings.customBgImage = '';
      applySettings();
      Store.save();
    });

    document.getElementById('bg-file-input').addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        state.settings.customBgImage = String(reader.result);
        applySettings();
        Store.save();
        U.toast('Custom background applied!');
      };
      reader.readAsDataURL(file);
    });

    document.getElementById('btn-bg-clear-image').addEventListener('click', () => {
      state.settings.customBgImage = '';
      state.settings.customBgColor = '';
      applySettings();
      renderBackgroundsModal();
      Store.save();
    });

    // Templates & Arrange actions
    document.getElementById('btn-auto-tile').addEventListener('click', () => {
      autoTileWidgets();
      document.getElementById('modal-templates').close();
    });
    document.getElementById('btn-cascade-widgets').addEventListener('click', () => {
      cascadeWidgets();
      document.getElementById('modal-templates').close();
    });
    document.getElementById('btn-clear-stage').addEventListener('click', () => {
      Store.getCurrentScreen().widgets = [];
      Store.save();
      renderCurrentScreen();
      document.getElementById('modal-templates').close();
      U.toast('Cleared current screen.');
    });
    document.getElementById('templates-grid').addEventListener('click', (e) => {
      const card = e.target.closest('[data-tpl]');
      if (!card) return;
      const tplId = card.dataset.tpl;
      const scr = Store.getCurrentScreen();
      scr.widgets = Store.createStarterWidgetsForTemplate(tplId);
      const tpl = Store.TEMPLATES.find((t) => t.id === tplId);
      if (tpl) scr.name = tpl.name.replace('Hosford ', '');
      Store.save();
      renderCurrentScreen();
      document.getElementById('modal-templates').close();
      U.toast(`Loaded template: ${tpl?.name || tplId}`);
    });

    // Screens manager actions
    document.getElementById('screens-list').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-sact]');
      if (!btn) return;
      const idx = Number(btn.closest('[data-scr-idx]').dataset.scrIdx);
      const act = btn.dataset.sact;
      if (act === 'open') {
        state.activeScreenIndex = idx;
        Store.save();
        renderCurrentScreen();
        document.getElementById('modal-screens').close();
      } else if (act === 'dup') {
        const copy = JSON.parse(JSON.stringify(state.screens[idx]));
        copy.id = U.uid('scr');
        copy.name = `${copy.name} (Copy)`;
        copy.widgets.forEach((w) => { w.id = U.uid('w'); });
        state.screens.splice(idx + 1, 0, copy);
        state.activeScreenIndex = idx + 1;
        Store.save();
        renderScreensModal();
        renderCurrentScreen();
      } else if (act === 'del' && state.screens.length > 1) {
        state.screens.splice(idx, 1);
        state.activeScreenIndex = Math.max(0, Math.min(state.activeScreenIndex, state.screens.length - 1));
        Store.save();
        renderScreensModal();
        renderCurrentScreen();
      }
    });

    document.getElementById('btn-modal-new-screen').addEventListener('click', () => {
      state.screens.push({ id: U.uid('scr'), name: `Period ${state.screens.length + 1}`, widgets: [] });
      state.activeScreenIndex = state.screens.length - 1;
      Store.save();
      renderScreensModal();
      renderCurrentScreen();
    });

    // Help / Branding / Backup modal actions
    ['opt-school-title', 'opt-spirit-badge', 'opt-core-values'].forEach((id) => {
      document.getElementById(id).addEventListener('input', () => {
        state.settings.schoolTitle = document.getElementById('opt-school-title').value;
        state.settings.spiritBadge = document.getElementById('opt-spirit-badge').value;
        state.settings.coreValues = document.getElementById('opt-core-values').value;
        applySettings();
        Store.save();
      });
    });
    document.getElementById('opt-sound-enabled').addEventListener('change', (e) => {
      state.settings.soundEnabled = e.target.checked;
      applySettings();
      Store.save();
    });
    document.getElementById('opt-compact-header').addEventListener('change', (e) => {
      state.settings.compactHeader = e.target.checked;
      applySettings();
      Store.save();
    });
    document.getElementById('text-scale-selector')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-text-scale]');
      if (!btn) return;
      state.settings.textScale = btn.dataset.textScale;
      applySettings();
      Store.save();
    });

    document.getElementById('btn-export-json').addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `hosford-classroom-display-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      U.toast('Exported Hosford screens backup (.json)');
    });

    document.getElementById('input-import-json').addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result));
          state = Store.importState(parsed);
          applySettings();
          renderCurrentScreen();
          document.getElementById('modal-help').close();
          U.toast('Imported classroom backup!');
        } catch (err) {
          U.toast('Could not import file — invalid JSON backup.');
        }
      };
      reader.readAsText(file);
    });

    document.getElementById('btn-reset-defaults').addEventListener('click', () => {
      if (!window.confirm('Reset all screens and settings to Hosford Middle School defaults?')) return;
      state = Store.resetToDefaults();
      applySettings();
      renderCurrentScreen();
      document.getElementById('modal-help').close();
      U.toast('Restored Hosford defaults!');
    });

    // Global Keyboard Shortcuts (ignored when typing in fields, except Cmd/Ctrl+S)
    document.addEventListener('keydown', (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        triggerQuickSave();
        return;
      }
      const tag = document.activeElement?.tagName;
      const editable = document.activeElement?.isContentEditable;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || editable) {
        if (e.key === 'Escape') document.activeElement.blur();
        return;
      }
      if (e.key === 'Escape') {
        if (anno.isActive()) anno.close();
        if (!drawer.hidden) closeDrawer();
      } else if (e.key.toLowerCase() === 'a' && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        anno.toggle();
      } else if (e.key.toLowerCase() === 'w' && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        toggleDrawer();
      } else if (e.key.toLowerCase() === 'f' && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        document.getElementById('btn-fullscreen').click();
      }
    });
  }

  // ========================================================================
  // Boot
  // ========================================================================
  function init() {
    state = Store.load();
    applySettings();
    updateHeaderClock();
    setInterval(updateHeaderClock, 1000);
    renderDock();
    const anno = setupAnnotationLayer();
    wireEvents(anno);
    renderCurrentScreen();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
