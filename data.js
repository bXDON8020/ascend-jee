// SOPAN v12 — Ordered Exam Catalog (School/College -> JEE/NEET/Entrances -> SSC -> CA -> Custom),
// 30-Tier Leagues (up to 15,000+ Elo), Game Player Levels, FSRS/SM-2 Spaced Repetition,
// Daily Login Rewards, 78 Real Store Items, 100 Official JEE Chapters & 100 AI Pacers with Full Stats.

export const CAMPAIGN_START = '2026-11-30';
export const JEE_PACE_SEC_PER_Q = 144;

export const STAGE_PRESETS = [
  'Class 11', 'Class 12', 'Dropper',
  '1st Year', '2nd Year', '3rd Year', 'Final Year',
  'Repeater / Final Attempt', 'Working / Self-Paced'
];

export const ATTEMPT_PRESETS = [
  { id: 'jan-2027', label: 'Jan 2027', prepEnd: '2027-01-10', examDate: '2027-01-20' },
  { id: 'apr-2027', label: 'Apr 2027', prepEnd: '2027-03-22', examDate: '2027-04-02' },
  { id: 'may-2027', label: 'May 2027', prepEnd: '2027-04-20', examDate: '2027-05-02' },
  { id: 'jun-2027', label: 'Jun 2027', prepEnd: '2027-06-05', examDate: '2027-06-20' },
  { id: 'sep-2027', label: 'Sep 2027', prepEnd: '2027-09-01', examDate: '2027-09-15' },
  { id: 'nov-2027', label: 'Nov 2027', prepEnd: '2027-11-15', examDate: '2027-11-28' },
  { id: 'jan-2028', label: 'Jan 2028', prepEnd: '2028-01-10', examDate: '2028-01-22' },
  { id: 'may-2028', label: 'May 2028', prepEnd: '2028-04-20', examDate: '2028-05-05' }
];

export const DAILY_LOGIN_REWARDS = [
  { day: 1, coins: 20,  levelXp: 25,  elo: 2,  label: 'Day 1 Check-In' },
  { day: 2, coins: 30,  levelXp: 35,  elo: 3,  label: 'Day 2 Momentum' },
  { day: 3, coins: 45,  levelXp: 50,  elo: 5,  label: 'Day 3 Rhythm' },
  { day: 4, coins: 60,  levelXp: 65,  elo: 6,  label: 'Day 4 Focus' },
  { day: 5, coins: 80,  levelXp: 85,  elo: 8,  label: 'Day 5 Discipline' },
  { day: 6, coins: 100, levelXp: 110, elo: 10, label: 'Day 6 Surge' },
  { day: 7, coins: 160, levelXp: 180, elo: 18, label: 'Day 7 Chest' }
];

export const STREAK_MILESTONES = [
  { days: 3,  coins: 50,   elo: 15,  label: '3-Day Spark' },
  { days: 7,  coins: 150,  elo: 40,  label: '7-Day Discipline' },
  { days: 14, coins: 350,  elo: 85,  label: '14-Day Fortnight' },
  { days: 21, coins: 600,  elo: 140, label: '21-Day Habit Lock' },
  { days: 30, coins: 1000, elo: 220, label: '30-Day Unbreakable' }
];

