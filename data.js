// SOPAN Multi-Exam Database, Preserved JEE Main Syllabus, Field-Specific Ladders, Coin Store & Inspiration Cards

export const DEFAULT_CAMPAIGN_START = '2026-11-30';
export const DEFAULT_CAMPAIGN_END = '2027-01-13';
export const JEE_PACE_SEC_PER_Q = 144;

export const EXAM_CATALOG = [
  // Engineering
  { id: 'jee-main', name: 'JEE Main', category: 'Engineering', track: 'engineering', wallpaper: 'engineer', subjects: ['Physics', 'Chemistry', 'Mathematics'], paceSec: 144, totalMarks: 300, durationMin: 180, schemeId: 'jee_main', defaultEnd: '2027-01-22' },
  { id: 'jee-adv', name: 'JEE Advanced', category: 'Engineering', track: 'engineering', wallpaper: 'engineer', subjects: ['Physics', 'Chemistry', 'Mathematics'], paceSec: 180, totalMarks: 360, durationMin: 180, schemeId: 'jee_adv_mcq', defaultEnd: '2027-05-18' },
  { id: 'bitsat', name: 'BITSAT', category: 'Engineering', track: 'engineering', wallpaper: 'engineer', subjects: ['Physics', 'Chemistry', 'Mathematics', 'English & LR'], paceSec: 83, totalMarks: 390, durationMin: 180, schemeId: 'bitsat', defaultEnd: '2027-05-25' },
  { id: 'gate', name: 'GATE', category: 'Engineering', track: 'engineering', wallpaper: 'engineer', subjects: ['Core Engineering', 'Engineering Maths', 'General Aptitude'], paceSec: 165, totalMarks: 100, durationMin: 180, schemeId: 'gate_2m', defaultEnd: '2027-02-06' },

  // Medical
  { id: 'neet-ug', name: 'NEET UG', category: 'Medical', track: 'medical', wallpaper: 'doctor', subjects: ['Physics', 'Chemistry', 'Biology'], paceSec: 60, totalMarks: 720, durationMin: 180, schemeId: 'jee_main', defaultEnd: '2027-05-02' },
  { id: 'neet-pg', name: 'NEET PG', category: 'Medical', track: 'medical', wallpaper: 'doctor', subjects: ['Pre-Clinical', 'Para-Clinical', 'Clinical'], paceSec: 63, totalMarks: 800, durationMin: 210, schemeId: 'jee_main', defaultEnd: '2027-06-15' },

  // Civil Services
  { id: 'upsc-cse', name: 'UPSC CSE', category: 'Civil Services', track: 'civil', wallpaper: 'officer', subjects: ['GS Prelims', 'CSAT', 'GS Mains I-IV', 'Optional', 'Current Affairs'], paceSec: 72, totalMarks: 200, durationMin: 120, schemeId: 'upsc_prelims', defaultEnd: '2027-05-23' },

  // Defense
  { id: 'upsc-nda', name: 'UPSC NDA', category: 'Defense', track: 'defense', wallpaper: 'officer', subjects: ['Mathematics', 'General Ability (GAT)', 'English'], paceSec: 75, totalMarks: 900, durationMin: 150, schemeId: 'nda_gat', defaultEnd: '2027-04-11' },
  { id: 'upsc-cds', name: 'UPSC CDS', category: 'Defense', track: 'defense', wallpaper: 'officer', subjects: ['English', 'General Knowledge', 'Elementary Mathematics'], paceSec: 60, totalMarks: 300, durationMin: 120, schemeId: 'upsc_prelims', defaultEnd: '2027-04-11' },

  // SSC & Government
  { id: 'ssc-cgl', name: 'SSC CGL', category: 'SSC & Govt', track: 'defense', wallpaper: 'officer', subjects: ['Quantitative Aptitude', 'Reasoning', 'English', 'General Awareness'], paceSec: 36, totalMarks: 200, durationMin: 60, schemeId: 'ssc_t1', defaultEnd: '2027-06-20' },
  { id: 'ssc-chsl', name: 'SSC CHSL', category: 'SSC & Govt', track: 'defense', wallpaper: 'officer', subjects: ['General Intelligence', 'General Awareness', 'Quantitative Aptitude', 'English'], paceSec: 36, totalMarks: 200, durationMin: 60, schemeId: 'ssc_t1', defaultEnd: '2027-07-10' },
  { id: 'ssc-gd', name: 'SSC GD Constable', category: 'SSC & Govt', track: 'defense', wallpaper: 'officer', subjects: ['Reasoning', 'General Knowledge', 'Elementary Maths', 'English / Hindi'], paceSec: 45, totalMarks: 160, durationMin: 60, schemeId: 'ssc_gd', defaultEnd: '2027-02-20' },
  { id: 'ssc-mts', name: 'SSC MTS', category: 'SSC & Govt', track: 'defense', wallpaper: 'officer', subjects: ['Numerical Ability', 'Reasoning', 'General Awareness', 'English'], paceSec: 54, totalMarks: 150, durationMin: 90, schemeId: 'ssc_mts_s2', defaultEnd: '2027-08-15' },

  // Professional (Finance, Accounting, Corporate Law)
  { id: 'ca-found', name: 'CA Foundation', category: 'Professional', track: 'professional', wallpaper: 'pro', subjects: ['Accounting', 'Business Laws', 'Quantitative Aptitude', 'Business Economics'], paceSec: 72, totalMarks: 400, durationMin: 120, schemeId: 'ca_mcq', defaultEnd: '2027-05-14' },
  { id: 'cfa', name: 'CFA (Levels I / II / III)', category: 'Professional', track: 'professional', wallpaper: 'pro', subjects: ['Ethics', 'Quantitative Methods', 'Economics', 'FSA', 'Equity & Fixed Income', 'Portfolio Mgmt'], paceSec: 90, totalMarks: 180, durationMin: 270, schemeId: 'no_neg', defaultEnd: '2027-05-18' },
  { id: 'frm', name: 'FRM (Part 1 & 2)', category: 'Professional', track: 'professional', wallpaper: 'pro', subjects: ['Foundations of Risk', 'Quantitative Analysis', 'Financial Markets', 'Valuation & Risk Models'], paceSec: 144, totalMarks: 100, durationMin: 240, schemeId: 'no_neg', defaultEnd: '2027-05-10' },
  { id: 'acca', name: 'ACCA', category: 'Professional', track: 'professional', wallpaper: 'pro', subjects: ['Financial Accounting', 'Management Accounting', 'Audit & Assurance', 'Financial Reporting', 'Strategic Business'], paceSec: 120, totalMarks: 100, durationMin: 180, schemeId: 'no_neg', defaultEnd: '2027-06-05' },
  { id: 'icsi-cs', name: 'ICSI CS', category: 'Professional', track: 'professional', wallpaper: 'pro', subjects: ['Corporate Law', 'Tax Laws', 'JIGL', 'Capital Markets', 'Governance & Compliance'], paceSec: 120, totalMarks: 100, durationMin: 180, schemeId: 'no_neg', defaultEnd: '2027-06-01' },
  { id: 'icmai-cma', name: 'ICMAI CMA', category: 'Professional', track: 'professional', wallpaper: 'pro', subjects: ['Cost Accounting', 'Financial Accounting', 'Laws & Ethics', 'Direct & Indirect Tax'], paceSec: 120, totalMarks: 100, durationMin: 180, schemeId: 'no_neg', defaultEnd: '2027-06-12' },

  // University / Management / Law
  { id: 'cuet-ug', name: 'CUET UG', category: 'University & Mgmt', track: 'academic', wallpaper: 'solid', subjects: ['Language', 'Domain Subject 1', 'Domain Subject 2', 'General Test'], paceSec: 60, totalMarks: 250, durationMin: 60, schemeId: 'cuet', defaultEnd: '2027-05-15' },
  { id: 'cat', name: 'CAT (MBA)', category: 'University & Mgmt', track: 'professional', wallpaper: 'pro', subjects: ['VARC', 'DILR', 'Quantitative Ability'], paceSec: 109, totalMarks: 198, durationMin: 120, schemeId: 'bitsat', defaultEnd: '2027-11-28' },
  { id: 'clat', name: 'CLAT (Law)', category: 'University & Mgmt', track: 'civil', wallpaper: 'officer', subjects: ['English', 'Current Affairs & GK', 'Legal Reasoning', 'Logical Reasoning', 'Quantitative Techniques'], paceSec: 60, totalMarks: 120, durationMin: 120, schemeId: 'ca_mcq', defaultEnd: '2027-12-05' },

  // School, College & Custom
  { id: 'school-boards', name: 'School Boards / Half-Yearly / Unit Tests', category: 'School & College', track: 'academic', wallpaper: 'solid', subjects: ['Mathematics', 'Science', 'English', 'Social Studies'], paceSec: 120, totalMarks: 100, durationMin: 180, schemeId: 'no_neg', defaultEnd: '2027-03-01' },
  { id: 'college-sem', name: 'College Semester / University Exam', category: 'School & College', track: 'academic', wallpaper: 'solid', subjects: ['Core Paper 1', 'Core Paper 2', 'Core Paper 3', 'Elective'], paceSec: 120, totalMarks: 100, durationMin: 180, schemeId: 'no_neg', defaultEnd: '2027-05-10' },
  { id: 'custom-exam', name: 'Create Custom Exam Environment', category: 'Custom', track: 'academic', wallpaper: 'solid', subjects: ['Subject 1', 'Subject 2'], paceSec: 120, totalMarks: 100, durationMin: 120, schemeId: 'custom', defaultEnd: '2027-03-31' }
];

