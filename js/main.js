/**
 * AETHER // Main Studio Application Orchestrator
 * Connects ParticleEngine, HandTracker, HudOverlay, AudioSynth, and StudioRecorder.
 */

import { FORMATIONS, PALETTES } from './formations.js';
import { ParticleEngine } from './particleEngine.js';
import { HandTracker, GESTURE_LABELS } from './handTracker.js';
import { HudOverlay } from './hudOverlay.js';
import { AudioSynth } from './audioSynth.js';
import { StudioRecorder } from './recorder.js';

// DOM references
const videoEl = document.getElementById('webcam');
const webglCanvas = document.getElementById('webgl-canvas');
const hudCanvas = document.getElementById('hud-canvas');
const tiktokFrame = document.getElementById('tiktok-frame');

const modePill = document.getElementById('mode-pill');
const fpsVal = document.getElementById('fps-val');
const particleVal = document.getElementById('particle-val');
const gestureDot = document.getElementById('gesture-dot');
const gestureTitle = document.getElementById('gesture-title');
const gestureHint = document.getElementById('gesture-hint');

const btnCamera = document.getElementById('btn-camera');
const btnCameraText = document.getElementById('btn-camera-text');
const btnDemo = document.getElementById('btn-demo');
const btnRecord = document.getElementById('btn-record');
const recLabel = document.getElementById('rec-label');
const btnSnapshot = document.getElementById('btn-snapshot');
const btnTiktok = document.getElementById('btn-tiktok');
const btnAudio = document.getElementById('btn-audio');
const iconAudioOff = document.getElementById('icon-audio-off');
const iconAudioOn = document.getElementById('icon-audio-on');
const btnSettings = document.getElementById('btn-settings');
const btnGuide = document.getElementById('btn-guide');
const btnClean = document.getElementById('btn-clean');
const btnRestoreUi = document.getElementById('btn-restore-ui');
const btnSupernova = document.getElementById('btn-supernova');

const settingsPanel = document.getElementById('settings-panel');
const btnCloseSettings = document.getElementById('btn-close-settings');
const sliderCamOpacity = document.getElementById('slider-cam-opacity');
const valCamOpacity = document.getElementById('val-cam-opacity');
const sliderBloom = document.getElementById('slider-bloom');
const valBloom = document.getElementById('val-bloom');
const qualityGroup = document.getElementById('quality-group');
const toggleSkeleton = document.getElementById('toggle-skeleton');
const toggleMirror = document.getElementById('toggle-mirror');

const welcomeCard = document.getElementById('welcome-card');
const welcomeStartCam = document.getElementById('welcome-start-cam');
const welcomeStartDemo = document.getElementById('welcome-start-demo');
const welcomeDismiss = document.getElementById('welcome-dismiss');
const welcomeStatus = document.getElementById('welcome-status');

const guideModal = document.getElementById('guide-modal');
const btnCloseGuide = document.getElementById('btn-close-guide');

const formationBar = document.getElementById('formation-bar');
const paletteBar = document.getElementById('palette-bar');
const toastEl = document.getElementById('toast');

// App State
const appState = {
  cameraOpacity: 0.38,
  mirrored: true,
  tiktokVertical: false,
  cleanMode: false,
  toastTimer: null,
};

// Initialize Core Engines
const engine = new ParticleEngine(webglCanvas);
const hud = new HudOverlay(hudCanvas);
const audio = new AudioSynth();
const recorder = new StudioRecorder({ videoEl, webglCanvas, hudCanvas });

const tracker = new HandTracker(videoEl, {
  onSupernova: (power) => {
    engine.triggerShockwave(power, false);
    const pal = PALETTES[engine.currentPaletteIndex];
    hud.triggerBurst(0.5, 0.5, pal.swatch[0], 'SUPERNOVA');
    audio.playSupernova(false);
  },
  onMorphNext: () => {
    const next = engine.nextFormation();
    syncFormationUI();
    syncPaletteUI();
    hud.triggerBurst(0.5, 0.5, PALETTES[engine.currentPaletteIndex].swatch[0], next.name.toUpperCase());
    audio.playMorphChime();
    showToast(`Morph → ${next.name}`);
  },
  onPaletteNext: () => {
    const pal = engine.nextPalette();
    syncPaletteUI();
    hud.triggerBurst(0.5, 0.5, pal.swatch[0], pal.name.toUpperCase());
    audio.playMorphChime();
    showToast(`Palet Warna → ${pal.name}`);
  },
  onFusionBurst: () => {
    engine.setPalette(2); // Hollow Purple palette
    engine.triggerShockwave(1.35, true);
    syncPaletteUI();
    hud.triggerBurst(0.5, 0.5, '#c084fc', 'HOLLOW PURPLE FUSION');
    audio.playSupernova(true);
    showToast('HOLLOW PURPLE FUSION!');
  },
});

