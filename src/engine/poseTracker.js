/**
 * Client-side MediaPipe Tasks Vision wrapper + clinical goniometer canvas renderer.
 *
 * Video frames are processed 100% locally in the browser using WebGL/WASM so no
 * patient video ever leaves the device.
 */

import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision';
import { LANDMARK_INDEX } from './filters';

const MEDIAPIPE_WASM_CDN =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304/wasm';
const POSE_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

let cachedLandmarkerPromise = null;

export async function getPoseLandmarker() {
  if (!cachedLandmarkerPromise) {
    cachedLandmarkerPromise = (async () => {
      const vision = await FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_CDN);
      try {
        return await PoseLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: POSE_MODEL_URL,
            delegate: 'GPU',
          },
          runningMode: 'VIDEO',
          numPoses: 1,
          minPoseDetectionConfidence: 0.5,
          minPosePresenceConfidence: 0.5,
          minTrackingConfidence: 0.5,
        });
      } catch {
        return await PoseLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: POSE_MODEL_URL,
            delegate: 'CPU',
          },
          runningMode: 'VIDEO',
          numPoses: 1,
          minPoseDetectionConfidence: 0.5,
          minPosePresenceConfidence: 0.5,
          minTrackingConfidence: 0.5,
        });
      }
    })();
  }

  try {
    return await cachedLandmarkerPromise;
  } catch (err) {
    cachedLandmarkerPromise = null;
    throw err;
  }
}

const TORSO_CONNECTIONS = [
  [LANDMARK_INDEX.LEFT_SHOULDER, LANDMARK_INDEX.RIGHT_SHOULDER],
  [LANDMARK_INDEX.LEFT_SHOULDER, LANDMARK_INDEX.LEFT_HIP],
  [LANDMARK_INDEX.RIGHT_SHOULDER, LANDMARK_INDEX.RIGHT_HIP],
  [LANDMARK_INDEX.LEFT_HIP, LANDMARK_INDEX.RIGHT_HIP],
];

/**
 * Draws clean clinical skeleton, subtle reference posture guides, and a
 * protractor-style goniometer arc directly over the injured knee joint.
 */
