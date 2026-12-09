/* ==========================================================================
   Hosford Middle School — Custom Teacher Tools (7)
   Teacher Mode Meter, Fact of the Day, Brain Break, Quick Rules Reminder,
   On-Task Data & Chart, School Days Left (Quarter/Year), Husky Bucks
   ========================================================================== */

window.HosfordWidgets = window.HosfordWidgets || {};

(function (W, U) {
  'use strict';

  // ---- Shared YouTube IFrame Volume Control (Focus Music & Clean Up Rap) ----
  function appendYtApiParams(rawUrl) {
    if (!rawUrl) return '';
    try {
      const u = new URL(rawUrl);
      u.searchParams.set('enablejsapi', '1');
      if (window.location && /^https?:$/i.test(window.location.protocol) && window.location.origin && window.location.origin !== 'null') {
        u.searchParams.set('origin', window.location.origin);
      }
      return u.toString();
    } catch (_) {
      const sep = rawUrl.includes('?') ? '&' : '?';
      return `${rawUrl}${sep}enablejsapi=1`;
    }
  }

  function ytVolumeIcon(volume, muted) {
    const v = muted ? 0 : Math.max(0, Math.min(100, Number(volume) || 0));
    if (v === 0) return '🔇';
    if (v <= 33) return '🔈';
    if (v <= 69) return '🔉';
    return '🔊';
  }

  function postYtCmd(iframe, func, args) {
    if (!iframe || !iframe.contentWindow) return;
    try {
      iframe.contentWindow.postMessage(JSON.stringify({
        event: 'command',
        func,
        args: Array.isArray(args) ? args : []
      }), '*');
    } catch (_) {}
  }

  function applyYtVolume(iframe, volume, muted) {
    if (!iframe || !iframe.contentWindow) return;
    const v = Math.max(0, Math.min(100, Math.round(Number(volume) || 0)));
    if (muted || v === 0) {
      postYtCmd(iframe, 'setVolume', [0]);
      postYtCmd(iframe, 'mute', []);
    } else {
      postYtCmd(iframe, 'unMute', []);
      postYtCmd(iframe, 'setVolume', [v]);
    }
  }

  function createYtVolumeController(ctx) {
    let timers = [];
    let msgHandler = null;

    function detach() {
      timers.forEach((id) => clearTimeout(id));
      timers = [];
      if (msgHandler) {
        window.removeEventListener('message', msgHandler);
        msgHandler = null;
      }
    }

    if (ctx && typeof ctx.onCleanup === 'function') {
      ctx.onCleanup(detach);
    }

    function clampVol(val, fallback) {
      const n = val === undefined || val === null || val === '' ? fallback : Number(val);
      return Number.isFinite(n) ? Math.max(0, Math.min(100, Math.round(n))) : fallback;
    }

    function renderBar(d, label) {
      const vol = clampVol(d.volume, 70);
      const effective = d.muted ? 0 : vol;
      return `
        <div class="yt-vol-bar" data-el="ytVolBar" role="group" aria-label="${U.escapeHtml(label || 'Music volume')}">
          <button type="button" class="yt-vol-mute" data-el="ytVolMute" title="${effective === 0 ? 'Unmute' : 'Mute'}" aria-label="${effective === 0 ? 'Unmute' : 'Mute'}" aria-pressed="${effective === 0 ? 'true' : 'false'}">${ytVolumeIcon(vol, d.muted)}</button>
          <input type="range" class="yt-vol-slider" data-el="ytVolSlider" min="0" max="100" step="1" value="${effective}" style="--vol-pct:${effective}%" aria-label="${U.escapeHtml(label || 'Music volume')}">
          <span class="yt-vol-pct" data-el="ytVolPct">${effective === 0 ? 'Muted' : effective + '%'}</span>
        </div>
      `;
    }

    function attach(body, iframe, d, saveFn, fallbackVol) {
      detach();
      const slider = body.querySelector('[data-el="ytVolSlider"]');
      const muteBtn = body.querySelector('[data-el="ytVolMute"]');
      const pctEl = body.querySelector('[data-el="ytVolPct"]');

      function syncUi() {
        const vol = clampVol(d.volume, fallbackVol || 65);
        d.volume = vol;
        const effective = d.muted ? 0 : vol;
        if (slider) {
          slider.value = String(effective);
          slider.style.setProperty('--vol-pct', `${effective}%`);
        }
        if (muteBtn) {
          muteBtn.textContent = ytVolumeIcon(vol, d.muted);
          muteBtn.title = effective === 0 ? 'Unmute' : 'Mute';
          muteBtn.setAttribute('aria-label', effective === 0 ? 'Unmute' : 'Mute');
          muteBtn.setAttribute('aria-pressed', effective === 0 ? 'true' : 'false');
        }
        if (pctEl) {
          pctEl.textContent = effective === 0 ? 'Muted' : `${effective}%`;
        }
      }

      if (slider) {
        slider.addEventListener('input', () => {
          const v = Math.max(0, Math.min(100, Math.round(Number(slider.value) || 0)));
          d.volume = v;
          d.muted = v === 0;
          if (v > 0) d.lastVolume = v;
          syncUi();
          applyYtVolume(iframe, d.volume, d.muted);
          if (saveFn) saveFn();
        });
      }

      if (muteBtn) {
        muteBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          if (d.muted || d.volume === 0) {
            d.muted = false;
            if (!d.volume) d.volume = d.lastVolume > 0 ? d.lastVolume : (fallbackVol || 65);
          } else {
            d.lastVolume = d.volume;
            d.muted = true;
          }
          syncUi();
          applyYtVolume(iframe, d.volume, d.muted);
          if (saveFn) saveFn();
        });
      }

      if (iframe) {
        const pushSync = () => {
          try {
            iframe.contentWindow?.postMessage(JSON.stringify({ event: 'listening' }), '*');
          } catch (_) {}
          applyYtVolume(iframe, d.volume, d.muted);
        };

        iframe.addEventListener('load', () => {
          pushSync();
          timers.push(setTimeout(pushSync, 350));
          timers.push(setTimeout(pushSync, 950));
          timers.push(setTimeout(pushSync, 1800));
        });

        msgHandler = (e) => {
          if (!iframe || e.source !== iframe.contentWindow) return;
          let payload = e.data;
          if (typeof payload === 'string') {
            try { payload = JSON.parse(payload); } catch (_) { return; }
          }
          if (payload && (payload.event === 'onReady' || payload.event === 'initialDelivery')) {
            applyYtVolume(iframe, d.volume, d.muted);
          }
        };
        window.addEventListener('message', msgHandler);
      }

      syncUi();
    }

    return { renderBar, attach, detach };
  }

  // ------------------------------------------------------------------------
  // 26. TEACHER MODE METER (Rate Current Mood + Why + Action)
  // ------------------------------------------------------------------------
  W.teacherMood = function (body, widget, ctx) {
    const LEVELS = [
      {
        id: 'thrilled',
        label: 'Thrilled',
        color: '#059669',
        bg: 'rgba(5, 150, 105, 0.12)',
        whyPresets: [
          'Class is focused, kind, and crushing today’s learning!',
          'Outstanding Friendship, Learning & Commitment!',
          'Smooth transitions and 100% effort from everyone.'
        ],
        actionPresets: [
          'Husky Bucks & positive emails home incoming!',
          'Earned extra free-choice / music time!',
          'Shout-out to the whole pack!'
        ]
      },
      {
        id: 'happy',
        label: 'Happy',
        color: '#1B7D9B',
        bg: 'rgba(27, 125, 155, 0.12)',
        whyPresets: [
          'Students are on task and working respectfully.',
          'Great teamwork and listening during directions.',
          'Ready in seats at the bell with devices away.'
        ],
        actionPresets: [
          'Keep it up for Husky Bucks today!',
          'Smooth sailing — stay on track for partner choice.',
          'Positive check-ins and praise all period.'
        ]
      },
      {
        id: 'neutral',
        label: 'Checking In',
        color: '#64748B',
        bg: 'rgba(100, 116, 139, 0.12)',
        whyPresets: [
          'Energy is starting to drift — time to refocus.',
          'A few reminders needed to get back on task.',
          'Transitions took a little longer than expected.'
        ],
        actionPresets: [
          'Quick 30-second reset, then back to work.',
          'Let’s check our voice level and work symbols.',
          'Show Commitment to move the meter back up!'
        ]
      },
      {
        id: 'concerned',
        label: 'Concerned',
        color: '#D97706',
        bg: 'rgba(217, 119, 6, 0.13)',
        whyPresets: [
          'Too many side conversations while others are speaking.',
          'Multiple students off task or distracted by devices.',
          'Not following class expectations after reminders.'
        ],
        actionPresets: [
          'Seat changes or independent silent work incoming.',
          'Loss of partner choice if focus doesn’t improve.',
          'Devices will be held until end of period.'
        ]
      },
      {
        id: 'unhappy',
        label: 'Unhappy',
        color: '#DC2626',
        bg: 'rgba(220, 38, 38, 0.12)',
        whyPresets: [
          'Students are off task and not following directions.',
          'Talking over others and disrupting learning.',
          'Disrespectful behavior or repeated device issues.'
        ],
        actionPresets: [
          'Thinking of sending emails home & loss of privileges incoming.',
          'Silent independent work — privileges paused.',
          'Parent/guardian contacts & restorative check-ins.'
        ]
      }
    ];

    const d = widget.data = Object.assign({
      levelId: 'happy',
      why: 'Students are on task and working respectfully.',
      action: 'Keep it up for Husky Bucks today!'
    }, widget.data);

    function render() {
      const idx = Math.max(0, LEVELS.findIndex((l) => l.id === d.levelId));
      const cur = LEVELS[idx];

      body.innerHTML = `
        <div class="mood-meter-bar" role="radiogroup" aria-label="Teacher Mode Level">
          ${LEVELS.map((lv) => `
            <button type="button" class="mood-step ${lv.id === cur.id ? 'active' : ''}"
              data-mood="${lv.id}" style="--m-color:${lv.color}"
              role="radio" aria-checked="${lv.id === cur.id}">
              <span class="mood-dot"></span>
              <span>${lv.label}</span>
            </button>
          `).join('')}
        </div>

        <div class="mood-status-card" style="--m-color:${cur.color};--m-bg:${cur.bg}">
          <div class="mood-status-head">
            <span class="mood-pill">${cur.label}</span>
            <span class="muted-text" style="font-size:0.74rem">Click any level above to update live</span>
          </div>

          <label class="field-label" style="margin-top:8px">Why I'm Feeling This Way</label>
          <input type="text" class="text-input mood-input" data-el="whyIn" value="${U.escapeHtml(d.why)}" placeholder="Explain why...">
          <div class="mood-presets">
            ${cur.whyPresets.map((p) => `<button type="button" class="w-chip" data-why="${U.escapeHtml(p)}">${U.escapeHtml(p)}</button>`).join('')}
          </div>

          <label class="field-label" style="margin-top:9px">Next Action / Coming Up</label>
          <input type="text" class="text-input mood-input" data-el="actIn" value="${U.escapeHtml(d.action)}" placeholder="e.g., Husky Bucks, emails home, loss of privileges...">
          <div class="mood-presets">
            ${cur.actionPresets.map((p) => `<button type="button" class="w-chip" data-action="${U.escapeHtml(p)}">${U.escapeHtml(p)}</button>`).join('')}
          </div>
        </div>
      `;

      body.querySelector('[data-el="whyIn"]').addEventListener('input', (e) => {
        d.why = e.target.value;
        ctx.save();
      });
      body.querySelector('[data-el="actIn"]').addEventListener('input', (e) => {
        d.action = e.target.value;
        ctx.save();
      });
    }

    body.addEventListener('click', (e) => {
      const mBtn = e.target.closest('[data-mood]');
      if (mBtn) {
        const lv = LEVELS.find((l) => l.id === mBtn.dataset.mood);
        if (lv) {
          d.levelId = lv.id;
          d.why = lv.whyPresets[0];
          d.action = lv.actionPresets[0];
          U.SoundFX.play('pop');
          ctx.save();
          render();
        }
        return;
      }
      const wBtn = e.target.closest('[data-why]');
      if (wBtn) {
        d.why = wBtn.dataset.why;
        ctx.save();
        render();
        return;
      }
      const aBtn = e.target.closest('[data-action]');
      if (aBtn) {
        d.action = aBtn.dataset.action;
        ctx.save();
        render();
      }
    });

    render();
  };

  // ------------------------------------------------------------------------
  // 27. FACT OF THE DAY (Curated Middle-School Facts + Custom Facts)
  // ------------------------------------------------------------------------
  const BUILTIN_FACTS = [
    { cat: 'Pacific Northwest', text: 'Oregon’s Crater Lake is the deepest lake in the United States at 1,949 feet deep—formed nearly 7,700 years ago when Mount Mazama erupted.' },
    { cat: 'Animals', text: 'Octopuses have three hearts, nine brains (one central brain plus one in each arm), and blue copper-based blood.' },
    { cat: 'Space', text: 'A single day on Venus (one full rotation) is longer than an entire year on Venus (one orbit around the Sun).' },
    { cat: 'Science', text: 'Bananas are naturally slightly radioactive because they contain potassium-40—though you would need to eat millions at once to notice!' },
    { cat: 'Pacific Northwest', text: 'Portland is home to Mill Ends Park, the smallest official park in the world—a circle just 2 feet across.' },
    { cat: 'Nature', text: 'Honey never spoils. Archaeologists have discovered pots of 3,000-year-old honey in Egyptian tombs that are still completely edible.' },
    { cat: 'Space', text: 'Neutron stars are so dense that a single teaspoon of neutron star material would weigh roughly 6 billion tons on Earth.' },
    { cat: 'Animals', text: 'Siberian Huskies can change their metabolism while running long distances, allowing them to run for hours without fatiguing like humans.' },
    { cat: 'Science', text: 'Lightning strikes Earth roughly 100 times every single second—about 8 million times every day.' },
    { cat: 'Math', text: 'If you shuffle a standard deck of 52 playing cards thoroughly, the exact order you get has almost certainly never existed before in human history.' },
    { cat: 'Earth', text: 'More than 80% of Earth’s ocean remains unmapped, unobserved, and unexplored.' },
    { cat: 'Animals', text: 'Sea otters hold hands while sleeping on their backs so they do not drift apart in the Pacific current.' },
    { cat: 'History', text: 'Oxford University is older than the Aztec Empire—teaching began at Oxford around 1096, over 300 years before Tenochtitlan was founded.' },
    { cat: 'Science', text: 'Hot water can sometimes freeze faster than cold water under certain conditions, a phenomenon known as the Mpemba effect.' },
    { cat: 'Space', text: 'Footprints left by Apollo astronauts on the Moon could last millions of years because there is no wind or rain to erode them.' },
    { cat: 'Nature', text: 'The largest living organism on Earth is in Oregon! A giant honey fungus in the Malheur National Forest spans over 2,385 acres underground.' },
    { cat: 'Human Body', text: 'Your brain uses about 20% of your body’s total energy even though it makes up only around 2% of your body weight.' },
    { cat: 'Animals', text: 'Crows can recognize individual human faces, remember them for years, and even warn other crows about unfriendly people.' },
    { cat: 'Science', text: 'Sound travels about four times faster through water than through air—and nearly fifteen times faster through steel.' },
    { cat: 'Math', text: 'The word "hundred" comes from the Old Norse word "hundrath," which originally meant 120, not 100.' },
    { cat: 'Earth', text: 'Mount Everest grows about 4 millimeters taller each year because tectonic plates continue pushing the Himalayas upward.' },
    { cat: 'Nature', text: 'Trees in a forest communicate and share nutrients underground through vast networks of fungi often called the "Wood Wide Web."' },
    { cat: 'Animals', text: 'A group of flamingos is called a "flamboyance," and a group of owls is called a "parliament."' },
    { cat: 'Space', text: 'There are more trees on Earth (about 3 trillion) than stars in the Milky Way galaxy (about 100–400 billion).' },
    { cat: 'Science', text: 'Glass is neither a typical solid nor a slow-flowing liquid—it is an amorphous solid whose molecules are locked in a disordered pattern.' },
    { cat: 'Pacific Northwest', text: 'The Willamette River is one of the few major rivers in North America that flows north.' },
    { cat: 'Animals', text: 'Hummingbirds are the only birds capable of flying steadily backward—and their wings can beat up to 80 times per second.' },
    { cat: 'History', text: 'Ancient Romans used crushed volcanic ash mixed with seawater to make concrete that actually gets stronger over thousands of years.' },
    { cat: 'Math', text: 'Zero is the only number in English that cannot be represented in Roman numerals.' },
    { cat: 'Science', text: 'Sharks existed on Earth roughly 400 million years ago—making them older than both trees and Saturn’s rings.' }
  ];

  W.factOfDay = function (body, widget, ctx) {
    const todaySeed = Math.floor(Date.now() / 86400000);
    const d = widget.data = Object.assign({
      offset: 0,
      customFacts: []
    }, widget.data);

    function allFacts() {
      return [...d.customFacts, ...BUILTIN_FACTS];
    }

    function render() {
      const pool = allFacts();
      const idx = ((todaySeed + d.offset) % pool.length + pool.length) % pool.length;
      const fact = pool[idx];

      body.innerHTML = `
        <div class="fact-card">
          <div class="fact-meta">
            <span class="fact-cat">${U.escapeHtml(fact.cat)}</span>
            <span class="muted-text">#${idx + 1} of ${pool.length}</span>
          </div>
          <p class="fact-text">${U.escapeHtml(fact.text)}</p>
        </div>
        <div class="btn-row" style="justify-content:space-between;margin-top:10px;flex-wrap:wrap">
          <div class="btn-row" style="gap:5px">
            <button type="button" class="btn-sm" data-act="prev">Prev</button>
            <button type="button" class="btn-sm" data-act="next">Next</button>
            <button type="button" class="btn-sm primary" data-act="rand">Random Fact</button>
          </div>
          <button type="button" class="w-chip" data-act="add">+ Add Fact</button>
        </div>
      `;
    }

    body.addEventListener('click', (e) => {
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (!act) return;
      const len = allFacts().length;
      if (act === 'prev') { d.offset--; ctx.save(); render(); }
      else if (act === 'next') { d.offset++; ctx.save(); render(); }
      else if (act === 'rand') {
        d.offset = Math.floor(Math.random() * len);
        U.SoundFX.play('pop');
        ctx.save();
        render();
      } else if (act === 'add') {
        const text = window.prompt('Enter a custom Fact of the Day for your class:');
        if (text && text.trim()) {
          const cat = window.prompt('Category (e.g., Science, History, Hosford):', 'Teacher Fact') || 'Teacher Fact';
          d.customFacts.unshift({ cat: cat.trim(), text: text.trim() });
          d.offset = -(todaySeed % allFacts().length);
          ctx.save();
          render();
          U.toast('Added custom Fact of the Day!');
        }
      }
    });

    render();
  };

  // ------------------------------------------------------------------------
  // 28. BRAIN BREAK (Quick Curated Videos + Offline Guided Breathing/Stretch)
  // ------------------------------------------------------------------------
  const BRAIN_BREAK_VIDEOS = [
    { id: 'bb1', title: '2-Minute Box Breathing Reset', dur: '2 min', tag: 'Calm Focus', url: 'https://www.youtube-nocookie.com/embed/tEmt1Znux58' },
    { id: 'bb2', title: '3-Minute Desk Stretch & Shakeout', dur: '3 min', tag: 'Movement', url: 'https://www.youtube-nocookie.com/embed/6fnLKyRJsrs' },
    { id: 'bb3', title: 'Would You Rather — Quick Move', dur: '3 min', tag: 'Energizer', url: 'https://www.youtube-nocookie.com/embed/7L0P1E1hY2c' },
    { id: 'bb4', title: '2-Minute Mindful Reset', dur: '2 min', tag: 'Mindfulness', url: 'https://www.youtube-nocookie.com/embed/inpok4MKVLM' },
    { id: 'bb5', title: 'Quick Coordination Brain Gym', dur: '2 min', tag: 'Challenge', url: 'https://www.youtube-nocookie.com/embed/O5ChXC-rHLE' }
  ];

  W.brainBreak = function (body, widget, ctx) {
    const d = widget.data = Object.assign({
      mode: 'video', // 'video' | 'guided'
      activeId: BRAIN_BREAK_VIDEOS[0].id,
      customUrl: '',
      customTitle: ''
    }, widget.data);

    let guideIv = null;
    let guideSec = 0;

    function parseYouTube(raw) {
      const clean = U.safeUrl(raw);
      if (!clean) return '';
      try {
        const u = new URL(clean);
        if (u.hostname.includes('youtu.be')) {
          const id = u.pathname.slice(1).split('/')[0];
          return id ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}` : '';
        }
        if (u.hostname.includes('youtube.com')) {
          const id = u.searchParams.get('v') || u.pathname.split('/')[2];
          return id ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}` : '';
        }
      } catch (_) {}
      return clean;
    }

    function stopGuide() {
      clearInterval(guideIv);
      guideIv = null;
    }

    function render() {
      stopGuide();
      const curVid = BRAIN_BREAK_VIDEOS.find((v) => v.id === d.activeId) || BRAIN_BREAK_VIDEOS[0];
      const activeEmbed = d.customUrl ? parseYouTube(d.customUrl) : curVid.url;

      body.innerHTML = `
        <div class="w-toolbar" style="justify-content:space-between">
          <div class="btn-row" style="gap:4px">
            <button type="button" class="w-chip ${d.mode === 'video' ? 'active' : ''}" data-mode="video">Video Break</button>
            <button type="button" class="w-chip ${d.mode === 'guided' ? 'active' : ''}" data-mode="guided">Offline Breathe</button>
          </div>
          <button type="button" class="btn-sm primary" data-act="random">Random Break</button>
        </div>

        ${d.mode === 'video' ? `
          <div class="w-pill-row" style="justify-content:flex-start;margin-bottom:8px">
            ${BRAIN_BREAK_VIDEOS.map((v) => `
              <button type="button" class="w-chip ${!d.customUrl && d.activeId === v.id ? 'active' : ''}" data-vid="${v.id}" title="${U.escapeHtml(v.title)}">
                ${U.escapeHtml(v.tag)} (${v.dur})
              </button>
            `).join('')}
          </div>
          <iframe class="media-frame" src="${U.escapeHtml(activeEmbed)}" title="${U.escapeHtml(d.customTitle || curVid.title)}"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>
          <div style="display:flex;gap:5px;margin-top:8px">
            <input type="url" class="text-input" data-el="urlIn" placeholder="Or paste any YouTube brain break link..." value="${U.escapeHtml(d.customUrl)}" style="padding:5px 8px;font-size:0.78rem">
            <button type="button" class="btn-sm" data-act="loadCustom">Play</button>
          </div>
        ` : `
          <div class="breathe-stage">
            <div class="breathe-circle" data-el="bCircle">
              <span data-el="bPhase">Inhale</span>
              <strong data-el="bCount">4</strong>
            </div>
            <p class="muted-text" style="margin:10px 0 6px;text-align:center">Box Breathing Reset · 4s Inhale · 4s Hold · 4s Exhale · 4s Hold</p>
            <button type="button" class="btn-sm primary" data-act="startBreathe">Start 1-Minute Reset</button>
          </div>
        `}
      `;
    }

    body.addEventListener('click', (e) => {
      const mBtn = e.target.closest('[data-mode]');
      if (mBtn) {
        d.mode = mBtn.dataset.mode;
        ctx.save();
        render();
        return;
      }
      const vBtn = e.target.closest('[data-vid]');
      if (vBtn) {
        d.activeId = vBtn.dataset.vid;
        d.customUrl = '';
        d.mode = 'video';
        ctx.save();
        render();
        return;
      }
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (act === 'random') {
        const pick = BRAIN_BREAK_VIDEOS[Math.floor(Math.random() * BRAIN_BREAK_VIDEOS.length)];
        d.activeId = pick.id;
        d.customUrl = '';
        d.mode = 'video';
        U.SoundFX.play('pop');
        ctx.save();
        render();
      } else if (act === 'loadCustom') {
        const raw = body.querySelector('[data-el="urlIn"]').value.trim();
        if (!parseYouTube(raw)) { U.toast('Paste a valid YouTube link.'); return; }
        d.customUrl = raw;
        d.customTitle = 'Custom Brain Break';
        ctx.save();
        render();
      } else if (act === 'startBreathe') {
        stopGuide();
        guideSec = 0;
        const circle = body.querySelector('[data-el="bCircle"]');
        const phaseEl = body.querySelector('[data-el="bPhase"]');
        const countEl = body.querySelector('[data-el="bCount"]');
        const phases = ['Inhale', 'Hold', 'Exhale', 'Hold'];
        const step = () => {
          if (guideSec >= 64) {
            stopGuide();
            phaseEl.textContent = 'Ready!';
            countEl.textContent = '✓';
            circle.classList.remove('expand');
            U.SoundFX.play('chime');
            return;
          }
          const pIdx = Math.floor((guideSec % 16) / 4);
          const rem = 4 - (guideSec % 4);
          phaseEl.textContent = phases[pIdx];
          countEl.textContent = String(rem);
          circle.classList.toggle('expand', pIdx === 0 || pIdx === 1);
          guideSec++;
        };
        step();
        guideIv = setInterval(step, 1000);
      }
    });

    render();
    ctx.onCleanup(() => stopGuide());
  };

  // ------------------------------------------------------------------------
  // 29. QUICK RULES REMINDER (Hosford School Rules Checklist + Notes)
  // ------------------------------------------------------------------------
  W.rulesReminder = function (body, widget, ctx) {
    const d = widget.data = Object.assign({
      spotlightId: '',
      notes: '',
      rules: [
        { id: 'r1', text: 'Electronic devices off and away', checked: false },
        { id: 'r2', text: 'In seat at start of class and ready to learn', checked: false },
        { id: 'r3', text: 'No bathroom passes during first or last 10 minutes', checked: false },
        { id: 'r4', text: 'No backpacks at desks — keep aisles clear', checked: false },
        { id: 'r5', text: 'Be respectful (Friendship · Learning · Commitment)', checked: false },
        { id: 'r6', text: 'No talking over others — one voice at a time', checked: false }
      ]
    }, widget.data);

    function render() {
      const metCount = d.rules.filter((r) => r.checked).length;
      const spot = d.rules.find((r) => r.id === d.spotlightId);

      body.innerHTML = `
        <div class="w-toolbar" style="justify-content:space-between">
          <span class="rules-score-pill">${metCount} / ${d.rules.length} Met</span>
          <div class="btn-row" style="gap:5px">
            <button type="button" class="w-chip" data-act="resetChecks">Reset Checks</button>
            <button type="button" class="w-chip" data-act="addRule">+ Rule</button>
          </div>
        </div>
        ${spot ? `
          <div class="rule-spotlight">
            <div style="font-size:0.68rem;text-transform:uppercase;letter-spacing:0.08em;opacity:0.85;font-weight:800">Active Reminder</div>
            <div style="font-size:1.05rem;font-weight:800;margin-top:2px">${U.escapeHtml(spot.text)}</div>
            <button type="button" class="w-btn" data-act="clearSpot" style="position:absolute;top:6px;right:6px;color:#FFF" title="Clear spotlight">${U.ICONS.close}</button>
          </div>
        ` : ''}
        <div class="rules-list">
          ${d.rules.map((r) => `
            <div class="rule-row ${r.checked ? 'is-checked' : ''} ${r.id === d.spotlightId ? 'is-spot' : ''}" data-rid="${r.id}">
              <input type="checkbox" ${r.checked ? 'checked' : ''} data-act="chk" aria-label="Check off rule">
              <span class="rule-text">${U.escapeHtml(r.text)}</span>
              <button type="button" class="w-btn" data-act="spot" title="Spotlight this rule on board" aria-label="Spotlight rule">${U.ICONS.bulb}</button>
              <button type="button" class="w-btn" data-act="del" title="Remove rule" aria-label="Remove rule">${U.ICONS.close}</button>
            </div>
          `).join('')}
        </div>
        <div style="margin-top:8px;padding-top:8px;border-top:1px solid var(--widget-border)">
          <label class="field-label" style="margin:0 0 4px">Class Reminder Notes</label>
          <textarea class="text-area" rows="2" data-el="notesIn" placeholder="Add period-specific reminders or notes..." style="font-size:0.8rem;padding:6px 8px">${U.escapeHtml(d.notes)}</textarea>
        </div>
      `;

      body.querySelector('[data-el="notesIn"]').addEventListener('input', (e) => {
        d.notes = e.target.value;
        ctx.save();
      });
    }

    body.addEventListener('click', (e) => {
      const row = e.target.closest('[data-rid]');
      if (e.target.closest('[data-act="resetChecks"]')) {
        d.rules.forEach((r) => { r.checked = false; });
        d.spotlightId = '';
        ctx.save();
        render();
        return;
      }
      if (e.target.closest('[data-act="clearSpot"]')) {
        d.spotlightId = '';
        ctx.save();
        render();
        return;
      }
      if (e.target.closest('[data-act="addRule"]')) {
        const text = window.prompt('Add a classroom rule or expectation:');
        if (text && text.trim()) {
          d.rules.push({ id: U.uid('r'), text: text.trim(), checked: false });
          ctx.save();
          render();
        }
        return;
      }
      if (!row) return;
      const r = d.rules.find((item) => item.id === row.dataset.rid);
      if (!r) return;
      if (e.target.matches('[data-act="chk"]')) {
        r.checked = e.target.checked;
        if (r.checked) U.SoundFX.play('pop');
        ctx.save();
        render();
      } else if (e.target.closest('[data-act="spot"]')) {
        d.spotlightId = d.spotlightId === r.id ? '' : r.id;
        ctx.save();
        render();
      } else if (e.target.closest('[data-act="del"]')) {
        d.rules = d.rules.filter((item) => item.id !== r.id);
        if (d.spotlightId === r.id) d.spotlightId = '';
        ctx.save();
        render();
      }
    });

    render();
  };

  // ------------------------------------------------------------------------
  // 30. ON-TASK DATA GATHERING & CHART TOOL
  // ------------------------------------------------------------------------
  W.onTaskTracker = function (body, widget, ctx) {
    const d = widget.data = Object.assign({
      totalStudents: 28,
      segments: [
        { id: U.uid('seg'), name: 'Warm-Up', onTask: 25, total: 28 },
        { id: U.uid('seg'), name: 'Mini-Lesson', onTask: 26, total: 28 },
        { id: U.uid('seg'), name: 'Partner Work', onTask: 23, total: 28 }
      ]
    }, widget.data);

    function barColor(pct) {
      if (pct >= 85) return '#059669';
      if (pct >= 70) return '#1B7D9B';
      if (pct >= 55) return '#D97706';
      return '#DC2626';
    }

    function renderChartSvg() {
      if (!d.segments.length) {
        return `<div class="muted-text" style="text-align:center;padding:28px 0">Log a lesson segment below to graph on-task data.</div>`;
      }
      const w = 420;
      const h = 155;
      const padL = 32;
      const padR = 12;
      const padT = 18;
      const padB = 30;
      const plotW = w - padL - padR;
      const plotH = h - padT - padB;
      const slot = plotW / d.segments.length;
      const barW = Math.min(44, Math.max(16, slot * 0.56));
      const y80 = padT + plotH * 0.2;

      const bars = d.segments.map((seg, i) => {
        const pct = seg.total > 0 ? Math.min(100, Math.round((seg.onTask / seg.total) * 100)) : 0;
        const bh = (pct / 100) * plotH;
        const x = padL + i * slot + (slot - barW) / 2;
        const y = padT + plotH - bh;
        const shortLabel = seg.name.length > 11 ? seg.name.slice(0, 10) + '…' : seg.name;
        return `
          <g>
            <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(2, bh).toFixed(1)}" rx="5" fill="${barColor(pct)}"/>
            <text x="${(x + barW / 2).toFixed(1)}" y="${Math.max(11, y - 5).toFixed(1)}" text-anchor="middle" font-size="10" font-weight="800" fill="currentColor">${pct}%</text>
            <text x="${(x + barW / 2).toFixed(1)}" y="${(h - 10).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="600" fill="var(--widget-muted)">${U.escapeHtml(shortLabel)}</text>
          </g>
        `;
      }).join('');

      return `
        <svg viewBox="0 0 ${w} ${h}" class="ontask-svg" aria-label="On-task percentage by lesson segment">
          <line x1="${padL}" y1="${padT + plotH}" x2="${w - padR}" y2="${padT + plotH}" stroke="var(--widget-border)" stroke-width="1.2"/>
          <line x1="${padL}" y1="${y80}" x2="${w - padR}" y2="${y80}" stroke="var(--brand)" stroke-dasharray="4 3" stroke-width="1" opacity="0.6"/>
          <text x="${padL - 5}" y="${y80 + 3}" text-anchor="end" font-size="8.5" fill="var(--brand)" font-weight="700">80%</text>
          <text x="${padL - 5}" y="${padT + 4}" text-anchor="end" font-size="8.5" fill="var(--widget-muted)">100</text>
          <text x="${padL - 5}" y="${padT + plotH + 3}" text-anchor="end" font-size="8.5" fill="var(--widget-muted)">0</text>
          ${bars}
        </svg>
      `;
    }

    function render() {
      const avg = d.segments.length
        ? Math.round(d.segments.reduce((s, x) => s + (x.total > 0 ? (x.onTask / x.total) * 100 : 0), 0) / d.segments.length)
        : 0;

      body.innerHTML = `
        <div class="w-toolbar" style="justify-content:space-between">
          <label style="display:inline-flex;align-items:center;gap:6px;font-size:0.78rem;font-weight:700">
            Class Size:
            <input type="number" class="timer-num" data-el="totalIn" min="1" max="100" value="${d.totalStudents}" style="width:52px">
          </label>
          <div class="btn-row" style="gap:6px">
            <span class="rules-score-pill">Avg: ${avg}% On-Task</span>
            <button type="button" class="w-chip" data-act="csv">CSV</button>
            <button type="button" class="w-chip" data-act="clear">Clear</button>
          </div>
        </div>

        <div class="ontask-chart-box">${renderChartSvg()}</div>

        <form data-el="logForm" class="ontask-form">
          <input type="text" class="text-input" data-el="segName" placeholder="Segment (e.g., Independent Work)" style="flex:1;padding:6px 9px;font-size:0.8rem">
          <input type="number" class="timer-num" data-el="onTaskIn" min="0" max="${d.totalStudents}" value="${Math.max(0, d.totalStudents - 2)}" title="Students on task" aria-label="Students on task">
          <span class="muted-text" style="font-size:0.78rem">/ ${d.totalStudents}</span>
          <button type="submit" class="btn-sm primary">Log</button>
        </form>

        <div class="ontask-list">
          ${d.segments.map((s) => {
            const pct = s.total > 0 ? Math.round((s.onTask / s.total) * 100) : 0;
            return `
              <div class="ontask-row" data-sid="${s.id}">
                <strong>${U.escapeHtml(s.name)}</strong>
                <span class="muted-text">${s.onTask} / ${s.total} (${pct}%)</span>
                <button type="button" class="w-btn" data-act="delSeg" title="Delete segment">${U.ICONS.close}</button>
              </div>
            `;
          }).join('')}
        </div>
      `;

      body.querySelector('[data-el="totalIn"]').addEventListener('change', (e) => {
        d.totalStudents = Math.max(1, parseInt(e.target.value, 10) || 28);
        ctx.save();
        render();
      });

      body.querySelector('[data-el="logForm"]').addEventListener('submit', (e) => {
        e.preventDefault();
        const name = body.querySelector('[data-el="segName"]').value.trim() || `Segment ${d.segments.length + 1}`;
        const onTask = Math.max(0, Math.min(d.totalStudents, parseInt(body.querySelector('[data-el="onTaskIn"]').value, 10) || 0));
        d.segments.push({ id: U.uid('seg'), name, onTask, total: d.totalStudents });
        U.SoundFX.play('pop');
        ctx.save();
        render();
      });
    }

    body.addEventListener('click', (e) => {
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (act === 'delSeg') {
        const sid = e.target.closest('[data-sid]').dataset.sid;
        d.segments = d.segments.filter((s) => s.id !== sid);
        ctx.save();
        render();
      } else if (act === 'clear') {
        d.segments = [];
        ctx.save();
        render();
      } else if (act === 'csv') {
        const lines = ['Segment,On Task,Total Students,Percent On Task'];
        d.segments.forEach((s) => {
          const pct = s.total > 0 ? Math.round((s.onTask / s.total) * 100) : 0;
          lines.push(`"${s.name.replace(/"/g, '""')}",${s.onTask},${s.total},${pct}%`);
        });
        const blob = new Blob([lines.join('\n')], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `hosford-ontask-${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        U.toast('Exported On-Task data (.csv)');
      }
    });

    render();
  };

  // ------------------------------------------------------------------------
  // 31. SCHOOL DAYS COUNTDOWN (PPS & Hosford 2026-27 · Per-Quarter, Full Year
  //     & Separate 8th Grade Early Promotion + High School Readiness Checklist)
  // ------------------------------------------------------------------------
  const PPS_2026_27_HOLIDAYS = [
    '2026-09-07', // Labor Day
    '2026-10-09', // Statewide Inservice
    '2026-10-29', '2026-10-30', // Q1 Grading & Planning Days
    '2026-11-11', // Veterans Day
    '2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27', // Conferences & Thanksgiving
    '2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', // Winter Break wk 1
    '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', // Winter Break wk 2
    '2027-01-18', // MLK Jr. Day
    '2027-01-25', // Semester 1 Grading Day
    '2027-02-15', // Presidents Day
    '2027-03-22', '2027-03-23', '2027-03-24', '2027-03-25', '2027-03-26', // Spring Break
    '2027-04-08', '2027-04-09', // Q3 Grading & Planning Days
    '2027-05-31'  // Memorial Day
  ];

  const DEFAULT_PPS_QUARTERS = [
    { name: 'Q1', label: 'Quarter 1', start: '2026-08-26', end: '2026-10-28' },
    { name: 'Q2', label: 'Quarter 2', start: '2026-11-02', end: '2027-01-22' },
    { name: 'Q3', label: 'Quarter 3', start: '2027-01-26', end: '2027-04-07' },
    { name: 'Q4', label: 'Quarter 4', start: '2027-04-12', end: '2027-06-08' }
  ];

  W.schoolDaysLeft = function (body, widget, ctx) {
    const d = widget.data = Object.assign({
      yearStart: '2026-08-26',
      quarters: JSON.parse(JSON.stringify(DEFAULT_PPS_QUARTERS)),
      yearEnd: '2027-06-08',
      eighthPromoDate: '2027-06-04',
      holidays: PPS_2026_27_HOLIDAYS.slice(),
      showEditor: false
    }, widget.data);

    // Upgrade older saved schoolDaysLeft data cleanly without losing custom dates
    if (!d.yearStart) d.yearStart = '2026-08-26';
    if (!d.eighthPromoDate) d.eighthPromoDate = '2027-06-04';
    d.quarters = d.quarters.map((q, idx) => ({
      name: q.name && q.name.startsWith('Q') && q.name.length <= 2 ? q.name : `Q${idx + 1}`,
      label: q.label || `Quarter ${idx + 1}`,
      start: q.start || DEFAULT_PPS_QUARTERS[idx]?.start || '2026-08-26',
      end: q.end || DEFAULT_PPS_QUARTERS[idx]?.end || '2027-06-08'
    }));
    // Ensure Q3 uses updated PPS Apr 7 end if still on old placeholder Apr 2
    if (d.quarters[2] && d.quarters[2].end === '2027-04-02') {
      d.quarters[2].end = '2027-04-07';
    }

    function parseIso(iso) {
      const [y, m, day] = String(iso || '').split('-').map(Number);
      return new Date(y || 2026, (m || 1) - 1, day || 1);
    }

    function toKey(dt) {
      return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    }

    function countSchoolDaysBetween(startDt, endDt, holidaySet) {
      const s = new Date(startDt);
      const e = new Date(endDt);
      s.setHours(0, 0, 0, 0);
      e.setHours(0, 0, 0, 0);
      if (s > e) return 0;
      let count = 0;
      const iter = new Date(s);
      while (iter <= e) {
        const dow = iter.getDay();
        if (dow !== 0 && dow !== 6 && !holidaySet.has(toKey(iter))) {
          count++;
        }
        iter.setDate(iter.getDate() + 1);
      }
      return count;
    }

    function fmtShort(iso) {
      if (!iso) return '';
      return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(parseIso(iso));
    }

    function render() {
      const holidaySet = new Set(d.holidays);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const todayKey = toKey(today);

      const yearStartDt = parseIso(d.yearStart);
      const yearEndDt = parseIso(d.yearEnd);
      const eighthEndDt = parseIso(d.eighthPromoDate);

      const totalYearDays = Math.max(1, countSchoolDaysBetween(yearStartDt, yearEndDt, holidaySet));
      const remYearDays = countSchoolDaysBetween(today, yearEndDt, holidaySet);
      const yearPct = Math.max(0, Math.min(100, Math.round(((totalYearDays - remYearDays) / totalYearDays) * 100)));

      const total8thDays = Math.max(1, countSchoolDaysBetween(yearStartDt, eighthEndDt, holidaySet));
      const rem8thDays = countSchoolDaysBetween(today, eighthEndDt, holidaySet);
      const eighthPct = Math.max(0, Math.min(100, Math.round(((total8thDays - rem8thDays) / total8thDays) * 100)));

      const activeQ = d.quarters.find((q) => q.end >= todayKey) || d.quarters[d.quarters.length - 1];
      const activeQRem = countSchoolDaysBetween(today, parseIso(activeQ.end), holidaySet);

      const quarterCards = d.quarters.map((q, idx) => {
        const qStart = parseIso(q.start);
        const qEnd = parseIso(q.end);
        const isLastQ = idx === d.quarters.length - 1;
        const qTotal = Math.max(1, countSchoolDaysBetween(qStart, qEnd, holidaySet));
        let status = 'Upcoming';
        let rem = qTotal;
        let eighthQRem = isLastQ ? countSchoolDaysBetween(qStart, eighthEndDt, holidaySet) : qTotal;

        if (todayKey > q.end) {
          status = 'Done';
          rem = 0;
          eighthQRem = 0;
        } else if (todayKey >= q.start && todayKey <= q.end) {
          status = 'Now';
          rem = countSchoolDaysBetween(today, qEnd, holidaySet);
          eighthQRem = isLastQ ? countSchoolDaysBetween(today, eighthEndDt, holidaySet) : rem;
        }

        const qPct = status === 'Done' ? 100 : status === 'Upcoming' ? 0 : Math.round(((qTotal - rem) / qTotal) * 100);
        return `
          <div class="sdays-qcard ${status === 'Now' ? 'is-now' : ''} ${status === 'Done' ? 'is-done' : ''}">
            <div class="sdays-qhead">
              <strong>${U.escapeHtml(q.name)}</strong>
              <span class="sdays-qstatus">${status}</span>
            </div>
            <div class="sdays-qnum">${rem}</div>
            <div class="sdays-qsub">${isLastQ ? `8th: ${eighthQRem}d` : `of ${qTotal}d`}</div>
            <div class="sdays-qdate">Ends ${U.escapeHtml(fmtShort(q.end))}</div>
            <div class="sdays-qbar"><div style="width:${qPct}%"></div></div>
          </div>
        `;
      }).join('');

      body.innerHTML = `
        <div class="sdays-hero-grid">
          <div class="sdays-card eighth-focus">
            <div class="sdays-top-tag">8th Grade · Early Promotion</div>
            <div class="sdays-num">${rem8thDays}</div>
            <span class="sdays-lbl">School Days Until High School</span>
            <span class="sdays-eyebrow">Promotion ${U.escapeHtml(fmtShort(d.eighthPromoDate))} · ${eighthPct}% of 8th Grade gone</span>
            <div class="sdays-progress"><div style="width:${eighthPct}%"></div></div>
          </div>
          <div class="sdays-card">
            <div class="sdays-top-tag subtle">6th &amp; 7th · Full School Year</div>
            <div class="sdays-num">${remYearDays}</div>
            <span class="sdays-lbl">School Days Left in Year</span>
            <span class="sdays-eyebrow">Last Day ${U.escapeHtml(fmtShort(d.yearEnd))} · ${yearPct}% complete</span>
            <div class="sdays-progress subtle"><div style="width:${yearPct}%"></div></div>
          </div>
        </div>

        <div class="sdays-q-section">
          <div class="sdays-q-label">School Days Left by Quarter (PPS 2026–27)</div>
          <div class="sdays-q-grid">${quarterCards}</div>
        </div>

        <div class="sdays-footer-bar">
          <button type="button" class="btn-sm primary hs-check-btn" data-act="openHsChecklist">
            ${U.ICONS.rules} High School Readiness Checklist
          </button>
          <button type="button" class="w-chip" data-act="toggleEdit">${d.showEditor ? 'Done' : 'Edit Dates'}</button>
        </div>

        ${d.showEditor ? `
          <div class="sdays-editor">
            <div class="form-grid-2" style="gap:6px">
              <label class="field-label" style="margin:0">8th Grade Promotion Date
                <input type="date" class="text-input" data-el="eighthIn" value="${d.eighthPromoDate}" style="padding:4px 6px;font-size:0.76rem">
              </label>
              <label class="field-label" style="margin:0">Last Day of School (6th–7th)
                <input type="date" class="text-input" data-el="yearEndIn" value="${d.yearEnd}" style="padding:4px 6px;font-size:0.76rem">
              </label>
              ${d.quarters.map((q, i) => `
                <label class="field-label" style="margin:0">${U.escapeHtml(q.name)} End Date
                  <input type="date" class="text-input" data-qidx="${i}" value="${q.end}" style="padding:4px 6px;font-size:0.76rem">
                </label>
              `).join('')}
            </div>
            <label class="field-label" style="margin-top:6px">PPS Non-School / Holiday Dates (${d.holidays.length} days · YYYY-MM-DD)
              <textarea class="text-area" rows="2" data-el="holIn" style="font-size:0.71rem;padding:5px">${U.escapeHtml(d.holidays.join(', '))}</textarea>
            </label>
          </div>
        ` : ''}
      `;

      if (d.showEditor) {
        body.querySelector('[data-el="eighthIn"]').addEventListener('change', (e) => {
          d.eighthPromoDate = e.target.value;
          ctx.save();
          render();
        });
        body.querySelector('[data-el="yearEndIn"]').addEventListener('change', (e) => {
          d.yearEnd = e.target.value;
          if (d.quarters[3]) d.quarters[3].end = e.target.value;
          ctx.save();
          render();
        });
        body.querySelectorAll('[data-qidx]').forEach((inp) => {
          inp.addEventListener('change', () => {
            d.quarters[Number(inp.dataset.qidx)].end = inp.value;
            ctx.save();
            render();
          });
        });
        body.querySelector('[data-el="holIn"]').addEventListener('change', (e) => {
          d.holidays = e.target.value.split(/[,\s]+/).map((s) => s.trim()).filter((s) => /^\d{4}-\d{2}-\d{2}$/.test(s));
          ctx.save();
          render();
        });
      }

      // Keep latest callout text ready for the HS Readiness Checklist modal
      body.dataset.hsCallout = `Only ${rem8thDays} school days left until 8th Grade Promotion (${fmtShort(d.eighthPromoDate)}) and ${activeQRem} school days left in ${activeQ.label}!`;
    }

    body.addEventListener('click', (e) => {
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (act === 'toggleEdit') {
        d.showEditor = !d.showEditor;
        render();
      } else if (act === 'openHsChecklist') {
        window.HosfordApp?.openHsChecklist(body.dataset.hsCallout);
      }
    });

    render();
  };

  // ------------------------------------------------------------------------
  // 32. HUSKY BUCKS (Hosford School Currency Earning Board)
  // ------------------------------------------------------------------------
  W.huskyBucks = function (body, widget, ctx) {
    const BANK = [
      'Helping another student',
      'Being on task all activity',
      'Clean up & leaving space better',
      'In seat & ready at the bell',
      'Showing Friendship',
      'Showing Commitment',
      'Respectful listening',
      'Great partner teamwork'
    ];

    const d = widget.data = Object.assign({
      awardedToday: 0,
      items: [
        { id: U.uid('hb'), text: 'Helping another student', amount: 1 },
        { id: U.uid('hb'), text: 'Being on task all activity', amount: 1 },
        { id: U.uid('hb'), text: 'Clean up & leaving space better', amount: 2 }
      ]
    }, widget.data);

    function render() {
      const existingTexts = new Set(d.items.map((i) => i.text.toLowerCase()));

      body.innerHTML = `
        <div class="hb-banner">
          <div class="hb-brand">
            <img src="assets/hosford-logo.jpg" alt="Husky Bucks" class="hb-logo">
            <div>
              <div class="hb-title">Earn Husky Bucks Today</div>
              <div class="hb-sub">Friendship · Learning · Commitment</div>
            </div>
          </div>
          <div class="hb-counter">
            <span class="hb-count-val">${d.awardedToday}</span>
            <button type="button" class="btn-sm primary" data-act="award" title="Record a Husky Buck awarded">+1 Buck</button>
          </div>
        </div>

        <div class="hb-list">
          ${d.items.map((item) => `
            <div class="hb-row" data-hbid="${item.id}">
              <span class="hb-amt">+${item.amount} HB</span>
              <span class="hb-row-text">${U.escapeHtml(item.text)}</span>
              <button type="button" class="w-btn" data-act="del" title="Remove">${U.ICONS.close}</button>
            </div>
          `).join('') || '<div class="muted-text" style="text-align:center;padding:12px">Pick from the bank below or add a custom way to earn Husky Bucks!</div>'}
        </div>

        <div class="hb-bank">
          ${BANK.filter((b) => !existingTexts.has(b.toLowerCase())).slice(0, 5).map((b) => `
            <button type="button" class="w-chip" data-quick="${U.escapeHtml(b)}">+ ${U.escapeHtml(b)}</button>
          `).join('')}
        </div>

        <form data-el="addForm" style="display:flex;gap:5px;margin-top:8px;padding-top:8px;border-top:1px solid var(--widget-border)">
          <input type="text" class="text-input" data-el="txtIn" placeholder="Custom way to earn Husky Bucks today..." style="flex:1;padding:5px 8px;font-size:0.79rem">
          <select class="select-input" data-el="amtSel" style="width:auto;padding:4px 6px;font-size:0.76rem" aria-label="Husky Buck value">
            <option value="1">+1 HB</option>
            <option value="2">+2 HB</option>
            <option value="3">+3 HB</option>
            <option value="5">+5 HB</option>
          </select>
          <button type="submit" class="btn-sm primary">Add</button>
        </form>
      `;

      body.querySelector('[data-el="addForm"]').addEventListener('submit', (e) => {
        e.preventDefault();
        const text = body.querySelector('[data-el="txtIn"]').value.trim();
        const amount = Number(body.querySelector('[data-el="amtSel"]').value) || 1;
        if (!text) return;
        d.items.push({ id: U.uid('hb'), text, amount });
        U.SoundFX.play('pop');
        ctx.save();
        render();
      });
    }

    body.addEventListener('click', (e) => {
      const qBtn = e.target.closest('[data-quick]');
      if (qBtn) {
        d.items.push({ id: U.uid('hb'), text: qBtn.dataset.quick, amount: 1 });
        U.SoundFX.play('pop');
        ctx.save();
        render();
        return;
      }
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (act === 'award') {
        d.awardedToday++;
        U.SoundFX.play('marimba');
        ctx.save();
        render();
      } else if (act === 'del') {
        const id = e.target.closest('[data-hbid]').dataset.hbid;
        d.items = d.items.filter((i) => i.id !== id);
        ctx.save();
        render();
      }
    });

    render();
  };

  // ------------------------------------------------------------------------
  // 33. CLASSROOM REACTIONS (Canva Presenter Mode Live Effects)
  // ------------------------------------------------------------------------
  W.reactions = function (body, widget, ctx) {
    const REACTIONS = [
      { id: 'greatJob', label: 'Great Job!', sub: 'Confetti + Fanfare', badge: '🎉', accent: '#059669' },
      { id: 'micDrop', label: 'Mic Drop', sub: 'Drop + Bass Thud', badge: '🎤', accent: '#0B4B5E' },
      { id: 'applause', label: 'Applause', sub: 'Standing Ovation', badge: '👏', accent: '#1B7D9B' },
      { id: 'drumroll', label: 'Drumroll', sub: 'Build-up Reveal', badge: '🥁', accent: '#D97706' },
      { id: 'quiet', label: 'Quiet / Shhh', sub: 'Calm Ripple', badge: '🤫', accent: '#0D566B' },
      { id: 'huskyPride', label: 'Husky Pride', sub: 'Go Huskies Burst', badge: '🐾', accent: '#2088A8' },
      { id: 'mindBlown', label: 'Brilliant!', sub: 'Idea Sparkles', badge: '💡', accent: '#7C3AED' },
      { id: 'bubbles', label: 'Calm Bubbles', sub: 'Breathe & Float', badge: '🫧', accent: '#0891B2' }
    ];

    body.innerHTML = `
      <div class="reactions-grid">
        ${REACTIONS.map((r) => `
          <button type="button" class="reaction-pad" data-react="${r.id}" style="--r-accent:${r.accent}">
            <span class="reaction-pad-icon">${r.badge}</span>
            <span class="reaction-pad-label">${r.label}</span>
            <span class="reaction-pad-sub">${r.sub}</span>
          </button>
        `).join('')}
      </div>
    `;

    body.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-react]');
      if (!btn) return;
      btn.classList.add('fired');
      setTimeout(() => btn.classList.remove('fired'), 260);
      U.triggerReaction(btn.dataset.react);
    });
  };

  // ------------------------------------------------------------------------
  // 34. CLEAN UP RAP TOOL (Random YouTube Clean-Up Rap + Checklist)
  // ------------------------------------------------------------------------
  const CLEANUP_SONGS = [
    { id: 'mrb', short: "Mr. B's Rap", title: "Mr. B's Clean Up Rap (Work as a Team)", ytId: 'oH2LG8pCuCM' },
    { id: 'mrmike', short: "Mr. Mike's Rap", title: "Mr. Mike's Clean Up Rap", ytId: 'G7P_MERpX7Y' },
    { id: 'dannygo', short: 'Danny Go! Pirate', title: 'Danny Go! — Swab the Deck (Pirate Clean Up)', ytId: 'bNIEmafhxMY' },
    { id: 'gonoodle', short: 'GoNoodle', title: 'GoNoodle — Clean Up Song', ytId: 'ZJFk87ZsHn0' },
    { id: 'jackh', short: 'Jack Hartmann', title: 'Jack Hartmann — Clean Up Song', ytId: 'c2QLgBVgBt4' },
    { id: 'hiphop', short: 'Hip-Hop Beat', title: 'Clean Up Hip-Hop Beat (Have Fun Teaching)', ytId: 'vGe3j1VPIv4' },
    { id: 'trap', short: 'Trap Beat', title: 'Clean Up Trap Beat (Have Fun Teaching)', ytId: 'fCAkiXVTOOY' },
    { id: 'scratch5', short: '5-Min Countdown', title: '5-Min Clean Up Countdown (Scratch Garden)', ytId: '1tCxGMxdeik' },
    { id: 'mission', short: 'Mission Impossible', title: 'Mission Impossible Clean Up (5-Min Timer)', ytId: '_rmb1m1bms0' }
  ];

  W.cleanUp = function (body, widget, ctx) {
    const d = widget.data = Object.assign({
      activeYtId: '',
      activeTitle: '',
      autoplay: false,
      volume: 80,
      lastVolume: 80,
      muted: false,
      customSongs: [],
      checklist: [
        { id: 'c1', text: 'Supplies & Chromebooks put away', done: false },
        { id: 'c2', text: 'Floor & desks clear of trash', done: false },
        { id: 'c3', text: 'Chairs pushed in & ready at desk', done: false }
      ]
    }, widget.data);

    const volCtrl = createYtVolumeController(ctx);

    function allSongs() {
      return [...CLEANUP_SONGS, ...d.customSongs];
    }

    function extractYtId(raw) {
      const clean = U.safeUrl(raw);
      if (!clean) return '';
      try {
        const u = new URL(clean);
        if (u.hostname.includes('youtu.be')) return u.pathname.slice(1).split('/')[0] || '';
        if (u.hostname.includes('youtube.com')) {
          return u.searchParams.get('v') || (u.pathname.startsWith('/embed/') ? u.pathname.split('/')[2] : '') || (u.pathname.startsWith('/shorts/') ? u.pathname.split('/')[2] : '');
        }
      } catch (_) {}
      return '';
    }

    function render() {
      const songs = allSongs();
      const embedSrc = d.activeYtId
        ? appendYtApiParams(`https://www.youtube-nocookie.com/embed/${encodeURIComponent(d.activeYtId)}?rel=0${d.autoplay ? '&autoplay=1' : ''}`)
        : '';

      body.innerHTML = `
        <div class="cleanup-hero-bar">
          <button type="button" class="btn-sm primary cleanup-play-btn" data-act="randomSong">
            ${U.ICONS.cleanUp} Play Random Clean-Up Rap
          </button>
          <button type="button" class="w-chip" data-act="stopSong" ${!d.activeYtId ? 'disabled' : ''}>Stop</button>
        </div>

        ${volCtrl.renderBar(d, 'Clean Up Rap volume')}

        <div class="w-pill-row" style="justify-content:flex-start;margin-bottom:8px">
          ${songs.map((s) => `
            <button type="button" class="w-chip ${d.activeYtId === s.ytId ? 'active' : ''}" data-play-id="${U.escapeHtml(s.ytId)}" data-play-title="${U.escapeHtml(s.title)}" title="${U.escapeHtml(s.title)}">
              ${U.escapeHtml(s.short || s.title.split('(')[0].trim())}
            </button>
          `).join('')}
        </div>

        ${embedSrc ? `
          <div class="muted-text" style="font-size:0.74rem;font-weight:700;margin-bottom:4px">Now Playing: ${U.escapeHtml(d.activeTitle || 'Clean-Up Track')}</div>
          <iframe class="media-frame" data-el="cleanupIframe" style="min-height:150px;flex:1" src="${U.escapeHtml(embedSrc)}" title="Clean Up Rap Song"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>
        ` : `
          <div class="media-dropzone" style="padding:14px">
            <div style="font-weight:800;color:var(--widget-text)">Time to Clean Up, Huskies!</div>
            <div class="muted-text">Click <strong>Play Random Clean-Up Rap</strong> above to launch Mr. B, Mr. Mike, or another clean-up track from YouTube.</div>
          </div>
        `}

        <div class="cleanup-checks">
          ${d.checklist.map((c) => `
            <label class="cleanup-chk-item ${c.done ? 'done' : ''}" data-cid="${c.id}">
              <input type="checkbox" ${c.done ? 'checked' : ''} data-act="chk">
              <span>${U.escapeHtml(c.text)}</span>
            </label>
          `).join('')}
        </div>

        <form data-el="addSongForm" style="display:flex;gap:5px;margin-top:6px">
          <input type="url" class="text-input" data-el="ytIn" placeholder="Add YouTube clean-up song URL..." style="flex:1;padding:4px 8px;font-size:0.76rem">
          <button type="submit" class="btn-sm">+ Add</button>
        </form>
      `;

      volCtrl.attach(body, body.querySelector('[data-el="cleanupIframe"]'), d, () => ctx.save(), 80);

      body.querySelector('[data-el="addSongForm"]').addEventListener('submit', (e) => {
        e.preventDefault();
        const url = body.querySelector('[data-el="ytIn"]').value.trim();
        const ytId = extractYtId(url);
        if (!ytId) { U.toast('Paste a valid YouTube link.'); return; }
        const title = window.prompt('Song title:', `Clean Up Track #${d.customSongs.length + 1}`) || 'Custom Clean-Up Rap';
        d.customSongs.push({ id: U.uid('cs'), title: title.trim(), ytId });
        d.activeYtId = ytId;
        d.activeTitle = title.trim();
        d.autoplay = true;
        ctx.save();
        render();
      });
    }

    body.addEventListener('click', (e) => {
      const pBtn = e.target.closest('[data-play-id]');
      if (pBtn) {
        d.activeYtId = pBtn.dataset.playId;
        d.activeTitle = pBtn.dataset.playTitle;
        d.autoplay = true;
        U.SoundFX.play('pop');
        ctx.save();
        render();
        return;
      }
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (act === 'randomSong') {
        const songs = allSongs();
        const choices = songs.length > 1 ? songs.filter((s) => s.ytId !== d.activeYtId) : songs;
        const pick = choices[Math.floor(Math.random() * choices.length)];
        d.activeYtId = pick.ytId;
        d.activeTitle = pick.title;
        d.autoplay = true;
        U.SoundFX.play('pop');
        ctx.save();
        render();
      } else if (act === 'stopSong') {
        d.activeYtId = '';
        d.activeTitle = '';
        d.autoplay = false;
        ctx.save();
        render();
      } else if (act === 'chk') {
        const row = e.target.closest('[data-cid]');
        const cid = row?.dataset.cid;
        const item = d.checklist.find((c) => c.id === cid);
        if (item) {
          item.done = e.target.checked;
          if (item.done) U.SoundFX.play('pop');
          row.classList.toggle('done', item.done);
          ctx.save();
        }
      }
    });

    render();
  };

  // ------------------------------------------------------------------------
  // 35. LEARNING TARGETS & EXIT CRITERIA (Multiple Targets + Exit Criteria)
  // ------------------------------------------------------------------------
  W.learningTarget = function (body, widget, ctx) {
    const d = widget.data = Object.assign({
      fontSize: 20,
      targets: null,
      targetText: '',
      criteria: []
    }, widget.data);

    // Seamless migration from single targetText to multiple targets array
    if (!Array.isArray(d.targets) || !d.targets.length) {
      d.targets = [
        { id: U.uid('lt'), text: d.targetText || '' }
      ];
    }

    function render() {
      body.innerHTML = `
        <div class="lt-section">
          <div class="lt-section-head">
            <span class="lt-eyebrow">Learning Target${d.targets.length > 1 ? 's' : ''} (${d.targets.length})</span>
            <div class="btn-row" style="gap:4px">
              <button type="button" class="rich-btn" data-act="smaller" title="Smaller text">A−</button>
              <button type="button" class="rich-btn" data-act="larger" title="Larger text">A+</button>
              <button type="button" class="w-chip" data-act="addTarget">+ Target</button>
            </div>
          </div>
          <div class="lt-targets-stack">
            ${d.targets.map((t, idx) => `
              <div class="lt-target-card" data-tid="${t.id}">
                ${d.targets.length > 1 ? `<span class="lt-badge">LT ${idx + 1}</span>` : ''}
                <textarea class="lt-target-input" rows="2" style="font-size:${d.fontSize}px" placeholder="Type today's learning target..." aria-label="Learning Target ${idx + 1}">${U.escapeHtml(t.text)}</textarea>
                ${d.targets.length > 1 ? `<button type="button" class="w-btn lt-del-btn" data-act="delTarget" title="Remove learning target">${U.ICONS.close}</button>` : ''}
              </div>
            `).join('')}
          </div>
        </div>

        <div class="lt-section" style="flex:1;min-height:0;display:flex;flex-direction:column;">
          <div class="lt-section-head">
            <span class="lt-eyebrow">Exit Criteria</span>
            <button type="button" class="w-chip" data-act="addCrit">+ Criterion</button>
          </div>
          <div class="lt-criteria-list">
            ${d.criteria.length ? d.criteria.map((c) => `
              <div class="lt-crit-row ${c.met ? 'is-met' : ''}" data-cid="${c.id}">
                <input type="checkbox" ${c.met ? 'checked' : ''} data-act="chk" aria-label="Mark exit criterion met">
                <input type="text" class="lt-crit-input" value="${U.escapeHtml(c.text)}" placeholder="Type exit criterion..." aria-label="Exit criterion text">
                <button type="button" class="w-btn" data-act="del" title="Remove criterion">${U.ICONS.close}</button>
              </div>
            `).join('') : '<div class="muted-text" style="padding:8px 4px;font-size:0.78rem">Click <strong>+ Criterion</strong> to add exit criteria.</div>'}
          </div>
        </div>
      `;

      body.querySelectorAll('.lt-target-card .lt-target-input').forEach((ta) => {
        ta.addEventListener('input', () => {
          const tid = ta.closest('[data-tid]').dataset.tid;
          const item = d.targets.find((t) => t.id === tid);
          if (item) {
            item.text = ta.value;
            d.targetText = d.targets[0]?.text || '';
            ctx.save();
          }
        });
      });

      body.querySelectorAll('.lt-crit-input').forEach((inp) => {
        inp.addEventListener('input', () => {
          const cid = inp.closest('[data-cid]').dataset.cid;
          const item = d.criteria.find((c) => c.id === cid);
          if (item) { item.text = inp.value; ctx.save(); }
        });
      });
    }

    body.addEventListener('click', (e) => {
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (!act) return;
      if (act === 'smaller') {
        d.fontSize = Math.max(14, d.fontSize - 2);
        ctx.save();
        render();
      } else if (act === 'larger') {
        d.fontSize = Math.min(38, d.fontSize + 2);
        ctx.save();
        render();
      } else if (act === 'addTarget') {
        d.targets.push({ id: U.uid('lt'), text: '' });
        U.SoundFX.play('pop');
        ctx.save();
        render();
        const inputs = body.querySelectorAll('.lt-target-card .lt-target-input');
        inputs[inputs.length - 1]?.focus();
      } else if (act === 'delTarget' && d.targets.length > 1) {
        const tid = e.target.closest('[data-tid]').dataset.tid;
        d.targets = d.targets.filter((t) => t.id !== tid);
        ctx.save();
        render();
      } else if (act === 'addCrit') {
        d.criteria.push({ id: U.uid('ec'), text: '', met: false });
        ctx.save();
        render();
        const inputs = body.querySelectorAll('.lt-crit-input');
        inputs[inputs.length - 1]?.focus();
      } else if (act === 'chk') {
        const cid = e.target.closest('[data-cid]').dataset.cid;
        const item = d.criteria.find((c) => c.id === cid);
        if (item) { item.met = e.target.checked; ctx.save(); render(); }
      } else if (act === 'del') {
        const cid = e.target.closest('[data-cid]').dataset.cid;
        d.criteria = d.criteria.filter((c) => c.id !== cid);
        ctx.save();
        render();
      }
    });

    render();
  };

  // ------------------------------------------------------------------------
  // 36. CLASS AGENDA (Dedicated Lesson Flow Tracker)
  // ------------------------------------------------------------------------
  W.agenda = function (body, widget, ctx) {
    const d = widget.data = Object.assign({
      activeId: 'ag1',
      items: [
        { id: 'ag1', title: 'Warm-Up & Setup', mins: '5 min', done: false },
        { id: 'ag2', title: 'Mini-Lesson & Notes', mins: '12 min', done: false },
        { id: 'ag3', title: 'Partner Practice', mins: '20 min', done: false },
        { id: 'ag4', title: 'Exit Check & Clean Up', mins: '8 min', done: false }
      ]
    }, widget.data);

    function render() {
      const doneCount = d.items.filter((i) => i.done).length;
      body.innerHTML = `
        <div class="w-toolbar" style="justify-content:space-between">
          <span class="rules-score-pill">${doneCount} / ${d.items.length} Done</span>
          <button type="button" class="w-chip" data-act="reset">Reset Checks</button>
        </div>

        <div class="agenda-list">
          ${d.items.map((item, idx) => `
            <div class="agenda-row ${item.id === d.activeId ? 'is-current' : ''} ${item.done ? 'is-done' : ''}" data-aid="${item.id}">
              <input type="checkbox" ${item.done ? 'checked' : ''} data-act="chk" aria-label="Mark step complete">
              <button type="button" class="agenda-step-num" data-act="focus" title="Highlight as current step">${idx + 1}</button>
              <input type="text" class="agenda-title-in" value="${U.escapeHtml(item.title)}" aria-label="Agenda step">
              <input type="text" class="agenda-mins-in" value="${U.escapeHtml(item.mins)}" aria-label="Duration">
              <button type="button" class="w-btn" data-act="del" title="Remove step">${U.ICONS.close}</button>
            </div>
          `).join('')}
        </div>

        <form data-el="addForm" style="display:flex;gap:5px;margin-top:8px;padding-top:8px;border-top:1px solid var(--widget-border)">
          <input type="text" class="text-input" data-el="titleIn" placeholder="Add agenda step..." style="flex:1;padding:5px 8px;font-size:0.79rem">
          <input type="text" class="text-input" data-el="minsIn" placeholder="10 min" style="width:68px;padding:5px 6px;font-size:0.77rem;text-align:center">
          <button type="submit" class="btn-sm primary">+</button>
        </form>
      `;

      body.querySelectorAll('.agenda-title-in').forEach((inp) => {
        inp.addEventListener('change', () => {
          const aid = inp.closest('[data-aid]').dataset.aid;
          const it = d.items.find((x) => x.id === aid);
          if (it) { it.title = inp.value; ctx.save(); }
        });
      });
      body.querySelectorAll('.agenda-mins-in').forEach((inp) => {
        inp.addEventListener('change', () => {
          const aid = inp.closest('[data-aid]').dataset.aid;
          const it = d.items.find((x) => x.id === aid);
          if (it) { it.mins = inp.value; ctx.save(); }
        });
      });
      body.querySelector('[data-el="addForm"]').addEventListener('submit', (e) => {
        e.preventDefault();
        const title = body.querySelector('[data-el="titleIn"]').value.trim();
        if (!title) return;
        const mins = body.querySelector('[data-el="minsIn"]').value.trim() || '10 min';
        d.items.push({ id: U.uid('ag'), title, mins, done: false });
        ctx.save();
        render();
      });
    }

    body.addEventListener('click', (e) => {
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (!act) return;
      if (act === 'reset') {
        d.items.forEach((i) => { i.done = false; });
        d.activeId = d.items[0]?.id || '';
        ctx.save();
        render();
        return;
      }
      const row = e.target.closest('[data-aid]');
      if (!row) return;
      const aid = row.dataset.aid;
      const it = d.items.find((x) => x.id === aid);
      if (!it) return;

      if (act === 'chk') {
        it.done = e.target.checked;
        if (it.done) {
          U.SoundFX.play('pop');
          const next = d.items.find((x) => !x.done);
          if (next) d.activeId = next.id;
        }
        ctx.save();
        render();
      } else if (act === 'focus') {
        d.activeId = aid;
        ctx.save();
        render();
      } else if (act === 'del') {
        d.items = d.items.filter((x) => x.id !== aid);
        ctx.save();
        render();
      }
    });

    render();
  };

  // ------------------------------------------------------------------------
  // 37. WHY THIS MATTERS — MOTIVATION TOOL (4 Motivators + Student Voices)
  // ------------------------------------------------------------------------
  const MOTIVATORS = [
    {
      id: 'directLife',
      title: 'The Direct Life Tool',
      desc: 'You will encounter or use this skill in everyday adult life and need to learn it and practice it to be successful.',
      iconKey: 'motLife',
      accent: '#1B7D9B',
      bg: 'rgba(27, 125, 155, 0.10)'
    },
    {
      id: 'mentalCond',
      title: 'Mental Conditioning',
      desc: 'This forces your brain to build stamina, spot patterns, or problem solve.',
      iconKey: 'motMental',
      accent: '#059669',
      bg: 'rgba(5, 150, 105, 0.10)'
    },
    {
      id: 'foundation',
      title: 'Foundation Block',
      desc: 'This might seem boring, but it is a drill or skill that will unlock something more interesting later.',
      iconKey: 'motBlock',
      accent: '#D97706',
      bg: 'rgba(217, 119, 6, 0.11)'
    },
    {
      id: 'humanPersp',
      title: 'Human Perspective',
      desc: 'It teaches you how other humans think, how society works, or how to avoid getting manipulated.',
      iconKey: 'motHuman',
      accent: '#7C3AED',
      bg: 'rgba(124, 58, 237, 0.10)'
    }
  ];

  W.motivation = function (body, widget, ctx) {
    const d = widget.data = Object.assign({
      selected: ['directLife'],
      spotlightOnly: false,
      studentVoices: [],
      studentNotes: ''
    }, widget.data);

    function render() {
      const selSet = new Set(d.selected);
      const visibleCards = (d.spotlightOnly && d.selected.length > 0)
        ? MOTIVATORS.filter((m) => selSet.has(m.id))
        : MOTIVATORS;

      body.innerHTML = `
        <div class="w-toolbar" style="justify-content:space-between">
          <span class="lt-eyebrow">Why This Activity Matters</span>
          <div class="btn-row" style="gap:5px">
            <button type="button" class="w-chip ${d.spotlightOnly ? 'active' : ''}" data-act="toggleSpot" title="Show only selected motivators">
              ${d.spotlightOnly ? 'Show All 4' : 'Spotlight Selected'}
            </button>
            <button type="button" class="w-chip" data-act="clearSel">Clear</button>
          </div>
        </div>

        <div class="motivation-grid ${visibleCards.length === 1 ? 'single-spot' : ''}">
          ${visibleCards.map((m) => {
            const active = selSet.has(m.id);
            return `
              <button type="button" class="mot-card ${active ? 'active' : ''}" data-mot="${m.id}"
                style="--mot-accent:${m.accent};--mot-bg:${m.bg}" aria-pressed="${active}">
                <div class="mot-card-head">
                  <span class="mot-icon">${U.ICONS[m.iconKey] || ''}</span>
                  <span class="mot-title">${U.escapeHtml(m.title)}</span>
                  ${active ? '<span class="mot-check" aria-hidden="true">✓</span>' : ''}
                </div>
                <p class="mot-desc">${U.escapeHtml(m.desc)}</p>
              </button>
            `;
          }).join('')}
        </div>

        <div class="student-voices-box">
          <div class="lt-section-head" style="margin-bottom:5px">
            <span class="lt-eyebrow">Student Voices · Why This Matters to Us</span>
            ${d.studentVoices.length ? '<button type="button" class="w-chip" data-act="clearVoices">Clear Quotes</button>' : ''}
          </div>
          <form data-el="voiceForm" style="display:flex;gap:5px;margin-bottom:6px">
            <input type="text" class="text-input" data-el="voiceIn"
              placeholder="Type what students say about how this learning helps their future..."
              style="flex:1;padding:6px 9px;font-size:0.8rem">
            <button type="submit" class="btn-sm primary">Add</button>
          </form>
          ${d.studentVoices.length ? `
            <div class="voice-quotes-list">
              ${d.studentVoices.map((v) => `
                <div class="voice-quote-chip" data-vid="${v.id}">
                  <span>“${U.escapeHtml(v.text)}”</span>
                  <button type="button" class="w-btn" data-act="delVoice" title="Remove quote">${U.ICONS.close}</button>
                </div>
              `).join('')}
            </div>
          ` : `
            <textarea class="text-area" rows="2" data-el="notesIn"
              placeholder="Even if you don't love this topic, what is one way learning this will help you in your future?"
              style="font-size:0.8rem;padding:6px 9px">${U.escapeHtml(d.studentNotes)}</textarea>
          `}
        </div>
      `;

      body.querySelector('[data-el="voiceForm"]').addEventListener('submit', (e) => {
        e.preventDefault();
        const txt = body.querySelector('[data-el="voiceIn"]').value.trim();
        if (!txt) return;
        d.studentVoices.push({ id: U.uid('sv'), text: txt });
        U.SoundFX.play('pop');
        ctx.save();
        render();
      });

      const notesIn = body.querySelector('[data-el="notesIn"]');
      if (notesIn) {
        notesIn.addEventListener('input', (e) => {
          d.studentNotes = e.target.value;
          ctx.save();
        });
      }
    }

    body.addEventListener('click', (e) => {
      const mBtn = e.target.closest('[data-mot]');
      if (mBtn) {
        const id = mBtn.dataset.mot;
        if (d.selected.includes(id)) {
          d.selected = d.selected.filter((x) => x !== id);
        } else {
          d.selected.push(id);
        }
        U.SoundFX.play('pop');
        ctx.save();
        render();
        return;
      }
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (act === 'toggleSpot') {
        if (!d.spotlightOnly && d.selected.length === 0) {
          U.toast('Select at least one motivator card first.');
          return;
        }
        d.spotlightOnly = !d.spotlightOnly;
        ctx.save();
        render();
      } else if (act === 'clearSel') {
        d.selected = [];
        d.spotlightOnly = false;
        ctx.save();
        render();
      } else if (act === 'delVoice') {
        const vid = e.target.closest('[data-vid]').dataset.vid;
        d.studentVoices = d.studentVoices.filter((v) => v.id !== vid);
        ctx.save();
        render();
      } else if (act === 'clearVoices') {
        d.studentVoices = [];
        d.studentNotes = '';
        ctx.save();
        render();
      }
    });

    render();
  };

  // ------------------------------------------------------------------------
  // 38. PRAISE BOARD (Positive Shout-Outs — Initials Only / No PII)
  // ------------------------------------------------------------------------
  W.studentPraise = function (body, widget, ctx) {
    const PRAISE_REASONS = [
      'Focused & on task',
      'Showing Friendship',
      'Showing Commitment',
      'Helping a classmate',
      'Ready in seat at the bell',
      'Leading by example',
      'Great participation',
      'Respectful listening'
    ];

    const d = widget.data = Object.assign({
      entries: [
        { id: U.uid('pr'), initials: 'A.M.', reason: 'Helping a classmate', stars: 1 },
        { id: U.uid('pr'), initials: 'J.K.', reason: 'Focused & on task', stars: 2 }
      ]
    }, widget.data);

    function render() {
      body.innerHTML = `
        <div class="praise-privacy-strip">
          <span><strong>Initials Only</strong> · No full names (No PII)</span>
          <div class="btn-row" style="gap:4px">
            <button type="button" class="w-chip" data-act="celebrate" ${!d.entries.length ? 'disabled' : ''}>Celebrate</button>
            <button type="button" class="w-chip" data-act="clear">Clear</button>
          </div>
        </div>

        <form data-el="praiseForm" class="praise-form">
          <input type="text" class="text-input praise-init-in" data-el="initIn" maxlength="7"
            placeholder="A.M." title="Student initials only (e.g., A.M.)" aria-label="Student initials only">
          <input type="text" class="text-input" data-el="reasonIn" list="praise-reasons-${widget.id}"
            placeholder="Doing the right thing..." style="flex:1;padding:6px 8px;font-size:0.8rem" aria-label="Praise reason">
          <datalist id="praise-reasons-${widget.id}">
            ${PRAISE_REASONS.map((r) => `<option value="${U.escapeHtml(r)}"></option>`).join('')}
          </datalist>
          <button type="submit" class="btn-sm primary">+ Praise</button>
        </form>

        <div class="praise-quick-reasons">
          ${PRAISE_REASONS.slice(0, 4).map((r) => `<button type="button" class="w-chip" data-fill-reason="${U.escapeHtml(r)}">${U.escapeHtml(r)}</button>`).join('')}
        </div>

        <div class="praise-list">
          ${d.entries.map((item) => `
            <div class="praise-card" data-pid="${item.id}">
              <span class="praise-avatar">${U.escapeHtml(item.initials)}</span>
              <div class="praise-info">
                <div class="praise-reason">${U.escapeHtml(item.reason)}</div>
              </div>
              <button type="button" class="praise-star-btn" data-act="star" title="Add another star">
                ★ ${item.stars}
              </button>
              <button type="button" class="w-btn" data-act="del" title="Remove">${U.ICONS.close}</button>
            </div>
          `).join('') || '<div class="muted-text" style="text-align:center;padding:18px 8px">Recognize Huskies doing the right things! Enter student initials above.</div>'}
        </div>
      `;

      body.querySelector('[data-el="praiseForm"]').addEventListener('submit', (e) => {
        e.preventDefault();
        const initInput = body.querySelector('[data-el="initIn"]');
        const reasonInput = body.querySelector('[data-el="reasonIn"]');
        const parsed = U.parseInitialsOnly(initInput.value);
        if (!parsed.ok) {
          U.toast(parsed.error, 3200);
          initInput.focus();
          return;
        }
        const reason = reasonInput.value.trim() || 'Doing the right thing!';
        const existing = d.entries.find((x) => x.initials === parsed.value && x.reason.toLowerCase() === reason.toLowerCase());
        if (existing) {
          existing.stars++;
        } else {
          d.entries.unshift({ id: U.uid('pr'), initials: parsed.value, reason, stars: 1 });
        }
        U.SoundFX.play('marimba');
        ctx.save();
        render();
      });
    }

    body.addEventListener('click', (e) => {
      const fill = e.target.closest('[data-fill-reason]');
      if (fill) {
        const rIn = body.querySelector('[data-el="reasonIn"]');
        if (rIn) { rIn.value = fill.dataset.fillReason; body.querySelector('[data-el="initIn"]')?.focus(); }
        return;
      }
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (!act) return;
      if (act === 'celebrate' && d.entries.length) {
        U.triggerReaction('greatJob');
      } else if (act === 'clear') {
        d.entries = [];
        ctx.save();
        render();
      } else if (act === 'star') {
        const pid = e.target.closest('[data-pid]').dataset.pid;
        const item = d.entries.find((x) => x.id === pid);
        if (item) {
          item.stars++;
          U.SoundFX.play('pop');
          ctx.save();
          render();
        }
      } else if (act === 'del') {
        const pid = e.target.closest('[data-pid]').dataset.pid;
        d.entries = d.entries.filter((x) => x.id !== pid);
        ctx.save();
        render();
      }
    });

    render();
  };

  // ------------------------------------------------------------------------
  // 39. HIGH SCHOOL GRADE PATHWAYS (8th Grade Transition Audit)
  // ------------------------------------------------------------------------
  const HS_PATHWAYS = [
    {
      id: 'danger',
      title: 'The Danger Zone',
      tone: 'danger',
      bullets: [
        'You are not ready for high school.',
        'You don’t pass some classes.',
        'You will need to make up credits or you will NOT graduate.',
        'You will not be eligible for sports.'
      ],
      footer: 'THIS OPTION IS NOT RECOMMENDED'
    },
    {
      id: 'borderline',
      title: 'The Borderline Pathway',
      tone: 'borderline',
      bullets: [
        'You are somewhat ready for high school.',
        'You get mostly Cs.',
        'You may be academically eligible to play sports, but it will be close if your grades drop.',
        'Fewer four-year direct options and limited merit scholarships out of high school.'
      ],
      footer: 'LIMITED OPTIONS · STAY ALERT'
    },
    {
      id: 'opportunity',
      title: 'The Opportunity Pathway',
      tone: 'opportunity',
      bullets: [
        'You are completely ready for high school.',
        'You earn As and Bs.',
        'You will be in a position to apply to and go to college.',
        'You have many different options for your future.'
      ],
      footer: 'THIS IS THE RECOMMENDED OPTION'
    }
  ];

  const HS_REFLECTIONS = [
    'Which pathway gives you the most options?',
    'What obstacles stand between you and the Opportunity Pathway?',
    'Why is it important to not wait until the 4th quarter to lock in your high school habits?'
  ];

  W.hsPathways = function (body, widget, ctx) {
    const d = widget.data = Object.assign({
      focusedId: '',
      showReflection: false,
      reflectionIdx: 0,
      notes: ''
    }, widget.data);

    function render() {
      const visible = d.focusedId
        ? HS_PATHWAYS.filter((p) => p.id === d.focusedId)
        : HS_PATHWAYS;

      body.innerHTML = `
        <div class="hsp-banner">
          <div>
            <div class="hsp-eyebrow">8th Grade Transition Audit · High School Pathways</div>
            <div class="hsp-lead">Your actions now in 8th grade put you on a pathway in high school.</div>
          </div>
          <div class="btn-row" style="gap:5px;flex-shrink:0">
            ${d.focusedId ? '<button type="button" class="w-chip active" data-act="showAll">Show All 3</button>' : ''}
            <button type="button" class="w-chip ${d.showReflection ? 'active' : ''}" data-act="toggleRef">Reflection</button>
            <button type="button" class="w-chip" data-act="openChecklist">HS Checklist</button>
          </div>
        </div>

        <div class="hsp-grid ${d.focusedId ? 'is-focused' : ''}">
          ${visible.map((p) => `
            <article class="hsp-card tone-${p.tone} ${d.focusedId === p.id ? 'focused' : ''}" data-path="${p.id}" tabindex="0" role="button" title="Click to focus or compare all 3 pathways">
              <header class="hsp-card-head">
                <h3>${U.escapeHtml(p.title)}</h3>
              </header>
              <ul class="hsp-bullets">
                ${p.bullets.map((b) => `<li>${U.escapeHtml(b)}</li>`).join('')}
              </ul>
              <footer class="hsp-card-foot">${U.escapeHtml(p.footer)}</footer>
            </article>
          `).join('')}
        </div>

        ${d.showReflection ? `
          <div class="hsp-reflection-box">
            <div class="hsp-ref-head">
              <span class="lt-eyebrow">Class Reflection Prompt (${d.reflectionIdx + 1} / ${HS_REFLECTIONS.length})</span>
              <button type="button" class="w-chip" data-act="nextPrompt">Next Question</button>
            </div>
            <div class="hsp-ref-q">${U.escapeHtml(HS_REFLECTIONS[d.reflectionIdx % HS_REFLECTIONS.length])}</div>
            <textarea class="text-area" rows="2" data-el="refNotes" placeholder="Type class discussion takeaways..." style="font-size:0.8rem;padding:6px 9px">${U.escapeHtml(d.notes)}</textarea>
          </div>
        ` : ''}
      `;

      const notesEl = body.querySelector('[data-el="refNotes"]');
      if (notesEl) {
        notesEl.addEventListener('input', (e) => {
          d.notes = e.target.value;
          ctx.save();
        });
      }
    }

    body.addEventListener('click', (e) => {
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (act === 'showAll') {
        d.focusedId = '';
        ctx.save();
        render();
        return;
      }
      if (act === 'toggleRef') {
        d.showReflection = !d.showReflection;
        ctx.save();
        render();
        return;
      }
      if (act === 'nextPrompt') {
        d.reflectionIdx = (d.reflectionIdx + 1) % HS_REFLECTIONS.length;
        ctx.save();
        render();
        return;
      }
      if (act === 'openChecklist') {
        window.HosfordApp?.openHsChecklist();
        return;
      }
      const card = e.target.closest('[data-path]');
      if (card) {
        d.focusedId = d.focusedId === card.dataset.path ? '' : card.dataset.path;
        U.SoundFX.play('pop');
        ctx.save();
        render();
      }
    });

    render();
  };

  // ------------------------------------------------------------------------
  // 40. KWL CHART (Interactive 3-Column Class Discussion Board)
  // ------------------------------------------------------------------------
  W.kwlChart = function (body, widget, ctx) {
    const COLS = [
      { key: 'k', letter: 'K', title: 'What We Know', placeholder: 'Add prior knowledge...', tone: 'k' },
      { key: 'w', letter: 'W', title: 'Want to Know', placeholder: 'Add a class question...', tone: 'w', checkable: true },
      { key: 'l', letter: 'L', title: 'What We Learned', placeholder: 'Add a takeaway...', tone: 'l' }
    ];

    const d = widget.data = Object.assign({
      topic: '',
      k: [],
      w: [],
      l: []
    }, widget.data);

    function render() {
      body.innerHTML = `
        <div class="kwl-top-bar">
          <input type="text" class="text-input kwl-topic-in" data-el="topicIn"
            value="${U.escapeHtml(d.topic)}"
            placeholder="Topic (e.g., Plate Tectonics, Fractions, Civil Rights)..."
            aria-label="KWL Chart Topic">
          <button type="button" class="w-chip" data-act="export">Export</button>
          <button type="button" class="w-chip" data-act="clear">Clear</button>
        </div>

        <div class="kwl-grid">
          ${COLS.map((col) => {
            const items = Array.isArray(d[col.key]) ? d[col.key] : [];
            return `
              <section class="kwl-col tone-${col.tone}" data-col="${col.key}">
                <header class="kwl-col-head">
                  <span class="kwl-letter">${col.letter}</span>
                  <div class="kwl-head-text">
                    <strong>${col.title}</strong>
                    <span class="kwl-count">${items.length}</span>
                  </div>
                </header>
                <div class="kwl-items">
                  ${items.length ? items.map((it) => `
                    <div class="kwl-item ${it.answered ? 'is-answered' : ''}" data-kid="${it.id}">
                      ${col.checkable ? `<input type="checkbox" ${it.answered ? 'checked' : ''} data-act="chk" title="Mark question answered" aria-label="Mark answered">` : ''}
                      <span class="kwl-item-text">${U.escapeHtml(it.text)}</span>
                      <button type="button" class="w-btn" data-act="del" title="Remove item">${U.ICONS.close}</button>
                    </div>
                  `).join('') : `<div class="kwl-empty">No entries yet</div>`}
                </div>
                <form class="kwl-add-form" data-add-col="${col.key}">
                  <input type="text" class="text-input kwl-add-in" placeholder="${col.placeholder}" aria-label="${col.title} entry">
                  <button type="submit" class="btn-sm primary" title="Add to ${col.letter}">+</button>
                </form>
              </section>
            `;
          }).join('')}
        </div>
      `;

      body.querySelector('[data-el="topicIn"]').addEventListener('input', (e) => {
        d.topic = e.target.value;
        ctx.save();
      });

      body.querySelectorAll('[data-add-col]').forEach((form) => {
        form.addEventListener('submit', (e) => {
          e.preventDefault();
          const colKey = form.dataset.addCol;
          const inp = form.querySelector('.kwl-add-in');
          const text = inp.value.trim();
          if (!text) return;
          if (!Array.isArray(d[colKey])) d[colKey] = [];
          d[colKey].push({ id: U.uid('kwl'), text, answered: false });
          U.SoundFX.play('pop');
          ctx.save();
          render();
          body.querySelector(`[data-add-col="${colKey}"] .kwl-add-in`)?.focus();
        });
      });
    }

    body.addEventListener('click', (e) => {
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (!act) return;

      if (act === 'clear') {
        if ((d.k.length + d.w.length + d.l.length) > 0 && !window.confirm('Clear all entries from this KWL Chart?')) return;
        d.k = [];
        d.w = [];
        d.l = [];
        ctx.save();
        render();
        return;
      }

      if (act === 'export') {
        const lines = [
          `Hosford Middle School — KWL Chart`,
          `Topic: ${d.topic || '(Untitled Topic)'}`,
          `Date: ${new Date().toLocaleDateString()}`,
          '',
          'K — WHAT WE KNOW:',
          ...(d.k.length ? d.k.map((i) => `- ${i.text}`) : ['(none)']),
          '',
          'W — WANT TO KNOW:',
          ...(d.w.length ? d.w.map((i) => `- [${i.answered ? 'x' : ' '}] ${i.text}`) : ['(none)']),
          '',
          'L — WHAT WE LEARNED:',
          ...(d.l.length ? d.l.map((i) => `- ${i.text}`) : ['(none)'])
        ];
        const blob = new Blob([lines.join('\n')], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `hosford-kwl-${(d.topic || 'chart').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32)}.txt`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        U.toast('Exported KWL Chart (.txt)');
        return;
      }

      const colEl = e.target.closest('[data-col]');
      const itemEl = e.target.closest('[data-kid]');
      if (!colEl || !itemEl) return;
      const colKey = colEl.dataset.col;
      const kid = itemEl.dataset.kid;

      if (act === 'del') {
        d[colKey] = (d[colKey] || []).filter((x) => x.id !== kid);
        ctx.save();
        render();
      } else if (act === 'chk') {
        const item = (d[colKey] || []).find((x) => x.id === kid);
        if (item) {
          item.answered = e.target.checked;
          if (item.answered) U.SoundFX.play('pop');
          ctx.save();
          render();
        }
      }
    });

    render();
  };

  // ------------------------------------------------------------------------
  // 41. SENTENCE STARTERS & ACADEMIC SENTENCE FRAMES
  // ------------------------------------------------------------------------
  const BUILTIN_FRAMES = [
    { id: 'sf1', cat: 'Agree & Build', text: 'I agree with ______ because ______.' },
    { id: 'sf2', cat: 'Agree & Build', text: 'Building on ______’s idea, I also noticed ______.' },
    { id: 'sf3', cat: 'Agree & Build', text: 'Another piece of evidence that supports this is ______.' },
    { id: 'sf4', cat: 'Disagree', text: 'I see your point, however I think ______ because ______.' },
    { id: 'sf5', cat: 'Disagree', text: 'I respectfully disagree because the evidence shows ______.' },
    { id: 'sf6', cat: 'Disagree', text: 'Have we considered the possibility that ______?' },
    { id: 'sf7', cat: 'Evidence', text: 'According to the text/data, ______ shows that ______.' },
    { id: 'sf8', cat: 'Evidence', text: 'My evidence for this claim is ______, which proves ______.' },
    { id: 'sf9', cat: 'Evidence', text: 'This detail is important because ______.' },
    { id: 'sf10', cat: 'Question', text: 'Could you explain what you mean by ______?' },
    { id: 'sf11', cat: 'Question', text: 'Can you give an example of ______?' },
    { id: 'sf12', cat: 'Question', text: 'One question I still have is ______.' },
    { id: 'sf13', cat: 'Summarize', text: 'The main takeaway from today’s lesson is ______.' },
    { id: 'sf14', cat: 'Summarize', text: 'In my own words, this concept means ______.' },
    { id: 'sf15', cat: 'Summarize', text: 'First ______, then ______, which resulted in ______.' }
  ];

  W.sentenceStarters = function (body, widget, ctx) {
    const CATS = ['All', 'Agree & Build', 'Disagree', 'Evidence', 'Question', 'Summarize', 'Custom'];
    const d = widget.data = Object.assign({
      activeCat: 'All',
      spotlightId: 'sf1',
      fontSize: 22,
      customFrames: []
    }, widget.data);

    function allFrames() {
      return [...d.customFrames, ...BUILTIN_FRAMES];
    }

    function render() {
      const pool = allFrames();
      const filtered = d.activeCat === 'All'
        ? pool
        : pool.filter((f) => f.cat === d.activeCat);
      const spot = pool.find((f) => f.id === d.spotlightId) || filtered[0] || pool[0];

      body.innerHTML = `
        <div class="w-toolbar" style="justify-content:space-between">
          <div class="w-pill-row" style="justify-content:flex-start;gap:4px">
            ${CATS.map((c) => `<button type="button" class="w-chip ${d.activeCat === c ? 'active' : ''}" data-cat="${c}">${c}</button>`).join('')}
          </div>
          <div class="btn-row" style="gap:4px">
            <button type="button" class="rich-btn" data-act="smaller" title="Smaller spotlight text">A−</button>
            <button type="button" class="rich-btn" data-act="larger" title="Larger spotlight text">A+</button>
          </div>
        </div>

        ${spot ? `
          <div class="sf-spotlight">
            <div class="sf-spot-eyebrow">${U.escapeHtml(spot.cat)} · Active Sentence Frame</div>
            <div class="sf-spot-text" style="font-size:${d.fontSize}px">“${U.escapeHtml(spot.text)}”</div>
          </div>
        ` : ''}

        <div class="sf-list">
          ${filtered.length ? filtered.map((f) => `
            <div class="sf-row ${spot && f.id === spot.id ? 'is-active' : ''}" data-fid="${f.id}">
              <button type="button" class="sf-pick-btn" data-act="pick">
                <span class="sf-cat-tag">${U.escapeHtml(f.cat)}</span>
                <span class="sf-text">${U.escapeHtml(f.text)}</span>
              </button>
              ${f.cat === 'Custom' ? `<button type="button" class="w-btn" data-act="del" title="Remove frame">${U.ICONS.close}</button>` : ''}
            </div>
          `).join('') : '<div class="muted-text" style="text-align:center;padding:14px">No custom sentence frames yet — add one below!</div>'}
        </div>

        <form data-el="addForm" style="display:flex;gap:5px;margin-top:8px;padding-top:8px;border-top:1px solid var(--widget-border)">
          <input type="text" class="text-input" data-el="frameIn" placeholder="Add custom sentence starter (e.g., Based on the lab, I predict ____)..." style="flex:1;padding:5px 8px;font-size:0.79rem">
          <button type="submit" class="btn-sm primary">+ Add</button>
        </form>
      `;

      body.querySelector('[data-el="addForm"]').addEventListener('submit', (e) => {
        e.preventDefault();
        const inp = body.querySelector('[data-el="frameIn"]');
        const text = inp.value.trim();
        if (!text) return;
        const item = { id: U.uid('sfc'), cat: 'Custom', text };
        d.customFrames.unshift(item);
        d.spotlightId = item.id;
        U.SoundFX.play('pop');
        ctx.save();
        render();
      });
    }

    body.addEventListener('click', (e) => {
      const catBtn = e.target.closest('[data-cat]');
      if (catBtn) {
        d.activeCat = catBtn.dataset.cat;
        ctx.save();
        render();
        return;
      }
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (!act) return;
      if (act === 'smaller') {
        d.fontSize = Math.max(15, d.fontSize - 2);
        ctx.save();
        render();
      } else if (act === 'larger') {
        d.fontSize = Math.min(38, d.fontSize + 2);
        ctx.save();
        render();
      } else if (act === 'pick') {
        d.spotlightId = e.target.closest('[data-fid]').dataset.fid;
        U.SoundFX.play('pop');
        ctx.save();
        render();
      } else if (act === 'del') {
        const fid = e.target.closest('[data-fid]').dataset.fid;
        d.customFrames = d.customFrames.filter((f) => f.id !== fid);
        ctx.save();
        render();
      }
    });

    render();
  };

  // ------------------------------------------------------------------------
  // 42. CLASSROOM JOBS (Middle School Leadership Roles · Initials Only)
  // ------------------------------------------------------------------------
  W.classroomJobs = function (body, widget, ctx) {
    const rosters = ctx.getRosters();
    const d = widget.data = Object.assign({
      rosterId: rosters[0]?.id || '',
      rotationOffset: 0,
      jobs: [
        { id: 'jb1', title: 'Materials Manager', desc: 'Distributes & collects supplies', student: '' },
        { id: 'jb2', title: 'Tech & Cart Helper', desc: 'Checks Chromebooks & chargers', student: '' },
        { id: 'jb3', title: 'Agenda & Board Scribe', desc: 'Checks off agenda & updates board', student: '' },
        { id: 'jb4', title: 'Timekeeper', desc: 'Gives 2-minute wrap-up cues', student: '' },
        { id: 'jb5', title: 'Clean-Up Captain', desc: 'Checks aisles, desks & recycling', student: '' },
        { id: 'jb6', title: 'Absent Buddy', desc: 'Saves handouts for absent peers', student: '' }
      ]
    }, widget.data);

    function getActiveRoster() {
      const list = ctx.getRosters();
      return list.find((r) => r.id === d.rosterId) || list[0] || { id: '', name: 'Period 1', names: [] };
    }

    function rotateAssignments(shuffle = false) {
      const roster = getActiveRoster();
      if (!roster.names.length) {
        U.toast('Add student initials in Rosters first!');
        return;
      }
      let pool = roster.names.slice();
      if (shuffle) {
        for (let i = pool.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [pool[i], pool[j]] = [pool[j], pool[i]];
        }
      } else {
        d.rotationOffset = (d.rotationOffset + 1) % pool.length;
        pool = [...pool.slice(d.rotationOffset), ...pool.slice(0, d.rotationOffset)];
      }
      d.jobs.forEach((job, idx) => {
        job.student = pool[idx % pool.length] || '';
      });
      U.SoundFX.play('pop');
      ctx.save();
    }

    function render() {
      const list = ctx.getRosters();
      const active = getActiveRoster();
      d.rosterId = active.id;

      body.innerHTML = `
        <div class="w-toolbar" style="justify-content:space-between">
          <select class="select-input" data-el="rosterSel" style="flex:1;min-width:110px;padding:5px 8px;font-size:0.78rem" aria-label="Select roster">
            ${list.map((r) => `<option value="${U.escapeHtml(r.id)}" ${r.id === active.id ? 'selected' : ''}>${U.escapeHtml(r.name)} (${r.names.length})</option>`).join('')}
          </select>
          <div class="btn-row" style="gap:5px">
            <button type="button" class="btn-sm primary" data-act="rotate" title="Rotate jobs to next students in roster">Rotate Jobs</button>
            <button type="button" class="btn-sm" data-act="shuffle" title="Randomly assign jobs from roster">Random</button>
            <button type="button" class="w-chip" data-act="clearAssigned">Clear</button>
          </div>
        </div>

        <div class="muted-text" style="font-size:0.72rem;margin-bottom:7px">
          <strong>Privacy reminder:</strong> Use student initials or nicknames only (no full names).
        </div>

        <div class="jobs-grid">
          ${d.jobs.map((job) => `
            <div class="job-card" data-jid="${job.id}">
              <div class="job-head">
                <strong class="job-title">${U.escapeHtml(job.title)}</strong>
                <button type="button" class="w-btn" data-act="delJob" title="Remove job">${U.ICONS.close}</button>
              </div>
              <div class="job-desc">${U.escapeHtml(job.desc)}</div>
              <input type="text" class="text-input job-student-in" value="${U.escapeHtml(job.student)}"
                maxlength="12" placeholder="Initials / Nickname" aria-label="${U.escapeHtml(job.title)} student">
            </div>
          `).join('')}
        </div>

        <form data-el="addJobForm" style="display:flex;gap:5px;margin-top:8px;padding-top:8px;border-top:1px solid var(--widget-border)">
          <input type="text" class="text-input" data-el="jobTitleIn" placeholder="New job title..." style="flex:1;padding:5px 8px;font-size:0.78rem">
          <input type="text" class="text-input" data-el="jobDescIn" placeholder="Short duty..." style="flex:1;padding:5px 8px;font-size:0.78rem">
          <button type="submit" class="btn-sm primary">+ Job</button>
        </form>
      `;

      body.querySelector('[data-el="rosterSel"]').addEventListener('change', (e) => {
        d.rosterId = e.target.value;
        ctx.save();
        render();
      });

      body.querySelectorAll('.job-student-in').forEach((inp) => {
        inp.addEventListener('change', () => {
          const jid = inp.closest('[data-jid]').dataset.jid;
          const job = d.jobs.find((j) => j.id === jid);
          if (job) { job.student = inp.value.trim(); ctx.save(); }
        });
      });

      body.querySelector('[data-el="addJobForm"]').addEventListener('submit', (e) => {
        e.preventDefault();
        const title = body.querySelector('[data-el="jobTitleIn"]').value.trim();
        const desc = body.querySelector('[data-el="jobDescIn"]').value.trim() || 'Classroom leadership role';
        if (!title) return;
        d.jobs.push({ id: U.uid('jb'), title, desc, student: '' });
        U.SoundFX.play('pop');
        ctx.save();
        render();
      });
    }

    body.addEventListener('click', (e) => {
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (!act) return;
      if (act === 'rotate') {
        rotateAssignments(false);
        render();
      } else if (act === 'shuffle') {
        rotateAssignments(true);
        render();
      } else if (act === 'clearAssigned') {
        d.jobs.forEach((j) => { j.student = ''; });
        ctx.save();
        render();
      } else if (act === 'delJob') {
        const jid = e.target.closest('[data-jid]').dataset.jid;
        d.jobs = d.jobs.filter((j) => j.id !== jid);
        ctx.save();
        render();
      }
    });

    render();
  };

  // ------------------------------------------------------------------------
  // 43. LIVE WEATHER WIDGET (SE Portland / Hosford Middle School · Open-Meteo)
  // ------------------------------------------------------------------------
  W.weather = function (body, widget, ctx) {
    function renderWeather(data) {
      const cur = data.current || {};
      const daily = data.daily || {};
      const desc = U.WeatherService.describe(cur.weather_code);
      const temp = Math.round(cur.temperature_2m ?? 0);
      const feels = Math.round(cur.apparent_temperature ?? temp);
      const wind = Math.round(cur.wind_speed_10m ?? 0);
      const hi = Math.round(daily.temperature_2m_max?.[0] ?? temp);
      const lo = Math.round(daily.temperature_2m_min?.[0] ?? temp);
      const rainPct = Math.round(daily.precipitation_probability_max?.[0] ?? cur.precipitation_probability ?? 0);

      const daysHtml = (daily.time || []).slice(0, 5).map((iso, i) => {
        const dt = new Date(`${iso}T12:00:00`);
        const dow = i === 0 ? 'Today' : new Intl.DateTimeFormat('en-US', { weekday: 'short' }).format(dt);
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
            <span class="wx-day-rain">${dRain}%</span>
          </div>
        `;
      }).join('');

      body.innerHTML = `
        <div class="wx-hero">
          <div class="wx-hero-left">
            <span class="wx-big-icon">${desc.icon}</span>
            <div>
              <div class="wx-big-temp">${temp}°F</div>
              <div class="wx-cond">${U.escapeHtml(desc.label)} · SE Portland</div>
            </div>
          </div>
          <div class="wx-stats">
            <span>Feels ${feels}°F</span>
            <span>H ${hi}° · L ${lo}°</span>
            <span>Rain ${rainPct}% · ${wind} mph</span>
          </div>
        </div>
        <div class="wx-advisory ${desc.rain || rainPct >= 50 ? 'is-rain' : ''}">
          ${desc.rain || rainPct >= 50
            ? 'Rain / Wet Weather Advisory — check covered lunch & recess areas.'
            : 'Clear / Mild Conditions — great weather for outdoor Husky recess!'}
        </div>
        <div class="wx-5day">${daysHtml}</div>
        <div style="display:flex;justify-content:flex-end;margin-top:8px">
          <button type="button" class="w-chip" data-act="refresh">Refresh Live</button>
        </div>
      `;
    }

    async function load(force = false) {
      body.innerHTML = `<div class="muted-text" style="text-align:center;padding:24px">Loading live SE Portland weather...</div>`;
      try {
        const data = await U.WeatherService.fetchLive(force);
        renderWeather(data);
      } catch (_) {
        body.innerHTML = `
          <div class="media-dropzone">
            <strong>Weather Unavailable Offline</strong>
            <div class="muted-text">Connect to internet to load live SE Portland weather from Open-Meteo.</div>
            <button type="button" class="btn-sm primary" data-act="refresh">Retry</button>
          </div>
        `;
      }
    }

    body.addEventListener('click', (e) => {
      if (e.target.closest('[data-act="refresh"]')) load(true);
    });

    load(false);
  };

  // ------------------------------------------------------------------------
  // 44. EXIT TICKET TOOL (Prompt, Presets, Turn-In Mode, Timer & Optional QR)
  // ------------------------------------------------------------------------
  W.exitTicket = function (body, widget, ctx) {
    const PRESETS = [
      { label: '3-2-1 Reflection', text: 'Write 3 things you learned today, 2 questions you still have, and 1 connection to real life.' },
      { label: 'Takeaway + Question', text: 'What is your biggest takeaway from today’s lesson, and what is one question you still have?' },
      { label: 'Explain to a Friend', text: 'Explain today’s key concept in 2–3 sentences as if you were teaching an absent friend.' },
      { label: 'Confidence 1–4', text: 'Rate your confidence (1–4) on today’s learning target and explain why in one sentence.' }
    ];

    const TURN_INS = [
      'Paper Slip → Period Tray',
      'Google Classroom / Canvas',
      'Sticky Note on Door',
      'Notebook Check at Desk'
    ];

    const d = widget.data = Object.assign({
      prompt: '',
      turnIn: TURN_INS[0],
      qrUrl: '',
      showQr: false,
      fontSize: 21,
      timerSec: 180
    }, widget.data);

    let running = false;
    let remaining = d.timerSec;
    let iv = null;

    function stopTimer() {
      clearInterval(iv);
      iv = null;
      running = false;
    }

    function updateTimerLabel() {
      const el = body.querySelector('[data-el="etClock"]');
      const btn = body.querySelector('[data-act="toggleTimer"]');
      if (el) el.textContent = U.formatDurationMMSS(remaining);
      if (btn) btn.textContent = running ? 'Pause' : 'Start';
    }

    function render() {
      body.innerHTML = `
        <div class="et-top-strip">
          <div class="et-timer-bar">
            <span class="et-badge">EXIT TICKET</span>
            <span class="big-digits et-clock" data-el="etClock">${U.formatDurationMMSS(remaining)}</span>
            <button type="button" class="w-chip" data-tsec="120">2m</button>
            <button type="button" class="w-chip" data-tsec="180">3m</button>
            <button type="button" class="w-chip" data-tsec="300">5m</button>
            <button type="button" class="btn-sm primary" data-act="toggleTimer" style="padding:3px 10px">${running ? 'Pause' : 'Start'}</button>
          </div>
          <div class="btn-row" style="gap:4px">
            <button type="button" class="rich-btn" data-act="smaller">A−</button>
            <button type="button" class="rich-btn" data-act="larger">A+</button>
            <button type="button" class="w-chip ${d.showQr ? 'active' : ''}" data-act="toggleQr">QR Link</button>
          </div>
        </div>

        <div class="et-presets">
          ${PRESETS.map((p, i) => `<button type="button" class="w-chip" data-preset-idx="${i}">${p.label}</button>`).join('')}
        </div>

        <div class="et-main-area ${d.showQr ? 'with-qr' : ''}">
          <textarea class="lt-target-input et-prompt-in" data-el="promptIn" rows="4"
            style="font-size:${d.fontSize}px"
            placeholder="Type today's Exit Ticket question (or pick a preset above)...">${U.escapeHtml(d.prompt)}</textarea>
          ${d.showQr ? `
            <div class="et-qr-side">
              <canvas data-el="etQrCanvas" aria-label="Exit Ticket QR Code"></canvas>
              <input type="url" class="text-input" data-el="qrIn" value="${U.escapeHtml(d.qrUrl)}" placeholder="Paste form/link URL..." style="padding:4px 6px;font-size:0.72rem;margin-top:5px">
            </div>
          ` : ''}
        </div>

        <div class="et-turnin-bar">
          <span class="muted-text" style="font-weight:700;font-size:0.73rem;white-space:nowrap">Turn In:</span>
          <select class="select-input" data-el="turnInSel" style="flex:1;padding:5px 8px;font-size:0.78rem;font-weight:700" aria-label="Turn in instructions">
            ${TURN_INS.map((t) => `<option value="${U.escapeHtml(t)}" ${d.turnIn === t ? 'selected' : ''}>${U.escapeHtml(t)}</option>`).join('')}
          </select>
        </div>
      `;

      body.querySelector('[data-el="promptIn"]').addEventListener('input', (e) => {
        d.prompt = e.target.value;
        ctx.save();
      });

      body.querySelector('[data-el="turnInSel"]').addEventListener('change', (e) => {
        d.turnIn = e.target.value;
        ctx.save();
      });

      if (d.showQr) {
        const c = body.querySelector('[data-el="etQrCanvas"]');
        const qIn = body.querySelector('[data-el="qrIn"]');
        const paintQr = () => U.QRCodeEngine.renderToCanvas(c, d.qrUrl || 'https://classroom.google.com', 120);
        paintQr();
        qIn.addEventListener('input', () => {
          d.qrUrl = qIn.value;
          paintQr();
          ctx.save();
        });
      }
    }

    body.addEventListener('click', (e) => {
      const pIdx = e.target.closest('[data-preset-idx]');
      if (pIdx) {
        d.prompt = PRESETS[Number(pIdx.dataset.presetIdx)].text;
        U.SoundFX.play('pop');
        ctx.save();
        render();
        return;
      }
      const tBtn = e.target.closest('[data-tsec]');
      if (tBtn) {
        stopTimer();
        d.timerSec = Number(tBtn.dataset.tsec);
        remaining = d.timerSec;
        ctx.save();
        updateTimerLabel();
        return;
      }
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (!act) return;
      if (act === 'smaller') {
        d.fontSize = Math.max(14, d.fontSize - 2);
        ctx.save();
        render();
      } else if (act === 'larger') {
        d.fontSize = Math.min(38, d.fontSize + 2);
        ctx.save();
        render();
      } else if (act === 'toggleQr') {
        d.showQr = !d.showQr;
        ctx.save();
        render();
      } else if (act === 'toggleTimer') {
        if (running) {
          stopTimer();
          updateTimerLabel();
        } else {
          if (remaining <= 0) remaining = d.timerSec;
          running = true;
          updateTimerLabel();
          iv = setInterval(() => {
            remaining--;
            if (remaining <= 0) {
              remaining = 0;
              stopTimer();
              U.SoundFX.play('chime');
              U.toast('Exit Ticket time is up!');
            }
            updateTimerLabel();
          }, 1000);
        }
      }
    });

    render();
    ctx.onCleanup(() => stopTimer());
  };

  // ------------------------------------------------------------------------
  // 45. CLASSROOM POINTS TRACKER (By Student Initials & By Group)
  // ------------------------------------------------------------------------
  W.pointsTracker = function (body, widget, ctx) {
    const rosters = ctx.getRosters();
    const d = widget.data = Object.assign({
      mode: 'student', // 'student' | 'group'
      rosterId: rosters[0]?.id || '',
      studentScores: {},
      groups: [
        { id: 'gp1', name: 'Table 1', score: 0 },
        { id: 'gp2', name: 'Table 2', score: 0 },
        { id: 'gp3', name: 'Table 3', score: 0 },
        { id: 'gp4', name: 'Table 4', score: 0 },
        { id: 'gp5', name: 'Table 5', score: 0 },
        { id: 'gp6', name: 'Table 6', score: 0 }
      ]
    }, widget.data);

    function getActiveRoster() {
      const list = ctx.getRosters();
      return list.find((r) => r.id === d.rosterId) || list[0] || { id: '', name: 'Period 1', names: [] };
    }

    function render() {
      const list = ctx.getRosters();
      const active = getActiveRoster();
      d.rosterId = active.id;

      const totalPts = d.mode === 'student'
        ? active.names.reduce((s, n) => s + (d.studentScores[n] || 0), 0)
        : d.groups.reduce((s, g) => s + (g.score || 0), 0);

      body.innerHTML = `
        <div class="w-toolbar" style="justify-content:space-between">
          <div class="btn-row" style="gap:4px">
            <button type="button" class="w-chip ${d.mode === 'student' ? 'active' : ''}" data-pmode="student">By Student</button>
            <button type="button" class="w-chip ${d.mode === 'group' ? 'active' : ''}" data-pmode="group">By Group</button>
          </div>
          <div class="btn-row" style="gap:5px">
            <span class="rules-score-pill">Total: ${totalPts}</span>
            <button type="button" class="w-chip" data-act="resetPts">Reset</button>
          </div>
        </div>

        ${d.mode === 'student' ? `
          <div style="display:flex;align-items:center;gap:6px;margin-bottom:8px">
            <select class="select-input" data-el="rosterSel" style="flex:1;padding:4px 8px;font-size:0.78rem" aria-label="Select roster">
              ${list.map((r) => `<option value="${U.escapeHtml(r.id)}" ${r.id === active.id ? 'selected' : ''}>${U.escapeHtml(r.name)} (${r.names.length})</option>`).join('')}
            </select>
            <button type="button" class="btn-sm" data-act="editRosters">Edit Roster</button>
          </div>
          <div class="pts-student-grid">
            ${active.names.map((nm) => {
              const sc = d.studentScores[nm] || 0;
              return `
                <div class="pts-card ${sc > 0 ? 'has-pts' : ''}" data-sname="${U.escapeHtml(nm)}">
                  <span class="pts-name">${U.escapeHtml(nm)}</span>
                  <strong class="pts-val">${sc}</strong>
                  <div class="pts-btns">
                    <button type="button" class="pts-btn" data-sdelta="-1">−</button>
                    <button type="button" class="pts-btn plus" data-sdelta="1">+1</button>
                  </div>
                </div>
              `;
            }).join('') || '<div class="muted-text" style="grid-column:1/-1;text-align:center;padding:16px">Add student initials in Rosters to track student points.</div>'}
          </div>
        ` : `
          <div class="pts-group-grid">
            ${d.groups.map((g) => `
              <div class="pts-group-card" data-gid="${g.id}">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:4px">
                  <input type="text" class="pts-group-name" value="${U.escapeHtml(g.name)}" aria-label="Group name">
                  ${d.groups.length > 2 ? `<button type="button" class="w-btn" data-act="delGrp" title="Remove group">${U.ICONS.close}</button>` : ''}
                </div>
                <strong class="pts-group-val">${g.score}</strong>
                <div class="pts-btns">
                  <button type="button" class="pts-btn" data-gdelta="-1">−1</button>
                  <button type="button" class="pts-btn plus" data-gdelta="1">+1</button>
                  <button type="button" class="pts-btn" data-gdelta="5">+5</button>
                </div>
              </div>
            `).join('')}
          </div>
          <div style="display:flex;justify-content:flex-end;margin-top:8px">
            <button type="button" class="btn-sm" data-act="addGrp">+ Add Group</button>
          </div>
        `}
      `;

      const rSel = body.querySelector('[data-el="rosterSel"]');
      if (rSel) {
        rSel.addEventListener('change', (e) => {
          d.rosterId = e.target.value;
          ctx.save();
          render();
        });
      }
      body.querySelectorAll('.pts-group-name').forEach((inp) => {
        inp.addEventListener('change', () => {
          const gid = inp.closest('[data-gid]').dataset.gid;
          const g = d.groups.find((x) => x.id === gid);
          if (g) { g.name = inp.value.trim() || g.name; ctx.save(); }
        });
      });
    }

    body.addEventListener('click', (e) => {
      const mBtn = e.target.closest('[data-pmode]');
      if (mBtn) {
        d.mode = mBtn.dataset.pmode;
        ctx.save();
        render();
        return;
      }
      const sBtn = e.target.closest('[data-sdelta]');
      if (sBtn) {
        const nm = sBtn.closest('[data-sname]').dataset.sname;
        const delta = Number(sBtn.dataset.sdelta);
        d.studentScores[nm] = Math.max(0, (d.studentScores[nm] || 0) + delta);
        if (delta > 0) U.SoundFX.play('pop');
        ctx.save();
        render();
        return;
      }
      const gBtn = e.target.closest('[data-gdelta]');
      if (gBtn) {
        const gid = gBtn.closest('[data-gid]').dataset.gid;
        const g = d.groups.find((x) => x.id === gid);
        if (g) {
          const delta = Number(gBtn.dataset.gdelta);
          g.score = Math.max(0, g.score + delta);
          if (delta > 0) U.SoundFX.play('pop');
          ctx.save();
          render();
        }
        return;
      }
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (act === 'editRosters') {
        ctx.openRosters();
      } else if (act === 'addGrp') {
        d.groups.push({ id: U.uid('gp'), name: `Table ${d.groups.length + 1}`, score: 0 });
        ctx.save();
        render();
      } else if (act === 'delGrp') {
        const gid = e.target.closest('[data-gid]').dataset.gid;
        d.groups = d.groups.filter((x) => x.id !== gid);
        ctx.save();
        render();
      } else if (act === 'resetPts') {
        if (d.mode === 'student') d.studentScores = {};
        else d.groups.forEach((g) => { g.score = 0; });
        ctx.save();
        render();
      }
    });

    render();
  };

  // ------------------------------------------------------------------------
  // 46. ENTRY TASK TOOL (Do Now Prompt, Materials Needed & Start Timer)
  // ------------------------------------------------------------------------
  W.entryTask = function (body, widget, ctx) {
    const ENTRY_PRESETS = [
      { label: 'Notice & Wonder', text: 'Look at the prompt/image on the board and write 2 things you NOTICE and 1 thing you WONDER.' },
      { label: 'Quick Review', text: 'Without checking your notes first, summarize 2 key ideas from yesterday’s lesson in your notebook.' },
      { label: 'Warm-Up Problem', text: 'Copy today’s warm-up question into your notebook and try at least one strategy before the timer ends.' },
      { label: 'Silent Reading', text: 'Take out your independent reading book and read silently until the entry timer chimes.' }
    ];

    const ALL_MATERIALS = ['Notebook', 'Pencil', 'Chromebook', 'Handout', 'Devices Away', 'Planner'];

    const d = widget.data = Object.assign({
      prompt: '',
      materials: ['Notebook', 'Pencil', 'Devices Away'],
      fontSize: 21,
      timerSec: 300
    }, widget.data);

    let running = false;
    let remaining = d.timerSec;
    let iv = null;

    function stopTimer() {
      clearInterval(iv);
      iv = null;
      running = false;
    }

    function updateTimerLabel() {
      const el = body.querySelector('[data-el="enClock"]');
      const btn = body.querySelector('[data-act="toggleTimer"]');
      if (el) el.textContent = U.formatDurationMMSS(remaining);
      if (btn) btn.textContent = running ? 'Pause' : 'Start';
    }

    function render() {
      const matSet = new Set(d.materials || []);
      body.innerHTML = `
        <div class="et-top-strip">
          <div class="et-timer-bar">
            <span class="et-badge" style="background:#059669">ENTRY TASK</span>
            <span class="big-digits et-clock" data-el="enClock">${U.formatDurationMMSS(remaining)}</span>
            <button type="button" class="w-chip" data-tsec="180">3m</button>
            <button type="button" class="w-chip" data-tsec="300">5m</button>
            <button type="button" class="w-chip" data-tsec="420">7m</button>
            <button type="button" class="btn-sm primary" data-act="toggleTimer" style="padding:3px 10px">${running ? 'Pause' : 'Start'}</button>
          </div>
          <div class="btn-row" style="gap:4px">
            <button type="button" class="rich-btn" data-act="smaller">A−</button>
            <button type="button" class="rich-btn" data-act="larger">A+</button>
          </div>
        </div>

        <div class="et-presets">
          ${ENTRY_PRESETS.map((p, i) => `<button type="button" class="w-chip" data-preset-idx="${i}">${p.label}</button>`).join('')}
        </div>

        <textarea class="lt-target-input et-prompt-in" data-el="promptIn" rows="4"
          style="font-size:${d.fontSize}px;margin-bottom:9px"
          placeholder="Type today's Entry Task / Do Now directions (or pick a preset above)...">${U.escapeHtml(d.prompt)}</textarea>

        <div class="entry-materials-box">
          <span class="lt-eyebrow" style="display:block;margin-bottom:5px">Materials Needed at Your Desk</span>
          <div class="w-pill-row" style="justify-content:flex-start;gap:5px">
            ${ALL_MATERIALS.map((m) => `
              <button type="button" class="w-chip ${matSet.has(m) ? 'active' : ''}" data-mat="${U.escapeHtml(m)}">
                ${matSet.has(m) ? '✓ ' : ''}${U.escapeHtml(m)}
              </button>
            `).join('')}
          </div>
        </div>
      `;

      body.querySelector('[data-el="promptIn"]').addEventListener('input', (e) => {
        d.prompt = e.target.value;
        ctx.save();
      });
    }

    body.addEventListener('click', (e) => {
      const pIdx = e.target.closest('[data-preset-idx]');
      if (pIdx) {
        d.prompt = ENTRY_PRESETS[Number(pIdx.dataset.presetIdx)].text;
        U.SoundFX.play('pop');
        ctx.save();
        render();
        return;
      }
      const mBtn = e.target.closest('[data-mat]');
      if (mBtn) {
        const m = mBtn.dataset.mat;
        if (d.materials.includes(m)) d.materials = d.materials.filter((x) => x !== m);
        else d.materials.push(m);
        ctx.save();
        render();
        return;
      }
      const tBtn = e.target.closest('[data-tsec]');
      if (tBtn) {
        stopTimer();
        d.timerSec = Number(tBtn.dataset.tsec);
        remaining = d.timerSec;
        ctx.save();
        updateTimerLabel();
        return;
      }
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (act === 'smaller') {
        d.fontSize = Math.max(14, d.fontSize - 2);
        ctx.save();
        render();
      } else if (act === 'larger') {
        d.fontSize = Math.min(38, d.fontSize + 2);
        ctx.save();
        render();
      } else if (act === 'toggleTimer') {
        if (running) {
          stopTimer();
          updateTimerLabel();
        } else {
          if (remaining <= 0) remaining = d.timerSec;
          running = true;
          updateTimerLabel();
          iv = setInterval(() => {
            remaining--;
            if (remaining <= 0) {
              remaining = 0;
              stopTimer();
              U.SoundFX.play('chime');
              U.toast('Entry Task time is up!');
            }
            updateTimerLabel();
          }, 1000);
        }
      }
    });

    render();
    ctx.onCleanup(() => stopTimer());
  };

  // ------------------------------------------------------------------------
  // 47. POSITIVE BEHAVIOR JAR (Period Goal + Smiley-Face Marbles)
  // ------------------------------------------------------------------------
  W.behaviorJar = function (body, widget, ctx) {
    const MARBLE_COLORS = [
      'radial-gradient(circle at 32% 28%, #93E5F8, #1B7D9B 62%, #0B4B5E)',
      'radial-gradient(circle at 32% 28%, #A7F3D0, #10B981 62%, #047857)',
      'radial-gradient(circle at 32% 28%, #FDE68A, #F59E0B 62%, #B45309)',
      'radial-gradient(circle at 32% 28%, #BFDBFE, #3B82F6 62%, #1D4ED8)',
      'radial-gradient(circle at 32% 28%, #DDD6FE, #8B5CF6 62%, #5B21B6)',
      'radial-gradient(circle at 32% 28%, #FBCFE8, #EC4899 62%, #BE185D)'
    ];

    const SMILEY_SVG = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="rgba(255,255,255,0.95)" stroke-width="2.2" stroke-linecap="round"><circle cx="9" cy="10" r="1.1" fill="rgba(255,255,255,0.95)" stroke="none"/><circle cx="15" cy="10" r="1.1" fill="rgba(255,255,255,0.95)" stroke="none"/><path d="M8.5 14.2c1 1.6 2.2 2.2 3.5 2.2s2.5-.6 3.5-2.2"/></svg>`;

    const d = widget.data = Object.assign({
      goalText: 'Period Goal: Earn 5 min music / choice time!',
      goalCount: 15,
      marbles: 5
    }, widget.data);

    function render(celebrate = false) {
      const goal = Math.max(1, Number(d.goalCount) || 15);
      const count = Math.max(0, Math.min(60, Number(d.marbles) || 0));
      const pct = Math.min(100, Math.round((count / goal) * 100));
      const reached = count >= goal;

      const marblesHtml = Array.from({ length: count }, (_, i) => `
        <div class="smiley-marble ${i === count - 1 && celebrate ? 'pop-in' : ''}"
          style="background:${MARBLE_COLORS[i % MARBLE_COLORS.length]}" title="Smiley Marble #${i + 1}">
          ${SMILEY_SVG}
        </div>
      `).join('');

      body.innerHTML = `
        <div class="jar-goal-bar">
          <input type="text" class="text-input jar-goal-in" data-el="goalTxt" value="${U.escapeHtml(d.goalText)}" placeholder="Set period goal / reward..." aria-label="Period behavior goal">
          <label class="jar-goal-num-wrap" title="Target marbles for this period">
            <span>Goal:</span>
            <input type="number" class="timer-num" data-el="goalNum" min="3" max="50" value="${goal}" style="width:48px">
          </label>
        </div>

        <div class="jar-stage">
          <div class="mason-jar ${reached ? 'goal-reached' : ''}">
            <div class="jar-lid"></div>
            <div class="jar-neck"></div>
            <div class="jar-glass">
              <div class="jar-goal-line" style="bottom:${Math.min(92, Math.max(20, (goal / Math.max(goal, count)) * 88))}%">
                <span>Goal: ${goal}</span>
              </div>
              <div class="jar-marbles-tray">${marblesHtml}</div>
            </div>
          </div>
          ${reached ? '<div class="jar-celebrate-banner">GOAL REACHED! WAY TO GO, HUSKIES!</div>' : ''}
        </div>

        <div class="jar-progress-row">
          <strong style="font-size:0.84rem">${count} / ${goal} Smiley Marbles</strong>
          <span class="muted-text" style="font-weight:700">${pct}%</span>
        </div>
        <div class="sdays-progress" style="margin:3px 0 9px"><div style="width:${pct}%"></div></div>

        <div class="btn-row" style="justify-content:center;flex-wrap:wrap">
          <button type="button" class="btn-sm danger-outline" data-delta="-1">−1 Marble</button>
          <button type="button" class="btn-sm primary" data-delta="1">+1 Smiley Marble</button>
          <button type="button" class="btn-sm" data-delta="3">+3</button>
          <button type="button" class="w-chip" data-act="resetJar">Reset</button>
        </div>
      `;

      body.querySelector('[data-el="goalTxt"]').addEventListener('input', (e) => {
        d.goalText = e.target.value;
        ctx.save();
      });
      body.querySelector('[data-el="goalNum"]').addEventListener('change', (e) => {
        d.goalCount = Math.max(3, Math.min(50, parseInt(e.target.value, 10) || 15));
        ctx.save();
        render(false);
      });
    }

    body.addEventListener('click', (e) => {
      const dBtn = e.target.closest('[data-delta]');
      if (dBtn) {
        const prev = d.marbles;
        const delta = Number(dBtn.dataset.delta);
        d.marbles = Math.max(0, Math.min(60, d.marbles + delta));
        if (delta > 0) {
          U.SoundFX.play(d.marbles >= d.goalCount && prev < d.goalCount ? 'fanfare' : 'pop');
          if (d.marbles >= d.goalCount && prev < d.goalCount) {
            U.triggerReaction('greatJob');
          }
        } else {
          U.SoundFX.play('alert');
        }
        ctx.save();
        render(delta > 0);
        return;
      }
      if (e.target.closest('[data-act="resetJar"]')) {
        d.marbles = 0;
        ctx.save();
        render(false);
      }
    });

    render(false);
  };

  // ------------------------------------------------------------------------
  // 48. WEEKLY PLANNER (Mon–Fri School Week Board)
  // ------------------------------------------------------------------------
  W.weeklyPlanner = function (body, widget, ctx) {
    const DAYS = [
      { key: 'mon', label: 'Mon', dow: 1 },
      { key: 'tue', label: 'Tue', dow: 2 },
      { key: 'wed', label: 'Wed', dow: 3 },
      { key: 'thu', label: 'Thu', dow: 4 },
      { key: 'fri', label: 'Fri', dow: 5 }
    ];

    const todayDow = new Date().getDay();
    const d = widget.data = Object.assign({
      weekTitle: `Week of ${new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(new Date())}`,
      days: { mon: [], tue: [], wed: [], thu: [], fri: [] }
    }, widget.data);

    function render() {
      body.innerHTML = `
        <div class="kwl-top-bar">
          <input type="text" class="text-input kwl-topic-in" data-el="weekIn" value="${U.escapeHtml(d.weekTitle)}" placeholder="Week title..." aria-label="Week title">
          <button type="button" class="w-chip" data-act="export">Export</button>
          <button type="button" class="w-chip" data-act="clear">Clear Week</button>
        </div>

        <div class="wp-grid">
          ${DAYS.map((day) => {
            const list = Array.isArray(d.days[day.key]) ? d.days[day.key] : [];
            const isToday = day.dow === todayDow;
            return `
              <section class="wp-col ${isToday ? 'is-today' : ''}" data-day="${day.key}">
                <header class="wp-col-head">
                  <strong>${day.label}</strong>
                  ${isToday ? '<span class="wp-today-pill">Today</span>' : `<span class="wp-cnt">${list.length}</span>`}
                </header>
                <div class="wp-items">
                  ${list.length ? list.map((it) => `
                    <div class="wp-item ${it.done ? 'is-done' : ''}" data-wid="${it.id}">
                      <input type="checkbox" ${it.done ? 'checked' : ''} data-act="chk" aria-label="Complete item">
                      <span class="wp-item-text">${U.escapeHtml(it.text)}</span>
                      <button type="button" class="w-btn" data-act="del" title="Remove">${U.ICONS.close}</button>
                    </div>
                  `).join('') : '<div class="kwl-empty">—</div>'}
                </div>
                <form class="wp-add-form" data-add-day="${day.key}">
                  <input type="text" class="text-input wp-add-in" placeholder="Add..." aria-label="Add to ${day.label}">
                  <button type="submit" class="btn-sm primary" style="padding:3px 7px">+</button>
                </form>
              </section>
            `;
          }).join('')}
        </div>
      `;

      body.querySelector('[data-el="weekIn"]').addEventListener('input', (e) => {
        d.weekTitle = e.target.value;
        ctx.save();
      });

      body.querySelectorAll('[data-add-day]').forEach((form) => {
        form.addEventListener('submit', (e) => {
          e.preventDefault();
          const dayKey = form.dataset.addDay;
          const inp = form.querySelector('.wp-add-in');
          const text = inp.value.trim();
          if (!text) return;
          if (!Array.isArray(d.days[dayKey])) d.days[dayKey] = [];
          d.days[dayKey].push({ id: U.uid('wp'), text, done: false });
          U.SoundFX.play('pop');
          ctx.save();
          render();
          body.querySelector(`[data-add-day="${dayKey}"] .wp-add-in`)?.focus();
        });
      });
    }

    body.addEventListener('click', (e) => {
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (!act) return;
      if (act === 'clear') {
        if (!window.confirm('Clear all items from this Weekly Planner?')) return;
        d.days = { mon: [], tue: [], wed: [], thu: [], fri: [] };
        ctx.save();
        render();
        return;
      }
      if (act === 'export') {
        const lines = [`Hosford Weekly Planner — ${d.weekTitle}`, ''];
        DAYS.forEach((day) => {
          lines.push(`${day.label.toUpperCase()}:`);
          const list = d.days[day.key] || [];
          if (!list.length) lines.push('  (none)');
          else list.forEach((i) => lines.push(`  - [${i.done ? 'x' : ' '}] ${i.text}`));
        });
        const blob = new Blob([lines.join('\n')], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `hosford-weekly-planner-${new Date().toISOString().slice(0, 10)}.txt`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        U.toast('Exported Weekly Planner (.txt)');
        return;
      }
      const dayEl = e.target.closest('[data-day]');
      const itemEl = e.target.closest('[data-wid]');
      if (!dayEl || !itemEl) return;
      const key = dayEl.dataset.day;
      const id = itemEl.dataset.wid;
      if (act === 'del') {
        d.days[key] = (d.days[key] || []).filter((x) => x.id !== id);
        ctx.save();
        render();
      } else if (act === 'chk') {
        const it = (d.days[key] || []).find((x) => x.id === id);
        if (it) { it.done = e.target.checked; ctx.save(); render(); }
      }
    });

    render();
  };

  // ------------------------------------------------------------------------
  // 49. VIRTUAL FRIDGE MAGNETS (Draggable Word & Letter Tiles)
  // ------------------------------------------------------------------------
  W.fridgeMagnets = function (body, widget, ctx) {
    const PACKS = {
      poetry: ['Go', 'Huskies', 'Friendship', 'Learning', 'Commitment', 'curious', 'spark', 'discover', 'together', 'brave', 'river', 'mountain', 'build', 'create', 'voice', 'dream', 'think', 'future', 'bright', 'and', 'the', 'is', 'we', 'can'],
      academic: ['Claim', 'Evidence', 'Reasoning', 'Observe', 'Pattern', 'System', 'Cause', 'Effect', 'Compare', 'Analyze', 'Model', 'Data', 'Hypothesis', 'Because', 'However', 'Therefore', 'Proves', 'Shows'],
      alphabet: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P', 'R', 'S', 'T', 'U', 'W', 'Y', '!', '?']
    };

    const COLORS = ['white', 'teal', 'amber', 'mint', 'coral'];

    function makePackTiles(packKey) {
      const words = PACKS[packKey] || PACKS.poetry;
      let curX = 12;
      let curY = 12;
      const maxRowW = 490;
      return words.map((word, idx) => {
        const estW = Math.max(36, word.length * 9 + 26);
        if (curX + estW > maxRowW) {
          curX = 12;
          curY += 40;
        }
        const tile = {
          id: U.uid('mg'),
          text: word,
          color: idx < 5 && packKey === 'poetry' ? 'teal' : 'white',
          x: curX,
          y: curY,
          rot: ((idx % 5) - 2) * 1.2
        };
        curX += estW + 8;
        return tile;
      });
    }

    const d = widget.data = Object.assign({
      pack: 'poetry',
      tiles: null
    }, widget.data);

    if (!Array.isArray(d.tiles) || !d.tiles.length) {
      d.tiles = makePackTiles(d.pack);
    }

    function render() {
      body.innerHTML = `
        <div class="w-toolbar" style="justify-content:space-between">
          <div class="btn-row" style="gap:4px">
            <button type="button" class="w-chip ${d.pack === 'poetry' ? 'active' : ''}" data-pack="poetry">Poetry &amp; Spirit</button>
            <button type="button" class="w-chip ${d.pack === 'academic' ? 'active' : ''}" data-pack="academic">Academic</button>
            <button type="button" class="w-chip ${d.pack === 'alphabet' ? 'active' : ''}" data-pack="alphabet">A–Z Tiles</button>
          </div>
          <div class="btn-row" style="gap:4px">
            <button type="button" class="w-chip" data-act="tidy">Tidy</button>
            <button type="button" class="w-chip" data-act="scatter">Scatter</button>
            <button type="button" class="w-chip" data-act="clearBoard">Clear</button>
          </div>
        </div>

        <div class="fridge-board" data-el="board" aria-label="Magnetic fridge board">
          ${d.tiles.map((t) => `
            <div class="magnet-tile c-${U.escapeHtml(t.color || 'white')}" data-mid="${t.id}"
              style="left:${t.x}px;top:${t.y}px;transform:rotate(${t.rot || 0}deg)" title="Drag magnet (double-click to remove)">
              ${U.escapeHtml(t.text)}
            </div>
          `).join('')}
        </div>

        <form data-el="addMagForm" style="display:flex;gap:5px;margin-top:8px">
          <input type="text" class="text-input" data-el="magIn" placeholder="Type a custom magnet word or letter..." style="flex:1;padding:5px 8px;font-size:0.79rem">
          <select class="select-input" data-el="magCol" style="width:auto;padding:4px 6px;font-size:0.75rem" aria-label="Magnet color">
            <option value="white">Classic White</option>
            <option value="teal">Hosford Teal</option>
            <option value="amber">Gold</option>
            <option value="mint">Mint</option>
            <option value="coral">Coral</option>
          </select>
          <button type="submit" class="btn-sm primary">+ Magnet</button>
        </form>
      `;

      const board = body.querySelector('[data-el="board"]');
      let topZ = 10;

      board.querySelectorAll('.magnet-tile').forEach((tileEl) => {
        tileEl.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          e.stopPropagation();
          tileEl.setPointerCapture(e.pointerId);
          tileEl.style.zIndex = String(++topZ);
          tileEl.classList.add('dragging');
          const mid = tileEl.dataset.mid;
          const tileObj = d.tiles.find((t) => t.id === mid);
          if (!tileObj) return;
          const startX = e.clientX;
          const startY = e.clientY;
          const origX = tileObj.x;
          const origY = tileObj.y;

          const onMove = (ev) => {
            const maxX = Math.max(10, board.clientWidth - tileEl.offsetWidth - 6);
            const maxY = Math.max(10, board.clientHeight - tileEl.offsetHeight - 6);
            tileObj.x = Math.max(4, Math.min(maxX, Math.round(origX + (ev.clientX - startX))));
            tileObj.y = Math.max(4, Math.min(maxY, Math.round(origY + (ev.clientY - startY))));
            tileEl.style.left = `${tileObj.x}px`;
            tileEl.style.top = `${tileObj.y}px`;
          };

          const onUp = () => {
            tileEl.classList.remove('dragging');
            tileEl.removeEventListener('pointermove', onMove);
            tileEl.removeEventListener('pointerup', onUp);
            tileEl.removeEventListener('pointercancel', onUp);
            ctx.save();
          };

          tileEl.addEventListener('pointermove', onMove);
          tileEl.addEventListener('pointerup', onUp);
          tileEl.addEventListener('pointercancel', onUp);
        });

        tileEl.addEventListener('dblclick', () => {
          const mid = tileEl.dataset.mid;
          d.tiles = d.tiles.filter((t) => t.id !== mid);
          ctx.save();
          render();
        });
      });

      body.querySelector('[data-el="addMagForm"]').addEventListener('submit', (e) => {
        e.preventDefault();
        const inp = body.querySelector('[data-el="magIn"]');
        const col = body.querySelector('[data-el="magCol"]').value || 'white';
        const txt = inp.value.trim();
        if (!txt) return;
        d.tiles.push({
          id: U.uid('mg'),
          text: txt,
          color: col,
          x: 20 + Math.floor(Math.random() * Math.max(80, (board.clientWidth || 380) - 120)),
          y: 16 + Math.floor(Math.random() * Math.max(60, (board.clientHeight || 200) - 55)),
          rot: (Math.random() - 0.5) * 4
        });
        U.SoundFX.play('pop');
        ctx.save();
        render();
      });
    }

    body.addEventListener('click', (e) => {
      const pBtn = e.target.closest('[data-pack]');
      if (pBtn) {
        d.pack = pBtn.dataset.pack;
        d.tiles = makePackTiles(d.pack);
        U.SoundFX.play('pop');
        ctx.save();
        render();
        return;
      }
      const act = e.target.closest('[data-act]')?.dataset.act;
      const board = body.querySelector('[data-el="board"]');
      if (act === 'tidy') {
        const bw = Math.max(240, board?.clientWidth || 460);
        const cols = Math.max(3, Math.floor((bw - 16) / 86));
        d.tiles.forEach((t, idx) => {
          t.x = 12 + (idx % cols) * 84;
          t.y = 12 + Math.floor(idx / cols) * 38;
          t.rot = 0;
        });
        ctx.save();
        render();
      } else if (act === 'scatter') {
        const bw = Math.max(200, (board?.clientWidth || 460) - 96);
        const bh = Math.max(120, (board?.clientHeight || 220) - 44);
        d.tiles.forEach((t) => {
          t.x = 10 + Math.floor(Math.random() * bw);
          t.y = 10 + Math.floor(Math.random() * bh);
          t.rot = Math.round((Math.random() - 0.5) * 10);
        });
        U.SoundFX.play('pop');
        ctx.save();
        render();
      } else if (act === 'clearBoard') {
        d.tiles = [];
        ctx.save();
        render();
      }
    });

    render();
  };

  // ------------------------------------------------------------------------
  // 50. TALK STRUCTURES (9 Middle-School Discussion Protocols + Turn Timer)
  // ------------------------------------------------------------------------
  const TALK_STRUCTURES = [
    {
      id: 'ab',
      name: 'A / B Partners',
      short: 'A/B Partners',
      voice: 'Partner Voice',
      accent: '#1B7D9B',
      steps: [
        'Partner A shares first while Partner B listens actively.',
        'At the chime, swap roles — Partner B shares & builds on Partner A.',
        'Be ready to share one takeaway from your partner.'
      ],
      hasSpeaker: true
    },
    {
      id: 'table',
      name: 'Table Group',
      short: 'Table Group',
      voice: 'Table Voice',
      accent: '#059669',
      steps: [
        'Take turns sharing around your table — one voice at a time.',
        'Invite quieter voices in and ask clarifying questions.',
        'Agree on 1–2 key ideas to represent your table.'
      ]
    },
    {
      id: 'standShare',
      name: 'Stand Up · Share Out · Sit Down',
      short: 'Stand & Share',
      voice: 'Whole Class',
      accent: '#D97706',
      steps: [
        'Everyone stands up with their notes or idea ready.',
        'Share one new idea (or listen closely until your idea is shared).',
        'Sit down once you or your group has contributed.'
      ]
    },
    {
      id: 'cruising',
      name: 'Cruising Around the Room',
      short: 'Room Cruise',
      voice: 'Mingle Voice',
      accent: '#7C3AED',
      steps: [
        'Stand up and cruise to a partner from a different table.',
        'Share your thinking and listen to theirs, then say thank you.',
        'On the signal, cruise to a brand-new partner!'
      ]
    },
    {
      id: 'tps',
      name: 'Think – Pair – Share',
      short: 'Think-Pair-Share',
      voice: 'Silent → Partner',
      accent: '#0284C7',
      steps: [
        'THINK: Silent independent thinking & jotting notes first.',
        'PAIR: Turn to your elbow partner and compare ideas.',
        'SHARE: Be ready to share with the whole class.'
      ]
    },
    {
      id: 'fourCorners',
      name: 'Four Corners',
      short: 'Four Corners',
      voice: 'Corner Group',
      accent: '#BE185D',
      steps: [
        'Move to the corner of the room that matches your claim or choice.',
        'Discuss your evidence with classmates in your corner.',
        'Pick one spokesperson to share your corner’s strongest reason.'
      ]
    },
    {
      id: 'circles',
      name: 'Inside / Outside Circles',
      short: 'Inside/Outside',
      voice: 'Partner Voice',
      accent: '#0D566B',
      steps: [
        'Form two facing circles — inside circle faces out, outside faces in.',
        'Share your answer with the person directly across from you.',
        'At the chime, the outside circle rotates one person to the right!'
      ]
    },
    {
      id: 'gallery',
      name: 'Gallery Walk',
      short: 'Gallery Walk',
      voice: 'Whisper / Quiet',
      accent: '#0891B2',
      steps: [
        'Walk calmly around the room to examine classmates’ posters or work.',
        'Notice patterns, strong evidence, and new perspectives.',
        'Leave a respectful sticky note, compliment, or question.'
      ]
    },
    {
      id: 'fishbowl',
      name: 'Fishbowl / Socratic Circle',
      short: 'Fishbowl',
      voice: 'Inner Circle Only',
      accent: '#4F46E5',
      steps: [
        'Inner circle leads an evidence-based discussion using sentence frames.',
        'Outer circle stays silent, listens closely, and tracks strong points.',
        'Swap inner and outer circles at the halfway chime!'
      ]
    }
  ];

  W.talkStructures = function (body, widget, ctx) {
    const d = widget.data = Object.assign({
      activeId: 'ab',
      speaker: 'Partner A',
      prompt: '',
      timerSec: 60
    }, widget.data);

    let running = false;
    let remaining = d.timerSec;
    let iv = null;

    function stopTimer() {
      clearInterval(iv);
      iv = null;
      running = false;
    }

    function updateClock() {
      const el = body.querySelector('[data-el="tsClock"]');
      const btn = body.querySelector('[data-act="toggleTimer"]');
      if (el) el.textContent = U.formatDurationMMSS(remaining);
      if (btn) btn.textContent = running ? 'Pause' : 'Start';
    }

    function render() {
      const cur = TALK_STRUCTURES.find((t) => t.id === d.activeId) || TALK_STRUCTURES[0];

      body.innerHTML = `
        <div class="ts-pills">
          ${TALK_STRUCTURES.map((t) => `
            <button type="button" class="w-chip ${t.id === cur.id ? 'active' : ''}" data-ts-id="${t.id}">
              ${U.escapeHtml(t.short)}
            </button>
          `).join('')}
        </div>

        <div class="ts-hero" style="--ts-accent:${cur.accent}">
          <div class="ts-hero-top">
            <div>
              <div class="ts-eyebrow">${U.escapeHtml(cur.voice)}</div>
              <h3 class="ts-title">${U.escapeHtml(cur.name)}</h3>
            </div>
            ${cur.hasSpeaker ? `
              <button type="button" class="ts-speaker-pill" data-act="swapSpeaker" title="Click to switch active speaker">
                Speaking: <strong>${U.escapeHtml(d.speaker)}</strong> ⇄
              </button>
            ` : ''}
          </div>
          <ol class="ts-steps">
            ${cur.steps.map((st) => `<li>${U.escapeHtml(st)}</li>`).join('')}
          </ol>
        </div>

        <input type="text" class="text-input ts-prompt-in" data-el="promptIn"
          value="${U.escapeHtml(d.prompt)}"
          placeholder="Optional discussion question or prompt..."
          aria-label="Discussion prompt">

        <div class="ts-timer-row">
          <div class="btn-row" style="gap:5px">
            <span class="big-digits et-clock" data-el="tsClock">${U.formatDurationMMSS(remaining)}</span>
            <button type="button" class="w-chip" data-tsec="60">1m</button>
            <button type="button" class="w-chip" data-tsec="120">2m</button>
            <button type="button" class="w-chip" data-tsec="180">3m</button>
          </div>
          <div class="btn-row" style="gap:5px">
            <button type="button" class="btn-sm" data-act="randMode">Random</button>
            <button type="button" class="btn-sm primary" data-act="toggleTimer">${running ? 'Pause' : 'Start'}</button>
          </div>
        </div>
      `;

      body.querySelector('[data-el="promptIn"]').addEventListener('input', (e) => {
        d.prompt = e.target.value;
        ctx.save();
      });
    }

    body.addEventListener('click', (e) => {
      const mBtn = e.target.closest('[data-ts-id]');
      if (mBtn) {
        d.activeId = mBtn.dataset.tsId;
        U.SoundFX.play('pop');
        ctx.save();
        render();
        return;
      }
      const tBtn = e.target.closest('[data-tsec]');
      if (tBtn) {
        stopTimer();
        d.timerSec = Number(tBtn.dataset.tsec);
        remaining = d.timerSec;
        ctx.save();
        updateClock();
        return;
      }
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (act === 'swapSpeaker') {
        d.speaker = d.speaker === 'Partner A' ? 'Partner B' : 'Partner A';
        U.SoundFX.play('pop');
        ctx.save();
        render();
      } else if (act === 'randMode') {
        const pick = TALK_STRUCTURES[Math.floor(Math.random() * TALK_STRUCTURES.length)];
        d.activeId = pick.id;
        U.SoundFX.play('pop');
        ctx.save();
        render();
      } else if (act === 'toggleTimer') {
        if (running) {
          stopTimer();
          updateClock();
        } else {
          if (remaining <= 0) remaining = d.timerSec;
          running = true;
          updateClock();
          iv = setInterval(() => {
            remaining--;
            if (remaining <= 0) {
              remaining = 0;
              stopTimer();
              U.SoundFX.play('chime');
              if (d.activeId === 'ab') {
                d.speaker = d.speaker === 'Partner A' ? 'Partner B' : 'Partner A';
                render();
                U.toast(`Time to swap — ${d.speaker} speaks next!`);
              } else {
                U.toast('Discussion turn complete!');
              }
            }
            updateClock();
          }, 1000);
        }
      }
    });

    render();
    ctx.onCleanup(() => stopTimer());
  };

  // ------------------------------------------------------------------------
  // 51. WIN TIME (What I Need — School Days Countdown, Advisory Countdown,
  //     WIN Video, Approved Activities & Initials-Only Off-Task Log)
  // ------------------------------------------------------------------------
  const WIN_ADVISORY_SCHEDULES = {
    regular: { id: 'regular', label: 'Regular', start: '09:15', end: '10:20', advMin: 18 },
    earlyRelease: { id: 'earlyRelease', label: 'Early Release', start: '09:15', end: '09:59', advMin: 16 },
    early2pm: { id: 'early2pm', label: '2pm Release', start: '09:45', end: '10:02', advMin: 17 },
    late2hr: { id: 'late2hr', label: '2-Hr Late', start: '11:45', end: '12:01', advMin: 16 }
  };

  const DEFAULT_WIN_ACTIVITIES = [
    { id: 'wa1', text: 'Organize your binder', icon: '🗂️' },
    { id: 'wa2', text: 'Check your grades', icon: '📊' },
    { id: 'wa3', text: 'Study', icon: '📝' },
    { id: 'wa4', text: 'Finish work', icon: '✅' },
    { id: 'wa5', text: 'Go deeper', icon: '🚀' },
    { id: 'wa6', text: 'Email teachers', icon: '✉️' },
    { id: 'wa7', text: 'Update your student website', icon: '💻' },
    { id: 'wa8', text: 'Read a book', icon: '📖' }
  ];

  const DEFAULT_WIN_VIDEO = 'https://www.youtube.com/embed/I2MShz5KIDs';

  function parseYouTubeEmbed(raw) {
    const s = String(raw || '').trim();
    if (!s) return '';
    const m = s.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
    return m ? `https://www.youtube.com/embed/${m[1]}` : '';
  }

  function countWinSchoolDays(startDt, endDt, holidaySet) {
    const s = new Date(startDt);
    const e = new Date(endDt);
    s.setHours(0, 0, 0, 0);
    e.setHours(0, 0, 0, 0);
    if (s > e) return 0;
    let count = 0;
    const iter = new Date(s);
    while (iter <= e) {
      const dow = iter.getDay();
      const key = `${iter.getFullYear()}-${String(iter.getMonth() + 1).padStart(2, '0')}-${String(iter.getDate()).padStart(2, '0')}`;
      if (dow !== 0 && dow !== 6 && !holidaySet.has(key)) count++;
      iter.setDate(iter.getDate() + 1);
    }
    return count;
  }

  W.winTime = function (body, widget, ctx) {
    const d = widget.data = Object.assign({
      scheduleId: 'regular',
      activities: DEFAULT_WIN_ACTIVITIES.map((a) => ({ ...a })),
      spotlightId: '',
      videoUrl: '',
      showVideo: true,
      showUrlEditor: false,
      hideOffTask: false,
      offTaskReason: 'Off-task',
      offTask: []
    }, widget.data);

    let manualActive = false;
    let manualRunning = false;
    let manualTotalSec = (WIN_ADVISORY_SCHEDULES[d.scheduleId] || WIN_ADVISORY_SCHEDULES.regular).advMin * 60;
    let manualRemSec = manualTotalSec;
    let iv = null;

    function toSec(hhmm) {
      const [h, m] = String(hhmm || '00:00').split(':').map(Number);
      return ((h || 0) * 60 + (m || 0)) * 60;
    }

    function fmt12(hhmm) {
      const [h, m] = String(hhmm || '00:00').split(':').map(Number);
      const ampm = h >= 12 ? 'PM' : 'AM';
      return `${h % 12 || 12}:${String(m || 0).padStart(2, '0')} ${ampm}`;
    }

    function computeSchoolDaysSummary() {
      const holidaySet = new Set(PPS_2026_27_HOLIDAYS);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
      const parseIso = (iso) => {
        const [y, m, day] = String(iso).split('-').map(Number);
        return new Date(y, m - 1, day);
      };
      const activeQ = DEFAULT_PPS_QUARTERS.find((q) => q.end >= todayKey) || DEFAULT_PPS_QUARTERS[DEFAULT_PPS_QUARTERS.length - 1];
      const qRem = countWinSchoolDays(today, parseIso(activeQ.end), holidaySet);
      const eighthRem = countWinSchoolDays(today, parseIso('2027-06-04'), holidaySet);
      const yearRem = countWinSchoolDays(today, parseIso('2027-06-08'), holidaySet);
      return { qName: activeQ.name, qRem, eighthRem, yearRem };
    }

    function updateAdvisoryClock() {
      const clockEl = body.querySelector('[data-el="advClock"]');
      const subEl = body.querySelector('[data-el="advSub"]');
      const barEl = body.querySelector('[data-el="advBar"]');
      const modeBtn = body.querySelector('[data-act="toggleManual"]');
      if (!clockEl || !subEl) return;

      const sched = WIN_ADVISORY_SCHEDULES[d.scheduleId] || WIN_ADVISORY_SCHEDULES.regular;

      if (manualActive) {
        if (manualRunning) {
          manualRemSec--;
          if (manualRemSec <= 0) {
            manualRemSec = 0;
            manualRunning = false;
            U.SoundFX.play('chime');
            U.toast('WIN Time countdown complete!');
          }
        }
        const pct = manualTotalSec > 0 ? ((manualTotalSec - manualRemSec) / manualTotalSec) * 100 : 100;
        clockEl.textContent = U.formatDurationMMSS(manualRemSec);
        subEl.textContent = manualRunning ? 'WIN Timer running' : (manualRemSec === 0 ? 'WIN Time complete!' : 'WIN Timer paused');
        if (barEl) barEl.style.width = `${Math.max(0, Math.min(100, pct)).toFixed(1)}%`;
        if (modeBtn) modeBtn.textContent = manualRunning ? 'Pause' : 'Resume';
        return;
      }

      const now = new Date();
      const nowSec = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
      const startSec = toSec(sched.start);
      const endSec = toSec(sched.end);

      if (nowSec >= startSec && nowSec < endSec) {
        const rem = endSec - nowSec;
        const pct = ((nowSec - startSec) / Math.max(1, endSec - startSec)) * 100;
        clockEl.textContent = U.formatDurationMMSS(rem);
        subEl.textContent = `Until Advisory ends (${fmt12(sched.end)})`;
        if (barEl) barEl.style.width = `${Math.max(0, Math.min(100, pct)).toFixed(1)}%`;
      } else if (nowSec < startSec) {
        const untilMin = Math.max(1, Math.ceil((startSec - nowSec) / 60));
        clockEl.textContent = untilMin >= 60 ? `${Math.floor(untilMin / 60)}h ${untilMin % 60}m` : `${untilMin} min`;
        subEl.textContent = `Until Advisory · Ends ${fmt12(sched.end)}`;
        if (barEl) barEl.style.width = '0%';
      } else {
        clockEl.textContent = 'Ended';
        subEl.textContent = `Advisory ended ${fmt12(sched.end)}`;
        if (barEl) barEl.style.width = '100%';
      }
      if (modeBtn) modeBtn.textContent = `${sched.advMin}m Timer`;
    }

    function renderOffTaskSection() {
      const slot = body.querySelector('[data-el="offTaskList"]');
      const countEl = body.querySelector('[data-el="offTaskCount"]');
      const hideBtn = body.querySelector('[data-act="toggleHideOffTask"]');
      if (countEl) countEl.textContent = String(d.offTask.length);
      if (hideBtn) hideBtn.textContent = d.hideOffTask ? 'Show Log' : 'Hide on Board';
      if (!slot) return;

      if (!d.offTask.length) {
        slot.innerHTML = `<div class="win-empty-log">Everyone is on task! Log initials only if a reminder is needed.</div>`;
        return;
      }
      slot.className = `win-log-list ${d.hideOffTask ? 'is-blurred' : ''}`;
      slot.innerHTML = d.offTask.map((entry) => `
        <div class="win-log-chip" data-oid="${entry.id}">
          <span class="win-log-init">${U.escapeHtml(entry.initials)}</span>
          <span class="win-log-reason">${U.escapeHtml(entry.reason)} · ${U.escapeHtml(entry.time)}</span>
          <button type="button" class="win-log-bump" data-act="bumpOff" title="Add another reminder">×${entry.count}</button>
          <button type="button" class="win-log-del" data-act="delOff" aria-label="Remove">&times;</button>
        </div>
      `).join('');
    }

    function render() {
      const sched = WIN_ADVISORY_SCHEDULES[d.scheduleId] || WIN_ADVISORY_SCHEDULES.regular;
      const days = computeSchoolDaysSummary();
      const embedSrc = parseYouTubeEmbed(d.videoUrl) || DEFAULT_WIN_VIDEO;

      body.innerHTML = `
        <div class="win-banner">
          <div class="win-brand-left">
            <img src="assets/hosford-logo.jpg" alt="Hosford Huskies" class="win-logo">
            <div>
              <div class="win-eyebrow">HOSFORD · WHAT I NEED</div>
              <h3 class="win-title">WIN TIME</h3>
              <p class="win-explain">What I Need Time is time for you to do what you need to do to be successful in school.</p>
            </div>
          </div>
          <div class="win-sched-pills" role="group" aria-label="Hosford Bell Schedule">
            ${Object.values(WIN_ADVISORY_SCHEDULES).map((sc) => `
              <button type="button" class="w-chip ${sc.id === sched.id ? 'active' : ''}" data-win-sched="${sc.id}">${sc.label}</button>
            `).join('')}
          </div>
        </div>

        <div class="win-telemetry-grid">
          <div class="win-stat-card accent">
            <div class="win-stat-top">
              <span class="win-stat-lbl">End of Advisory Countdown</span>
              <div class="btn-row" style="gap:4px">
                <button type="button" class="w-chip" data-act="toggleManual" title="Start or pause a manual WIN countdown">${manualActive ? (manualRunning ? 'Pause' : 'Resume') : `${sched.advMin}m Timer`}</button>
                ${manualActive ? '<button type="button" class="w-chip" data-act="liveBell" title="Return to live bell schedule">Live Bell</button>' : ''}
              </div>
            </div>
            <div class="big-digits win-stat-val" data-el="advClock">--:--</div>
            <div class="win-stat-sub" data-el="advSub">Loading Advisory schedule...</div>
            <div class="win-progress"><div class="win-progress-fill" data-el="advBar" style="width:0%"></div></div>
          </div>

          <div class="win-stat-card">
            <div class="win-stat-top">
              <span class="win-stat-lbl">School Days Countdown</span>
              <span class="win-q-pill">${U.escapeHtml(days.qName)} · 2026–27</span>
            </div>
            <div class="win-days-row">
              <div>
                <div class="big-digits win-stat-val">${days.qRem}</div>
                <div class="win-stat-sub">School days left in ${U.escapeHtml(days.qName)}</div>
              </div>
              <div class="win-days-mini">
                <span><strong>${days.eighthRem}d</strong> 8th Promo (Jun 4)</span>
                <span><strong>${days.yearRem}d</strong> Last Day (Jun 8)</span>
              </div>
            </div>
          </div>
        </div>

        <div class="win-main-grid">
          <section class="win-panel" aria-label="Approved WIN Time Activities">
            <div class="win-panel-head">
              <strong>Approved WIN Activities</strong>
              <span class="muted-text" style="font-size:0.7rem">Click any to spotlight</span>
            </div>
            <div class="win-act-grid">
              ${d.activities.map((a) => `
                <button type="button" class="win-act-item ${d.spotlightId === a.id ? 'is-spot' : ''}" data-act-id="${a.id}">
                  <span class="win-act-ico" aria-hidden="true">${a.icon}</span>
                  <span>${U.escapeHtml(a.text)}</span>
                </button>
              `).join('')}
            </div>
          </section>

          <div class="win-right-col">
            <section class="win-panel" aria-label="WIN Time Video">
              <div class="win-panel-head">
                <strong>WIN Time Video</strong>
                <div class="btn-row" style="gap:4px">
                  <button type="button" class="w-chip" data-act="toggleUrlEdit">${d.showUrlEditor ? 'Done' : 'Change Video'}</button>
                  <button type="button" class="w-chip" data-act="toggleVideo">${d.showVideo ? 'Hide' : 'Show'}</button>
                </div>
              </div>
              ${d.showUrlEditor ? `
                <div class="win-url-row">
                  <input type="url" class="text-input" data-el="winVidIn" value="${U.escapeHtml(d.videoUrl)}" placeholder="Paste YouTube link (optional)...">
                  <button type="button" class="btn-sm primary" data-act="saveVidUrl">Load</button>
                  ${d.videoUrl ? '<button type="button" class="btn-sm" data-act="resetVidUrl">Default</button>' : ''}
                </div>
              ` : ''}
              ${d.showVideo ? `
                <div class="win-video-wrap">
                  <iframe class="win-video-frame" src="${U.escapeHtml(embedSrc)}" title="What I Need (WIN) Time Video"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>
                </div>
              ` : `<div class="win-empty-log">Video hidden — click <strong>Show</strong> to play WIN Time overview.</div>`}
            </section>

            <section class="win-panel win-log-panel" aria-label="Off-Task Students Log (Initials Only)">
              <div class="win-panel-head">
                <div class="btn-row" style="gap:5px">
                  <strong>Off-Task Log</strong>
                  <span class="win-pii-badge">Initials Only · <span data-el="offTaskCount">${d.offTask.length}</span></span>
                </div>
                <div class="btn-row" style="gap:4px">
                  <button type="button" class="w-chip" data-act="toggleHideOffTask">${d.hideOffTask ? 'Show Log' : 'Hide on Board'}</button>
                  <button type="button" class="w-chip" data-act="copyOffTask">Copy</button>
                  <button type="button" class="w-chip" data-act="clearOffTask">Clear</button>
                </div>
              </div>
              <form class="win-log-form" data-el="offTaskForm">
                <input type="text" class="text-input win-init-in" data-el="offInitIn" maxlength="6" placeholder="Initials (e.g. A.M.)" aria-label="Student initials only">
                <select class="select-input win-reason-sel" data-el="offReasonSel" aria-label="Off-task reason">
                  ${['Off-task', 'Talking', 'Device', 'Out of seat'].map((r) => `<option value="${r}" ${d.offTaskReason === r ? 'selected' : ''}>${r}</option>`).join('')}
                </select>
                <button type="button" class="btn-sm primary" data-act="addOffTask">+ Log</button>
              </form>
              <div class="win-log-list ${d.hideOffTask ? 'is-blurred' : ''}" data-el="offTaskList"></div>
            </section>
          </div>
        </div>
      `;

      renderOffTaskSection();
      updateAdvisoryClock();

      body.querySelector('[data-el="offTaskForm"]')?.addEventListener('submit', (e) => {
        e.preventDefault();
        addOffTaskEntry();
      });
    }

    function addOffTaskEntry() {
      const inp = body.querySelector('[data-el="offInitIn"]');
      const sel = body.querySelector('[data-el="offReasonSel"]');
      if (!inp) return;
      const check = U.parseInitialsOnly(inp.value);
      if (!check.ok) {
        U.toast(check.error);
        inp.focus();
        return;
      }
      const reason = sel ? sel.value : 'Off-task';
      d.offTaskReason = reason;
      const time = U.formatTime(new Date(), { hour24: false, showSeconds: false });
      const existing = d.offTask.find((x) => x.initials === check.value);
      if (existing) {
        existing.count = (existing.count || 1) + 1;
        existing.reason = reason;
        existing.time = time;
      } else {
        d.offTask.unshift({ id: U.uid('ot'), initials: check.value, reason, time, count: 1 });
      }
      inp.value = '';
      U.SoundFX.play('pop');
      ctx.save();
      renderOffTaskSection();
    }

    body.addEventListener('click', (e) => {
      const sBtn = e.target.closest('[data-win-sched]');
      if (sBtn) {
        d.scheduleId = sBtn.dataset.winSched;
        manualActive = false;
        manualRunning = false;
        manualTotalSec = (WIN_ADVISORY_SCHEDULES[d.scheduleId] || WIN_ADVISORY_SCHEDULES.regular).advMin * 60;
        manualRemSec = manualTotalSec;
        ctx.save();
        render();
        return;
      }
      const aBtn = e.target.closest('[data-act-id]');
      if (aBtn) {
        const aid = aBtn.dataset.actId;
        d.spotlightId = d.spotlightId === aid ? '' : aid;
        U.SoundFX.play('pop');
        ctx.save();
        body.querySelectorAll('[data-act-id]').forEach((b) => b.classList.toggle('is-spot', b.dataset.actId === d.spotlightId));
        return;
      }
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (!act) return;

      if (act === 'toggleManual') {
        const sched = WIN_ADVISORY_SCHEDULES[d.scheduleId] || WIN_ADVISORY_SCHEDULES.regular;
        if (!manualActive) {
          manualActive = true;
          manualTotalSec = sched.advMin * 60;
          manualRemSec = manualTotalSec;
          manualRunning = true;
          render();
        } else {
          if (manualRemSec <= 0) manualRemSec = manualTotalSec;
          manualRunning = !manualRunning;
          updateAdvisoryClock();
        }
      } else if (act === 'liveBell') {
        manualActive = false;
        manualRunning = false;
        render();
      } else if (act === 'toggleVideo') {
        d.showVideo = !d.showVideo;
        ctx.save();
        render();
      } else if (act === 'toggleUrlEdit') {
        d.showUrlEditor = !d.showUrlEditor;
        render();
      } else if (act === 'saveVidUrl') {
        const raw = body.querySelector('[data-el="winVidIn"]')?.value.trim() || '';
        if (!parseYouTubeEmbed(raw)) {
          U.toast('Please paste a valid YouTube link.');
          return;
        }
        d.videoUrl = raw;
        d.showVideo = true;
        d.showUrlEditor = false;
        ctx.save();
        render();
        U.toast('WIN Time video updated!');
      } else if (act === 'resetVidUrl') {
        d.videoUrl = '';
        d.showVideo = true;
        d.showUrlEditor = false;
        ctx.save();
        render();
      } else if (act === 'addOffTask') {
        addOffTaskEntry();
      } else if (act === 'bumpOff') {
        const oid = e.target.closest('[data-oid]')?.dataset.oid;
        const item = d.offTask.find((x) => x.id === oid);
        if (item) {
          item.count = (item.count || 1) + 1;
          item.time = U.formatTime(new Date(), { hour24: false, showSeconds: false });
          U.SoundFX.play('pop');
          ctx.save();
          renderOffTaskSection();
        }
      } else if (act === 'delOff') {
        const oid = e.target.closest('[data-oid]')?.dataset.oid;
        d.offTask = d.offTask.filter((x) => x.id !== oid);
        ctx.save();
        renderOffTaskSection();
      } else if (act === 'toggleHideOffTask') {
        d.hideOffTask = !d.hideOffTask;
        ctx.save();
        renderOffTaskSection();
      } else if (act === 'clearOffTask') {
        if (!d.offTask.length) return;
        d.offTask = [];
        ctx.save();
        renderOffTaskSection();
        U.toast('Off-task log cleared.');
      } else if (act === 'copyOffTask') {
        if (!d.offTask.length) { U.toast('No off-task entries to copy.'); return; }
        const text = `WIN Time Off-Task Log (${new Date().toLocaleDateString()}):\n` +
          d.offTask.map((x) => `- ${x.initials} (${x.reason}, ×${x.count}, ${x.time})`).join('\n');
        navigator.clipboard?.writeText(text).then(
          () => U.toast('Copied initials-only off-task log!'),
          () => U.toast('Could not copy to clipboard.')
        );
      }
    });

    render();
    iv = setInterval(updateAdvisoryClock, 1000);
    ctx.onCleanup(() => clearInterval(iv));
  };

  // ------------------------------------------------------------------------
  // 52. SILENT READING (20-Minute Reading Timer, Benefits of Reading &
  //     Initials-Only Not-Reading Teacher Log)
  // ------------------------------------------------------------------------
  const READING_BENEFITS = [
    { id: 'rb1', title: 'Expands Vocabulary', icon: '📚', desc: 'Reading 20 min/day exposes you to ~1.8 million words each year.' },
    { id: 'rb2', title: 'Builds Focus & Stamina', icon: '🧠', desc: 'Trains your brain to concentrate deeply without distractions.' },
    { id: 'rb3', title: 'Boosts Writing & Grades', icon: '✍️', desc: 'Daily readers write stronger ideas and score higher in every class.' },
    { id: 'rb4', title: 'Lowers Stress', icon: '🌿', desc: 'Just 6 minutes of quiet reading can reduce stress by up to 68%.' },
    { id: 'rb5', title: 'Grows Empathy', icon: '🤝', desc: 'Stories let you step into someone else’s shoes and see new perspectives.' },
    { id: 'rb6', title: 'Sparks Imagination', icon: '✨', desc: 'Keeps your mind active, curious, and ready to solve new problems.' }
  ];

  W.silentReading = function (body, widget, ctx) {
    const d = widget.data = Object.assign({
      goalMin: 20,
      spotlightId: '',
      hideLog: false,
      reason: 'Not reading',
      notReading: []
    }, widget.data);

    let totalSec = (d.goalMin || 20) * 60;
    let remSec = totalSec;
    let running = false;
    let iv = null;

    function stopTimer() {
      clearInterval(iv);
      iv = null;
      running = false;
    }

    function updateTimerUI() {
      const clockEl = body.querySelector('[data-el="srClock"]');
      const barEl = body.querySelector('[data-el="srBar"]');
      const btnEl = body.querySelector('[data-act="toggleSr"]');
      const subEl = body.querySelector('[data-el="srStatus"]');
      if (clockEl) clockEl.textContent = U.formatDurationMMSS(remSec);
      const pct = totalSec > 0 ? ((totalSec - remSec) / totalSec) * 100 : 0;
      if (barEl) barEl.style.width = `${Math.max(0, Math.min(100, pct)).toFixed(1)}%`;
      if (btnEl) btnEl.textContent = running ? 'Pause' : (remSec < totalSec && remSec > 0 ? 'Resume' : 'Start Reading');
      if (subEl) {
        subEl.textContent = running
          ? 'Silent reading in progress — voices off, eyes on your book'
          : (remSec === 0 ? 'Reading goal complete — awesome focus, Huskies!' : `Goal: Read continuously for ${d.goalMin} minutes`);
      }
    }

    function renderLogSection() {
      const slot = body.querySelector('[data-el="srLogList"]');
      const countEl = body.querySelector('[data-el="srLogCount"]');
      const hideBtn = body.querySelector('[data-act="toggleHideSr"]');
      if (countEl) countEl.textContent = String(d.notReading.length);
      if (hideBtn) hideBtn.textContent = d.hideLog ? 'Show Log' : 'Hide on Board';
      if (!slot) return;

      if (!d.notReading.length) {
        slot.innerHTML = `<div class="win-empty-log">100% reading right now! Log initials only if a student is not reading.</div>`;
        return;
      }
      slot.className = `win-log-list ${d.hideLog ? 'is-blurred' : ''}`;
      slot.innerHTML = d.notReading.map((entry) => `
        <div class="win-log-chip" data-sid="${entry.id}">
          <span class="win-log-init">${U.escapeHtml(entry.initials)}</span>
          <span class="win-log-reason">${U.escapeHtml(entry.reason)} · ${U.escapeHtml(entry.time)}</span>
          <button type="button" class="win-log-bump" data-act="bumpSr" title="Add another reminder">×${entry.count}</button>
          <button type="button" class="win-log-del" data-act="delSr" aria-label="Remove">&times;</button>
        </div>
      `).join('');
    }

    function addNotReadingEntry() {
      const inp = body.querySelector('[data-el="srInitIn"]');
      const sel = body.querySelector('[data-el="srReasonSel"]');
      if (!inp) return;
      const check = U.parseInitialsOnly(inp.value);
      if (!check.ok) {
        U.toast(check.error);
        inp.focus();
        return;
      }
      const reason = sel ? sel.value : 'Not reading';
      d.reason = reason;
      const time = U.formatTime(new Date(), { hour24: false, showSeconds: false });
      const existing = d.notReading.find((x) => x.initials === check.value);
      if (existing) {
        existing.count = (existing.count || 1) + 1;
        existing.reason = reason;
        existing.time = time;
      } else {
        d.notReading.unshift({ id: U.uid('sr'), initials: check.value, reason, time, count: 1 });
      }
      inp.value = '';
      U.SoundFX.play('pop');
      ctx.save();
      renderLogSection();
    }

    function render() {
      body.innerHTML = `
        <div class="sr-hero">
          <div class="sr-hero-top">
            <div>
              <div class="win-eyebrow">HOSFORD SILENT READING</div>
              <h3 class="sr-title">Read for ${d.goalMin} Minutes</h3>
              <p class="sr-status" data-el="srStatus">Goal: Read continuously for ${d.goalMin} minutes</p>
            </div>
            <div class="sr-clock-box">
              <div class="big-digits sr-clock" data-el="srClock">${U.formatDurationMMSS(remSec)}</div>
            </div>
          </div>

          <div class="sr-progress"><div class="sr-progress-fill" data-el="srBar" style="width:0%"></div></div>

          <div class="sr-controls">
            <div class="btn-row" style="gap:4px">
              ${[15, 20, 25, 30].map((m) => `
                <button type="button" class="w-chip ${d.goalMin === m ? 'active' : ''}" data-sr-min="${m}">${m}m</button>
              `).join('')}
            </div>
            <div class="btn-row" style="gap:6px">
              <button type="button" class="btn-sm" data-act="resetSr">Reset</button>
              <button type="button" class="btn-sm primary" data-act="toggleSr">${running ? 'Pause' : 'Start Reading'}</button>
            </div>
          </div>
        </div>

        <section class="win-panel" aria-label="Benefits of Reading">
          <div class="win-panel-head">
            <strong>Why Read 20 Minutes Every Day?</strong>
            <span class="muted-text" style="font-size:0.7rem">Click any benefit to spotlight</span>
          </div>
          <div class="sr-benefits-grid">
            ${READING_BENEFITS.map((b) => `
              <button type="button" class="sr-benefit-card ${d.spotlightId === b.id ? 'is-spot' : ''}" data-rb-id="${b.id}">
                <div class="sr-b-head">
                  <span aria-hidden="true">${b.icon}</span>
                  <strong>${U.escapeHtml(b.title)}</strong>
                </div>
                <p>${U.escapeHtml(b.desc)}</p>
              </button>
            `).join('')}
          </div>
        </section>

        <section class="win-panel win-log-panel" aria-label="Students Not Reading Log (Initials Only)">
          <div class="win-panel-head">
            <div class="btn-row" style="gap:5px">
              <strong>Not Reading Log</strong>
              <span class="win-pii-badge">Initials Only · <span data-el="srLogCount">${d.notReading.length}</span></span>
            </div>
            <div class="btn-row" style="gap:4px">
              <button type="button" class="w-chip" data-act="toggleHideSr">${d.hideLog ? 'Show Log' : 'Hide on Board'}</button>
              <button type="button" class="w-chip" data-act="copySr">Copy</button>
              <button type="button" class="w-chip" data-act="clearSr">Clear</button>
            </div>
          </div>
          <form class="win-log-form" data-el="srLogForm">
            <input type="text" class="text-input win-init-in" data-el="srInitIn" maxlength="6" placeholder="Initials (e.g. J.K.)" aria-label="Student initials only">
            <select class="select-input win-reason-sel" data-el="srReasonSel" aria-label="Not reading reason">
              ${['Not reading', 'No book', 'Distracted', 'Talking', 'Head down'].map((r) => `<option value="${r}" ${d.reason === r ? 'selected' : ''}>${r}</option>`).join('')}
            </select>
            <button type="button" class="btn-sm primary" data-act="addSrLog">+ Log</button>
          </form>
          <div class="win-log-list ${d.hideLog ? 'is-blurred' : ''}" data-el="srLogList"></div>
        </section>
      `;

      updateTimerUI();
      renderLogSection();

      body.querySelector('[data-el="srLogForm"]')?.addEventListener('submit', (e) => {
        e.preventDefault();
        addNotReadingEntry();
      });
    }

    body.addEventListener('click', (e) => {
      const mBtn = e.target.closest('[data-sr-min]');
      if (mBtn) {
        stopTimer();
        d.goalMin = Number(mBtn.dataset.srMin);
        totalSec = d.goalMin * 60;
        remSec = totalSec;
        ctx.save();
        render();
        return;
      }
      const rbBtn = e.target.closest('[data-rb-id]');
      if (rbBtn) {
        const rid = rbBtn.dataset.rbId;
        d.spotlightId = d.spotlightId === rid ? '' : rid;
        U.SoundFX.play('pop');
        ctx.save();
        body.querySelectorAll('[data-rb-id]').forEach((b) => b.classList.toggle('is-spot', b.dataset.rbId === d.spotlightId));
        return;
      }
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (!act) return;

      if (act === 'toggleSr') {
        if (running) {
          stopTimer();
          updateTimerUI();
        } else {
          if (remSec <= 0) remSec = totalSec;
          running = true;
          updateTimerUI();
          iv = setInterval(() => {
            remSec--;
            if (remSec <= 0) {
              remSec = 0;
              stopTimer();
              U.SoundFX.play('chime');
              U.toast(`${d.goalMin} minutes of Silent Reading complete — great job, Huskies!`);
            }
            updateTimerUI();
          }, 1000);
        }
      } else if (act === 'resetSr') {
        stopTimer();
        remSec = totalSec;
        updateTimerUI();
      } else if (act === 'addSrLog') {
        addNotReadingEntry();
      } else if (act === 'bumpSr') {
        const sid = e.target.closest('[data-sid]')?.dataset.sid;
        const item = d.notReading.find((x) => x.id === sid);
        if (item) {
          item.count = (item.count || 1) + 1;
          item.time = U.formatTime(new Date(), { hour24: false, showSeconds: false });
          U.SoundFX.play('pop');
          ctx.save();
          renderLogSection();
        }
      } else if (act === 'delSr') {
        const sid = e.target.closest('[data-sid]')?.dataset.sid;
        d.notReading = d.notReading.filter((x) => x.id !== sid);
        ctx.save();
        renderLogSection();
      } else if (act === 'toggleHideSr') {
        d.hideLog = !d.hideLog;
        ctx.save();
        renderLogSection();
      } else if (act === 'clearSr') {
        if (!d.notReading.length) return;
        d.notReading = [];
        ctx.save();
        renderLogSection();
        U.toast('Not-reading log cleared.');
      } else if (act === 'copySr') {
        if (!d.notReading.length) { U.toast('No entries to copy.'); return; }
        const text = `Silent Reading — Not Reading Log (${new Date().toLocaleDateString()}):\n` +
          d.notReading.map((x) => `- ${x.initials} (${x.reason}, ×${x.count}, ${x.time})`).join('\n');
        navigator.clipboard?.writeText(text).then(
          () => U.toast('Copied initials-only reading log!'),
          () => U.toast('Could not copy to clipboard.')
        );
      }
    });

    render();
    ctx.onCleanup(() => stopTimer());
  };

  // ------------------------------------------------------------------------
  // 53. PDX & MT. HOOD LIVE CAMS (Timberline, Mt. Hood Meadows, Top of US-26
  //     & Famous Portland / Oregon Landmarks + 4-Cam Wall + Auto-Refresh)
  // ------------------------------------------------------------------------
  const OREGON_LIVE_CAMS = [
    {
      id: 'timberline-lodge',
      name: 'Timberline Lodge',
      short: 'Timberline',
      region: 'Mt. Hood',
      elev: '6,000 ft',
      subtitle: 'Historic Timberline Lodge & Mt. Hood slopes',
      urls: [
        'https://www.timberlinelodge.com/snowcameras/lodge.jpg',
        'https://www.timberlinelodge.com/snowcameras/pucci.jpg',
        'https://www.timberlinelodge.com/snowcameras/summit.jpg'
      ],
      pageUrl: 'https://www.timberlinelodge.com/conditions'
    },
    {
      id: 'timberline-palmer',
      name: 'Timberline · Palmer / Magic Mile',
      short: 'Palmer / Snow Stake',
      region: 'Mt. Hood',
      elev: '7,000 ft',
      subtitle: 'Upper Mt. Hood Palmer snowfield & Magic Mile',
      urls: [
        'https://www.timberlinelodge.com/snowcameras/palmer.jpg',
        'https://www.timberlinelodge.com/snowcameras/magicmile.jpg',
        'https://www.timberlinelodge.com/snowcameras/snowstake.jpg'
      ],
      pageUrl: 'https://www.timberlinelodge.com/conditions'
    },
    {
      id: 'meadows',
      name: 'Mt. Hood Meadows',
      short: 'Meadows',
      region: 'Mt. Hood',
      elev: '5,380 ft',
      subtitle: 'OR-35 Meadows Drive & Mt. Hood Meadows corridor',
      urls: [
        'https://tripcheck.com/RoadCams/cams/ORE35%20at%20Meadows%20Dr%20SB_pid3874.jpg',
        'https://tripcheck.com/RoadCams/cams/US26%20at%20USFS%20Rd%20EB_pid4105.jpg'
      ],
      pageUrl: 'https://www.skihood.com/the-mountain/webcams'
    },
    {
      id: 'top-of-26',
      name: 'Top of US-26 · Government Camp',
      short: 'Top of US-26',
      region: 'US-26',
      elev: '3,980 ft',
      subtitle: 'ODOT TripCheck live highway pass cam at Government Camp',
      urls: [
        'https://tripcheck.com/RoadCams/cams/GovernmentCamp_pid624.jpg',
        'https://tripcheck.com/RoadCams/cams/US26%20at%20Ski%20Bowl%20West%20EB_pid4117.jpg',
        'https://tripcheck.com/RoadCams/cams/US26%20at%20Frog%20Lake%20VMS_pid1773.JPG'
      ],
      pageUrl: 'https://tripcheck.com/'
    },
    {
      id: 'us26-skibowl',
      name: 'US-26 · Ski Bowl / Mt. Hood Pass',
      short: 'US-26 Ski Bowl',
      region: 'US-26',
      elev: '3,600 ft',
      subtitle: 'Highway 26 eastbound snow & road view at Ski Bowl West',
      urls: [
        'https://tripcheck.com/RoadCams/cams/US26%20at%20Ski%20Bowl%20West%20EB_pid4117.jpg',
        'https://tripcheck.com/RoadCams/cams/US26%20at%20USFS%20Rd%20EB_pid4105.jpg'
      ],
      pageUrl: 'https://tripcheck.com/'
    },
    {
      id: 'pdx-skyline',
      name: 'Portland Skyline · West Hills & Bridges',
      short: 'PDX Skyline',
      region: 'Portland',
      elev: 'Portland',
      subtitle: 'Live Portland skyline & bridge corridor views',
      urls: [
        'https://tripcheck.com/RoadCams/cams/I-5%20at%20Marquam%20Bridge%20(Upper%20Deck%20West)_pid4803.jpg',
        'https://tripcheck.com/RoadCams/cams/US26%20at%20Sylvan%20Interchange%20-%20Skyline_pid2754.jpg',
        'https://tripcheck.com/RoadCams/cams/US26%20at%20Sylvan%20Interchange%20-%20Skyline_pid2754.JPG',
        'https://tripcheck.com/RoadCams/cams/I-405%20at%20Fremont%20Bridge%20(Top%20of%20Arch)_pid2726.jpg'
      ],
      pageUrl: 'https://www.kgw.com/weather-cams'
    },
    {
      id: 'st-johns-bridge',
      name: 'St. Johns Bridge',
      short: 'St. Johns Bridge',
      region: 'Portland',
      elev: 'Willamette',
      subtitle: 'Iconic Gothic cathedral suspension bridge over the Willamette',
      urls: [
        'https://tripcheck.com/RoadCams/cams/US30%20at%20St%20Johns%20Bridge%20Top_pid2760.jpg',
        'https://tripcheck.com/RoadCams/cams/US30%20at%20St%20Johns%20Bridge%20Top_pid2760.JPG'
      ],
      pageUrl: 'https://tripcheck.com/'
    },
    {
      id: 'fremont-bridge',
      name: 'Fremont Bridge · Top of Arch',
      short: 'Fremont Bridge',
      region: 'Portland',
      elev: 'I-405 Arch',
      subtitle: 'High-elevation view from top of Portland’s Fremont Bridge',
      urls: [
        'https://tripcheck.com/RoadCams/cams/I-405%20at%20Fremont%20Bridge%20(Top%20of%20Arch)_pid2726.jpg',
        'https://tripcheck.com/RoadCams/cams/I-405%20at%20Fremont%20Bridge%20(Top%20of%20Arch)_pid2726.JPG',
        'https://tripcheck.com/RoadCams/cams/I-5%20at%20Marquam%20Bridge%20(Upper%20Deck%20West)_pid4803.jpg'
      ],
      pageUrl: 'https://tripcheck.com/'
    },
    {
      id: 'multnomah-falls',
      name: 'Multnomah Falls · Gorge',
      short: 'Multnomah Falls',
      region: 'Gorge',
      elev: 'I-84 Gorge',
      subtitle: 'Columbia River Gorge & Multnomah Falls corridor',
      urls: [
        'https://tripcheck.com/RoadCams/cams/I-84%20at%20Multnomah%20Falls%20Parking_pid2732.jpg',
        'https://tripcheck.com/RoadCams/cams/I-84%20at%20Multnomah%20Falls%20Parking_pid2732.JPG'
      ],
      pageUrl: 'https://tripcheck.com/'
    },
    {
      id: 'cannon-beach',
      name: 'Cannon Beach · Haystack Rock',
      short: 'Cannon Beach',
      region: 'Coast',
      elev: 'Pacific Coast',
      subtitle: 'Live Oregon Coast beach & surf conditions at Cannon Beach',
      urls: [
        'https://camstills.cdn-surfline.com/us-west-2/wc-cannonbeach/latest_full.jpg'
      ],
      pageUrl: 'https://www.cannonbeach.org/webcams/'
    }
  ];

  W.oregonCams = function (body, widget, ctx) {
    const d = widget.data = Object.assign({
      activeId: 'timberline-lodge',
      viewMode: 'single', // 'single' | 'grid'
      autoRefresh: true,
      showAddForm: false,
      customCams: []
    }, widget.data);

    let bust = Date.now();
    let iv = null;

    function allCams() {
      return [...OREGON_LIVE_CAMS, ...(d.customCams || [])];
    }

    function withBust(url) {
      if (!url) return '';
      return url + (url.includes('?') ? '&' : '?') + 'rand=' + bust;
    }

    function bindImgFallback(imgEl, cam) {
      if (!imgEl || !cam) return;
      const urls = cam.urls || [];
      let idx = 0;
      const card = imgEl.closest('[data-cam-stage]');
      const fb = card?.querySelector('[data-el="camFallback"]');

      imgEl.addEventListener('load', () => {
        imgEl.hidden = false;
        if (fb) fb.hidden = true;
      });
      imgEl.addEventListener('error', () => {
        idx++;
        if (idx < urls.length) {
          imgEl.src = withBust(urls[idx]);
        } else {
          imgEl.hidden = true;
          if (fb) fb.hidden = false;
        }
      });
    }

    function renderStageCard(cam, isGrid) {
      const ytEmbed = cam.youtubeEmbed || '';
      const firstUrl = cam.urls?.[0] || '';
      return `
        <div class="ocam-stage ${isGrid ? 'is-grid-tile' : ''}" data-cam-stage="${U.escapeHtml(cam.id)}">
          <div class="ocam-media-wrap">
            ${ytEmbed ? `
              <iframe class="ocam-iframe" src="${U.escapeHtml(ytEmbed)}" title="${U.escapeHtml(cam.name)}"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>
            ` : `
              <img class="ocam-img" data-cam-img="${U.escapeHtml(cam.id)}" src="${U.escapeHtml(withBust(firstUrl))}" alt="${U.escapeHtml(cam.name)} live webcam" referrerpolicy="no-referrer">
              <div class="ocam-fallback" data-el="camFallback" hidden>
                <div class="ocam-fb-badge">${U.escapeHtml(cam.region)} · ${U.escapeHtml(cam.elev)}</div>
                <div class="ocam-fb-title">${U.escapeHtml(cam.name)}</div>
                <p class="ocam-fb-sub">Live snapshot temporarily unreachable from this network.</p>
                <div class="btn-row" style="gap:6px;justify-content:center">
                  <button type="button" class="btn-sm" data-act="refreshCams">Retry Image</button>
                  ${cam.pageUrl ? `<a class="btn-sm primary" href="${U.escapeHtml(cam.pageUrl)}" target="_blank" rel="noopener noreferrer" style="text-decoration:none">Open Official Cam ↗</a>` : ''}
                </div>
              </div>
            `}
            <div class="ocam-live-tag"><span class="ocam-live-dot"></span>LIVE · ${U.escapeHtml(cam.region)}</div>
            <div class="ocam-elev-tag">${U.escapeHtml(cam.elev)}</div>
          </div>
          <div class="ocam-caption">
            <div class="ocam-cap-left">
              <strong>${U.escapeHtml(cam.name)}</strong>
              ${!isGrid ? `<span class="ocam-cap-sub">${U.escapeHtml(cam.subtitle || '')}</span>` : ''}
            </div>
            <div class="btn-row" style="gap:4px;flex-shrink:0">
              ${isGrid ? `<button type="button" class="w-chip" data-focus-cam="${U.escapeHtml(cam.id)}">Focus</button>` : ''}
              ${cam.pageUrl ? `<a class="w-chip ocam-ext-link" href="${U.escapeHtml(cam.pageUrl)}" target="_blank" rel="noopener noreferrer">Official ↗</a>` : ''}
            </div>
          </div>
        </div>
      `;
    }

    function render() {
      const cams = allCams();
      const cur = cams.find((c) => c.id === d.activeId) || cams[0];
      const gridCams = [
        cams.find((c) => c.id === 'timberline-lodge') || cams[0],
        cams.find((c) => c.id === 'meadows') || cams[1],
        cams.find((c) => c.id === 'top-of-26') || cams[2],
        cams.find((c) => c.id === 'us26-skibowl') || cams[4]
      ].filter(Boolean);
      const updatedStr = U.formatTime(new Date(bust), { hour24: false, showSeconds: false });

      body.innerHTML = `
        <div class="ocam-toolbar">
          <div class="btn-row" style="gap:4px">
            <button type="button" class="w-chip ${d.viewMode === 'single' ? 'active' : ''}" data-mode="single">Single Cam</button>
            <button type="button" class="w-chip ${d.viewMode === 'grid' ? 'active' : ''}" data-mode="grid">4-Cam Wall</button>
            <button type="button" class="w-chip ${d.autoRefresh ? 'active' : ''}" data-act="toggleAuto">Auto 60s: ${d.autoRefresh ? 'On' : 'Off'}</button>
          </div>
          <div class="btn-row" style="gap:5px">
            <span class="ocam-time-pill" data-el="ocamTime">Updated ${U.escapeHtml(updatedStr)}</span>
            <button type="button" class="btn-sm" data-act="refreshCams">Refresh</button>
            <button type="button" class="w-chip ${d.showAddForm ? 'active' : ''}" data-act="toggleAdd">+ Cam</button>
          </div>
        </div>

        ${d.showAddForm ? `
          <form class="ocam-add-form" data-el="addCamForm">
            <input type="text" class="text-input" data-el="camTitleIn" placeholder="Cam name (e.g. Oregon Zoo)" required>
            <input type="url" class="text-input" data-el="camUrlIn" placeholder="Direct .jpg image URL or YouTube Live URL" required>
            <button type="submit" class="btn-sm primary">Add</button>
          </form>
        ` : ''}

        <div class="ocam-pills" role="tablist" aria-label="Oregon & Portland Live Cameras">
          ${cams.map((c) => `
            <button type="button" class="w-chip ${d.viewMode === 'single' && c.id === cur.id ? 'active' : ''}" data-cam-id="${U.escapeHtml(c.id)}">
              ${U.escapeHtml(c.short || c.name)}
            </button>
          `).join('')}
        </div>

        ${d.viewMode === 'grid' ? `
          <div class="ocam-grid-wall">
            ${gridCams.map((c) => renderStageCard(c, true)).join('')}
          </div>
        ` : renderStageCard(cur, false)}
      `;

      // Wire fallback handlers on every live snapshot <img>
      const shown = d.viewMode === 'grid' ? gridCams : [cur];
      shown.forEach((cam) => {
        const img = body.querySelector(`[data-cam-img="${CSS.escape(cam.id)}"]`);
        if (img) bindImgFallback(img, cam);
      });

      body.querySelector('[data-el="addCamForm"]')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const title = body.querySelector('[data-el="camTitleIn"]')?.value.trim();
        const rawUrl = body.querySelector('[data-el="camUrlIn"]')?.value.trim();
        const safe = U.safeUrl(rawUrl);
        if (!title || !safe) {
          U.toast('Enter a cam name and valid https:// URL.');
          return;
        }
        const yt = parseYouTubeEmbed(safe);
        const newCam = {
          id: U.uid('cam'),
          name: title,
          short: title.slice(0, 18),
          region: 'Custom',
          elev: 'Live',
          subtitle: 'Custom classroom live camera',
          urls: yt ? [] : [safe],
          youtubeEmbed: yt || '',
          pageUrl: safe
        };
        d.customCams = d.customCams || [];
        d.customCams.push(newCam);
        d.activeId = newCam.id;
        d.viewMode = 'single';
        d.showAddForm = false;
        bust = Date.now();
        ctx.save();
        render();
        U.toast(`Added "${title}" live cam!`);
      });
    }

    function refreshNow() {
      bust = Date.now();
      render();
    }

    function syncAutoTimer() {
      clearInterval(iv);
      iv = null;
      if (d.autoRefresh) {
        iv = setInterval(() => {
          bust = Date.now();
          const timeEl = body.querySelector('[data-el="ocamTime"]');
          if (timeEl) {
            timeEl.textContent = `Updated ${U.formatTime(new Date(bust), { hour24: false, showSeconds: false })}`;
          }
          body.querySelectorAll('[data-cam-img]').forEach((img) => {
            const cam = allCams().find((c) => c.id === img.dataset.camImg);
            if (cam && cam.urls?.[0]) {
              img.src = withBust(cam.urls[0]);
            }
          });
        }, 60000);
      }
    }

    body.addEventListener('click', (e) => {
      const cBtn = e.target.closest('[data-cam-id]');
      if (cBtn) {
        d.activeId = cBtn.dataset.camId;
        d.viewMode = 'single';
        bust = Date.now();
        U.SoundFX.play('pop');
        ctx.save();
        render();
        return;
      }
      const fBtn = e.target.closest('[data-focus-cam]');
      if (fBtn) {
        d.activeId = fBtn.dataset.focusCam;
        d.viewMode = 'single';
        ctx.save();
        render();
        return;
      }
      const mBtn = e.target.closest('[data-mode]');
      if (mBtn) {
        d.viewMode = mBtn.dataset.mode;
        bust = Date.now();
        ctx.save();
        render();
        return;
      }
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (act === 'refreshCams') {
        refreshNow();
        U.toast('Refreshed live cams!');
      } else if (act === 'toggleAuto') {
        d.autoRefresh = !d.autoRefresh;
        ctx.save();
        syncAutoTimer();
        render();
      } else if (act === 'toggleAdd') {
        d.showAddForm = !d.showAddForm;
        render();
      }
    });

    render();
    syncAutoTimer();
    ctx.onCleanup(() => clearInterval(iv));
  };

  // ------------------------------------------------------------------------
  // 54. HOSFORD SITES (Quick Buttons & QR Codes for Student Headlines,
  //     Hosford Website & Clubs / HEAT Fall 2026 + Custom Links)
  // ------------------------------------------------------------------------
  const DEFAULT_HOSFORD_LINKS = [
    {
      id: 'hl-headlines',
      title: 'Hosford Headlines (Student Site)',
      tag: 'Students',
      icon: '📰',
      url: 'https://sites.google.com/pps.net/hosfordheadlines/home'
    },
    {
      id: 'hl-hosford',
      title: 'Hosford Middle School Website',
      tag: 'School',
      icon: '🐾',
      url: 'https://hosford.pps.net/'
    },
    {
      id: 'hl-clubs',
      title: 'Hosford Clubs · HEAT Fall 2026',
      tag: 'Clubs',
      icon: '🎯',
      url: 'https://www.hosfordptsa.org/heat-fall-2026'
    },
    {
      id: 'hl-shoutouts',
      title: 'Student & Staff Shoutouts',
      tag: 'Shoutouts',
      icon: '🌟',
      url: 'https://docs.google.com/forms/d/e/1FAIpQLSexQu1jYxirXYMCzCct4DdP60KEOGHOWijvVYg_Ceo3nH7B0w/viewform'
    }
  ];

  W.hosfordLinks = function (body, widget, ctx) {
    const d = widget.data = Object.assign({
      links: DEFAULT_HOSFORD_LINKS.map((l) => ({ ...l })),
      qrId: '',
      showAdd: false
    }, widget.data);

    // Ensure newly added or updated official Hosford links sync on previously saved widgets
    DEFAULT_HOSFORD_LINKS.forEach((def) => {
      const existing = d.links.find((l) => l.id === def.id);
      if (existing) {
        existing.url = def.url;
        existing.title = def.title;
      } else if (!d.links.some((l) => l.url === def.url)) {
        d.links.push({ ...def });
      }
    });

    function render() {
      const qrItem = d.links.find((l) => l.id === d.qrId);
      body.innerHTML = `
        <div class="w-toolbar" style="justify-content:space-between;margin-bottom:7px">
          <span class="muted-text" style="font-size:0.75rem;font-weight:700">Official Hosford Websites</span>
          <button type="button" class="w-chip ${d.showAdd ? 'active' : ''}" data-act="toggleAdd">+ Add Link</button>
        </div>

        ${d.showAdd ? `
          <form class="ocam-add-form" data-el="addLinkForm">
            <input type="text" class="text-input" data-el="hlTitleIn" placeholder="Button label" required>
            <input type="url" class="text-input" data-el="hlUrlIn" placeholder="https://..." required>
            <button type="submit" class="btn-sm primary">Add</button>
          </form>
        ` : ''}

        <div class="hlinks-stack compact">
          ${d.links.map((l) => `
            <div class="hlinks-card compact" data-hl-id="${U.escapeHtml(l.id)}">
              <a class="hlinks-main-btn" href="${U.escapeHtml(l.url)}" target="_blank" rel="noopener noreferrer">
                <span class="hlinks-ico" aria-hidden="true">${l.icon || '🔗'}</span>
                <span class="hlinks-main-txt">
                  <strong>${U.escapeHtml(l.title)}</strong>
                  <span class="hlinks-url">${U.escapeHtml(l.url.replace(/^https?:\/\//, ''))}</span>
                </span>
                <span class="hlinks-open-arrow" aria-hidden="true">↗</span>
              </a>
              <button type="button" class="w-chip ${d.qrId === l.id ? 'active' : ''}" data-act="toggleQr" title="Show scannable QR code">QR</button>
              ${!l.id.startsWith('hl-') ? '<button type="button" class="w-btn" data-act="delLink" aria-label="Remove link">&times;</button>' : ''}
            </div>
          `).join('')}
        </div>

        ${qrItem ? `
          <div class="hlinks-qr-panel compact">
            <canvas class="hlinks-qr-canvas" data-el="hlQrCanvas" width="136" height="136"></canvas>
            <div style="min-width:0">
              <div class="hlinks-qr-title">${U.escapeHtml(qrItem.title)}</div>
              <div class="hlinks-qr-sub">Scan to open on Chromebook or phone</div>
              <button type="button" class="w-chip" data-act="closeQr" style="margin-top:6px">Hide QR</button>
            </div>
          </div>
        ` : ''}
      `;

      if (qrItem) {
        const cvs = body.querySelector('[data-el="hlQrCanvas"]');
        if (cvs && U.QRCodeEngine?.renderToCanvas) {
          U.QRCodeEngine.renderToCanvas(cvs, qrItem.url, 136);
        }
      }

      body.querySelector('[data-el="addLinkForm"]')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const title = body.querySelector('[data-el="hlTitleIn"]')?.value.trim();
        const raw = body.querySelector('[data-el="hlUrlIn"]')?.value.trim();
        const safe = U.safeUrl(raw);
        if (!title || !safe) { U.toast('Enter a label and valid URL.'); return; }
        d.links.push({ id: U.uid('link'), title, tag: 'Link', icon: '🔗', url: safe });
        d.showAdd = false;
        ctx.save();
        render();
      });
    }

    body.addEventListener('click', (e) => {
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (!act) return;
      const rowId = e.target.closest('[data-hl-id]')?.dataset.hlId;
      if (act === 'toggleAdd') {
        d.showAdd = !d.showAdd;
        render();
      } else if (act === 'toggleQr' && rowId) {
        d.qrId = d.qrId === rowId ? '' : rowId;
        U.SoundFX.play('pop');
        ctx.save();
        render();
      } else if (act === 'closeQr') {
        d.qrId = '';
        ctx.save();
        render();
      } else if (act === 'delLink' && rowId) {
        d.links = d.links.filter((l) => l.id !== rowId);
        if (d.qrId === rowId) d.qrId = '';
        ctx.save();
        render();
      }
    });

    render();
  };

  // ------------------------------------------------------------------------
  // 55. FOCUS MUSIC (Background Lofi Streams, Pop Instrumentals & Random)
  // ------------------------------------------------------------------------
  const FOCUS_MUSIC_CHANNELS = [
    // Mellow Lofi Vibes (8 verified streams & mixes)
    {
      id: 'lofi-girl',
      name: 'Lofi Girl · Study & Relax',
      short: 'Lofi Girl',
      cat: 'lofi',
      badge: '24/7 Live',
      vibe: 'Warm classic lofi hip-hop beats to study & focus',
      ytId: 'jfKfPfyJRdk'
    },
    {
      id: 'chillhop-jazz',
      name: 'Chillhop Radio · Jazzy Lofi',
      short: 'Chillhop Jazz',
      cat: 'lofi',
      badge: '24/7 Live',
      vibe: 'Smooth jazzy lofi hip-hop & mellow piano grooves',
      ytId: '5yx6BWlEVcY'
    },
    {
      id: 'chillhop-study',
      name: 'Chillhop · Beats to Focus',
      short: 'Chillhop Study',
      cat: 'lofi',
      badge: '24/7 Live',
      vibe: 'Steady mellow study beats for independent work',
      ytId: '7NOSDKb0HlU'
    },
    {
      id: 'lofi-synthwave',
      name: 'Lofi Girl · Synthwave Chill',
      short: 'Synthwave',
      cat: 'lofi',
      badge: '24/7 Live',
      vibe: 'Dreamy mellow retro synth beats for deep work',
      ytId: '4xDzrJKXOOY'
    },
    {
      id: 'lofi-1am',
      name: '1 A.M. Study Session',
      short: '1 A.M. Lofi',
      cat: 'lofi',
      badge: '1-Hr Mix',
      vibe: 'Cozy rainy-day mellow lofi hip-hop mix',
      ytId: 'lTRiuFIWV54'
    },
    {
      id: 'lofi-best',
      name: 'Best of Lofi Hip Hop',
      short: 'Best of Lofi',
      cat: 'lofi',
      badge: '1-Hr Mix',
      vibe: 'Curated mellow study beats with zero lyrics',
      ytId: 'n61ULEU7CO0'
    },
    {
      id: 'lofi-codefi',
      name: 'Code-Fi · Focus & Flow',
      short: 'Code-Fi',
      cat: 'lofi',
      badge: '1-Hr Mix',
      vibe: 'Calm, low-distraction lofi beats for writing & STEM',
      ytId: 'f02mOEt11OQ'
    },
    {
      id: 'lofi-chillstep',
      name: 'Chillstep Focus Flow',
      short: 'Chillstep',
      cat: 'lofi',
      badge: '1-Hr Mix',
      vibe: 'Ambient electronic chillstep for deep concentration',
      ytId: 'M5QY2_8704o'
    },

    // Pop Instrumentals (6 verified continuous instrumental pop loops)
    {
      id: 'pop-all-mix',
      name: 'Pop Piano & Cello Radio (All Hits)',
      short: 'Pop Radio Loop',
      cat: 'pop',
      badge: 'Pop Loop',
      vibe: 'Continuous lyric-free piano & cello covers of modern pop hits',
      ytId: 'QgaTQ5-XfMM',
      playlist: 'QgaTQ5-XfMM,mOO5qRjVFLw,0VqTwnAuHws,mJ_fkw5j-t0,n_lqtqsXzkM,6Dakd7EIgBE,rR94NDIfGmA,Cgovv8jWETM'
    },
    {
      id: 'pop-taylor',
      name: 'Acoustic Pop Piano & Cello Ballads',
      short: 'Pop Ballads',
      cat: 'pop',
      badge: 'Pop Loop',
      vibe: 'Gentle piano & cello pop melodies (You Say, A Thousand Years, Fight Song)',
      ytId: 'n_lqtqsXzkM',
      playlist: 'n_lqtqsXzkM,QgaTQ5-XfMM,mOO5qRjVFLw,6Dakd7EIgBE'
    },
    {
      id: 'pop-upbeat',
      name: 'Upbeat Pop Instrumentals',
      short: 'Upbeat Pop',
      cat: 'pop',
      badge: 'Pop Loop',
      vibe: 'Energetic lyric-free pop hits on 5-man piano & strings',
      ytId: '0VqTwnAuHws',
      playlist: '0VqTwnAuHws,mJ_fkw5j-t0,Cgovv8jWETM,rR94NDIfGmA'
    },
    {
      id: 'pop-strings',
      name: 'Pop Meets Classical Strings',
      short: 'Pop Strings',
      cat: 'pop',
      badge: 'Pop Loop',
      vibe: 'OneRepublic, Coldplay & Michael Jackson on cello & piano',
      ytId: 'mJ_fkw5j-t0',
      playlist: 'mJ_fkw5j-t0,rR94NDIfGmA,Cgovv8jWETM,6Dakd7EIgBE'
    },
    {
      id: 'pop-fight',
      name: 'Inspiring Pop · Fight Song & Hits',
      short: 'Inspiring Pop',
      cat: 'pop',
      badge: 'Pop Loop',
      vibe: 'Uplifting instrumental pop covers for morning warm-ups & work time',
      ytId: 'mOO5qRjVFLw',
      playlist: 'mOO5qRjVFLw,Cgovv8jWETM,QgaTQ5-XfMM,0VqTwnAuHws'
    },
    {
      id: 'pop-cello',
      name: 'Coldplay · Paradise (Cello & Piano)',
      short: 'Cello & Piano',
      cat: 'pop',
      badge: 'Pop Loop',
      vibe: 'Expressive cello & piano arrangements of iconic pop favorites',
      ytId: 'Cgovv8jWETM',
      playlist: 'Cgovv8jWETM,mJ_fkw5j-t0,6Dakd7EIgBE,QgaTQ5-XfMM'
    },

    // Holiday & Seasonal Lofi (9 verified seasonal mixes)
    {
      id: 'hol-winter',
      name: 'Winter Lofi Mix · Lofi Girl',
      short: '❄️ Winter Lofi',
      cat: 'holiday',
      badge: '3-Hr Mix',
      vibe: 'Cozy snowy winter lofi beats to chill & study to',
      ytId: 'S-4hwfyK-XQ'
    },
    {
      id: 'hol-christmas',
      name: 'Cozy Holiday & Christmas Radio',
      short: '🎄 Holiday Radio',
      cat: 'holiday',
      badge: 'Holiday',
      vibe: 'Warm fireplace & twinkling holiday lofi ambience',
      ytId: '4t4AQ15yj1M'
    },
    {
      id: 'hol-chillhop-winter',
      name: 'Chillhop Essentials · Winter',
      short: '⛄ Chillhop Winter',
      cat: 'holiday',
      badge: 'Winter Mix',
      vibe: 'Crisp jazzy winter lofi beats from Chillhop Music',
      ytId: 'ADEV7bZwCVY'
    },
    {
      id: 'hol-halloween',
      name: 'Halloween Spooky Lofi (8 Hrs)',
      short: '🎃 Halloween Lofi',
      cat: 'holiday',
      badge: '8-Hr Mix',
      vibe: 'Playful spooky Halloween lofi beats & autumn ambience',
      ytId: 'vadHXNBy4jQ'
    },
    {
      id: 'hol-autumn',
      name: 'Cozy Autumn · Fall Lofi',
      short: '🍂 Cozy Autumn',
      cat: 'holiday',
      badge: 'Fall Mix',
      vibe: 'Warm sweater-weather autumn lofi beats to study to',
      ytId: '_jH2oTNRe7g'
    },
    {
      id: 'hol-thanksgiving',
      name: 'Thanksgiving & Fall Vibes Lofi',
      short: '🦃 Thanksgiving',
      cat: 'holiday',
      badge: 'Fall Mix',
      vibe: 'Grateful cozy November & Thanksgiving lofi study beats',
      ytId: 'n-Vrha4pSPg'
    },
    {
      id: 'hol-valentines',
      name: 'Valentine\'s Cozy Lofi (3 Hrs)',
      short: '💖 Valentine Lofi',
      cat: 'holiday',
      badge: '3-Hr Mix',
      vibe: 'Warm February lofi background beats for calm classroom focus',
      ytId: 'NH8uI4EJ0bo'
    },
    {
      id: 'hol-spring',
      name: 'Cozy Spring Lofi · Lofi Girl',
      short: '🌸 Cozy Spring',
      cat: 'holiday',
      badge: 'Spring Mix',
      vibe: 'Fresh sunny spring blossoms & chill lofi study beats',
      ytId: 'fsPRybb-xXg'
    },
    {
      id: 'hol-summer',
      name: 'Summer Chill Lofi · Lofi Girl',
      short: '☀️ Summer Lofi',
      cat: 'holiday',
      badge: 'Summer Mix',
      vibe: 'Breezy warm-weather summer lofi beats to relax & focus',
      ytId: 'XVFUtEh9zrY'
    },

    // Video Game Lofi (10 verified Nintendo & gaming lofi mixes)
    {
      id: 'game-mario-chill',
      name: 'Mario & Chill 3 · GameChops',
      short: '🍄 Mario & Chill',
      cat: 'gaming',
      badge: 'Nintendo',
      vibe: 'Chill lofi beats from Super Mario Galaxy, Odyssey & Wonder',
      ytId: '3o3NOH8ND0s'
    },
    {
      id: 'game-mario64',
      name: 'Super Mario 64 Lofi',
      short: '⭐ Mario 64 Lofi',
      cat: 'gaming',
      badge: 'Nintendo',
      vibe: 'Relax & unwind in the Mushroom Kingdom with Mario 64 lofi',
      ytId: 'ewqEvgPKt2k'
    },
    {
      id: 'game-zelda',
      name: 'Zelda & Chill · GameChops',
      short: '🗡️ Zelda & Chill',
      cat: 'gaming',
      badge: 'Nintendo',
      vibe: 'Classic Legend of Zelda lofi study beats by Mikel & GameChops',
      ytId: 'GdzrrWA8e7A'
    },
    {
      id: 'game-pokemon',
      name: 'Poké & Chill · GameChops',
      short: '⚡ Poké & Chill',
      cat: 'gaming',
      badge: 'Nintendo',
      vibe: 'Nostalgic Pokémon lofi beats for focus & independent work',
      ytId: '2DVpys50LVE'
    },
    {
      id: 'game-minecraft',
      name: 'Minecraft LoFi · Official',
      short: '🟩 Minecraft LoFi',
      cat: 'gaming',
      badge: 'Official',
      vibe: 'Soothing official Minecraft synths for calm focus & building',
      ytId: 'jAS-GKmQ_5o'
    },
    {
      id: 'game-stardew',
      name: 'Stardew & Chill · GameChops',
      short: '🌾 Stardew Valley',
      cat: 'gaming',
      badge: 'Cozy Game',
      vibe: 'Organic cozy lofi & study beats from Stardew Valley',
      ytId: 'yEPUhesWICA'
    },
    {
      id: 'game-acnh',
      name: 'Animal Crossing Cozy Café',
      short: '🍃 Animal Crossing',
      cat: 'gaming',
      badge: 'Nintendo',
      vibe: 'Smooth jazz piano & Animal Crossing café ambience',
      ytId: 'VPFxZw5qUwE'
    },
    {
      id: 'game-kirby',
      name: 'Kirby Dream Land Lofi',
      short: '🌟 Kirby Lofi',
      cat: 'gaming',
      badge: 'Nintendo',
      vibe: 'Playful dreamy Kirby lofi & chiptune study beats',
      ytId: 'bf7fqGbRa-M'
    },
    {
      id: 'game-undertale',
      name: 'Undertale Lofi Mix (1 Hr)',
      short: '💛 Undertale Lofi',
      cat: 'gaming',
      badge: '1-Hr Mix',
      vibe: 'Relaxing Undertale lofi hip-hop beats to stay determined to',
      ytId: 'yjU4epIX5_k'
    },
    {
      id: 'game-megamix',
      name: '10 Hours of Video Game Lofi',
      short: '🎮 10-Hr Game Mix',
      cat: 'gaming',
      badge: '10-Hr Mix',
      vibe: 'Non-stop all-Nintendo & classic video game lofi mega-mix',
      ytId: '5jaT_8hy3Vg'
    }
  ];

  const FOCUS_MUSIC_CAT_META = {
    lofi: { label: 'LOFI', cls: '' },
    pop: { label: 'POP', cls: 'is-pop' },
    holiday: { label: 'HOLIDAY', cls: 'is-holiday' },
    gaming: { label: 'GAME', cls: 'is-gaming' }
  };

  W.bgMusic = function (body, widget, ctx) {
    const d = widget.data = Object.assign({
      activeId: 'lofi-girl',
      cat: 'all', // 'all' | 'lofi' | 'pop' | 'holiday' | 'gaming'
      compact: false,
      showAdd: false,
      volume: 65,
      lastVolume: 65,
      muted: false,
      customChannels: []
    }, widget.data);

    const volCtrl = createYtVolumeController(ctx);
    let shouldAutoplay = false;

    function allChannels() {
      return [...FOCUS_MUSIC_CHANNELS, ...(d.customChannels || [])];
    }

    function filteredChannels() {
      const list = allChannels();
      if (d.cat === 'all') return list;
      return list.filter((c) => c.cat === d.cat);
    }

    function buildEmbedUrl(ch, autoplay) {
      if (!ch) return '';
      if (ch.customEmbed) {
        const sep = ch.customEmbed.includes('?') ? '&' : '?';
        const base = autoplay ? `${ch.customEmbed}${sep}autoplay=1` : ch.customEmbed;
        return appendYtApiParams(base);
      }
      const params = new URLSearchParams({ rel: '0', modestbranding: '1' });
      if (autoplay) params.set('autoplay', '1');
      if (ch.playlist) {
        params.set('playlist', ch.playlist);
        params.set('loop', '1');
      }
      return appendYtApiParams(`https://www.youtube.com/embed/${ch.ytId}?${params.toString()}`);
    }

    function parseCustomYouTube(raw) {
      const s = String(raw || '').trim();
      if (!s) return null;
      const listMatch = s.match(/[?&]list=([A-Za-z0-9_-]+)/);
      const vidMatch = s.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
      if (vidMatch) {
        const ytId = vidMatch[1];
        return {
          ytId,
          customEmbed: listMatch
            ? `https://www.youtube.com/embed/${ytId}?list=${listMatch[1]}&rel=0`
            : `https://www.youtube.com/embed/${ytId}?rel=0`
        };
      }
      if (listMatch) {
        return {
          ytId: '',
          customEmbed: `https://www.youtube.com/embed/videoseries?list=${listMatch[1]}`
        };
      }
      return null;
    }

    function render() {
      const all = allChannels();
      const visible = filteredChannels();
      const cur = all.find((c) => c.id === d.activeId) || visible[0] || all[0];
      const lofiCount = all.filter((c) => c.cat === 'lofi').length;
      const popCount = all.filter((c) => c.cat === 'pop').length;
      const holidayCount = all.filter((c) => c.cat === 'holiday').length;
      const gamingCount = all.filter((c) => c.cat === 'gaming').length;
      const embedUrl = buildEmbedUrl(cur, shouldAutoplay);
      shouldAutoplay = false;

      body.innerHTML = `
        <div class="bm-topbar">
          <div class="btn-row bm-cat-row" style="gap:4px">
            <button type="button" class="w-chip ${d.cat === 'all' ? 'active' : ''}" data-bm-cat="all">All (${all.length})</button>
            <button type="button" class="w-chip ${d.cat === 'lofi' ? 'active' : ''}" data-bm-cat="lofi">Lofi (${lofiCount})</button>
            <button type="button" class="w-chip ${d.cat === 'pop' ? 'active' : ''}" data-bm-cat="pop">Pop (${popCount})</button>
            <button type="button" class="w-chip ${d.cat === 'holiday' ? 'active' : ''}" data-bm-cat="holiday">Holiday (${holidayCount})</button>
            <button type="button" class="w-chip ${d.cat === 'gaming' ? 'active' : ''}" data-bm-cat="gaming">Video Games (${gamingCount})</button>
          </div>
          <div class="btn-row" style="gap:5px">
            <button type="button" class="btn-sm primary bm-rand-btn" data-act="randomChannel" title="Pick a random channel from this category">🎲 Random Vibe</button>
            <button type="button" class="w-chip ${d.compact ? 'active' : ''}" data-act="toggleCompact" title="Switch between compact audio bar and full video">${d.compact ? 'Full Video' : 'Compact'}</button>
            <button type="button" class="w-chip ${d.showAdd ? 'active' : ''}" data-act="toggleAdd">+ Add</button>
          </div>
        </div>

        ${d.showAdd ? `
          <form class="ocam-add-form" data-el="addMusicForm">
            <input type="text" class="text-input" data-el="bmTitleIn" placeholder="Station name (e.g. Studio Ghibli)" required>
            <input type="url" class="text-input" data-el="bmUrlIn" placeholder="YouTube video or playlist link..." required>
            <button type="submit" class="btn-sm primary">Save</button>
          </form>
        ` : ''}

        <div class="bm-now-bar">
          <div class="bm-eq" aria-hidden="true"><span></span><span></span><span></span></div>
          <div class="bm-now-text">
            <strong>${U.escapeHtml(cur.name)}</strong>
            <span>${U.escapeHtml(cur.vibe)}</span>
          </div>
          <span class="bm-badge">${U.escapeHtml(cur.badge || 'Stream')}</span>
        </div>

        ${volCtrl.renderBar(d, 'Focus Music volume')}

        <div class="bm-player-wrap ${d.compact ? 'is-compact' : ''}" data-el="bmPlayerWrap">
          <iframe class="bm-iframe" data-el="bmIframe" src="${U.escapeHtml(embedUrl)}" title="${U.escapeHtml(cur.name)}"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>
        </div>

        <div class="bm-channel-grid" role="list" aria-label="Background Music Channels">
          ${visible.map((ch) => {
            const meta = FOCUS_MUSIC_CAT_META[ch.cat] || FOCUS_MUSIC_CAT_META.lofi;
            return `
            <button type="button" class="bm-ch-btn ${ch.id === cur.id ? 'active' : ''}" data-bm-id="${U.escapeHtml(ch.id)}" title="${U.escapeHtml(ch.vibe)}">
              <span class="bm-ch-cat ${meta.cls}">${meta.label}</span>
              <span class="bm-ch-name">${U.escapeHtml(ch.short || ch.name)}</span>
              ${ch.customEmbed ? '<span class="bm-ch-del" data-del-bm="' + U.escapeHtml(ch.id) + '" title="Remove custom station">&times;</span>' : ''}
            </button>
          `;
          }).join('')}
        </div>
      `;

      volCtrl.attach(body, body.querySelector('[data-el="bmIframe"]'), d, () => ctx.save(), 65);

      body.querySelector('[data-el="addMusicForm"]')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const title = body.querySelector('[data-el="bmTitleIn"]')?.value.trim();
        const rawUrl = body.querySelector('[data-el="bmUrlIn"]')?.value.trim();
        const parsed = parseCustomYouTube(rawUrl);
        if (!title || !parsed) {
          U.toast('Enter a station name and valid YouTube video or playlist link.');
          return;
        }
        const cat = d.cat === 'all' ? 'lofi' : d.cat;
        const item = {
          id: U.uid('bm'),
          name: title,
          short: title.slice(0, 18),
          cat,
          badge: 'Custom',
          vibe: 'Custom teacher background music channel',
          ytId: parsed.ytId,
          customEmbed: parsed.customEmbed
        };
        d.customChannels = d.customChannels || [];
        d.customChannels.push(item);
        d.activeId = item.id;
        d.showAdd = false;
        shouldAutoplay = true;
        ctx.save();
        render();
        U.toast(`Saved "${title}"!`);
      });
    }

    body.addEventListener('click', (e) => {
      const delSpan = e.target.closest('[data-del-bm]');
      if (delSpan) {
        e.stopPropagation();
        const delId = delSpan.dataset.delBm;
        d.customChannels = (d.customChannels || []).filter((c) => c.id !== delId);
        if (d.activeId === delId) d.activeId = FOCUS_MUSIC_CHANNELS[0].id;
        ctx.save();
        render();
        return;
      }
      const catBtn = e.target.closest('[data-bm-cat]');
      if (catBtn) {
        d.cat = catBtn.dataset.bmCat;
        ctx.save();
        render();
        return;
      }
      const chBtn = e.target.closest('[data-bm-id]');
      if (chBtn) {
        d.activeId = chBtn.dataset.bmId;
        shouldAutoplay = true;
        U.SoundFX.play('pop');
        ctx.save();
        render();
        return;
      }
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (act === 'randomChannel') {
        const pool = filteredChannels();
        if (!pool.length) return;
        const others = pool.length > 1 ? pool.filter((c) => c.id !== d.activeId) : pool;
        const pick = others[Math.floor(Math.random() * others.length)];
        d.activeId = pick.id;
        shouldAutoplay = true;
        U.SoundFX.play('pop');
        ctx.save();
        render();
        U.toast(`Now playing: ${pick.name}`);
      } else if (act === 'toggleCompact') {
        d.compact = !d.compact;
        ctx.save();
        // Toggle CSS class in-place so the YouTube stream keeps playing without reloading!
        const wrap = body.querySelector('[data-el="bmPlayerWrap"]');
        const btn = body.querySelector('[data-act="toggleCompact"]');
        if (wrap) wrap.classList.toggle('is-compact', d.compact);
        if (btn) {
          btn.classList.toggle('active', d.compact);
          btn.textContent = d.compact ? 'Full Video' : 'Compact';
        }
      } else if (act === 'toggleAdd') {
        d.showAdd = !d.showAdd;
        render();
      }
    });

    render();
  };

  // ------------------------------------------------------------------------
  // 56. CLASSROOM SOUNDBOARD (25 Verified Movie, Gaming & Classroom Clips)
  // ------------------------------------------------------------------------
  const SOUNDBOARD_CLIPS = [
    // Heroes & Movies (9 verified embeddable YouTube clips)
    { id: 'sb-optimus', icon: '🤖', label: 'Autobots, Roll Out!', title: 'Optimus Prime · "Autobots, Roll Out!"', cat: 'heroes', ytId: 'qXDaLB3NtRA' },
    { id: 'sb-transform', icon: '⚙️', label: 'Transformers Morph', title: 'Transformers Transforming Sound Effect', cat: 'heroes', ytId: 'xQB6OYxHaTQ' },
    { id: 'sb-avengers', icon: '🛡️', label: 'Avengers Assemble!', title: 'Captain America · "Avengers, Assemble!"', cat: 'heroes', ytId: 'C0zw4uxU2b0' },
    { id: 'sb-hello', icon: '👋', label: 'Hello There!', title: 'Obi-Wan Kenobi · "Hello There!"', cat: 'heroes', ytId: 'ZzJqfBCaceg' },
    { id: 'sb-yoda', icon: '🟢', label: 'Do or Do Not', title: 'Yoda · "Do. Or do not. There is no try."', cat: 'heroes', ytId: 'BQ4yd2W50No' },
    { id: 'sb-gandalf', icon: '🧙', label: 'Shall Not Pass!', title: 'Gandalf · "You Shall Not Pass!"', cat: 'heroes', ytId: 'dAoM-PiD5gc' },
    { id: 'sb-buzz', icon: '🚀', label: 'Infinity & Beyond!', title: 'Buzz Lightyear · "To Infinity and Beyond!"', cat: 'heroes', ytId: 'LdMb9D9WF5k' },
    { id: 'sb-saber', icon: '⚔️', label: 'Lightsaber On', title: 'Star Wars Lightsaber Ignition Sound', cat: 'heroes', ytId: 'RHuMQ9m-UJs' },
    { id: 'sb-vader', icon: '🖤', label: 'Imperial March', title: 'Darth Vader · The Imperial March', cat: 'heroes', ytId: '-bzWSJG93P8' },

    // Video Games (8 verified embeddable YouTube clips)
    { id: 'sb-coin', icon: '🪙', label: 'Mario Coin', title: 'Super Mario Bros. Coin Sound Effect', cat: 'games', ytId: 'mQSmVZU5EL4' },
    { id: 'sb-1up', icon: '🍄', label: 'Mario 1-Up', title: 'Super Mario Bros. 1-Up Extra Life Sound', cat: 'games', ytId: 'o3Tlv7h9I3Y' },
    { id: 'sb-clear', icon: '🚩', label: 'Mario Level Clear', title: 'Super Mario Bros. Stage Clear Fanfare', cat: 'games', ytId: 'Zju3DoAoPXo' },
    { id: 'sb-zelda', icon: '🗝️', label: 'Zelda Chest Open', title: 'Legend of Zelda · Open Treasure Chest', cat: 'games', ytId: '5VRr9NG7RE0' },
    { id: 'sb-amongus', icon: '🚨', label: 'Emergency Meeting', title: 'Among Us · Emergency Meeting Alert', cat: 'games', ytId: 'gVylTS6Y1Bs' },
    { id: 'sb-mc-lvl', icon: '✨', label: 'Minecraft Level Up', title: 'Minecraft XP Level-Up Sound Effect', cat: 'games', ytId: 'u-LZWxCYcKM' },
    { id: 'sb-mgs', icon: '❗', label: 'Alert! (!)', title: 'Metal Gear Solid Exclamation Alert', cat: 'games', ytId: 'An7ZD-s6aHY' },
    { id: 'sb-poke', icon: '⚡', label: 'PokéCenter Heal', title: 'Pokémon Center Healing Jingle', cat: 'games', ytId: '3SFe0ZgLS9Y' },

    // Classroom & Comedy Cues (8 verified embeddable YouTube clips)
    { id: 'sb-jeopardy', icon: '❓', label: 'Jeopardy! 30s', title: 'Jeopardy! 30-Second Think Countdown', cat: 'comedy', ytId: 'S-dfhzmMr0E' },
    { id: 'sb-applause', icon: '👏', label: 'Crowd Applause', title: 'Applause & Crowd Cheering', cat: 'comedy', ytId: 'barWV7RWkq0' },
    { id: 'sb-drumroll', icon: '🥁', label: 'Drumroll Please', title: 'Suspenseful Snare Drumroll', cat: 'comedy', ytId: '2ViZqQkddCc' },
    { id: 'sb-airhorn', icon: '📣', label: 'DJ Airhorn Hype', title: 'Hype DJ Airhorn Celebration', cat: 'comedy', ytId: 'OFr74zI1LBM' },
    { id: 'sb-later', icon: '⏳', label: 'A Few Moments Later', title: 'SpongeBob · "A Few Moments Later..."', cat: 'comedy', ytId: '-2Z0Y3Kk8nU' },
    { id: 'sb-badum', icon: '🪘', label: 'Ba-Dum-Tss!', title: 'Classic Rimshot Punchline Sound', cat: 'comedy', ytId: 'bcYppAs6ZdI' },
    { id: 'sb-dundun', icon: '😱', label: 'Dun-Dun-DUUUN!', title: 'Dramatic Plot Twist Sting', cat: 'comedy', ytId: 'cphNpqKpKc4' },
    { id: 'sb-crickets', icon: '🦗', label: 'Crickets Chirping', title: 'Awkward Classroom Silence Crickets', cat: 'comedy', ytId: 'CpGtBnVZLSk' }
  ];

  W.soundboard = function (body, widget, ctx) {
    const d = widget.data = Object.assign({
      cat: 'all', // 'all' | 'heroes' | 'games' | 'comedy'
      activeId: '',
      showVideo: false,
      showAdd: false,
      volume: 85,
      lastVolume: 85,
      muted: false,
      customClips: []
    }, widget.data);

    const volCtrl = createYtVolumeController(ctx);
    let playNonce = 0;

    function allClips() {
      return [...SOUNDBOARD_CLIPS, ...(d.customClips || [])];
    }

    function filteredClips() {
      const list = allClips();
      if (d.cat === 'all') return list;
      return list.filter((c) => c.cat === d.cat);
    }

    function extractYtId(raw) {
      const s = String(raw || '').trim();
      const m = s.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
      return m ? m[1] : '';
    }

    function buildClipUrl(clip) {
      if (!clip || !clip.ytId) return '';
      const params = new URLSearchParams({
        rel: '0',
        modestbranding: '1',
        autoplay: '1'
      });
      if (clip.start) params.set('start', String(clip.start));
      // Append playNonce in fragment so re-clicking the same pad replays from 0:00
      return `${appendYtApiParams(`https://www.youtube-nocookie.com/embed/${encodeURIComponent(clip.ytId)}?${params.toString()}`)}#play=${playNonce}`;
    }

    function render() {
      const all = allClips();
      const visible = filteredClips();
      const cur = d.activeId ? all.find((c) => c.id === d.activeId) : null;
      const heroesCount = all.filter((c) => c.cat === 'heroes').length;
      const gamesCount = all.filter((c) => c.cat === 'games').length;
      const comedyCount = all.filter((c) => c.cat === 'comedy').length;
      const embedUrl = cur ? buildClipUrl(cur) : '';

      body.innerHTML = `
        <div class="bm-topbar">
          <div class="btn-row bm-cat-row" style="gap:4px">
            <button type="button" class="w-chip ${d.cat === 'all' ? 'active' : ''}" data-sb-cat="all">All (${all.length})</button>
            <button type="button" class="w-chip ${d.cat === 'heroes' ? 'active' : ''}" data-sb-cat="heroes">Heroes &amp; Movies (${heroesCount})</button>
            <button type="button" class="w-chip ${d.cat === 'games' ? 'active' : ''}" data-sb-cat="games">Games (${gamesCount})</button>
            <button type="button" class="w-chip ${d.cat === 'comedy' ? 'active' : ''}" data-sb-cat="comedy">Comedy &amp; Cues (${comedyCount})</button>
          </div>
          <div class="btn-row" style="gap:4px">
            <button type="button" class="btn-sm primary bm-rand-btn" data-act="randomClip" title="Play a random clip from this tab">🎲 Random</button>
            <button type="button" class="w-chip" data-act="stopClip" ${!cur ? 'disabled' : ''}>Stop</button>
            <button type="button" class="w-chip ${d.showVideo ? 'active' : ''}" data-act="toggleVideo" title="Show or hide clip video preview">${d.showVideo ? 'Hide Video' : 'Show Video'}</button>
            <button type="button" class="w-chip ${d.showAdd ? 'active' : ''}" data-act="toggleAdd">+ Add</button>
          </div>
        </div>

        ${d.showAdd ? `
          <form class="ocam-add-form" data-el="addClipForm">
            <input type="text" class="text-input" data-el="sbLabelIn" placeholder="Button label (e.g. Optimus Prime)" required>
            <input type="url" class="text-input" data-el="sbUrlIn" placeholder="YouTube clip link..." required>
            <button type="submit" class="btn-sm primary">Save</button>
          </form>
        ` : ''}

        ${volCtrl.renderBar(d, 'Soundboard volume')}

        <div class="sb-now-bar ${cur ? 'is-playing' : ''}">
          ${cur ? '<div class="bm-eq" aria-hidden="true"><span></span><span></span><span></span></div>' : '<span class="sb-idle-dot" aria-hidden="true">🔊</span>'}
          <div class="sb-now-text">
            <strong>${cur ? U.escapeHtml(cur.icon + ' ' + cur.title) : 'Classroom Soundboard Ready'}</strong>
            <span>${cur ? 'Tap the same pad again to replay, or click Stop' : 'Tap any of the ' + all.length + ' pads below to play instantly'}</span>
          </div>
          ${cur ? `<a class="sb-yt-link" href="https://www.youtube.com/watch?v=${encodeURIComponent(cur.ytId)}" target="_blank" rel="noopener noreferrer" title="Open clip on YouTube">YouTube ↗</a>` : ''}
        </div>

        ${embedUrl ? `
          <div class="sb-player-wrap ${d.showVideo ? 'is-video' : 'is-mini'}" data-el="sbPlayerWrap">
            <iframe class="bm-iframe" data-el="sbIframe" src="${U.escapeHtml(embedUrl)}" title="${U.escapeHtml(cur.title)}"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>
          </div>
        ` : ''}

        <div class="sb-pad-grid" role="list" aria-label="Classroom Soundboard Clips">
          ${visible.map((clip) => `
            <button type="button" class="sb-pad is-${U.escapeHtml(clip.cat)} ${cur && cur.id === clip.id ? 'active' : ''}" data-sb-id="${U.escapeHtml(clip.id)}" title="${U.escapeHtml(clip.title)}">
              <span class="sb-pad-icon" aria-hidden="true">${U.escapeHtml(clip.icon || '🔊')}</span>
              <span class="sb-pad-label">${U.escapeHtml(clip.label)}</span>
              ${clip.custom ? '<span class="bm-ch-del" data-del-sb="' + U.escapeHtml(clip.id) + '" title="Remove custom clip">&times;</span>' : ''}
            </button>
          `).join('')}
        </div>
      `;

      volCtrl.attach(body, body.querySelector('[data-el="sbIframe"]'), d, () => ctx.save(), 85);

      body.querySelector('[data-el="addClipForm"]')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const label = body.querySelector('[data-el="sbLabelIn"]')?.value.trim();
        const rawUrl = body.querySelector('[data-el="sbUrlIn"]')?.value.trim();
        const ytId = extractYtId(rawUrl);
        if (!label || !ytId) {
          U.toast('Enter a button label and valid YouTube clip link.');
          return;
        }
        const cat = d.cat === 'all' ? 'heroes' : d.cat;
        const item = {
          id: U.uid('sb'),
          icon: '🎬',
          label: label.slice(0, 22),
          title: label,
          cat,
          ytId,
          custom: true
        };
        d.customClips = d.customClips || [];
        d.customClips.push(item);
        d.activeId = item.id;
        d.showAdd = false;
        playNonce += 1;
        ctx.save();
        render();
        U.toast(`Saved "${label}" to Soundboard!`);
      });
    }

    body.addEventListener('click', (e) => {
      const delSpan = e.target.closest('[data-del-sb]');
      if (delSpan) {
        e.stopPropagation();
        const delId = delSpan.dataset.delSb;
        d.customClips = (d.customClips || []).filter((c) => c.id !== delId);
        if (d.activeId === delId) d.activeId = '';
        ctx.save();
        render();
        return;
      }
      const catBtn = e.target.closest('[data-sb-cat]');
      if (catBtn) {
        d.cat = catBtn.dataset.sbCat;
        ctx.save();
        render();
        return;
      }
      const padBtn = e.target.closest('[data-sb-id]');
      if (padBtn) {
        d.activeId = padBtn.dataset.sbId;
        playNonce += 1;
        ctx.save();
        render();
        return;
      }
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (act === 'randomClip') {
        const pool = filteredClips();
        if (!pool.length) return;
        const others = pool.length > 1 ? pool.filter((c) => c.id !== d.activeId) : pool;
        const pick = others[Math.floor(Math.random() * others.length)];
        d.activeId = pick.id;
        playNonce += 1;
        ctx.save();
        render();
        U.toast(`${pick.icon} ${pick.label}`);
      } else if (act === 'stopClip') {
        d.activeId = '';
        ctx.save();
        render();
      } else if (act === 'toggleVideo') {
        d.showVideo = !d.showVideo;
        ctx.save();
        // Toggle video visibility in-place so the playing clip doesn't restart
        const wrap = body.querySelector('[data-el="sbPlayerWrap"]');
        const btn = body.querySelector('[data-act="toggleVideo"]');
        if (wrap) {
          wrap.classList.toggle('is-video', d.showVideo);
          wrap.classList.toggle('is-mini', !d.showVideo);
        }
        if (btn) {
          btn.classList.toggle('active', d.showVideo);
          btn.textContent = d.showVideo ? 'Hide Video' : 'Show Video';
        }
      } else if (act === 'toggleAdd') {
        d.showAdd = !d.showAdd;
        render();
      }
    });

    render();
  };
})(window.HosfordWidgets, window.HosfordUtils);
