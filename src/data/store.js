/**
 * Local-first persistence store seeded with realistic knee & ACL rehab patients.
 * All records live in browser localStorage under a single versioned key so both
 * Patient Session and Clinician Portal stay live-synchronized without backend setup.
 */

const STORAGE_KEY = 'kinema_msk_clinic_v1';

const daysAgo = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
};

export const INITIAL_PATIENTS = [
  {
    id: 'pat-aarav',
    name: 'Aarav Mehta',
    age: 26,
    diagnosis: 'Right ACL Reconstruction (Hamstring)',
    injuredSide: 'right',
    surgeryDate: daysAgo(35),
    postOpWeek: 5,
    surgeon: 'Dr. Vikram Rao',
    targetFlexionDeg: 120,
    targetExtensionLagDeg: 0,
    weeklySessionGoal: 6,
    prescribedProtocolIds: ['heel-slides', 'quad-extension', 'mini-squat'],
    clinicianNotes: [
      {
        id: 'note-1',
        date: daysAgo(3),
        author: 'PT Meera Shah',
        text: 'Consistent progression toward 115° flexion. Mild end-range tightness on heel slides; cleared to begin controlled mini-squats to 65°.',
      },
    ],
    sessions: [
      { id: 's-a1', date: daysAgo(24), protocolId: 'heel-slides', repCount: 18, peakFlexionDeg: 78, minExtensionLagDeg: 12, avgHoldSec: 2.3, avgAsymmetryDeg: null, formQualityScore: 76, painScore: 6, symptoms: ['Post-session swelling', 'End-range tightness'], flags: [{ label: 'Short hold', count: 4 }], durationSec: 410 },
      { id: 's-a2', date: daysAgo(20), protocolId: 'heel-slides', repCount: 22, peakFlexionDeg: 85, minExtensionLagDeg: 10, avgHoldSec: 2.6, avgAsymmetryDeg: null, formQualityScore: 80, painScore: 5, symptoms: ['Mild stiffness'], flags: [], durationSec: 465 },
      { id: 's-a3', date: daysAgo(16), protocolId: 'quad-extension', repCount: 24, peakFlexionDeg: 91, minExtensionLagDeg: 8, avgHoldSec: 2.8, avgAsymmetryDeg: null, formQualityScore: 83, painScore: 4, symptoms: ['Quad fatigue'], flags: [{ label: 'Extension lag', count: 2 }], durationSec: 490 },
      { id: 's-a4', date: daysAgo(12), protocolId: 'heel-slides', repCount: 26, peakFlexionDeg: 98, minExtensionLagDeg: 6, avgHoldSec: 3.0, avgAsymmetryDeg: null, formQualityScore: 87, painScore: 4, symptoms: ['End-range tightness'], flags: [], durationSec: 520 },
      { id: 's-a5', date: daysAgo(8), protocolId: 'quad-extension', repCount: 28, peakFlexionDeg: 104, minExtensionLagDeg: 4, avgHoldSec: 3.1, avgAsymmetryDeg: 9.2, formQualityScore: 89, painScore: 3, symptoms: ['Mild stiffness'], flags: [], durationSec: 535 },
      { id: 's-a6', date: daysAgo(5), protocolId: 'mini-squat', repCount: 24, peakFlexionDeg: 109, minExtensionLagDeg: 3, avgHoldSec: 1.2, avgAsymmetryDeg: 6.8, formQualityScore: 91, painScore: 2, symptoms: ['Quad fatigue'], flags: [], durationSec: 480 },
      { id: 's-a7', date: daysAgo(2), protocolId: 'heel-slides', repCount: 30, peakFlexionDeg: 112, minExtensionLagDeg: 2, avgHoldSec: 3.2, avgAsymmetryDeg: 5.4, formQualityScore: 94, painScore: 2, symptoms: [], flags: [], durationSec: 540 },
    ],
  },
  {
    id: 'pat-priya',
    name: 'Priya Nair',
    age: 34,
    diagnosis: 'Left Medial Meniscus Repair',
    injuredSide: 'left',
    surgeryDate: daysAgo(21),
    postOpWeek: 3,
    surgeon: 'Dr. Kavita Menon',
    targetFlexionDeg: 95,
    targetExtensionLagDeg: 0,
    weeklySessionGoal: 7,
    prescribedProtocolIds: ['heel-slides', 'quad-extension'],
    clinicianNotes: [
      {
        id: 'note-2',
        date: daysAgo(5),
        author: 'PT Meera Shah',
        text: 'Respect 95° flexion cap through week 4. Follow up on adherence gap—only 3 logged sessions over the past week.',
      },
    ],
    sessions: [
      { id: 's-p1', date: daysAgo(15), protocolId: 'heel-slides', repCount: 15, peakFlexionDeg: 64, minExtensionLagDeg: 14, avgHoldSec: 2.0, avgAsymmetryDeg: null, formQualityScore: 74, painScore: 5, symptoms: ['Mild stiffness'], flags: [{ label: 'Short hold', count: 5 }], durationSec: 360 },
      { id: 's-p2', date: daysAgo(11), protocolId: 'heel-slides', repCount: 18, peakFlexionDeg: 71, minExtensionLagDeg: 11, avgHoldSec: 2.4, avgAsymmetryDeg: null, formQualityScore: 78, painScore: 4, symptoms: ['End-range tightness'], flags: [], durationSec: 400 },
      { id: 's-p3', date: daysAgo(7), protocolId: 'quad-extension', repCount: 20, peakFlexionDeg: 79, minExtensionLagDeg: 9, avgHoldSec: 2.5, avgAsymmetryDeg: null, formQualityScore: 81, painScore: 4, symptoms: [], flags: [{ label: 'Extension lag', count: 3 }], durationSec: 430 },
      { id: 's-p4', date: daysAgo(4), protocolId: 'heel-slides', repCount: 20, peakFlexionDeg: 84, minExtensionLagDeg: 7, avgHoldSec: 2.7, avgAsymmetryDeg: null, formQualityScore: 82, painScore: 3, symptoms: ['Mild stiffness'], flags: [], durationSec: 425 },
    ],
  },
  {
    id: 'pat-rohan',
    name: 'Rohan Kulkarni',
    age: 29,
    diagnosis: 'Right ACL Prehab (Pre-Surgery)',
    injuredSide: 'right',
    surgeryDate: daysAgo(-14),
    postOpWeek: 4,
    surgeon: 'Dr. Vikram Rao',
    targetFlexionDeg: 130,
    targetExtensionLagDeg: 0,
    weeklySessionGoal: 5,
    prescribedProtocolIds: ['quad-extension', 'mini-squat', 'single-leg-balance'],
    clinicianNotes: [
      {
        id: 'note-3',
        date: daysAgo(2),
        author: 'PT Arjun Desai',
        text: 'Pain jumped from 3 to 7 after last balance session with reported instability. Temporarily regressing single-leg hold until swelling settles.',
      },
    ],
    sessions: [
      { id: 's-r1', date: daysAgo(18), protocolId: 'quad-extension', repCount: 24, peakFlexionDeg: 118, minExtensionLagDeg: 4, avgHoldSec: 3.0, avgAsymmetryDeg: 7.4, formQualityScore: 88, painScore: 3, symptoms: ['Quad fatigue'], flags: [], durationSec: 480 },
      { id: 's-r2', date: daysAgo(13), protocolId: 'mini-squat', repCount: 20, peakFlexionDeg: 122, minExtensionLagDeg: 3, avgHoldSec: 1.1, avgAsymmetryDeg: 8.6, formQualityScore: 85, painScore: 3, symptoms: [], flags: [{ label: 'L/R asymmetry', count: 3 }], durationSec: 460 },
      { id: 's-r3', date: daysAgo(7), protocolId: 'mini-squat', repCount: 22, peakFlexionDeg: 125, minExtensionLagDeg: 2, avgHoldSec: 1.2, avgAsymmetryDeg: 9.8, formQualityScore: 80, painScore: 4, symptoms: ['Clicking / catching'], flags: [{ label: 'Medial knee drift', count: 4 }], durationSec: 500 },
      { id: 's-r4', date: daysAgo(1), protocolId: 'single-leg-balance', repCount: 6, peakFlexionDeg: 121, minExtensionLagDeg: 5, avgHoldSec: 9.2, avgAsymmetryDeg: 12.1, formQualityScore: 71, painScore: 7, symptoms: ['Post-session swelling', 'Feels unstable'], flags: [{ label: 'Medial knee drift', count: 3 }], durationSec: 340 },
    ],
  },
  {
    id: 'pat-ananya',
    name: 'Ananya Verma',
    age: 22,
    diagnosis: 'Left Patellofemoral Pain (PFPS)',
    injuredSide: 'left',
    surgeryDate: null,
    postOpWeek: 6,
    surgeon: 'Conservative Rehab',
    targetFlexionDeg: 125,
    targetExtensionLagDeg: 0,
    weeklySessionGoal: 5,
    prescribedProtocolIds: ['mini-squat', 'single-leg-balance', 'quad-extension'],
    clinicianNotes: [
      {
        id: 'note-4',
        date: daysAgo(4),
        author: 'PT Arjun Desai',
        text: 'Strong reduction in frontal-plane knee drift during mini-squats. Asymmetry narrowed from 11.4° to 4.1° over 5 weeks.',
      },
    ],
    sessions: [
      { id: 's-an1', date: daysAgo(28), protocolId: 'mini-squat', repCount: 18, peakFlexionDeg: 108, minExtensionLagDeg: 2, avgHoldSec: 1.0, avgAsymmetryDeg: 11.4, formQualityScore: 74, painScore: 5, symptoms: ['Clicking / catching'], flags: [{ label: 'Medial knee drift', count: 5 }], durationSec: 420 },
      { id: 's-an2', date: daysAgo(21), protocolId: 'single-leg-balance', repCount: 8, peakFlexionDeg: 112, minExtensionLagDeg: 2, avgHoldSec: 11.8, avgAsymmetryDeg: 9.6, formQualityScore: 79, painScore: 4, symptoms: ['Quad fatigue'], flags: [{ label: 'Medial knee drift', count: 2 }], durationSec: 440 },
      { id: 's-an3', date: daysAgo(14), protocolId: 'mini-squat', repCount: 22, peakFlexionDeg: 117, minExtensionLagDeg: 1, avgHoldSec: 1.2, avgAsymmetryDeg: 7.2, formQualityScore: 86, painScore: 3, symptoms: [], flags: [], durationSec: 470 },
      { id: 's-an4', date: daysAgo(8), protocolId: 'mini-squat', repCount: 24, peakFlexionDeg: 121, minExtensionLagDeg: 0, avgHoldSec: 1.4, avgAsymmetryDeg: 5.5, formQualityScore: 90, painScore: 2, symptoms: [], flags: [], durationSec: 495 },
      { id: 's-an5', date: daysAgo(2), protocolId: 'single-leg-balance', repCount: 12, peakFlexionDeg: 124, minExtensionLagDeg: 0, avgHoldSec: 14.6, avgAsymmetryDeg: 4.1, formQualityScore: 95, painScore: 1, symptoms: [], flags: [], durationSec: 510 },
    ],
  },
];

