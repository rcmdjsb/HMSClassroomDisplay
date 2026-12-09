/* ==========================================================================
   Hosford Middle School Classroom Display — State Store, Catalog & Templates
   ========================================================================== */

window.HosfordStore = (function () {
  'use strict';

  const STORAGE_KEY = 'hosford_classroom_display_v6';

  const WIDGET_CATALOG = [
    // 0. Hosford Middle School Custom Tools (12)
    { type: 'learningTarget', name: 'Learning Target', category: 'Hosford Tools', desc: 'Learning target & exit criteria', icon: 'target', w: 430, h: 315, dock: true },
    { type: 'agenda', name: 'Class Agenda', category: 'Hosford Tools', desc: 'Step-by-step daily lesson flow', icon: 'agenda', w: 365, h: 320, dock: true },
    { type: 'motivation', name: 'Why It Matters', category: 'Hosford Tools', desc: '4 motivators + student voices', icon: 'motivation', w: 500, h: 430, dock: true },
    { type: 'studentPraise', name: 'Praise Board', category: 'Hosford Tools', desc: 'Shout-outs (initials only, no PII)', icon: 'praise', w: 375, h: 350, dock: true },
    { type: 'reactions', name: 'Reactions', category: 'Hosford Tools', desc: 'Confetti, mic drop, applause & more', icon: 'reactions', w: 365, h: 280, dock: false },
    { type: 'cleanUp', name: 'Clean Up Rap', category: 'Hosford Tools', desc: '9 random YouTube clean-up songs, volume slider & checklist', icon: 'cleanUp', w: 500, h: 470, dock: false },
    { type: 'teacherMood', name: 'Teacher Mode', category: 'Hosford Tools', desc: 'Mood meter, why & next action', icon: 'mood', w: 390, h: 350, dock: false },
    { type: 'rulesReminder', name: 'Rules Reminder', category: 'Hosford Tools', desc: 'Hosford checklist, spotlight & notes', icon: 'rules', w: 370, h: 380, dock: false },
    { type: 'huskyBucks', name: 'Husky Bucks', category: 'Hosford Tools', desc: 'How to earn school currency today', icon: 'bucks', w: 370, h: 365, dock: false },
    { type: 'schoolDaysLeft', name: 'School Days', category: 'Hosford Tools', desc: 'Q1–Q4, 8th grade promotion & HS checklist', icon: 'schoolDays', w: 465, h: 385, dock: true },
    { type: 'hsPathways', name: 'HS Pathways', category: 'Hosford Tools', desc: 'Danger Zone, Borderline & Opportunity', icon: 'pathways', w: 680, h: 435, dock: false },
    { type: 'kwlChart', name: 'KWL Chart', category: 'Hosford Tools', desc: 'Know · Want to Know · Learned board', icon: 'kwl', w: 720, h: 410, dock: false },
    { type: 'sentenceStarters', name: 'Sentence Frames', category: 'Hosford Tools', desc: 'Academic discussion sentence starters', icon: 'sentence', w: 480, h: 405, dock: false },
    { type: 'classroomJobs', name: 'Classroom Jobs', category: 'Hosford Tools', desc: 'Rotate student jobs (initials only)', icon: 'jobs', w: 490, h: 405, dock: false },
    { type: 'exitTicket', name: 'Exit Ticket', category: 'Hosford Tools', desc: 'Prompt, presets, timer & QR turn-in', icon: 'exitTicket', w: 440, h: 375, dock: true },
    { type: 'talkStructures', name: 'Talk Modes', category: 'Hosford Tools', desc: '9 classroom talk structures + turn timer', icon: 'talk', w: 480, h: 390, dock: true },
    { type: 'winTime', name: 'WIN Time', category: 'Hosford Tools', desc: 'What I Need guide, Advisory & school countdown, video & off-task log', icon: 'winTime', w: 660, h: 500, dock: true },
    { type: 'silentReading', name: 'Silent Reading', category: 'Hosford Tools', desc: '20-min reading timer, reading benefits & not-reading log', icon: 'silentReading', w: 580, h: 470, dock: true },
    { type: 'oregonCams', name: 'PDX & Hood Cams', category: 'Hosford Tools', desc: 'Live cams: Timberline, Meadows, Top of US-26 & Portland landmarks', icon: 'oregonCams', w: 580, h: 455, dock: false },
    { type: 'hosfordLinks', name: 'Hosford Sites', category: 'Hosford Tools', desc: 'Quick buttons & QR codes for Headlines, Hosford & Clubs websites', icon: 'globe', w: 430, h: 350, dock: false },
    { type: 'bgMusic', name: 'Focus Music', category: 'Hosford Tools', desc: 'Mellow lofi, pop instrumentals, holiday & video game lofi + random picker', icon: 'music', w: 540, h: 500, dock: false },
    { type: 'soundboard', name: 'Soundboard', category: 'Hosford Tools', desc: '25 iconic movie, gaming & classroom clips (Optimus Prime & more)', icon: 'soundboard', w: 700, h: 560, dock: false },
    { type: 'entryTask', name: 'Entry Task', category: 'Hosford Tools', desc: 'Do Now prompt, materials & timer', icon: 'entryTask', w: 440, h: 360, dock: false },
    { type: 'behaviorJar', name: 'Behavior Jar', category: 'Hosford Tools', desc: 'Smiley-face marble jar + period goal', icon: 'marbleJar', w: 360, h: 425, dock: false },
    { type: 'pointsTracker', name: 'Points Tracker', category: 'Hosford Tools', desc: 'Track points by student or group', icon: 'points', w: 460, h: 390, dock: false },
    { type: 'weeklyPlanner', name: 'Weekly Planner', category: 'Hosford Tools', desc: 'Mon–Fri school week overview', icon: 'planner', w: 720, h: 385, dock: false },
    { type: 'fridgeMagnets', name: 'Fridge Magnets', category: 'Hosford Tools', desc: 'Draggable word & letter magnets', icon: 'magnet', w: 560, h: 390, dock: false },
    { type: 'weather', name: 'Weather', category: 'Hosford Tools', desc: 'Live SE Portland temp & 5-day forecast', icon: 'weather', w: 360, h: 340, dock: false },
    { type: 'onTaskTracker', name: 'On-Task Chart', category: 'Hosford Tools', desc: 'Track on-task students by segment', icon: 'chart', w: 450, h: 400, dock: false },
    { type: 'factOfDay', name: 'Fact of the Day', category: 'Hosford Tools', desc: 'Daily fun fact + custom facts', icon: 'fact', w: 365, h: 270, dock: false },
    { type: 'brainBreak', name: 'Brain Break', category: 'Hosford Tools', desc: 'Quick break videos & box breathing', icon: 'brain', w: 430, h: 365, dock: false },

    // 1. Time Management
    { type: 'clock', name: 'Clock', category: 'Time Management', desc: 'Digital & analog clock + date', icon: 'clock', w: 290, h: 245, dock: true },
    { type: 'timer', name: 'Timer', category: 'Time Management', desc: 'Countdown ring + chimes', icon: 'timer', w: 300, h: 335, dock: true },
    { type: 'visualTimer', name: 'Visual Timer', category: 'Time Management', desc: 'Shrinking visual time disc', icon: 'visualTimer', w: 280, h: 330, dock: false },
    { type: 'stopwatch', name: 'Stopwatch', category: 'Time Management', desc: 'Count-up timer with laps', icon: 'stopwatch', w: 290, h: 310, dock: false },
    { type: 'countdown', name: 'Event Countdown', category: 'Time Management', desc: 'Days & hours to an event', icon: 'countdown', w: 340, h: 240, dock: false },
    { type: 'calendar', name: 'Calendar', category: 'Time Management', desc: 'Monthly view + day notes', icon: 'calendar', w: 315, h: 350, dock: false },
    { type: 'timetable', name: 'Bell Schedule', category: 'Time Management', desc: '4 Hosford schedules + countdown', icon: 'timetable', w: 465, h: 345, dock: true },

    // 2. Student Engagement & Gamification
    { type: 'randomizer', name: 'Randomizer', category: 'Student Engagement', desc: 'Fair student name picker', icon: 'randomizer', w: 320, h: 295, dock: true },
    { type: 'groups', name: 'Group Maker', category: 'Student Engagement', desc: 'Auto-sort teams & groups', icon: 'groups', w: 440, h: 360, dock: false },
    { type: 'scoreboard', name: 'Scoreboard', category: 'Student Engagement', desc: 'Team & Husky Pack points', icon: 'scoreboard', w: 400, h: 270, dock: false },
    { type: 'dice', name: 'Dice', category: 'Student Engagement', desc: 'Roll 1–3 standard or d20 dice', icon: 'dice', w: 300, h: 275, dock: false },
    { type: 'poll', name: 'Poll', category: 'Student Engagement', desc: 'Quick class check-in vote', icon: 'poll', w: 350, h: 340, dock: false },
    { type: 'stickers', name: 'Stickers', category: 'Student Engagement', desc: 'Stamp Husky praise badges', icon: 'stickers', w: 200, h: 175, dock: false },

    // 3. Classroom Management & Behavior
    { type: 'traffic', name: 'Traffic Light', category: 'Classroom Management', desc: 'Red / Yellow / Green signal', icon: 'traffic', w: 225, h: 345, dock: true },
    { type: 'sound', name: 'Sound Level', category: 'Classroom Management', desc: 'Live mic noise monitor', icon: 'sound', w: 330, h: 290, dock: false },
    { type: 'workSymbols', name: 'Work Symbols', category: 'Classroom Management', desc: 'Silence, Whisper, Collaborate', icon: 'workSymbols', w: 325, h: 280, dock: true },
    { type: 'webcam', name: 'Webcam', category: 'Classroom Management', desc: 'Camera mirror / doc cam', icon: 'webcam', w: 360, h: 310, dock: false },

    // 4. Lesson Delivery & Media
    { type: 'text', name: 'Text', category: 'Lesson & Media', desc: 'Rich instructions & agenda', icon: 'text', w: 440, h: 330, dock: false },
    { type: 'draw', name: 'Draw', category: 'Lesson & Media', desc: 'Interactive whiteboard canvas', icon: 'draw', w: 500, h: 380, dock: false },
    { type: 'image', name: 'Image', category: 'Lesson & Media', desc: 'Display diagrams & photos', icon: 'image', w: 360, h: 320, dock: false },
    { type: 'video', name: 'Video', category: 'Lesson & Media', desc: 'Embed YouTube or local video', icon: 'video', w: 420, h: 315, dock: false },
    { type: 'embed', name: 'Embed', category: 'Lesson & Media', desc: 'Embed Canva, Desmos, PhET, Google Slides', icon: 'embed', w: 520, h: 400, dock: false },
    { type: 'qr', name: 'QR Code', category: 'Lesson & Media', desc: 'Instant offline scannable QR', icon: 'qr', w: 275, h: 340, dock: false },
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
        name: 'Period 1',
        names: [
          'A.M.', 'M.R.', 'J.K.', 'E.S.', 'M.G.',
          'Z.T.', 'L.P.', 'N.B.', 'O.C.', 'P.D.',
          'S.W.', 'C.H.', 'D.L.', 'Sky', 'K.J.', 'S.V.'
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
      const col1W = Math.max(360, Math.min(465, Math.floor(usableW * 0.37)));
      const col2W = Math.max(310, Math.min(370, Math.floor(usableW * 0.31)));
      const col3W = Math.max(310, Math.min(370, usableW - col1W - col2W));
      const col2X = pad + col1W + pad;
      const col3X = col2X + col2W + pad;

      return [
        {
          id: uid('w'), type: 'learningTarget', title: 'Learning Target & Exit Criteria', bgTheme: 'teal',
          x: pad, y: 16, w: col1W, h: 320, z: 2, data: {}
        },
        {
          id: uid('w'), type: 'agenda', title: 'Class Agenda', bgTheme: 'sand',
          x: col2X, y: 16, w: col2W, h: 320, z: 3, data: {}
        },
        {
          id: uid('w'), type: 'workSymbols', title: 'Voice & Work Mode', bgTheme: 'mint',
          x: col3X, y: 16, w: col3W, h: 295, z: 4,
          data: { mode: 'neighbor' }
        },
        {
          id: uid('w'), type: 'traffic', title: 'Class Signal', bgTheme: 'default',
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
          id: uid('w'), type: 'timetable', title: 'Hosford Bell Schedule', bgTheme: 'sky',
          x: pad, y: 352, w: col1W, h: 345, z: 6,
          data: { scheduleId: 'regular', lunchTrack: 'A' }
        },
        {
          id: uid('w'), type: 'timer', title: 'Warm-Up Timer', bgTheme: 'default',
          x: col2X, y: 352, w: col2W, h: 345, z: 7,
          data: { totalSec: 300, remainingSec: 300, sound: 'chime', autoRepeat: false }
        }
      ];
    }

    if (templateId === 'hosford-culture') {
      const col1W = Math.max(360, Math.min(430, Math.floor(usableW * 0.34)));
      const col2W = Math.max(360, Math.min(450, Math.floor(usableW * 0.35)));
      const col3W = Math.max(340, Math.min(410, usableW - col1W - col2W));
      const col2X = pad + col1W + pad;
      const col3X = col2X + col2W + pad;

      return [
        {
          id: uid('w'), type: 'motivation', title: 'Why This Matters', bgTheme: 'teal',
          x: pad, y: 16, w: col1W + 40, h: 425, z: 2, data: {}
        },
        {
          id: uid('w'), type: 'rulesReminder', title: 'Quick Rules Reminder', bgTheme: 'coral',
          x: pad + col1W + 40 + pad, y: 16, w: col2W - 40, h: 425, z: 3, data: {}
        },
        {
          id: uid('w'), type: 'huskyBucks', title: 'Husky Bucks Today', bgTheme: 'mint',
          x: col3X, y: 16, w: col3W, h: 365, z: 4, data: {}
        },
        {
          id: uid('w'), type: 'schoolDaysLeft', title: 'School Days Countdown', bgTheme: 'sky',
          x: pad, y: 456, w: col1W + 40, h: 365, z: 5, data: {}
        },
        {
          id: uid('w'), type: 'factOfDay', title: 'Fact of the Day', bgTheme: 'lavender',
          x: col3X, y: 396, w: col3W, h: 268, z: 6, data: {}
        }
      ];
    }

    if (templateId === 'data-and-breaks') {
      const col1W = Math.max(360, Math.min(460, Math.floor(usableW * 0.36)));
      const col2W = Math.max(350, Math.min(440, Math.floor(usableW * 0.34)));
      const col3W = Math.max(330, Math.min(390, usableW - col1W - col2W));
      const col2X = pad + col1W + pad;
      const col3X = col2X + col2W + pad;

      return [
        {
          id: uid('w'), type: 'onTaskTracker', title: 'On-Task Engagement Data', bgTheme: 'sky',
          x: pad, y: 16, w: col1W, h: 430, z: 2, data: {}
        },
        {
          id: uid('w'), type: 'cleanUp', title: 'Clean Up Rap', bgTheme: 'sand',
          x: col2X, y: 16, w: col2W, h: 410, z: 3, data: {}
        },
        {
          id: uid('w'), type: 'reactions', title: 'Classroom Reactions', bgTheme: 'pine',
          x: col3X, y: 16, w: col3W, h: 310, z: 4, data: {}
        },
        {
          id: uid('w'), type: 'brainBreak', title: 'Quick Brain Break', bgTheme: 'teal',
          x: col3X, y: 342, w: col3W, h: 350, z: 5, data: {}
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
            fontSize: 22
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
      desc: 'Learning target, 5-min timer, work symbols, traffic light, 4-mode bell schedule & Husky crest.'
    },
    {
      id: 'hosford-culture',
      name: 'Hosford Culture & Expectations',
      desc: 'Teacher Mode Meter, Quick Rules Reminder, Husky Bucks, School Days Left & Fact of the Day.'
    },
    {
      id: 'data-and-breaks',
      name: 'Engagement Data & Brain Break',
      desc: 'On-Task student chart by lesson segment, Brain Break video/breathing, Fact of the Day & Days Left.'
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
      version: 4,
      settings: {
        schoolTitle: 'Hosford Middle School',
        spiritBadge: 'Go Huskies',
        coreValues: 'Friendship · Learning · Commitment',
        bg: 'hosford-teal',
        customBgColor: '',
        customBgImage: '',
        surface: 'light',
        soundEnabled: true,
        compactHeader: false,
        textScale: 'large'
      },
      rosters: createDefaultRosters(),
      activeScreenIndex: 0,
      screens: [
        {
          id: uid('scr'),
          name: 'Period 1',
          widgets: createStarterWidgetsForTemplate('morning-warmup')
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
