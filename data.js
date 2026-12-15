// SOPAN v5 — Full Exam & Subject Database, 8 Cool Leagues, 50 Arranged Store Items, 100 Chapters & 100 AI Pacers

export const CAMPAIGN_START = '2026-11-30';
export const JEE_PACE_SEC_PER_Q = 144;

export const EXAM_CATALOG = [
  { id: 'jee-main', name: 'JEE Main', subjects: ['Physics', 'Chemistry', 'Mathematics'] },
  { id: 'jee-adv', name: 'JEE Advanced', subjects: ['Physics', 'Chemistry', 'Mathematics'] },
  { id: 'neet-ug', name: 'NEET UG', subjects: ['Physics', 'Chemistry', 'Botany', 'Zoology'] },
  { id: 'ca-found', name: 'CA Foundation', subjects: ['Accounting', 'Business Laws', 'Quantitative Aptitude', 'Business Economics'] },
  { id: 'ca-inter', name: 'CA Intermediate', subjects: ['Advanced Accounting', 'Corporate & Other Laws', 'Taxation', 'Cost & Management Accounting', 'Auditing & Ethics', 'Financial & Strategic Management'] },
  { id: 'ca-final', name: 'CA Final', subjects: ['Financial Reporting', 'Advanced Financial Management', 'Advanced Auditing', 'Direct Tax Laws', 'Indirect Tax Laws', 'Integrated Business Solutions'] },
  { id: 'ssc-cgl', name: 'SSC CGL', subjects: ['General Intelligence & Reasoning', 'General Awareness', 'Quantitative Aptitude', 'English Comprehension'] },
  { id: 'ssc-chsl', name: 'SSC CHSL', subjects: ['General Intelligence & Reasoning', 'General Awareness', 'Quantitative Aptitude', 'English Comprehension'] },
  { id: 'ssc-mts', name: 'SSC MTS', subjects: ['Numerical & Mathematical Ability', 'Reasoning Ability', 'General Awareness', 'English Language'] },
  { id: 'ssc-gd', name: 'SSC GD', subjects: ['General Intelligence & Reasoning', 'General Knowledge & Awareness', 'Elementary Mathematics', 'English / Hindi'] },
  { id: 'rrb', name: 'RRB (NTPC / Group D)', subjects: ['Mathematics', 'General Intelligence & Reasoning', 'General Awareness', 'General Science'] },
  { id: 'upsc-cse', name: 'UPSC CSE', subjects: ['GS Paper 1', 'GS Paper 2', 'GS Paper 3', 'GS Paper 4 (Ethics)', 'CSAT', 'Optional Subject'] },
  { id: 'board-12', name: 'Class 12 Board', subjects: ['Physics', 'Chemistry', 'Mathematics', 'Biology', 'English', 'Computer Science'] },
  { id: 'board-10', name: 'Class 10 Board', subjects: ['Mathematics', 'Science', 'Social Science', 'English', 'Hindi / Regional'] },
  { id: 'sem-1', name: 'College 1st Semester', subjects: ['Engineering Mathematics I', 'Engineering Physics', 'Basic Electrical', 'Programming in C'] },
  { id: 'sem-2', name: 'College 2nd Semester', subjects: ['Engineering Mathematics II', 'Engineering Chemistry', 'Data Structures', 'Digital Logic'] },
  { id: 'sem-3', name: 'College 3rd Semester', subjects: ['Discrete Mathematics', 'Computer Organization', 'Object Oriented Programming', 'Signals & Systems'] },
  { id: 'sem-4', name: 'College 4th Semester', subjects: ['Operating Systems', 'Algorithms', 'Database Management', 'Probability & Statistics'] },
  { id: 'sem-5', name: 'College 5th Semester', subjects: ['Computer Networks', 'Software Engineering', 'Theory of Computation', 'Elective I'] },
  { id: 'sem-6', name: 'College 6th Semester', subjects: ['Compiler Design', 'Machine Learning', 'Web Technologies', 'Elective II'] },
  { id: 'sem-7', name: 'College 7th Semester', subjects: ['Cloud Computing', 'Information Security', 'Major Project I', 'Elective III'] },
  { id: 'sem-8', name: 'College 8th Semester', subjects: ['Distributed Systems', 'Major Project II', 'Seminar & Viva'] },
  { id: 'other', name: 'Other (Custom Exam)', subjects: [] }
];