// ============================================================================
// UI Construction & Synchronization
// ============================================================================

function buildDock() {
  formationBar.innerHTML = '';
  FORMATIONS.forEach((f, idx) => {
    const btn = document.createElement('button');
    btn.className = 'form-btn' + (idx === 0 ? ' active' : '');
    btn.dataset.idx = String(idx);
    btn.innerHTML = `<span class="idx">${idx + 1}</span><span>${f.short}</span>`;
    btn.addEventListener('click', () => selectFormation(idx));
    formationBar.appendChild(btn);
  });

  paletteBar.innerHTML = '';
  PALETTES.forEach((p, idx) => {
    const dot = document.createElement('button');
    dot.className = 'palette-dot' + (idx === 0 ? ' active' : '');
    dot.dataset.idx = String(idx);
    dot.title = p.name;
    dot.style.background = `linear-gradient(135deg, ${p.swatch[0]}, ${p.swatch[1]}, ${p.swatch[2]})`;
    dot.addEventListener('click', () => {
      const pal = engine.setPalette(idx);
      syncPaletteUI();
      audio.playMorphChime();
      showToast(`Warna: ${pal.name}`);
    });
    paletteBar.appendChild(dot);
  });
}

function selectFormation(idx) {
  const f = engine.setFormation(idx, true);
  syncFormationUI();
  syncPaletteUI();
  const pal = PALETTES[engine.currentPaletteIndex];
  hud.triggerBurst(0.5, 0.5, pal.swatch[0], f.name.toUpperCase());
  audio.playMorphChime();
  showToast(`Formasi: ${f.name}`);
}

function syncFormationUI() {
  const btns = formationBar.querySelectorAll('.form-btn');
  btns.forEach((b, i) => b.classList.toggle('active', i === engine.currentFormationIndex));
}

function syncPaletteUI() {
  const dots = paletteBar.querySelectorAll('.palette-dot');
  dots.forEach((d, i) => d.classList.toggle('active', i === engine.currentPaletteIndex));
}

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.remove('hidden');
  clearTimeout(appState.toastTimer);
  appState.toastTimer = setTimeout(() => toastEl.classList.add('hidden'), 2100);
}

function updateModeUI() {
  const mode = tracker.mode;
  modePill.classList.remove('camera', 'demo');

  if (mode === 'camera') {
    modePill.textContent = 'KAMERA LIVE';
    modePill.classList.add('camera');
    btnCamera.classList.add('active');
    btnCameraText.textContent = 'Aktif';
    btnDemo.classList.remove('active');
    videoEl.style.opacity = String(appState.cameraOpacity);
  } else if (mode === 'demo') {
    modePill.textContent = 'DEMO VIRTUAL';
    modePill.classList.add('demo');
    btnCamera.classList.remove('active');
    btnCameraText.textContent = 'Kamera';
    btnDemo.classList.add('active');
    videoEl.style.opacity = '0';
  } else {
    modePill.textContent = 'INTERAKTIF';
    btnCamera.classList.remove('active');
    btnCameraText.textContent = 'Kamera';
    btnDemo.classList.remove('active');
    videoEl.style.opacity = '0';
  }
}

function updateGestureBanner(handState) {
  if (handState.activeGesture && GESTURE_LABELS[handState.activeGesture]) {
    const info = GESTURE_LABELS[handState.activeGesture];
    gestureTitle.textContent = info.label;
    gestureHint.textContent = info.hint;

    const colorMap = {
      OPEN_PALM: '#00f5ff',
      PINCH: '#c084fc',
      FIST: '#ff7b00',
      POINT: '#38bdf8',
      PEACE: '#ff2a85',
      ROCK_ON: '#a855f7',
      DUAL_SCALE: '#38bdf8',
      FUSION: '#d946ef',
    };
    const col = colorMap[handState.activeGesture] || '#00f5ff';
    gestureDot.style.background = col;
    gestureDot.style.boxShadow = `0 0 10px ${col}`;
  } else {
    const form = FORMATIONS[engine.currentFormationIndex];
    gestureTitle.textContent = form.name;
    gestureHint.textContent =
      tracker.mode === 'camera'
        ? 'Arahkan telapak tanganmu ke depan kamera'
        : 'Klik & tahan utk Vortex • Klik kanan utk Implosi • Tekan Space utk Supernova';
    const col = PALETTES[engine.currentPaletteIndex].swatch[0];
    gestureDot.style.background = col;
    gestureDot.style.boxShadow = `0 0 10px ${col}`;
  }
}