export function drawClinicalOverlay({
  ctx,
  width,
  height,
  landmarks,
  metrics,
  injuredSide = 'right',
  protocol,
  snapshot,
  isSimulated = false,
  mirrored = false,
}) {
  ctx.clearRect(0, 0, width, height);

  if (isSimulated) {
    drawStudioBackdrop(ctx, width, height, protocol);
  }

  if (!landmarks || landmarks.length < 29) return;

  const toPx = (pt) => ({
    x: (mirrored ? 1 - pt.x : pt.x) * width,
    y: pt.y * height,
  });

  // Draw head silhouette softly for simulated view clarity
  if (isSimulated && landmarks[0]?.visibility > 0.5) {
    const head = toPx(landmarks[0]);
    const headR = Math.max(16, Math.min(width, height) * 0.048);
    ctx.save();
    ctx.beginPath();
    ctx.arc(head.x, head.y, headR, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.strokeStyle = 'rgba(226, 236, 233, 0.45)';
    ctx.lineWidth = 2;
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Draw subtle torso segments
  ctx.save();
  ctx.strokeStyle = 'rgba(218, 228, 225, 0.55)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (const [a, b] of TORSO_CONNECTIONS) {
    const p1 = landmarks[a];
    const p2 = landmarks[b];
    if (!p1 || !p2 || (p1.visibility ?? 1) < 0.35 || (p2.visibility ?? 1) < 0.35) continue;
    const s = toPx(p1);
    const e = toPx(p2);
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.lineTo(e.x, e.y);
    ctx.stroke();
  }
  ctx.restore();

  const drawLeg = (side, isActive) => {
    const isLeft = side === 'left';
    const hip = landmarks[isLeft ? LANDMARK_INDEX.LEFT_HIP : LANDMARK_INDEX.RIGHT_HIP];
    const knee = landmarks[isLeft ? LANDMARK_INDEX.LEFT_KNEE : LANDMARK_INDEX.RIGHT_KNEE];
    const ankle = landmarks[isLeft ? LANDMARK_INDEX.LEFT_ANKLE : LANDMARK_INDEX.RIGHT_ANKLE];
    const foot = landmarks[isLeft ? LANDMARK_INDEX.LEFT_FOOT_INDEX : LANDMARK_INDEX.RIGHT_FOOT_INDEX];

    if (!hip || !knee || !ankle) return;
    if ((knee.visibility ?? 1) < 0.25) return;

    const pHip = toPx(hip);
    const pKnee = toPx(knee);
    const pAnkle = toPx(ankle);

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (isActive) {
      // Soft outer halo for legibility on noisy home backgrounds
      ctx.beginPath();
      ctx.moveTo(pHip.x, pHip.y);
      ctx.lineTo(pKnee.x, pKnee.y);
      ctx.lineTo(pAnkle.x, pAnkle.y);
      ctx.strokeStyle = 'rgba(15, 92, 82, 0.28)';
      ctx.lineWidth = 12;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(pHip.x, pHip.y);
      ctx.lineTo(pKnee.x, pKnee.y);
      ctx.lineTo(pAnkle.x, pAnkle.y);
      const toneColor =
        snapshot?.liveTone === 'warn'
          ? '#F0A44B'
          : snapshot?.phase === 'hold'
            ? '#34D399'
            : '#2DD4BF';
      ctx.strokeStyle = toneColor;
      ctx.lineWidth = 4.5;
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(pHip.x, pHip.y);
      ctx.lineTo(pKnee.x, pKnee.y);
      ctx.lineTo(pAnkle.x, pAnkle.y);
      ctx.strokeStyle = 'rgba(182, 198, 194, 0.48)';
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    if (foot && (foot.visibility ?? 0) > 0.45) {
      const pFoot = toPx(foot);
      ctx.beginPath();
      ctx.moveTo(pAnkle.x, pAnkle.y);
      ctx.lineTo(pFoot.x, pFoot.y);
      ctx.strokeStyle = isActive ? '#2DD4BF' : 'rgba(182, 198, 194, 0.45)';
      ctx.lineWidth = isActive ? 3.5 : 2.5;
      ctx.stroke();
    }

    // Joint markers
    [pHip, pKnee, pAnkle].forEach((pt, i) => {
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, isActive ? (i === 1 ? 7 : 5) : 3.5, 0, Math.PI * 2);
      ctx.fillStyle = isActive ? '#FFFFFF' : 'rgba(218, 228, 225, 0.72)';
      ctx.fill();
      if (isActive) {
        ctx.strokeStyle = '#0F5C52';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
    });

    ctx.restore();
  };

  const oppositeSide = injuredSide === 'left' ? 'right' : 'left';
  drawLeg(oppositeSide, false);
  drawLeg(injuredSide, true);

  // Draw clinical protractor arc goniometer on the injured knee
  if (metrics?.quality === 'ready' && metrics.active?.knee) {
    const pHip = toPx(metrics.active.hip);
    const pKnee = toPx(metrics.active.knee);
    const pAnkle = toPx(metrics.active.ankle);

    const a1 = Math.atan2(pHip.y - pKnee.y, pHip.x - pKnee.x);
    const a2 = Math.atan2(pAnkle.y - pKnee.y, pAnkle.x - pKnee.x);
    let diff = a2 - a1;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;

    const radius = Math.max(28, Math.min(54, Math.min(width, height) * 0.095));
    const displayDeg = Math.round(snapshot?.activeFlexionDeg ?? metrics.activeFlexionDeg ?? 0);

    ctx.save();
    // Translucent wedge
    ctx.beginPath();
    ctx.moveTo(pKnee.x, pKnee.y);
    ctx.arc(pKnee.x, pKnee.y, radius, a1, a1 + diff, diff < 0);
    ctx.closePath();
    ctx.fillStyle =
      snapshot?.liveTone === 'warn'
        ? 'rgba(240, 164, 75, 0.22)'
        : 'rgba(45, 212, 191, 0.20)';
    ctx.fill();

    // Crisp arc edge
    ctx.beginPath();
    ctx.arc(pKnee.x, pKnee.y, radius, a1, a1 + diff, diff < 0);
    ctx.strokeStyle =
      snapshot?.liveTone === 'warn'
        ? 'rgba(240, 164, 75, 0.95)'
        : 'rgba(94, 234, 212, 0.95)';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Hold progress ring outside knee arc when holding
    if (snapshot?.holdProgress > 0) {
      ctx.beginPath();
      ctx.arc(
        pKnee.x,
        pKnee.y,
        radius + 9,
        -Math.PI / 2,
        -Math.PI / 2 + Math.PI * 2 * snapshot.holdProgress
      );
      ctx.strokeStyle = '#34D399';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    // Crisp degree pill positioned cleanly away from bone overlap
    const labelAngle = a1 + diff / 2 + Math.PI;
    const lx = pKnee.x + Math.cos(labelAngle) * (radius + 32);
    const ly = pKnee.y + Math.sin(labelAngle) * (radius + 32);
    const safeX = Math.max(46, Math.min(width - 46, lx));
    const safeY = Math.max(30, Math.min(height - 30, ly));
    const label = `${displayDeg}°`;

    ctx.font = '600 14px "JetBrains Mono", monospace';
    const textW = ctx.measureText(label).width;
    const pillW = textW + 20;
    const pillH = 26;

    roundRect(ctx, safeX - pillW / 2, safeY - pillH / 2, pillW, pillH, 13);
    ctx.fillStyle = 'rgba(13, 25, 22, 0.88)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(94, 234, 212, 0.45)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, safeX, safeY + 0.5);

    ctx.restore();
  }
}

function drawStudioBackdrop(ctx, width, height, protocol) {
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, '#12211E');
  grad.addColorStop(0.75, '#0F1B18');
  grad.addColorStop(1, '#182A26');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Clean subtle horizon line representing floor / exam mat
  const floorY =
    protocol?.id === 'heel-slides'
      ? height * 0.72
      : protocol?.id === 'quad-extension'
        ? height * 0.82
        : height * 0.91;

  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(width * 0.08, floorY);
  ctx.lineTo(width * 0.92, floorY);
  ctx.stroke();

  // Optional mat/chair reference outline for instant visual orientation
  if (protocol?.id === 'heel-slides') {
    ctx.fillStyle = 'rgba(45, 212, 191, 0.08)';
    ctx.fillRect(width * 0.1, floorY, width * 0.78, 8);
  } else if (protocol?.id === 'quad-extension') {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(width * 0.25, height * 0.26);
    ctx.lineTo(width * 0.28, height * 0.59);
    ctx.lineTo(width * 0.53, height * 0.59);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(width * 0.31, height * 0.59);
    ctx.lineTo(width * 0.31, floorY);
    ctx.moveTo(width * 0.49, height * 0.59);
    ctx.lineTo(width * 0.49, floorY);
    ctx.stroke();
  }

  // Subtle corner alignment ticks (camera framing guide)
  const pad = Math.min(width, height) * 0.055;
  const tick = 18;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.lineWidth = 1.5;
  const corners = [
    [pad, pad, 1, 1],
    [width - pad, pad, -1, 1],
    [pad, height - pad, 1, -1],
    [width - pad, height - pad, -1, -1],
  ];
  for (const [cx, cy, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx + dx * tick, cy);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx, cy + dy * tick);
    ctx.stroke();
  }

  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}
