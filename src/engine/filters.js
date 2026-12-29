/**
 * Signal processing & 3D/2D biomechanical angle calculations.
 *
 * Improvements over the original 2021 notebook math:
 * - True 3D vector dot-product angles using MediaPipe world landmarks (with 2D fallback)
 * - Clinical goniometer convention (0° = straight leg, 135° = deep flexion)
 * - One-Euro adaptive low-pass filter (smooth during slow holds, snappy during movement)
 * - Explicit landmark visibility gating instead of bare try/except
 */

function smoothingFactor(te, cutoff) {
  const r = 2 * Math.PI * cutoff * te;
  return r / (r + 1);
}

function exponentialSmoothing(a, x, xPrev) {
  return a * x + (1 - a) * xPrev;
}

export class OneEuroFilter {
  constructor(minCutoff = 1.15, beta = 0.035, dCutoff = 1.0) {
    this.minCutoff = minCutoff;
    this.beta = beta;
    this.dCutoff = dCutoff;
    this.xPrev = null;
    this.dxPrev = 0;
    this.tPrev = null;
  }

  reset() {
    this.xPrev = null;
    this.dxPrev = 0;
    this.tPrev = null;
  }

  filter(value, timestampMs) {
    if (!Number.isFinite(value)) return this.xPrev ?? 0;
    if (this.xPrev === null || this.tPrev === null) {
      this.xPrev = value;
      this.tPrev = timestampMs;
      return value;
    }

    const te = Math.max(0.008, (timestampMs - this.tPrev) / 1000);
    const aD = smoothingFactor(te, this.dCutoff);
    const dx = (value - this.xPrev) / te;
    const dxHat = exponentialSmoothing(aD, dx, this.dxPrev);

    const cutoff = this.minCutoff + this.beta * Math.abs(dxHat);
    const a = smoothingFactor(te, cutoff);
    const xHat = exponentialSmoothing(a, value, this.xPrev);

    this.xPrev = xHat;
    this.dxPrev = dxHat;
    this.tPrev = timestampMs;
    return xHat;
  }
}

/**
 * Computes the internal joint angle (0–180°) at vertex b for points a-b-c.
 * Automatically uses 3D vectors when z coordinates are provided.
 */
export function calculateJointAngle(a, b, c, use3D = false) {
  if (!a || !b || !c) return null;

  const baX = a.x - b.x;
  const baY = a.y - b.y;
  const baZ = use3D ? (a.z ?? 0) - (b.z ?? 0) : 0;

  const bcX = c.x - b.x;
  const bcY = c.y - b.y;
  const bcZ = use3D ? (c.z ?? 0) - (b.z ?? 0) : 0;

  const magBA = Math.hypot(baX, baY, baZ);
  const magBC = Math.hypot(bcX, bcY, bcZ);
  if (magBA < 1e-6 || magBC < 1e-6) return null;

  const dot = baX * bcX + baY * bcY + baZ * bcZ;
  const cosAngle = Math.min(1, Math.max(-1, dot / (magBA * magBC)));
  return (Math.acos(cosAngle) * 180) / Math.PI;
}

/**
 * Converts internal hip-knee-ankle angle into clinical knee flexion:
 * 0° = full extension (straight), 140° = deep bend.
 */
export function toClinicalKneeFlexion(internalAngleDeg) {
  if (!Number.isFinite(internalAngleDeg)) return null;
  return Math.max(0, Math.min(155, 180 - internalAngleDeg));
}

/**
 * Estimates frontal-plane medial knee drift (valgus proxy) in degrees.
 * Positive value indicates the knee drifts inward toward the body midline.
 */
export function calculateKneeValgusProxy(hip, knee, ankle, side = 'right') {
  if (!hip || !knee || !ankle) return 0;
  const dyTotal = ankle.y - hip.y;
  if (Math.abs(dyTotal) < 0.04) return 0;

  // Expected X of knee along the straight hip-to-ankle line
  const t = (knee.y - hip.y) / dyTotal;
  const lineX = hip.x + (ankle.x - hip.x) * t;
  const dx = knee.x - lineX;
  const segmentLen = Math.hypot(knee.x - hip.x, knee.y - hip.y) || 0.001;
  const rawDeg = (Math.atan2(dx, segmentLen) * 180) / Math.PI;

  // In standard normalized image coords (x grows rightward):
  // Person facing camera: their RIGHT leg sits on screen-LEFT (inward = +x)
  //                       their LEFT leg sits on screen-RIGHT (inward = -x)
  const inwardSigned = side === 'right' ? rawDeg : -rawDeg;
  return Math.max(-25, Math.min(35, inwardSigned));
}