// STRICT ORDER: 1. School & College -> 2. Entrances (JEE, NEET, etc.) -> 3. SSC & Govt -> 4. CA & Professional -> 5. Custom
export const EXAM_CATALOG = [
  // 1. SCHOOL & COLLEGE EXAMS (First)
  { id: 'class-11', name: 'Class 11 Exam', category: 'School & College', subjects: ['Physics', 'Chemistry', 'Mathematics', 'Biology', 'English'], paceSec: 120, totalMarks: 100, durationMin: 180, schemeId: 'no_neg', defaultPrepEnd: '2027-02-10', defaultEnd: '2027-02-25', defaultQ: 35 },
  { id: 'board-12', name: 'Class 12 Board', category: 'School & College', subjects: ['Physics', 'Chemistry', 'Mathematics', 'Biology', 'English', 'Computer Science'], paceSec: 120, totalMarks: 100, durationMin: 180, schemeId: 'no_neg', defaultPrepEnd: '2027-02-15', defaultEnd: '2027-03-01', defaultQ: 35 },
  { id: 'board-10', name: 'Class 10 Board', category: 'School & College', subjects: ['Mathematics', 'Science', 'Social Science', 'English', 'Hindi / Regional'], paceSec: 120, totalMarks: 100, durationMin: 180, schemeId: 'no_neg', defaultPrepEnd: '2027-02-15', defaultEnd: '2027-03-01', defaultQ: 38 },
  { id: 'sem-1', name: 'College 1st Semester', category: 'School & College', subjects: ['Engineering Mathematics I', 'Engineering Physics', 'Basic Electrical', 'Programming in C'], paceSec: 120, totalMarks: 100, durationMin: 180, schemeId: 'no_neg', defaultPrepEnd: '2027-04-28', defaultEnd: '2027-05-10', defaultQ: 40 },
  { id: 'sem-2', name: 'College 2nd Semester', category: 'School & College', subjects: ['Engineering Mathematics II', 'Engineering Chemistry', 'Data Structures', 'Digital Logic'], paceSec: 120, totalMarks: 100, durationMin: 180, schemeId: 'no_neg', defaultPrepEnd: '2027-04-28', defaultEnd: '2027-05-10', defaultQ: 40 },
  { id: 'sem-3', name: 'College 3rd Semester', category: 'School & College', subjects: ['Discrete Mathematics', 'Computer Organization', 'Object Oriented Programming', 'Signals & Systems'], paceSec: 120, totalMarks: 100, durationMin: 180, schemeId: 'no_neg', defaultPrepEnd: '2027-04-28', defaultEnd: '2027-05-10', defaultQ: 40 },
  { id: 'sem-4', name: 'College 4th Semester', category: 'School & College', subjects: ['Operating Systems', 'Algorithms', 'Database Management', 'Probability & Statistics'], paceSec: 120, totalMarks: 100, durationMin: 180, schemeId: 'no_neg', defaultPrepEnd: '2027-04-28', defaultEnd: '2027-05-10', defaultQ: 40 },
  { id: 'sem-5', name: 'College 5th Semester', category: 'School & College', subjects: ['Computer Networks', 'Software Engineering', 'Theory of Computation', 'Elective I'], paceSec: 120, totalMarks: 100, durationMin: 180, schemeId: 'no_neg', defaultPrepEnd: '2027-04-28', defaultEnd: '2027-05-10', defaultQ: 40 },
  { id: 'sem-6', name: 'College 6th Semester', category: 'School & College', subjects: ['Compiler Design', 'Machine Learning', 'Web Technologies', 'Elective II'], paceSec: 120, totalMarks: 100, durationMin: 180, schemeId: 'no_neg', defaultPrepEnd: '2027-04-28', defaultEnd: '2027-05-10', defaultQ: 40 },
  { id: 'sem-7', name: 'College 7th Semester', category: 'School & College', subjects: ['Cloud Computing', 'Information Security', 'Major Project I', 'Elective III'], paceSec: 120, totalMarks: 100, durationMin: 180, schemeId: 'no_neg', defaultPrepEnd: '2027-04-28', defaultEnd: '2027-05-10', defaultQ: 40 },
  { id: 'sem-8', name: 'College 8th Semester', category: 'School & College', subjects: ['Distributed Systems', 'Major Project II', 'Seminar & Viva'], paceSec: 120, totalMarks: 100, durationMin: 180, schemeId: 'no_neg', defaultPrepEnd: '2027-04-28', defaultEnd: '2027-05-10', defaultQ: 40 },

  // 2. ENTRANCE EXAMS (JEE -> NEET -> Other Entrances)
  { id: 'jee-main', name: 'JEE Main', category: 'Entrance Exams', subjects: ['Physics', 'Chemistry', 'Mathematics'], paceSec: 144, totalMarks: 300, durationMin: 180, schemeId: 'jee_main', defaultPrepEnd: '2027-01-10', defaultEnd: '2027-01-20', defaultQ: 75 },
  { id: 'jee-adv', name: 'JEE Advanced', category: 'Entrance Exams', subjects: ['Physics', 'Chemistry', 'Mathematics'], paceSec: 180, totalMarks: 360, durationMin: 180, schemeId: 'jee_adv_4', defaultPrepEnd: '2027-05-05', defaultEnd: '2027-05-18', defaultQ: 54 },
  { id: 'neet-ug', name: 'NEET UG', category: 'Entrance Exams', subjects: ['Physics', 'Chemistry', 'Botany', 'Zoology'], paceSec: 60, totalMarks: 720, durationMin: 180, schemeId: 'jee_main', defaultPrepEnd: '2027-04-20', defaultEnd: '2027-05-02', defaultQ: 180 },
  { id: 'neet-pg', name: 'NEET PG', category: 'Entrance Exams', subjects: ['Pre-Clinical', 'Para-Clinical', 'Clinical'], paceSec: 63, totalMarks: 800, durationMin: 210, schemeId: 'jee_main', defaultPrepEnd: '2027-06-01', defaultEnd: '2027-06-15', defaultQ: 200 },
  { id: 'bitsat', name: 'BITSAT', category: 'Entrance Exams', subjects: ['Physics', 'Chemistry', 'Mathematics', 'English & LR'], paceSec: 83, totalMarks: 390, durationMin: 180, schemeId: 'bitsat', defaultPrepEnd: '2027-05-12', defaultEnd: '2027-05-25', defaultQ: 130 },
  { id: 'gate', name: 'GATE', category: 'Entrance Exams', subjects: ['Core Engineering', 'Engineering Mathematics', 'General Aptitude'], paceSec: 165, totalMarks: 100, durationMin: 180, schemeId: 'gate_2m', defaultPrepEnd: '2027-01-25', defaultEnd: '2027-02-06', defaultQ: 65 },
  { id: 'cuet-ug', name: 'CUET UG', category: 'Entrance Exams', subjects: ['Language', 'Domain Subject 1', 'Domain Subject 2', 'General Test'], paceSec: 60, totalMarks: 250, durationMin: 60, schemeId: 'cuet', defaultPrepEnd: '2027-05-02', defaultEnd: '2027-05-15', defaultQ: 50 },
  { id: 'cat', name: 'CAT (MBA)', category: 'Entrance Exams', subjects: ['VARC', 'DILR', 'Quantitative Ability'], paceSec: 109, totalMarks: 198, durationMin: 120, schemeId: 'bitsat', defaultPrepEnd: '2027-11-15', defaultEnd: '2027-11-28', defaultQ: 66 },
  { id: 'clat', name: 'CLAT (Law)', category: 'Entrance Exams', subjects: ['English', 'Current Affairs & GK', 'Legal Reasoning', 'Logical Reasoning', 'Quantitative Techniques'], paceSec: 60, totalMarks: 120, durationMin: 120, schemeId: 'ca_mcq', defaultPrepEnd: '2027-11-22', defaultEnd: '2027-12-05', defaultQ: 120 },

  // 3. SSC & GOVERNMENT EXAMS
  { id: 'ssc-cgl', name: 'SSC CGL', category: 'SSC & Government', subjects: ['General Intelligence & Reasoning', 'General Awareness', 'Quantitative Aptitude', 'English Comprehension'], paceSec: 36, totalMarks: 200, durationMin: 60, schemeId: 'ssc_cgl', defaultPrepEnd: '2027-06-05', defaultEnd: '2027-06-20', defaultQ: 100 },
  { id: 'ssc-chsl', name: 'SSC CHSL', category: 'SSC & Government', subjects: ['General Intelligence & Reasoning', 'General Awareness', 'Quantitative Aptitude', 'English Comprehension'], paceSec: 36, totalMarks: 200, durationMin: 60, schemeId: 'ssc_cgl', defaultPrepEnd: '2027-06-25', defaultEnd: '2027-07-10', defaultQ: 100 },
  { id: 'ssc-mts', name: 'SSC MTS', category: 'SSC & Government', subjects: ['Numerical & Mathematical Ability', 'Reasoning Ability', 'General Awareness', 'English Language'], paceSec: 54, totalMarks: 150, durationMin: 90, schemeId: 'bitsat', defaultPrepEnd: '2027-08-01', defaultEnd: '2027-08-15', defaultQ: 90 },
  { id: 'ssc-gd', name: 'SSC GD Constable', category: 'SSC & Government', subjects: ['General Intelligence & Reasoning', 'General Knowledge & Awareness', 'Elementary Mathematics', 'English / Hindi'], paceSec: 45, totalMarks: 160, durationMin: 60, schemeId: 'ssc_gd', defaultPrepEnd: '2027-02-08', defaultEnd: '2027-02-20', defaultQ: 80 },
  { id: 'rrb', name: 'RRB (NTPC / Group D)', category: 'SSC & Government', subjects: ['Mathematics', 'General Intelligence & Reasoning', 'General Awareness', 'General Science'], paceSec: 54, totalMarks: 100, durationMin: 90, schemeId: 'upsc_prelims', defaultPrepEnd: '2027-06-01', defaultEnd: '2027-06-15', defaultQ: 100 },
  { id: 'upsc-cse', name: 'UPSC CSE', category: 'SSC & Government', subjects: ['GS Paper 1', 'GS Paper 2', 'GS Paper 3', 'GS Paper 4 (Ethics)', 'CSAT', 'Optional Subject'], paceSec: 72, totalMarks: 200, durationMin: 120, schemeId: 'upsc_prelims', defaultPrepEnd: '2027-05-10', defaultEnd: '2027-05-23', defaultQ: 100 },
  { id: 'upsc-nda', name: 'UPSC NDA', category: 'SSC & Government', subjects: ['Mathematics', 'General Ability (GAT)', 'English'], paceSec: 75, totalMarks: 900, durationMin: 150, schemeId: 'nda_gat', defaultPrepEnd: '2027-03-30', defaultEnd: '2027-04-11', defaultQ: 150 },
  { id: 'upsc-cds', name: 'UPSC CDS', category: 'SSC & Government', subjects: ['English', 'General Knowledge', 'Elementary Mathematics'], paceSec: 60, totalMarks: 300, durationMin: 120, schemeId: 'upsc_prelims', defaultPrepEnd: '2027-03-30', defaultEnd: '2027-04-11', defaultQ: 120 },

  // 4. CA & PROFESSIONAL EXAMS
  { id: 'ca-found', name: 'CA Foundation', category: 'CA & Professional', subjects: ['Accounting', 'Business Laws', 'Quantitative Aptitude', 'Business Economics'], paceSec: 72, totalMarks: 400, durationMin: 120, schemeId: 'ca_mcq', defaultPrepEnd: '2027-05-01', defaultEnd: '2027-05-14', defaultQ: 100 },
  { id: 'ca-inter', name: 'CA Intermediate', category: 'CA & Professional', subjects: ['Advanced Accounting', 'Corporate & Other Laws', 'Taxation', 'Cost & Management Accounting', 'Auditing & Ethics', 'Financial & Strategic Management'], paceSec: 120, totalMarks: 600, durationMin: 180, schemeId: 'no_neg', defaultPrepEnd: '2027-04-22', defaultEnd: '2027-05-05', defaultQ: 100 },
  { id: 'ca-final', name: 'CA Final', category: 'CA & Professional', subjects: ['Financial Reporting', 'Advanced Financial Management', 'Advanced Auditing', 'Direct Tax Laws', 'Indirect Tax Laws', 'Integrated Business Solutions'], paceSec: 120, totalMarks: 600, durationMin: 180, schemeId: 'no_neg', defaultPrepEnd: '2027-04-22', defaultEnd: '2027-05-05', defaultQ: 100 },
  { id: 'cfa', name: 'CFA (Levels I / II / III)', category: 'CA & Professional', subjects: ['Ethics', 'Quantitative Methods', 'Economics', 'FSA', 'Equity & Fixed Income', 'Portfolio Mgmt'], paceSec: 90, totalMarks: 180, durationMin: 270, schemeId: 'no_neg', defaultPrepEnd: '2027-05-05', defaultEnd: '2027-05-18', defaultQ: 90 },
  { id: 'frm', name: 'FRM (Part 1 & 2)', category: 'CA & Professional', subjects: ['Foundations of Risk', 'Quantitative Analysis', 'Financial Markets', 'Valuation & Risk Models'], paceSec: 144, totalMarks: 100, durationMin: 240, schemeId: 'no_neg', defaultPrepEnd: '2027-04-28', defaultEnd: '2027-05-10', defaultQ: 100 },
  { id: 'acca', name: 'ACCA', category: 'CA & Professional', subjects: ['Financial Accounting', 'Management Accounting', 'Audit & Assurance', 'Financial Reporting', 'Strategic Business'], paceSec: 120, totalMarks: 100, durationMin: 180, schemeId: 'no_neg', defaultPrepEnd: '2027-05-22', defaultEnd: '2027-06-05', defaultQ: 50 },
  { id: 'icsi-cs', name: 'ICSI CS', category: 'CA & Professional', subjects: ['Corporate Law', 'Tax Laws', 'JIGL', 'Capital Markets', 'Governance & Compliance'], paceSec: 120, totalMarks: 100, durationMin: 180, schemeId: 'no_neg', defaultPrepEnd: '2027-05-20', defaultEnd: '2027-06-01', defaultQ: 100 },
  { id: 'icmai-cma', name: 'ICMAI CMA', category: 'CA & Professional', subjects: ['Cost Accounting', 'Financial Accounting', 'Laws & Ethics', 'Direct & Indirect Tax'], paceSec: 120, totalMarks: 100, durationMin: 180, schemeId: 'no_neg', defaultPrepEnd: '2027-05-30', defaultEnd: '2027-06-12', defaultQ: 100 },

  // 5. CUSTOM
  { id: 'other', name: 'Other (Custom Exam)', category: 'Custom', subjects: ['Subject 1', 'Subject 2'], paceSec: 120, totalMarks: 100, durationMin: 120, schemeId: 'custom', defaultPrepEnd: '2027-03-18', defaultEnd: '2027-03-31', defaultQ: 50 }
];

