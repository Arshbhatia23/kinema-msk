import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  Camera,
  Play,
  Square,
  RotateCcw,
  FlipHorizontal2,
  CheckCircle2,
  AlertCircle,
  Info,
  Sparkles,
  Activity,
  ShieldCheck,
} from 'lucide-react';
import { KNEE_PROTOCOLS } from '../engine/protocols';
import { OneEuroFilter, extractKneeMetrics } from '../engine/filters';
import { RehabStateMachine } from '../engine/repStateMachine';
import { generateSimulatedFrame } from '../engine/simulator';
import { getPoseLandmarker, drawClinicalOverlay } from '../engine/poseTracker';
import { CompleteSessionModal } from './Modals';

export default function PatientSession({
  patient,
  protocolId,
  onSelectProtocol,
  onCompleteSession,
}) {
  const protocol = KNEE_PROTOCOLS.find((p) => p.id === protocolId) || KNEE_PROTOCOLS[0];
  const injuredSide = patient.injuredSide || 'right';

  const [sourceMode, setSourceMode] = useState('sim'); // 'sim' | 'camera'
  const [running, setRunning] = useState(true);
  const [mirrored, setMirrored] = useState(false);
  const [cameraError, setCameraError] = useState(null);
  const [modelStatus, setModelStatus] = useState('idle'); // 'idle' | 'loading' | 'ready' | 'error'
  const [showCompleteModal, setShowCompleteModal] = useState(false);

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const landmarkerRef = useRef(null);
  const rafRef = useRef(null);
  const simStartRef = useRef(performance.now());
  const stateMachineRef = useRef(new RehabStateMachine(protocol));
  const activeFilterRef = useRef(new OneEuroFilter(1.25, 0.04));
  const contraFilterRef = useRef(new OneEuroFilter(1.25, 0.04));

  const [telemetry, setTelemetry] = useState(() => ({
    phase: 'rest',
    repCount: 0,
    reps: [],
    holdProgress: 0,
    holdElapsedSec: 0,
    liveCue: protocol.instruction,
    liveTone: 'neutral',
    activeFlexionDeg: null,
    contralateralFlexionDeg: null,
    asymmetryDeg: null,
    absAsymmetryDeg: null,
    valgusDeg: 0,
    quality: 'no-person',
    is3D: false,
    summary: stateMachineRef.current.buildSummary(),
  }));

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const resetSession = useCallback(() => {
    stateMachineRef.current.setProtocol(protocol);
    activeFilterRef.current.reset();
    contraFilterRef.current.reset();
    simStartRef.current = performance.now();
    setTelemetry(stateMachineRef.current.snapshot(null, performance.now()));
  }, [protocol]);

  // Reset state machine when protocol or patient changes
  useEffect(() => {
    resetSession();
  }, [protocol.id, patient.id, resetSession]);

  // Manage live camera lifecycle
  useEffect(() => {
    let cancelled = false;

    const startCamera = async () => {
      setCameraError(null);
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError(
          'Your browser does not expose camera access here. Use Interactive Simulation or open over HTTPS/localhost.'
        );
        setRunning(false);
        return;
      }

      try {
        setModelStatus('loading');
        const [stream, landmarker] = await Promise.all([
          navigator.mediaDevices.getUserMedia({
            video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
            audio: false,
          }),
          getPoseLandmarker(),
        ]);

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;
        landmarkerRef.current = landmarker;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setModelStatus('ready');
      } catch (err) {
        if (cancelled) return;
        setModelStatus('error');
        const msg =
          err?.name === 'NotAllowedError'
            ? 'Camera permission was blocked. Allow camera access or switch back to Simulation.'
            : 'No webcam detected or model download blocked. You can still test the full rehab engine in Simulation mode.';
        setCameraError(msg);
        stopCamera();
      }
    };

    if (sourceMode === 'camera' && running) {
      startCamera();
    } else {
      stopCamera();
    }

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [sourceMode, running, stopCamera]);

  // Main animation / pose-inference loop
  useEffect(() => {
    let lastUiCommit = 0;

    const tick = (now) => {
      const canvas = canvasRef.current;
      if (canvas) {
        const rect = canvas.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const targetW = Math.max(320, Math.round(rect.width * dpr));
        const targetH = Math.max(200, Math.round(rect.height * dpr));
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }

        const ctx = canvas.getContext('2d');
        ctx.save();
        ctx.scale(dpr, dpr);
        const cssW = rect.width;
        const cssH = rect.height;

        if (sourceMode === 'sim') {
          const tSec = running ? (now - simStartRef.current) / 1000 : 1.1;
          const frame = generateSimulatedFrame(protocol, injuredSide, tSec);
          const rawMetrics = extractKneeMetrics({
            landmarks: frame.landmarks,
            worldLandmarks: frame.worldLandmarks,
            injuredSide,
            minVisibility: protocol.minVisibility,
            cameraView: protocol.cameraView,
          });

          let metrics = rawMetrics;
          if (rawMetrics.quality === 'ready') {
            const smoothActive = activeFilterRef.current.filter(rawMetrics.activeFlexionDeg, now);
            const smoothContra =
              rawMetrics.contralateralFlexionDeg !== null
                ? contraFilterRef.current.filter(rawMetrics.contralateralFlexionDeg, now)
                : null;
            const asym = smoothContra !== null ? smoothActive - smoothContra : null;
            metrics = {
              ...rawMetrics,
              activeFlexionDeg: smoothActive,
              contralateralFlexionDeg: smoothContra,
              asymmetryDeg: asym,
              absAsymmetryDeg: asym !== null ? Math.abs(asym) : null,
            };
          }

          const snap = running
            ? stateMachineRef.current.update(metrics, now)
            : stateMachineRef.current.snapshot(metrics, now);

          drawClinicalOverlay({
            ctx,
            width: cssW,
            height: cssH,
            landmarks: frame.landmarks,
            metrics,
            injuredSide,
            protocol,
            snapshot: snap,
            isSimulated: true,
            mirrored: false,
          });

          if (now - lastUiCommit > 65) {
            setTelemetry(snap);
            lastUiCommit = now;
          }
        } else {
          const video = videoRef.current;
          const lm = landmarkerRef.current;
          if (video && lm && running && video.readyState >= 2) {
            try {
              const result = lm.detectForVideo(video, now);
              const landmarks = result.landmarks?.[0] || null;
              const worldLandmarks = result.worldLandmarks?.[0] || null;
              const rawMetrics = extractKneeMetrics({
                landmarks,
                worldLandmarks,
                injuredSide,
                minVisibility: protocol.minVisibility,
                cameraView: protocol.cameraView,
              });

              let metrics = rawMetrics;
              if (rawMetrics.quality === 'ready') {
                const smoothActive = activeFilterRef.current.filter(rawMetrics.activeFlexionDeg, now);
                const smoothContra =
                  rawMetrics.contralateralFlexionDeg !== null
                    ? contraFilterRef.current.filter(rawMetrics.contralateralFlexionDeg, now)
                    : null;
                const asym = smoothContra !== null ? smoothActive - smoothContra : null;
                metrics = {
                  ...rawMetrics,
                  activeFlexionDeg: smoothActive,
                  contralateralFlexionDeg: smoothContra,
                  asymmetryDeg: asym,
                  absAsymmetryDeg: asym !== null ? Math.abs(asym) : null,
                };
              }

              const snap = stateMachineRef.current.update(metrics, now);
              drawClinicalOverlay({
                ctx,
                width: cssW,
                height: cssH,
                landmarks,
                metrics,
                injuredSide,
                protocol,
                snapshot: snap,
                isSimulated: false,
                mirrored,
              });

              if (now - lastUiCommit > 65) {
                setTelemetry(snap);
                lastUiCommit = now;
              }
            } catch {
              // Skip single invalid video frame safely
            }
          } else {
            ctx.clearRect(0, 0, cssW, cssH);
          }
        }

        ctx.restore();
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [sourceMode, running, protocol, injuredSide, mirrored]);

  const currentAngle = telemetry.activeFlexionDeg !== null ? Math.round(telemetry.activeFlexionDeg) : null;
  const targetDisplay =
    protocol.type === 'extension'
      ? `≤ ${protocol.targetExtensionLagDeg}° lag`
      : `Target ${protocol.targetFlexionDeg}°`;
  const romProgressPct =
    currentAngle === null
      ? 0
      : protocol.type === 'extension'
        ? Math.min(100, Math.max(0, Math.round(((90 - currentAngle) / 90) * 100)))
        : Math.min(100, Math.round((currentAngle / Math.max(1, protocol.targetFlexionDeg)) * 100));

  const prescribedIds = patient.prescribedProtocolIds || KNEE_PROTOCOLS.map((p) => p.id);

  const handleSaveCompleted = (sessionPayload) => {
    onCompleteSession(patient.id, sessionPayload);
    setShowCompleteModal(false);
    resetSession();
  };

  return (
    <section>
      <div className="session-header">
        <div className="session-title-group">
          <h1>Guided Rehab Session</h1>
          <div className="session-meta">
            <strong>{patient.name}</strong>
            <span className="meta-dot" />
            <span>{patient.diagnosis}</span>
            <span className="meta-dot" />
            <span className="badge badge-teal">
              {injuredSide === 'left' ? 'Left Knee' : 'Right Knee'} · Week {patient.postOpWeek}
            </span>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button
            type="button"
            className="btn btn-primary btn-lg"
            id="complete-session-btn"
            onClick={() => setShowCompleteModal(true)}
          >
            <CheckCircle2 size={16} />
            Complete &amp; Log Session
          </button>
        </div>
      </div>

      {/* Protocol selector strip */}
      <div className="protocol-strip" role="tablist" aria-label="Rehab protocols">
        {KNEE_PROTOCOLS.map((proto) => {
          const isPrescribed = prescribedIds.includes(proto.id);
          const isActive = proto.id === protocol.id;
          return (
            <button
              key={proto.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              id={`protocol-${proto.id}`}
              className={`protocol-pill ${isActive ? 'active' : ''}`}
              onClick={() => onSelectProtocol(proto.id)}
            >
              <span className="protocol-pill-title">
                {proto.shortName}
                {isPrescribed ? ' •' : ''}
              </span>
              <span className="protocol-pill-sub">
                {proto.cameraView === 'side' ? 'Side view' : 'Front view'} · {proto.targetReps} reps
              </span>
            </button>
          );
        })}
      </div>

      <div className="session-grid">
        {/* Camera + Goniometer Viewport */}
        <div className="studio-card">
          <div className="studio-toolbar">
            <div className="source-toggle" role="group" aria-label="Tracking source">
              <button
                type="button"
                id="source-camera-btn"
                className={`source-btn ${sourceMode === 'camera' ? 'active' : ''}`}
                onClick={() => {
                  setSourceMode('camera');
                  setRunning(true);
                }}
              >
                <Camera size={14} />
                Live Camera
              </button>
              <button
                type="button"
                id="source-sim-btn"
                className={`source-btn ${sourceMode === 'sim' ? 'active' : ''}`}
                onClick={() => {
                  setCameraError(null);
                  setSourceMode('sim');
                  setRunning(true);
                }}
              >
                <Sparkles size={14} />
                Simulate Motion
              </button>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              {sourceMode === 'camera' && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setMirrored((m) => !m)}
                  title="Mirror camera horizontally"
                >
                  <FlipHorizontal2 size={14} />
                  Mirror
                </button>
              )}
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                id="toggle-run-btn"
                onClick={() => setRunning((r) => !r)}
              >
                {running ? <Square size={12} fill="currentColor" /> : <Play size={13} fill="currentColor" />}
                {running ? 'Pause' : 'Resume'}
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={resetSession}
                title="Reset session counters"
              >
                <RotateCcw size={14} />
                Reset
              </button>
            </div>
          </div>

          <div className="viewport-wrap">
            <video
              ref={videoRef}
              playsInline
              muted
              className={`viewport-video ${mirrored ? 'mirrored' : ''}`}
              style={{ opacity: sourceMode === 'camera' && !cameraError ? 1 : 0 }}
            />
            <canvas ref={canvasRef} className="viewport-canvas" />

            {/* Top HUD */}
            {!(sourceMode === 'camera' && cameraError) && (
              <div className="viewport-overlay-top">
                <div className="hud-pill">
                  <span
                    className={`hud-dot ${
                      telemetry.quality !== 'ready'
                        ? 'warn'
                        : !running
                          ? 'muted'
                          : ''
                    }`}
                  />
                  <span>
                    {sourceMode === 'sim'
                      ? 'Demo Simulation · Real Engine'
                      : modelStatus === 'loading'
                        ? 'Loading on-device pose model…'
                        : telemetry.is3D
                          ? 'On-Device 3D Tracking'
                          : 'On-Device Camera Tracking'}
                  </span>
                </div>

                <div className="hud-pill mono">
                  {protocol.cameraView === 'side' ? 'SIDE PROFILE' : 'FRONT VIEW'} ·{' '}
                  {injuredSide.toUpperCase()}
                </div>
              </div>
            )}

            {/* Bottom Coaching Cue HUD */}
            {!(sourceMode === 'camera' && cameraError) && (
              <div className="viewport-overlay-bottom">
                <div className={`cue-banner ${telemetry.liveTone}`}>
                  <Activity size={16} style={{ flexShrink: 0, color: telemetry.liveTone === 'warn' ? '#F0A44B' : '#2DD4BF' }} />
                  <span>{telemetry.liveCue}</span>
                </div>
                <div className="phase-chip">{telemetry.phase}</div>
              </div>
            )}

            {/* Camera Error / Permission Fallback */}
            {sourceMode === 'camera' && cameraError && (
              <div className="viewport-empty">
                <AlertCircle size={32} color="#F0A44B" />
                <h3 style={{ color: '#fff', fontSize: 17 }}>Camera unavailable</h3>
                <p>{cameraError}</p>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    setCameraError(null);
                    setSourceMode('sim');
                    setRunning(true);
                  }}
                >
                  <Sparkles size={15} />
                  Switch to Interactive Simulation
                </button>
              </div>
            )}
          </div>

          <div className="studio-footer">
            <div className="setup-hint">
              <Info size={14} style={{ flexShrink: 0, color: 'var(--teal)' }} />
              <span>{protocol.setupCue}</span>
            </div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11, color: 'var(--teal)', fontWeight: 600 }}>
              <ShieldCheck size={14} />
              Video stays on device
            </div>
          </div>
        </div>

        {/* Live Clinical Telemetry Rail */}
        <aside className="telemetry-stack">
          <div className="panel">
            <div className="rom-hero">
              <div className="rom-hero-top">
                <span>
                  {protocol.type === 'extension' ? 'Extension Lag Angle' : 'Live Knee Flexion'}
                </span>
                <span className="badge badge-teal">{protocol.category}</span>
              </div>
              <div className="rom-big-value">
                <span className="rom-number">{currentAngle !== null ? `${currentAngle}°` : '—'}</span>
                <span className="rom-target">{targetDisplay}</span>
              </div>
              <div className="progress-track">
                <div
                  className={`progress-fill ${romProgressPct >= 92 ? 'good' : ''}`}
                  style={{ width: `${romProgressPct}%` }}
                />
              </div>
              <p style={{ fontSize: 12, color: 'var(--ink-secondary)', marginTop: 10 }}>
                {protocol.instruction}
              </p>
            </div>

            <div className="metrics-grid-2">
              <div className="metric-cell">
                <div className="metric-label">Reps Completed</div>
                <div className="metric-val">
                  {telemetry.repCount}
                  <span style={{ fontSize: 13, color: 'var(--ink-muted)', fontWeight: 500 }}>
                    {' '}
                    / {protocol.targetReps}
                  </span>
                </div>
                <div className="metric-sub">
                  {telemetry.repCount >= protocol.targetReps
                    ? 'Set complete — ready to log'
                    : `${protocol.targetSets} sets prescribed`}
                </div>
              </div>

              <div className="metric-cell">
                <div className="metric-label">Hold Timer</div>
                <div className="metric-val">
                  {telemetry.holdElapsedSec.toFixed(1)}s
                  <span style={{ fontSize: 13, color: 'var(--ink-muted)', fontWeight: 500 }}>
                    {' '}
                    / {protocol.targetHoldSec}s
                  </span>
                </div>
                <div className="metric-sub">
                  Avg: {telemetry.summary.avgHoldSec}s achieved
                </div>
              </div>

              <div className="metric-cell">
                <div className="metric-label">
                  {protocol.type === 'extension' ? 'Best Straight' : 'Session Peak ROM'}
                </div>
                <div className="metric-val">
                  {protocol.type === 'extension'
                    ? telemetry.summary.minExtensionLagDeg !== null
                      ? `${telemetry.summary.minExtensionLagDeg}°`
                      : '—'
                    : `${telemetry.summary.peakFlexionDeg}°`}
                </div>
                <div className="metric-sub">Clinical goniometer scale</div>
              </div>

              <div className="metric-cell">
                <div className="metric-label">
                  {protocol.type === 'hold' ? 'Valgus Drift' : 'L/R Asymmetry'}
                </div>
                <div className="metric-val">
                  {protocol.type === 'hold'
                    ? `${Math.max(0, telemetry.valgusDeg || 0).toFixed(1)}°`
                    : protocol.type === 'squat' && telemetry.absAsymmetryDeg !== null
                      ? `${telemetry.absAsymmetryDeg.toFixed(1)}°`
                      : 'Side view'}
                </div>
                <div className="metric-sub">
                  {protocol.type === 'hold'
                    ? (telemetry.valgusDeg || 0) > 10
                      ? 'Keep knee over toes'
                      : 'Aligned tracking'
                    : protocol.type === 'squat'
                      ? telemetry.absAsymmetryDeg > 8
                        ? 'Above 8° threshold'
                        : 'Balanced tracking'
                      : 'Switch to Mini-Squat'}
                </div>
              </div>
            </div>
          </div>

          <div className="panel">
            <div className="panel-header" style={{ padding: '12px 18px' }}>
              <span style={{ fontWeight: 600, fontSize: 13 }}>Rep-by-Rep Telemetry</span>
              <span className="badge badge-neutral mono">
                Score {telemetry.summary.formQualityScore || '—'}
              </span>
            </div>
            <div className="rep-feed">
              {telemetry.reps.length === 0 ? (
                <div style={{ padding: '18px 20px', fontSize: 12.5, color: 'var(--ink-muted)' }}>
                  Each completed rep records peak ROM, hold time, eccentric speed, and compensation
                  flags for your physiotherapist.
                </div>
              ) : (
                [...telemetry.reps].reverse().map((rep) => (
                  <div className="rep-row" key={rep.repNumber}>
                    <div className="rep-row-main">
                      <span className="rep-num">{rep.repNumber}</span>
                      <div>
                        <div className="mono" style={{ fontWeight: 600, color: 'var(--ink)' }}>
                          {rep.peakRomDeg}° · {(rep.holdAchievedMs / 1000).toFixed(1)}s hold
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                          {rep.flags.length > 0 ? rep.flags[0] : 'Clean tempo & control'}
                        </div>
                      </div>
                    </div>
                    <span className={`badge ${rep.flags.length > 0 ? 'badge-amber' : 'badge-green'} mono`}>
                      {rep.qualityScore}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </aside>
      </div>

      {showCompleteModal && (
        <CompleteSessionModal
          patient={patient}
          protocol={protocol}
          summary={telemetry.summary}
          onSave={handleSaveCompleted}
          onClose={() => setShowCompleteModal(false)}
        />
      )}
    </section>
  );
}