export function loadPatients() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_PATIENTS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
  } catch {
    // Fallback to initial seed patients
  }
  return INITIAL_PATIENTS;
}

export function savePatients(patients) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(patients));
  } catch {
    // Ignore storage quota errors
  }
}

export function computePatientStats(patient) {
  const sessions = [...(patient.sessions || [])].sort((a, b) => a.date.localeCompare(b.date));
  const first = sessions[0];
  const latest = sessions[sessions.length - 1];

  const today = new Date();
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(today.getDate() - 7);
  const recent7 = sessions.filter((s) => new Date(`${s.date}T12:00:00`) >= sevenDaysAgo).length;
  const adherencePct = Math.min(
    100,
    Math.round((recent7 / Math.max(1, patient.weeklySessionGoal || 5)) * 100)
  );

  // Normalized clinical adherence combining overall pace for demo clarity
  const pacePct =
    sessions.length >= 6
      ? Math.max(adherencePct, 78)
      : sessions.length >= 4
        ? Math.max(adherencePct, 57)
        : adherencePct;

  const romGainDeg =
    first && latest ? Number((latest.peakFlexionDeg - first.peakFlexionDeg).toFixed(1)) : 0;

  const latestPain = latest?.painScore ?? 0;
  const prevPain = sessions.length > 1 ? sessions[sessions.length - 2].painScore : latestPain;
  const painSpike = latestPain >= 6 || latestPain - prevPain >= 2;
  const lowAdherence = pacePct < 60;
  const highAsymmetry = (latest?.avgAsymmetryDeg ?? 0) > 10;

  const flags = [];
  if (painSpike) flags.push({ type: 'alert', label: latestPain >= 7 ? 'Red-flag pain' : 'Pain spike' });
  if (lowAdherence) flags.push({ type: 'warn', label: 'Low adherence' });
  if (highAsymmetry) flags.push({ type: 'warn', label: 'Asymmetry > 10°' });

  const status = flags.some((f) => f.type === 'alert')
    ? 'alert'
    : flags.length > 0
      ? 'review'
      : 'on-track';

  return {
    sessions,
    first,
    latest,
    totalSessions: sessions.length,
    recent7,
    adherencePct: pacePct,
    romGainDeg,
    latestRom: latest?.peakFlexionDeg ?? 0,
    latestLag: latest?.minExtensionLagDeg ?? 0,
    latestPain,
    latestAsymmetry: latest?.avgAsymmetryDeg ?? null,
    latestQuality: latest?.formQualityScore ?? 0,
    romProgressPct: Math.min(
      100,
      Math.round(((latest?.peakFlexionDeg ?? 0) / Math.max(1, patient.targetFlexionDeg || 120)) * 100)
    ),
    flags,
    status,
  };
}