export const INDIAN_STATES = [
  'All India', 'Andhra Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Delhi', 'Gujarat',
  'Haryana', 'Himachal Pradesh', 'Jammu & Kashmir', 'Jharkhand', 'Karnataka', 'Kerala',
  'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Odisha', 'Punjab',
  'Rajasthan', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal'
];

export const MARKING_SCHEMES = {
  'jee_main':      { id: 'jee_main',      label: 'JEE Main / NEET (+4 / -1 / 0)',        correct: 4, incorrect: -1, unattempted: 0 },
  'jee_adv_mcq':   { id: 'jee_adv_mcq',   label: 'JEE Advanced (+4 / -2 / 0)',           correct: 4, incorrect: -2, unattempted: 0 },
  'bitsat':        { id: 'bitsat',        label: 'BITSAT / CAT / JEE Adv (+3 / -1 / 0)', correct: 3, incorrect: -1, unattempted: 0 },
  'cuet':          { id: 'cuet',          label: 'CUET UG (+5 / -1 / 0)',                correct: 5, incorrect: -1, unattempted: 0 },
  'ssc_t1':        { id: 'ssc_t1',        label: 'SSC CGL / CHSL Tier 1 (+2 / -0.5)',    correct: 2, incorrect: -0.5, unattempted: 0 },
  'ssc_gd':        { id: 'ssc_gd',        label: 'SSC GD (+2 / -0.25 / 0)',              correct: 2, incorrect: -0.25, unattempted: 0 },
  'ssc_mts_s2':    { id: 'ssc_mts_s2',    label: 'SSC MTS Session II (+3 / -1 / 0)',     correct: 3, incorrect: -1, unattempted: 0 },
  'upsc_prelims':  { id: 'upsc_prelims',  label: 'UPSC Prelims (+2 / -0.66 / 0)',        correct: 2, incorrect: -0.66, unattempted: 0 },
  'nda_gat':       { id: 'nda_gat',       label: 'NDA GAT (+4 / -1.33 / 0)',             correct: 4, incorrect: -1.33, unattempted: 0 },
  'gate_2m':       { id: 'gate_2m',       label: 'GATE 2-Mark MCQ (+2 / -0.66 / 0)',     correct: 2, incorrect: -0.66, unattempted: 0 },
  'ca_mcq':        { id: 'ca_mcq',        label: 'CA / CLAT MCQ (+1 / -0.25 / 0)',       correct: 1, incorrect: -0.25, unattempted: 0 },
  'no_neg':        { id: 'no_neg',        label: 'CFA / FRM / ACCA / Boards (+1 / 0)',   correct: 1, incorrect: 0, unattempted: 0 },
  'custom':        { id: 'custom',        label: 'Custom Marking Scheme',                correct: 4, incorrect: -1, unattempted: 0 }
};

