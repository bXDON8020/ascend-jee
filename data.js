// ASCEND v4 — 100-Chapter Syllabus, 7-Step Pipeline, 100 Mathematical AI Pacers, and Aesthetic Store

export const CAMPAIGN_START = '2026-11-30';
export const CAMPAIGN_END = '2027-01-13';
export const JEE_PACE_SEC_PER_Q = 144; // ~2:24/Q

export const PIPELINE_STEPS = [
  { idx: 0, short: 'Read PYQs', title: '1. Read PYQs', desc: 'Scan 5–10 recent JEE Main PYQs to see what is actually asked.' },
  { idx: 1, short: 'Formulas', title: '2. Formula Sheet & Summary', desc: 'Build your concise formula sheet and read the chapter theme/summary.' },
  { idx: 2, short: 'Lecture', title: '3. Watch Lecture', desc: 'Watch with speed-aware Watch Pulse (+XP every 2 min, 50% & 100% chests).' },
  { idx: 3, short: 'Practice', title: '4. Question Practice', desc: 'Solve timed PYQs and practice sets with Flow Combo & negative-bleed tracking.' },
  { idx: 4, short: 'Analyse', title: '5. Analyse Q & A', desc: 'Review your post-session accuracy, speed vs JEE pace, and mark bleed.' },
  { idx: 5, short: 'Error Log', title: '6. Error Notebook Log', desc: 'Log and resolve mistakes. Completing this or Step 7 finishes the chapter.' },
  { idx: 6, short: 'Revision', title: '7. Schedule Revision Date', desc: 'Auto-calculated spaced revision date based on days left & your stats.' }
];

export const SUBJECT_ORDERS = [
  'Chem → Phy → Math',
  'Phy → Chem → Math',
  'Chem → Math → Phy',
  'Phy → Math → Chem',
  'Math → Chem → Phy',
  'Math → Phy → Chem'
];

export const MISTAKE_REASONS = [
  'Concept gap', 'Forgotten formula', 'Calculation error',
  'Misread question', 'Silly mistake', 'Time pressure', 'Guessing'
];

export const MARKING_SCHEMES = {
  'jee_main': { id: 'jee_main', label: 'JEE Main (+4 / -1 / 0)', correct: 4, incorrect: -1 },
  'jee_adv_4': { id: 'jee_adv_4', label: 'JEE Advanced (+4 / -2 / 0)', correct: 4, incorrect: -2 },
  'jee_adv_3': { id: 'jee_adv_3', label: 'JEE Advanced (+3 / -1 / 0)', correct: 3, incorrect: -1 },
  'custom': { id: 'custom', label: 'Custom Marking Scheme', correct: 4, incorrect: -1 }
};

export const LEAGUES = [
  { name: 'Bronze Circuit', minElo: 0, color: '#cd7f32' },
  { name: 'Silver Vanguard', minElo: 1200, color: '#cbd5e1' },
  { name: 'Gold Tactician', minElo: 1550, color: '#ffb800' },
  { name: 'Platinum Apex', minElo: 2000, color: '#00e5ff' },
  { name: 'Obsidian Titan', minElo: 2600, color: '#a855f7' },
  { name: 'Grandmaster', minElo: 3400, color: '#10f5a0' }
];