export const INDIAN_STATES = [
  'All India', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Delhi',
  'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu & Kashmir', 'Jharkhand', 'Karnataka',
  'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland',
  'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura',
  'Uttar Pradesh', 'Uttarakhand', 'West Bengal'
];

export const MASTER_SUBJECTS = [
  'Physics', 'Chemistry', 'Mathematics', 'Botany', 'Zoology', 'Biology', 'Science',
  'Accounting', 'Advanced Accounting', 'Business Laws', 'Corporate & Other Laws',
  'Taxation', 'Direct Tax Laws', 'Indirect Tax Laws', 'Cost & Management Accounting',
  'Auditing & Ethics', 'Advanced Auditing', 'Financial Reporting', 'Financial & Strategic Management',
  'Advanced Financial Management', 'Business Economics', 'Integrated Business Solutions',
  'Quantitative Aptitude', 'General Intelligence & Reasoning', 'General Awareness',
  'General Knowledge & Awareness', 'English Comprehension', 'English Language', 'General Science',
  'Elementary Mathematics', 'Numerical & Mathematical Ability', 'Reasoning Ability',
  'GS Paper 1', 'GS Paper 2', 'GS Paper 3', 'GS Paper 4 (Ethics)', 'CSAT', 'Optional Subject',
  'VARC', 'DILR', 'Quantitative Ability', 'Legal Reasoning', 'Logical Reasoning',
  'Computer Science', 'Social Science', 'English', 'Hindi', 'Economics', 'Accountancy', 'Business Studies',
  'Data Structures', 'Algorithms', 'Operating Systems', 'Database Management', 'Computer Networks', 'Machine Learning'
];

export const PIPELINE_STEPS = [
  { idx: 0, short: 'Read PYQs', title: '1. Read PYQs', desc: 'Scan 5–10 recent PYQs to map the exact question patterns before watching.' },
  { idx: 1, short: 'Formulas', title: '2. Formula Sheet & Summary', desc: 'Build your concise formula sheet and read the chapter theme.' },
  { idx: 2, short: 'Lecture', title: '3. Watch Lecture', desc: 'Auto YouTube duration detection, live Watch Pulse, Study Mirror, manual logging, and Undo.' },
  { idx: 3, short: 'Practice', title: '4. Question Practice', desc: 'Timed PYQs with score-based Elo, Level XP, Flow Combo & negative-bleed tracking.' },
  { idx: 4, short: 'Analyse', title: '5. Analyse Q & A', desc: 'Inspect accuracy, solving speed vs exam pace, and mark bleed.' },
  { idx: 5, short: 'Error Log', title: '6. Error Notebook Log', desc: 'Log mistakes into your Error Notebook. Finish here or continue to Step 7.' },
  { idx: 6, short: 'Revision', title: '7. Schedule Revision (FSRS)', desc: 'Adaptive FSRS/SM-2 spaced repetition based on accuracy, error frequency, forgetting risk & prep deadline.' }
];