export const MASTER_SUBJECTS = [
  'Physics', 'Chemistry', 'Mathematics', 'Botany', 'Zoology', 'Biology',
  'Accounting', 'Advanced Accounting', 'Business Laws', 'Corporate & Other Laws',
  'Taxation', 'Direct Tax Laws', 'Indirect Tax Laws', 'Cost & Management Accounting',
  'Auditing & Ethics', 'Advanced Auditing', 'Financial Reporting', 'Financial & Strategic Management',
  'Advanced Financial Management', 'Business Economics', 'Integrated Business Solutions',
  'Quantitative Aptitude', 'General Intelligence & Reasoning', 'General Awareness',
  'General Knowledge & Awareness', 'English Comprehension', 'English Language', 'General Science',
  'Elementary Mathematics', 'Numerical & Mathematical Ability', 'Reasoning Ability',
  'GS Paper 1', 'GS Paper 2', 'GS Paper 3', 'GS Paper 4 (Ethics)', 'CSAT', 'Optional Subject',
  'Computer Science', 'Social Science', 'English', 'Hindi', 'Economics', 'Accountancy', 'Business Studies',
  'Data Structures', 'Algorithms', 'Operating Systems', 'Database Management', 'Computer Networks', 'Machine Learning'
];

export const PIPELINE_STEPS = [
  { idx: 0, short: 'Read PYQs', title: '1. Read PYQs', desc: 'Scan 5–10 recent PYQs to map the exact question patterns.' },
  { idx: 1, short: 'Formulas', title: '2. Formula Sheet & Summary', desc: 'Build your concise formula sheet and read the chapter theme.' },
  { idx: 2, short: 'Lecture', title: '3. Watch Lecture', desc: 'Speed-aware Watch Pulse (+15 Elo every 2m, 50% & 100% chests).' },
  { idx: 3, short: 'Practice', title: '4. Question Practice', desc: 'Timed PYQs with score-based Elo, Flow Combo & negative-bleed tracking.' },
  { idx: 4, short: 'Analyse', title: '5. Analyse Q & A', desc: 'Inspect accuracy, solving speed vs exam pace, and mark bleed.' },
  { idx: 5, short: 'Error Log', title: '6. Error Notebook Log', desc: 'Log and resolve mistakes. Completing this or Step 7 finishes the chapter.' },
  { idx: 6, short: 'Revision', title: '7. Schedule Revision Date', desc: 'Auto-calculated spaced revision date based on days left & your stats.' }
];

export const SUBJECT_ORDERS = [
  'Chem → Phy → Math', 'Phy → Chem → Math', 'Chem → Math → Phy',
  'Phy → Math → Chem', 'Math → Chem → Phy', 'Math → Phy → Chem'
];

export const MISTAKE_REASONS = [
  'Concept gap', 'Forgotten formula', 'Calculation error',
  'Misread question', 'Silly mistake', 'Time pressure', 'Guessing'
];

export const MARKING_SCHEMES = {
  'jee_main': { id: 'jee_main', label: 'JEE Main / NEET (+4 / -1 / 0)', correct: 4, incorrect: -1 },
  'jee_adv_4': { id: 'jee_adv_4', label: 'JEE Advanced (+4 / -2 / 0)', correct: 4, incorrect: -2 },
  'jee_adv_3': { id: 'jee_adv_3', label: 'JEE Advanced (+3 / -1 / 0)', correct: 3, incorrect: -1 },
  'ssc_cgl': { id: 'ssc_cgl', label: 'SSC / RRB (+2 / -0.5 / 0)', correct: 2, incorrect: -0.5 },
  'custom': { id: 'custom', label: 'Custom Marking Scheme', correct: 4, incorrect: -1 }
};