export const LANDMARK_INDEX = {
  LEFT_SHOULDER: 11,
  RIGHT_SHOULDER: 12,
  LEFT_HIP: 23,
  RIGHT_HIP: 24,
  LEFT_KNEE: 25,
  RIGHT_KNEE: 26,
  LEFT_ANKLE: 27,
  RIGHT_ANKLE: 28,
  LEFT_HEEL: 29,
  RIGHT_HEEL: 30,
  LEFT_FOOT_INDEX: 31,
  RIGHT_FOOT_INDEX: 32,
};

/**
 * Extracts clinical knee biomechanics from a pose frame (MediaPipe or Simulator).
 */
export function extractKneeMetrics({
  landmarks,
  worldLandmarks = null,
  injuredSide = 'right',
  minVisibility = 0.45,
  cameraView = 'side',
}) {
  if (!landmarks || landmarks.length < 29) {
    return { quality: 'no-person', reason: 'Step back until your leg is fully in frame.' };
  }

  const pickLeg = (side) => {
    const isLeft = side === 'left';
    const hipIdx = isLeft ? LANDMARK_INDEX.LEFT_HIP : LANDMARK_INDEX.RIGHT_HIP;
    const kneeIdx = isLeft ? LANDMARK_INDEX.LEFT_KNEE : LANDMARK_INDEX.RIGHT_KNEE;
    const ankleIdx = isLeft ? LANDMARK_INDEX.LEFT_ANKLE : LANDMARK_INDEX.RIGHT_ANKLE;

    const hip2d = landmarks[hipIdx];
    const knee2d = landmarks[kneeIdx];
    const ankle2d = landmarks[ankleIdx];

    const minVis = Math.min(
      hip2d?.visibility ?? 1,
      knee2d?.visibility ?? 1,
      ankle2d?.visibility ?? 1
    );

    const hasWorld =
      Array.isArray(worldLandmarks) &&
      worldLandmarks[hipIdx] &&
      worldLandmarks[kneeIdx] &&
      worldLandmarks[ankleIdx];

    const internal2d = calculateJointAngle(hip2d, knee2d, ankle2d, false);
    const internal3d = hasWorld
      ? calculateJointAngle(
          worldLandmarks[hipIdx],
          worldLandmarks[kneeIdx],
          worldLandmarks[ankleIdx],
          true
        )
      : null;

    // Use pure 3D world angle when available so front-view squats are not
    // distorted by 2D foreshortening; fall back to 2D otherwise.
    const activeInternal = internal3d !== null ? internal3d : internal2d;

    const flexionDeg = toClinicalKneeFlexion(activeInternal);
    const valgusDeg =
      cameraView === 'front'
        ? calculateKneeValgusProxy(hip2d, knee2d, ankle2d, side)
        : 0;

    return {
      side,
      hip: hip2d,
      knee: knee2d,
      ankle: ankle2d,
      minVis,
      flexionDeg,
      internalDeg: activeInternal,
      valgusDeg,
      is3D: internal3d !== null,
      visible: minVis >= minVisibility && flexionDeg !== null,
    };
  };

  const right = pickLeg('right');
  const left = pickLeg('left');
  const active = injuredSide === 'left' ? left : right;
  const contralateral = injuredSide === 'left' ? right : left;

  if (!active.visible) {
    return {
      quality: 'low-confidence',
      reason: `Cannot clearly track ${injuredSide} hip, knee, and ankle. Adjust lighting or step back.`,
      active,
      contralateral,
    };
  }

  const inBounds = (pt) => pt.x >= 0.02 && pt.x <= 0.98 && pt.y >= 0.02 && pt.y <= 0.98;
  if (!inBounds(active.hip) || !inBounds(active.knee) || !inBounds(active.ankle)) {
    return {
      quality: 'out-of-frame',
      reason: 'Keep hip, knee, and ankle inside the camera guide.',
      active,
      contralateral,
    };
  }

  const isBilateralCompare = cameraView === 'front';
  const asymmetryDeg =
    isBilateralCompare &&
    contralateral.visible &&
    active.flexionDeg !== null &&
    contralateral.flexionDeg !== null
      ? active.flexionDeg - contralateral.flexionDeg
      : null;

  return {
    quality: 'ready',
    reason: null,
    is3D: active.is3D,
    left,
    right,
    active,
    contralateral,
    activeFlexionDeg: active.flexionDeg,
    contralateralFlexionDeg: contralateral.visible ? contralateral.flexionDeg : null,
    asymmetryDeg,
    absAsymmetryDeg: asymmetryDeg !== null ? Math.abs(asymmetryDeg) : null,
    valgusDeg: active.valgusDeg,
  };
}