export const SUBJECT_ORDERS = [
  'Chem → Phy → Math', 'Phy → Chem → Math', 'Chem → Math → Phy',
  'Phy → Math → Chem', 'Math → Chem → Phy', 'Math → Phy → Chem',
  'Bio → Chem → Phy', 'Custom Sequence'
];

export const MISTAKE_REASONS = [
  'Concept gap', 'Forgotten formula', 'Calculation error',
  'Misread question', 'Silly mistake', 'Time pressure', 'Guessing'
];

export const MARKING_SCHEMES = {
  'jee_main':     { id: 'jee_main',     label: 'JEE Main / NEET (+4 / -1 / 0)',        correct: 4, incorrect: -1 },
  'jee_adv_4':    { id: 'jee_adv_4',    label: 'JEE Advanced (+4 / -2 / 0)',           correct: 4, incorrect: -2 },
  'bitsat':       { id: 'bitsat',       label: 'BITSAT / CAT / JEE Adv (+3 / -1 / 0)', correct: 3, incorrect: -1 },
  'cuet':         { id: 'cuet',         label: 'CUET UG (+5 / -1 / 0)',                correct: 5, incorrect: -1 },
  'ssc_cgl':      { id: 'ssc_cgl',      label: 'SSC CGL / CHSL (+2 / -0.5 / 0)',       correct: 2, incorrect: -0.5 },
  'ssc_gd':       { id: 'ssc_gd',       label: 'SSC GD (+2 / -0.25 / 0)',              correct: 2, incorrect: -0.25 },
  'upsc_prelims': { id: 'upsc_prelims', label: 'UPSC / RRB (+2 / -0.66 / 0)',          correct: 2, incorrect: -0.66 },
  'nda_gat':      { id: 'nda_gat',      label: 'NDA GAT (+4 / -1.33 / 0)',             correct: 4, incorrect: -1.33 },
  'gate_2m':      { id: 'gate_2m',      label: 'GATE 2-Mark (+2 / -0.66 / 0)',         correct: 2, incorrect: -0.66 },
  'ca_mcq':       { id: 'ca_mcq',       label: 'CA / CLAT MCQ (+1 / -0.25 / 0)',       correct: 1, incorrect: -0.25 },
  'no_neg':       { id: 'no_neg',       label: 'Boards / Semesters / No Negative (+1 / 0)', correct: 1, incorrect: 0 },
  'custom':       { id: 'custom',       label: 'Custom Marking Scheme',                correct: 4, incorrect: -1 }
};

// ===== GAME-STYLE PLAYER LEVEL CURVE (Separate from Competitive Elo) =====
export function getLevelInfo(playerXp = 0) {
  const safeXp = Math.max(0, Math.floor(Number(playerXp) || 0));
  const level = Math.floor(Math.sqrt(safeXp / 45)) + 1;
  const curMin = Math.pow(level - 1, 2) * 45;
  const nextMin = Math.pow(level, 2) * 45;
  const inLevel = safeXp - curMin;
  const span = Math.max(1, nextMin - curMin);
  const pct = Math.min(100, Math.round((inLevel / span) * 100));
  return { level, playerXp: safeXp, curMin, nextMin, inLevel, needed: Math.max(0, nextMin - safeXp), pct };
}

// ===== FSRS / SM-2 ADAPTIVE SPACED REPETITION ENGINE =====
// rating: 1 = Again, 2 = Hard, 3 = Good, 4 = Easy
export function computeRetrievability(revObj = {}, nowMs = Date.now()) {
  const stability = Math.max(0.5, Number(revObj.stability || 3));
  const lastMs = revObj.lastReviewedAt ? new Date(revObj.lastReviewedAt).getTime() : nowMs;
  const elapsedDays = Math.max(0, (nowMs - lastMs) / 86400000);
  // FSRS forgetting curve: R(t, S) = (1 + t / (9 * S))^-1
  const r = Math.pow(1 + elapsedDays / (9 * stability), -1);
  return Math.max(0, Math.min(100, Math.round(r * 100)));
}

export function computeFsrsSchedule({ rev = {}, rating = 3, accuracy = 70, openErrors = 0, prepDaysLeft = 45 } = {}) {
  let S = Number(rev.stability || 0);
  let D = Number(rev.difficulty || 5.0);
  let reps = Number(rev.reps || 0);
  let lapses = Number(rev.lapses || 0);

  // Adjust initial or ongoing difficulty using accuracy & open errors
  const accFactor = accuracy >= 88 ? -0.7 : accuracy >= 75 ? -0.2 : accuracy >= 60 ? 0.4 : 1.0;
  const errPenalty = Math.min(1.8, openErrors * 0.35);

  if (reps === 0 || S <= 0) {
    // First-time FSRS initialization
    const initS = rating === 1 ? 1.0 : rating === 2 ? 2.2 : rating === 3 ? 4.0 : 6.5;
    S = Math.max(1.0, initS * (accuracy >= 85 ? 1.2 : accuracy < 60 ? 0.72 : 1.0) - openErrors * 0.25);
    D = Math.max(1.5, Math.min(9.5, 5.2 + accFactor + errPenalty + (3 - rating) * 0.6));
    reps = rating === 1 ? 0 : 1;
    if (rating === 1) lapses += 1;
  } else {
    // Subsequent review update (FSRS-inspired stability growth + SM-2 ease modulation)
    const R = computeRetrievability(rev) / 100;
    D = Math.max(1.5, Math.min(9.5, D + (3 - rating) * 0.65 + (openErrors > 2 ? 0.3 : -0.1)));
    if (rating === 1) {
      lapses += 1;
      reps = 0;
      S = Math.max(1.0, S * 0.35);
    } else {
      reps += 1;
      const gradeMult = rating === 2 ? 0.85 : rating === 3 ? 1.0 : 1.32;
      const gain = 1 + Math.exp(0.18 * (10 - D)) * Math.pow(S, -0.18) * (Math.exp(0.9 * (1 - R)) - 0.15) * gradeMult;
      S = Math.min(90, Math.max(1.2, S * Math.max(1.15, gain)));
    }
  }

  // Target 90% retrievability -> interval = S * 1.0 (compressed when prepDaysLeft is tight)
  let rawDays = Math.max(1, Math.round(S));
  if (openErrors >= 3) rawDays = Math.min(rawDays, 3);
  if (prepDaysLeft > 0) {
    const maxAllowed = prepDaysLeft <= 7 ? 2 : prepDaysLeft <= 15 ? 4 : prepDaysLeft <= 30 ? 7 : Math.max(7, Math.floor(prepDaysLeft * 0.45));
    rawDays = Math.min(rawDays, maxAllowed);
  }
  const days = Math.max(1, rawDays);
  const risk = days <= 2 || openErrors >= 3 || accuracy < 60 ? 'High Risk' : days <= 5 ? 'Moderate' : 'Stable';
  return {
    days,
    stability: Math.round(S * 100) / 100,
    difficulty: Math.round(D * 100) / 100,
    reps,
    lapses,
    risk
  };
}