// 8 Cool Visual Leagues
export const LEAGUES = [
  { name: 'Iron Initiate', minElo: 0, crest: '🛡️' },
  { name: 'Steel Vanguard', minElo: 1200, crest: '⚔️' },
  { name: 'Shadow Tactician', minElo: 1500, crest: '🗡️' },
  { name: 'Obsidian Sentinel', minElo: 1850, crest: '🦅' },
  { name: 'Phantom Striker', minElo: 2250, crest: '⚡' },
  { name: 'Apex Sovereign', minElo: 2700, crest: '👑' },
  { name: 'Eclipse Overlord', minElo: 3200, crest: '🌑' },
  { name: 'Immortal Grandmaster', minElo: 3800, crest: '🏆' }
];

// 50 Arranged Store Items across 6 Categories (Sorted Free -> Elite)
export const STORE_CATEGORIES = ['Avatars', 'Banners', 'Frames', 'Titles', 'Sound Packs', 'Boosters'];

export const STORE_ITEMS = [
  // 1. AVATARS (10)
  { id: 'av-1', cat: 'Avatars', val: '⚡', name: 'Volt Core', price: 0, tier: 'Free' },
  { id: 'av-2', cat: 'Avatars', val: '🎯', name: 'Bullseye', price: 60, tier: 'Cheap' },
  { id: 'av-3', cat: 'Avatars', val: '⚛️', name: 'Quantum Atom', price: 100, tier: 'Cheap' },
  { id: 'av-4', cat: 'Avatars', val: '🧠', name: 'Neural Node', price: 160, tier: 'Mid' },
  { id: 'av-5', cat: 'Avatars', val: '🦅', name: 'Night Hawk', price: 240, tier: 'Mid' },
  { id: 'av-6', cat: 'Avatars', val: '⚔️', name: 'Dual Blades', price: 350, tier: 'Mid' },
  { id: 'av-7', cat: 'Avatars', val: '🐺', name: 'Lone Wolf', price: 500, tier: 'Premium' },
  { id: 'av-8', cat: 'Avatars', val: '👑', name: 'Sovereign Crown', price: 750, tier: 'Premium' },
  { id: 'av-9', cat: 'Avatars', val: '🐉', name: 'Obsidian Dragon', price: 1200, tier: 'Elite' },
  { id: 'av-10', cat: 'Avatars', val: '💀', name: 'Reaper Crest', price: 1800, tier: 'Elite' },

  // 2. BANNERS (10)
  { id: 'bn-1', cat: 'Banners', val: 'Obsidian Grid', name: 'Obsidian Grid', price: 0, tier: 'Free' },
  { id: 'bn-2', cat: 'Banners', val: 'Carbon Mesh', name: 'Carbon Mesh', price: 80, tier: 'Cheap' },
  { id: 'bn-3', cat: 'Banners', val: 'Emerald Circuit', name: 'Emerald Circuit', price: 140, tier: 'Cheap' },
  { id: 'bn-4', cat: 'Banners', val: 'Stealth Radar', name: 'Stealth Radar', price: 220, tier: 'Mid' },
  { id: 'bn-5', cat: 'Banners', val: 'Matrix Rain', name: 'Matrix Rain', price: 320, tier: 'Mid' },
  { id: 'bn-6', cat: 'Banners', val: 'Tactical HUD', name: 'Tactical HUD', price: 450, tier: 'Mid' },
  { id: 'bn-7', cat: 'Banners', val: 'Shadow Horizon', name: 'Shadow Horizon', price: 650, tier: 'Premium' },
  { id: 'bn-8', cat: 'Banners', val: 'Apex Monolith', name: 'Apex Monolith', price: 950, tier: 'Premium' },
  { id: 'bn-9', cat: 'Banners', val: 'Eclipse Core', name: 'Eclipse Core', price: 1400, tier: 'Elite' },
  { id: 'bn-10', cat: 'Banners', val: 'Immortal Hall', name: 'Immortal Hall', price: 2200, tier: 'Elite' },

  // 3. FRAMES (8)
  { id: 'fr-1', cat: 'Frames', val: 'Standard Ring', name: 'Standard Ring', price: 0, tier: 'Free' },
  { id: 'fr-2', cat: 'Frames', val: 'Dashed Tactical', name: 'Dashed Tactical', price: 90, tier: 'Cheap' },
  { id: 'fr-3', cat: 'Frames', val: 'Double Emerald', name: 'Double Emerald', price: 180, tier: 'Mid' },
  { id: 'fr-4', cat: 'Frames', val: 'Hex Shield', name: 'Hex Shield', price: 300, tier: 'Mid' },
  { id: 'fr-5', cat: 'Frames', val: 'Vanguard Edge', name: 'Vanguard Edge', price: 500, tier: 'Premium' },
  { id: 'fr-6', cat: 'Frames', val: 'Sentinel Halo', name: 'Sentinel Halo', price: 800, tier: 'Premium' },
  { id: 'fr-7', cat: 'Frames', val: 'Overlord Seal', name: 'Overlord Seal', price: 1300, tier: 'Elite' },
  { id: 'fr-8', cat: 'Frames', val: 'Grandmaster Aura', name: 'Grandmaster Aura', price: 2000, tier: 'Elite' },

  // 4. TITLES (10)
  { id: 'tl-1', cat: 'Titles', val: 'Initiate', name: 'Initiate', price: 0, tier: 'Free' },
  { id: 'tl-2', cat: 'Titles', val: 'Night Owl', name: 'Night Owl', price: 75, tier: 'Cheap' },
  { id: 'tl-3', cat: 'Titles', val: 'PYQ Hunter', name: 'PYQ Hunter', price: 150, tier: 'Cheap' },
  { id: 'tl-4', cat: 'Titles', val: 'Zero Bleed', name: 'Zero Bleed', price: 250, tier: 'Mid' },
  { id: 'tl-5', cat: 'Titles', val: 'Speed Demon', name: 'Speed Demon', price: 380, tier: 'Mid' },
  { id: 'tl-6', cat: 'Titles', val: 'Accuracy Sniper', name: 'Accuracy Sniper', price: 550, tier: 'Premium' },
  { id: 'tl-7', cat: 'Titles', val: 'Relentless', name: 'Relentless', price: 850, tier: 'Premium' },
  { id: 'tl-8', cat: 'Titles', val: 'Rank Breaker', name: 'Rank Breaker', price: 1250, tier: 'Elite' },
  { id: 'tl-9', cat: 'Titles', val: 'AIR Contender', name: 'AIR Contender', price: 1750, tier: 'Elite' },
  { id: 'tl-10', cat: 'Titles', val: 'Untouchable', name: 'Untouchable', price: 2500, tier: 'Elite' },

  // 5. SOUND PACKS (6)
  { id: 'sd-1', cat: 'Sound Packs', val: 'Classic Chime', name: 'Classic Chime', price: 0, tier: 'Free' },
  { id: 'sd-2', cat: 'Sound Packs', val: 'Tactical Click', name: 'Tactical Click', price: 120, tier: 'Cheap' },
  { id: 'sd-3', cat: 'Sound Packs', val: 'Chess Clock', name: 'Chess Clock', price: 260, tier: 'Mid' },
  { id: 'sd-4', cat: 'Sound Packs', val: 'Synth Pulse', name: 'Synth Pulse', price: 450, tier: 'Mid' },
  { id: 'sd-5', cat: 'Sound Packs', val: 'Apex Chord', name: 'Apex Chord', price: 750, tier: 'Premium' },
  { id: 'sd-6', cat: 'Sound Packs', val: 'Grandmaster Bell', name: 'Grandmaster Bell', price: 1200, tier: 'Elite' },

  // 6. BOOSTERS (6)
  { id: 'bs-1', cat: 'Boosters', val: 'shield-1', name: 'Streak Shield (x1)', price: 200, tier: 'Utility' },
  { id: 'bs-2', cat: 'Boosters', val: 'shield-2', name: 'Streak Shield Pack (x2)', price: 360, tier: 'Utility' },
  { id: 'bs-3', cat: 'Boosters', val: 'shield-3', name: 'Fortress Pack (x3 Shields)', price: 500, tier: 'Utility' },
  { id: 'bs-4', cat: 'Boosters', val: 'bounty-reroll', name: 'Bounty Refresh Token', price: 100, tier: 'Utility' },
  { id: 'bs-5', cat: 'Boosters', val: 'coin-2x', name: '2x Coin Surge (Next Session)', price: 300, tier: 'Utility' },
  { id: 'bs-6', cat: 'Boosters', val: 'shield-max', name: 'Full Shield Refill (5/5)', price: 750, tier: 'Utility' }
];

