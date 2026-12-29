/**
 * Config-driven rehab movement state machine.
 *
 * Emits structured clinical telemetry per repetition instead of a bare counter:
 * - peakRomDeg (max flexion or min extension lag)
 * - concentricMs / eccentricMs / holdAchievedMs
 * - asymmetryDeg vs contralateral leg
 * - valgusPeakDeg
 * - compensationFlags (actionable form cues for patient + PT review)
 */

export class RehabStateMachine {
  constructor(protocol) {
    this.protocol = protocol;
    this.reset();
  }

  setProtocol(protocol) {
    this.protocol = protocol;
    this.reset();
  }

  reset() {
    this.phase = 'rest'; // 'rest' | 'active' | 'hold' | 'return'
    this.phaseEnteredAt = null;
    this.repStartAt = null;
    this.holdStartAt = null;
    this.returnStartAt = null;
    this.concentricMs = 0;
    this.holdAccumMs = 0;
    this.peakFlexion = 0;
    this.minFlexion = 180;
    this.peakValgus = 0;
    this.asymSamples = [];
    this.reps = [];
    this.lastEvent = null;
    this.sessionStartAt = null;
    this.sessionBestFlexion = 0;
    this.sessionMinLag = 180;
    this.liveCue = 'Move into starting position to begin.';
    this.liveTone = 'neutral'; // 'neutral' | 'good' | 'warn'
  }

  update(sample, timestampMs) {
    if (!sample || sample.quality !== 'ready') {
      this.liveCue = sample?.reason || 'Waiting for clear view of the knee.';
      this.liveTone = 'warn';
      return this.snapshot(sample, timestampMs);
    }

    if (this.sessionStartAt === null) {
      this.sessionStartAt = timestampMs;
    }

    const angle = sample.activeFlexionDeg;
    const p = this.protocol;

    this.sessionBestFlexion = Math.max(this.sessionBestFlexion, angle);
    this.sessionMinLag = Math.min(this.sessionMinLag, angle);

    if (sample.absAsymmetryDeg !== null) {
      this.asymSamples.push(sample.absAsymmetryDeg);
    }
    if (Math.abs(sample.valgusDeg || 0) > Math.abs(this.peakValgus)) {
      this.peakValgus = sample.valgusDeg || 0;
    }

    if (p.type === 'extension') {
      this._stepExtension(angle, sample, timestampMs);
    } else if (p.type === 'hold') {
      this._stepHold(angle, sample, timestampMs);
    } else {
      this._stepFlexionOrSquat(angle, sample, timestampMs);
    }

    return this.snapshot(sample, timestampMs);
  }

