import * as THREE from 'three';

// Deterministic hash & 2D/3D value noise for crisp procedural planetary textures
function hash2(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function noise2(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm2(x, y, octaves = 5) {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    val += amp * noise2(x * freq, y * freq);
    freq *= 2.04;
    amp *= 0.5;
  }
  return val;
}

// Simplified real-world continent blobs (lonDeg, latDeg, rx, ry, weight)
const CONTINENT_CENTERS = [
  // North America
  [-105, 48, 22, 14, 1.0], [-95, 36, 18, 12, 0.95], [-102, 22, 9, 8, 0.8], [-145, 63, 14, 7, 0.85],
  // Greenland
  [-42, 72, 12, 8, 0.92],
  // South America
  [-62, -8, 14, 13, 1.05], [-66, -25, 9, 14, 0.95], [-69, -43, 5, 11, 0.8],
  // Europe
  [12, 50, 18, 10, 0.92], [18, 62, 10, 8, 0.85],
  // Africa
  [16, 18, 21, 14, 1.08], [24, -6, 14, 14, 1.02], [25, -24, 10, 10, 0.95],
  // Asia
  [58, 56, 28, 14, 1.05], [92, 56, 32, 14, 1.05], [105, 35, 22, 14, 1.02],
  [78, 21, 10, 10, 0.95], [46, 24, 10, 9, 0.92], [104, 14, 9, 9, 0.82],
  // Australia & SE Asia islands
  [134, -25, 16, 10, 1.02], [114, 0, 8, 5, 0.72], [138, 36, 5, 6, 0.72],
];

function continentMask(lonDeg, latDeg) {
  let maxInfluence = 0;
  for (let i = 0; i < CONTINENT_CENTERS.length; i++) {
    const [cx, cy, rx, ry, w] = CONTINENT_CENTERS[i];
    let dx = Math.abs(lonDeg - cx);
    if (dx > 180) dx = 360 - dx;
    const dy = latDeg - cy;
    const distSq = (dx * dx) / (rx * rx) + (dy * dy) / (ry * ry);
    const val = Math.exp(-distSq * 1.45) * w;
    if (val > maxInfluence) maxInfluence = val;
  }
  return maxInfluence;
}

export function createEarthTextures() {
  const w = 1024;
  const h = 512;

  const dayCanvas = document.createElement('canvas');
  dayCanvas.width = w;
  dayCanvas.height = h;
  const dayCtx = dayCanvas.getContext('2d');
  const dayImg = dayCtx.createImageData(w, h);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = w;
  roughCanvas.height = h;
  const roughCtx = roughCanvas.getContext('2d');
  const roughImg = roughCtx.createImageData(w, h);

  const nightCanvas = document.createElement('canvas');
  nightCanvas.width = w;
  nightCanvas.height = h;
  const nightCtx = nightCanvas.getContext('2d');
  const nightImg = nightCtx.createImageData(w, h);

  const cloudCanvas = document.createElement('canvas');
  cloudCanvas.width = w;
  cloudCanvas.height = h;
  const cloudCtx = cloudCanvas.getContext('2d');
  const cloudImg = cloudCtx.createImageData(w, h);

  for (let y = 0; y < h; y++) {
    const v = y / (h - 1);
    const latDeg = 90 - v * 180;
    const absLat = Math.abs(latDeg);

    for (let x = 0; x < w; x++) {
      const u = x / (w - 1);
      const lonDeg = u * 360 - 180;
      const idx = (y * w + x) * 4;

      // Seamless spherical wrapping coords for noise
      const angle = u * Math.PI * 2;
      const nx = Math.cos(angle) * 2.4 + 3.1;
      const nz = Math.sin(angle) * 2.4 + 3.1;
      const ny = v * 4.8;

      const n = fbm2(nx + ny * 0.4, nz + ny * 0.9, 5);
      const detail = fbm2(nx * 3.5 + 11, nz * 3.5 + ny * 2.2, 4);
      const baseLand = continentMask(lonDeg, latDeg);
      const elevation = baseLand * 0.72 + n * 0.46 + detail * 0.14 - 0.56;

      // Polar ice cap
      const iceThreshold = 73 + (n - 0.5) * 14;
      const isIce = absLat > iceThreshold;

      let r, g, b, rough, nightR = 0, nightG = 0, nightB = 0;

      if (isIce) {
        r = 228;
        g = 236;
        b = 245;
        rough = 175;
      } else if (elevation > 0.0) {
        // Landmass shading: lush coastal green -> arid ochre -> alpine grey/snow
        const hNorm = Math.min(1, elevation * 2.6);
        const humidity = fbm2(nx * 1.8 + 5, ny * 2.1 + nz, 3);
        const desertBand = Math.exp(-Math.pow((absLat - 24) / 14, 2)) * (1 - humidity * 0.7);

        const greenR = 38 + detail * 34;
        const greenG = 78 + detail * 42;
        const greenB = 46 + detail * 24;

        const aridR = 148 + detail * 36;
        const aridG = 122 + detail * 28;
        const aridB = 82 + detail * 20;

        r = greenR + (aridR - greenR) * desertBand;
        g = greenG + (aridG - greenG) * desertBand;
        b = greenB + (aridB - greenB) * desertBand;

        // Alpine peaks
        if (hNorm > 0.68) {
          const peakT = (hNorm - 0.68) / 0.32;
          r = r + (205 - r) * peakT;
          g = g + (210 - g) * peakT;
          b = b + (218 - b) * peakT;
        }
        rough = 225;

        // Night-side city lights near coasts & temperate latitudes
        if (elevation > 0.01 && elevation < 0.28 && absLat < 58) {
          const cityNoise = hash2(Math.floor(x * 0.65), Math.floor(y * 0.65));
          const cluster = fbm2(nx * 6.0, nz * 6.0 + ny * 4.0, 2);
          if (cityNoise > 0.86 && cluster > 0.48) {
            const glow = (cityNoise - 0.86) * 7.0;
            nightR = Math.min(255, 255 * glow);
            nightG = Math.min(255, 198 * glow);
            nightB = Math.min(255, 105 * glow);
          }
        }
      } else {
        // Deep ocean + continental shelf turquoise tint
        const depth = Math.min(1, -elevation * 3.2);
        const shelf = Math.pow(1 - depth, 3.2);
        r = 6 + shelf * 22;
        g = 24 + shelf * 68;
        b = 62 + shelf * 92;
        rough = 62;
      }

      dayImg.data[idx] = r;
      dayImg.data[idx + 1] = g;
      dayImg.data[idx + 2] = b;
      dayImg.data[idx + 3] = 255;

      roughImg.data[idx] = rough;
      roughImg.data[idx + 1] = rough;
      roughImg.data[idx + 2] = rough;
      roughImg.data[idx + 3] = 255;

      nightImg.data[idx] = nightR;
      nightImg.data[idx + 1] = nightG;
      nightImg.data[idx + 2] = nightB;
      nightImg.data[idx + 3] = 255;

      // Swirling cloud band layer
      const swirl = fbm2(nx * 2.2 + Math.sin(v * 8) * 0.45, nz * 2.2 + ny * 1.4, 5);
      const cloudDetail = fbm2(nx * 5.2 + 9, nz * 5.2 + ny * 3.1, 3);
      const cloudAlpha = Math.max(0, Math.min(255, (swirl * 0.72 + cloudDetail * 0.45 - 0.56) * 520));
      cloudImg.data[idx] = 244;
      cloudImg.data[idx + 1] = 248;
      cloudImg.data[idx + 2] = 255;
      cloudImg.data[idx + 3] = cloudAlpha;
    }
  }

  dayCtx.putImageData(dayImg, 0, 0);
  roughCtx.putImageData(roughImg, 0, 0);
  nightCtx.putImageData(nightImg, 0, 0);
  cloudCtx.putImageData(cloudImg, 0, 0);

  const dayTex = new THREE.CanvasTexture(dayCanvas);
  dayTex.colorSpace = THREE.SRGBColorSpace;
  dayTex.wrapS = THREE.RepeatWrapping;

  const roughTex = new THREE.CanvasTexture(roughCanvas);
  roughTex.wrapS = THREE.RepeatWrapping;

  const nightTex = new THREE.CanvasTexture(nightCanvas);
  nightTex.colorSpace = THREE.SRGBColorSpace;
  nightTex.wrapS = THREE.RepeatWrapping;

  const cloudTex = new THREE.CanvasTexture(cloudCanvas);
  cloudTex.colorSpace = THREE.SRGBColorSpace;
  cloudTex.wrapS = THREE.RepeatWrapping;

  return { dayTex, roughTex, nightTex, cloudTex };
}

export function createSolarPanelTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#071b3d';
  ctx.fillRect(0, 0, 256, 128);

  // Silicon photovoltaic cells grid
  const cols = 12;
  const rows = 6;
  const cw = 256 / cols;
  const ch = 128 / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const grad = ctx.createLinearGradient(c * cw, r * ch, (c + 1) * cw, (r + 1) * ch);
      grad.addColorStop(0, '#0d2f6e');
      grad.addColorStop(1, '#124296');
      ctx.fillStyle = grad;
      ctx.fillRect(c * cw + 1.5, r * ch + 1.5, cw - 3, ch - 3);
    }
  }

  // Silver busbars
  ctx.strokeStyle = 'rgba(195, 224, 255, 0.45)';
  ctx.lineWidth = 1;
  for (let c = 1; c < cols; c++) {
    ctx.beginPath();
    ctx.moveTo(c * cw, 0);
    ctx.lineTo(c * cw, 128);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createGlowTexture(innerColor, midColor, outerColor) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(0.28, midColor);
  grad.addColorStop(0.65, outerColor);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Custom GLSL Sun Plasma Photosphere Shader
export function createSunShaderMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vPos;
      varying vec3 vViewDir;
      void main() {
        vPos = normalize(position);
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPosition.xyz);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vNormal;
      varying vec3 vPos;
      varying vec3 vViewDir;

      float hash(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      float noise(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
              mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
              mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
          f.z
        );
      }

      float fbm(vec3 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 5; i++) {
          v += a * noise(p);
          p = p * 2.07 + vec3(0.13, -0.17, 0.21);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 p = vPos * 4.2 + vec3(uTime * 0.08, -uTime * 0.05, uTime * 0.06);
        float q = fbm(p);
        float plasma = fbm(p + q * 2.1 + vec3(uTime * 0.06));
        float spots = smoothstep(0.28, 0.78, plasma);

        vec3 darkPlasma = vec3(0.85, 0.22, 0.03);
        vec3 midPlasma = vec3(1.0, 0.62, 0.14);
        vec3 hotCore = vec3(1.0, 0.96, 0.84);

        vec3 col = mix(darkPlasma, midPlasma, spots);
        col = mix(col, hotCore, smoothstep(0.62, 0.95, plasma));

        float rim = clamp(dot(vNormal, vViewDir), 0.0, 1.0);
        float limbDark = pow(rim, 0.45);
        col *= mix(0.68, 1.28, limbDark);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

// Custom GLSL Day + Night City Lights Earth Shader (NASA Blue Marble + Black Marble)
export function createEarthDayNightMaterial(dayTex, nightTex, bumpTex) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uDayMap: { value: dayTex },
      uNightMap: { value: nightTex },
      uBumpMap: { value: bumpTex },
      uSunDir: { value: new THREE.Vector3(12, 5, 11).normalize() },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uDayMap;
      uniform sampler2D uNightMap;
      uniform sampler2D uBumpMap;
      uniform vec3 uSunDir;

      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(vViewDir);
        vec3 L = normalize(uSunDir);

        vec3 dayCol = texture2D(uDayMap, vUv).rgb;
        vec3 nightLights = texture2D(uNightMap, vUv).rgb;
        float elev = texture2D(uBumpMap, vUv).r;

        float ndotl = dot(N, L);
        float dayFactor = smoothstep(-0.14, 0.34, ndotl);
        float nightFactor = 1.0 - smoothstep(-0.24, 0.14, ndotl);

        // Subtle relief contrast on continents
        float relief = 0.88 + elev * 0.35;
        vec3 litDay = dayCol * relief * (0.28 + 1.05 * max(ndotl, 0.0));

        // Ocean specular sun glint (oceans have higher blue channel & low elevation)
        float oceanMask = smoothstep(0.12, 0.0, elev) * step(dayCol.r, dayCol.b + 0.05);
        vec3 H = normalize(L + V);
        float spec = pow(max(dot(N, H), 0.0), 42.0) * oceanMask * max(ndotl, 0.0);
        litDay += vec3(0.95, 0.9, 0.78) * spec * 0.55;

        // Subtle deep-blue night base + glowing golden NASA city lights
        vec3 nightBase = dayCol * vec3(0.06, 0.09, 0.16) + vec3(0.01, 0.02, 0.045);
        vec3 boostedLights = pow(nightLights, vec3(0.85)) * vec3(2.5, 2.05, 1.45);
        vec3 darkSide = nightBase + boostedLights * (0.38 + 0.85 * nightFactor);

        // Warm atmospheric sunset band along the day/night terminator
        float terminator = exp(-pow(ndotl / 0.13, 2.0));
        vec3 twilight = vec3(0.95, 0.44, 0.14) * terminator * 0.22;

        // Blue Fresnel atmospheric limb scatter
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.2);
        vec3 limb = vec3(0.22, 0.68, 1.0) * fresnel * (0.35 + 0.65 * dayFactor);

        vec3 color = mix(darkSide, litDay, dayFactor) + twilight + limb;
        gl_FragColor = vec4(color, 1.0);
      }
    `,
  });
}

// Custom GLSL Rayleigh Atmosphere Halo Shader for Earth
export function createAtmosphereMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uSunDir: { value: new THREE.Vector3(0.7, 0.45, 0.55).normalize() },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      void main() {
        float rim = pow(clamp(0.68 - dot(vWorldNormal, vViewDir), 0.0, 1.0), 3.1);
        float sunLight = smoothstep(-0.35, 0.75, dot(vWorldNormal, uSunDir));
        vec3 dayGlow = vec3(0.18, 0.68, 1.0);
        vec3 twilightGlow = vec3(0.95, 0.52, 0.25);
        vec3 col = mix(twilightGlow * 0.35, dayGlow, sunLight);
        gl_FragColor = vec4(col, rim * (0.35 + 0.85 * sunLight));
      }
    `,
  });
}