// Field-Specific Rank Ladders (Sopan = Steps/Ladder)
export const RANK_LADDERS = {
  engineering: [
    { name: 'Initiate', minXp: 0, badge: '⚙️' },
    { name: 'Contender', minXp: 150, badge: '📐' },
    { name: 'Tactician', minXp: 400, badge: '🧭' },
    { name: 'Vanguard', minXp: 800, badge: '⚡' },
    { name: 'Strategist', minXp: 1350, badge: '🔷' },
    { name: 'Apex', minXp: 2100, badge: '🚀' },
    { name: 'Ascendant', minXp: 3100, badge: '👑' },
    { name: 'Titan', minXp: 4500, badge: '🌟' }
  ],
  defense: [
    { name: 'Cadet', minXp: 0, badge: '🪖' },
    { name: 'Lieutenant', minXp: 150, badge: '⭐' },
    { name: 'Captain', minXp: 400, badge: '🎖️' },
    { name: 'Major', minXp: 800, badge: '🛡️' },
    { name: 'Lt. Colonel', minXp: 1350, badge: '🦅' },
    { name: 'Colonel', minXp: 2100, badge: '⚔️' },
    { name: 'Brigadier', minXp: 3100, badge: '🏅' },
    { name: 'General', minXp: 4500, badge: '👑' }
  ],
  medical: [
    { name: 'Pre-Med', minXp: 0, badge: '🧬' },
    { name: 'Intern', minXp: 150, badge: '🩺' },
    { name: 'Resident', minXp: 400, badge: '🔬' },
    { name: 'Registrar', minXp: 800, badge: '💊' },
    { name: 'Specialist', minXp: 1350, badge: '❤️‍🩹' },
    { name: 'Consultant', minXp: 2100, badge: '🏥' },
    { name: 'Chief Surgeon', minXp: 3100, badge: '⚕️' },
    { name: 'Luminary', minXp: 4500, badge: '🌟' }
  ],
  civil: [
    { name: 'Aspirant', minXp: 0, badge: '📜' },
    { name: 'Probationer', minXp: 150, badge: '🏛️' },
    { name: 'Assistant Collector', minXp: 400, badge: '⚖️' },
    { name: 'SDM', minXp: 800, badge: '🛡️' },
    { name: 'ADM', minXp: 1350, badge: '🎖️' },
    { name: 'District Magistrate', minXp: 2100, badge: '🦁' },
    { name: 'Commissioner', minXp: 3100, badge: '🏛️' },
    { name: 'Cabinet Sec.', minXp: 4500, badge: '👑' }
  ],
  professional: [
    { name: 'Analyst', minXp: 0, badge: '📊' },
    { name: 'Associate', minXp: 150, badge: '💼' },
    { name: 'Senior Analyst', minXp: 400, badge: '📈' },
    { name: 'Manager', minXp: 800, badge: '💎' },
    { name: 'Vice President', minXp: 1350, badge: '🏦' },
    { name: 'Director', minXp: 2100, badge: '🧭' },
    { name: 'Managing Dir.', minXp: 3100, badge: '🦅' },
    { name: 'Senior Partner', minXp: 4500, badge: '👑' }
  ],
  academic: [
    { name: 'Seeker', minXp: 0, badge: '🌱' },
    { name: 'Learner', minXp: 150, badge: '📘' },
    { name: 'Scholar', minXp: 400, badge: '🎓' },
    { name: 'Achiever', minXp: 800, badge: '⚡' },
    { name: 'Master', minXp: 1350, badge: '🔥' },
    { name: 'Grandmaster', minXp: 2100, badge: '💎' },
    { name: 'Savant', minXp: 3100, badge: '👑' },
    { name: 'Legend', minXp: 4500, badge: '🌟' }
  ]
};

export const ACCENT_THEMES = [
  { id: 'emerald', name: 'Emerald Focus', cost: 0, swatch: '#3dd598' },
  { id: 'cobalt',  name: 'Cobalt Precision', cost: 60, swatch: '#5b9dff' },
  { id: 'amber',   name: 'Solar Amber', cost: 120, swatch: '#f5b942' },
  { id: 'violet',  name: 'Ultraviolet Flow', cost: 180, swatch: '#a78bfa' },
  { id: 'crimson', name: 'Crimson Peak', cost: 260, swatch: '#fb7185' }
];

export const STORE_BANNERS = [
  { id: 'emerald', name: 'Emerald Summit', cost: 0, grad: 'linear-gradient(135deg,#12352c,#0d1b2a)' },
  { id: 'midnight', name: 'Obsidian Night Grinder', cost: 80, grad: 'linear-gradient(135deg,#192347,#0c1020)' },
  { id: 'sunrise', name: '4 AM Brahma Muhurta', cost: 140, grad: 'linear-gradient(135deg,#4b2c1d,#1a1728)' },
  { id: 'royal', name: 'Rank 1 Gold Aura', cost: 240, grad: 'linear-gradient(135deg,#473612,#121d2b)' }
];

export const STORE_BADGES = [
  { id: 'night-owl', name: '🦉 Night Owl', cost: 50 },
  { id: 'early-bird', name: '🌅 5 AM Club', cost: 50 },
  { id: 'zero-bleed', name: '🎯 Surgical Accuracy', cost: 90 },
  { id: 'iron-will', name: '🛡️ Iron Commitment', cost: 130 },
  { id: 'sopan-og', name: '🪜 Sopan Founder', cost: 180 }
];

