/**
 * AETHER // GPU-Accelerated 3D Kinetic Particle Engine
 * Built with Three.js, custom GLSL plasma shaders, and UnrealBloom post-processing.
 */

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { FORMATIONS, PALETTES, generateFormation } from './formations.js';

const VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uMorph;
  uniform float uPixelRatio;
  uniform float uBaseSize;

  // Hand interaction uniforms
  uniform vec3 uHandPos0;
  uniform float uHandForce0;   // >0 attract (pinch), <0 repel (point/open)
  uniform float uHandRadius0;

  uniform vec3 uHandPos1;
  uniform float uHandForce1;
  uniform float uHandRadius1;

  uniform float uCompression;  // 0..1 fist implosion
  uniform float uShockwave;    // 0..1 expanding supernova pulse
  uniform float uFusionGlow;   // 0..1 dual-hand Hollow Purple fusion
  uniform float uSpread;       // 0..1 open-palm radiance breathing
  uniform float uHeartbeat;    // subtle beat pulse for Heart formation

  // Palette uniforms
  uniform vec3 uColor1;
  uniform vec3 uColor2;
  uniform vec3 uColor3;

  attribute vec3 aTargetPos;
  attribute float aMixFrom;
  attribute float aMixTo;
  attribute float aRandom;
  attribute float aSize;

  varying vec3 vColor;
  varying float vAlpha;
  varying float vSparkle;

  // Smooth trigonometric pseudo-curl turbulence (ultra-fast on GPU)
  vec3 flowField(vec3 p, float t) {
    float s = 0.42;
    vec3 q = p * s;
    return vec3(
      sin(q.y * 1.7 + t * 1.15) + cos(q.z * 1.3 - t * 0.85),
      cos(q.z * 1.6 + t * 0.95) + sin(q.x * 1.4 + t * 0.75),
      sin(q.x * 1.5 - t * 1.05) + cos(q.y * 1.8 + t * 0.9)
    ) * 0.14;
  }

  vec3 applyHandInfluence(vec3 p, vec3 hPos, float force, float radius, float seed) {
    if (abs(force) < 0.001) return vec3(0.0);
    vec3 diff = hPos - p;
    float dist = length(diff) + 0.001;
    float falloff = smoothstep(radius, 0.0, dist);

    if (force > 0.0) {
      // Gravitational spiral vortex pull (Pinch)
      vec3 dir = diff / dist;
      vec3 swirl = normalize(cross(dir, vec3(0.0, 0.0, 1.0)) + vec3(0.0001));
      float pullStrength = force * falloff * falloff;
      return dir * (pullStrength * min(dist * 0.82, 3.2)) + swirl * (pullStrength * 1.15);
    } else {
      // Energetic plasma push / ribbon carve (Point or Wave)
      vec3 dir = -diff / dist;
      float pushStrength = (-force) * falloff * falloff;
      vec3 jitter = vec3(sin(seed * 19.0 + uTime * 4.0), cos(seed * 23.0 + uTime * 3.5), sin(seed * 13.0)) * 0.18;
      return (dir * 2.1 + jitter) * pushStrength;
    }
  }

  void main() {
    // Cubic ease with slight per-particle phase stagger for cinematic morph wave
    float stagger = clamp((uMorph * 1.35) - (aRandom * 0.35), 0.0, 1.0);
    float eased = stagger * stagger * (3.0 - 2.0 * stagger);

    // Mid-morph swirl arc so transitions look fluid and alive
    vec3 pos = mix(position, aTargetPos, eased);
    float morphArc = sin(eased * 3.14159265);
    float swirlAngle = morphArc * (0.9 + aRandom * 1.2);
    float cs = cos(swirlAngle);
    float sn = sin(swirlAngle);
    pos.xz = mat2(cs, -sn, sn, cs) * pos.xz;
    pos += normalize(pos + vec3(0.001)) * morphArc * (0.35 + aRandom * 0.65);

    // Organic cosmic drift
    pos += flowField(pos + aRandom * 2.0, uTime + aRandom * 6.2831);

    // Subtle heartbeat pulse (active mostly for Heart mode)
    if (uHeartbeat > 0.001) {
      float beat = pow(max(0.0, sin(uTime * 3.6)), 6.0) * 0.11 + pow(max(0.0, sin(uTime * 3.6 - 0.55)), 8.0) * 0.07;
      pos *= 1.0 + beat * uHeartbeat;
    }

    // Open-palm breathing expansion
    pos *= 1.0 + uSpread * 0.24;

    // Fist Implosion (compresses toward dense glowing singularity core)
    if (uCompression > 0.001) {
      float jitterAmt = uCompression * 0.18;
      vec3 tremor = vec3(
        sin(uTime * 28.0 + aRandom * 90.0),
        cos(uTime * 31.0 + aRandom * 75.0),
        sin(uTime * 25.0 + aRandom * 60.0)
      ) * jitterAmt;
      vec3 corePos = normalize(pos + vec3(0.0001)) * (0.32 + aRandom * 0.58) + tremor;
      pos = mix(pos, corePos, uCompression * 0.92);
    }

    // Supernova Shockwave Expansion
    float shockBoost = 0.0;
    if (uShockwave > 0.001) {
      float waveRadius = (1.0 - uShockwave) * 11.5;
      float distFromOrigin = length(pos);
      float ring = exp(-pow((distFromOrigin - waveRadius) * 0.72, 2.0));
      vec3 outDir = normalize(pos + vec3(0.0001));
      pos += outDir * (uShockwave * (1.8 + aRandom * 2.6) + ring * 1.45 * uShockwave);
      shockBoost = ring * uShockwave;
    }

    // Hand 0 & Hand 1 interactive physics
    vec3 delta0 = applyHandInfluence(pos, uHandPos0, uHandForce0, uHandRadius0, aRandom);
    vec3 delta1 = applyHandInfluence(pos, uHandPos1, uHandForce1, uHandRadius1, aRandom + 0.5);
    pos += delta0 + delta1;

    // Compute color across 3-stop palette
    float cMix = mix(aMixFrom, aMixTo, eased);
    vec3 col = cMix < 0.5
      ? mix(uColor1, uColor2, cMix * 2.0)
      : mix(uColor2, uColor3, (cMix - 0.5) * 2.0);

    // Boost brightness on hand proximity, compression, shockwave, and Hollow Purple fusion
    float handHeat = clamp((length(delta0) + length(delta1)) * 0.35, 0.0, 1.0);
    col = mix(col, vec3(1.0, 0.98, 1.0), handHeat * 0.48 + uCompression * 0.32 + shockBoost * 0.65);

    if (uFusionGlow > 0.01) {
      vec3 hollowPurple = mix(vec3(0.74, 0.32, 1.0), vec3(1.0, 0.92, 1.0), aRandom * 0.6);
      col = mix(col, hollowPurple * 1.55, uFusionGlow);
    }

    // Subtle twinkle shimmer
    float twinkle = 0.76 + 0.24 * sin(uTime * (2.4 + aRandom * 4.5) + aRandom * 62.83);
    vColor = col * (0.86 + twinkle * 0.24);
    vSparkle = twinkle;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float depth = max(1.2, -mvPosition.z);
    float sizeFactor = aSize * uBaseSize * (1.0 + handHeat * 0.45 + shockBoost * 0.65 + uFusionGlow * 0.35);
    gl_PointSize = clamp((sizeFactor * uPixelRatio * 23.0) / depth, 1.3, 40.0);

    // Balanced distance alpha fade so dense formations preserve vivid neon color instead of whiteout
    vAlpha = clamp(1.08 - depth * 0.03, 0.16, 0.92) * (0.48 + twinkle * 0.24);
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  varying float vSparkle;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    // Crisp luminous star core + smooth radial halo that reaches exact 0 well inside quad edges
    float edgeFade = smoothstep(0.49, 0.08, d);
    float core = exp(-d * d * 44.0);
    float halo = exp(-d * d * 12.0) * 0.34;
    float intensity = (core + halo) * edgeFade;

    vec3 finalColor = vColor * intensity * 0.85 + vec3(1.0) * core * 0.26 * vSparkle;
    gl_FragColor = vec4(finalColor, intensity * vAlpha);
  }