  _stepFlexionOrSquat(angle, sample, ts) {
    const p = this.protocol;
    const targetHoldMs = p.targetHoldSec * 1000;

    if (this.phase === 'rest') {
      if (angle <= p.restThresholdDeg) {
        this.liveCue = p.type === 'squat' ? 'Ready — lower smoothly with even weight.' : 'Ready — slide heel slowly toward hip.';
        this.liveTone = 'neutral';
      } else if (angle > p.restThresholdDeg + 4) {
        this.phase = 'active';
        this.repStartAt = ts;
        this.phaseEnteredAt = ts;
        this.peakFlexion = angle;
        this.peakValgus = sample.valgusDeg || 0;
        this.asymSamples = sample.absAsymmetryDeg !== null ? [sample.absAsymmetryDeg] : [];
        this.holdAccumMs = 0;
        this.liveCue = p.type === 'squat' ? 'Lower smoothly toward target depth…' : 'Keep drawing your heel inward slowly…';
        this.liveTone = 'neutral';
      }
      return;
    }

    if (this.phase === 'active') {
      this.peakFlexion = Math.max(this.peakFlexion, angle);

      if (p.type === 'squat' && sample.valgusDeg > (p.maxValgusDeg ?? 12)) {
        this.liveCue = 'Gently guide your knee outward over your toes.';
        this.liveTone = 'warn';
      } else if (angle >= p.peakThresholdDeg) {
        if (ts - this.phaseEnteredAt >= p.minDwellMs || angle >= p.peakThresholdDeg + 6) {
          this.phase = 'hold';
          this.holdStartAt = ts;
          this.concentricMs = ts - this.repStartAt;
          this.liveCue =
            targetHoldMs > 1200
              ? `Great depth — hold steady for ${p.targetHoldSec}s.`
              : 'Depth reached — pause and press evenly up.';
          this.liveTone = 'good';
        }
      } else if (angle <= p.restThresholdDeg - 3 && ts - this.repStartAt > 1200) {
        // Incomplete attempt returned early
        this.phase = 'rest';
        this.liveCue = `Try bending past ${p.peakThresholdDeg}° before returning.`;
        this.liveTone = 'warn';
      }
      return;
    }

    if (this.phase === 'hold') {
      this.peakFlexion = Math.max(this.peakFlexion, angle);
      this.holdAccumMs = ts - this.holdStartAt;

      if (angle < p.peakThresholdDeg - 8) {
        this.phase = 'return';
        this.returnStartAt = ts;
        this.liveCue = 'Return slowly to starting position.';
        this.liveTone = 'neutral';
      } else if (this.holdAccumMs >= targetHoldMs) {
        this.liveCue = 'Hold complete — straighten with control.';
        this.liveTone = 'good';
      } else {
        const rem = Math.max(0, (targetHoldMs - this.holdAccumMs) / 1000).toFixed(1);
        this.liveCue = `Hold steady… ${rem}s remaining.`;
        this.liveTone = 'good';
      }
      return;
    }

    if (this.phase === 'return') {
      if (angle <= p.restThresholdDeg) {
        const eccentricMs = ts - (this.returnStartAt ?? ts);
        this._recordRep({
          peakRomDeg: this.peakFlexion,
          concentricMs: this.concentricMs,
          eccentricMs,
          holdAchievedMs: this.holdAccumMs,
          timestampMs: ts,
        });
        this.phase = 'rest';
        this.phaseEnteredAt = ts;
      }
    }
  }

  _stepExtension(angle, sample, ts) {
    const p = this.protocol;
    const targetHoldMs = p.targetHoldSec * 1000;

    if (this.phase === 'rest') {
      this.liveCue = 'Lift heel smoothly to straighten the knee.';
      this.liveTone = 'neutral';
      if (angle < p.restThresholdDeg - 4) {
        this.phase = 'active';
        this.repStartAt = ts;
        this.phaseEnteredAt = ts;
        this.minFlexion = angle;
        this.holdAccumMs = 0;
        this.asymSamples = sample.absAsymmetryDeg !== null ? [sample.absAsymmetryDeg] : [];
      }
      return;
    }

    if (this.phase === 'active') {
      this.minFlexion = Math.min(this.minFlexion, angle);
      if (angle <= p.peakThresholdDeg) {
        this.phase = 'hold';
        this.holdStartAt = ts;
        this.concentricMs = ts - this.repStartAt;
        this.liveCue = `Squeeze quad — hold straight for ${p.targetHoldSec}s.`;
        this.liveTone = 'good';
      } else if (angle >= p.restThresholdDeg + 4 && ts - this.repStartAt > 1200) {
        this.phase = 'rest';
        this.liveCue = 'Lift higher toward full straight leg (0°).';
        this.liveTone = 'warn';
      } else {
        this.liveCue = `Almost straight — ${Math.round(angle)}° from full extension.`;
        this.liveTone = 'neutral';
      }
      return;
    }

    if (this.phase === 'hold') {
      this.minFlexion = Math.min(this.minFlexion, angle);
      this.holdAccumMs = ts - this.holdStartAt;

      if (angle > p.peakThresholdDeg + 8) {
        this.phase = 'return';
        this.returnStartAt = ts;
        this.liveCue = 'Lower slowly with control.';
        this.liveTone = 'neutral';
      } else if (this.holdAccumMs >= targetHoldMs) {
        this.liveCue = 'Hold complete — lower slowly back to rest.';
        this.liveTone = 'good';
      } else {
        const rem = Math.max(0, (targetHoldMs - this.holdAccumMs) / 1000).toFixed(1);
        this.liveCue = `Keep quad tight… ${rem}s remaining.`;
        this.liveTone = 'good';
      }
      return;
    }

    if (this.phase === 'return') {
      if (angle >= p.restThresholdDeg) {
        const eccentricMs = ts - (this.returnStartAt ?? ts);
        this._recordRep({
          peakRomDeg: this.minFlexion, // extension lag (° from 0°)
          concentricMs: this.concentricMs,
          eccentricMs,
          holdAchievedMs: this.holdAccumMs,
          timestampMs: ts,
        });
        this.phase = 'rest';
        this.phaseEnteredAt = ts;
      }
    }
  }