export const INSPIRATION_CARDS = [
  { id: 'kalam', author: 'Dr. A.P.J. Abdul Kalam', era: 'Missile Man of India', cost: 0, quote: 'Dream is not that which you see while sleeping; it is something that does not let you sleep.' },
  { id: 'vivekananda', author: 'Swami Vivekananda', era: 'Philosopher & Thinker', cost: 0, quote: 'Arise, awake, and stop not till the goal is reached.' },
  { id: 'ramanujan', author: 'Srinivasa Ramanujan', era: 'Mathematician', cost: 40, quote: 'An equation has no meaning for me unless it expresses a thought of precision and truth.' },
  { id: 'curie', author: 'Marie Curie', era: '2x Nobel Laureate', cost: 60, quote: 'Nothing in life is to be feared, it is only to be understood. Now is the time to understand more.' },
  { id: 'chanakya', author: 'Acharya Chanakya', era: 'Strategist', cost: 80, quote: 'Once you start working on something, do not be afraid of failure and do not abandon it.' },
  { id: 'sarabhai', author: 'Dr. Vikram Sarabhai', era: 'Father of Indian Space Program', cost: 100, quote: 'He who can listen to the music in the midst of noise can achieve great things.' },
  { id: 'marcus', author: 'Marcus Aurelius', era: 'Stoic Philosopher', cost: 120, quote: 'You have power over your mind—not outside events. Realize this, and you will find strength.' }
];

export const AVATAR_CHOICES = ['🎯', '🚀', '🩺', '⚔️', '🏛️', '📊', '🦁', '🦉', '🧠', '🔥', '⚡', '🎓'];

// Original relatable study humor cards (safe, copyright-free SVG expressions)
export const STUDY_MEMES = [
  { title: 'Padhai kyun nahi ho rahi?!', caption: 'Close the distraction tab. One 15-question sprint right now beats 3 hours of regret tonight.', tag: 'Reality Check' },
  { title: '"Bas 5 minute reels aur..."', caption: 'Famous last words before 11:45 PM turns into 1:30 AM. Lock in your checkpoint first!', tag: 'Trap Alert' },
  { title: 'Syllabus dekh ke dar lag raha?', caption: 'Do not fight 80 chapters today. Crush 1 chapter subtopic right now. Step by step — Sopan.', tag: 'Momentum' },
  { title: 'Negative marking se bachke!', caption: 'Guessing costs -1 and breaks confidence. Skipping smartly is a topper superpower.', tag: 'Exam IQ' }
];

// Simulated Indian AI Pacers so early-stage leaderboards feel competitive & alive
export const AI_PACERS = [
  { id: 'bot-1', nickname: 'Aarav Sharma', state: 'Rajasthan', district: 'Kota', exam: 'JEE Main', baseXp: 640, dailyRate: 58, avatar: '🚀' },
  { id: 'bot-2', nickname: 'Ananya Verma', state: 'Uttar Pradesh', district: 'Lucknow', exam: 'NEET UG', baseXp: 590, dailyRate: 52, avatar: '🩺' },
  { id: 'bot-3', nickname: 'Rohan Das', state: 'Tripura', district: 'Agartala', exam: 'JEE Main', baseXp: 470, dailyRate: 44, avatar: '⚡' },
  { id: 'bot-4', nickname: 'Sneha Nair', state: 'Kerala', district: 'Kochi', exam: 'UPSC CSE', baseXp: 720, dailyRate: 61, avatar: '🏛️' },
  { id: 'bot-5', nickname: 'Vikram Rathore', state: 'Maharashtra', district: 'Pune', exam: 'UPSC NDA', baseXp: 510, dailyRate: 49, avatar: '⚔️' },
  { id: 'bot-6', nickname: 'Priya Mukherjee', state: 'West Bengal', district: 'Kolkata', exam: 'SSC CGL', baseXp: 430, dailyRate: 39, avatar: '🎯' },
  { id: 'bot-7', nickname: 'Karthik Reddy', state: 'Telangana', district: 'Hyderabad', exam: 'JEE Advanced', baseXp: 810, dailyRate: 65, avatar: '🧠' },
  { id: 'bot-8', nickname: 'Meera Iyer', state: 'Tamil Nadu', district: 'Chennai', exam: 'CFA (Levels I / II / III)', baseXp: 550, dailyRate: 46, avatar: '📊' },
  { id: 'bot-9', nickname: 'Debajit Roy', state: 'Tripura', district: 'Dharmanagar', exam: 'SSC CHSL', baseXp: 360, dailyRate: 35, avatar: '🔥' },
  { id: 'bot-10', nickname: 'Harshvardhan Patel', state: 'Gujarat', district: 'Ahmedabad', exam: 'CA Foundation', baseXp: 490, dailyRate: 42, avatar: '💼' }
];

export const EXERCISE_SOURCES = [
  'Standard Exam Level Questions',
  'Coaching Module / PYQ Sheet',
  'Previous Year Questions (PYQ Book)'
];

export const BOSS_TYPES = [
  'Chapter Boss',
  'Advanced Boss',
  'Master Boss',
  'Mixed Challenge',
  'Personal Best Challenge'
];

export const SUBJECT_ORDERS = [
  'Chem → Phy → Math',
  'Phy → Chem → Math',
  'Chem → Math → Phy',
  'Phy → Math → Chem',
  'Math → Chem → Phy',
  'Math → Phy → Chem',
  'Bio → Chem → Phy',
  'Custom Sequence'
];

export const INDEPENDENCE_LEVELS = [
  'Fully independent',
  'Mostly independent',
  'Needed hints',
  'Needed solution or help'
];

export const MISTAKE_REASONS = [
  'Concept gap',
  'Forgotten formula',
  'Calculation error',
  'Misread question',
  'Silly mistake',
  'Time pressure',
  'Guessing',
  'Did not know how to start',
  'Other'
];

