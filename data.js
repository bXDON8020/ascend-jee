// ASCEND Syllabus & Domain Constants
// Preserves all original priority entries in exact order + verified JEE Main Others + separate Deleted/Historical.

export const CAMPAIGN_START = '2026-11-30';
export const CAMPAIGN_END = '2027-01-13';

export const EXERCISE_SOURCES = [
  'JEE Main Level Questions',
  'Module — JEE Main PYQ Questions',
  'PYQ Book — JEE Main Questions'
];

export const BOSS_TYPES = [
  'Chapter Boss',
  'Advanced Boss',
  'Master Boss',
  'Mixed Challenge',
  'Personal Best Challenge'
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

export const MARKING_SCHEMES = {
  'jee_main_2025': {
    id: 'jee_main_2025',
    label: 'JEE Main (+4 / -1 / 0) — Standard Official',
    correct: 4,
    incorrect: -1,
    unattempted: 0,
    note: 'Applies to JEE Main Section A MCQs & Section B Numericals (current NTA pattern).'
  },
  'jee_adv_mcq_partial': {
    id: 'jee_adv_mcq_partial',
    label: 'JEE Advanced (+4 / -2 / 0) — Multiple-Correct / Standard',
    correct: 4,
    incorrect: -2,
    unattempted: 0,
    note: 'Representative JEE Advanced negative marking; verify exact paper year scheme for partial marks.'
  },
  'jee_adv_single': {
    id: 'jee_adv_single',
    label: 'JEE Advanced (+3 / -1 / 0) — Single-Correct',
    correct: 3,
    incorrect: -1,
    unattempted: 0,
    note: 'Applies to single-correct JEE Advanced questions in standard papers.'
  },
  'custom': {
    id: 'custom',
    label: 'Custom Marking Scheme',
    correct: 4,
    incorrect: -1,
    unattempted: 0,
    note: 'Enter custom positive and negative marks per question.'
  }
};

export const RANKS = [
  { name: 'Initiate', minXp: 0, frame: 'Slate Ring' },
  { name: 'Contender', minXp: 150, frame: 'Bronze Crest' },
  { name: 'Tactician', minXp: 400, frame: 'Cobalt Edge' },
  { name: 'Vanguard', minXp: 800, frame: 'Emerald Shield' },
  { name: 'Strategist', minXp: 1350, frame: 'Gold Laurel' },
  { name: 'Apex', minXp: 2100, frame: 'Violet Prism' },
  { name: 'Ascendant', minXp: 3100, frame: 'Obsidian Crown' },
  { name: 'JEE Main Titan', minXp: 4500, frame: 'Solar Halo' }
];

export const ACCENT_THEMES = [
  { id: 'emerald', name: 'Emerald Pulse', minXp: 0, swatch: '#3dd598' },
  { id: 'cobalt', name: 'Cobalt Precision', minXp: 250, swatch: '#5b9dff' },
  { id: 'amber', name: 'Solar Amber', minXp: 700, swatch: '#f5b942' },
  { id: 'violet', name: 'Ultraviolet Focus', minXp: 1400, swatch: '#a78bfa' },
  { id: 'crimson', name: 'Crimson Peak', minXp: 2400, swatch: '#fb7185' }
];

const mk = (id, name, subject, priority, syllabusStatus, prereq = []) => ({
  id, name, subject, priority, syllabusStatus, prereq
});

// Exact original list preserved + verified JEE Main current Others + separate Deleted/Historical
export const SYLLABUS_CHAPTERS = [
  // === PHYSICS — MUST COMPLETE (7) ===
  mk('phy-units', 'Units & Measurements', 'Physics', 'Must Complete', 'Current', []),
  mk('phy-current', 'Current Electricity', 'Physics', 'Must Complete', 'Current', ['Electrostatics']),
  mk('phy-dual', 'Dual Nature', 'Physics', 'Must Complete', 'Current', ['Atomic Structure']),
  mk('phy-atoms', 'Atoms', 'Physics', 'Must Complete', 'Current', ['Electrostatics']),
  mk('phy-nuclei', 'Nuclei', 'Physics', 'Must Complete', 'Current', ['Atoms']),
  mk('phy-semi', 'Semiconductors', 'Physics', 'Must Complete', 'Current', ['Current Electricity']),
  mk('phy-ktg', 'KTG', 'Physics', 'Must Complete', 'Current', ['Units & Measurements']),

  // === CHEMISTRY — MUST COMPLETE (6) ===
  mk('chem-periodic', 'Periodic Table & Periodicity', 'Chemistry', 'Must Complete', 'Current', ['Atomic Structure']),
  mk('chem-atomic', 'Atomic Structure', 'Chemistry', 'Must Complete', 'Current', ['Mole Concept']),
  mk('chem-bonding', 'Chemical Bonding & Molecular Structure', 'Chemistry', 'Must Complete', 'Current', ['Periodic Table & Periodicity']),
  mk('chem-coord', 'Coordination Compounds', 'Chemistry', 'Must Complete', 'Current', ['Chemical Bonding & Molecular Structure']),
  mk('chem-kinetics', 'Chemical Kinetics', 'Chemistry', 'Must Complete', 'Current', ['Mole Concept']),
  mk('chem-solutions', 'Solutions', 'Chemistry', 'Must Complete', 'Current', ['Mole Concept']),

  // === MATHEMATICS — MUST COMPLETE (5) ===
  mk('math-matrices', 'Matrices', 'Mathematics', 'Must Complete', 'Current', []),
  mk('math-det', 'Determinants', 'Mathematics', 'Must Complete', 'Current', ['Matrices']),
  mk('math-vectors', 'Vector Algebra', 'Mathematics', 'Must Complete', 'Current', []),
  mk('math-3d', '3D Geometry', 'Mathematics', 'Must Complete', 'Current', ['Vector Algebra']),
  mk('math-stats', 'Statistics', 'Mathematics', 'Must Complete', 'Current', []),

  // === PHYSICS — NEXT IN LINE (9) ===
  mk('phy-motion1d', 'Motion in a Straight Line', 'Physics', 'Next in Line', 'Current', ['Units & Measurements']),
  mk('phy-electro', 'Electrostatics', 'Physics', 'Next in Line', 'Current', ['Vector Algebra']),
  mk('phy-mag', 'Moving Charges & Magnetism', 'Physics', 'Next in Line', 'Current', ['Current Electricity', 'Vector Algebra']),
  mk('phy-ray', 'Ray Optics', 'Physics', 'Next in Line', 'Current', []),
  mk('phy-thermo', 'Thermodynamics', 'Physics', 'Next in Line', 'Current', ['KTG']),
  mk('phy-motion2d', 'Motion in a Plane', 'Physics', 'Next in Line', 'Current', ['Motion in a Straight Line', 'Vector Algebra']),
  mk('phy-nlm', 'Laws of Motion', 'Physics', 'Next in Line', 'Current', ['Motion in a Plane']),
  mk('phy-wpe', 'Work, Power & Energy', 'Physics', 'Next in Line', 'Current', ['Laws of Motion']),
  mk('phy-cap', 'Capacitance', 'Physics', 'Next in Line', 'Current', ['Electrostatics']),

  // === CHEMISTRY — NEXT IN LINE (5) ===
  mk('chem-mole', 'Mole Concept', 'Chemistry', 'Next in Line', 'Current', []),
  mk('chem-thermo', 'Chemical Thermodynamics & Thermochemistry', 'Chemistry', 'Next in Line', 'Current', ['Mole Concept']),
  mk('chem-dfblock', 'd- & f-Block Elements', 'Chemistry', 'Next in Line', 'Current', ['Periodic Table & Periodicity']),
  mk('chem-redox', 'Redox Reactions', 'Chemistry', 'Next in Line', 'Current', ['Mole Concept']),
  mk('chem-electro', 'Electrochemistry', 'Chemistry', 'Next in Line', 'Current', ['Redox Reactions']),

  // === MATHEMATICS — NEXT IN LINE (5) ===
  mk('math-seq', 'Sequence & Series', 'Mathematics', 'Next in Line', 'Current', []),
  mk('math-limits', 'Limits', 'Mathematics', 'Next in Line', 'Current', ['Functions']),
  mk('math-cont', 'Continuity & Differentiability', 'Mathematics', 'Next in Line', 'Current', ['Limits']),
  mk('math-binom', 'Binomial Theorem', 'Mathematics', 'Next in Line', 'Current', []),
  mk('math-prob', 'Probability', 'Mathematics', 'Next in Line', 'Current', ['Permutations & Combinations']),

  // === PHYSICS — IF TIME REMAINS (4) ===
  mk('phy-grav', 'Gravitation', 'Physics', 'If Time Remains', 'Current', ['Laws of Motion']),
  mk('phy-emi', 'EMI', 'Physics', 'If Time Remains', 'Current', ['Moving Charges & Magnetism']),
  mk('phy-ac', 'AC', 'Physics', 'If Time Remains', 'Current', ['EMI']),
  mk('phy-emw', 'EM Waves', 'Physics', 'If Time Remains', 'Current', ['AC']),

  // === CHEMISTRY — IF TIME REMAINS (4) ===
  mk('chem-iupac', 'IUPAC', 'Chemistry', 'If Time Remains', 'Current', ['Chemical Bonding & Molecular Structure']),
  mk('chem-goc', 'GOC', 'Chemistry', 'If Time Remains', 'Current', ['IUPAC']),
  mk('chem-iso', 'Isomerism', 'Chemistry', 'If Time Remains', 'Current', ['GOC']),
  mk('chem-hydro', 'Hydrocarbons', 'Chemistry', 'If Time Remains', 'Current', ['GOC', 'Isomerism']),

  // === MATHEMATICS — IF TIME REMAINS (4) ===
  mk('math-lines', 'Straight Lines', 'Mathematics', 'If Time Remains', 'Current', []),
  mk('math-conics', 'Conic Sections', 'Mathematics', 'If Time Remains', 'Current', ['Straight Lines']),
  mk('math-func', 'Functions', 'Mathematics', 'If Time Remains', 'Current', ['Sets & Relations']),
  mk('math-diffeq', 'Differential Equations', 'Mathematics', 'If Time Remains', 'Current', ['Indefinite & Definite Integration']),

  // === OTHERS — PHYSICS (Current NTA JEE Main Syllabus) ===
  mk('phy-rot', 'Rotational Motion', 'Physics', 'Others', 'Current', ['Work, Power & Energy']),
  mk('phy-solids-fluids', 'Properties of Solids & Liquids', 'Physics', 'Others', 'Current', ['Laws of Motion']),
  mk('phy-osc', 'Oscillations (SHM)', 'Physics', 'Others', 'Current', ['Laws of Motion']),
  mk('phy-waves', 'Waves', 'Physics', 'Others', 'Current', ['Oscillations (SHM)']),
  mk('phy-waveopt', 'Wave Optics', 'Physics', 'Others', 'Current', ['Ray Optics', 'Waves']),
  mk('phy-magmat', 'Magnetism & Matter', 'Physics', 'Others', 'Current', ['Moving Charges & Magnetism']),
  mk('phy-exp', 'Experimental Skills (Physics)', 'Physics', 'Others', 'Current', ['Units & Measurements']),

  // === OTHERS — CHEMISTRY (Current NTA JEE Main Syllabus) ===
  mk('chem-eq', 'Equilibrium (Chemical & Ionic)', 'Chemistry', 'Others', 'Current', ['Mole Concept']),
  mk('chem-pblock', 'p-Block Elements (Reduced Syllabus)', 'Chemistry', 'Others', 'Current', ['Periodic Table & Periodicity']),
  mk('chem-purif', 'Purification & Characterisation of Organic Compounds', 'Chemistry', 'Others', 'Current', ['GOC']),
  mk('chem-halo', 'Haloalkanes & Haloarenes', 'Chemistry', 'Others', 'Current', ['GOC', 'Hydrocarbons']),
  mk('chem-alc', 'Alcohols, Phenols & Ethers', 'Chemistry', 'Others', 'Current', ['Haloalkanes & Haloarenes']),
  mk('chem-ald', 'Aldehydes, Ketones & Carboxylic Acids', 'Chemistry', 'Others', 'Current', ['Alcohols, Phenols & Ethers']),
  mk('chem-amines', 'Amines (Nitrogen Compounds)', 'Chemistry', 'Others', 'Current', ['GOC']),
  mk('chem-bio', 'Biomolecules', 'Chemistry', 'Others', 'Current', ['GOC']),
  mk('chem-prac', 'Principles Related to Practical Chemistry', 'Chemistry', 'Others', 'Current', ['Coordination Compounds']),

  // === OTHERS — MATHEMATICS (Current NTA JEE Main Syllabus) ===
  mk('math-sets', 'Sets & Relations', 'Mathematics', 'Others', 'Current', []),
  mk('math-complex', 'Complex Numbers & Quadratic Equations', 'Mathematics', 'Others', 'Current', []),
  mk('math-pnc', 'Permutations & Combinations', 'Mathematics', 'Others', 'Current', []),
  mk('math-trig', 'Trigonometry & Inverse Trigonometric Functions', 'Mathematics', 'Others', 'Current', []),
  mk('math-circles', 'Circles', 'Mathematics', 'Others', 'Current', ['Straight Lines']),
  mk('math-aod', 'Applications of Derivatives', 'Mathematics', 'Others', 'Current', ['Continuity & Differentiability']),
  mk('math-integ', 'Indefinite & Definite Integration', 'Mathematics', 'Others', 'Current', ['Continuity & Differentiability']),
  mk('math-area', 'Area Under Curves', 'Mathematics', 'Others', 'Current', ['Indefinite & Definite Integration']),

  // === DELETED / HISTORICAL (Separated from Current Syllabus) ===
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

// Priority-tier-first rotation:
// 1. Physics Must -> 2. Chem Must -> 3. Math Must -> 4. Phys Next -> 5. Chem Next -> 6. Math Next
// -> 7. Phys If Time -> 8. Chem If Time -> 9. Math If Time -> 10. Others (Phys -> Chem -> Math)
export function getRotationQueue() {
  const tiers = ['Must Complete', 'Next in Line', 'If Time Remains', 'Others'];
  const subjects = ['Physics', 'Chemistry', 'Mathematics'];
  const queue = [];
  for (const tier of tiers) {
    for (const subj of subjects) {
      const items = SYLLABUS_CHAPTERS.filter(
        (c) => c.priority === tier && c.subject === subj && c.syllabusStatus === 'Current'
      );
      queue.push(...items);
    }
  }
  return queue;
}
