import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import {
  createEarthTextures,
  createSolarPanelTexture,
  createGlowTexture,
  createSunShaderMaterial,
  createEarthDayNightMaterial,
  createAtmosphereMaterial,
} from '../lib/cosmicAssets';

function buildDetailedSatellite(solarTex, glowTex, accentColor) {
  const sat = new THREE.Group();

  // Gold MLI thermal foil octagonal spacecraft bus
  const goldFoilMat = new THREE.MeshStandardMaterial({
    color: 0xe8b44c,
    metalness: 0.88,
    roughness: 0.28,
  });
  const silverMetalMat = new THREE.MeshStandardMaterial({
    color: 0xd5dfe8,
    metalness: 0.9,
    roughness: 0.22,
  });
  const solarMat = new THREE.MeshStandardMaterial({
    map: solarTex,
    emissive: 0x09244d,
    emissiveIntensity: 0.45,
    metalness: 0.68,
    roughness: 0.18,
  });

  // Main hexagonal/octagonal core bus
  const bus = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 0.34, 8), goldFoilMat);
  bus.rotation.z = Math.PI / 2;
  sat.add(bus);

  // Forward silver payload adapter collar
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.08, 12), silverMetalMat);
  collar.rotation.z = Math.PI / 2;
  collar.position.x = 0.2;
  sat.add(collar);

  // Optical telemetry sensor pod
  const sensor = new THREE.Mesh(
    new THREE.SphereGeometry(0.055, 14, 14),
    new THREE.MeshStandardMaterial({
      color: 0x16324f,
      emissive: accentColor,
      emissiveIntensity: 0.5,
      metalness: 0.9,
      roughness: 0.1,
    })
  );
  sensor.position.set(0.24, 0, 0);
  sat.add(sensor);

  // Parabolic High-Gain Dish Antenna (LatheGeometry)
  const dishPoints = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.05, 0.008),
    new THREE.Vector2(0.11, 0.03),
    new THREE.Vector2(0.15, 0.065),
  ];
  const dishGeo = new THREE.LatheGeometry(dishPoints, 20);
  const dish = new THREE.Mesh(
    dishGeo,
    new THREE.MeshStandardMaterial({
      color: 0xedf2f8,
      metalness: 0.72,
      roughness: 0.25,
      side: THREE.DoubleSide,
    })
  );
  dish.position.set(-0.02, 0.17, 0);
  sat.add(dish);

  // Antenna feed horn mast
  const horn = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.014, 0.12, 8), silverMetalMat);
  horn.position.set(-0.02, 0.23, 0);
  sat.add(horn);

  // Dual articulated Solar Array Wings (+Z and -Z) with structural truss yokes
  [-1, 1].forEach((side) => {
    const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 8), silverMetalMat);
    boom.rotation.x = Math.PI / 2;
    boom.position.set(0, 0, side * 0.22);
    sat.add(boom);

    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.014, 0.58), solarMat);
    panel.position.set(0, 0, side * 0.58);
    sat.add(panel);

    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.01, 0.6), silverMetalMat);
    frame.position.set(0, -0.006, side * 0.58);
    sat.add(frame);
  });

  // Navigation strobe beacon
  const beacon = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: accentColor,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  beacon.scale.set(0.75, 0.75, 1);
  beacon.position.set(0.26, 0.08, 0);
  sat.add(beacon);

  return { group: sat, beacon };
}

