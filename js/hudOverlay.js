/**
 * AETHER // Cybernetic 2D Hand Skeleton, Eldritch Sigil & Plasma Arc HUD Overlay
 */

import { HAND_CONNECTIONS } from './handTracker.js';

const FINGERTIPS = [4, 8, 12, 16, 20];

export class HudOverlay {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.visible = true;
    this.trails = [[], []]; // fingertip plasma trails per hand
    this.bursts = [];       // expanding 2D kinetic rings on morph/fusion/supernova
    this.resize();
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.dpr = dpr;
    this.canvas.width = Math.floor(this.width * dpr);
    this.canvas.height = Math.floor(this.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  triggerBurst(nx, ny, color = '#00f5ff', label = '') {
    this.bursts.push({
      x: nx * this.width,
      y: ny * this.height,
      radius: 24,
      maxRadius: Math.min(this.width, this.height) * 0.48,
      alpha: 1.0,
      color,
      label,
    });
  }

  render(handState, palette, formationId, timeSec) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    // Draw expanding shockwave rings & HUD callouts even if skeleton is hidden
    this._drawBursts(ctx);

    if (!this.visible || !handState) return;

    const hands = handState.hands || [];
    const primaryHex = palette?.swatch?.[0] || '#00f5ff';
    const midHex = palette?.swatch?.[1] || '#7b2fff';
    const accentHex = palette?.swatch?.[2] || '#ff2a85';

    // Dual-hand energy link & Red/Blue -> Hollow Purple plasma arcs
    if (handState.dual && hands.length >= 2) {
      this._drawDualEnergyBridge(ctx, handState.dual, timeSec);
    }

    // Per-hand cybernetic skeleton + palm sigil + gesture charge rings
    for (let i = 0; i < hands.length; i++) {
      const hand = hands[i];
      const isDual = hands.length >= 2 && handState.dual;

      let handColor = primaryHex;
      let secondaryColor = accentHex;
      if (isDual) {
        const isLeft = hand === handState.dual.left;
        handColor = isLeft ? '#ff2457' : '#00eaff';
        secondaryColor = '#c084fc';
      } else if (hand.gesture === 'FIST') {
        handColor = '#ff5400';
        secondaryColor = '#ffd166';
      } else if (hand.gesture === 'PINCH') {
        handColor = '#b44cff';
        secondaryColor = '#00f5ff';
      } else if (formationId === 'mandala') {
        handColor = '#ffb703';
        secondaryColor = '#fff0a6';
      }

      if (hand.landmarks) {
        this._drawSkeleton(ctx, hand.landmarks, handColor, secondaryColor);
      } else if (hand.side === 'Pointer' && (hand.gesture === 'PINCH' || hand.gesture === 'FIST')) {
        // Subtle tactile cursor ring for mouse/touch mode
        this._drawPointerReticle(ctx, hand, handColor, timeSec);
      }

      // Fingertip plasma ribbon trail
      this._updateAndDrawTrail(ctx, i, hand, handColor);

      // Palm holographic / Eldritch ring
      const px = hand.palmX * this.width;
      const py = hand.palmY * this.height;
      const baseR = Math.max(28, hand.palmScale * Math.min(this.width, this.height) * 0.65);

      if (hand.landmarks) {
        if (formationId === 'mandala' && hand.gesture === 'OPEN_PALM') {
          this._drawEldritchPalmSigil(ctx, px, py, baseR * 1.45, timeSec, '#ffaa00');
        } else {
          this._drawCyberPalmReticle(ctx, px, py, baseR, timeSec, handColor, hand.gesture);
        }
      }

      // Pinch vortex orb right between thumb & index
      if (hand.gesture === 'PINCH') {
        const vx = hand.pinchX * this.width;
        const vy = hand.pinchY * this.height;
        this._drawPlasmaOrb(ctx, vx, vy, 22 + Math.sin(timeSec * 14) * 4, '#d946ef', '#00f5ff');
      }

      // Gesture progress arcs (Peace Morph / Rock-On Palette / Fist Charge)
      if (hand.gesture === 'PEACE' && handState.peaceProgress > 0.02) {
        this._drawChargeRing(ctx, px, py - baseR * 0.9, 30, handState.peaceProgress, '#00f5ff', 'MORPH');
      } else if (hand.gesture === 'ROCK_ON' && handState.paletteProgress > 0.02) {
        this._drawChargeRing(ctx, px, py - baseR * 0.9, 30, handState.paletteProgress, midHex, 'COLOR');
      } else if (hand.gesture === 'FIST' && handState.fistCharge > 0.05) {
        this._drawChargeRing(ctx, px, py, baseR * 1.15, handState.fistCharge, '#ff6d00', 'CORE');
      }
    }

    // Fade trails for missing hands
    for (let i = hands.length; i < 2; i++) {
      if (this.trails[i].length > 0) this.trails[i].shift();
    }
  }