const mk = (id, name, subject, priority) => ({ id, name, subject, priority });

export const SYLLABUS_CHAPTERS = [
  // PRIORITY 1 (20)
  mk('p1-phy-units', 'Units and Measurements', 'Physics', 'Priority 1'),
  mk('p1-phy-current', 'Current Electricity', 'Physics', 'Priority 1'),
  mk('p1-phy-dual', 'Dual Nature of Radiation and Matter', 'Physics', 'Priority 1'),
  mk('p1-phy-atoms', 'Atoms', 'Physics', 'Priority 1'),
  mk('p1-phy-nuclei', 'Nuclei', 'Physics', 'Priority 1'),
  mk('p1-phy-semi', 'Semiconductor Electronics', 'Physics', 'Priority 1'),
  mk('p1-phy-ktg', 'Kinetic Theory (KTG)', 'Physics', 'Priority 1'),
  mk('p1-phy-mathtools', 'Mathematical Tools', 'Physics', 'Priority 1'),
  mk('p1-chem-periodic', 'Periodic Table & Periodicity', 'Chemistry', 'Priority 1'),
  mk('p1-chem-atomic', 'Atomic Structure', 'Chemistry', 'Priority 1'),
  mk('p1-chem-bonding', 'Chemical Bonding', 'Chemistry', 'Priority 1'),
  mk('p1-chem-coord', 'Coordination Compounds', 'Chemistry', 'Priority 1'),
  mk('p1-chem-kinetics', 'Chemical Kinetics', 'Chemistry', 'Priority 1'),
  mk('p1-chem-solutions', 'Solutions', 'Chemistry', 'Priority 1'),
  mk('p1-math-matrices', 'Matrices', 'Mathematics', 'Priority 1'),
  mk('p1-math-det', 'Determinants', 'Mathematics', 'Priority 1'),
  mk('p1-math-vectors', 'Vector Algebra', 'Mathematics', 'Priority 1'),
  mk('p1-math-3d', 'Three Dimensional Geometry', 'Mathematics', 'Priority 1'),
  mk('p1-math-stats', 'Statistics', 'Mathematics', 'Priority 1'),
  mk('p1-math-basic', 'Basic Mathematics', 'Mathematics', 'Priority 1'),

  // PRIORITY 2 (21)
  mk('p2-phy-1d', 'Motion in a Straight Line', 'Physics', 'Priority 2'),
  mk('p2-phy-2d', 'Motion in a Plane', 'Physics', 'Priority 2'),
  mk('p2-phy-nlm', 'Laws of Motion', 'Physics', 'Priority 2'),
  mk('p2-phy-circ', 'Circular Motion', 'Physics', 'Priority 2'),
  mk('p2-phy-wpe', 'Work, Energy and Power', 'Physics', 'Priority 2'),
  mk('p2-phy-thermo', 'Thermodynamics', 'Physics', 'Priority 2'),
  mk('p2-phy-efield', 'Electric Charges and Fields', 'Physics', 'Priority 2'),
  mk('p2-phy-epot', 'Electrostatic Potential', 'Physics', 'Priority 2'),
  mk('p2-phy-cap', 'Capacitance', 'Physics', 'Priority 2'),
  mk('p2-phy-mag', 'Moving Charges and Magnetism', 'Physics', 'Priority 2'),
  mk('p2-phy-ray', 'Ray Optics', 'Physics', 'Priority 2'),
  mk('p2-chem-mole', 'Mole Concept', 'Chemistry', 'Priority 2'),
  mk('p2-chem-redox', 'Redox Reactions', 'Chemistry', 'Priority 2'),
  mk('p2-chem-thermo', 'Chemical Thermodynamics', 'Chemistry', 'Priority 2'),
  mk('p2-chem-electro', 'Electrochemistry', 'Chemistry', 'Priority 2'),
  mk('p2-chem-df', 'd- and f-Block Elements', 'Chemistry', 'Priority 2'),
  mk('p2-math-seq', 'Sequence and Series', 'Mathematics', 'Priority 2'),
  mk('p2-math-lcd', 'Limit, Continuity & Differentiability', 'Mathematics', 'Priority 2'),
  mk('p2-math-mod', 'Method of Differentiation', 'Mathematics', 'Priority 2'),
  mk('p2-math-binom', 'Binomial Theorem', 'Mathematics', 'Priority 2'),
  mk('p2-math-prob', 'Probability', 'Mathematics', 'Priority 2'),

  // PRIORITY 3 (14)
  mk('p3-phy-grav', 'Gravitation', 'Physics', 'Priority 3'),
  mk('p3-phy-emi', 'Electromagnetic Induction (EMI)', 'Physics', 'Priority 3'),
  mk('p3-phy-ac', 'Alternating Current (AC)', 'Physics', 'Priority 3'),
  mk('p3-phy-emw', 'Electromagnetic Waves', 'Physics', 'Priority 3'),
  mk('p3-chem-iupac', 'IUPAC Nomenclature', 'Chemistry', 'Priority 3'),
  mk('p3-chem-goc', 'General Organic Chemistry (GOC)', 'Chemistry', 'Priority 3'),
  mk('p3-chem-iso', 'Isomerism', 'Chemistry', 'Priority 3'),
  mk('p3-chem-hydro', 'Hydrocarbon', 'Chemistry', 'Priority 3'),
  mk('p3-math-lines', 'Straight Lines', 'Mathematics', 'Priority 3'),
  mk('p3-math-parabola', 'Parabola', 'Mathematics', 'Priority 3'),
  mk('p3-math-ellipse', 'Ellipse', 'Mathematics', 'Priority 3'),
  mk('p3-math-hyperbola', 'Hyperbola', 'Mathematics', 'Priority 3'),
  mk('p3-math-func', 'Functions', 'Mathematics', 'Priority 3'),
  mk('p3-math-diffeq', 'Differential Equation', 'Mathematics', 'Priority 3'),

  // OTHERS (31)
  mk('ot-phy-com', 'Centre of Mass & System of Particles', 'Physics', 'Others'),
  mk('ot-phy-rot', 'Rotational Motion', 'Physics', 'Others'),
  mk('ot-phy-solids', 'Mechanical Properties of Solids', 'Physics', 'Others'),
  mk('ot-phy-fluids', 'Mechanical Properties of Fluids', 'Physics', 'Others'),
  mk('ot-phy-thermal', 'Thermal Properties of Matter', 'Physics', 'Others'),
  mk('ot-phy-shm', 'Oscillations (SHM)', 'Physics', 'Others'),
  mk('ot-phy-waves', 'Waves', 'Physics', 'Others'),
  mk('ot-phy-magmat', 'Magnetism and Matter', 'Physics', 'Others'),
  mk('ot-phy-waveopt', 'Wave Optics', 'Physics', 'Others'),
  mk('ot-phy-exp', 'Experimental Skills', 'Physics', 'Others'),
  mk('ot-chem-chemeq', 'Chemical Equilibrium', 'Chemistry', 'Others'),
  mk('ot-chem-ioniceq', 'Ionic Equilibrium', 'Chemistry', 'Others'),
  mk('ot-chem-pblock', 'p-Block Elements', 'Chemistry', 'Others'),
  mk('ot-chem-purif', 'Purification of Organic Compounds', 'Chemistry', 'Others'),
  mk('ot-chem-halo', 'Haloalkanes and Haloarenes', 'Chemistry', 'Others'),
  mk('ot-chem-alc', 'Alcohols, Phenols and Ethers', 'Chemistry', 'Others'),
  mk('ot-chem-ald', 'Aldehydes, Ketones & Carboxylic Acids', 'Chemistry', 'Others'),
  mk('ot-chem-amines', 'Amines', 'Chemistry', 'Others'),
  mk('ot-chem-bio', 'Biomolecules', 'Chemistry', 'Others'),
  mk('ot-chem-salt', 'Salt Analysis & Practical Chemistry', 'Chemistry', 'Others'),
  mk('ot-math-sets', 'Sets & Relations', 'Mathematics', 'Others'),
  mk('ot-math-quad', 'Quadratic Equations', 'Mathematics', 'Others'),
  mk('ot-math-complex', 'Complex Number', 'Mathematics', 'Others'),
  mk('ot-math-pnc', 'Permutations and Combinations', 'Mathematics', 'Others'),
  mk('ot-math-trig', 'Trigonometric Functions', 'Mathematics', 'Others'),
  mk('ot-math-itf', 'Inverse Trigonometric Functions', 'Mathematics', 'Others'),
  mk('ot-math-circles', 'Circles', 'Mathematics', 'Others'),
  mk('ot-math-aod', 'Application of Derivatives', 'Mathematics', 'Others'),
  mk('ot-math-indef', 'Indefinite Integration', 'Mathematics', 'Others'),
  mk('ot-math-def', 'Definite Integration', 'Mathematics', 'Others'),
  mk('ot-math-area', 'Application of Integrals', 'Mathematics', 'Others'),

  // JEE MAIN DELETED (14)
  mk('del-phy-comm', 'Communication Systems', 'Physics', 'JEE Main Deleted'),
  mk('del-chem-states', 'States of Matter', 'Chemistry', 'JEE Main Deleted'),
  mk('del-chem-solid', 'The Solid State', 'Chemistry', 'JEE Main Deleted'),
  mk('del-chem-surface', 'Surface Chemistry', 'Chemistry', 'JEE Main Deleted'),
  mk('del-chem-sblock', 's-Block Elements', 'Chemistry', 'JEE Main Deleted'),
  mk('del-chem-hydrogen', 'Hydrogen', 'Chemistry', 'JEE Main Deleted'),
  mk('del-chem-metal', 'Metallurgy', 'Chemistry', 'JEE Main Deleted'),
  mk('del-chem-poly', 'Polymers', 'Chemistry', 'JEE Main Deleted'),
  mk('del-chem-everyday', 'Chemistry in Everyday Life', 'Chemistry', 'JEE Main Deleted'),
  mk('del-chem-env', 'Environmental Chemistry', 'Chemistry', 'JEE Main Deleted'),
  mk('del-math-sot', 'Solution of Triangle', 'Mathematics', 'JEE Main Deleted'),
  mk('del-math-trigeq', 'Trigonometric Equation', 'Mathematics', 'JEE Main Deleted'),
  mk('del-math-mi', 'Mathematical Induction', 'Mathematics', 'JEE Main Deleted'),
  mk('del-math-mr', 'Mathematical Reasoning', 'Mathematics', 'JEE Main Deleted')
];