export const STORE_ITEMS = [
  // Themes
  { id: 'theme-cyber', type: 'theme', val: 'cyber', name: 'Cyber Cyan', price: 0, tier: 'Free', swatch: 'linear-gradient(135deg,#00e5ff,#10f5a0)', desc: 'Default obsidian & electric cyan.' },
  { id: 'theme-matrix', type: 'theme', val: 'matrix', name: 'Emerald Matrix', price: 150, tier: 'Cheap', swatch: 'linear-gradient(135deg,#10f5a0,#00b4d8)', desc: 'Crisp emerald terminal glow.' },
  { id: 'theme-solar', type: 'theme', val: 'solar', name: 'Solar Obsidian', price: 300, tier: 'Mid', swatch: 'linear-gradient(135deg,#ffb800,#ff6b35)', desc: 'High-contrast molten gold & amber.' },
  { id: 'theme-phantom', type: 'theme', val: 'phantom', name: 'Violet Phantom', price: 650, tier: 'Premium', swatch: 'linear-gradient(135deg,#a855f7,#ec4899)', desc: 'Deep ultraviolet focus aura.' },
  { id: 'theme-crimson', type: 'theme', val: 'crimson', name: 'Crimson Apex', price: 1200, tier: 'Elite', swatch: 'linear-gradient(135deg,#ff4d6d,#ff9f1c)', desc: 'Championship red & gold.' },
  // Avatars
  { id: 'avatar-bolt', type: 'avatar', val: '⚡', name: 'Volt Emblem', price: 0, tier: 'Free', swatch: '#131d33', desc: 'Clean starter emblem.' },
  { id: 'avatar-atom', type: 'avatar', val: '⚛️', name: 'Quantum Core', price: 100, tier: 'Cheap', swatch: '#131d33', desc: 'Physics precision badge.' },
  { id: 'avatar-crown', type: 'avatar', val: '👑', name: 'Apex Crown', price: 500, tier: 'Premium', swatch: '#1c1917', desc: 'Reserved for top bracket.' },
  { id: 'avatar-dragon', type: 'avatar', val: '🐉', name: 'Obsidian Dragon', price: 1500, tier: 'Elite', swatch: '#1e1b4b', desc: 'Rare prestige avatar.' },
  // Titles
  { id: 'title-aspirant', type: 'title', val: 'Aspirant', price: 0, tier: 'Free', swatch: '#0f172a', desc: 'Standard rank title.' },
  { id: 'title-sniper', type: 'title', val: 'Accuracy Sniper', price: 250, tier: 'Mid', swatch: '#0f172a', desc: 'Zero-bleed specialist.' },
  { id: 'title-relentless', type: 'title', val: 'Relentless', price: 800, tier: 'Premium', swatch: '#0f172a', desc: 'Unbroken streak identity.' },
  { id: 'title-titan', type: 'title', val: 'AIR Contender', price: 2000, tier: 'Elite', swatch: '#0f172a', desc: 'Ultimate prestige title.' },
  // Consumables
  { id: 'item-shield', type: 'shield', val: 1, name: 'Streak Shield', price: 200, tier: 'Utility', swatch: 'linear-gradient(135deg,#1e293b,#334155)', desc: 'Protects your streak on a missed day.' }
];

const mk = (id, name, subject, priority) => ({ id, name, subject, priority });

// Exact 100-Chapter Syllabus Structure (Priority 1, Priority 2, Priority 3, Others, JEE Main Deleted)
export const SYLLABUS_CHAPTERS = [
  // === PRIORITY 1 (20) ===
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

  // === PRIORITY 2 (21) ===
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

  // === PRIORITY 3 (14) ===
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

  // === OTHERS (31) ===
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

  // === JEE MAIN DELETED (14) ===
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

// Interleaved P -> C -> M Rotation inside each Priority Tier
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

// 100 Mathematical AI Pacers (Deterministic daily growth curve, subtle non-linear variance)
const BOT_FIRST = ['Aarav','Vihaan','Aditya','Rohan','Kabir','Arjun','Siddharth','Pranav','Dev','Ishaan','Ananya','Diya','Kavya','Riya','Sneha','Tanvi','Meera','Priya','Neha','Aisha','Karan','Yash','Harsh','Nikhil','Ritvik','Saurabh','Manav','Aryan','Kunal','Varun','Shreya','Nandini','Aditi','Pooja','Kritika','Sanya','Avni','Tanya','Simran','Manya'];
const BOT_LAST = ['_JEE','_AIR','_27','_IIT','_Phy','_Chem','_Math','_Pro','_X','_Zero'];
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

export function generateAiPacers(userExam = 'JEE Main 2027') {
  const startMs = new Date(`${CAMPAIGN_START}T00:00:00`).getTime();
  const daysElapsed = Math.max(0.5, (Date.now() - startMs) / 86400000);
  const bots = [];
  for (let i = 0; i < 100; i++) {
    const seed = (i + 1) * 1.61803398875;
    const fname = BOT_FIRST[i % BOT_FIRST.length];
    const suffix = BOT_LAST[(i * 3) % BOT_LAST.length];
    const stObj = STATES[i % STATES.length];
    const dist = stObj.districts[(i * 7) % stObj.districts.length];

    // Mathematical growth: Elo = base + dailyRate * t + log-acceleration + subtle daily oscillation
    const tierFactor = (i / 99); // 0..1 spread
    const baseElo = 920 + Math.round(tierFactor * 950);
    const dailyEloRate = 18 + (tierFactor * 42) + ((Math.sin(seed * 5) + 1) * 4);
    const wave = Math.sin(daysElapsed * 0.7 + seed) * 14;
    const elo = Math.round(baseElo + (dailyEloRate * daysElapsed) + (Math.log1p(daysElapsed) * 18) + wave);

    // Mathematical study hours: consistent daily accumulation (2.2h to 7.8h/day)
    const dailyHrs = 2.1 + (tierFactor * 5.2) + (Math.cos(seed * 3) * 0.4);
    const studySec = Math.round((dailyHrs * daysElapsed + (i % 5) * 0.35) * 3600);

    bots.push({
      id: `pacer-${i + 1}`,
      name: `${fname}${suffix}${i >= 40 ? (i % 9) + 1 : ''}`,
      exam: userExam,
      state: stObj.state,
      district: dist,
      elo,
      studySec,
      isBot: true
    });
  }
  return bots;
}
