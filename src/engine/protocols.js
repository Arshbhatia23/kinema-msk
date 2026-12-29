/**
 * Declarative knee & ACL rehabilitation protocol definitions.
 *
 * Clinical angle convention used throughout Kinema:
 *   kneeFlexionDeg = 180 - internalAngle(hip, knee, ankle)
 *   - 0°   = fully straight knee (terminal extension)
 *   - 90°  = right-angle knee bend
 *   - 130° = deep heel-to-glute flexion
 *
 * This matches how physiotherapists read a handheld goniometer, unlike raw
 * MediaPipe internal angles (which report 180° for straight legs).
 */

export const KNEE_PROTOCOLS = [
  {
    id: 'heel-slides',
    name: 'Heel Slide',
    shortName: 'Heel Slide',
    category: 'ROM Progression',
    phase: 'Weeks 0–4 · Early Post-Op',
    type: 'flexion',
    cameraView: 'side',
    targetSets: 3,
    targetReps: 10,
    targetHoldSec: 3,
    targetFlexionDeg: 115,
    baselineStartDeg: 25,
    restThresholdDeg: 35,
    peakThresholdDeg: 85,
    minVisibility: 0.45,
    minDwellMs: 180,
    minEccentricMs: 700,
    setupCue:
      'Place phone 1.5–2m to your injured side at seat/floor height so hip, knee, and ankle stay visible.',
    instruction:
      'Slide your heel slowly toward your hip until you feel a firm, tolerable stretch. Hold, then glide back out with control.',
    clinicalNote:
      'Primary metric: Peak active knee flexion (°). Monitor end-range hesitation and pain ≥ 6/10.',
  },
  {
    id: 'quad-extension',
    name: 'Seated Knee Extension (LAQ)',
    shortName: 'Knee Extension',
    category: 'Extension & Quad Activation',
    phase: 'Weeks 2–6 · Strength Restoration',
    type: 'extension',
    cameraView: 'side',
    targetSets: 3,
    targetReps: 10,
    targetHoldSec: 3,
    targetExtensionLagDeg: 5,
    targetFlexionDeg: 90,
    baselineStartDeg: 80,
    restThresholdDeg: 65,
    peakThresholdDeg: 15,
    minVisibility: 0.45,
    minDwellMs: 180,
    minEccentricMs: 900,
    setupCue:
      'Sit upright in a chair with your injured side facing the camera. Ensure hip, knee, and ankle are in profile.',
    instruction:
      'Straighten your knee smoothly until the leg is fully locked. Hold firmly to engage the quad, then lower slowly.',
    clinicalNote:
      'Primary metric: Extension lag (° away from 0° full straight) and terminal hold duration.',
  },
  {
    id: 'mini-squat',
    name: 'Rehab Mini-Squat',
    shortName: 'Mini-Squat',
    category: 'Symmetry & Load Tolerance',
    phase: 'Weeks 4–12 · Return to Load',
    type: 'squat',
    cameraView: 'front',
    targetSets: 3,
    targetReps: 8,
    targetHoldSec: 1,
    targetFlexionDeg: 70,
    baselineStartDeg: 12,
    restThresholdDeg: 22,
    peakThresholdDeg: 55,
    maxAsymmetryDeg: 8,
    maxValgusDeg: 12,
    minVisibility: 0.5,
    minDwellMs: 160,
    minEccentricMs: 850,
    setupCue:
      'Face the camera directly from 2–2.5m away so both hips, knees, and ankles fit inside the frame.',
    instruction:
      'Lower evenly between both legs keeping knees tracking over your second toe. Pause briefly and drive smoothly up.',
    clinicalNote:
      'Primary metrics: Bilateral flexion symmetry (Δ°), valgus drift, and controlled eccentric tempo.',
  },
  {
    id: 'single-leg-balance',
    name: 'Single-Leg Control Hold',
    shortName: 'Balance Hold',
    category: 'Neuromuscular Control',
    phase: 'Weeks 6–12 · Stability',
    type: 'hold',
    cameraView: 'front',
    targetSets: 3,
    targetReps: 4,
    targetHoldSec: 15,
    targetFlexionDeg: 25,
    baselineStartDeg: 8,
    restThresholdDeg: 12,
    peakThresholdDeg: 18,
    maxValgusDeg: 10,
    minVisibility: 0.5,
    minDwellMs: 250,
    minEccentricMs: 400,
    setupCue:
      'Face the camera straight on from 2–2.5m away with full body visible and a stable chair nearby for support.',
    instruction:
      'Stand tall on your injured leg with a soft 20–25° knee bend. Keep your hip level and prevent the knee from drifting inward.',
    clinicalNote:
      'Primary metrics: Continuous stable hold time (s) and frontal-plane knee valgus stability.',
  },
];

export const PROTOCOL_BY_ID = Object.fromEntries(
  KNEE_PROTOCOLS.map((protocol) => [protocol.id, protocol])
);

export const SYMPTOM_TAGS = [
  'Mild stiffness',
  'Post-session swelling',
  'Clicking / catching',
  'End-range tightness',
  'Quad fatigue',
  'Feels unstable',
];

export function getProtocolById(id) {
  return PROTOCOL_BY_ID[id] || KNEE_PROTOCOLS[0];
}
