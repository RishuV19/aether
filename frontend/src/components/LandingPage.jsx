import { useEffect, useRef, useState } from 'react';
import CosmicCanvas from './CosmicCanvas';
import './LandingPage.css';

const CHAPTERS = [
  { id: 'horizon',       code: '01', label: 'Horizon',       altitude: '408 km LEO' },
  { id: 'constellation', code: '02', label: 'Constellation', altitude: '780 km Iridium' },
  { id: 'debris',        code: '03', label: 'Debris Field',  altitude: '850 km Cosmos' },
  { id: 'ai-phasing',    code: '04', label: 'AI Phasing',    altitude: 'ΔV Optimal' },
  { id: 'command',       code: '05', label: 'Command',       altitude: 'Live Grid' },
];

const CONJUNCTION_SCENARIOS = [
  {
    id: 'critical',
    label: 'Cosmos-2251 Fragment',
    sat: 'IRIDIUM 106-4191',
    debris: 'COSMOS-2251 DEB #482',
    missKm: 0.42,
    tca: '00h 18m 40s',
    relVel: '14.2 km/s',
    severity: 'CRITICAL',
    color: '#ff4757',
    dotX: 118,
    dotY: 96,
  },
  {
    id: 'warning',
    label: 'Fengyun-1C Cluster',
    sat: 'NOAA 19-33591',
    debris: 'FENGYUN-1C DEB #119',
    missKm: 1.64,
    tca: '01h 42m 15s',
    relVel: '11.6 km/s',
    severity: 'WARNING',
    color: '#ffd32a',
    dotX: 146,
    dotY: 78,
  },
  {
    id: 'nominal',
    label: 'Post-Burn Corridor',
    sat: 'IRIDIUM 102-41920',
    debris: 'SL-16 R/B',
    missKm: 5.85,
    tca: '04h 10m 05s',
    relVel: '8.9 km/s',
    severity: 'NOMINAL',
    color: '#00e5a0',
    dotX: 172,
    dotY: 148,
  },
];

const STRATEGIES = [
  {
    id: 'antigravity',
    name: 'Anti-Gravity Phasing',
    badge: 'RECOMMENDED · 80% FUEL SAVED',
    dvCost: '0.42 m/s',
    missDist: '4.82 km',
    score: '96 / 100',
    summary:
      'Applies a micro transverse burn hours before TCA, letting orbital mechanics phase the satellite safely clear of debris with minimal propellant.',
  },
  {
    id: 'standard',
    name: 'Standard Radial Evasion',
    badge: 'CONVENTIONAL',
    dvCost: '1.85 m/s',
    missDist: '3.10 km',
    score: '74 / 100',
    summary:
      'Executes a direct radial altitude kick near conjunction, requiring a larger recovery burn afterward to restore constellation slot.',
  },
  {
    id: 'maxdv',
    name: 'Max-ΔV Emergency Burn',
    badge: 'HIGH PROPELLANT',
    dvCost: '3.40 m/s',
    missDist: '7.90 km',
    score: '61 / 100',
    summary:
      'Maximizes immediate separation distance at the expense of satellite mission lifetime and extended station-keeping cooldown.',
  },
];