// Full P -> C -> M Rotation across Priority 1 -> Priority 2 -> Priority 3 -> Others
export function getPcmRotationQueue() {
  const tiers = ['Priority 1', 'Priority 2', 'Priority 3', 'Others'];
  const queue = [];
  for (const tier of tiers) {
    const P = SYLLABUS_CHAPTERS.filter((c) => c.priority === tier && c.subject === 'Physics');
    const C = SYLLABUS_CHAPTERS.filter((c) => c.priority === tier && c.subject === 'Chemistry');
    const M = SYLLABUS_CHAPTERS.filter((c) => c.priority === tier && c.subject === 'Mathematics');
    const maxLen = Math.max(P.length, C.length, M.length);
    for (let i = 0; i < maxLen; i++) {
      if (P[i]) queue.push(P[i]);
      if (C[i]) queue.push(C[i]);
      if (M[i]) queue.push(M[i]);
    }
  }
  return queue;
}

const BOT_FIRST = ['Aarav','Vihaan','Aditya','Rohan','Kabir','Arjun','Siddharth','Pranav','Dev','Ishaan','Ananya','Diya','Kavya','Riya','Sneha','Tanvi','Meera','Priya','Neha','Aisha','Karan','Yash','Harsh','Nikhil','Ritvik','Saurabh','Manav','Aryan','Kunal','Varun','Shreya','Nandini','Aditi','Pooja','Kritika','Sanya','Avni','Tanya','Simran','Manya'];
const BOT_LAST = ['_AIR','_27','_Pro','_X','_Zero','_Rank','_Ace','_Max','_Core','_Zen'];
const BOT_EXAMS = ['JEE Main', 'JEE Main', 'JEE Main', 'NEET UG', 'JEE Advanced', 'SSC CGL', 'CA Foundation', 'UPSC CSE'];
const STATES = [
  { state: 'Tripura', districts: ['North Tripura', 'West Tripura', 'Gomati', 'Unakoti'] },
  { state: 'Rajasthan', districts: ['Kota', 'Jaipur', 'Udaipur', 'Jodhpur'] },
  { state: 'Maharashtra', districts: ['Pune', 'Mumbai', 'Nagpur', 'Nashik'] },
  { state: 'Delhi', districts: ['South Delhi', 'Dwarka', 'Rohini', 'East Delhi'] },
  { state: 'Uttar Pradesh', districts: ['Lucknow', 'Noida', 'Kanpur', 'Varanasi'] },
  { state: 'West Bengal', districts: ['Kolkata', 'Siliguri', 'Howrah', 'Durgapur'] },
  { state: 'Karnataka', districts: ['Bengaluru', 'Mysuru', 'Mangaluru', 'Hubballi'] },
  { state: 'Telangana', districts: ['Hyderabad', 'Warangal', 'Nizamabad', 'Karimnagar'] }
];

