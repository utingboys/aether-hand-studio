/**
 * AETHER // 3D Particle Formation Generators & Color Palettes
 * Generates deterministic, high-aesthetic 3D point clouds for GPU morphing.
 */

export const PALETTES = [
  {
    id: 'cyber',
    name: 'Cyber Neon',
    swatch: ['#00f5ff', '#7b2fff', '#ff2a85'],
    c1: [0.0, 0.96, 1.0],     // Electric Cyan
    c2: [0.48, 0.18, 1.0],    // Deep Violet
    c3: [1.0, 0.16, 0.52],    // Hot Magenta
  },
  {
    id: 'eldritch',
    name: 'Eldritch Gold',
    swatch: ['#fff0a6', '#ff9d00', '#ff3b00'],
    c1: [1.0, 0.93, 0.62],    // Radiant Core Gold
    c2: [1.0, 0.58, 0.04],    // Mystic Amber
    c3: [1.0, 0.18, 0.02],    // Ember Orange-Red
  },
  {
    id: 'hollow',
    name: 'Hollow Purple',
    swatch: ['#24d2ff', '#a855f7', '#ff2457'],
    c1: [0.14, 0.82, 1.0],    // Lapse Blue
    c2: [0.68, 0.30, 1.0],    // Hollow Violet
    c3: [1.0, 0.14, 0.34],    // Reversal Red
  },
  {
    id: 'aurora',
    name: 'Emerald Aurora',
    swatch: ['#64ffda', '#00b4d8', '#72efdd'],
    c1: [0.39, 1.0, 0.85],    // Mint Glow
    c2: [0.0, 0.72, 0.92],    // Arctic Cyan
    c3: [0.45, 0.38, 1.0],    // Polar Indigo
  },
  {
    id: 'crimson',
    name: 'Solar Nova',
    swatch: ['#ffd166', '#ff4d6d', '#9d0208'],
    c1: [1.0, 0.85, 0.45],    // White-Gold Flare
    c2: [1.0, 0.25, 0.42],    // Plasma Rose
    c3: [0.75, 0.04, 0.22],   // Deep Crimson
  },
];

export const FORMATIONS = [
  {
    id: 'galaxy',
    name: 'Cosmos Galaxy',
    short: 'Galaxy',
    defaultPalette: 0,
    subtitle: 'Spiral Nebula 3D',
  },
  {
    id: 'saturn',
    name: 'Saturn Rings',
    short: 'Saturn',
    defaultPalette: 1,
    subtitle: 'Planetary Ring System',
  },
  {
    id: 'heart',
    name: 'Cyber Heart',
    short: 'Heart',
    defaultPalette: 4,
    subtitle: 'Volumetric Plasma Heart',
  },
  {
    id: 'mandala',
    name: 'Mystic Mandala',
    short: 'Mandala',
    defaultPalette: 1,
    subtitle: 'Eldritch Portal Geometry',
  },
  {
    id: 'dna',
    name: 'Quantum DNA',
    short: 'DNA',
    defaultPalette: 3,
    subtitle: 'Bioluminescent Helix',
  },
  {
    id: 'singularity',
    name: 'Hollow Vortex',
    short: 'Vortex',
    defaultPalette: 2,
    subtitle: 'Dual-Polarity Singularity',
  },
];

