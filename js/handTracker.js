/**
 * AETHER // Unified Hand Tracking, Gesture Classifier & Virtual Demo Engine
 * Supports:
 *  - Real-time dual-hand webcam tracking via MediaPipe Tasks Vision (HandLandmarker)
 *  - Smooth anatomical 21-point virtual hands choreography (Demo Mode)
 *  - Interactive mouse/touch fallback when camera is off
 */

const MEDIAPIPE_BUNDLE =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/vision_bundle.mjs';
const MEDIAPIPE_WASM =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm';
const HAND_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

export const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],       // Thumb
  [0, 5], [5, 6], [6, 7], [7, 8],       // Index
  [5, 9], [9, 10], [10, 11], [11, 12],  // Middle
  [9, 13], [13, 14], [14, 15], [15, 16],// Ring
  [13, 17], [0, 17], [17, 18], [18, 19], [19, 20], // Pinky
];

export const GESTURE_LABELS = {
  OPEN_PALM: { label: 'Open Palm', hint: 'Putar & Bentangkan Energi', badge: 'PALM' },
  PINCH: { label: 'Gravity Pinch', hint: 'Tarik Vortex Partikel', badge: 'PINCH' },
  FIST: { label: 'Implosion Fist', hint: 'Kompresi Core — Buka utk Ledakan!', badge: 'FIST' },
  POINT: { label: 'Laser Wand', hint: 'Belah & Ukir Aliran Partikel', badge: 'POINT' },
  PEACE: { label: 'Peace Morph', hint: 'Tahan 0.6d untuk Ganti Bentuk', badge: 'MORPH' },
  ROCK_ON: { label: 'Chroma Shift', hint: 'Tahan untuk Ganti Warna Neon', badge: 'COLOR' },
  DUAL_SCALE: { label: 'Hologram Scale', hint: 'Rentangkan 2 Tangan utk Zoom/Twist', badge: 'DUAL' },
  FUSION: { label: 'Hollow Fusion', hint: 'Satukan Energi Merah + Biru!', badge: 'FUSION' },
};