export function generateAiPacers(userExamName = 'JEE Main') {
  const startMs = new Date(`${CAMPAIGN_START}T00:00:00`).getTime();
  const daysElapsed = Math.max(0.5, (Date.now() - startMs) / 86400000);
  const bots = [];
  for (let i = 0; i < 100; i++) {
    const seed = (i + 1) * 1.61803398875;
    const fname = BOT_FIRST[i % BOT_FIRST.length];
    const suffix = BOT_LAST[(i * 3) % BOT_LAST.length];
    const stObj = STATES[i % STATES.length];
    const dist = stObj.districts[(i * 7) % stObj.districts.length];
    // 60% share user's exam so their exam bracket is crowded, 40% across other exams for Overall diversity
    const exam = i % 5 < 3 ? userExamName : BOT_EXAMS[i % BOT_EXAMS.length];

    const tierFactor = i / 99;
    const baseElo = 920 + Math.round(tierFactor * 1450);
    const dailyEloRate = 18 + (tierFactor * 44) + ((Math.sin(seed * 5) + 1) * 4);
    const wave = Math.sin(daysElapsed * 0.7 + seed) * 14;
    const elo = Math.round(baseElo + (dailyEloRate * daysElapsed) + (Math.log1p(daysElapsed) * 18) + wave);

    const dailyHrs = 2.0 + (tierFactor * 5.4) + (Math.cos(seed * 3) * 0.4);
    const studySec = Math.round((dailyHrs * daysElapsed + (i % 5) * 0.35) * 3600);

    bots.push({
      id: `pacer-${i + 1}`,
      name: `${fname}${suffix}${i >= 40 ? (i % 9) + 1 : ''}`,
      exam,
      state: stObj.state,
      district: dist,
      elo,
      studySec,
      isBot: true
    });
  }
  return bots;
}
