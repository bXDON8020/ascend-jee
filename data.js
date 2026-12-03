// ASCEND v2 Syllabus, Pre-Loaded Subtopics, and Verified High-Yield JEE Main Formula Vault

export const CAMPAIGN_START = '2026-11-30';
export const CAMPAIGN_END = '2027-01-13';
export const JEE_PACE_SEC_PER_Q = 144; // ~2.4 min/Q (180 min / 75 Qs)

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

export const SUBJECT_ORDERS = [
  'Chem → Phy → Math',
  'Phy → Chem → Math',
  'Chem → Math → Phy',
  'Phy → Math → Chem',
  'Math → Chem → Phy',
  'Math → Phy → Chem'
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
    correct: 4, incorrect: -1, unattempted: 0,
    note: 'Applies to JEE Main Section A MCQs & Section B Numericals.'
  },
  'jee_adv_mcq_partial': {
    id: 'jee_adv_mcq_partial',
    label: 'JEE Advanced (+4 / -2 / 0) — Multiple-Correct / Standard',
    correct: 4, incorrect: -2, unattempted: 0,
    note: 'Representative JEE Advanced negative marking.'
  },
  'jee_adv_single': {
    id: 'jee_adv_single',
    label: 'JEE Advanced (+3 / -1 / 0) — Single-Correct',
    correct: 3, incorrect: -1, unattempted: 0,
    note: 'Applies to single-correct JEE Advanced questions.'
  },
  'custom': {
    id: 'custom',
    label: 'Custom Marking Scheme',
    correct: 4, incorrect: -1, unattempted: 0,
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

// Pre-loaded Official JEE Main Subtopics & Verified High-Yield Formulas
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

  // === OTHERS — PHYSICS ===
  mk('phy-rot', 'Rotational Motion', 'Physics', 'Others', 'Current', ['Work, Power & Energy']),
  mk('phy-solids-fluids', 'Properties of Solids & Liquids', 'Physics', 'Others', 'Current', ['Laws of Motion']),
  mk('phy-osc', 'Oscillations (SHM)', 'Physics', 'Others', 'Current', ['Laws of Motion']),
  mk('phy-waves', 'Waves', 'Physics', 'Others', 'Current', ['Oscillations (SHM)']),
  mk('phy-waveopt', 'Wave Optics', 'Physics', 'Others', 'Current', ['Ray Optics', 'Waves']),
  mk('phy-magmat', 'Magnetism & Matter', 'Physics', 'Others', 'Current', ['Moving Charges & Magnetism']),
  mk('phy-exp', 'Experimental Skills (Physics)', 'Physics', 'Others', 'Current', ['Units & Measurements']),

  // === OTHERS — CHEMISTRY ===
  mk('chem-eq', 'Equilibrium (Chemical & Ionic)', 'Chemistry', 'Others', 'Current', ['Mole Concept']),
  mk('chem-pblock', 'p-Block Elements (Reduced Syllabus)', 'Chemistry', 'Others', 'Current', ['Periodic Table & Periodicity']),
  mk('chem-purif', 'Purification & Characterisation of Organic Compounds', 'Chemistry', 'Others', 'Current', ['GOC']),
  mk('chem-halo', 'Haloalkanes & Haloarenes', 'Chemistry', 'Others', 'Current', ['GOC', 'Hydrocarbons']),
  mk('chem-alc', 'Alcohols, Phenols & Ethers', 'Chemistry', 'Others', 'Current', ['Haloalkanes & Haloarenes']),
  mk('chem-ald', 'Aldehydes, Ketones & Carboxylic Acids', 'Chemistry', 'Others', 'Current', ['Alcohols, Phenols & Ethers']),
  mk('chem-amines', 'Amines (Nitrogen Compounds)', 'Chemistry', 'Others', 'Current', ['GOC']),
  mk('chem-bio', 'Biomolecules', 'Chemistry', 'Others', 'Current', ['GOC']),
  mk('chem-prac', 'Principles Related to Practical Chemistry', 'Chemistry', 'Others', 'Current', ['Coordination Compounds']),

  // === OTHERS — MATHEMATICS ===
  mk('math-sets', 'Sets & Relations', 'Mathematics', 'Others', 'Current', []),
  mk('math-complex', 'Complex Numbers & Quadratic Equations', 'Mathematics', 'Others', 'Current', []),
  mk('math-pnc', 'Permutations & Combinations', 'Mathematics', 'Others', 'Current', []),
  mk('math-trig', 'Trigonometry & Inverse Trigonometric Functions', 'Mathematics', 'Others', 'Current', []),
  mk('math-circles', 'Circles', 'Mathematics', 'Others', 'Current', ['Straight Lines']),
  mk('math-aod', 'Applications of Derivatives', 'Mathematics', 'Others', 'Current', ['Continuity & Differentiability']),
  mk('math-integ', 'Indefinite & Definite Integration', 'Mathematics', 'Others', 'Current', ['Continuity & Differentiability']),
  mk('math-area', 'Area Under Curves', 'Mathematics', 'Others', 'Current', ['Indefinite & Definite Integration']),

  // === DELETED / HISTORICAL ===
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

export function getChapterConcepts(chapterId) {
  return CHAPTER_CONCEPTS[chapterId] || {
    subtopics: ['Core Theory & Definitions', 'Standard Derivations & Formulas', 'NCERT / Exemplar Key Points', 'JEE Main PYQ Patterns'],
    formulas: ['Add your high-yield formulas and shortcuts for this chapter below.']
  };
}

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