const SVG_IRON     = `<svg viewBox="0 0 32 32" fill="none"><path d="M16 3L27 8v8c0 6.5-4.6 11-11 13C9.6 27 5 22.5 5 16V8l11-5z" stroke="currentColor" stroke-width="2.1"/><path d="M16 10v12" stroke="currentColor" stroke-width="2"/></svg>`;
const SVG_BRONZE   = `<svg viewBox="0 0 32 32" fill="none"><path d="M16 3L27 8v8c0 6.5-4.6 11-11 13C9.6 27 5 22.5 5 16V8l11-5z" stroke="currentColor" stroke-width="2.1"/><path d="M10 18l6-6 6 6" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/></svg>`;
const SVG_SILVER   = `<svg viewBox="0 0 32 32" fill="none"><polygon points="16,3 28,16 16,29 4,16" stroke="currentColor" stroke-width="2.1"/><polygon points="16,10 22,16 16,22 10,16" fill="currentColor" fill-opacity="0.35"/></svg>`;
const SVG_GOLD     = `<svg viewBox="0 0 32 32" fill="none"><polygon points="16,2 28,9 28,23 16,30 4,23 4,9" stroke="currentColor" stroke-width="2.1"/><polygon points="16,8 22,12 22,20 16,24 10,20 10,12" fill="currentColor" fill-opacity="0.32"/></svg>`;
const SVG_PLAT     = `<svg viewBox="0 0 32 32" fill="none"><polygon points="16,2 29,12 24,28 8,28 3,12" stroke="currentColor" stroke-width="2.1"/><polygon points="16,9 23,14 20,22 12,22 9,14" fill="currentColor" fill-opacity="0.38"/></svg>`;
const SVG_DIAMOND  = `<svg viewBox="0 0 32 32" fill="none"><path d="M9 4h14l6 8-13 17L3 12l6-8z" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round" fill="currentColor" fill-opacity="0.18"/><path d="M3 12h26M16 4v25" stroke="currentColor" stroke-width="1.6"/></svg>`;
const SVG_MASTER   = `<svg viewBox="0 0 32 32" fill="none"><path d="M18 2L6 17h9l-1 13 12-15h-9l1-13z" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round" fill="currentColor" fill-opacity="0.26"/></svg>`;
const SVG_ELITE_M  = `<svg viewBox="0 0 32 32" fill="none"><path d="M4 23L7 9l6 6 3-9 3 9 6-6 3 14H4z" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round" fill="currentColor" fill-opacity="0.26"/><line x1="6" y1="27" x2="26" y2="27" stroke="currentColor" stroke-width="2.3"/></svg>`;
const SVG_GM       = `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="12" stroke="currentColor" stroke-width="2.1"/><polygon points="16,6 19,13 26,13 20,18 22,25 16,21 10,25 12,18 6,13 13,13" fill="currentColor"/></svg>`;
const SVG_LEGEND   = `<svg viewBox="0 0 32 32" fill="none"><polygon points="16,2 20,10 30,11 22,18 25,29 16,23 7,29 10,18 2,11 12,10" stroke="currentColor" stroke-width="2" fill="currentColor" fill-opacity="0.34"/><circle cx="16" cy="16" r="3.5" fill="currentColor"/></svg>`;

// 30 Competitive League Tiers (10 Ranks x 3 Divisions, scaling smoothly from 0 to 15,000+ Elo)
export const LEAGUES = [
  { id: 'iron-1',         group: 'Iron',         name: 'Iron 1',         tier: 'Tier I',       minElo: 0,     svg: SVG_IRON },
  { id: 'iron-2',         group: 'Iron',         name: 'Iron 2',         tier: 'Tier II',      minElo: 350,   svg: SVG_IRON },
  { id: 'iron-3',         group: 'Iron',         name: 'Iron 3',         tier: 'Tier III',     minElo: 700,   svg: SVG_IRON },

  { id: 'bronze-1',       group: 'Bronze',       name: 'Bronze 1',       tier: 'Tier I',       minElo: 1100,  svg: SVG_BRONZE },
  { id: 'bronze-2',       group: 'Bronze',       name: 'Bronze 2',       tier: 'Tier II',      minElo: 1550,  svg: SVG_BRONZE },
  { id: 'bronze-3',       group: 'Bronze',       name: 'Bronze 3',       tier: 'Tier III',     minElo: 2000,  svg: SVG_BRONZE },

  { id: 'silver-1',       group: 'Silver',       name: 'Silver 1',       tier: 'Tier I',       minElo: 2500,  svg: SVG_SILVER },
  { id: 'silver-2',       group: 'Silver',       name: 'Silver 2',       tier: 'Tier II',      minElo: 3000,  svg: SVG_SILVER },
  { id: 'silver-3',       group: 'Silver',       name: 'Silver 3',       tier: 'Tier III',     minElo: 3550,  svg: SVG_SILVER },

  { id: 'gold-1',         group: 'Gold',         name: 'Gold 1',         tier: 'Tier I',       minElo: 4100,  svg: SVG_GOLD },
  { id: 'gold-2',         group: 'Gold',         name: 'Gold 2',         tier: 'Tier II',      minElo: 4700,  svg: SVG_GOLD },
  { id: 'gold-3',         group: 'Gold',         name: 'Gold 3',         tier: 'Tier III',     minElo: 5300,  svg: SVG_GOLD },

  { id: 'platinum-1',     group: 'Platinum',     name: 'Platinum 1',     tier: 'Tier I',       minElo: 5900,  svg: SVG_PLAT },
  { id: 'platinum-2',     group: 'Platinum',     name: 'Platinum 2',     tier: 'Tier II',      minElo: 6550,  svg: SVG_PLAT },
  { id: 'platinum-3',     group: 'Platinum',     name: 'Platinum 3',     tier: 'Tier III',     minElo: 7200,  svg: SVG_PLAT },

  { id: 'diamond-1',      group: 'Diamond',      name: 'Diamond 1',      tier: 'Tier I',       minElo: 7850,  svg: SVG_DIAMOND },
  { id: 'diamond-2',      group: 'Diamond',      name: 'Diamond 2',      tier: 'Tier II',      minElo: 8500,  svg: SVG_DIAMOND },
  { id: 'diamond-3',      group: 'Diamond',      name: 'Diamond 3',      tier: 'Tier III',     minElo: 9150,  svg: SVG_DIAMOND },

  { id: 'master-1',       group: 'Master',       name: 'Master 1',       tier: 'Tier I',       minElo: 9800,  svg: SVG_MASTER },
  { id: 'master-2',       group: 'Master',       name: 'Master 2',       tier: 'Tier II',      minElo: 10450, svg: SVG_MASTER },
  { id: 'master-3',       group: 'Master',       name: 'Master 3',       tier: 'Tier III',     minElo: 11100, svg: SVG_MASTER },

  { id: 'elite-master-1', group: 'Elite Master', name: 'Elite Master 1', tier: 'Tier I',       minElo: 11700, svg: SVG_ELITE_M },
  { id: 'elite-master-2', group: 'Elite Master', name: 'Elite Master 2', tier: 'Tier II',      minElo: 12250, svg: SVG_ELITE_M },
  { id: 'elite-master-3', group: 'Elite Master', name: 'Elite Master 3', tier: 'Tier III',     minElo: 12800, svg: SVG_ELITE_M },

  { id: 'grandmaster-1',  group: 'Grandmaster',  name: 'Grandmaster 1',  tier: 'Tier I',       minElo: 13300, svg: SVG_GM },
  { id: 'grandmaster-2',  group: 'Grandmaster',  name: 'Grandmaster 2',  tier: 'Tier II',      minElo: 13750, svg: SVG_GM },
  { id: 'grandmaster-3',  group: 'Grandmaster',  name: 'Grandmaster 3',  tier: 'Tier III',     minElo: 14150, svg: SVG_GM },

  { id: 'legend-1',       group: 'Legend',       name: 'Legend 1',       tier: 'Tier I',       minElo: 14500, svg: SVG_LEGEND },
  { id: 'legend-2',       group: 'Legend',       name: 'Legend 2',       tier: 'Tier II',      minElo: 14750, svg: SVG_LEGEND },
  { id: 'legend-3',       group: 'Legend',       name: 'Legend 3',       tier: '15,000+ Apex', minElo: 15000, svg: SVG_LEGEND }
];