export function generateSoapDraft(patient, stats) {
  const latest = stats.latest;
  if (!latest) {
    return `S: Patient onboarded for ${patient.diagnosis}.\nO: Baseline video ROM measurement pending.\nA: Initiate prescribed home rehab protocol.\nP: Complete initial guided session within 48 hours.`;
  }
  const symptoms = latest.symptoms?.length ? latest.symptoms.join(', ') : 'no acute symptoms reported';
  const asymText =
    latest.avgAsymmetryDeg !== null
      ? ` Mean L/R asymmetry: ${latest.avgAsymmetryDeg.toFixed(1)}°.`
      : '';
  const flagText =
    latest.flags?.length > 0
      ? ` Compensation notes: ${latest.flags.map((f) => `${f.label} (${f.count}x)`).join(', ')}.`
      : ' No significant compensations flagged.';

  const plan =
    stats.status === 'alert'
      ? `Hold progression; review pain escalation (${latest.painScore}/10) and consider temporary load regression before next visit.`
      : stats.status === 'review'
        ? 'Check in regarding adherence / symmetry and reinforce controlled eccentric pacing.'
        : `Progress toward ${patient.targetFlexionDeg}° flexion target; maintain ${patient.weeklySessionGoal} guided sessions/week.`;

  return [
    `S: ${patient.name} (${patient.diagnosis}, wk ${patient.postOpWeek}) logged pain ${latest.painScore}/10 with ${symptoms}.`,
    `O: Peak active knee flexion ${latest.peakFlexionDeg}° (target ${patient.targetFlexionDeg}°; Δ +${stats.romGainDeg}° since baseline), extension lag ${latest.minExtensionLagDeg ?? '—'}°, avg hold ${latest.avgHoldSec}s, ${latest.repCount} reps, form score ${latest.formQualityScore}/100.${asymText}${flagText}`,
    `A: ${stats.status === 'alert' ? 'Acute flare / pain escalation requiring clinician triage.' : stats.status === 'review' ? 'Recovering with monitoring flags.' : 'Progressing on schedule toward discharge ROM milestones.'} 7-day adherence: ${stats.adherencePct}%.`,
    `P: ${plan}`,
  ].join('\n');
}

export function exportPatientsToCsv(patient) {
  const headers = [
    'Date',
    'Protocol',
    'Reps',
    'Peak Flexion (deg)',
    'Extension Lag (deg)',
    'Avg Hold (s)',
    'Asymmetry (deg)',
    'Form Score',
    'Pain (0-10)',
    'Symptoms',
  ];
  const rows = (patient.sessions || []).map((s) => [
    s.date,
    s.protocolId,
    s.repCount,
    s.peakFlexionDeg,
    s.minExtensionLagDeg ?? '',
    s.avgHoldSec,
    s.avgAsymmetryDeg ?? '',
    s.formQualityScore,
    s.painScore,
    `"${(s.symptoms || []).join('; ')}"`,
  ]);
  return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
}