// Preserved Verified High-Yield JEE Main Subtopics & Formula Vault
export const CHAPTER_CONCEPTS = {
  'phy-units': {
    subtopics: ['SI Units & Dimensions', 'Dimensional Analysis & Homogeneity', 'Significant Figures & Rounding', 'Error Propagation (Relative & % Error)', 'Vernier Callipers & Screw Gauge'],
    formulas: [
      'If Z = A^a · B^b / C^c → ΔZ/Z = a(ΔA/A) + b(ΔB/B) + c(ΔC/C)',
      'Vernier Least Count (LC) = 1 MSD − 1 VSD',
      'Screw Gauge LC = Pitch / (Number of circular scale divisions)'
    ]
  },
  'phy-current': {
    subtopics: ['Drift Velocity & Mobility', 'Ohm’s Law & Temperature Dependence of Resistivity', 'Series-Parallel & Symmetry Circuits', 'Kirchhoff’s Laws (KCL & KVL)', 'Cells in Series & Parallel', 'Wheatstone Bridge & Meter Bridge', 'Galvanometer to Ammeter / Voltmeter'],
    formulas: [
      'I = n·e·A·v_d  and  v_d = (e·E·τ)/m',
      'R(T) = R₀ [1 + α(T − T₀)]',
      'Power: P = VI = I²R = V²/R',
      'Shunt for Ammeter: S = (I_g · G) / (I − I_g)',
      'Series R for Voltmeter: R = (V / I_g) − G'
    ]
  },
  'phy-dual': {
    subtopics: ['Photon Energy & Momentum', 'Radiation Pressure (Absorbing vs Reflecting)', 'Photoelectric Effect & Stopping Potential', 'Einstein’s Photoelectric Equation', 'de Broglie Wavelength (Particles & Accelerated Charges)'],
    formulas: [
      'E = hν = hc/λ ≈ 12400 / λ(Å) eV',
      'Radiation Pressure: P = I/c (100% absorbing), P = 2I/c (100% reflecting)',
      'K_max = eV₀ = hν − φ₀ = hc(1/λ − 1/λ₀)',
      'de Broglie: λ = h/p = h/√(2mK); for electron λ ≈ 12.27 / √V Å'
    ]
  },
  'phy-atoms': {
    subtopics: ['Rutherford Scattering & Distance of Closest Approach', 'Bohr Model Postulates', 'Radius, Velocity & Energy of nth Orbit', 'Hydrogen Spectrum (Lyman, Balmer, Paschen...)', 'Number of Spectral Lines'],
    formulas: [
      'r_n = 0.529 · (n²/Z) Å  |  v_n = 2.18×10⁶ · (Z/n) m/s',
      'E_n = −13.6 · (Z²/n²) eV  (K = −E, U = 2E)',
      '1/λ = R·Z²(1/n₁² − 1/n₂²),  R ≈ 1.097×10⁷ m⁻¹',
      'Max spectral lines from n → 1: N = n(n − 1)/2'
    ]
  },
  'phy-nuclei': {
    subtopics: ['Nuclear Size & Density', 'Mass Defect & Binding Energy per Nucleon', 'Nuclear Fission & Fusion Q-Value', 'Radioactive Decay Law & Half-Life'],
    formulas: [
      'R = R₀·A^(1/3),  R₀ ≈ 1.2 fm (Density is independent of A)',
      'Binding Energy: BE = Δm · 931.5 MeV',
      'Q-value = (BE_products − BE_reactants) = (m_reactants − m_products)·c²'
    ]
  },
  'phy-semi': {
    subtopics: ['Intrinsic & Extrinsic Semiconductors (n & p type)', 'p-n Junction Diode (Forward & Reverse Bias)', 'Half-Wave & Full-Wave Rectifiers', 'Zener Diode as Voltage Regulator', 'LED, Photodiode & Solar Cell', 'Logic Gates (AND, OR, NOT, NAND, NOR, XOR)'],
    formulas: [
      'Mass Action Law: n_e · n_h = n_i²',
      'Zener Regulator: I_series = I_Z + I_L,  V_L = V_Z (in breakdown)',
      'De Morgan’s Laws: (A+B)̄ = Ā·B̄  and  (A·B)̄ = Ā + B̄'
    ]
  },
  'phy-ktg': {
    subtopics: ['Ideal Gas Equation & Gas Laws', 'Pressure of an Ideal Gas', 'RMS, Average & Most Probable Speeds', 'Degrees of Freedom & Law of Equipartition', 'Specific Heats (Cp, Cv, γ) & Mixtures', 'Mean Free Path'],
    formulas: [
      'P = (1/3)ρ·v_rms²  |  K_avg = (f/2)·k_B·T',
      'v_rms = √(3RT/M) > v_avg = √(8RT/πM) > v_mp = √(2RT/M)',
      'C_v = (f/2)R,  C_p = C_v + R,  γ = 1 + 2/f',
      'Mean free path: λ = 1 / (√2 · π · d² · n)'
    ]
  },
  'chem-periodic': {
    subtopics: ['Modern Periodic Table & Blocks', 'Effective Nuclear Charge (Z_eff)', 'Atomic & Ionic Radii Trends', 'Ionization Enthalpy & Exceptions', 'Electron Gain Enthalpy (Cl > F)', 'Electronegativity & Nature of Oxides'],
    formulas: [
      'Isoelectronic species: Radius ∝ 1 / Z (higher nuclear charge → smaller size)',
      'IE₁ exceptions: Be > B, N > O (half/full-filled stability)',
      'Electron Gain Enthalpy magnitude: Cl > F > Br > I  and  S > O'
    ]
  },
  'chem-atomic': {
    subtopics: ['Bohr Model & Spectral Lines', 'de Broglie & Heisenberg Uncertainty Principle', 'Quantum Numbers (n, l, m, s)', 'Radial & Angular Nodes', 'Aufbau, Pauli & Hund’s Rules'],
    formulas: [
      'Δx · Δp ≥ h / (4π)',
      'Radial nodes = n − l − 1  |  Angular nodes = l  |  Total nodes = n − 1',
      'Orbital angular momentum = √(l(l+1)) · (h/2π)'
    ]
  },
  'chem-bonding': {
    subtopics: ['Fajan’s Rules (Covalent Character)', 'VSEPR Theory & Molecular Geometry', 'Hybridisation & Dipole Moment', 'Molecular Orbital Theory (MOT) & Bond Order', 'Hydrogen Bonding'],
    formulas: [
      'Bond Order = (N_b − N_a) / 2  (Higher BO → shorter, stronger bond)',
      'Steric Number = ½ (Valence e⁻ + Monovalent atoms − Cation + Anion)',
      'Paramagnetic: O₂, B₂, NO (unpaired e⁻ in MOT)'
    ]
  },
  'chem-coord': {
    subtopics: ['Werner’s Theory & Ligands (Denticity)', 'IUPAC Nomenclature of Complexes', 'Isomerism (Structural, Geometrical, Optical)', 'Valence Bond Theory (Inner vs Outer Orbital)', 'Crystal Field Theory (Octahedral & Tetrahedral CFSE)', 'Magnetic Moment & Colour'],
    formulas: [
      'Spin-only magnetic moment: μ = √(n(n + 2)) BM',
      'CFSE (Octahedral) = (−0.4·t₂g + 0.6·e_g)Δ₀ + Pairing Energy',
      'Δ_t ≈ (4/9)·Δ₀  (Tetrahedral complexes are almost always high-spin)'
    ]
  },
  'chem-kinetics': {
    subtopics: ['Rate of Reaction & Order vs Molecularity', 'Zero Order Kinetics', 'First Order Kinetics & Half-Life', 'Pseudo First Order Reactions', 'Arrhenius Equation & Activation Energy'],
    formulas: [
      'Zero Order: [A] = [A]₀ − kt,  t₁/₂ = [A]₀ / 2k',
      'First Order: k = (2.303/t)·log([A]₀/[A]),  t₁/₂ = 0.693 / k',
      'Arrhenius: k = A·e^(−E_a/RT)  |  log(k₂/k₁) = (E_a / 2.303R)(1/T₁ − 1/T₂)'
    ]
  },
  'chem-solutions': {
    subtopics: ['Concentration Terms (M, m, χ)', 'Henry’s Law & Solubility of Gases', 'Raoult’s Law (Ideal & Non-Ideal Solutions)', 'Colligative Properties (RLVP, ΔTb, ΔTf, π)', 'van’t Hoff Factor (i) & Abnormal Molar Mass'],
    formulas: [
      'ΔT_b = i · K_b · m  |  ΔT_f = i · K_f · m',
      'Osmotic Pressure: π = i · C · R · T',
      'Dissociation: i = 1 + (n − 1)α  |  Association: i = 1 − (1 − 1/n)α'
    ]
  },
  'math-matrices': {
    subtopics: ['Types of Matrices & Algebra', 'Transpose, Symmetric & Skew-Symmetric', 'Adjoint & Inverse Properties', 'Cayley-Hamilton Theorem', 'System of Linear Equations'],
    formulas: [
      'A·(adj A) = |A|·I  |  |adj A| = |A|^(n−1)  |  |adj(adj A)| = |A|^((n−1)²)',
      '(AB)ᵀ = BᵀAᵀ  and  (AB)⁻¹ = B⁻¹A⁻¹',
      'Cayley-Hamilton: Every square matrix satisfies its characteristic eq |A − λI| = 0'
    ]
  },
  'math-det': {
    subtopics: ['Properties of Determinants', 'Area of Triangle & Collinearity', 'Cramer’s Rule (Unique, Infinite, No Solution)', 'Homogeneous Systems (Trivial vs Non-Trivial)'],
    formulas: [
      '|k·A| = kⁿ · |A|  for an n×n matrix',
      'Cramer’s Rule: Δ ≠ 0 (Unique); Δ = 0 & all Δ_i = 0 (Infinite/No sol); Δ = 0 & any Δ_i ≠ 0 (No sol)'
    ]
  },
  'math-vectors': {
    subtopics: ['Section Formula & Collinearity', 'Dot Product & Projection', 'Cross Product & Area of Parallelogram/Triangle', 'Scalar Triple Product (Box Product)', 'Vector Triple Product'],
    formulas: [
      'Projection of a on b = (a · b) / |b|',
      'Lagrange’s Identity: |a × b|² + (a · b)² = |a|²|b|²',
      'Vector Triple Product: a × (b × c) = (a · c)b − (a · b)c'
    ]
  },
  'math-3d': {
    subtopics: ['Direction Cosines & Direction Ratios', 'Equation of Line (Vector & Cartesian)', 'Angle Between Two Lines', 'Shortest Distance Between Skew & Parallel Lines', 'Foot of Perpendicular & Image of a Point'],
    formulas: [
      'l² + m² + n² = 1',
      'Shortest Distance (Skew lines): d = | (a₂ − a₁) · (b₁ × b₂) | / |b₁ × b₂|',
      'Shortest Distance (Parallel lines): d = | (a₂ − a₁) × b | / |b|'
    ]
  },
  'math-stats': {
    subtopics: ['Mean, Median & Mode', 'Mean Deviation (about Mean & Median)', 'Variance & Standard Deviation', 'Combined Mean & Combined Variance', 'Effect of Change of Origin & Scale'],
    formulas: [
      'Variance: σ² = (Σx_i² / n) − (x̄)²',
      'Change of scale & origin (y = ax + b): ȳ = ax̄ + b,  σ_y = |a|·σ_x,  σ_y² = a²·σ_x²'
    ]
  }
};

