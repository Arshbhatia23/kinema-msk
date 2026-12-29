/**
 * Anatomically realistic pose landmark simulator for live interactive demos,
 * investor walkthroughs, and testing without a physical webcam.
 *
 * Drives the exact same extractKneeMetrics -> OneEuroFilter -> RehabStateMachine
 * pipeline as the real MediaPipe Tasks Vision tracker.
 */

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const rad = (deg) => (deg * Math.PI) / 180;

function makeEmptyLandmarks() {
  return Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0, visibility: 0.1 }));
}

function setPt(arr, idx, x, y, z = 0, visibility = 0.96) {
  arr[idx] = { x, y, z, visibility };
}

/**
 * Generates a realistic 33-point MediaPipe-compatible frame at simulation time tSec.
 */
export function generateSimulatedFrame(protocol, injuredSide = 'right', tSec = 0) {
  const lm = makeEmptyLandmarks();
  const isLeft = injuredSide === 'left';

  if (protocol.id === 'heel-slides') {
    // Side-view supine heel slide on floor mat
    const cycle = 7.4;
    const u = (tSec % cycle) / cycle;
    let flexion;
    if (u < 0.28) {
      flexion = 18 + (u / 0.28) * 96; // draw heel in toward 114°
    } else if (u < 0.72) {
      flexion = 114 + Math.sin(u * 18) * 1.4; // steady hold
    } else {
      flexion = 114 - ((u - 0.72) / 0.28) * 96; // slide smoothly out
    }
    const hip = { x: 0.42, y: 0.67 };
    const thighLen = 0.19;
    const shinLen = 0.19;

    // Thigh pitches up as knee flexes
    const thighElevDeg = 8 + (flexion / 120) * 58;
    const knee = {
      x: hip.x + Math.cos(rad(thighElevDeg)) * thighLen,
      y: hip.y - Math.sin(rad(thighElevDeg)) * thighLen,
    };

    // Place ankle along floor line so hip-knee-ankle flexion matches `flexion`
    const internalRad = rad(180 - flexion);
    const thighAngle = Math.atan2(hip.y - knee.y, hip.x - knee.x);
    const shinAngle = thighAngle + internalRad;
    const ankle = {
      x: knee.x + Math.cos(shinAngle) * shinLen,
      y: knee.y + Math.sin(shinAngle) * shinLen,
    };

    const shoulder = { x: 0.18, y: 0.64 };
    const neck = { x: 0.12, y: 0.59 };
    const foot = { x: ankle.x + 0.055, y: ankle.y - 0.03 };

    // Populate torso + active leg + subtle offset contralateral leg
    setPt(lm, 0, neck.x, neck.y, 0, 0.9);
    setPt(lm, 11, shoulder.x, shoulder.y - 0.02, -0.04, 0.92);
    setPt(lm, 12, shoulder.x, shoulder.y + 0.01, 0.04, 0.92);

    const aHip = isLeft ? 23 : 24;
    const aKnee = isLeft ? 25 : 26;
    const aAnkle = isLeft ? 27 : 28;
    const aFoot = isLeft ? 31 : 32;
    const cHip = isLeft ? 24 : 23;
    const cKnee = isLeft ? 26 : 25;
    const cAnkle = isLeft ? 28 : 27;

    setPt(lm, aHip, hip.x, hip.y, 0.03, 0.98);
    setPt(lm, aKnee, knee.x, knee.y, 0.03, 0.98);
    setPt(lm, aAnkle, ankle.x, ankle.y, 0.03, 0.98);
    setPt(lm, aFoot, foot.x, foot.y, 0.03, 0.92);

    // Opposite leg resting flat behind
    setPt(lm, cHip, hip.x - 0.01, hip.y + 0.015, -0.05, 0.42);
    setPt(lm, cKnee, hip.x + thighLen - 0.01, hip.y + 0.02, -0.05, 0.35);
    setPt(lm, cAnkle, hip.x + thighLen + shinLen - 0.02, hip.y + 0.035, -0.05, 0.32);

    return { landmarks: lm, worldLandmarks: null, simulatedTargetDeg: flexion };
  }

  if (protocol.id === 'quad-extension') {
    // Side-view seated long-arc quad extension (chair)
    const cycle = 7.6;
    const u = (tSec % cycle) / cycle;
    const repIdx = Math.floor(tSec / cycle);
    // Slightly improve lag across reps to demonstrate realistic clinical feedback
    const minLag = repIdx % 3 === 1 ? 8 : 3.5;

    let flexion;
    if (u < 0.28) {
      flexion = 86 - (u / 0.28) * (86 - minLag);
    } else if (u < 0.72) {
      flexion = minLag + Math.sin(u * 20) * 1.1;
    } else {
      flexion = minLag + ((u - 0.72) / 0.28) * (86 - minLag);
    }

    const shoulder = { x: 0.33, y: 0.29 };
    const hip = { x: 0.35, y: 0.56 };
    const knee = { x: 0.56, y: 0.56 };
    const shinLen = 0.22;

    const internalRad = rad(180 - flexion);
    const thighAngle = Math.atan2(hip.y - knee.y, hip.x - knee.x);
    const shinAngle = thighAngle - internalRad;
    const ankle = {
      x: knee.x + Math.cos(shinAngle) * shinLen,
      y: knee.y + Math.sin(shinAngle) * shinLen,
    };

    setPt(lm, 0, 0.35, 0.17, 0, 0.9);
    setPt(lm, 11, shoulder.x, shoulder.y, -0.04, 0.92);
    setPt(lm, 12, shoulder.x, shoulder.y + 0.01, 0.04, 0.92);

    const aHip = isLeft ? 23 : 24;
    const aKnee = isLeft ? 25 : 26;
    const aAnkle = isLeft ? 27 : 28;
    const aFoot = isLeft ? 31 : 32;
    const cHip = isLeft ? 24 : 23;
    const cKnee = isLeft ? 26 : 25;
    const cAnkle = isLeft ? 28 : 27;

    setPt(lm, aHip, hip.x, hip.y, 0.03, 0.98);
    setPt(lm, aKnee, knee.x, knee.y, 0.03, 0.98);
    setPt(lm, aAnkle, ankle.x, ankle.y, 0.03, 0.98);
    setPt(lm, aFoot, ankle.x + 0.035, ankle.y - 0.035, 0.03, 0.9);

    // Opposite leg stays bent down
    setPt(lm, cHip, hip.x - 0.015, hip.y + 0.01, -0.05, 0.45);
    setPt(lm, cKnee, knee.x - 0.015, knee.y + 0.01, -0.05, 0.38);
    setPt(lm, cAnkle, knee.x - 0.015, knee.y + 0.22, -0.05, 0.35);

    return { landmarks: lm, worldLandmarks: null, simulatedTargetDeg: flexion };
  }

  if (protocol.id === 'mini-squat') {
    // Front view bilateral squat with realistic slight asymmetry & valgus wave
    const cycle = 5.6;
    const u = (tSec % cycle) / cycle;
    const depthFactor =
      u < 0.38
        ? u / 0.38
        : u < 0.62
          ? 1
          : 1 - (u - 0.62) / 0.38;
    const eased = 0.5 - 0.5 * Math.cos(depthFactor * Math.PI);

    const dropY = eased * 0.125;
    const kneeFlexRight = 8 + eased * 61;
    const kneeFlexLeft = 8 + eased * (isLeft ? 58 : 66);
    const valgusWave = Math.sin(tSec * 1.1) > 0.6 ? 0.022 * eased : 0.006 * eased;

    const headY = 0.13 + dropY;
    const shY = 0.25 + dropY;
    const hipY = 0.48 + dropY;
    const kneeY = 0.69 + dropY * 0.25;
    const ankleY = 0.89;

    setPt(lm, 0, 0.5, headY, 0, 0.98);
    setPt(lm, 11, 0.59, shY, 0, 0.96);
    setPt(lm, 12, 0.41, shY, 0, 0.96);

    // Right leg (screen-left)
    const rHipX = 0.44;
    const rAnkleX = 0.41;
    const rKneeX = 0.425 + (!isLeft ? valgusWave : 0.004 * eased) - eased * 0.012;
    // Left leg (screen-right)
    const lHipX = 0.56;
    const lAnkleX = 0.59;
    const lKneeX = 0.575 - (isLeft ? valgusWave : 0.004 * eased) + eased * 0.012;

    setPt(lm, 24, rHipX, hipY, 0, 0.98);
    setPt(lm, 26, rKneeX, kneeY, -0.05, 0.98);
    setPt(lm, 28, rAnkleX, ankleY, 0, 0.98);
    setPt(lm, 32, rAnkleX - 0.01, ankleY + 0.025, 0, 0.9);

    setPt(lm, 23, lHipX, hipY, 0, 0.98);
    setPt(lm, 25, lKneeX, kneeY, -0.05, 0.98);
    setPt(lm, 27, lAnkleX, ankleY, 0, 0.98);
    setPt(lm, 31, lAnkleX + 0.01, ankleY + 0.025, 0, 0.9);

    // Construct world landmarks that preserve accurate true flexion degrees
    const world = lm.map((pt) => ({ x: pt.x - 0.5, y: pt.y - 0.5, z: pt.z }));
    const setWorldFlex = (hipIdx, kneeIdx, ankleIdx, flexDeg, xBase) => {
      const thigh = 0.42;
      const shin = 0.42;
      const half = rad(flexDeg / 2);
      world[hipIdx] = { x: xBase, y: 0, z: 0 };
      world[kneeIdx] = { x: xBase, y: Math.cos(half) * thigh, z: -Math.sin(half) * thigh };
      world[ankleIdx] = {
        x: xBase,
        y: Math.cos(half) * (thigh + shin),
        z: 0,
      };
    };
    setWorldFlex(24, 26, 28, kneeFlexRight, -0.1);
    setWorldFlex(23, 25, 27, kneeFlexLeft, 0.1);

    return {
      landmarks: lm,
      worldLandmarks: world,
      simulatedTargetDeg: isLeft ? kneeFlexLeft : kneeFlexRight,
    };
  }

  // Default: single-leg balance hold
  const sway = Math.sin(tSec * 1.4) * 0.008;
  const kneeBend = 23.5 + Math.sin(tSec * 0.8) * 2.2;
  const valgusSway = clamp(Math.sin(tSec * 0.5) * 0.015, -0.006, 0.02);

  const standX = isLeft ? 0.55 : 0.45;
  const liftedX = isLeft ? 0.41 : 0.59;
  setPt(lm, 0, 0.5 + sway, 0.14, 0, 0.97);
  setPt(lm, 11, 0.59 + sway, 0.25, 0, 0.95);
  setPt(lm, 12, 0.41 + sway, 0.25, 0, 0.95);

  const aHip = isLeft ? 23 : 24;
  const aKnee = isLeft ? 25 : 26;
  const aAnkle = isLeft ? 27 : 28;
  const cHip = isLeft ? 24 : 23;
  const cKnee = isLeft ? 26 : 25;
  const cAnkle = isLeft ? 28 : 27;

  setPt(lm, aHip, standX, 0.49, 0, 0.98);
  setPt(lm, aKnee, standX + (isLeft ? -valgusSway : valgusSway), 0.7, -0.04, 0.98);
  setPt(lm, aAnkle, standX, 0.9, 0, 0.98);

  setPt(lm, cHip, liftedX, 0.49, 0, 0.95);
  setPt(lm, cKnee, liftedX, 0.63, -0.08, 0.92);
  setPt(lm, cAnkle, liftedX, 0.76, 0.05, 0.9);

  const world = lm.map((pt) => ({ x: pt.x - 0.5, y: pt.y - 0.5, z: pt.z }));
  const half = rad(kneeBend / 2);
  world[aHip] = { x: 0, y: 0, z: 0 };
  world[aKnee] = { x: 0, y: Math.cos(half) * 0.42, z: -Math.sin(half) * 0.42 };
  world[aAnkle] = { x: 0, y: Math.cos(half) * 0.84, z: 0 };
  // Give contralateral hip/knee/ankle matching standing orientation so asymmetry stays clean
  world[cHip] = { x: 0.2, y: 0, z: 0 };
  world[cKnee] = { x: 0.2, y: 0.36, z: -0.22 };
  world[cAnkle] = { x: 0.2, y: 0.56, z: 0.08 };

  return { landmarks: lm, worldLandmarks: world, simulatedTargetDeg: kneeBend };
}
