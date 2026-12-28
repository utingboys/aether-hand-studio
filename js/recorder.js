/**
 * AETHER // Composite Video Recorder & Snapshot Studio
 * Composites AR Camera + 3D Bloom WebGL + 2D Hand Skeleton into clean WebM clips or PNG frames.
 * Supports both Fullscreen and 9:16 TikTok Vertical crop capture!
 */

export class StudioRecorder {
  constructor({ videoEl, webglCanvas, hudCanvas }) {
    this.videoEl = videoEl;
    this.webglCanvas = webglCanvas;
    this.hudCanvas = hudCanvas;

    this.compositeCanvas = document.createElement('canvas');
    this.ctx = this.compositeCanvas.getContext('2d');

    this.recording = false;
    this.mediaRecorder = null;
    this.chunks = [];
    this.startTime = 0;
  }

  _configureDimensions(tiktokVertical) {
    const sw = window.innerWidth;
    const sh = window.innerHeight;

    if (tiktokVertical) {
      // Crisp 9:16 crop centered on viewport
      const targetH = Math.min(1280, sh);
      const targetW = Math.round((targetH * 9) / 16);
      this.compositeCanvas.width = targetW;
      this.compositeCanvas.height = targetH;
      this.cropMode = true;
    } else {
      const scale = Math.min(1.0, 1280 / Math.max(sw, 1));
      this.compositeCanvas.width = Math.round(sw * scale);
      this.compositeCanvas.height = Math.round(sh * scale);
      this.cropMode = false;
    }
  }

  /**
   * Call once per animation frame right after WebGL + HUD finish rendering.
   */
  captureFrame({ cameraActive, cameraOpacity, mirrored }) {
    if (!this.recording) return;
    this._drawComposite({ cameraActive, cameraOpacity, mirrored });
  }

  _drawComposite({ cameraActive, cameraOpacity, mirrored }) {
    const cw = this.compositeCanvas.width;
    const ch = this.compositeCanvas.height;
    const sw = window.innerWidth;
    const sh = window.innerHeight;
    const ctx = this.ctx;

    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1.0;
    ctx.fillStyle = '#03050a';
    ctx.fillRect(0, 0, cw, ch);

    // Compute source crop rectangle if in 9:16 TikTok vertical mode
    let srcX = 0;
    let srcY = 0;
    let srcW = sw;
    let srcH = sh;
    if (this.cropMode && sw / sh > 9 / 16) {
      srcW = sh * (9 / 16);
      srcX = (sw - srcW) * 0.5;
    }

    // 1. Mirrored AR webcam layer (if enabled & opacity > 0)
    if (cameraActive && cameraOpacity > 0.01 && this.videoEl.readyState >= 2) {
      const vw = this.videoEl.videoWidth || 1280;
      const vh = this.videoEl.videoHeight || 720;
      // Cover-fit video into viewport first
      const vAspect = vw / vh;
      const sAspect = sw / sh;
      let drawW = sw;
      let drawH = sh;
      let drawX = 0;
      let drawY = 0;
      if (vAspect > sAspect) {
        drawW = sh * vAspect;
        drawX = (sw - drawW) * 0.5;
      } else {
        drawH = sw / vAspect;
        drawY = (sh - drawH) * 0.5;
      }

      ctx.save();
      ctx.globalAlpha = cameraOpacity;
      const scaleX = cw / srcW;
      const scaleY = ch / srcH;
      ctx.translate(-srcX * scaleX, -srcY * scaleY);
      ctx.scale(scaleX, scaleY);
      if (mirrored) {
        ctx.translate(sw, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(this.videoEl, drawX, drawY, drawW, drawH);
      ctx.restore();
    }

    // 2. WebGL 3D Bloom Particles via 'screen' blend so pure black stays transparent over AR video
    const wglScaleX = this.webglCanvas.width / sw;
    const wglScaleY = this.webglCanvas.height / sh;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = 1.0;
    ctx.drawImage(
      this.webglCanvas,
      srcX * wglScaleX,
      srcY * wglScaleY,
      srcW * wglScaleX,
      srcH * wglScaleY,
      0,
      0,
      cw,
      ch
    );
    ctx.restore();

    // 3. 2D Cybernetic Hand Skeleton & Lightning HUD
    const hudScaleX = this.hudCanvas.width / sw;
    const hudScaleY = this.hudCanvas.height / sh;
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(
      this.hudCanvas,
      srcX * hudScaleX,
      srcY * hudScaleY,
      srcW * hudScaleX,
      srcH * hudScaleY,
      0,
      0,
      cw,
      ch
    );
    ctx.restore();

    ctx.restore();
  }

  takeSnapshot(opts) {
    this._configureDimensions(opts.tiktokVertical);
    this._drawComposite(opts);
    const dataUrl = this.compositeCanvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `aether-hand-tracking-${Date.now()}.png`;
    a.click();
  }

  startRecording(opts, onStop) {
    if (this.recording) return false;
    if (typeof MediaRecorder === 'undefined') {
      throw new Error('Browser tidak mendukung MediaRecorder.');
    }

    this._configureDimensions(opts.tiktokVertical);
    this._drawComposite(opts);

    const stream = this.compositeCanvas.captureStream(30);
    const mimeCandidates = [
      'video/webm;codecs=vp9',
      'video/webm;codecs=vp8',
      'video/webm',
    ];
    const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';

    this.chunks = [];
    this.mediaRecorder = new MediaRecorder(stream, mimeType ? { mimeType, videoBitsPerSecond: 6000000 } : undefined);
    this.mediaRecorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) this.chunks.push(e.data);
    };
    this.mediaRecorder.onstop = () => {
      const blob = new Blob(this.chunks, { type: mimeType || 'video/webm' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `aether-tiktok-${opts.tiktokVertical ? '9x16-' : ''}${Date.now()}.webm`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      onStop?.();
    };

    this.mediaRecorder.start(250);
    this.recording = true;
    this.startTime = performance.now();
    return true;
  }

  stopRecording() {
    if (!this.recording || !this.mediaRecorder) return;
    this.recording = false;
    if (this.mediaRecorder.state !== 'inactive') {
      this.mediaRecorder.stop();
    }
  }

  getElapsedLabel() {
    if (!this.recording) return '00:00';
    const sec = Math.floor((performance.now() - this.startTime) / 1000);
    const mm = String(Math.floor(sec / 60)).padStart(2, '0');
    const ss = String(sec % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  }
}