  _stepHold(angle, sample, ts) {
    const p = this.protocol;
    const targetHoldMs = p.targetHoldSec * 1000;
    const inTargetBand = angle >= p.peakThresholdDeg && angle <= 48;

    if (this.phase === 'rest') {
      this.liveCue = 'Soften your knee to ~20° and balance steadily.';
      this.liveTone = 'neutral';
      if (inTargetBand) {
        this.phase = 'hold';
        this.holdStartAt = ts;
        this.repStartAt = ts;
        this.holdAccumMs = 0;
        this.peakFlexion = angle;
        this.peakValgus = sample.valgusDeg || 0;
      }
      return;
    }

    if (this.phase === 'hold') {
      this.holdAccumMs = ts - this.holdStartAt;
      this.peakFlexion = Math.max(this.peakFlexion, angle);

      if (sample.valgusDeg > (p.maxValgusDeg ?? 10)) {
        this.liveCue = 'Knee drifting inward — squeeze outer hip.';
        this.liveTone = 'warn';
      } else if (!inTargetBand) {
        if (this.holdAccumMs >= 3000) {
          this._recordRep({
            peakRomDeg: this.peakFlexion,
            concentricMs: 400,
            eccentricMs: 400,
            holdAchievedMs: this.holdAccumMs,
            timestampMs: ts,
          });
        }
        this.phase = 'rest';
        this.holdAccumMs = 0;
      } else if (this.holdAccumMs >= targetHoldMs) {
        this._recordRep({
          peakRomDeg: this.peakFlexion,
          concentricMs: 400,
          eccentricMs: 400,
          holdAchievedMs: this.holdAccumMs,
          timestampMs: ts,
        });
        this.phase = 'rest';
        this.holdAccumMs = 0;
        this.liveCue = 'Hold logged! Reset foot and prepare next set.';
        this.liveTone = 'good';
      } else {
        const rem = Math.max(0, (targetHoldMs - this.holdAccumMs) / 1000).toFixed(1);
        this.liveCue = `Steady control — ${rem}s remaining.`;
        this.liveTone = 'good';
      }
    }
  }

  _recordRep({ peakRomDeg, concentricMs, eccentricMs, holdAchievedMs, timestampMs }) {
    const p = this.protocol;
    const avgAsym =
      p.type === 'squat' && this.asymSamples.length > 0
        ? this.asymSamples.reduce((a, b) => a + b, 0) / this.asymSamples.length
        : null;

    const flags = [];
    if (holdAchievedMs < p.targetHoldSec * 750) {
      flags.push(`Short hold (${(holdAchievedMs / 1000).toFixed(1)}s / ${p.targetHoldSec}s)`);
    }
    if (eccentricMs < p.minEccentricMs) {
      flags.push('Fast return — slow eccentric phase');
    }
    if (p.type === 'extension' && peakRomDeg > (p.targetExtensionLagDeg ?? 5) + 4) {
      flags.push(`Extension lag (${Math.round(peakRomDeg)}°)`);
    }
    if (p.type === 'flexion' && peakRomDeg < (p.targetFlexionDeg ?? 100) - 10) {
      flags.push(`Below target ROM (${Math.round(peakRomDeg)}° / ${p.targetFlexionDeg}°)`);
    }
    if (avgAsym !== null && p.maxAsymmetryDeg && avgAsym > p.maxAsymmetryDeg) {
      flags.push(`L/R asymmetry (${avgAsym.toFixed(1)}°)`);
    }
    if (this.peakValgus > (p.maxValgusDeg ?? 12)) {
      flags.push(`Medial knee drift (${Math.round(this.peakValgus)}°)`);
    }

    const repScore = Math.max(
      55,
      Math.round(
        100 -
          flags.length * 10 -
          (p.type === 'extension' ? Math.max(0, peakRomDeg - 5) * 1.1 : 0)
      )
    );

    const rep = {
      repNumber: this.reps.length + 1,
      peakRomDeg: Number(peakRomDeg.toFixed(1)),
      concentricMs: Math.round(concentricMs),
      eccentricMs: Math.round(eccentricMs),
      holdAchievedMs: Math.round(holdAchievedMs),
      asymmetryDeg: avgAsym !== null ? Number(avgAsym.toFixed(1)) : null,
      valgusPeakDeg: Number(this.peakValgus.toFixed(1)),
      flags,
      qualityScore: repScore,
      timestampMs,
    };

    this.reps.push(rep);
    this.lastEvent = rep;
    this.liveCue =
      flags.length === 0
        ? `Rep ${rep.repNumber} logged — clean control.`
        : `Rep ${rep.repNumber} logged — note: ${flags[0]}.`;
    this.liveTone = flags.length === 0 ? 'good' : 'warn';
  }