// ============================================================================
// Actions: Camera, Demo, Recording, Audio, Clean Mode
// ============================================================================

async function startCameraFlow(fromWelcome = false) {
  if (tracker.mode === 'camera') {
    tracker.stopCamera();
    updateModeUI();
    showToast('Kamera dimatikan');
    return;
  }

  const setStatus = (text, isErr = false) => {
    if (fromWelcome) {
      welcomeStatus.textContent = text;
      welcomeStatus.classList.remove('hidden');
      welcomeStatus.classList.toggle('error', isErr);
    } else {
      showToast(text);
    }
  };

  try {
    setStatus('Menginisialisasi kamera & AI MediaPipe...');
    await tracker.enableCamera((s) => setStatus(s));
    welcomeCard.classList.add('hidden');
    updateModeUI();
    showToast('Hand Tracking Aktif! Angkat tanganmu di depan kamera');
  } catch (err) {
    console.error(err);
    const msg =
      err?.name === 'NotAllowedError'
        ? 'Izin kamera ditolak. Izinkan kamera di browser atau coba Demo Tangan Virtual.'
        : err?.name === 'NotFoundError'
          ? 'Webcam tidak ditemukan. Kamu bisa langsung coba Demo Tangan Virtual!'
          : `Gagal membuka kamera: ${err?.message || 'Unknown error'}`;
    setStatus(msg, true);
    updateModeUI();
  }
}

function toggleDemoMode(forceOn = null) {
  const nextOn = forceOn !== null ? forceOn : tracker.mode !== 'demo';
  if (nextOn) {
    tracker.setMode('demo');
    welcomeCard.classList.add('hidden');
    showToast('Demo Tangan Virtual Aktif — Menampilkan semua gestur!');
  } else {
    tracker.setMode('pointer');
    showToast('Mode Interaktif Mouse / Sentuhan');
  }
  updateModeUI();
}

function toggleRecording() {
  if (recorder.recording) {
    recorder.stopRecording();
    btnRecord.classList.remove('recording');
    recLabel.textContent = 'Rekam';
    showToast('Video tersimpan (.webm)!');
    return;
  }

  try {
    recorder.startRecording(
      {
        tiktokVertical: appState.tiktokVertical,
        cameraActive: tracker.cameraReady,
        cameraOpacity: appState.cameraOpacity,
        mirrored: appState.mirrored,
      },
      () => {
        btnRecord.classList.remove('recording');
        recLabel.textContent = 'Rekam';
      }
    );
    btnRecord.classList.add('recording');
    showToast(
      appState.tiktokVertical
        ? 'Merekam format 9:16 TikTok...'
        : 'Merekam video studio...'
    );
  } catch (err) {
    showToast(err.message || 'Gagal memulai rekaman');
  }
}

function toggleAudio() {
  const on = audio.toggle();
  btnAudio.classList.toggle('active', on);
  iconAudioOff.classList.toggle('hidden', on);
  iconAudioOn.classList.toggle('hidden', !on);
  showToast(on ? 'Audio Sci-Fi Synth Aktif' : 'Audio Dimatikan');
}

function setCleanMode(on) {
  appState.cleanMode = on;
  document.body.classList.toggle('clean-mode', on);
  btnRestoreUi.classList.toggle('hidden', !on);
  if (on) {
    settingsPanel.classList.add('hidden');
    btnSettings.classList.remove('active');
  }
}

// ============================================================================
// Event Listeners
// ============================================================================

btnCamera.addEventListener('click', () => startCameraFlow(false));
welcomeStartCam.addEventListener('click', () => startCameraFlow(true));

btnDemo.addEventListener('click', () => toggleDemoMode());
welcomeStartDemo.addEventListener('click', () => toggleDemoMode(true));
welcomeDismiss.addEventListener('click', () => welcomeCard.classList.add('hidden'));

btnRecord.addEventListener('click', toggleRecording);

btnSnapshot.addEventListener('click', () => {
  recorder.takeSnapshot({
    tiktokVertical: appState.tiktokVertical,
    cameraActive: tracker.cameraReady,
    cameraOpacity: appState.cameraOpacity,
    mirrored: appState.mirrored,
  });
  showToast('Snapshot PNG berhasil disimpan!');
});

btnTiktok.addEventListener('click', () => {
  appState.tiktokVertical = !appState.tiktokVertical;
  btnTiktok.classList.toggle('active', appState.tiktokVertical);
  tiktokFrame.classList.toggle('hidden', !appState.tiktokVertical);
  showToast(appState.tiktokVertical ? 'Frame 9:16 TikTok Aktif' : 'Frame Fullscreen');
});

btnAudio.addEventListener('click', toggleAudio);