const mk = (id, name, subject, priority, syllabusStatus, prereq = []) => ({
  id, name, subject, priority, syllabusStatus, prereq
});

export const JEE_MAIN_CHAPTERS = [
  mk('phy-units', 'Units & Measurements', 'Physics', 'Must Complete', 'Current', []),
  mk('phy-current', 'Current Electricity', 'Physics', 'Must Complete', 'Current', ['Electrostatics']),
  mk('phy-dual', 'Dual Nature', 'Physics', 'Must Complete', 'Current', ['Atomic Structure']),
  mk('phy-atoms', 'Atoms', 'Physics', 'Must Complete', 'Current', ['Electrostatics']),
  mk('phy-nuclei', 'Nuclei', 'Physics', 'Must Complete', 'Current', ['Atoms']),
  mk('phy-semi', 'Semiconductors', 'Physics', 'Must Complete', 'Current', ['Current Electricity']),
  mk('phy-ktg', 'KTG', 'Physics', 'Must Complete', 'Current', ['Units & Measurements']),

  mk('chem-periodic', 'Periodic Table & Periodicity', 'Chemistry', 'Must Complete', 'Current', ['Atomic Structure']),
  mk('chem-atomic', 'Atomic Structure', 'Chemistry', 'Must Complete', 'Current', ['Mole Concept']),
  mk('chem-bonding', 'Chemical Bonding & Molecular Structure', 'Chemistry', 'Must Complete', 'Current', ['Periodic Table & Periodicity']),
  mk('chem-coord', 'Coordination Compounds', 'Chemistry', 'Must Complete', 'Current', ['Chemical Bonding & Molecular Structure']),
  mk('chem-kinetics', 'Chemical Kinetics', 'Chemistry', 'Must Complete', 'Current', ['Mole Concept']),
  mk('chem-solutions', 'Solutions', 'Chemistry', 'Must Complete', 'Current', ['Mole Concept']),

  mk('math-matrices', 'Matrices', 'Mathematics', 'Must Complete', 'Current', []),
  mk('math-det', 'Determinants', 'Mathematics', 'Must Complete', 'Current', ['Matrices']),
  mk('math-vectors', 'Vector Algebra', 'Mathematics', 'Must Complete', 'Current', []),
  mk('math-3d', '3D Geometry', 'Mathematics', 'Must Complete', 'Current', ['Vector Algebra']),
  mk('math-stats', 'Statistics', 'Mathematics', 'Must Complete', 'Current', []),

  mk('phy-motion1d', 'Motion in a Straight Line', 'Physics', 'Next in Line', 'Current', ['Units & Measurements']),
  mk('phy-electro', 'Electrostatics', 'Physics', 'Next in Line', 'Current', ['Vector Algebra']),
  mk('phy-mag', 'Moving Charges & Magnetism', 'Physics', 'Next in Line', 'Current', ['Current Electricity', 'Vector Algebra']),
  mk('phy-ray', 'Ray Optics', 'Physics', 'Next in Line', 'Current', []),
  mk('phy-thermo', 'Thermodynamics', 'Physics', 'Next in Line', 'Current', ['KTG']),
  mk('phy-motion2d', 'Motion in a Plane', 'Physics', 'Next in Line', 'Current', ['Motion in a Straight Line', 'Vector Algebra']),
  mk('phy-nlm', 'Laws of Motion', 'Physics', 'Next in Line', 'Current', ['Motion in a Plane']),
  mk('phy-wpe', 'Work, Power & Energy', 'Physics', 'Next in Line', 'Current', ['Laws of Motion']),
  mk('phy-cap', 'Capacitance', 'Physics', 'Next in Line', 'Current', ['Electrostatics']),

  mk('chem-mole', 'Mole Concept', 'Chemistry', 'Next in Line', 'Current', []),
  mk('chem-thermo', 'Chemical Thermodynamics & Thermochemistry', 'Chemistry', 'Next in Line', 'Current', ['Mole Concept']),
  mk('chem-dfblock', 'd- & f-Block Elements', 'Chemistry', 'Next in Line', 'Current', ['Periodic Table & Periodicity']),
  mk('chem-redox', 'Redox Reactions', 'Chemistry', 'Next in Line', 'Current', ['Mole Concept']),
  mk('chem-electro', 'Electrochemistry', 'Chemistry', 'Next in Line', 'Current', ['Redox Reactions']),

  mk('math-seq', 'Sequence & Series', 'Mathematics', 'Next in Line', 'Current', []),
  mk('math-limits', 'Limits', 'Mathematics', 'Next in Line', 'Current', ['Functions']),
  mk('math-cont', 'Continuity & Differentiability', 'Mathematics', 'Next in Line', 'Current', ['Limits']),
  mk('math-binom', 'Binomial Theorem', 'Mathematics', 'Next in Line', 'Current', []),
  mk('math-prob', 'Probability', 'Mathematics', 'Next in Line', 'Current', ['Permutations & Combinations']),

  mk('phy-grav', 'Gravitation', 'Physics', 'If Time Remains', 'Current', ['Laws of Motion']),
  mk('phy-emi', 'EMI', 'Physics', 'If Time Remains', 'Current', ['Moving Charges & Magnetism']),
  mk('phy-ac', 'AC', 'Physics', 'If Time Remains', 'Current', ['EMI']),
  mk('phy-emw', 'EM Waves', 'Physics', 'If Time Remains', 'Current', ['AC']),

  mk('chem-iupac', 'IUPAC', 'Chemistry', 'If Time Remains', 'Current', ['Chemical Bonding & Molecular Structure']),
  mk('chem-goc', 'GOC', 'Chemistry', 'If Time Remains', 'Current', ['IUPAC']),
  mk('chem-iso', 'Isomerism', 'Chemistry', 'If Time Remains', 'Current', ['GOC']),
  mk('chem-hydro', 'Hydrocarbons', 'Chemistry', 'If Time Remains', 'Current', ['GOC', 'Isomerism']),

  mk('math-lines', 'Straight Lines', 'Mathematics', 'If Time Remains', 'Current', []),
  mk('math-conics', 'Conic Sections', 'Mathematics', 'If Time Remains', 'Current', ['Straight Lines']),
  mk('math-func', 'Functions', 'Mathematics', 'If Time Remains', 'Current', ['Sets & Relations']),
  mk('math-diffeq', 'Differential Equations', 'Mathematics', 'If Time Remains', 'Current', ['Indefinite & Definite Integration']),

  mk('phy-rot', 'Rotational Motion', 'Physics', 'Others', 'Current', ['Work, Power & Energy']),
  mk('phy-solids-fluids', 'Properties of Solids & Liquids', 'Physics', 'Others', 'Current', ['Laws of Motion']),
  mk('phy-osc', 'Oscillations (SHM)', 'Physics', 'Others', 'Current', ['Laws of Motion']),
  mk('phy-waves', 'Waves', 'Physics', 'Others', 'Current', ['Oscillations (SHM)']),
  mk('phy-waveopt', 'Wave Optics', 'Physics', 'Others', 'Current', ['Ray Optics', 'Waves']),
  mk('phy-magmat', 'Magnetism & Matter', 'Physics', 'Others', 'Current', ['Moving Charges & Magnetism']),
  mk('phy-exp', 'Experimental Skills (Physics)', 'Physics', 'Others', 'Current', ['Units & Measurements']),

  mk('chem-eq', 'Equilibrium (Chemical & Ionic)', 'Chemistry', 'Others', 'Current', ['Mole Concept']),
  mk('chem-pblock', 'p-Block Elements (Reduced Syllabus)', 'Chemistry', 'Others', 'Current', ['Periodic Table & Periodicity']),
  mk('chem-purif', 'Purification & Characterisation of Organic Compounds', 'Chemistry', 'Others', 'Current', ['GOC']),
  mk('chem-halo', 'Haloalkanes & Haloarenes', 'Chemistry', 'Others', 'Current', ['GOC', 'Hydrocarbons']),
  mk('chem-alc', 'Alcohols, Phenols & Ethers', 'Chemistry', 'Others', 'Current', ['Haloalkanes & Haloarenes']),
  mk('chem-ald', 'Aldehydes, Ketones & Carboxylic Acids', 'Chemistry', 'Others', 'Current', ['Alcohols, Phenols & Ethers']),
  mk('chem-amines', 'Amines (Nitrogen Compounds)', 'Chemistry', 'Others', 'Current', ['GOC']),
  mk('chem-bio', 'Biomolecules', 'Chemistry', 'Others', 'Current', ['GOC']),
  mk('chem-prac', 'Principles Related to Practical Chemistry', 'Chemistry', 'Others', 'Current', ['Coordination Compounds']),

  mk('math-sets', 'Sets & Relations', 'Mathematics', 'Others', 'Current', []),
  mk('math-complex', 'Complex Numbers & Quadratic Equations', 'Mathematics', 'Others', 'Current', []),
  mk('math-pnc', 'Permutations & Combinations', 'Mathematics', 'Others', 'Current', []),
  mk('math-trig', 'Trigonometry & Inverse Trigonometric Functions', 'Mathematics', 'Others', 'Current', []),
  mk('math-circles', 'Circles', 'Mathematics', 'Others', 'Current', ['Straight Lines']),
  mk('math-aod', 'Applications of Derivatives', 'Mathematics', 'Others', 'Current', ['Continuity & Differentiability']),
  mk('math-integ', 'Indefinite & Definite Integration', 'Mathematics', 'Others', 'Current', ['Continuity & Differentiability']),
  mk('math-area', 'Area Under Curves', 'Mathematics', 'Others', 'Current', ['Indefinite & Definite Integration']),

  mk('del-phy-comm', 'Communication Systems', 'Physics', 'Deleted / Historical', 'Removed / Historical', []),
  mk('del-chem-states', 'States of Matter (Gaseous & Liquid)', 'Chemistry', 'Deleted / Historical', 'Removed / Historical', []),
  mk('del-chem-solid', 'Solid State', 'Chemistry', 'Deleted / Historical', 'Removed / Historical', []),
  mk('del-chem-surface', 'Surface Chemistry', 'Chemistry', 'Deleted / Historical', 'Removed / Historical', []),
  mk('del-chem-sblock', 's-Block Elements', 'Chemistry', 'Deleted / Historical', 'Removed / Historical', []),
  mk('del-chem-hydrogen', 'Hydrogen', 'Chemistry', 'Deleted / Historical', 'Removed / Historical', []),
  mk('del-chem-metal', 'Metallurgy (General Principles)', 'Chemistry', 'Deleted / Historical', 'Removed / Historical', []),
  mk('del-chem-poly', 'Polymers', 'Chemistry', 'Deleted / Historical', 'Removed / Historical', []),
  mk('del-chem-everyday', 'Chemistry in Everyday Life', 'Chemistry', 'Deleted / Historical', 'Removed / Historical', []),
  mk('del-chem-env', 'Environmental Chemistry', 'Chemistry', 'Deleted / Historical', 'Removed / Historical', []),
  mk('del-math-mi', 'Mathematical Induction', 'Mathematics', 'Deleted / Historical', 'Removed / Historical', []),
  mk('del-math-mr', 'Mathematical Reasoning', 'Mathematics', 'Deleted / Historical', 'Removed / Historical', [])
];