function ConjunctionRadarCanvas({ scenario }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const size = 220;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    const ctx = canvas.getContext('2d');
    let rafId = 0;
    const start = performance.now();

    const draw = () => {
      const t = (performance.now() - start) * 0.001;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);

      const cx = size / 2;
      const cy = size / 2;

      // Deep radial radar backdrop
      const bgGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, 102);
      bgGrad.addColorStop(0, 'rgba(20, 42, 72, 0.55)');
      bgGrad.addColorStop(0.65, 'rgba(8, 16, 30, 0.72)');
      bgGrad.addColorStop(1, 'rgba(3, 6, 12, 0.92)');
      ctx.fillStyle = bgGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, 102, 0, Math.PI * 2);
      ctx.fill();

      // Crosshairs
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(12, cy);
      ctx.lineTo(size - 12, cy);
      ctx.moveTo(cx, 12);
      ctx.lineTo(cx, size - 12);
      ctx.stroke();

      // Concentric risk rings (SAFE 5km, WARNING 2km, CRITICAL 0.5km)
      const rings = [
        { r: 94, stroke: 'rgba(0, 229, 160, 0.36)', dash: [4, 4] },
        { r: 62, stroke: 'rgba(255, 211, 42, 0.45)', dash: [] },
        { r: 30, stroke: 'rgba(255, 71, 87, 0.65)', dash: [] },
      ];
      rings.forEach((rg) => {
        ctx.save();
        ctx.setLineDash(rg.dash);
        ctx.strokeStyle = rg.stroke;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(cx, cy, rg.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      });

      // Rotating sweep wedge
      const sweepAngle = t * 1.1;
      const sweepGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, 95);
      sweepGrad.addColorStop(0, 'rgba(32, 180, 255, 0.25)');
      sweepGrad.addColorStop(1, 'rgba(32, 180, 255, 0.02)');
      ctx.fillStyle = sweepGrad;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, 94, sweepAngle, sweepAngle + 0.68);
      ctx.closePath();
      ctx.fill();

      // Vector line from protected satellite to threat fragment
      ctx.save();
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = `${scenario.color}88`;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(scenario.dotX, scenario.dotY);
      ctx.stroke();
      ctx.restore();

      // Protected satellite center glow
      const satGlow = ctx.createRadialGradient(cx, cy, 0, cx, cy, 12);
      satGlow.addColorStop(0, 'rgba(32, 180, 255, 0.95)');
      satGlow.addColorStop(1, 'rgba(32, 180, 255, 0)');
      ctx.fillStyle = satGlow;
      ctx.beginPath();
      ctx.arc(cx, cy, 12, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#20b4ff';
      ctx.beginPath();
      ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
      ctx.fill();

      // Pulsing threat fragment
      const pulse = 8 + Math.sin(t * 4.5) * 4;
      ctx.strokeStyle = `${scenario.color}88`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(scenario.dotX, scenario.dotY, pulse, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = scenario.color;
      ctx.beginPath();
      ctx.arc(scenario.dotX, scenario.dotY, 4.5, 0, Math.PI * 2);
      ctx.fill();

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [scenario]);

  return (
    <canvas
      ref={canvasRef}
      className="radar-canvas"
      role="img"
      aria-label={`Conjunction bullseye radar showing ${scenario.label}`}
    />
  );
}