btnSettings.addEventListener('click', () => {
  const open = settingsPanel.classList.toggle('hidden');
  btnSettings.classList.toggle('active', !open);
});
btnCloseSettings.addEventListener('click', () => {
  settingsPanel.classList.add('hidden');
  btnSettings.classList.remove('active');
});

btnGuide.addEventListener('click', () => guideModal.classList.remove('hidden'));
btnCloseGuide.addEventListener('click', () => guideModal.classList.add('hidden'));
guideModal.addEventListener('click', (e) => {
  if (e.target === guideModal) guideModal.classList.add('hidden');
});

btnClean.addEventListener('click', () => setCleanMode(true));
btnRestoreUi.addEventListener('click', () => setCleanMode(false));

btnSupernova.addEventListener('click', () => {
  engine.triggerShockwave(1.15, false);
  const pal = PALETTES[engine.currentPaletteIndex];
  hud.triggerBurst(0.5, 0.5, pal.swatch[0], 'SUPERNOVA');
  audio.playSupernova(false);
});

// Settings sliders & toggles
sliderCamOpacity.addEventListener('input', () => {
  const v = Number(sliderCamOpacity.value);
  appState.cameraOpacity = v / 100;
  valCamOpacity.textContent = `${v}%`;
  if (tracker.mode === 'camera') {
    videoEl.style.opacity = String(appState.cameraOpacity);
  }
});

sliderBloom.addEventListener('input', () => {
  const v = Number(sliderBloom.value) / 100;
  valBloom.textContent = v.toFixed(2);
  engine.setBloomStrength(v);
});

qualityGroup.addEventListener('click', (e) => {
  const btn = e.target.closest('.seg-btn');
  if (!btn) return;
  const count = Number(btn.dataset.count);
  qualityGroup.querySelectorAll('.seg-btn').forEach((b) => b.classList.remove('active'));
  btn.classList.add('active');
  engine.setParticleCount(count);
  particleVal.textContent = `${Math.round(count / 1000)}K`;
  showToast(`Kepadatan Partikel: ${Math.round(count / 1000)}K`);
});

toggleSkeleton.addEventListener('change', () => {
  hud.visible = toggleSkeleton.checked;
});

toggleMirror.addEventListener('change', () => {
  appState.mirrored = toggleMirror.checked;
  tracker.setMirrored(appState.mirrored);
  videoEl.classList.toggle('mirrored', appState.mirrored);
});

// Keyboard shortcuts
window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;
  const key = e.key.toLowerCase();

  if (key >= '1' && key <= String(FORMATIONS.length)) {
    selectFormation(Number(key) - 1);
  } else if (key === 'c') {
    const pal = engine.nextPalette();
    syncPaletteUI();
    audio.playMorphChime();
    showToast(`Palet Warna: ${pal.name}`);
  } else if (key === ' ') {
    e.preventDefault();
    engine.triggerShockwave(1.15, false);
    hud.triggerBurst(0.5, 0.5, PALETTES[engine.currentPaletteIndex].swatch[0], 'SUPERNOVA');
    audio.playSupernova(false);
  } else if (key === 'h') {
    setCleanMode(!appState.cleanMode);
  } else if (key === 'm') {
    toggleAudio();
  } else if (key === 'r') {
    toggleRecording();
  } else if (key === 'escape') {
    guideModal.classList.add('hidden');
    settingsPanel.classList.add('hidden');
    btnSettings.classList.remove('active');
    if (appState.cleanMode) setCleanMode(false);
  }
});

window.addEventListener('resize', () => {
  engine.resize();
  hud.resize();
});

// ============================================================================
// Main 60FPS Render Loop
// ============================================================================

buildDock();
updateModeUI();

let uiTick = 0;
function animate(nowMs) {
  requestAnimationFrame(animate);

  const handState = tracker.update();
  engine.applyHandState(handState);
  engine.update();

  const pal = PALETTES[engine.currentPaletteIndex];
  const formId = FORMATIONS[engine.currentFormationIndex].id;
  hud.render(handState, pal, formId, nowMs * 0.001);

  audio.updateFromState(handState, engine.compression);

  if (recorder.recording) {
    recorder.captureFrame({
      cameraActive: tracker.cameraReady,
      cameraOpacity: appState.cameraOpacity,
      mirrored: appState.mirrored,
    });
  }

  // Throttle lightweight DOM telemetry updates (~10Hz)
  uiTick++;
  if (uiTick % 6 === 0) {
    fpsVal.textContent = String(engine.fps);
    updateGestureBanner(handState);
    if (recorder.recording) {
      recLabel.textContent = recorder.getElapsedLabel();
    }
  }
}

requestAnimationFrame(animate);