`;

export class ParticleEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.particleCount = 28000;
    this.currentFormationIndex = 0;
    this.currentPaletteIndex = 0;

    // Smooth kinematic targets
    this.targetRotX = 0.12;
    this.targetRotY = 0;
    this.targetRotZ = 0;
    this.targetScale = 1.0;
    this.targetPosX = 0;
    this.targetPosY = 0;

    this.curRotX = 0.12;
    this.curRotY = 0;
    this.curRotZ = 0;
    this.curScale = 1.0;
    this.curPosX = 0;
    this.curPosY = 0;
    this.autoSpin = 0;

    this.compression = 0;
    this.targetCompression = 0;
    this.shockwave = 0;
    this.fusionGlow = 0;
    this.spread = 0;
    this.targetSpread = 0;
    this.morphProgress = 1.0;
    this.morphSpeed = 1.45;
    this.bloomStrength = 0.62;

    this.paletteCurrent = {
      c1: new THREE.Color(...PALETTES[0].c1),
      c2: new THREE.Color(...PALETTES[0].c2),
      c3: new THREE.Color(...PALETTES[0].c3),
    };
    this.paletteTarget = {
      c1: new THREE.Color(...PALETTES[0].c1),
      c2: new THREE.Color(...PALETTES[0].c2),
      c3: new THREE.Color(...PALETTES[0].c3),
    };

    this.handPos0 = new THREE.Vector3(99, 99, 0);
    this.handPos1 = new THREE.Vector3(99, 99, 0);

    this.formationCache = new Map();
    this.clock = new THREE.Clock();
    this.fps = 60;
    this._frameCount = 0;
    this._fpsTimer = 0;

    this._initScene();
    this._initStarfield();
    this._initParticles(this.particleCount);
    this._initEnergyRings();
    this.resize();
  }

  _initScene() {
    this.scene = new THREE.Scene();

    const width = window.innerWidth;
    const height = window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(56, width / height, 0.1, 120);
    this.camera.position.set(0, 0, 12.2);

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setClearColor(0x000000, 1);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    // Post-processing UnrealBloom pipeline
    this.composer = new EffectComposer(this.renderer);
    this.renderPass = new RenderPass(this.scene, this.camera);
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      this.bloomStrength,
      0.48,
      0.36
    );
    this.outputPass = new OutputPass();

    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(this.outputPass);

    // Master group manipulated by hands
    this.rig = new THREE.Group();
    this.scene.add(this.rig);
  }

  _initStarfield() {
    const starCount = 1100;
    const pos = new Float32Array(starCount * 3);
    const colors = new Float32Array(starCount * 3);
    const sizes = new Float32Array(starCount);
    for (let i = 0; i < starCount; i++) {
      const r = 20 + Math.random() * 44;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      pos[i * 3 + 1] = r * Math.cos(phi);
      pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      const tint = 0.45 + Math.random() * 0.55;
      colors[i * 3] = 0.62 * tint;
      colors[i * 3 + 1] = 0.8 * tint;
      colors[i * 3 + 2] = 1.0 * tint;
      sizes[i] = 1.2 + Math.pow(Math.random(), 2.2) * 3.0;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));

    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
      },
      vertexShader: /* glsl */ `
        uniform float uPixelRatio;
        attribute float aSize;
        varying vec3 vColor;
        void main() {
          vColor = color;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp((aSize * uPixelRatio * 14.0) / max(1.0, -mv.z), 1.0, 6.0);
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vColor;
        void main() {
          float d = length(gl_PointCoord - vec2(0.5));
          if (d > 0.5) discard;
          float a = exp(-d * d * 24.0) * smoothstep(0.5, 0.1, d);
          gl_FragColor = vec4(vColor * a, a * 0.65);
        }
      `,
      vertexColors: true,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.starfield = new THREE.Points(geo, mat);
    this.scene.add(this.starfield);
  }

  _initEnergyRings() {
    // Subtle translucent holographic shockwave & orbital ring accent
    this.ringGroup = new THREE.Group();
    const ringGeo = new THREE.RingGeometry(1.0, 1.045, 96);
    this.shockRingMat = new THREE.MeshBasicMaterial({
      color: 0x00f5ff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.shockRing = new THREE.Mesh(ringGeo, this.shockRingMat);
    this.ringGroup.add(this.shockRing);

    const ringGeo2 = new THREE.RingGeometry(1.12, 1.145, 96);
    this.shockRingMat2 = new THREE.MeshBasicMaterial({
      color: 0xff2a85,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.shockRing2 = new THREE.Mesh(ringGeo2, this.shockRingMat2);
    this.ringGroup.add(this.shockRing2);

    this.scene.add(this.ringGroup);
  }

  _getFormationData(index) {
    const def = FORMATIONS[index];
    const key = `${def.id}_${this.particleCount}`;
    if (!this.formationCache.has(key)) {
      this.formationCache.set(key, generateFormation(def.id, this.particleCount));
    }
    return this.formationCache.get(key);
  }

  _initParticles(count) {
    if (this.points) {
      this.rig.remove(this.points);
      this.geometry.dispose();
      this.material.dispose();
    }

    this.particleCount = count;
    this.formationCache.clear();

    const initial = this._getFormationData(this.currentFormationIndex);

    const posFrom = new Float32Array(initial.positions);
    const posTo = new Float32Array(initial.positions);
    const mixFrom = new Float32Array(initial.colorMix);
    const mixTo = new Float32Array(initial.colorMix);
    const randoms = new Float32Array(count);
    const sizes = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      randoms[i] = Math.random();
      // Power-law star size distribution: lots of fine dust, few bright hero stars
      sizes[i] = 0.55 + Math.pow(Math.random(), 2.8) * 1.9;
    }

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(posFrom, 3));
    this.geometry.setAttribute('aTargetPos', new THREE.BufferAttribute(posTo, 3));
    this.geometry.setAttribute('aMixFrom', new THREE.BufferAttribute(mixFrom, 1));
    this.geometry.setAttribute('aMixTo', new THREE.BufferAttribute(mixTo, 1));
    this.geometry.setAttribute('aRandom', new THREE.BufferAttribute(randoms, 1));
    this.geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));

    this.uniforms = {
      uTime: { value: 0 },
      uMorph: { value: 1.0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
      uBaseSize: { value: 0.72 },

      uHandPos0: { value: new THREE.Vector3(99, 99, 0) },
      uHandForce0: { value: 0 },
      uHandRadius0: { value: 4.5 },

      uHandPos1: { value: new THREE.Vector3(99, 99, 0) },
      uHandForce1: { value: 0 },
      uHandRadius1: { value: 4.5 },

      uCompression: { value: 0 },
      uShockwave: { value: 0 },
      uFusionGlow: { value: 0 },
      uSpread: { value: 0 },
      uHeartbeat: { value: 0 },

      uColor1: { value: this.paletteCurrent.c1.clone() },
      uColor2: { value: this.paletteCurrent.c2.clone() },
      uColor3: { value: this.paletteCurrent.c3.clone() },
    };

    this.material = new THREE.ShaderMaterial({
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      uniforms: this.uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.points = new THREE.Points(this.geometry, this.material);
    this.rig.add(this.points);
  }

  setParticleCount(count) {
    if (count === this.particleCount) return;
    this._initParticles(count);
  }

  setFormation(index, syncDefaultPalette = true) {
    const safeIdx = ((index % FORMATIONS.length) + FORMATIONS.length) % FORMATIONS.length;
    this.currentFormationIndex = safeIdx;

    // Bake current interpolated position into 'position' attribute so rapid morphs stay seamless!
    const posAttr = this.geometry.attributes.position;
    const tgtAttr = this.geometry.attributes.aTargetPos;
    const mixFromAttr = this.geometry.attributes.aMixFrom;
    const mixToAttr = this.geometry.attributes.aMixTo;
    const m = this.morphProgress;
    const eased = m * m * (3 - 2 * m);

    const posArr = posAttr.array;
    const tgtArr = tgtAttr.array;
    const mfArr = mixFromAttr.array;
    const mtArr = mixToAttr.array;

    for (let i = 0; i < posArr.length; i++) {
      posArr[i] = posArr[i] + (tgtArr[i] - posArr[i]) * eased;
    }
    for (let i = 0; i < mfArr.length; i++) {
      mfArr[i] = mfArr[i] + (mtArr[i] - mfArr[i]) * eased;
    }

    const next = this._getFormationData(safeIdx);
    tgtArr.set(next.positions);
    mtArr.set(next.colorMix);

    posAttr.needsUpdate = true;
    tgtAttr.needsUpdate = true;
    mixFromAttr.needsUpdate = true;
    mixToAttr.needsUpdate = true;

    this.morphProgress = 0.0;
    this.uniforms.uMorph.value = 0.0;

    if (syncDefaultPalette) {
      this.setPalette(FORMATIONS[safeIdx].defaultPalette);
    }

    return FORMATIONS[safeIdx];
  }

  nextFormation() {
    return this.setFormation(this.currentFormationIndex + 1, true);
  }

  setPalette(index) {
    const safeIdx = ((index % PALETTES.length) + PALETTES.length) % PALETTES.length;
    this.currentPaletteIndex = safeIdx;
    const p = PALETTES[safeIdx];
    this.paletteTarget.c1.setRGB(p.c1[0], p.c1[1], p.c1[2]);
    this.paletteTarget.c2.setRGB(p.c2[0], p.c2[1], p.c2[2]);
    this.paletteTarget.c3.setRGB(p.c3[0], p.c3[1], p.c3[2]);
    return p;
  }

  nextPalette() {
    return this.setPalette(this.currentPaletteIndex + 1);
  }

  setBloomStrength(val) {
    this.bloomStrength = val;
    this.bloomPass.strength = val;
  }

  triggerShockwave(intensity = 1.0, isFusion = false) {
    this.shockwave = Math.max(this.shockwave, intensity);
    if (isFusion) {
      this.fusionGlow = 1.0;
      this.shockRingMat.color.setHex(0xb44cff);
      this.shockRingMat2.color.setHex(0x00f5ff);
    } else {
      this.shockRingMat.color.copy(this.paletteCurrent.c1);
      this.shockRingMat2.color.copy(this.paletteCurrent.c3);
    }
  }

  /**
   * Maps normalized screen coords (0..1, 0..1) into the particle rig's local 3D plane at z=0.
   */
  screenToLocal(nx, ny, nz = 0) {
    const ndcX = nx * 2.0 - 1.0;
    const ndcY = -(ny * 2.0 - 1.0);
    const vec = new THREE.Vector3(ndcX, ndcY, 0.5).unproject(this.camera);
    const dir = vec.sub(this.camera.position).normalize();
    const t = -this.camera.position.z / dir.z;
    const worldPos = this.camera.position.clone().add(dir.multiplyScalar(t));
    worldPos.z += nz * 2.5;
    this.rig.worldToLocal(worldPos);
    return worldPos;
  }

  /**
   * Apply unified hand-tracking / pointer / demo state for this frame.
   */
  applyHandState(state) {
    const hands = state.hands || [];

    if (hands.length === 0) {
      // Gentle cinematic idle return
      this.targetPosX = 0;
      this.targetPosY = 0;
      this.targetRotX = 0.14;
      this.targetRotZ = 0;
      this.targetScale = 1.0;
      this.targetCompression = 0;
      this.targetSpread = 0;
      this.uniforms.uHandForce0.value *= 0.85;
      this.uniforms.uHandForce1.value *= 0.85;
      return;
    }

    // Two-hand master controls (scale, twist, fusion)
    if (hands.length >= 2 && state.dual) {
      const d = state.dual;
      // Scale between 0.55x and 1.95x based on inter-hand span
      this.targetScale = THREE.MathUtils.clamp(0.45 + d.distance * 2.25, 0.52, 2.05);
      this.targetRotZ = THREE.MathUtils.clamp(-d.angle * 0.7, -0.85, 0.85);
      this.targetPosX = (d.midX - 0.5) * 4.4;
      this.targetPosY = -(d.midY - 0.5) * 3.0;
      this.targetRotY = (d.midX - 0.5) * 1.4;
      this.targetRotX = (d.midY - 0.5) * 1.1;

      if (d.fusionCharge > 0.05) {
        this.fusionGlow = Math.max(this.fusionGlow, d.fusionCharge * 0.95);
      }
    } else {
      // Single hand steering
      const h = hands[0];
      this.targetScale = 1.0 + (h.openness - 0.5) * 0.25;
      this.targetRotZ = 0;
      this.targetPosX = (h.palmX - 0.5) * 3.6;
      this.targetPosY = -(h.palmY - 0.5) * 2.4;
      this.targetRotY = (h.palmX - 0.5) * 2.2;
      this.targetRotX = (h.palmY - 0.5) * 1.6;
    }

    // Compression (any hand making a FIST)
    const anyFist = hands.some((h) => h.gesture === 'FIST');
    const anyOpen = hands.some((h) => h.gesture === 'OPEN_PALM');
    this.targetCompression = anyFist ? 1.0 : 0.0;
    this.targetSpread = anyOpen ? 1.0 : 0.0;

    // Per-hand particle field physics (Pinch = Vortex Attractor, Point = Plasma Repulsor)
    this._applyHandUniform(0, hands[0]);
    if (hands.length >= 2) {
      this._applyHandUniform(1, hands[1]);
    } else {
      this.uniforms.uHandForce1.value *= 0.84;
    }
  }

  _applyHandUniform(slot, hand) {
    const posU = slot === 0 ? this.uniforms.uHandPos0 : this.uniforms.uHandPos1;
    const forceU = slot === 0 ? this.uniforms.uHandForce0 : this.uniforms.uHandForce1;
    const radU = slot === 0 ? this.uniforms.uHandRadius0 : this.uniforms.uHandRadius1;

    if (!hand) {
      forceU.value *= 0.85;
      return;
    }

    let targetForce = 0;
    let radius = 4.2;
    let anchorX = hand.palmX;
    let anchorY = hand.palmY;

    if (hand.gesture === 'PINCH') {
      targetForce = 1.35;
      radius = 5.4;
      anchorX = hand.pinchX;
      anchorY = hand.pinchY;
    } else if (hand.gesture === 'POINT') {
      targetForce = -1.35;
      radius = 3.8;
      anchorX = hand.indexX;
      anchorY = hand.indexY;
    } else if (hand.gesture === 'OPEN_PALM') {
      targetForce = -0.32;
      radius = 3.2;
    }

    const localPos = this.screenToLocal(anchorX, anchorY, 0);
    posU.value.lerp(localPos, 0.35);
    forceU.value = THREE.MathUtils.lerp(forceU.value, targetForce, 0.22);
    radU.value = THREE.MathUtils.lerp(radU.value, radius, 0.2);
  }

  resize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.camera.aspect = width / height;
    // Pull camera back slightly on tall portrait viewports (9:16 mobile / TikTok)
    const portraitBoost = height > width ? (height / width) * 3.4 : 0;
    this.camera.position.z = 12.2 + Math.min(portraitBoost, 6.2);
    this.camera.updateProjectionMatrix();

    const pr = Math.min(window.devicePixelRatio, 2);
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(width, height);
    this.composer.setSize(width, height);
    if (this.uniforms) {
      this.uniforms.uPixelRatio.value = pr;
    }
  }

  update() {
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.elapsedTime;

    // FPS measurement
    this._frameCount++;
    this._fpsTimer += dt;
    if (this._fpsTimer >= 0.4) {
      this.fps = Math.round(this._frameCount / this._fpsTimer);
      this._frameCount = 0;
      this._fpsTimer = 0;
    }

    // Smooth morph progress
    if (this.morphProgress < 1.0) {
      this.morphProgress = Math.min(1.0, this.morphProgress + dt * this.morphSpeed);
      this.uniforms.uMorph.value = this.morphProgress;
    }

    // Smooth color transitions
    const colLerp = Math.min(1.0, dt * 3.6);
    this.paletteCurrent.c1.lerp(this.paletteTarget.c1, colLerp);
    this.paletteCurrent.c2.lerp(this.paletteTarget.c2, colLerp);
    this.paletteCurrent.c3.lerp(this.paletteTarget.c3, colLerp);
    this.uniforms.uColor1.value.copy(this.paletteCurrent.c1);
    this.uniforms.uColor2.value.copy(this.paletteCurrent.c2);
    this.uniforms.uColor3.value.copy(this.paletteCurrent.c3);

    // Smooth kinematic damping
    const k = Math.min(1.0, dt * 6.5);
    this.curPosX = THREE.MathUtils.lerp(this.curPosX, this.targetPosX, k);
    this.curPosY = THREE.MathUtils.lerp(this.curPosY, this.targetPosY, k);
    this.curRotX = THREE.MathUtils.lerp(this.curRotX, this.targetRotX, k);
    this.curRotY = THREE.MathUtils.lerp(this.curRotY, this.targetRotY, k);
    this.curRotZ = THREE.MathUtils.lerp(this.curRotZ, this.targetRotZ, k);
    this.curScale = THREE.MathUtils.lerp(this.curScale, this.targetScale, k);

    const formationId = FORMATIONS[this.currentFormationIndex].id;
    const spinRate = formationId === 'mandala' ? 0.08 : 0.24;
    this.autoSpin += dt * spinRate;

    this.rig.position.set(this.curPosX, this.curPosY, 0);
    if (formationId === 'mandala') {
      // Mandala spins cleanly around Z like a mystic Doctor Strange shield
      this.rig.rotation.set(this.curRotX * 0.55, this.curRotY * 0.55, this.curRotZ - this.autoSpin * 2.2);
    } else {
      this.rig.rotation.set(this.curRotX, this.curRotY + this.autoSpin, this.curRotZ);
    }
    this.rig.scale.setScalar(this.curScale);

    // Physics pulses
    this.compression = THREE.MathUtils.lerp(this.compression, this.targetCompression, Math.min(1, dt * 8.5));
    this.spread = THREE.MathUtils.lerp(this.spread, this.targetSpread, Math.min(1, dt * 5.0));
    this.shockwave = Math.max(0, this.shockwave - dt * 1.15);
    this.fusionGlow = Math.max(0, this.fusionGlow - dt * 0.72);

    this.uniforms.uTime.value = elapsed;
    this.uniforms.uCompression.value = this.compression;
    this.uniforms.uShockwave.value = this.shockwave;
    this.uniforms.uFusionGlow.value = this.fusionGlow;
    this.uniforms.uSpread.value = this.spread;

    const targetHeart = formationId === 'heart' ? 1.0 : 0.0;
    this.uniforms.uHeartbeat.value = THREE.MathUtils.lerp(this.uniforms.uHeartbeat.value, targetHeart, dt * 4.0);

    // Expanding 3D holographic shockwave rings
    if (this.shockwave > 0.01) {
      const p = 1.0 - this.shockwave;
      const scale = 0.7 + p * 8.6;
      this.ringGroup.position.set(this.curPosX, this.curPosY, 0);
      this.shockRing.scale.setScalar(scale);
      this.shockRing2.scale.setScalar(scale * 0.85);
      this.shockRing.rotation.z = elapsed * 1.5;
      this.shockRing2.rotation.z = -elapsed * 1.2;
      this.shockRingMat.opacity = this.shockwave * 0.72;
      this.shockRingMat2.opacity = this.shockwave * 0.45;
    } else {
      this.shockRingMat.opacity = 0;
      this.shockRingMat2.opacity = 0;
    }

    // Subtle background star rotation
    this.starfield.rotation.y = elapsed * 0.018;
    this.starfield.rotation.x = elapsed * 0.008;

    // Slight bloom boost during compression/fusion/shockwave
    this.bloomPass.strength =
      this.bloomStrength + this.shockwave * 0.55 + this.fusionGlow * 0.5 + this.compression * 0.25;

    this.composer.render();
  }
}