export default function CosmicCanvas({ scrollProgressRef }) {
  const mountRef = useRef(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x03050a, 0.0035);

    const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 350);
    camera.position.set(-2.0, 1.8, 22);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    container.appendChild(renderer.domElement);

    const glowTex = createGlowTexture(
      'rgba(255,255,255,1)',
      'rgba(190,225,255,0.45)',
      'rgba(32,180,255,0.06)'
    );
    const sunGlowTex = createGlowTexture(
      'rgba(255,252,238,1)',
      'rgba(255,182,78,0.62)',
      'rgba(245,112,24,0.07)'
    );
    const nebulaTex = createGlowTexture(
      'rgba(155,180,255,0.34)',
      'rgba(128,98,215,0.16)',
      'rgba(10,16,38,0)'
    );

    const { cloudTex } = createEarthTextures();
    const solarPanelTex = createSolarPanelTexture();

    const texLoader = new THREE.TextureLoader();
    const earthDayTex = texLoader.load('/textures/earth-day.jpg');
    earthDayTex.colorSpace = THREE.SRGBColorSpace;
    earthDayTex.anisotropy = 4;

    const earthNightTex = texLoader.load('/textures/earth-night.jpg');
    earthNightTex.colorSpace = THREE.SRGBColorSpace;
    earthNightTex.anisotropy = 4;

    const earthBumpTex = texLoader.load('/textures/earth-bump.png');
    earthBumpTex.anisotropy = 4;

    // ── 1. Multi-Scale Starfield ───────────────────────────────────────────
    const isSmall = window.innerWidth < 768;
    const starCount = isSmall ? 2000 : 4200;
    const starPos = new Float32Array(starCount * 3);
    const starCol = new Float32Array(starCount * 3);
    const palette = [
      new THREE.Color('#ffffff'),
      new THREE.Color('#c8e2ff'),
      new THREE.Color('#ffe6be'),
      new THREE.Color('#9ac5ff'),
    ];

    for (let i = 0; i < starCount; i++) {
      const r = 26 + Math.random() * 125;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta) * 0.78;
      starPos[i * 3 + 2] = r * Math.cos(phi) - 20;

      const c = palette[i % palette.length];
      const b = 0.45 + Math.random() * 0.55;
      starCol[i * 3] = c.r * b;
      starCol[i * 3 + 1] = c.g * b;
      starCol[i * 3 + 2] = c.b * b;
    }

    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(starCol, 3));
    const starMat = new THREE.PointsMaterial({
      size: 0.44,
      map: glowTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);

    // ── 2. Spiral Galaxy + Nebula Clouds ───────────────────────────────────
    const galaxyGroup = new THREE.Group();
    galaxyGroup.position.set(-10, 7, -38);
    galaxyGroup.rotation.set(0.92, 0.28, -0.35);

    const galCount = isSmall ? 2200 : 4600;
    const galPos = new Float32Array(galCount * 3);
    const galCol = new Float32Array(galCount * 3);
    const coreColor = new THREE.Color('#ffe0b0');
    const armColor = new THREE.Color('#70baff');
    const dustColor = new THREE.Color('#b696ff');

    const branches = 4;
    for (let i = 0; i < galCount; i++) {
      const radius = Math.pow(Math.random(), 1.32) * 30;
      const spinAngle = radius * 0.35;
      const branchAngle = ((i % branches) / branches) * Math.PI * 2;
      const scatter = (Math.random() - 0.5) * (0.42 + radius * 0.12);
      const scatterY = (Math.random() - 0.5) * (0.35 + (1 - radius / 30) * 1.6);

      galPos[i * 3] = Math.cos(branchAngle + spinAngle) * radius + scatter;
      galPos[i * 3 + 1] = scatterY;
      galPos[i * 3 + 2] = Math.sin(branchAngle + spinAngle) * radius + scatter;

      const t = radius / 30;
      const mixed = coreColor.clone().lerp(i % 3 === 0 ? dustColor : armColor, Math.min(1, t * 1.2));
      const fade = 1 - t * 0.42;
      galCol[i * 3] = mixed.r * fade;
      galCol[i * 3 + 1] = mixed.g * fade;
      galCol[i * 3 + 2] = mixed.b * fade;
    }

    const galGeo = new THREE.BufferGeometry();
    galGeo.setAttribute('position', new THREE.BufferAttribute(galPos, 3));
    galGeo.setAttribute('color', new THREE.BufferAttribute(galCol, 3));
    const galMat = new THREE.PointsMaterial({
      size: 0.58,
      map: glowTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    galaxyGroup.add(new THREE.Points(galGeo, galMat));

    const galCore = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: sunGlowTex,
        color: 0xffe4bc,
        transparent: true,
        opacity: 0.58,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    galCore.scale.set(16, 16, 1);
    galaxyGroup.add(galCore);

    // Nebula cloud sprites along spiral arms
    for (let n = 0; n < 6; n++) {
      const ang = (n / 6) * Math.PI * 2;
      const neb = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: nebulaTex,
          color: n % 2 === 0 ? 0x6ea8ff : 0xa385ff,
          transparent: true,
          opacity: 0.25,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      neb.position.set(Math.cos(ang) * 10, 0, Math.sin(ang) * 10);
      neb.scale.set(22, 16, 1);
      galaxyGroup.add(neb);
    }
    scene.add(galaxyGroup);

    // ── 3. Animated GLSL Plasma Sun + Volumetric Corona ────────────────────
    const sunGroup = new THREE.Group();
    sunGroup.position.set(15, 7.5, -24);

    const sunShaderMat = createSunShaderMaterial();
    const sunMesh = new THREE.Mesh(new THREE.SphereGeometry(2.55, 64, 64), sunShaderMat);
    sunGroup.add(sunMesh);

    const sunCorona = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: sunGlowTex,
        color: 0xffb347,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    sunCorona.scale.set(21, 21, 1);
    sunGroup.add(sunCorona);

    const sunOuterFlare = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: sunGlowTex,
        color: 0xff7b1c,
        transparent: true,
        opacity: 0.36,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    sunOuterFlare.scale.set(42, 42, 1);
    sunGroup.add(sunOuterFlare);
    scene.add(sunGroup);

    // ── 4. Photorealistic 3D Earth + Clouds + Atmosphere + Detailed Satellites
    const orbitSystem = new THREE.Group();
    orbitSystem.position.set(4.5, -2.0, 0);

    const ambientLight = new THREE.AmbientLight(0x4c6b94, 0.45);
    scene.add(ambientLight);
    const sunLight = new THREE.DirectionalLight(0xfff1d6, 3.2);
    sunLight.position.set(18, 9, 10);
    scene.add(sunLight);
    const rimFill = new THREE.DirectionalLight(0x2878c8, 0.65);
    rimFill.position.set(-12, -6, -8);
    scene.add(rimFill);

    // Earth Surface with real NASA Blue Marble day + Black Marble night city lights
    const earthMat = createEarthDayNightMaterial(earthDayTex, earthNightTex, earthBumpTex);
    const earthMesh = new THREE.Mesh(
      new THREE.SphereGeometry(3.55, 64, 64),
      earthMat
    );
    earthMesh.rotation.set(0.18, -1.35, 0.2);
    orbitSystem.add(earthMesh);

    // Subtle wispy cloud layer rotating over Earth without hiding city lights
    const cloudMesh = new THREE.Mesh(
      new THREE.SphereGeometry(3.60, 64, 64),
      new THREE.MeshStandardMaterial({
        map: cloudTex,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
        roughness: 0.95,
      })
    );
    cloudMesh.rotation.set(0.18, -1.35, 0.2);
    orbitSystem.add(cloudMesh);

    // Rayleigh Atmosphere Scattering Halo
    const atmoMat = createAtmosphereMaterial();
    const atmoMesh = new THREE.Mesh(new THREE.SphereGeometry(3.88, 64, 64), atmoMat);
    orbitSystem.add(atmoMesh);

    // Orbital Rings + Detailed Multi-Part 3D Satellites
    const satellites = [];
    const ringConfigs = [
      { radius: 5.0, tiltX: 1.08, tiltZ: 0.34, color: 0x20b4ff, count: 4, speed: 0.34, scale: 0.62 },
      { radius: 5.85, tiltX: 0.62, tiltZ: -0.72, color: 0x00e5a0, count: 3, speed: -0.26, scale: 0.56 },
      { radius: 6.7, tiltX: -0.92, tiltZ: 0.46, color: 0xf5a623, count: 3, speed: 0.2, scale: 0.68 },
    ];

    ringConfigs.forEach((cfg) => {
      const ringContainer = new THREE.Group();
      ringContainer.rotation.set(cfg.tiltX, 0, cfg.tiltZ);

      const ringGeo = new THREE.RingGeometry(cfg.radius - 0.015, cfg.radius + 0.015, 160);
      const ringMat = new THREE.MeshBasicMaterial({
        color: cfg.color,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.26,
      });
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      ringMesh.rotation.x = Math.PI / 2;
      ringContainer.add(ringMesh);

      for (let s = 0; s < cfg.count; s++) {
        const { group: satGroup, beacon } = buildDetailedSatellite(
          solarPanelTex,
          glowTex,
          cfg.color
        );
        satGroup.scale.setScalar(cfg.scale);
        ringContainer.add(satGroup);
        satellites.push({
          mesh: satGroup,
          beacon,
          radius: cfg.radius,
          angle: (s / cfg.count) * Math.PI * 2 + s * 0.4,
          speed: cfg.speed,
          phase: Math.random() * Math.PI * 2,
        });
      }

      orbitSystem.add(ringContainer);
    });

    // Orbital Debris Belt
    const debrisCount = isSmall ? 260 : 540;
    const debPos = new Float32Array(debrisCount * 3);
    const debCol = new Float32Array(debrisCount * 3);
    const cWarn = new THREE.Color('#ffd32a');
    const cCrit = new THREE.Color('#ff4757');
    const cNeutral = new THREE.Color('#9fb0c4');

    for (let i = 0; i < debrisCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const rad = 4.6 + Math.random() * 3.8;
      const yJitter = (Math.random() - 0.5) * 2.2;
      debPos[i * 3] = Math.cos(angle) * rad;
      debPos[i * 3 + 1] = yJitter;
      debPos[i * 3 + 2] = Math.sin(angle) * rad;

      const c = i % 9 === 0 ? cCrit : i % 4 === 0 ? cWarn : cNeutral;
      debCol[i * 3] = c.r;
      debCol[i * 3 + 1] = c.g;
      debCol[i * 3 + 2] = c.b;
    }

    const debGeo = new THREE.BufferGeometry();
    debGeo.setAttribute('position', new THREE.BufferAttribute(debPos, 3));
    debGeo.setAttribute('color', new THREE.BufferAttribute(debCol, 3));
    const debrisBelt = new THREE.Points(
      debGeo,
      new THREE.PointsMaterial({
        size: 0.16,
        map: glowTex,
        vertexColors: true,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    debrisBelt.rotation.set(0.32, 0, -0.25);
    orbitSystem.add(debrisBelt);

    scene.add(orbitSystem);

    // ── Pointer & Resize ───────────────────────────────────────────────────
    const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
    const onPointerMove = (e) => {
      pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    // ── Render Loop ────────────────────────────────────────────────────────
    const startTime = performance.now();
    let rafId = 0;

    const animate = () => {
      const elapsed = (performance.now() - startTime) * 0.001;
      const scrollP = scrollProgressRef?.current ?? 0;

      pointer.sx += (pointer.x - pointer.sx) * 0.04;
      pointer.sy += (pointer.y - pointer.sy) * 0.04;

      const targetCamX = -2.2 + scrollP * 3.8 + pointer.sx * 1.1;
      const targetCamY = 1.8 - scrollP * 2.4 + pointer.sy * 0.75;
      const targetCamZ = 22.5 - scrollP * 9.8;
      camera.position.x += (targetCamX - camera.position.x) * 0.05;
      camera.position.y += (targetCamY - camera.position.y) * 0.05;
      camera.position.z += (targetCamZ - camera.position.z) * 0.05;
      camera.lookAt(scrollP * 1.2, -scrollP * 0.4, -3);

      stars.rotation.y = elapsed * 0.007 + scrollP * 0.16;
      galaxyGroup.rotation.y = elapsed * 0.02 + scrollP * 0.52;
      galaxyGroup.position.x = -10 + scrollP * 6.5;
      galaxyGroup.position.y = 7 - scrollP * 4.2;

      // Update GLSL solar plasma shader & corona pulse
      sunShaderMat.uniforms.uTime.value = elapsed;
      const pulse = 1 + Math.sin(elapsed * 1.6) * 0.04;
      sunCorona.scale.set(21 * pulse, 21 * pulse, 1);
      sunGroup.position.x = 15 - scrollP * 8.5;
      sunGroup.position.y = 7.5 - scrollP * 4.2;

      // Front-right solar angle so Earth clearly shows both sunlit oceans/continents & glowing night city lights
      const sunAngleDir = new THREE.Vector3(
        11.5 - scrollP * 3.0,
        4.2 - scrollP * 1.4,
        9.5
      ).normalize();
      earthMat.uniforms.uSunDir.value.copy(sunAngleDir);
      atmoMat.uniforms.uSunDir.value.copy(sunAngleDir);
      sunLight.position.copy(sunAngleDir).multiplyScalar(25);

      orbitSystem.position.x = 5.4 - scrollP * 5.4;
      orbitSystem.position.y = -2.2 + scrollP * 2.0;
      earthMesh.rotation.y = -1.35 + elapsed * 0.045;
      cloudMesh.rotation.y = -1.35 + elapsed * 0.062;
      debrisBelt.rotation.y = elapsed * 0.1;

      for (let i = 0; i < satellites.length; i++) {
        const s = satellites[i];
        const a = s.angle + elapsed * s.speed;
        s.mesh.position.set(Math.cos(a) * s.radius, 0, Math.sin(a) * s.radius);
        // Orient satellite tangent along orbit & nadir-pointing toward Earth
        s.mesh.rotation.y = -a + Math.PI / 2;
        s.beacon.material.opacity = 0.45 + 0.55 * Math.sin(elapsed * 4.0 + s.phase);
      }

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);
      renderer.dispose();
      starGeo.dispose();
      starMat.dispose();
      galGeo.dispose();
      galMat.dispose();
      debGeo.dispose();
      earthDayTex.dispose();
      earthNightTex.dispose();
      earthBumpTex.dispose();
      cloudTex.dispose();
      solarPanelTex.dispose();
      glowTex.dispose();
      sunGlowTex.dispose();
      nebulaTex.dispose();
      sunShaderMat.dispose();
      earthMat.dispose();
      atmoMat.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [scrollProgressRef]);

  return <div className="cosmic-canvas-wrap" ref={mountRef} aria-hidden="true" />;
}
