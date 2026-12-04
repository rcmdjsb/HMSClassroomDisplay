/* ==========================================================================
   Hosford Classroom Display — Student Engagement & Gamification Widgets (6)
   Randomizer, Group Maker, Scoreboard, Dice, Poll, Stickers
   ========================================================================== */

window.HosfordWidgets = window.HosfordWidgets || {};

(function (W, U) {
  'use strict';

  // ------------------------------------------------------------------------
  // 8. RANDOMIZER (Name Picker connected to Class Rosters)
  // ------------------------------------------------------------------------
  W.randomizer = function (body, widget, ctx) {
    const rosters = ctx.getRosters();
    const d = widget.data = Object.assign({
      rosterId: rosters[0]?.id || '',
      noRepeats: true,
      used: [],
      lastPicked: ''
    }, widget.data);

    let spinning = false;

    function getActiveRoster() {
      const list = ctx.getRosters();
      return list.find((r) => r.id === d.rosterId) || list[0] || { id: '', name: 'Empty Roster', names: [] };
    }

    function render() {
      const list = ctx.getRosters();
      const active = getActiveRoster();
      d.rosterId = active.id;
      const available = d.noRepeats
        ? active.names.filter((n) => !d.used.includes(n))
        : active.names;

      body.innerHTML = `
        <div class="w-toolbar">
          <select class="select-input" data-el="rosterSel" style="flex:1;padding:5px 8px;font-size:0.8rem" aria-label="Select class roster">
            ${list.map((r) => `<option value="${U.escapeHtml(r.id)}" ${r.id === active.id ? 'selected' : ''}>${U.escapeHtml(r.name)} (${r.names.length})</option>`).join('')}
          </select>
          <button type="button" class="btn-sm" data-act="editRosters" title="Edit student lists">Edit</button>
        </div>
        <div class="randomizer-stage">
          <div class="randomizer-name" data-el="winner">${U.escapeHtml(d.lastPicked || 'Ready to Pick!')}</div>
          <div class="randomizer-sub" data-el="poolInfo">${available.length} of ${active.names.length} students remaining</div>
        </div>
        <div class="btn-row" style="justify-content:space-between;flex-wrap:wrap;">
          <label class="checkbox-label" style="font-size:0.78rem">
            <input type="checkbox" data-el="noRep" ${d.noRepeats ? 'checked' : ''}> No repeats
          </label>
          <div class="btn-row">
            <button type="button" class="btn-sm" data-act="reset">Reset</button>
            <button type="button" class="btn-sm primary" data-act="pick">${U.ICONS.randomizer} Choose Student</button>
          </div>
        </div>
      `;

      body.querySelector('[data-el="rosterSel"]').addEventListener('change', (e) => {
        d.rosterId = e.target.value;
        d.used = [];
        d.lastPicked = '';
        ctx.save();
        render();
      });

      body.querySelector('[data-el="noRep"]').addEventListener('change', (e) => {
        d.noRepeats = e.target.checked;
        ctx.save();
        render();
      });
    }

    body.addEventListener('click', (e) => {
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (!act) return;
      if (act === 'editRosters') {
        ctx.openRosters();
      } else if (act === 'reset') {
        d.used = [];
        d.lastPicked = '';
        ctx.save();
        render();
      } else if (act === 'pick' && !spinning) {
        const active = getActiveRoster();
        let pool = d.noRepeats ? active.names.filter((n) => !d.used.includes(n)) : active.names;
        if (!pool.length) {
          if (!active.names.length) {
            U.toast('Add students in Rosters first!');
            return;
          }
          d.used = [];
          pool = active.names.slice();
          U.toast('Everyone was picked — reshuffling full roster!');
        }
        spinning = true;
        const winnerEl = body.querySelector('[data-el="winner"]');
        let ticks = 0;
        const chosen = pool[Math.floor(Math.random() * pool.length)];
        const iv = setInterval(() => {
          winnerEl.textContent = pool[Math.floor(Math.random() * pool.length)];
          ticks++;
          if (ticks >= 14) {
            clearInterval(iv);
            spinning = false;
            d.lastPicked = chosen;
            if (d.noRepeats && !d.used.includes(chosen)) d.used.push(chosen);
            ctx.save();
            render();
            U.SoundFX.play('marimba');
            const rect = body.getBoundingClientRect();
            U.launchConfetti(rect.left + rect.width / 2, rect.top + rect.height / 2);
          }
        }, 65);
      }
    });

    render();
  };

  // ------------------------------------------------------------------------
  // 9. GROUP MAKER (Auto-Sort Rosters into Teams)
  // ------------------------------------------------------------------------
  W.groups = function (body, widget, ctx) {
    const rosters = ctx.getRosters();
    const d = widget.data = Object.assign({
      rosterId: rosters[0]?.id || '',
      mode: 'count', // 'count' (# of groups) or 'size' (students per group)
      value: 4,
      groups: []
    }, widget.data);

    const GROUP_COLORS = ['#2088A8', '#0D566B', '#059669', '#D97706', '#2563EB', '#0891B2', '#7C3AED', '#475569'];

    function getRoster() {
      const list = ctx.getRosters();
      return list.find((r) => r.id === d.rosterId) || list[0] || { id: '', name: 'Class', names: [] };
    }

    function generateGroups() {
      const roster = getRoster();
      const shuffled = roster.names.slice();
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
      }
      const numGroups = d.mode === 'count'
        ? Math.max(1, Math.min(shuffled.length || 1, d.value))
        : Math.max(1, Math.ceil(shuffled.length / Math.max(1, d.value)));

      const out = Array.from({ length: numGroups }, () => []);
      shuffled.forEach((name, idx) => {
        out[idx % numGroups].push(name);
      });
      d.groups = out;
      ctx.save();
    }

    function render() {
      const list = ctx.getRosters();
      const active = getRoster();
      d.rosterId = active.id;
      if (!d.groups.length && active.names.length) generateGroups();

      body.innerHTML = `
        <div class="w-toolbar">
          <select class="select-input" data-el="rosterSel" style="flex:1;min-width:120px;padding:5px 7px;font-size:0.78rem" aria-label="Roster">
            ${list.map((r) => `<option value="${U.escapeHtml(r.id)}" ${r.id === active.id ? 'selected' : ''}>${U.escapeHtml(r.name)}</option>`).join('')}
          </select>
          <select class="select-input" data-el="modeSel" style="width:auto;padding:5px 7px;font-size:0.78rem" aria-label="Grouping mode">
            <option value="count" ${d.mode === 'count' ? 'selected' : ''}># Groups</option>
            <option value="size" ${d.mode === 'size' ? 'selected' : ''}>Per Group</option>
          </select>
          <input type="number" class="timer-num" data-el="valIn" min="2" max="12" value="${d.value}" style="width:48px" aria-label="Group count or size">
          <button type="button" class="btn-sm primary" data-act="shuffle">Shuffle</button>
        </div>
        <div class="groups-grid">
          ${d.groups.map((grp, i) => `
            <div class="group-card">
              <div class="group-card-head" style="--g-color:${GROUP_COLORS[i % GROUP_COLORS.length]}">
                <span>Group ${i + 1}</span>
                <span>${grp.length}</span>
              </div>
              <ul>
                ${grp.map((name) => `<li>${U.escapeHtml(name)}</li>`).join('')}
              </ul>
            </div>
          `).join('')}
        </div>
      `;

      body.querySelector('[data-el="rosterSel"]').addEventListener('change', (e) => {
        d.rosterId = e.target.value;
        generateGroups();
        render();
      });
      body.querySelector('[data-el="modeSel"]').addEventListener('change', (e) => {
        d.mode = e.target.value;
        generateGroups();
        render();
      });
      body.querySelector('[data-el="valIn"]').addEventListener('change', (e) => {
        d.value = Math.max(1, parseInt(e.target.value, 10) || 2);
        generateGroups();
        render();
      });
    }

    body.addEventListener('click', (e) => {
      if (e.target.closest('[data-act="shuffle"]')) {
        generateGroups();
        U.SoundFX.play('pop');
        render();
      }
    });

    render();
  };

  // ------------------------------------------------------------------------
  // 10. SCOREBOARD (Husky Pack / Team Points)
  // ------------------------------------------------------------------------
  W.scoreboard = function (body, widget, ctx) {
    const TEAM_PALETTE = ['#2088A8', '#0D566B', '#059669', '#0284C7', '#D97706', '#7C3AED'];
    const d = widget.data = Object.assign({
      teams: [
        { id: U.uid('tm'), name: 'Teal Pack', score: 0, color: '#2088A8' },
        { id: U.uid('tm'), name: 'Pine Pack', score: 0, color: '#0D566B' }
      ]
    }, widget.data);

    function render() {
      const maxScore = Math.max(...d.teams.map((t) => t.score), 1);
      body.innerHTML = `
        <div class="w-toolbar" style="justify-content:space-between">
          <button type="button" class="btn-sm" data-act="addTeam">+ Add Team</button>
          <button type="button" class="btn-sm" data-act="resetScores">Reset All</button>
        </div>
        <div class="score-grid">
          ${d.teams.map((tm) => `
            <div class="score-team ${tm.score === maxScore && tm.score > 0 ? 'is-leader' : ''}" style="--team-color:${tm.color}" data-tm-id="${tm.id}">
              ${tm.score === maxScore && tm.score > 0 ? '<span class="score-leader-pill" title="Current Leader">Lead</span>' : ''}
              <input type="text" class="score-team-name" value="${U.escapeHtml(tm.name)}" aria-label="Team name">
              <div class="score-val">${tm.score}</div>
              <div class="score-btns">
                <button type="button" class="btn-sm" data-delta="-1" style="padding:4px 8px">-1</button>
                <button type="button" class="btn-sm primary" data-delta="1" style="padding:4px 9px">+1</button>
                <button type="button" class="btn-sm" data-delta="5" style="padding:4px 7px">+5</button>
              </div>
              ${d.teams.length > 2 ? '<button type="button" class="w-btn" data-act="delTeam" style="position:absolute;top:3px;left:4px;font-size:0.7rem" title="Remove team">✕</button>' : ''}
            </div>
          `).join('')}
        </div>
      `;

      body.querySelectorAll('.score-team-name').forEach((inp) => {
        inp.addEventListener('change', () => {
          const id = inp.closest('[data-tm-id]').dataset.tmId;
          const tm = d.teams.find((t) => t.id === id);
          if (tm) { tm.name = inp.value; ctx.save(); }
        });
      });
    }

    body.addEventListener('click', (e) => {
      const deltaBtn = e.target.closest('[data-delta]');
      if (deltaBtn) {
        const id = deltaBtn.closest('[data-tm-id]').dataset.tmId;
        const tm = d.teams.find((t) => t.id === id);
        if (tm) {
          const delta = Number(deltaBtn.dataset.delta);
          tm.score = Math.max(0, tm.score + delta);
          if (delta > 0) U.SoundFX.play('pop');
          ctx.save();
          render();
        }
        return;
      }
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (act === 'addTeam' && d.teams.length < 6) {
        d.teams.push({
          id: U.uid('tm'),
          name: `Team ${d.teams.length + 1}`,
          score: 0,
          color: TEAM_PALETTE[d.teams.length % TEAM_PALETTE.length]
        });
        ctx.save();
        render();
      } else if (act === 'resetScores') {
        d.teams.forEach((t) => { t.score = 0; });
        ctx.save();
        render();
      } else if (act === 'delTeam') {
        const id = e.target.closest('[data-tm-id]').dataset.tmId;
        d.teams = d.teams.filter((t) => t.id !== id);
        ctx.save();
        render();
      }
    });

    render();
  };

  // ------------------------------------------------------------------------
  // 11. DICE (1-3 Dice + Polyhedral d4/d6/d8/d10/d12/d20)
  // ------------------------------------------------------------------------
  W.dice = function (body, widget, ctx) {
    const d = widget.data = Object.assign({
      count: 2,
      sides: 6,
      values: [4, 6]
    }, widget.data);

    const PIP_COORDS = {
      1: [[50, 50]],
      2: [[26, 26], [74, 74]],
      3: [[26, 26], [50, 50], [74, 74]],
      4: [[26, 26], [74, 26], [26, 74], [74, 74]],
      5: [[26, 26], [74, 26], [50, 50], [26, 74], [74, 74]],
      6: [[26, 24], [74, 24], [26, 50], [74, 50], [26, 76], [74, 76]]
    };

    function dieSvg(val) {
      if (d.sides !== 6) {
        return `<span class="die-poly-num">${val}</span>`;
      }
      const pips = (PIP_COORDS[val] || PIP_COORDS[1]).map(([cx, cy]) =>
        `<circle cx="${cx}" cy="${cy}" r="9" fill="${val === 1 ? '#2088A8' : '#0F2C36'}"/>`
      ).join('');
      return `<svg viewBox="0 0 100 100" width="58" height="58">${pips}</svg>`;
    }

    function render(animate = false) {
      while (d.values.length < d.count) d.values.push(1);
      d.values = d.values.slice(0, d.count);
      const sum = d.values.reduce((a, b) => a + b, 0);

      body.innerHTML = `
        <div class="w-toolbar" style="justify-content:center">
          ${[1, 2, 3].map((n) => `<button type="button" class="w-chip ${d.count === n ? 'active' : ''}" data-cnt="${n}">${n} ${n === 1 ? 'Die' : 'Dice'}</button>`).join('')}
          <select class="select-input" data-el="sidesSel" style="width:auto;padding:4px 7px;font-size:0.76rem" aria-label="Dice sides">
            ${[4, 6, 8, 10, 12, 20].map((s) => `<option value="${s}" ${d.sides === s ? 'selected' : ''}>d${s}</option>`).join('')}
          </select>
        </div>
        <div class="dice-stage">
          ${d.values.map((v) => `<div class="die-face ${animate ? 'rolling' : ''}" data-act="roll">${dieSvg(v)}</div>`).join('')}
        </div>
        <div class="btn-row" style="justify-content:space-between">
          <span class="muted-text" style="font-weight:750">Total: <strong style="color:var(--widget-text);font-size:1.05rem">${sum}</strong></span>
          <button type="button" class="btn-sm primary" data-act="roll">${U.ICONS.dice} Roll Dice</button>
        </div>
      `;

      body.querySelector('[data-el="sidesSel"]').addEventListener('change', (e) => {
        d.sides = Number(e.target.value);
        d.values = Array.from({ length: d.count }, () => 1 + Math.floor(Math.random() * d.sides));
        ctx.save();
        render(true);
      });
    }

    body.addEventListener('click', (e) => {
      const cnt = e.target.closest('[data-cnt]');
      if (cnt) {
        d.count = Number(cnt.dataset.cnt);
        d.values = Array.from({ length: d.count }, () => 1 + Math.floor(Math.random() * d.sides));
        ctx.save();
        render(true);
        return;
      }
      if (e.target.closest('[data-act="roll"]')) {
        d.values = Array.from({ length: d.count }, () => 1 + Math.floor(Math.random() * d.sides));
        U.SoundFX.play('pop');
        ctx.save();
        render(true);
      }
    });

    render(false);
  };

  // ------------------------------------------------------------------------
  // 12. POLL (Multiple Choice / True-False / Mood Check-In)
  // ------------------------------------------------------------------------
  W.poll = function (body, widget, ctx) {
    const d = widget.data = Object.assign({
      question: 'Quick Check-In: How ready are you for today’s activity?',
      showResults: true,
      options: [
        { id: U.uid('po'), label: '🌟 Ready to go!', votes: 0 },
        { id: U.uid('po'), label: '👍 Mostly ready', votes: 0 },
        { id: U.uid('po'), label: '🤔 Have a question first', votes: 0 }
      ]
    }, widget.data);

    function render() {
      const total = d.options.reduce((s, o) => s + o.votes, 0);
      body.innerHTML = `
        <input type="text" class="poll-question" data-el="qIn" value="${U.escapeHtml(d.question)}" aria-label="Poll question">
        <div class="poll-options">
          ${d.options.map((opt) => {
            const pct = total > 0 ? Math.round((opt.votes / total) * 100) : 0;
            return `
              <button type="button" class="poll-opt-btn" data-vote="${opt.id}">
                <div class="poll-bar-fill" style="width:${d.showResults ? pct : 0}%"></div>
                <span>${U.escapeHtml(opt.label)}</span>
                <span>${d.showResults ? `${opt.votes} (${pct}%)` : '+1'}</span>
              </button>
            `;
          }).join('')}
        </div>
        <div class="btn-row" style="justify-content:space-between;margin-top:10px;flex-wrap:wrap;">
          <span class="muted-text">${total} vote${total === 1 ? '' : 's'}</span>
          <div class="btn-row" style="gap:5px">
            <button type="button" class="w-chip" data-preset="tf">True/False</button>
            <button type="button" class="w-chip" data-act="addOpt">+ Choice</button>
            <button type="button" class="w-chip ${d.showResults ? 'active' : ''}" data-act="toggleRes">${d.showResults ? 'Hide %' : 'Show %'}</button>
            <button type="button" class="w-chip" data-act="reset">Reset</button>
          </div>
        </div>
      `;

      body.querySelector('[data-el="qIn"]').addEventListener('change', (e) => {
        d.question = e.target.value;
        ctx.save();
      });
    }

    body.addEventListener('click', (e) => {
      const voteBtn = e.target.closest('[data-vote]');
      if (voteBtn) {
        const opt = d.options.find((o) => o.id === voteBtn.dataset.vote);
        if (opt) {
          opt.votes++;
          U.SoundFX.play('pop');
          ctx.save();
          render();
        }
        return;
      }
      if (e.target.closest('[data-preset="tf"]')) {
        d.options = [
          { id: U.uid('po'), label: '✅ True', votes: 0 },
          { id: U.uid('po'), label: '❌ False', votes: 0 }
        ];
        ctx.save();
        render();
        return;
      }
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (act === 'toggleRes') {
        d.showResults = !d.showResults;
        ctx.save();
        render();
      } else if (act === 'reset') {
        d.options.forEach((o) => { o.votes = 0; });
        ctx.save();
        render();
      } else if (act === 'addOpt') {
        const label = window.prompt('New poll option label:', `Option ${d.options.length + 1}`);
        if (label && label.trim()) {
          d.options.push({ id: U.uid('po'), label: label.trim(), votes: 0 });
          ctx.save();
          render();
        }
      }
    });

    render();
  };

  // ------------------------------------------------------------------------
  // 13. STICKERS (Hosford Huskies Praise & Reward Stamps)
  // ------------------------------------------------------------------------
  W.stickers = function (body, widget, ctx) {
    const STICKERS = [
      { logo: true, label: 'Go Huskies!', sub: 'Friendship · Learning · Commitment', bg: 'linear-gradient(145deg, rgba(16, 86, 108, 0.94), rgba(7, 41, 53, 0.96))' },
      { icon: U.ICONS.heart, label: 'Friendship Star', sub: 'Hosford Core Value', bg: 'linear-gradient(145deg, #1B7D9B, #0B4B5E)' },
      { icon: U.ICONS.bulb, label: 'Great Learning', sub: 'Curiosity in Action', bg: 'linear-gradient(145deg, #0E7490, #155E75)' },
      { icon: U.ICONS.award, label: 'Pack Teamwork', sub: 'Stronger Together', bg: 'linear-gradient(145deg, #059669, #047857)' },
      { icon: U.ICONS.stickers, label: '100% Effort', sub: 'Husky Pride', bg: 'linear-gradient(145deg, #D97706, #B45309)' },
      { icon: U.ICONS.book, label: 'Curious Mind', sub: 'Keep Exploring', bg: 'linear-gradient(145deg, #0B3A49, #1B7D9B)' }
    ];

    const d = widget.data = Object.assign({ stickerIdx: 0 }, widget.data);

    function render() {
      const s = STICKERS[d.stickerIdx % STICKERS.length];
      body.innerHTML = `
        <div class="sticker-display" title="Click badge to cycle Hosford recognition cards">
          <div class="sticker-badge-card" style="--sticker-bg:${s.bg}">
            ${s.logo
              ? '<div class="sticker-logo-frame"><img src="assets/hosford-logo.jpg" alt="Hosford Huskies"></div>'
              : `<div class="sticker-icon-circle">${s.icon}</div>`}
            <span class="sticker-label">${U.escapeHtml(s.label)}</span>
            <span class="sticker-sub">${U.escapeHtml(s.sub)}</span>
          </div>
        </div>
      `;
    }

    body.addEventListener('click', () => {
      d.stickerIdx = (d.stickerIdx + 1) % STICKERS.length;
      U.SoundFX.play('pop');
      ctx.save();
      render();
    });

    render();
  };
})(window.HosfordWidgets, window.HosfordUtils);