// Fast deterministic PRNG (Mulberry32) so shapes stay crisp across quality changes
function createRng(seed) {
  let t = seed >>> 0;
  return function () {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates target positions (Float32Array of length count*3) and color mix (Float32Array of length count)
 * colorMix in [0, 1] interpolates smoothly across palette c1 -> c2 -> c3.
 */
export function generateFormation(id, count) {
  const positions = new Float32Array(count * 3);
  const colorMix = new Float32Array(count);
  const rand = createRng(
    id.split('').reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 1337)
  );

  switch (id) {
    case 'galaxy':
      fillGalaxy(positions, colorMix, count, rand);
      break;
    case 'saturn':
      fillSaturn(positions, colorMix, count, rand);
      break;
    case 'heart':
      fillHeart(positions, colorMix, count, rand);
      break;
    case 'mandala':
      fillMandala(positions, colorMix, count, rand);
      break;
    case 'dna':
      fillDna(positions, colorMix, count, rand);
      break;
    case 'singularity':
      fillSingularity(positions, colorMix, count, rand);
      break;
    default:
      fillGalaxy(positions, colorMix, count, rand);
  }

  return { positions, colorMix };
}

function fillGalaxy(pos, mix, count, rand) {
  const arms = 5;
  const maxRadius = 6.2;

  for (let i = 0; i < count; i++) {
    const i3 = i * 3;
    const p = rand();

    if (p < 0.14) {
      // Luminous galactic core bulge
      const u = rand();
      const v = rand();
      const theta = u * Math.PI * 2;
      const phi = Math.acos(2 * v - 1);
      const r = Math.pow(rand(), 1.8) * 1.45;
      pos[i3] = r * Math.sin(phi) * Math.cos(theta);
      pos[i3 + 1] = r * Math.cos(phi) * 0.55;
      pos[i3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      mix[i] = 0.05 + rand() * 0.18;
    } else if (p < 0.92) {
      // Logarithmic spiral arms
      const arm = i % arms;
      const t = Math.pow(rand(), 0.72);
      const radius = 0.55 + t * (maxRadius - 0.55);
      const spinAngle = radius * 1.15;
      const branchAngle = (arm / arms) * Math.PI * 2;

      const spread = (0.18 + t * 0.65) * (rand() - 0.5) * 2.0;
      const spreadY = (0.38 * (1 - t * 0.65) + 0.06) * (rand() - 0.5) * 2.0;
      const angle = branchAngle + spinAngle + spread * 0.42;

      pos[i3] = Math.cos(angle) * radius + (rand() - 0.5) * 0.35;
      pos[i3 + 1] = spreadY;
      pos[i3 + 2] = Math.sin(angle) * radius + (rand() - 0.5) * 0.35;
      mix[i] = Math.min(1.0, Math.max(0.0, t * 0.9 + (rand() - 0.5) * 0.15));
    } else {
      // Outer cosmic star halo
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(2 * rand() - 1);
      const r = 3.2 + rand() * 4.2;
      pos[i3] = r * Math.sin(phi) * Math.cos(theta);
      pos[i3 + 1] = r * Math.cos(phi) * 0.7;
      pos[i3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      mix[i] = 0.55 + rand() * 0.45;
    }

    // Slight artistic tilt
    const y = pos[i3 + 1];
    const z = pos[i3 + 2];
    const tilt = 0.42;
    pos[i3 + 1] = y * Math.cos(tilt) - z * Math.sin(tilt);
    pos[i3 + 2] = y * Math.sin(tilt) + z * Math.cos(tilt);
  }
}

function fillSaturn(pos, mix, count, rand) {
  const planetRadius = 2.05;
  const tilt = 0.44;
  const cosT = Math.cos(tilt);
  const sinT = Math.sin(tilt);

  for (let i = 0; i < count; i++) {
    const i3 = i * 3;
    const p = rand();
    let x, y, z;

    if (p < 0.42) {
      // Planet body with latitude bands
      const u = rand();
      const v = rand();
      const theta = u * Math.PI * 2;
      const phi = Math.acos(2 * v - 1);
      // Slight oblate spheroid + shell thickness
      const shell = planetRadius * (0.94 + rand() * 0.08);
      x = shell * Math.sin(phi) * Math.cos(theta);
      y = shell * Math.cos(phi) * 0.9;
      z = shell * Math.sin(phi) * Math.sin(theta);

      const band = Math.sin(phi * 10.0) * 0.5 + 0.5;
      mix[i] = 0.08 + band * 0.34;
    } else if (p < 0.96) {
      // Concentric icy rings with Cassini division gap
      const angle = rand() * Math.PI * 2;
      let r;
      const bandChoice = rand();
      if (bandChoice < 0.48) {
        // Dense inner B-ring
        r = 2.85 + rand() * 1.45;
        mix[i] = 0.15 + ((r - 2.85) / 1.45) * 0.35;
      } else if (bandChoice < 0.86) {
        // Outer A-ring after Cassini division
        r = 4.65 + rand() * 1.35;
        mix[i] = 0.55 + ((r - 4.65) / 1.35) * 0.4;
      } else {
        // Delicate outer F-ring filament
        r = 6.22 + (rand() - 0.5) * 0.14;
        mix[i] = 0.92;
      }
      x = Math.cos(angle) * r;
      y = (rand() - 0.5) * 0.085;
      z = Math.sin(angle) * r;
    } else {
      // Tiny orbiting moons + ambient dust
      const angle = rand() * Math.PI * 2;
      const r = 6.6 + rand() * 1.2;
      x = Math.cos(angle) * r;
      y = (rand() - 0.5) * 0.8;
      z = Math.sin(angle) * r;
      mix[i] = rand();
    }

    // Apply planetary axial tilt
    pos[i3] = x;
    pos[i3 + 1] = y * cosT - z * sinT;
    pos[i3 + 2] = y * sinT + z * cosT;
  }
}

function fillHeart(pos, mix, count, rand) {
  // Smooth volumetric 3D parametric heart with glowing shell + pulsing energy aura
  for (let i = 0; i < count; i++) {
    const i3 = i * 3;
    const isAura = rand() > 0.88;

    const t = rand() * Math.PI * 2;
    const baseX = 16 * Math.pow(Math.sin(t), 3);
    const baseY =
      13 * Math.cos(t) -
      5 * Math.cos(2 * t) -
      2 * Math.cos(3 * t) -
      Math.cos(4 * t);

    // Volumetric puffiness across heart cross-section
    const shellBias = isAura ? 1.08 + rand() * 0.32 : Math.pow(rand(), 0.28);
    const zAngle = rand() * Math.PI * 2;
    const radialScale = isAura ? shellBias : 0.28 + shellBias * 0.72;

    // Thickness tapers near tip and cleft
    const thickness = Math.sin(Math.min(Math.PI, Math.abs(Math.sin(t)) * Math.PI)) * 5.2 + 1.8;
    const z = Math.sin(zAngle) * thickness * (1.0 - radialScale * 0.35) * (isAura ? 1.4 : 1.0);
    const x = baseX * radialScale;
    const y = (baseY + 2.2) * radialScale;

    const scale = 0.255;
    pos[i3] = x * scale + (rand() - 0.5) * 0.08;
    pos[i3 + 1] = y * scale + (rand() - 0.5) * 0.08;
    pos[i3 + 2] = z * scale * 0.85;

    // Bright golden/pink core fading to deep magenta/crimson edges
    const distNorm = Math.min(1, Math.hypot(pos[i3], pos[i3 + 1], pos[i3 + 2]) / 4.8);
    mix[i] = isAura ? 0.85 + rand() * 0.15 : distNorm * 0.88;
  }
}

function fillMandala(pos, mix, count, rand) {
  // Doctor Strange Eldritch Shield: concentric rings, sacred squares/hexagrams, rune arcs & sparks
  for (let i = 0; i < count; i++) {
    const i3 = i * 3;
    const p = rand();
    let x = 0, y = 0, z = 0;

    if (p < 0.28) {
      // Concentric glowing circles (5 distinct rings)
      const radii = [1.05, 2.2, 3.45, 4.35, 5.15];
      const rIdx = Math.floor(rand() * radii.length);
      const r = radii[rIdx] + (rand() - 0.5) * 0.09;
      const a = rand() * Math.PI * 2;
      x = Math.cos(a) * r;
      y = Math.sin(a) * r;
      z = (rIdx - 2) * 0.14 + (rand() - 0.5) * 0.06;
      mix[i] = rIdx / (radii.length - 1) * 0.7;
    } else if (p < 0.56) {
      // Sacred overlapping polygons (2 rotated squares + 2 rotated triangles = 12-point star)
      const polyType = Math.floor(rand() * 4);
      const sides = polyType < 2 ? 4 : 3;
      const rotOffset = polyType === 0 ? 0 : polyType === 1 ? Math.PI / 4 : polyType === 2 ? 0 : Math.PI / 3;
      const radius = polyType < 2 ? 3.42 : 4.3;

      const edgeIdx = Math.floor(rand() * sides);
      const a1 = rotOffset + (edgeIdx / sides) * Math.PI * 2;
      const a2 = rotOffset + ((edgeIdx + 1) / sides) * Math.PI * 2;
      const frac = rand();

      x = (Math.cos(a1) * (1 - frac) + Math.cos(a2) * frac) * radius + (rand() - 0.5) * 0.07;
      y = (Math.sin(a1) * (1 - frac) + Math.sin(a2) * frac) * radius + (rand() - 0.5) * 0.07;
      z = (polyType < 2 ? 0.18 : -0.18) + (rand() - 0.5) * 0.06;
      mix[i] = 0.12 + rand() * 0.25;
    } else if (p < 0.78) {
      // Radiant spokes & Eldritch rune ticks between rings
      const spokeCount = 24;
      const spoke = Math.floor(rand() * spokeCount);
      const angle = (spoke / spokeCount) * Math.PI * 2 + (rand() - 0.5) * 0.04;
      const r = rand() < 0.5 ? 2.25 + rand() * 1.15 : 4.38 + rand() * 0.74;
      x = Math.cos(angle) * r;
      y = Math.sin(angle) * r;
      z = (rand() - 0.5) * 0.12;
      mix[i] = 0.35 + rand() * 0.35;
    } else if (p < 0.9) {
      // Central sacred lotus flower (rose curve)
      const a = rand() * Math.PI * 2;
      const petal = Math.abs(Math.cos(4 * a));
      const r = (0.35 + petal * 1.75) * (0.94 + rand() * 0.12);
      x = Math.cos(a) * r;
      y = Math.sin(a) * r;
      z = Math.cos(r * 1.5) * 0.3 + (rand() - 0.5) * 0.06;
      mix[i] = 0.02 + rand() * 0.2;
    } else {
      // Swirling tangential spark vortex flying off the outer rim
      const a = rand() * Math.PI * 2;
      const streak = rand();
      const r = 5.1 + streak * 1.45;
      const tangentAngle = a + streak * 0.45;
      x = Math.cos(tangentAngle) * r;
      y = Math.sin(tangentAngle) * r;
      z = (rand() - 0.5) * 1.2 * streak;
      mix[i] = 0.65 + streak * 0.35;
    }

    pos[i3] = x;
    pos[i3 + 1] = y;
    pos[i3 + 2] = z;
  }
}

function fillDna(pos, mix, count, rand) {
  const height = 9.2;
  const turns = 2.6;
  const radius = 1.95;

  for (let i = 0; i < count; i++) {
    const i3 = i * 3;
    const p = rand();

    if (p < 0.66) {
      // Twin sugar-phosphate backbone helices
      const strand = i % 2;
      const t = rand(); // 0..1 along height
      const y = (t - 0.5) * height;
      const angle = t * Math.PI * 2 * turns + strand * Math.PI;

      // Tube thickness around backbone
      const tubeA = rand() * Math.PI * 2;
      const tubeR = Math.pow(rand(), 0.5) * 0.32;
      const r = radius + Math.cos(tubeA) * tubeR;

      pos[i3] = Math.cos(angle) * r;
      pos[i3 + 1] = y + Math.sin(tubeA) * tubeR;
      pos[i3 + 2] = Math.sin(angle) * r;
      mix[i] = strand === 0 ? 0.08 + rand() * 0.18 : 0.76 + rand() * 0.2;
    } else if (p < 0.90) {
      // Base-pair ladder rungs connecting the two strands
      const rungCount = 26;
      const rungIdx = Math.floor(rand() * rungCount);
      const t = (rungIdx + 0.5) / rungCount;
      const y = (t - 0.5) * height;
      const angle = t * Math.PI * 2 * turns;

      const u = (rand() - 0.5) * 2.0; // -1 to +1 across diameter
      const r = u * (radius - 0.15);

      pos[i3] = Math.cos(angle) * r + (rand() - 0.5) * 0.08;
      pos[i3 + 1] = y + (rand() - 0.5) * 0.09;
      pos[i3 + 2] = Math.sin(angle) * r + (rand() - 0.5) * 0.08;
      mix[i] = 0.35 + Math.abs(u) * 0.3;
    } else {
      // Floating bioluminescent quantum spore field
      const t = rand();
      const y = (t - 0.5) * height * 1.1;
      const a = rand() * Math.PI * 2;
      const r = radius + 0.8 + rand() * 2.4;
      pos[i3] = Math.cos(a) * r;
      pos[i3 + 1] = y;
      pos[i3 + 2] = Math.sin(a) * r;
      mix[i] = rand();
    }

    // Diagonal artistic tilt so it looks dynamic in 16:9 and 9:16
    const x = pos[i3];
    const y = pos[i3 + 1];
    const tilt = 0.28;
    pos[i3] = x * Math.cos(tilt) - y * Math.sin(tilt);
    pos[i3 + 1] = x * Math.sin(tilt) + y * Math.cos(tilt);
  }
}

function fillSingularity(pos, mix, count, rand) {
  // Dual-polarity Hollow Purple / Torus-Sphere Energy Singularity
  for (let i = 0; i < count; i++) {
    const i3 = i * 3;
    const p = rand();

    if (p < 0.42) {
      // Blazing energy sphere core with knotted magnetic filaments
      const u = rand() * Math.PI * 2;
      const v = Math.acos(2 * rand() - 1);
      const r = 1.95 + Math.sin(u * 6.0 + v * 4.0) * 0.18 + (rand() - 0.5) * 0.14;
      pos[i3] = r * Math.sin(v) * Math.cos(u);
      pos[i3 + 1] = r * Math.cos(v);
      pos[i3 + 2] = r * Math.sin(v) * Math.sin(u);
      mix[i] = 0.45 + Math.sin(u * 3.0) * 0.22;
    } else if (p < 0.78) {
      // Twin opposing orbital energy streams (Blue vs Red colliding into Purple)
      const stream = i % 2;
      const t = rand() * Math.PI * 2;
      const majorR = 3.65;
      const minorR = 0.52 + rand() * 0.58;
      const twist = t * 3.0 + stream * Math.PI;

      const x0 = (majorR + minorR * Math.cos(twist)) * Math.cos(t);
      const y0 = minorR * Math.sin(twist);
      const z0 = (majorR + minorR * Math.cos(twist)) * Math.sin(t);

      // Tilt the two streams at opposite angles
      const tilt = stream === 0 ? 0.55 : -0.55;
      pos[i3] = x0;
      pos[i3 + 1] = y0 * Math.cos(tilt) - z0 * Math.sin(tilt);
      pos[i3 + 2] = y0 * Math.sin(tilt) + z0 * Math.cos(tilt);
      mix[i] = stream === 0 ? 0.04 + rand() * 0.22 : 0.78 + rand() * 0.2;
    } else {
      // High-energy shock corona radiating outward
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(2 * rand() - 1);
      const r = 2.4 + Math.pow(rand(), 0.6) * 3.8;
      pos[i3] = r * Math.sin(phi) * Math.cos(theta);
      pos[i3 + 1] = r * Math.cos(phi);
      pos[i3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      mix[i] = 0.35 + rand() * 0.35;
    }
  }
}
