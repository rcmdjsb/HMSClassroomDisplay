/* ==========================================================================
   Hosford Middle School Classroom Display — State Store, Catalog & Templates
   ========================================================================== */

window.HosfordStore = (function () {
  'use strict';

  const STORAGE_KEY = 'hosford_classroom_display_v3';

  const WIDGET_CATALOG = [
    // 1. Time Management
    { type: 'clock', name: 'Clock', category: 'Time Management', desc: 'Digital & analog clock + date', icon: 'clock', w: 290, h: 245, dock: true },
    { type: 'timer', name: 'Timer', category: 'Time Management', desc: 'Countdown ring + chimes', icon: 'timer', w: 300, h: 335, dock: true },
    { type: 'visualTimer', name: 'Visual Timer', category: 'Time Management', desc: 'Shrinking visual time disc', icon: 'visualTimer', w: 280, h: 330, dock: false },
    { type: 'stopwatch', name: 'Stopwatch', category: 'Time Management', desc: 'Count-up timer with laps', icon: 'stopwatch', w: 290, h: 310, dock: false },
    { type: 'countdown', name: 'Event Countdown', category: 'Time Management', desc: 'Days & hours to an event', icon: 'countdown', w: 340, h: 240, dock: false },
    { type: 'calendar', name: 'Calendar', category: 'Time Management', desc: 'Monthly view + day notes', icon: 'calendar', w: 315, h: 350, dock: true },
    { type: 'timetable', name: 'Timetable', category: 'Time Management', desc: 'Live daily bell schedule', icon: 'timetable', w: 350, h: 355, dock: false },

    // 2. Student Engagement & Gamification
    { type: 'randomizer', name: 'Randomizer', category: 'Student Engagement', desc: 'Fair student name picker', icon: 'randomizer', w: 320, h: 295, dock: true },
    { type: 'groups', name: 'Group Maker', category: 'Student Engagement', desc: 'Auto-sort teams & groups', icon: 'groups', w: 440, h: 360, dock: false },
    { type: 'scoreboard', name: 'Scoreboard', category: 'Student Engagement', desc: 'Team & Husky Pack points', icon: 'scoreboard', w: 400, h: 270, dock: false },
    { type: 'dice', name: 'Dice', category: 'Student Engagement', desc: 'Roll 1–3 standard or d20 dice', icon: 'dice', w: 300, h: 275, dock: true },
    { type: 'poll', name: 'Poll', category: 'Student Engagement', desc: 'Quick class check-in vote', icon: 'poll', w: 350, h: 340, dock: false },
    { type: 'stickers', name: 'Stickers', category: 'Student Engagement', desc: 'Stamp Husky praise badges', icon: 'stickers', w: 200, h: 175, dock: false },

    // 3. Classroom Management & Behavior
    { type: 'traffic', name: 'Traffic Light', category: 'Classroom Management', desc: 'Red / Yellow / Green signal', icon: 'traffic', w: 225, h: 345, dock: true },
    { type: 'sound', name: 'Sound Level', category: 'Classroom Management', desc: 'Live mic noise monitor', icon: 'sound', w: 330, h: 290, dock: true },
    { type: 'workSymbols', name: 'Work Symbols', category: 'Classroom Management', desc: 'Silence, Whisper, Collaborate', icon: 'workSymbols', w: 325, h: 280, dock: true },
    { type: 'webcam', name: 'Webcam', category: 'Classroom Management', desc: 'Camera mirror / doc cam', icon: 'webcam', w: 360, h: 310, dock: false },

    // 4. Lesson Delivery & Media
    { type: 'text', name: 'Text', category: 'Lesson & Media', desc: 'Rich instructions & agenda', icon: 'text', w: 440, h: 330, dock: true },
    { type: 'draw', name: 'Draw', category: 'Lesson & Media', desc: 'Interactive whiteboard canvas', icon: 'draw', w: 500, h: 380, dock: true },
    { type: 'image', name: 'Image', category: 'Lesson & Media', desc: 'Display diagrams & photos', icon: 'image', w: 360, h: 320, dock: false },
    { type: 'video', name: 'Video', category: 'Lesson & Media', desc: 'Embed YouTube or local video', icon: 'video', w: 420, h: 315, dock: false },
    { type: 'embed', name: 'Embed', category: 'Lesson & Media', desc: 'Embed Desmos, PhET, slides', icon: 'embed', w: 460, h: 360, dock: false },
    { type: 'qr', name: 'QR Code', category: 'Lesson & Media', desc: 'Instant offline scannable QR', icon: 'qr', w: 275, h: 340, dock: true },
    { type: 'link', name: 'Hyperlink', category: 'Lesson & Media', desc: 'Quick classroom resource links', icon: 'link', w: 320, h: 280, dock: false },
    { type: 'pdf', name: 'PDF', category: 'Lesson & Media', desc: 'View PDF readings on screen', icon: 'pdf', w: 440, h: 400, dock: false }
  ];

  const BG_PRESETS = [
    { id: 'hosford-teal', name: 'Hosford Huskies Teal', preview: 'linear-gradient(135deg, #268FAE, #1B7A96, #0B4F62)' },
    { id: 'hosford-glacier', name: 'Hosford Glacier Grid', preview: 'linear-gradient(145deg, #F0F9FC, #C2E4F0)' },
    { id: 'deep-pine', name: 'Deep Pine Teal', preview: 'linear-gradient(135deg, #072935, #0D566B, #2088A8)' },
    { id: 'pnw-forest', name: 'PNW Evergreen', preview: 'linear-gradient(140deg, #132A24, #234E47)' },
    { id: 'chalkboard', name: 'Classic Chalkboard', preview: 'radial-gradient(circle, #2B4236, #14211B)' },
    { id: 'warm-studio', name: 'Warm Classroom', preview: 'linear-gradient(135deg, #FAF7F2, #EADFD0)' },
    { id: 'midnight-calm', name: 'Midnight Calm', preview: 'linear-gradient(145deg, #0F172A, #1E293B)' },
    { id: 'corkboard', name: 'Bulletin Board', preview: 'linear-gradient(135deg, #B88B5A, #8F643A)' }
  ];

  function createDefaultRosters() {
    return [
      {
        id: 'roster_p1',
        name: 'Period 1 — Huskies',
        names: [
          'Alex M.', 'Maya R.', 'Jordan K.', 'Elena S.', 'Mateo G.',
          'Zoe T.', 'Liam P.', 'Nadia B.', 'Owen C.', 'Priya D.',
          'Sam W.', 'Chloe H.', 'Devon L.', 'Avery N.', 'Kai J.', 'Sofia V.'
        ]
      },
      {
        id: 'roster_adv',
        name: 'Advisory — Pack',
        names: [
          'Harper L.', 'Noah D.', 'Amara O.', 'Lucas F.', 'Ruby K.',
          'Ezra B.', 'Mila P.', 'Toby S.', 'Clara R.', 'Theo G.',
          'Sienna W.', 'Leo M.'
        ]
      }
    ];
  }

  function createStarterWidgetsForTemplate(templateId) {
    const uid = window.HosfordUtils.uid;
    const vw = Math.max(window.innerWidth || 1280, 1060);
    const pad = 18;
    const usableW = vw - pad * 4;

    if (templateId === 'morning-warmup') {
      const col1W = Math.max(360, Math.min(470, Math.floor(usableW * 0.39)));
      const col2W = Math.max(290, Math.min(320, Math.floor(usableW * 0.28)));
      const col3W = Math.max(310, Math.min(350, usableW - col1W - col2W));
      const col2X = pad + col1W + pad;
      const col3X = col2X + col2W + pad;

      return [
        {
          id: uid('w'), type: 'text', title: "Today's Learning Target",
          x: pad, y: 16, w: col1W, h: 335, z: 2,
          data: {
            html: `<h2>Welcome, Hosford Huskies</h2><p><strong>Friendship · Learning</strong> — Support your table partners, ask thoughtful questions, and bring your best curiosity today.</p><h3>Warm-Up · First 5 Minutes</h3><ul><li>Open your notebook and write today's date at the top.</li><li>Read the prompt on the board and note <strong>2 key observations</strong>.</li><li>Be ready to share one takeaway with your elbow partner.</li></ul>`,
            fontSize: 15
          }
        },
        {
          id: uid('w'), type: 'timer', title: 'Warm-Up Timer',
          x: col2X, y: 16, w: col2W, h: 365, z: 3,
          data: { totalSec: 300, remainingSec: 300, sound: 'chime', autoRepeat: false }
        },
        {
          id: uid('w'), type: 'workSymbols', title: 'Voice & Work Mode',
          x: col3X, y: 16, w: col3W, h: 295, z: 4,
          data: { mode: 'neighbor' }
        },
        {
          id: uid('w'), type: 'traffic', title: 'Class Signal',
          x: col3X, y: 328, w: col3W, h: 222, z: 5,
          data: {
            light: 'green',
            orientation: 'horizontal',
            labels: {
              red: 'Stop & Eyes Up Front',
              yellow: 'Wrap Up — 2 Minutes Left',
              green: 'Go! Active Learning'
            }
          }
        },
        {
          id: uid('w'), type: 'timetable', title: 'Hosford Bell Schedule',
          x: pad, y: 368, w: col1W, h: 270, z: 6,
          data: {
            items: [
              { id: uid('tt'), start: '09:15', end: '10:05', label: 'Period 1 — Warm-Up & Core Lesson', done: true },
              { id: uid('tt'), start: '10:10', end: '11:00', label: 'Period 2 — Collaborative Lab', done: false },
              { id: uid('tt'), start: '11:05', end: '11:35', label: 'Advisory — Friendship & Check-In', done: false },
              { id: uid('tt'), start: '11:40', end: '12:15', label: 'Lunch & Husky Recess', done: false },
              { id: uid('tt'), start: '12:20', end: '13:15', label: 'Period 4 — Independent Practice', done: false },
              { id: uid('tt'), start: '13:20', end: '15:45', label: 'Periods 5–6 — Afternoon Showcase', done: false }
            ]
          }
        },
        {
          id: uid('w'), type: 'stickers', title: 'Husky Spirit',
          x: col2X + Math.floor((col2W - 224) / 2), y: 396, w: 224, h: 192, z: 7,
          data: { stickerIdx: 0 }
        }
      ];
    }

    if (templateId === 'group-work') {
      const col1W = Math.max(360, Math.min(450, Math.floor(usableW * 0.37)));
      const col2W = Math.max(300, Math.min(340, Math.floor(usableW * 0.30)));
      const col3W = Math.max(310, Math.min(360, usableW - col1W - col2W));
      const col2X = pad + col1W + pad;
      const col3X = col2X + col2W + pad;

      return [
        {
          id: uid('w'), type: 'groups', title: 'Husky Lab Groups',
          x: pad, y: 16, w: col1W, h: 410, z: 2,
          data: { rosterId: 'roster_p1', mode: 'count', value: 4, groups: [] }
        },
        {
          id: uid('w'), type: 'randomizer', title: 'Spokesperson Picker',
          x: col2X, y: 16, w: col2W, h: 295, z: 3,
          data: { rosterId: 'roster_p1', noRepeats: true, used: [], lastPicked: '' }
        },
        {
          id: uid('w'), type: 'scoreboard', title: 'Husky Pack Points',
          x: col2X, y: 328, w: Math.min(450, vw - col2X - pad), h: 270, z: 4,
          data: {
            teams: [
              { id: uid('tm'), name: 'Teal Pack', score: 12, color: '#2088A8' },
              { id: uid('tm'), name: 'Pine Pack', score: 15, color: '#0D566B' },
              { id: uid('tm'), name: 'Glacier Pack', score: 10, color: '#0284C7' }
            ]
          }
        },
        {
          id: uid('w'), type: 'sound', title: 'Noise Monitor',
          x: col3X, y: 16, w: col3W, h: 295, z: 5,
          data: { threshold: 65, sensitivity: 1.2, alertSound: true }
        }
      ];
    }

    if (templateId === 'quiet-focus') {
      return [
        {
          id: uid('w'), type: 'visualTimer', title: 'Focus Time Remaining',
          x: 36, y: 28, w: 310, h: 355, z: 2,
          data: { totalSec: 900, remainingSec: 900, color: '#2088A8', sound: 'gong' }
        },
        {
          id: uid('w'), type: 'workSymbols', title: 'Independent Focus',
          x: 370, y: 28, w: 330, h: 270, z: 3,
          data: { mode: 'silence' }
        },
        {
          id: uid('w'), type: 'text', title: 'When You Finish Early...',
          x: 370, y: 316, w: 460, h: 255, z: 4,
          data: {
            html: `<h3>Finished Early? Great Commitment!</h3><ol><li>Double-check your work and make sure your name &amp; period are on top.</li><li>Turn your assignment into the period tray.</li><li>Read your independent book quietly or work on choice-board puzzles.</li></ol>`,
            fontSize: 16
          }
        },
        {
          id: uid('w'), type: 'clock', title: 'Classroom Clock',
          x: 724, y: 28, w: 290, h: 270, z: 5,
          data: { mode: 'analog', hour24: false, showSeconds: false }
        }
      ];
    }

    if (templateId === 'lesson-board') {
      return [
        {
          id: uid('w'), type: 'draw', title: 'Lesson Whiteboard',
          x: 24, y: 20, w: 560, h: 430, z: 2,
          data: { paper: 'grid' }
        },
        {
          id: uid('w'), type: 'poll', title: 'Quick Understanding Check',
          x: 604, y: 20, w: 355, h: 340, z: 3,
          data: {
            question: 'How confident do you feel with today’s lesson?',
            style: 'emoji',
            showResults: true,
            options: [
              { id: uid('po'), label: '🌟 Ready to teach a friend!', votes: 6 },
              { id: uid('po'), label: '👍 Getting it — need practice', votes: 9 },
              { id: uid('po'), label: '🤔 Need one more example', votes: 3 }
            ]
          }
        },
        {
          id: uid('w'), type: 'qr', title: 'Join Lesson Link',
          x: 978, y: 20, w: 270, h: 340, z: 4,
          data: { url: 'https://www.pps.net/hosford', label: 'Hosford Middle School' }
        }
      ];
    }

    return [];
  }

  const TEMPLATES = [
    {
      id: 'morning-warmup',
      name: 'Hosford Morning Warm-Up',
      desc: 'Welcome learning target, 5-min timer, work symbols, traffic light, bell schedule & Husky sticker.'
    },
    {
      id: 'group-work',
      name: 'Collaborative Group Station',
      desc: 'Group Maker, Randomizer spokesperson picker, Husky Pack Scoreboard & Sound Level meter.'
    },
    {
      id: 'quiet-focus',
      name: 'Quiet Assessment & Focus',
      desc: 'Visual shrinking timer, Silence work symbol, analog clock & early-finisher checklist.'
    },
    {
      id: 'lesson-board',
      name: 'Interactive Lesson & Poll',
      desc: 'Grid whiteboard, live confidence check poll & scannable QR code for student Chromebooks.'
    },
    {
      id: 'blank',
      name: 'Blank Hosford Canvas',
      desc: 'Start completely fresh and pick only the widgets you want from the dock.'
    }
  ];

  function createDefaultState() {
    const uid = window.HosfordUtils.uid;
    return {
      version: 1,
      settings: {
        schoolTitle: 'Hosford Middle School',
        spiritBadge: 'Go Huskies',
        coreValues: 'Friendship · Learning',
        bg: 'hosford-teal',
        customBgColor: '',
        customBgImage: '',
        surface: 'light',
        soundEnabled: true,
        compactHeader: false
      },
      rosters: createDefaultRosters(),
      activeScreenIndex: 0,
      screens: [
        {
          id: uid('scr'),
          name: 'Morning Warm-Up',
          widgets: createStarterWidgetsForTemplate('morning-warmup')
        },
        {
          id: uid('scr'),
          name: 'Group Work & Points',
          widgets: createStarterWidgetsForTemplate('group-work')
        }
      ]
    };
  }

  let state = null;
  let saveTimer = null;

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.screens) && parsed.screens.length > 0) {
          state = parsed;
          if (!state.settings) state.settings = createDefaultState().settings;
          if (!Array.isArray(state.rosters) || !state.rosters.length) state.rosters = createDefaultRosters();
          if (state.activeScreenIndex >= state.screens.length) state.activeScreenIndex = 0;
          window.HosfordUtils.SoundFX.enabled = state.settings.soundEnabled !== false;
          return state;
        }
      }
    } catch (e) {
      console.warn('Could not load saved Hosford screen state, using defaults.', e);
    }
    state = createDefaultState();
    window.HosfordUtils.SoundFX.enabled = true;
    saveNow();
    return state;
  }

  function saveNow() {
    if (!state) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.warn('LocalStorage quota warning:', e);
    }
  }

  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveNow, 180);
  }

  function getState() {
    return state || load();
  }

  function getCurrentScreen() {
    const s = getState();
    return s.screens[s.activeScreenIndex] || s.screens[0];
  }

  function getCatalogItem(type) {
    return WIDGET_CATALOG.find((item) => item.type === type);
  }

  function resetToDefaults() {
    state = createDefaultState();
    saveNow();
    return state;
  }

  function importState(newState) {
    if (!newState || !Array.isArray(newState.screens) || newState.screens.length === 0) {
      throw new Error('Invalid backup file format.');
    }
    state = newState;
    if (!state.settings) state.settings = createDefaultState().settings;
    if (!Array.isArray(state.rosters) || !state.rosters.length) state.rosters = createDefaultRosters();
    if (typeof state.activeScreenIndex !== 'number' || state.activeScreenIndex >= state.screens.length) {
      state.activeScreenIndex = 0;
    }
    saveNow();
    return state;
  }

  return {
    WIDGET_CATALOG,
    BG_PRESETS,
    TEMPLATES,
    createStarterWidgetsForTemplate,
    load,
    save,
    saveNow,
    getState,
    getCurrentScreen,
    getCatalogItem,
    resetToDefaults,
    importState
  };
})();