export function getExamById(id) {
  return EXAM_CATALOG.find((e) => e.id === id) || EXAM_CATALOG[0];
}

export function getLadderForExam(examId) {
  const ex = getExamById(examId);
  return RANK_LADDERS[ex.track] || RANK_LADDERS.academic;
}

export function getStarterChaptersForExam(examId, subjects = []) {
  if (examId === 'jee-main' || examId === 'jee-adv') return JEE_MAIN_CHAPTERS;
  const subList = subjects.length ? subjects : getExamById(examId).subjects;
  const list = [];
  subList.forEach((subj, si) => {
    list.push(mk(`auto-${si}-1`, `${subj} — Foundations & Core Module 1`, subj, 'Must Complete', 'Current', []));
    list.push(mk(`auto-${si}-2`, `${subj} — High-Yield Module 2`, subj, 'Must Complete', 'Current', []));
    list.push(mk(`auto-${si}-3`, `${subj} — Practice & PYQ Module 3`, subj, 'Next in Line', 'Current', []));
  });
  return list;
}

export function getChapterConcepts(chapterId) {
  return CHAPTER_CONCEPTS[chapterId] || {
    subtopics: ['Core Theory & Definitions', 'Standard Derivations & Concepts', 'Standard Reference / NCERT Points', 'Previous Year Question Patterns'],
    formulas: ['Add your high-yield formulas, rules, or shortcuts for this chapter below.']
  };
}

export function getRotationQueueFromList(chapters, subjectOrder = []) {
  const tiers = ['Must Complete', 'Next in Line', 'If Time Remains', 'Others'];
  const subjects = subjectOrder.length
    ? subjectOrder
    : [...new Set(chapters.filter((c) => c.syllabusStatus === 'Current').map((c) => c.subject))];
  const queue = [];
  for (const tier of tiers) {
    for (const subj of subjects) {
      queue.push(...chapters.filter((c) => c.priority === tier && c.subject === subj && c.syllabusStatus === 'Current'));
    }
  }
  return queue;
}