  snapshot(sample, timestampMs) {
    const targetHoldMs = this.protocol.targetHoldSec * 1000;
    const holdProgress =
      this.phase === 'hold' && targetHoldMs > 0
        ? Math.min(1, this.holdAccumMs / targetHoldMs)
        : 0;

    return {
      phase: this.phase,
      repCount: this.reps.length,
      reps: this.reps,
      holdProgress,
      holdElapsedSec: this.phase === 'hold' ? this.holdAccumMs / 1000 : 0,
      liveCue: this.liveCue,
      liveTone: this.liveTone,
      activeFlexionDeg: sample?.activeFlexionDeg ?? null,
      contralateralFlexionDeg: sample?.contralateralFlexionDeg ?? null,
      asymmetryDeg: sample?.asymmetryDeg ?? null,
      absAsymmetryDeg: sample?.absAsymmetryDeg ?? null,
      valgusDeg: sample?.valgusDeg ?? 0,
      quality: sample?.quality ?? 'no-person',
      is3D: sample?.is3D ?? false,
      summary: this.buildSummary(timestampMs),
    };
  }

  buildSummary(nowMs = performance.now()) {
    const reps = this.reps;
    const isExt = this.protocol.type === 'extension';
    const avgHoldSec =
      reps.length > 0
        ? reps.reduce((s, r) => s + r.holdAchievedMs / 1000, 0) / reps.length
        : 0;
    const avgQuality =
      reps.length > 0
        ? Math.round(reps.reduce((s, r) => s + r.qualityScore, 0) / reps.length)
        : 0;
    const asymValues = reps
      .map((r) => r.asymmetryDeg)
      .filter((v) => v !== null && Number.isFinite(v));
    const avgAsymmetryDeg =
      asymValues.length > 0
        ? Number((asymValues.reduce((s, v) => s + v, 0) / asymValues.length).toFixed(1))
        : null;

    const peakFlexionDeg = isExt
      ? Math.round(this.sessionBestFlexion === 0 ? 0 : this.sessionBestFlexion)
      : reps.length > 0
        ? Number(Math.max(...reps.map((r) => r.peakRomDeg)).toFixed(1))
        : Number(this.sessionBestFlexion.toFixed(1));

    const minExtensionLagDeg =
      this.sessionMinLag < 180 ? Number(this.sessionMinLag.toFixed(1)) : null;

    const flagCounts = {};
    for (const rep of reps) {
      for (const f of rep.flags) {
        const key = f.replace(/\s*\([^)]*\)/g, '');
        flagCounts[key] = (flagCounts[key] || 0) + 1;
      }
    }

    return {
      repCount: reps.length,
      peakFlexionDeg,
      minExtensionLagDeg,
      avgHoldSec: Number(avgHoldSec.toFixed(1)),
      avgAsymmetryDeg,
      formQualityScore: avgQuality,
      durationSec:
        this.sessionStartAt !== null
          ? Math.max(1, Math.round((nowMs - this.sessionStartAt) / 1000))
          : 0,
      flags: Object.entries(flagCounts).map(([label, count]) => ({ label, count })),
      reps,
    };
  }
}