function dist2D(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

/**
 * Generates an anatomical 21-point synthetic hand skeleton for Virtual Demo Mode.
 */
function buildSyntheticHand(cx, cy, scale, gesture, tilt = 0, mirrored = false) {
  const s = scale;
  const dir = mirrored ? -1 : 1;
  const cos = Math.cos(tilt);
  const sin = Math.sin(tilt);

  const pt = (lx, ly) => {
    const sx = lx * dir * s;
    const sy = ly * s;
    return {
      x: cx + sx * cos - sy * sin,
      y: cy + sx * sin + sy * cos,
      z: 0,
    };
  };

  // Finger extension ratios per gesture [thumb, index, middle, ring, pinky]
  let ext = [1.0, 1.0, 1.0, 1.0, 1.0];
  let pinchAmt = 0;

  if (gesture === 'FIST') {
    ext = [0.35, 0.22, 0.2, 0.2, 0.2];
  } else if (gesture === 'PINCH') {
    ext = [0.75, 0.72, 0.92, 0.88, 0.84];
    pinchAmt = 1.0;
  } else if (gesture === 'POINT') {
    ext = [0.42, 1.05, 0.24, 0.22, 0.22];
  } else if (gesture === 'PEACE') {
    ext = [0.42, 1.02, 1.02, 0.24, 0.24];
  } else if (gesture === 'ROCK_ON') {
    ext = [0.6, 1.0, 0.24, 0.24, 0.98];
  }

  const lm = new Array(21);
  // Wrist
  lm[0] = pt(0, 0.56);

  // Thumb (1..4)
  lm[1] = pt(-0.24, 0.42);
  lm[2] = pt(-0.42, 0.24);
  lm[3] = pt(-0.52 + pinchAmt * 0.26, 0.06 - pinchAmt * 0.14);
  lm[4] = pt(
    lerp(-0.22, -0.58, ext[0]) + pinchAmt * 0.41,
    lerp(0.18, -0.08, ext[0]) - pinchAmt * 0.25
  );

  // Fingers specs: [mcpX, mcpY, angleOffset, length]
  const fingerSpecs = [
    { base: 5, mx: -0.24, my: 0.02, spread: gesture === 'PEACE' ? -0.26 : -0.14, len: 0.58, e: ext[1] },
    { base: 9, mx: -0.06, my: -0.04, spread: gesture === 'PEACE' ? 0.16 : -0.02, len: 0.65, e: ext[2] },
    { base: 13, mx: 0.12, my: -0.01, spread: 0.09, len: 0.61, e: ext[3] },
    { base: 17, mx: 0.28, my: 0.07, spread: 0.22, len: 0.5, e: ext[4] },
  ];

  for (let f = 0; f < fingerSpecs.length; f++) {
    const spec = fingerSpecs[f];
    const mcp = { x: spec.mx, y: spec.my };
    lm[spec.base] = pt(mcp.x, mcp.y);

    const ang = -Math.PI / 2 + spec.spread;
    const dx = Math.cos(ang);
    const dy = Math.sin(ang);

    const fLen = spec.len * spec.e;
    const curlOffset = (1.0 - spec.e) * 0.24;

    let pipX = mcp.x + dx * (fLen * 0.46);
    let pipY = mcp.y + dy * (fLen * 0.46);
    let dipX = mcp.x + dx * (fLen * 0.76);
    let dipY = mcp.y + dy * (fLen * 0.76) + curlOffset * 0.35;
    let tipX = mcp.x + dx * fLen;
    let tipY = mcp.y + dy * fLen + curlOffset;

    if (f === 0 && pinchAmt > 0.5) {
      // Bring index tip smoothly right onto thumb tip
      tipX = -0.17;
      tipY = -0.32;
      dipX = -0.22;
      dipY = -0.22;
    }

    lm[spec.base + 1] = pt(pipX, pipY);
    lm[spec.base + 2] = pt(dipX, dipY);
    lm[spec.base + 3] = pt(tipX, tipY);
  }

  return lm;
}

export class HandTracker {
  constructor(videoEl, callbacks = {}) {
    this.video = videoEl;
    this.callbacks = callbacks;

    this.mode = 'pointer'; // 'pointer' | 'camera' | 'demo'
    this.mirrored = true;
    this.cameraReady = false;
    this.modelLoading = false;
    this.handLandmarker = null;
    this.stream = null;
    this.lastVideoTime = -1;

    // Smoothed landmarks buffer per slot
    this._smoothedHands = [];
    this._prevGesture = [null, null];
    this._fistHoldTime = 0;
    this._peaceHoldTime = 0;
    this._rockHoldTime = 0;
    this._morphCooldown = 0;
    this._paletteCooldown = 0;
    this._fusionCharge = 0;
    this._fusionCooldown = 0;
    this._lastUpdate = performance.now();

    // Pointer fallback state
    this.pointer = {
      active: false,
      x: 0.5,
      y: 0.5,
      down: false,
      rightDown: false,
      shiftDown: false,
      wasFist: false,
    };

    // Demo choreography clock
    this.demoTime = 0;
    this._demoPhaseTriggered = -1;

    this._bindPointerEvents();
  }

  _bindPointerEvents() {
    const onMove = (x, y) => {
      this.pointer.active = true;
      this.pointer.x = Math.min(1, Math.max(0, x / window.innerWidth));
      this.pointer.y = Math.min(1, Math.max(0, y / window.innerHeight));
    };

    window.addEventListener('pointermove', (e) => {
      if (e.target.closest('.hud-interactive')) return;
      onMove(e.clientX, e.clientY);
    });

    window.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.hud-interactive')) return;
      onMove(e.clientX, e.clientY);
      if (e.button === 2 || e.shiftKey) {
        this.pointer.rightDown = true;
        this.pointer.wasFist = true;
      } else {
        this.pointer.down = true;
      }
    });

    window.addEventListener('pointerup', () => {
      if (this.pointer.wasFist && this.mode === 'pointer') {
        this.callbacks.onSupernova?.(1.0);
      }
      this.pointer.down = false;
      this.pointer.rightDown = false;
      this.pointer.wasFist = false;
    });

    window.addEventListener('dblclick', (e) => {
      if (e.target.closest('.hud-interactive')) return;
      if (this.mode === 'pointer') {
        this.callbacks.onSupernova?.(1.1);
      }
    });

    window.addEventListener('contextmenu', (e) => {
      if (!e.target.closest('.hud-interactive')) {
        e.preventDefault();
      }
    });
  }

  async enableCamera(onStatus) {
    if (this.modelLoading) return false;
    this.modelLoading = true;

    try {
      onStatus?.('Meminta izin kamera...');
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Browser tidak mendukung akses kamera (gunakan localhost / HTTPS).');
      }

      this.stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          facingMode: 'user',
        },
        audio: false,
      });

      this.video.srcObject = this.stream;
      await new Promise((resolve) => {
        if (this.video.readyState >= 2) return resolve();
        this.video.onloadeddata = () => resolve();
      });
      await this.video.play();

      if (!this.handLandmarker) {
        onStatus?.('Memuat AI MediaPipe HandLandmarker...');
        const visionMod = await import(MEDIAPIPE_BUNDLE);
        const { FilesetResolver, HandLandmarker } = visionMod;
        const wasmFileset = await FilesetResolver.forVisionTasks(MEDIAPIPE_WASM);

        // Try GPU acceleration first, gracefully fallback to CPU if unavailable
        try {
          this.handLandmarker = await HandLandmarker.createFromOptions(wasmFileset, {
            baseOptions: {
              modelAssetPath: HAND_MODEL_URL,
              delegate: 'GPU',
            },
            runningMode: 'VIDEO',
            numHands: 2,
            minHandDetectionConfidence: 0.55,
            minHandPresenceConfidence: 0.52,
            minTrackingConfidence: 0.5,
          });
        } catch (gpuErr) {
          console.warn('MediaPipe GPU delegate fallback to CPU:', gpuErr);
          this.handLandmarker = await HandLandmarker.createFromOptions(wasmFileset, {
            baseOptions: {
              modelAssetPath: HAND_MODEL_URL,
              delegate: 'CPU',
            },
            runningMode: 'VIDEO',
            numHands: 2,
            minHandDetectionConfidence: 0.55,
            minHandPresenceConfidence: 0.52,
            minTrackingConfidence: 0.5,
          });
        }
      }

      this.cameraReady = true;
      this.mode = 'camera';
      this.modelLoading = false;
      onStatus?.('Kamera & AI Hand Tracking Aktif!');
      return true;
    } catch (err) {
      this.modelLoading = false;
      this.stopCamera();
      throw err;
    }
  }

  stopCamera() {
    if (this.stream) {
      for (const track of this.stream.getTracks()) {
        track.stop();
      }
      this.stream = null;
    }
    this.video.srcObject = null;
    this.cameraReady = false;
    if (this.mode === 'camera') {
      this.mode = 'pointer';
    }
  }

  setMode(mode) {
    if (mode !== 'camera' && this.cameraReady) {
      this.stopCamera();
    }
    this.mode = mode;
    if (mode === 'demo') {
      this.demoTime = 0;
      this._demoPhaseTriggered = -1;
    }
  }

  setMirrored(mirrored) {
    this.mirrored = mirrored;
  }

  /**
   * Classifies hand pose from 21 normalized screen-space landmarks.
   */
  _classifyHand(lm, side = 'Right') {
    const wrist = lm[0];
    const indexMcp = lm[5];
    const middleMcp = lm[9];
    const pinkyMcp = lm[17];

    // Palm reference scale (invariant to camera distance)
    const palmScale = Math.max(
      0.04,
      (dist2D(wrist, middleMcp) + dist2D(indexMcp, pinkyMcp)) * 0.55
    );

    const palmX = (wrist.x + indexMcp.x + middleMcp.x + pinkyMcp.x) * 0.25;
    const palmY = (wrist.y + indexMcp.y + middleMcp.y + pinkyMcp.y) * 0.25;

    const thumbTip = lm[4];
    const indexTip = lm[8];
    const middleTip = lm[12];
    const ringTip = lm[16];
    const pinkyTip = lm[20];

    // Check finger extension by comparing tip-to-wrist vs pip-to-wrist distances
    const isExtended = (tipIdx, pipIdx, mcpIdx) => {
      const tipDist = dist2D(lm[tipIdx], wrist);
      const pipDist = dist2D(lm[pipIdx], wrist);
      const mcpDist = dist2D(lm[mcpIdx], wrist);
      return tipDist > pipDist * 1.12 && tipDist > mcpDist * 1.28;
    };

    const indexUp = isExtended(8, 6, 5);
    const middleUp = isExtended(12, 10, 9);
    const ringUp = isExtended(16, 14, 13);
    const pinkyUp = isExtended(20, 18, 17);
    const thumbUp = dist2D(thumbTip, pinkyMcp) > dist2D(lm[2], pinkyMcp) * 1.12;

    const pinchDist = dist2D(thumbTip, indexTip) / palmScale;
    const extendedCount =
      (indexUp ? 1 : 0) + (middleUp ? 1 : 0) + (ringUp ? 1 : 0) + (pinkyUp ? 1 : 0);

    // Openness ratio 0..1
    const avgTipDist =
      (dist2D(indexTip, wrist) +
        dist2D(middleTip, wrist) +
        dist2D(ringTip, wrist) +
        dist2D(pinkyTip, wrist)) /
      (4 * palmScale);
    const openness = Math.min(1, Math.max(0, (avgTipDist - 0.85) / 1.15));

    let gesture = 'OPEN_PALM';
    if (pinchDist < 0.42 && (middleUp || ringUp || !(!indexUp && !middleUp && !ringUp && !pinkyUp))) {
      gesture = 'PINCH';
    } else if (extendedCount === 0 && openness < 0.34) {
      gesture = 'FIST';
    } else if (indexUp && !middleUp && !ringUp && !pinkyUp) {
      gesture = 'POINT';
    } else if (indexUp && middleUp && !ringUp && !pinkyUp) {
      gesture = 'PEACE';
    } else if (indexUp && !middleUp && !ringUp && pinkyUp) {
      gesture = 'ROCK_ON';
    } else if (extendedCount >= 3 || (extendedCount >= 2 && thumbUp)) {
      gesture = 'OPEN_PALM';
    } else {
      gesture = 'FIST';
    }

    return {
      landmarks: lm,
      side,
      gesture,
      palmX,
      palmY,
      palmScale,
      openness,
      pinchX: (thumbTip.x + indexTip.x) * 0.5,
      pinchY: (thumbTip.y + indexTip.y) * 0.5,
      indexX: indexTip.x,
      indexY: indexTip.y,
      thumbX: thumbTip.x,
      thumbY: thumbTip.y,
      pinchStrength: Math.min(1, Math.max(0, 1 - pinchDist / 0.55)),
    };
  }

  _smoothLandmarks(rawHands) {
    const smoothFactor = 0.42;
    const result = [];

    for (let i = 0; i < rawHands.length; i++) {
      const raw = rawHands[i];
      const prev = this._smoothedHands[i];

      if (!prev || prev.length !== raw.length) {
        result.push(raw.map((p) => ({ x: p.x, y: p.y, z: p.z || 0 })));
      } else {
        result.push(
          raw.map((p, idx) => ({
            x: lerp(prev[idx].x, p.x, smoothFactor),
            y: lerp(prev[idx].y, p.y, smoothFactor),
            z: lerp(prev[idx].z, p.z || 0, smoothFactor),
          }))
        );
      }
    }

    this._smoothedHands = result;
    return result;
  }

  _updateDemo(dt) {
    this.demoTime += dt;
    // 22-second looping cinematic choreography showing every signature TikTok move!
    const cycle = this.demoTime % 22.0;
    const hands = [];

    if (cycle < 4.5) {
      // Phase 0: Single Open Palm smoothly orbiting the cosmos
      const t = cycle / 4.5;
      const cx = 0.5 + Math.sin(t * Math.PI * 2) * 0.2;
      const cy = 0.52 + Math.cos(t * Math.PI * 2) * 0.1;
      const lm = buildSyntheticHand(cx, cy, 0.16, 'OPEN_PALM', Math.sin(t * 6) * 0.2);
      hands.push(this._classifyHand(lm, 'Right'));
      hands[0].gesture = 'OPEN_PALM';
    } else if (cycle < 8.5) {
      // Phase 1: Pinch Vortex pulling particles in a figure-8
      const t = (cycle - 4.5) / 4.0;
      const cx = 0.5 + Math.sin(t * Math.PI * 2) * 0.18;
      const cy = 0.48 + Math.sin(t * Math.PI * 4) * 0.1;
      const lm = buildSyntheticHand(cx, cy, 0.155, 'PINCH', -0.15);
      hands.push(this._classifyHand(lm, 'Right'));
      hands[0].gesture = 'PINCH';
    } else if (cycle < 11.2) {
      // Phase 2: Fist Implosion building high-energy core
      const t = (cycle - 8.5) / 2.7;
      const jitter = Math.sin(this.demoTime * 35) * 0.004 * t;
      const lm = buildSyntheticHand(0.5 + jitter, 0.5 + jitter, 0.165, 'FIST', 0);
      hands.push(this._classifyHand(lm, 'Right'));
      hands[0].gesture = 'FIST';
    } else if (cycle < 13.0) {
      // Phase 3: Open Palm Supernova Explosion!
      const t = (cycle - 11.2) / 1.8;
      const lm = buildSyntheticHand(0.5, 0.5, 0.17 + t * 0.02, 'OPEN_PALM', 0);
      hands.push(this._classifyHand(lm, 'Right'));
      hands[0].gesture = 'OPEN_PALM';
    } else if (cycle < 15.2) {
      // Phase 4: Peace Sign Morph to Next Shape!
      const lm = buildSyntheticHand(0.54, 0.5, 0.16, 'PEACE', 0.08);
      hands.push(this._classifyHand(lm, 'Right'));
      hands[0].gesture = 'PEACE';
    } else {
      // Phase 5 (15.2 -> 22.0): Dual Hands Red + Blue Expanding, Twisting, Charging & Hollow Purple Fusion!
      const t = (cycle - 15.2) / 6.8;
      let sep;
      let tilt;
      if (t < 0.36) {
        // Expand wide & twist like Tony Stark / Jarvis
        const p = t / 0.36;
        sep = lerp(0.16, 0.31, Math.sin(p * Math.PI * 0.5));
        tilt = Math.sin(p * Math.PI) * 0.24;
      } else if (t < 0.62) {
        // Bring Red & Blue palms rapidly together
        const p = (t - 0.36) / 0.26;
        sep = lerp(0.31, 0.055, p * p);
        tilt = 0;
      } else if (t < 0.78) {
        // Hold close & tremble while Hollow Purple charges to 100% and detonates!
        sep = 0.055 + Math.sin(this.demoTime * 42) * 0.004;
        tilt = 0;
      } else {
        // Dramatic rebound blast outward after Fusion detonation!
        const p = (t - 0.78) / 0.22;
        sep = lerp(0.055, 0.28, Math.sin(p * Math.PI * 0.5));
        tilt = 0;
      }

      const leftLm = buildSyntheticHand(0.5 - sep, 0.52 - tilt * 0.15, 0.145, 'OPEN_PALM', 0.12, true);
      const rightLm = buildSyntheticHand(0.5 + sep, 0.52 + tilt * 0.15, 0.145, 'OPEN_PALM', -0.12, false);
      const hL = this._classifyHand(leftLm, 'Left');
      const hR = this._classifyHand(rightLm, 'Right');
      hL.gesture = 'OPEN_PALM';
      hR.gesture = 'OPEN_PALM';
      hands.push(hL, hR);
    }

    return hands;
  }

  _updatePointer() {
    if (!this.pointer.active) return [];

    let gesture = 'OPEN_PALM';
    if (this.pointer.rightDown) {
      gesture = 'FIST';
    } else if (this.pointer.down) {
      gesture = 'PINCH';
    }

    return [
      {
        landmarks: null,
        side: 'Pointer',
        gesture,
        palmX: this.pointer.x,
        palmY: this.pointer.y,
        palmScale: 0.14,
        openness: gesture === 'FIST' ? 0.1 : 0.72,
        pinchX: this.pointer.x,
        pinchY: this.pointer.y,
        indexX: this.pointer.x,
        indexY: this.pointer.y,
        thumbX: this.pointer.x,
        thumbY: this.pointer.y,
        pinchStrength: gesture === 'PINCH' ? 1.0 : 0.0,
      },
    ];
  }

  _updateCamera() {
    if (!this.cameraReady || !this.handLandmarker || this.video.readyState < 2) {
      return [];
    }

    const nowMs = performance.now();
    if (this.video.currentTime !== this.lastVideoTime) {
      this.lastVideoTime = this.video.currentTime;
      const results = this.handLandmarker.detectForVideo(this.video, nowMs);

      if (results?.landmarks?.length) {
        const mapped = results.landmarks.map((lmList) =>
          lmList.map((pt) => ({
            x: this.mirrored ? 1.0 - pt.x : pt.x,
            y: pt.y,
            z: pt.z,
          }))
        );
        const smoothed = this._smoothLandmarks(mapped);
        this._cachedCameraHands = smoothed.map((lm, i) => {
          const handedness = results.handednesses?.[i]?.[0]?.categoryName || (i === 0 ? 'Right' : 'Left');
          return this._classifyHand(lm, handedness);
        });
      } else {
        this._smoothedHands = [];
        this._cachedCameraHands = [];
      }
    }

    return this._cachedCameraHands || [];
  }

  /**
   * Main per-frame update returning unified hand state & firing gesture events.
   */
  update() {
    const now = performance.now();
    const dt = Math.min(0.05, (now - this._lastUpdate) / 1000);
    this._lastUpdate = now;

    this._morphCooldown = Math.max(0, this._morphCooldown - dt);
    this._paletteCooldown = Math.max(0, this._paletteCooldown - dt);
    this._fusionCooldown = Math.max(0, this._fusionCooldown - dt);

    let hands = [];
    if (this.mode === 'camera') {
      hands = this._updateCamera();
    } else if (this.mode === 'demo') {
      hands = this._updateDemo(dt);
    } else {
      hands = this._updatePointer();
    }

    // --- Event Triggers: Fist Release Supernova ---
    const anyFist = hands.some((h) => h.gesture === 'FIST');
    const anyOpen = hands.some((h) => h.gesture === 'OPEN_PALM');

    if (anyFist) {
      this._fistHoldTime = Math.min(2.0, this._fistHoldTime + dt);
    } else {
      if (this._fistHoldTime > 0.35 && anyOpen) {
        const power = Math.min(1.3, 0.75 + this._fistHoldTime * 0.45);
        this.callbacks.onSupernova?.(power);
      }
      this._fistHoldTime = Math.max(0, this._fistHoldTime - dt * 3.0);
    }

    // --- Event Triggers: Peace Hold Morph ---
    const peaceHand = hands.find((h) => h.gesture === 'PEACE');
    let peaceProgress = 0;
    if (peaceHand && this._morphCooldown <= 0) {
      this._peaceHoldTime += dt;
      peaceProgress = Math.min(1, this._peaceHoldTime / 0.65);
      if (peaceProgress >= 1) {
        this._peaceHoldTime = 0;
        this._morphCooldown = 1.4;
        this.callbacks.onMorphNext?.();
      }
    } else {
      this._peaceHoldTime = Math.max(0, this._peaceHoldTime - dt * 2.5);
      peaceProgress = Math.min(1, this._peaceHoldTime / 0.65);
    }

    // --- Event Triggers: Rock-On Hold Palette Cycle ---
    const rockHand = hands.find((h) => h.gesture === 'ROCK_ON');
    let paletteProgress = 0;
    if (rockHand && this._paletteCooldown <= 0) {
      this._rockHoldTime += dt;
      paletteProgress = Math.min(1, this._rockHoldTime / 0.55);
      if (paletteProgress >= 1) {
        this._rockHoldTime = 0;
        this._paletteCooldown = 1.2;
        this.callbacks.onPaletteNext?.();
      }
    } else {
      this._rockHoldTime = Math.max(0, this._rockHoldTime - dt * 2.5);
      paletteProgress = Math.min(1, this._rockHoldTime / 0.55);
    }

    // --- Dual-Hand Metrics & Hollow Purple Fusion ---
    let dual = null;
    if (hands.length >= 2) {
      // Order left-to-right on screen for consistent Red (Left) + Blue (Right) aura
      const sorted = [...hands].sort((a, b) => a.palmX - b.palmX);
      const left = sorted[0];
      const right = sorted[1];

      const dx = right.palmX - left.palmX;
      const dy = right.palmY - left.palmY;
      const distance = Math.hypot(dx, dy);
      const angle = Math.atan2(dy, dx);
      const midX = (left.palmX + right.palmX) * 0.5;
      const midY = (left.palmY + right.palmY) * 0.5;

      // Fusion charge when both palms come close together!
      if (distance < 0.2 && this._fusionCooldown <= 0) {
        const proximity = Math.min(1, (0.2 - distance) / 0.11);
        this._fusionCharge = Math.min(1, this._fusionCharge + dt * (1.2 + proximity * 1.4));
        if (this._fusionCharge >= 0.99) {
          this._fusionCharge = 0;
          this._fusionCooldown = 2.2;
          this.callbacks.onFusionBurst?.();
        }
      } else {
        this._fusionCharge = Math.max(0, this._fusionCharge - dt * 1.4);
      }

      dual = {
        left,
        right,
        distance,
        angle,
        midX,
        midY,
        fusionCharge: this._fusionCharge,
      };
    } else {
      this._fusionCharge = Math.max(0, this._fusionCharge - dt * 1.8);
    }

    // Determine primary HUD gesture label
    let activeGesture = null;
    if (dual) {
      activeGesture = dual.fusionCharge > 0.15 ? 'FUSION' : 'DUAL_SCALE';
    } else if (hands.length === 1) {
      activeGesture = hands[0].gesture;
    }

    return {
      mode: this.mode,
      hands,
      dual,
      activeGesture,
      fistCharge: Math.min(1, this._fistHoldTime / 0.8),
      peaceProgress,
      paletteProgress,
      fusionCharge: this._fusionCharge,
    };
  }
}