export default function LandingPage({ onLaunchDashboard }) {
  const [activeChapter, setActiveChapter] = useState('horizon');
  const [scenarioId, setScenarioId] = useState('critical');
  const [strategyId, setStrategyId] = useState('antigravity');
  const [heroParallax, setHeroParallax] = useState({ x: 0, y: 0 });

  const scrollProgressRef = useRef(0);

  // Enable vertical scrolling only while landing page is mounted
  useEffect(() => {
    const html = document.documentElement;
    html.classList.add('story-landing-active');
    window.scrollTo(0, 0);

    const onScroll = () => {
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      scrollProgressRef.current = Math.min(1, Math.max(0, window.scrollY / maxScroll));
    };

    const onPointerMove = (e) => {
      if (window.innerWidth < 768) return;
      const nx = (e.clientX / window.innerWidth - 0.5) * 2;
      const ny = (e.clientY / window.innerHeight - 0.5) * 2;
      setHeroParallax({ x: nx * -10, y: ny * -8 });
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    onScroll();

    // Chapter tracking & smooth reveal animations
    const chapterObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const id = entry.target.getAttribute('data-chapter');
            if (id) setActiveChapter(id);
          }
        });
      },
      { threshold: 0.42 }
    );

    const revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
          }
        });
      },
      { threshold: 0.14 }
    );

    document.querySelectorAll('[data-chapter]').forEach((el) => chapterObserver.observe(el));
    document.querySelectorAll('.story-reveal').forEach((el) => revealObserver.observe(el));

    return () => {
      html.classList.remove('story-landing-active');
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pointermove', onPointerMove);
      chapterObserver.disconnect();
      revealObserver.disconnect();
    };
  }, []);

  const scrollToChapter = (id) => {
    const el = document.getElementById(id);
    if (!el) return;
    setActiveChapter(id);
    const targetTop = el.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: targetTop, behavior: 'smooth' });
  };

  const activeScenario =
    CONJUNCTION_SCENARIOS.find((s) => s.id === scenarioId) || CONJUNCTION_SCENARIOS[0];
  const activeStrategy = STRATEGIES.find((s) => s.id === strategyId) || STRATEGIES[0];

  return (
    <div className="story-root">
      {/* Live 3D Three.js Galaxy, Stars, Sun, Earth & Orbiting Satellites */}
      <CosmicCanvas scrollProgressRef={scrollProgressRef} />
      <div className="cosmic-vignette" aria-hidden="true" />

      {/* Cosmos Interface Frosted Glass Top Navigation */}
      <header className="story-header">
        <a
          href="#horizon"
          className="story-brand"
          onClick={(e) => {
            e.preventDefault();
            scrollToChapter('horizon');
          }}
        >
          <span className="story-brand-orbit" aria-hidden="true" />
          <span className="story-brand-text">
            <span className="story-brand-name">AETHER</span>
            <span className="story-brand-sub">ACM · ORBITAL INSIGHT</span>
          </span>
        </a>

        <nav className="story-pill-nav" aria-label="Story chapters">
          <span className="story-nav-star" aria-hidden="true">✳</span>
          {CHAPTERS.map((ch) => (
            <button
              key={ch.id}
              type="button"
              className={`story-nav-btn${activeChapter === ch.id ? ' is-active' : ''}`}
              onClick={() => scrollToChapter(ch.id)}
            >
              {ch.code} {ch.label}
            </button>
          ))}
        </nav>

        <div className="story-header-actions">
          <button
            type="button"
            id="launch-aether-btn"
            className="story-cta-pill"
            onClick={() => onLaunchDashboard?.('telemetry')}
          >
            <span className="story-cta-badge" aria-hidden="true">↗</span>
            <span>Launch Mission Control</span>
          </button>
        </div>
      </header>

      {/* Right Side Vertical Story Progress Rail */}
      <aside className="story-rail" aria-label="Chapter progress">
        {CHAPTERS.map((ch) => (
          <button
            key={ch.id}
            type="button"
            className={`story-rail-item${activeChapter === ch.id ? ' is-active' : ''}`}
            onClick={() => scrollToChapter(ch.id)}
            aria-label={`Jump to ${ch.label}`}
          >
            <span className="story-rail-label">{ch.altitude}</span>
            <span className="story-rail-dot" />
          </button>
        ))}
      </aside>

      <main className="story-main">
        {/* ── CHAPTER 01: ASTRONAUT & THE ORBITAL HORIZON ─────────────────── */}
        <section id="horizon" data-chapter="horizon" className="story-chapter chapter-hero">
          <div className="hero-backdrop-media" aria-hidden="true">
            <img
              src="/story/astronaut-orbit.jpg"
              alt="Astronaut floating in low Earth orbit overlooking the horizon and distant stars"
              style={{
                transform: `scale(1.04) translate3d(${heroParallax.x}px, ${heroParallax.y}px, 0)`,
              }}
            />
            <div className="hero-backdrop-scrim" />
          </div>

          <div className="hero-grid">
            <div className="hero-top-block story-reveal is-visible">
              <div className="story-kicker">
                <span className="story-kicker-dot" />
                <span>001 // AUTONOMOUS CONSTELLATION MANAGER</span>
              </div>

              <h1 className="story-h1">
                Orbit
                <br />
                Amplified.
              </h1>

              <p className="story-lead">
                Above Earth&apos;s thin blue horizon, astronauts, stations, and constellations share
                the sky with thousands of hyper-velocity fragments. AETHER turns orbital chaos into
                autonomous precision.
              </p>

              <div className="hero-cta-row">
                <button
                  type="button"
                  id="hero-enter-btn"
                  className="story-cta-pill"
                  onClick={() => onLaunchDashboard?.('telemetry')}
                >
                  <span className="story-cta-badge" aria-hidden="true">↗</span>
                  <span>Enter Mission Control</span>
                </button>

                <button
                  type="button"
                  className="story-ghost-pill"
                  onClick={() => scrollToChapter('constellation')}
                >
                  <span>Begin the Story</span>
                  <span aria-hidden="true">↓</span>
                </button>
              </div>
            </div>

            <div className="hero-bottom-bar story-reveal is-visible">
              <div className="hero-telemetry-strip" aria-label="AETHER capabilities">
                <div className="hero-metric">
                  <strong>80+ SATs</strong>
                  <span>Iridium &amp; NOAA Live</span>
                </div>
                <div className="hero-metric">
                  <strong>2,000+</strong>
                  <span>Debris Objects Screened</span>
                </div>
                <div className="hero-metric">
                  <strong>J2 + RK4</strong>
                  <span>4th-Order Propagation</span>
                </div>
                <div className="hero-metric">
                  <strong>80% ΔV</strong>
                  <span>Anti-Gravity Phasing Saved</span>
                </div>
              </div>

              <div className="cosmos-editorial-note">
                <div className="tag">001 — CONCEPT · EARTH-SUN CORRIDOR</div>
                <p>
                  From live CelesTrak TLE ingestion to autonomous Tsiolkovsky burns, AETHER guards
                  every orbital plane in real time.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ── CHAPTER 02: THE SOLAR ARRAY & SATELLITES ────────────────────── */}
        <section id="constellation" data-chapter="constellation" className="story-chapter">
          <div className="story-split">
            <div className="story-reveal">
              <div className="story-kicker">
                <span className="story-kicker-dot" style={{ background: '#f5a623', boxShadow: '0 0 10px #f5a623' }} />
                <span>002 // THE SOLAR ARRAY · LIVE TLE INGESTION</span>
              </div>

              <h2 className="story-h2">
                Sunlight, Gravity,
                <br />
                and 80+ Satellites.
              </h2>

              <p className="story-lead">
                Powered by the Sun and locked to Earth&apos;s gravitational harmonics, AETHER ingests
                live Two-Line Element sets from CelesTrak and propagates every spacecraft with
                J2-perturbed 4th-order Runge-Kutta physics.
              </p>

              <div className="story-feature-list">
                <div className="story-feature-card">
                  <h3>
                    Real CelesTrak TLE Feed <span>IRIDIUM · NOAA · ISS</span>
                  </h3>
                  <p>
                    Tracks active operational constellations alongside manned stations with automatic
                    stale-cache resilience.
                  </p>
                </div>

                <div className="story-feature-card">
                  <h3>
                    J2-Perturbed RK4 Integrator <span>SUB-SECOND STEPPING</span>
                  </h3>
                  <p>
                    Accounts for Earth&apos;s equatorial bulge and nodal precession across 90-minute
                    past trails and 24-hour future arcs.
                  </p>
                </div>

                <div className="story-feature-card">
                  <h3>
                    1 Hz WebSocket Telemetry Stream <span>LIVE PUSH</span>
                  </h3>
                  <p>
                    Streams altitude, propellant reserves, and Mercator ground tracks continuously to
                    Mission Control.
                  </p>
                </div>
              </div>
            </div>

            <div className="story-plate-card story-reveal">
              <img
                src="/story/sun-satellites.jpg"
                alt="Golden Sun rising over Earth with three satellites in low Earth orbit and spiral galaxy above"
                loading="lazy"
              />
              <div className="story-plate-hud">
                <span>SUNLIT LEO CORRIDOR · 778 KM ALT</span>
                <span style={{ color: '#00e5a0' }}>● CONSTELLATION NOMINAL</span>
              </div>
            </div>
          </div>
        </section>

        {/* ── CHAPTER 03: GALAXY CORRIDOR & DEBRIS SCREENING ──────────────── */}
        <section id="debris" data-chapter="debris" className="story-chapter">
          <div className="story-split is-reversed">
            <div className="story-plate-card story-reveal">
              <img
                src="/story/galaxy-corridor.jpg"
                alt="Spiral galaxy nebula above Earth encircled by glowing orbital debris rings"
                loading="lazy"
              />
              <div className="story-plate-hud">
                <span>COSMOS-2251 DEBRIS BELT · 7.8 KM/S</span>
                <span style={{ color: '#ffd32a' }}>⚠ KD-TREE SCREENING ACTIVE</span>
              </div>
            </div>

            <div className="story-reveal">
              <div className="story-kicker">
                <span className="story-kicker-dot" style={{ background: '#ff4757', boxShadow: '0 0 10px #ff4757' }} />
                <span>003 // THE DEBRIS STORM · CONJUNCTION BULLSEYE</span>
              </div>

              <h2 className="story-h2">
                2,000+ Fragments.
                <br />
                Zero Blind Spots.
              </h2>

              <p className="story-lead">
                At 7.8 km/s, even a millimeter bolt carries catastrophic kinetic energy. AETHER uses
                spatial KD-Trees to screen every conjunction across the B-plane before impact becomes
                inevitable.
              </p>

              {/* Interactive Mini Conjunction Bullseye Preview */}
              <div className="debris-radar-panel">
                <div className="radar-top-bar">
                  <span>⊕ INTERACTIVE B-PLANE CONJUNCTION RADAR</span>
                  <span style={{ color: activeScenario.color }}>{activeScenario.severity}</span>
                </div>

                <div className="radar-tabs" role="tablist" aria-label="Conjunction scenarios">
                  {CONJUNCTION_SCENARIOS.map((sc) => (
                    <button
                      key={sc.id}
                      type="button"
                      role="tab"
                      aria-selected={scenarioId === sc.id}
                      className={`radar-tab${scenarioId === sc.id ? ' is-active' : ''}`}
                      onClick={() => setScenarioId(sc.id)}
                    >
                      {sc.label}
                    </button>
                  ))}
                </div>

                <div className="radar-body">
                  <div className="radar-svg-wrap">
                    <ConjunctionRadarCanvas scenario={activeScenario} />
                  </div>

                  <div className="radar-readout">
                    <div className="radar-kv">
                      <span>Protected Asset</span>
                      <strong>{activeScenario.sat}</strong>
                    </div>
                    <div className="radar-kv">
                      <span>Threat Object</span>
                      <strong>{activeScenario.debris}</strong>
                    </div>
                    <div className="radar-kv">
                      <span>Miss Distance</span>
                      <strong style={{ color: activeScenario.color }}>{activeScenario.missKm.toFixed(2)} km</strong>
                    </div>
                    <div className="radar-kv">
                      <span>TCA Countdown</span>
                      <strong>{activeScenario.tca}</strong>
                    </div>
                    <div className="radar-kv" style={{ borderBottom: 0 }}>
                      <span>Closing Velocity</span>
                      <strong>{activeScenario.relVel}</strong>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── CHAPTER 04: EXPLAINABLE AI & ANTI-GRAVITY PHASING ───────────── */}
        <section id="ai-phasing" data-chapter="ai-phasing" className="story-chapter">
          <div className="xai-sim-card story-reveal">
            <div className="xai-sim-grid">
              <div>
                <div className="story-kicker">
                  <span className="story-kicker-dot" style={{ background: '#00e5a0', boxShadow: '0 0 10px #00e5a0' }} />
                  <span>004 // EXPLAINABLE AI MANEUVER ENGINE</span>
                </div>

                <h2 className="story-h2">
                  Anti-Gravity Phasing.
                  <br />
                  80% Less Fuel.
                </h2>

                <p className="story-lead">
                  Instead of burning massive propellant at the last second, AETHER&apos;s Explainable
                  AI simulates multiple future branches—scheduling micro transverse phasing burns
                  followed by automated slot recovery.
                </p>

                <div className="strategy-buttons" role="radiogroup" aria-label="Maneuver strategies">
                  {STRATEGIES.map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      className={`strategy-btn${strategyId === st.id ? ' is-active' : ''}`}
                      onClick={() => setStrategyId(st.id)}
                    >
                      <div>
                        <div style={{ fontWeight: 600, fontSize: 15 }}>{st.name}</div>
                        <div
                          style={{
                            fontFamily: 'JetBrains Mono, monospace',
                            fontSize: 10,
                            letterSpacing: '0.12em',
                            color: st.id === 'antigravity' ? '#00e5a0' : 'rgba(238,242,247,0.56)',
                            marginTop: 3,
                          }}
                        >
                          {st.badge}
                        </div>
                      </div>
                      <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 13 }}>
                        {st.dvCost}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="strategy-metrics-grid">
                  <div className="strategy-metric-box">
                    <span>ΔV Cost</span>
                    <strong style={{ color: '#20b4ff' }}>{activeStrategy.dvCost}</strong>
                  </div>
                  <div className="strategy-metric-box">
                    <span>Predicted Miss</span>
                    <strong style={{ color: '#00e5a0' }}>{activeStrategy.missDist}</strong>
                  </div>
                  <div className="strategy-metric-box">
                    <span>AI Opt Score</span>
                    <strong>{activeStrategy.score}</strong>
                  </div>
                </div>

                <div className="story-feature-card" style={{ marginBottom: 16 }}>
                  <h3>
                    Autonomous Decision Reasoning <span>{activeStrategy.name.toUpperCase()}</span>
                  </h3>
                  <p>{activeStrategy.summary}</p>
                </div>

                <div className="story-feature-card">
                  <h3>
                    Autonomous Burn Schedule <span>TSIOLKOVSKY OPTIMAL</span>
                  </h3>
                  <div className="burn-timeline-bar">
                    <div className="burn-phase evasion">EVASION BURN</div>
                    <div className="burn-phase cooldown">COOLDOWN DRIFT</div>
                    <div className="burn-phase recovery">SLOT RECOVERY</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── CHAPTER 05: STEP INTO MISSION CONTROL ─────────────────────── */}
        <section id="command" data-chapter="command" className="story-chapter chapter-finale">
          <div className="finale-inner story-reveal">
            <div className="story-kicker" style={{ justifyContent: 'center' }}>
              <span className="story-kicker-dot" />
              <span>005 // AETHER MISSION CONTROL</span>
            </div>

            <h2 className="story-h1" style={{ fontSize: 'clamp(42px, 6vw, 84px)' }}>
              Step Inside
              <br />
              Live Telemetry.
            </h2>

            <p className="story-lead">
              Explore the live Mercator ground track, inspect B-plane conjunction risk, compare
              multi-future simulations, and advance the orbital engine step by step.
            </p>

            <div className="hero-cta-row" style={{ justifyContent: 'center' }}>
              <button
                type="button"
                className="story-cta-pill"
                onClick={() => onLaunchDashboard?.('telemetry')}
              >
                <span className="story-cta-badge" aria-hidden="true">↗</span>
                <span>Open Live Dashboard</span>
              </button>
              <button
                type="button"
                className="story-ghost-pill"
                onClick={() => scrollToChapter('horizon')}
              >
                <span>Replay Story ↑</span>
              </button>
            </div>

            <div className="launch-portal-cards">
              <button
                type="button"
                className="launch-card"
                onClick={() => onLaunchDashboard?.('telemetry')}
              >
                <div>
                  <span className="launch-card-tag">01 · TELEMETRY &amp; MERCATOR</span>
                  <h3>Ground Track &amp; Bullseye</h3>
                  <p>
                    Real-time positions for 80+ satellites and 2,000+ debris objects with 90-minute
                    past trails and projected orbits.
                  </p>
                </div>
                <div className="launch-card-foot">
                  <span>OPEN TELEMETRY</span>
                  <span>↗</span>
                </div>
              </button>

              <button
                type="button"
                className="launch-card"
                onClick={() => onLaunchDashboard?.('xai')}
              >
                <div>
                  <span className="launch-card-tag">02 · EXPLAINABLE AI</span>
                  <h3>Conjunction AI Insight</h3>
                  <p>
                    Inspect Time of Closest Approach (TCA), before/after risk matrices, and
                    anti-gravity phasing optimization scores.
                  </p>
                </div>
                <div className="launch-card-foot">
                  <span>OPEN AI INSIGHTS</span>
                  <span>↗</span>
                </div>
              </button>

              <button
                type="button"
                className="launch-card"
                onClick={() => onLaunchDashboard?.('heatmap')}
              >
                <div>
                  <span className="launch-card-tag">03 · CONSTELLATION RISK</span>
                  <h3>Fleet Thermal Heatmap</h3>
                  <p>
                    Scan constellation-wide hotspot windows, cumulative ΔV expenditure, and active
                    maneuver timelines.
                  </p>
                </div>
                <div className="launch-card-foot">
                  <span>OPEN FLEET MAP</span>
                  <span>↗</span>
                </div>
              </button>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