  _drawSkeleton(ctx, lm, color, accent) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Outer neon glow pass
    ctx.shadowColor = color;
    ctx.shadowBlur = 14;
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.72;
    ctx.lineWidth = 2.4;

    ctx.beginPath();
    for (let i = 0; i < HAND_CONNECTIONS.length; i++) {
      const [a, b] = HAND_CONNECTIONS[i];
      const pa = lm[a];
      const pb = lm[b];
      ctx.moveTo(pa.x * this.width, pa.y * this.height);
      ctx.lineTo(pb.x * this.width, pb.y * this.height);
    }
    ctx.stroke();

    // Inner bright core wire
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#ffffff';
    ctx.globalAlpha = 0.65;
    ctx.lineWidth = 0.9;
    ctx.stroke();

    // Joint nodes & blazing fingertip orbs
    for (let i = 0; i < lm.length; i++) {
      const x = lm[i].x * this.width;
      const y = lm[i].y * this.height;
      const isTip = FINGERTIPS.includes(i);

      if (isTip) {
        const grad = ctx.createRadialGradient(x, y, 0, x, y, 14);
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.35, color);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = 0.95;
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x, y, 14, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(x, y, 6.2, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(x, y, 2.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = color;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(x, y, 4.4, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  _drawCyberPalmReticle(ctx, x, y, r, t, color, gesture) {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 10;

    // Rotating segmented outer ring
    ctx.save();
    ctx.rotate(t * 0.9);
    ctx.globalAlpha = 0.42;
    ctx.lineWidth = 1.4;
    ctx.setLineDash([12, 10]);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.85, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Counter-rotating inner telemetry ticks
    ctx.save();
    ctx.rotate(-t * 1.4);
    ctx.globalAlpha = 0.58;
    ctx.lineWidth = 1.2;
    ctx.setLineDash([4, 14]);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.56, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Small crisp gesture tag pill below palm for contrast over bright bloom
    this._drawBadgePill(ctx, 0, r + 16, gesture.replace('_', ' '), color);

    ctx.restore();
  }

  _drawBadgePill(ctx, x, y, text, borderColor) {
    ctx.save();
    ctx.shadowBlur = 0;
    ctx.font = '700 10px "JetBrains Mono", monospace';
    const tw = ctx.measureText(text).width;
    const pw = tw + 14;
    const ph = 19;
    const rx = x - pw / 2;
    const ry = y - ph / 2;

    ctx.globalAlpha = 0.82;
    ctx.fillStyle = 'rgba(4, 8, 18, 0.85)';
    ctx.beginPath();
    ctx.roundRect(rx, ry, pw, ph, 999);
    ctx.fill();

    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.7;
    ctx.stroke();

    ctx.globalAlpha = 0.98;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y + 0.5);
    ctx.restore();
  }

  _drawEldritchPalmSigil(ctx, x, y, r, t, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = color;
    ctx.shadowColor = '#ff7b00';
    ctx.shadowBlur = 16;
    ctx.globalAlpha = 0.88;

    // Outer double mystic rings
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.84, 0, Math.PI * 2);
    ctx.stroke();

    // Dual counter-rotating sacred squares (8-point Eldritch star)
    for (let s = 0; s < 2; s++) {
      ctx.save();
      ctx.rotate(t * (s === 0 ? 1.1 : -0.85) + (s * Math.PI) / 4);
      const side = r * 1.18;
      ctx.lineWidth = 1.4;
      ctx.strokeRect(-side / 2, -side / 2, side, side);
      ctx.restore();
    }

    // Glowing rune dashes between rings
    ctx.save();
    ctx.rotate(-t * 1.5);
    ctx.setLineDash([5, 7]);
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.92, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Inner blazing mandala core
    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.42);
    grad.addColorStop(0, 'rgba(255, 245, 190, 0.9)');
    grad.addColorStop(0.5, 'rgba(255, 145, 0, 0.35)');
    grad.addColorStop(1, 'rgba(255, 80, 0, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  _drawDualEnergyBridge(ctx, dual, t) {
    const lx = dual.left.palmX * this.width;
    const ly = dual.left.palmY * this.height;
    const rx = dual.right.palmX * this.width;
    const ry = dual.right.palmY * this.height;
    const mx = dual.midX * this.width;
    const my = dual.midY * this.height;

    ctx.save();

    // Reversal Red aura on Left palm, Lapse Blue aura on Right palm
    this._drawPlasmaOrb(ctx, lx, ly, 36 + dual.fusionCharge * 18, '#ff2457', '#ff99ac');
    this._drawPlasmaOrb(ctx, rx, ry, 36 + dual.fusionCharge * 18, '#00e5ff', '#a5f3fc');

    // Crackling dual-polarity lightning arcs connecting the two palms
    const segments = 14;
    const dx = rx - lx;
    const dy = ry - ly;
    const dist = Math.hypot(dx, dy) + 0.001;
    const nx = -dy / dist;
    const ny = dx / dist;

    for (let strand = 0; strand < 2; strand++) {
      const grad = ctx.createLinearGradient(lx, ly, rx, ry);
      grad.addColorStop(0, '#ff2457');
      grad.addColorStop(0.5, '#c084fc');
      grad.addColorStop(1, '#00e5ff');

      ctx.strokeStyle = grad;
      ctx.shadowColor = '#c084fc';
      ctx.shadowBlur = 16;
      ctx.lineWidth = strand === 0 ? 2.4 : 1.2;
      ctx.globalAlpha = 0.62 + dual.fusionCharge * 0.35;

      ctx.beginPath();
      ctx.moveTo(lx, ly);
      for (let s = 1; s < segments; s++) {
        const frac = s / segments;
        const env = Math.sin(frac * Math.PI);
        const wave =
          Math.sin(frac * 18 + t * (16 + strand * 7) + strand * 3) * (10 + dual.fusionCharge * 22) +
          (Math.random() - 0.5) * (8 + dual.fusionCharge * 16);
        const px = lx + dx * frac + nx * wave * env;
        const py = ly + dy * frac + ny * wave * env;
        ctx.lineTo(px, py);
      }
      ctx.lineTo(rx, ry);
      ctx.stroke();
    }

    // Hollow Purple Fusion core swelling when hands come close
    if (dual.fusionCharge > 0.05) {
      const r = 24 + dual.fusionCharge * 75;
      this._drawPlasmaOrb(ctx, mx, my, r, '#a855f7', '#ffffff');
      this._drawChargeRing(ctx, mx, my, r * 0.72, dual.fusionCharge, '#d8b4fe', 'HOLLOW FUSION');
    }

    ctx.restore();
  }

  _drawPlasmaOrb(ctx, x, y, radius, outerColor, coreColor) {
    ctx.save();
    const grad = ctx.createRadialGradient(x, y, 0, x, y, radius);
    grad.addColorStop(0, coreColor);
    grad.addColorStop(0.32, outerColor);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.78;
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawChargeRing(ctx, x, y, radius, progress, color, label) {
    ctx.save();
    ctx.translate(x, y);

    // Track ring
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();

    // Glowing progress arc
    ctx.strokeStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 14;
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, radius, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress);
    ctx.stroke();

    this._drawBadgePill(ctx, 0, -radius - 14, label, color);
    ctx.restore();
  }

  _drawPointerReticle(ctx, hand, color, t) {
    const x = hand.palmX * this.width;
    const y = hand.palmY * this.height;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(t * 2.2);
    ctx.strokeStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  _updateAndDrawTrail(ctx, slot, hand, color) {
    const trail = this.trails[slot];
    if (!trail) return;

    const shouldTrail = hand.gesture === 'POINT' || hand.gesture === 'PINCH' || hand.gesture === 'OPEN_PALM';
    if (shouldTrail && hand.landmarks) {
      const tx = (hand.gesture === 'PINCH' ? hand.pinchX : hand.indexX) * this.width;
      const ty = (hand.gesture === 'PINCH' ? hand.pinchY : hand.indexY) * this.height;
      trail.push({ x: tx, y: ty });
      if (trail.length > 22) trail.shift();
    } else if (trail.length > 0) {
      trail.shift();
    }

    if (trail.length < 3) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;

    for (let i = 1; i < trail.length; i++) {
      const frac = i / trail.length;
      ctx.strokeStyle = color;
      ctx.globalAlpha = frac * 0.65;
      ctx.lineWidth = frac * 4.5;
      ctx.beginPath();
      ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
      ctx.lineTo(trail[i].x, trail[i].y);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawBursts(ctx) {
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i];
      b.radius += (b.maxRadius - b.radius) * 0.12 + 4.5;
      b.alpha -= 0.028;

      if (b.alpha <= 0.01) {
        this.bursts.splice(i, 1);
        continue;
      }

      ctx.save();
      ctx.strokeStyle = b.color;
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 22;
      ctx.globalAlpha = b.alpha;
      ctx.lineWidth = 3.2 * b.alpha + 0.8;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
      ctx.stroke();

      if (b.label && b.alpha > 0.25) {
        ctx.shadowBlur = 12;
        ctx.font = '700 13px "Space Grotesk", sans-serif';
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.fillText(b.label, b.x, b.y - b.radius * 0.22 - 12);
      }
      ctx.restore();
    }
  }
}