// 76 Arranged Functional Store Items across 6 Categories
export const STORE_CATEGORIES = ['Crests', 'Banners', 'Frames', 'Titles', 'Sound Packs', 'Boosters'];

export const STORE_ITEMS = [
  // 1. PROFILE CRESTS (14)
  { id: 'cr-1',  cat: 'Crests', val: 'cr-1',  code: 'I',    name: 'Standard Chevron', price: 0,    tier: 'Free' },
  { id: 'cr-2',  cat: 'Crests', val: 'cr-2',  code: 'II',   name: 'Vector Crosshair', price: 60,   tier: 'Cheap' },
  { id: 'cr-3',  cat: 'Crests', val: 'cr-3',  code: 'III',  name: 'Orbital Ring',     price: 100,  tier: 'Cheap' },
  { id: 'cr-4',  cat: 'Crests', val: 'cr-4',  code: 'IV',   name: 'Hex Core',         price: 160,  tier: 'Mid' },
  { id: 'cr-5',  cat: 'Crests', val: 'cr-5',  code: 'V',    name: 'Twin Delta',       price: 240,  tier: 'Mid' },
  { id: 'cr-6',  cat: 'Crests', val: 'cr-6',  code: 'VI',   name: 'Prism Blade',      price: 350,  tier: 'Mid' },
  { id: 'cr-7',  cat: 'Crests', val: 'cr-7',  code: 'VII',  name: 'Vanguard Wings',   price: 500,  tier: 'Premium' },
  { id: 'cr-8',  cat: 'Crests', val: 'cr-8',  code: 'VIII', name: 'Sovereign Crown',  price: 750,  tier: 'Premium' },
  { id: 'cr-9',  cat: 'Crests', val: 'cr-9',  code: 'IX',   name: 'Eclipse Monolith', price: 1100, tier: 'Elite' },
  { id: 'cr-10', cat: 'Crests', val: 'cr-10', code: 'X',    name: 'Legend Sigil',     price: 1500, tier: 'Elite' },
  { id: 'cr-11', cat: 'Crests', val: 'cr-11', code: 'XI',   name: 'Azure Star',       price: 2000, tier: 'Elite' },
  { id: 'cr-12', cat: 'Crests', val: 'cr-12', code: 'XII',  name: 'Zenith Arc',       price: 2600, tier: 'Mythic' },
  { id: 'cr-13', cat: 'Crests', val: 'cr-13', code: 'XIII', name: 'Sky Citadel',      price: 3400, tier: 'Mythic' },
  { id: 'cr-14', cat: 'Crests', val: 'cr-14', code: 'XIV',  name: 'Sopan Summit',     price: 4500, tier: 'Mythic' },

  // 2. VISUAL PROFILE BANNERS (14 — Crisp Sky Blue, Glacier, Slate & Midnight Geometry)
  { id: 'bn-1',  cat: 'Banners', val: 'bn-1',  name: 'Glacier Mist',    price: 0,    tier: 'Free' },
  { id: 'bn-2',  cat: 'Banners', val: 'bn-2',  name: 'Arctic Mesh',     price: 80,   tier: 'Cheap' },
  { id: 'bn-3',  cat: 'Banners', val: 'bn-3',  name: 'Blueprint Grid',  price: 140,  tier: 'Cheap' },
  { id: 'bn-4',  cat: 'Banners', val: 'bn-4',  name: 'Aero Stripes',    price: 220,  tier: 'Mid' },
  { id: 'bn-5',  cat: 'Banners', val: 'bn-5',  name: 'Cobalt Columns',  price: 320,  tier: 'Mid' },
  { id: 'bn-6',  cat: 'Banners', val: 'bn-6',  name: 'Sky Radar',       price: 450,  tier: 'Mid' },
  { id: 'bn-7',  cat: 'Banners', val: 'bn-7',  name: 'Ocean Horizon',   price: 650,  tier: 'Premium' },
  { id: 'bn-8',  cat: 'Banners', val: 'bn-8',  name: 'Apex Monolith',   price: 900,  tier: 'Premium' },
  { id: 'bn-9',  cat: 'Banners', val: 'bn-9',  name: 'Midnight Split',  price: 1300, tier: 'Elite' },
  { id: 'bn-10', cat: 'Banners', val: 'bn-10', name: 'Legend Crest',    price: 1800, tier: 'Elite' },
  { id: 'bn-11', cat: 'Banners', val: 'bn-11', name: 'Stratosphere',    price: 2400, tier: 'Elite' },
  { id: 'bn-12', cat: 'Banners', val: 'bn-12', name: 'Deep Pacific',    price: 3100, tier: 'Mythic' },
  { id: 'bn-13', cat: 'Banners', val: 'bn-13', name: 'Polar Aurora',    price: 3900, tier: 'Mythic' },
  { id: 'bn-14', cat: 'Banners', val: 'bn-14', name: 'Sovereign Sky',   price: 5000, tier: 'Mythic' },

  // 3. VISUAL PHOTO FRAMES (12)
  { id: 'fr-1',  cat: 'Frames', val: 'fr-1',  name: 'Standard Ring',   price: 0,    tier: 'Free' },
  { id: 'fr-2',  cat: 'Frames', val: 'fr-2',  name: 'Dashed Tactical', price: 90,   tier: 'Cheap' },
  { id: 'fr-3',  cat: 'Frames', val: 'fr-3',  name: 'Double Sky',      price: 180,  tier: 'Mid' },
  { id: 'fr-4',  cat: 'Frames', val: 'fr-4',  name: 'Titanium Bevel',  price: 300,  tier: 'Mid' },
  { id: 'fr-5',  cat: 'Frames', val: 'fr-5',  name: 'Vanguard Edge',   price: 480,  tier: 'Premium' },
  { id: 'fr-6',  cat: 'Frames', val: 'fr-6',  name: 'Sentinel Split',  price: 750,  tier: 'Premium' },
  { id: 'fr-7',  cat: 'Frames', val: 'fr-7',  name: 'Cobalt Seal',     price: 1150, tier: 'Elite' },
  { id: 'fr-8',  cat: 'Frames', val: 'fr-8',  name: 'Legend Ring',     price: 1700, tier: 'Elite' },
  { id: 'fr-9',  cat: 'Frames', val: 'fr-9',  name: 'Ice Halo',        price: 2300, tier: 'Elite' },
  { id: 'fr-10', cat: 'Frames', val: 'fr-10', name: 'Royal Crown Ring',price: 3000, tier: 'Mythic' },
  { id: 'fr-11', cat: 'Frames', val: 'fr-11', name: 'Orbital Trim',    price: 3800, tier: 'Mythic' },
  { id: 'fr-12', cat: 'Frames', val: 'fr-12', name: 'Apex Diamond',    price: 4800, tier: 'Mythic' },

  // 4. TITLES (16)
  { id: 'tl-1',  cat: 'Titles', val: 'Initiate',        name: 'Initiate',        price: 0,    tier: 'Free' },
  { id: 'tl-2',  cat: 'Titles', val: 'Night Owl',       name: 'Night Owl',       price: 75,   tier: 'Cheap' },
  { id: 'tl-3',  cat: 'Titles', val: 'Dawn Sprinter',   name: 'Dawn Sprinter',   price: 110,  tier: 'Cheap' },
  { id: 'tl-4',  cat: 'Titles', val: 'PYQ Hunter',      name: 'PYQ Hunter',      price: 160,  tier: 'Cheap' },
  { id: 'tl-5',  cat: 'Titles', val: 'Zero Bleed',      name: 'Zero Bleed',      price: 260,  tier: 'Mid' },
  { id: 'tl-6',  cat: 'Titles', val: 'Speed Demon',     name: 'Speed Demon',     price: 380,  tier: 'Mid' },
  { id: 'tl-7',  cat: 'Titles', val: 'Deep Focus',      name: 'Deep Focus',      price: 480,  tier: 'Mid' },
  { id: 'tl-8',  cat: 'Titles', val: 'Accuracy Sniper', name: 'Accuracy Sniper', price: 620,  tier: 'Premium' },
  { id: 'tl-9',  cat: 'Titles', val: 'Relentless',      name: 'Relentless',      price: 850,  tier: 'Premium' },
  { id: 'tl-10', cat: 'Titles', val: 'Syllabus Slayer', name: 'Syllabus Slayer', price: 1100, tier: 'Premium' },
  { id: 'tl-11', cat: 'Titles', val: 'Rank Breaker',    name: 'Rank Breaker',    price: 1450, tier: 'Elite' },
  { id: 'tl-12', cat: 'Titles', val: 'AIR Contender',   name: 'AIR Contender',   price: 1900, tier: 'Elite' },
  { id: 'tl-13', cat: 'Titles', val: 'Top 0.1%',        name: 'Top 0.1%',        price: 2500, tier: 'Elite' },
  { id: 'tl-14', cat: 'Titles', val: 'Untouchable',     name: 'Untouchable',     price: 3200, tier: 'Mythic' },
  { id: 'tl-15', cat: 'Titles', val: 'Sky Sovereign',   name: 'Sky Sovereign',   price: 4200, tier: 'Mythic' },
  { id: 'tl-16', cat: 'Titles', val: 'Living Legend',   name: 'Living Legend',   price: 5500, tier: 'Mythic' },

  // 5. SOUND PACKS (8 — All mapped to distinct filtered layered Web Audio profiles)
  { id: 'sd-1', cat: 'Sound Packs', val: 'Crystal Glass',    name: 'Crystal Glass',    price: 0,    tier: 'Free' },
  { id: 'sd-2', cat: 'Sound Packs', val: 'Classic Chime',    name: 'Classic Chime',    price: 80,   tier: 'Cheap' },
  { id: 'sd-3', cat: 'Sound Packs', val: 'Soft Marimba',     name: 'Soft Marimba',     price: 140,  tier: 'Cheap' },
  { id: 'sd-4', cat: 'Sound Packs', val: 'Tactical Click',   name: 'Tactical Click',   price: 220,  tier: 'Mid' },
  { id: 'sd-5', cat: 'Sound Packs', val: 'Chess Clock',      name: 'Chess Clock',      price: 340,  tier: 'Mid' },
  { id: 'sd-6', cat: 'Sound Packs', val: 'Synth Pulse',      name: 'Synth Pulse',      price: 520,  tier: 'Premium' },
  { id: 'sd-7', cat: 'Sound Packs', val: 'Apex Chord',       name: 'Apex Chord',       price: 820,  tier: 'Premium' },
  { id: 'sd-8', cat: 'Sound Packs', val: 'Grandmaster Bell', name: 'Grandmaster Bell', price: 1300, tier: 'Elite' },

  // 6. FUNCTIONAL BOOSTERS (12 — Zero Shields)
  { id: 'bs-1',  cat: 'Boosters', val: 'bounty-reroll', name: 'Bounty Refresh Token',             price: 100,  tier: 'Utility' },
  { id: 'bs-2',  cat: 'Boosters', val: 'lvlxp-2x',      name: '2x Level XP Surge (Next Session)', price: 180,  tier: 'Utility' },
  { id: 'bs-3',  cat: 'Boosters', val: 'elo-15x',       name: '1.5x Elo Boost (Next Session)',    price: 240,  tier: 'Utility' },
  { id: 'bs-4',  cat: 'Boosters', val: 'coin-2x',       name: '2x Coin Surge (Next Session)',     price: 300,  tier: 'Utility' },
  { id: 'bs-5',  cat: 'Boosters', val: 'dual-surge',    name: '1.5x Elo + 2x Coin Combo',         price: 480,  tier: 'Utility' },
  { id: 'bs-6',  cat: 'Boosters', val: 'bounty-double', name: 'Double Bounty Payout (Today)',     price: 560,  tier: 'Utility' },
  { id: 'bs-7',  cat: 'Boosters', val: 'elo-overdrive', name: '2x Elo Overdrive (Next Mock)',     price: 760,  tier: 'Utility' },
  { id: 'bs-8',  cat: 'Boosters', val: 'triple-boost',  name: 'Triple Boost (Elo + Coins + XP)',  price: 980,  tier: 'Elite' },
  { id: 'bs-9',  cat: 'Boosters', val: 'lvlxp-pack-s',  name: 'Study XP Capsule (+120 Lvl XP)',   price: 420,  tier: 'Level' },
  { id: 'bs-10', cat: 'Boosters', val: 'lvlxp-pack-m',  name: 'Focus XP Vault (+320 Lvl XP)',     price: 950,  tier: 'Level' },
  { id: 'bs-11', cat: 'Boosters', val: 'lvlxp-pack-l',  name: 'Master XP Core (+750 Lvl XP)',     price: 1950, tier: 'Level' },
  { id: 'bs-12', cat: 'Boosters', val: 'mock-coin-2x',  name: '2x Mock Coin Bonus (Next Mock)',   price: 620,  tier: 'Utility' }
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

export function getExamById(id) {
  return EXAM_CATALOG.find((e) => e.id === id) || EXAM_CATALOG.find((e) => e.id === 'jee-main') || EXAM_CATALOG[0];
}

export function buildDefaultExamPattern(examId = 'jee-main', subjects = []) {
  const ex = getExamById(examId);
  const sc = MARKING_SCHEMES[ex.schemeId] || MARKING_SCHEMES.jee_main;
  const subList = (Array.isArray(subjects) && subjects.length) ? subjects : ex.subjects;
  const totalQ = ex.defaultQ || 75;
  const perSubjectQ = {};
  const baseCount = Math.floor(totalQ / Math.max(1, subList.length));
  let rem = totalQ - baseCount * subList.length;
  subList.forEach((s) => {
    perSubjectQ[s] = baseCount + (rem > 0 ? 1 : 0);
    if (rem > 0) rem--;
  });
  return {
    pos: sc.correct,
    neg: sc.incorrect,
    unattempted: 0,
    durationMin: ex.durationMin || 180,
    totalQ,
    subjectOrder: subList.join(' → '),
    perSubjectQ,
    isCustom: false
  };
}

export function getStarterChaptersForExam(examId, subjects = []) {
  if (examId === 'jee-main' || examId === 'jee-adv') return SYLLABUS_CHAPTERS;
  const subList = subjects.length ? subjects : getExamById(examId).subjects;
  const list = [];
  subList.forEach((subj, si) => {
    list.push(mk(`mod-${si}-p1a`, `${subj} — Core Foundation 1`, subj, 'Priority 1'));
    list.push(mk(`mod-${si}-p1b`, `${subj} — High-Yield Core 2`, subj, 'Priority 1'));
    list.push(mk(`mod-${si}-p2`,  `${subj} — Applied Module 3`, subj, 'Priority 2'));
    list.push(mk(`mod-${si}-p3`,  `${subj} — Revision & PYQ Set 4`, subj, 'Priority 3'));
  });
  return list;
}

export function getRotationQueueForChapters(chapters, subjects = []) {
  const tiers = ['Priority 1', 'Priority 2', 'Priority 3', 'Others'];
  const orderedSubjs = subjects.length
    ? subjects
    : [...new Set(chapters.filter((c) => c.priority !== 'JEE Main Deleted').map((c) => c.subject))];
  const queue = [];
  for (const tier of tiers) {
    const buckets = orderedSubjs.map((s) => chapters.filter((c) => c.priority === tier && c.subject === s));
    const maxLen = Math.max(0, ...buckets.map((b) => b.length));
    for (let i = 0; i < maxLen; i++) {
      for (const b of buckets) {
        if (b[i]) queue.push(b[i]);
      }
    }
  }
  return queue;
}

const BOT_FIRST = ['Aarav','Vihaan','Aditya','Rohan','Kabir','Arjun','Siddharth','Pranav','Dev','Ishaan','Ananya','Diya','Kavya','Riya','Sneha','Tanvi','Meera','Priya','Neha','Aisha','Karan','Yash','Harsh','Nikhil','Ritvik','Saurabh','Manav','Aryan','Kunal','Varun','Shreya','Nandini','Aditi','Pooja','Kritika','Sanya','Avni','Tanya','Simran','Manya'];
const BOT_LAST = ['_AIR','_27','_Pro','_X','_Zero','_Rank','_Ace','_Max','_Core','_Zen'];
const BOT_EXAMS = ['JEE Main', 'NEET UG', 'SSC CGL', 'Class 12 Board', 'CA Foundation', 'College 1st Semester', 'JEE Advanced', 'SSC CHSL'];
const BOT_TITLES = ['Initiate', 'Night Owl', 'PYQ Hunter', 'Zero Bleed', 'Speed Demon', 'Accuracy Sniper', 'Relentless', 'Rank Breaker', 'AIR Contender', 'Sky Sovereign'];
const BOT_BIOS = [
  'Daily PYQs and zero backlog.',
  'Tracking accuracy over raw hours.',
  '4-hour morning sprint every day.',
  'Cutting negative bleed before mocks.',
  'One chapter at a time.'
];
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

// 100 AI Pacers distributed from ~450 Elo up to ~15,350 Elo (Legend 3), with full inspectable statistics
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
    const exam = i % 5 < 3 ? userExamName : BOT_EXAMS[i % BOT_EXAMS.length];

    const tierFactor = i / 99;
    const baseElo = 420 + Math.round(Math.pow(tierFactor, 1.06) * 13650);
    const dailyEloRate = 16 + (tierFactor * 52) + ((Math.sin(seed * 5) + 1) * 4);
    const wave = Math.sin(daysElapsed * 0.7 + seed) * 22;
    const elo = Math.round(baseElo + (dailyEloRate * daysElapsed) + (Math.log1p(daysElapsed) * 20) + wave);

    const dailyHrs = 2.0 + (tierFactor * 6.5) + (Math.cos(seed * 3) * 0.4);
    const studySec = Math.round((dailyHrs * daysElapsed + (i % 5) * 0.35) * 3600);
    const streak = Math.max(1, Math.round((daysElapsed * (0.35 + tierFactor * 0.55)) % 60));
    const chaptersDone = Math.min(86, Math.max(2, Math.round(2 + tierFactor * 72 + daysElapsed * 0.25)));
    const playerXp = Math.max(90, Math.round(elo * 2.2 + studySec / 90));
    const lvlInfo = getLevelInfo(playerXp);

    // Realistic inspectable breakdown stats for each AI Pacer
    const lecSec = Math.round(studySec * 0.38);
    const pracSec = Math.round(studySec * 0.34);
    const mockSec = Math.round(studySec * 0.14);
    const focusSec = Math.max(0, studySec - lecSec - pracSec - mockSec);
    const totalQ = Math.max(20, Math.round(pracSec / 135));
    const accuracy = Math.min(96, Math.max(52, Math.round(56 + tierFactor * 36 + Math.sin(seed * 2) * 4)));
    const mocksCount = Math.max(1, Math.round(mockSec / 10800));
    const bestMock = Math.min(292, Math.max(68, Math.round(75 + tierFactor * 205)));

    bots.push({
      id: `pacer-${i + 1}`,
      name: `${fname}${suffix}${i >= 40 ? (i % 9) + 1 : ''}`,
      exam,
      attemptLabel: 'Jan 2027 · Dropper',
      state: stObj.state,
      district: dist,
      elo,
      level: lvlInfo.level,
      playerXp,
      studySec,
      streak,
      chaptersDone,
      title: BOT_TITLES[i % BOT_TITLES.length],
      banner: `bn-${(i % 14) + 1}`,
      frame: `fr-${(i % 12) + 1}`,
      crest: `cr-${(i % 14) + 1}`,
      bio: BOT_BIOS[i % BOT_BIOS.length],
      avatarPhoto: '',
      statsSummary: {
        lecSec, pracSec, mockSec, focusSec, totalQ, accuracy, mocksCount, bestMock,
        revisionsDone: Math.max(1, Math.round(chaptersDone * 1.4))
      },
      isBot: true
    });
  }
  return bots;
}
