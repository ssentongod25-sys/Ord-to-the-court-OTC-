import React, { useState } from 'react';
import { BookOpen, CheckCircle2, Code2, Gamepad2, Trophy, X } from 'lucide-react';
import { TestCaseResult } from '../engine/__tests__/simTests';

interface NotesSidebarProps {
  open: boolean;
  onClose: () => void;
  qaResults: TestCaseResult[];
  onRerunQa: () => void;
}

type GuideSectionTab = 'encyclopedia' | 'controls' | 'progression' | 'polyglot' | 'qa';

const VOLLEYBALL_CHAPTERS: Array<{
  num: string;
  title: string;
  points: string[];
}> = [
  {
    num: '01',
    title: 'What Is Volleyball?',
    points: [
      'Volleyball is a team sport played by two teams separated by a taut net.',
      'Each team works to ground the ball inside the opponent’s court while defending their own floor.',
    ],
  },
  {
    num: '02',
    title: 'History of Volleyball',
    points: [
      'Invented in 1895 by William G. Morgan, a physical education instructor in Holyoke, Massachusetts, USA.',
      'Originally named Mintonette; later renamed Volleyball because players volley the ball back and forth across the net.',
      'Became an official Olympic sport at the 1964 Tokyo Olympic Games.',
    ],
  },
  {
    num: '03',
    title: 'Number of Players',
    points: [
      'Indoor Volleyball: 6 players on the court per team, plus bench substitutes and Libero.',
      'Beach Volleyball: 2 players per team on sand.',
    ],
  },
  {
    num: '04',
    title: 'Equipment Used in Volleyball',
    points: [
      '1. Spherical leather/synthetic Volleyball · 2. Taut Net & Antennas · 3. Side Posts · 4. 18m × 9m Marked Court.',
      '5. Numbered Team Sportswear · 6. Protective Knee Pads · 7. Non-marking Court Shoes · 8. Referee Whistle.',
    ],
  },
  {
    num: '05',
    title: 'Basic Rules of Volleyball',
    points: [
      '6 players per team on court; maximum of 3 team hits to return the ball (block contact does not count as a hit).',
      'Ball must be cleanly contacted — catching, holding, or throwing is illegal.',
      'Touching the net illegally during a playing action is a fault.',
      'Boundary lines are IN: any ball touching a sideline or endline counts as in-bounds.',
      'Rally scoring awards 1 point on every rally; winning serve from the opponent triggers a clockwise rotation.',
    ],
  },
  {
    num: '06',
    title: 'Six Core Skills',
    points: [
      'Serving: Putting the ball into play from behind the endline (Float, Topspin, Jump Power).',
      'Passing: Forearm platform reception of serves to the setter.',
      'Setting: Fingertip overhead second-touch distribution to attackers.',
      'Spiking: Driving the ball forcefully downward above the net.',
      'Blocking: Jumping at the net with raised hands to deflect or stuff an attack.',
      'Digging: Low defensive saves against hard-driven spikes.',
    ],
  },
  {
    num: '07',
    title: 'Six Player Positions & Roles',
    points: [
      'Setter (S): Orchestrates the offense and distributes sets.',
      'Outside Hitter (OH): Left-pin attacker and primary serve-receiver.',
      'Opposite Hitter (OPP): Right-pin power scorer and blocker against opponent OH.',
      'Middle Blocker (MB): Quick-tempo center attacker and anchor net blocker.',
      'Libero (L): Back-row defensive specialist wearing a high-contrast jersey.',
      'Defensive Specialist (DS): Back-court reception and digging sub.',
    ],
  },
  {
    num: '08',
    title: 'Volleyball Scoring System',
    points: [
      'Rally-point scoring: every rally awards one point.',
      'Sets 1–4 are played to 25 points (must win by at least 2 points, e.g. 25–20, 22–25, 26–24).',
      'Deciding 5th set is played to 15 points (must win by at least 2 points).',
      'Standard championship matches are Best of 5 sets (first to 3 sets).',
    ],
  },
  {
    num: '09',
    title: 'Benefits of Playing Volleyball',
    points: [
      '1. Physical fitness · 2. Teamwork · 3. Coordination & balance · 4. Communication skills.',
      '5. Discipline · 6. Agility & reaction speed · 7. Recreation & enjoyment · 8. Sportsmanship.',
    ],
  },
  {
    num: '10',
    title: 'Common Volleyball Faults',
    points: [
      'Four-Hit Violation: Exceeding 3 contacts without block exception.',
      'Double Contact / Catching: Hitting twice consecutively or holding the ball.',
      'Net Touch & Center-Line Interference: Illegal contact with net or crossing into opponent space.',
      'Service Foot Fault & Out-of-Rotation: Stepping onto endline before serve contact or breaking zone order.',
      'Illegal Back-Row / Libero Attack: Completing an above-net attack from inside the 3m front zone as a back-row player.',
    ],
  },
  {
    num: '11',
    title: 'Types of Volleyball & Playable Formats',
    points: [
      'Indoor Volleyball (Playable 6v6): 18m × 9m court, 6 zones, Libero auto-swap, block contact = 0 team hits.',
      'Beach Volleyball (Playable 2v2): Official 16m × 8m sand court at Golden Coast Beach Stadium, alternating servers, no Libero, block counts as 1st team contact.',
      'Sitting & Snow Volleyball: Paralympic seated indoor discipline and 3v3 winter competition.',
    ],
  },
];

export const NotesSidebar: React.FC<NotesSidebarProps> = ({
  open,
  onClose,
  qaResults,
  onRerunQa,
}) => {
  const [tab, setTab] = useState<GuideSectionTab>('encyclopedia');
  const [pyLoading, setPyLoading] = useState(false);
  const [pyResult, setPyResult] = useState<{
    runtime: string;
    trajectoryRk4: {
      landingX: number;
      flightTimeSec: number;
      netClearanceMeters: number;
      inBounds: boolean;
      impactSpeedKmh: number;
    };
    monteCarloForecast: {
      trials: number;
      homeWinProbabilityPct: number;
      awayWinProbabilityPct: number;
      straightSetsSweepPct: number;
      decidingSetLikelihoodPct: number;
    };
  } | null>(null);
  const [pyError, setPyError] = useState<string | null>(null);

  const runLivePythonEngine = async () => {
    setPyLoading(true);
    setPyError(null);
    try {
      const resp = await fetch('/api/polyglot/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          homeOvr: 94,
          awayOvr: 93,
          serveSpeedKmh: 108,
          launchAngleDeg: 6.8,
          topspinRadSec: 32,
        }),
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = await resp.json();
      setPyResult(data);
    } catch (e) {
      setPyError(e instanceof Error ? e.message : 'Python engine call failed');
    } finally {
      setPyLoading(false);
    }
  };

  if (!open) return null;

  const passedCount = qaResults.filter((r) => r.passed).length;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60">
      <aside className="w-full max-w-md h-full bg-[#091222] border-l border-sky-500/20 flex flex-col shadow-2xl text-slate-100">
        {/* Sidebar Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 bg-[#060C18]">
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-4 h-4 text-sky-400 shrink-0" />
            <h2 className="text-xl font-display font-bold tracking-wide text-white">
              Volleyball Notes & Reference
            </h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Close Notes Sidebar"
            className="p-1.5 text-slate-400 hover:text-white rounded-md hover:bg-white/10 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sidebar Section Tabs */}
        <div className="flex items-center gap-1 p-2 bg-[#060C18] border-b border-white/10 overflow-x-auto">
          {(
            [
              ['encyclopedia', 'Rules 1–11'],
              ['controls', 'Controls'],
              ['progression', 'Ranks & XP'],
              ['polyglot', 'Polyglot'],
              ['qa', `QA (${passedCount}/${qaResults.length})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`px-2.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                tab === key
                  ? 'bg-sky-500 text-slate-950 font-semibold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {tab === 'encyclopedia' && (
            <div className="space-y-4">
              {VOLLEYBALL_CHAPTERS.map((ch) => (
                <div key={ch.num} className="pb-4 border-b border-white/10 last:border-b-0 space-y-1.5">
                  <div className="text-sm font-display font-bold text-sky-300">
                    {ch.num}. {ch.title}
                  </div>
                  {ch.points.map((pt, idx) => (
                    <p key={idx} className="text-xs text-slate-300 leading-relaxed">
                      {pt}
                    </p>
                  ))}
                </div>
              ))}
            </div>
          )}

          {tab === 'controls' && (
            <div className="space-y-5 text-xs">
              <div className="space-y-2 pb-4 border-b border-white/10">
                <div className="flex items-center gap-2 text-sm font-display font-bold text-sky-300">
                  <Gamepad2 className="w-4 h-4" />
                  <span>PC Keyboard & Gamepad (Remappable in Settings)</span>
                </div>
                <div className="space-y-1.5 text-slate-300 font-mono-tabular">
                  <div className="flex justify-between">
                    <span>Move / Aim Reticle</span>
                    <span className="text-white">WASD / Left Stick</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Forearm Pass / Float Serve</span>
                    <span className="text-white">J (Remappable) / Cross (A)</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Overhead Set / Tip / Roll Shot</span>
                    <span className="text-white">K (Remappable) / Circle (B)</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Jump / Block / Toss Serve</span>
                    <span className="text-white">Space (Remappable) / Triangle</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Power Spike / Cut Shot</span>
                    <span className="text-white">L (Remappable) / Square (X)</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Sprint / Pancake Dive</span>
                    <span className="text-white">Shift + Pass</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Switch Athlete / Cameras</span>
                    <span className="text-white">Q (Remappable) / 1–4</span>
                  </div>
                  <div className="flex justify-between">
                    <span>3D Physics Debug Overlay</span>
                    <span className="text-white">F3 / HUD Arc Button</span>
                  </div>
                </div>
              </div>

              <div className="space-y-2 pb-4 border-b border-white/10">
                <div className="text-sm font-display font-bold text-sky-300">
                  Mobile Touch Ergonomics
                </div>
                <p className="text-slate-300 leading-relaxed">
                  Continuous 360° analog virtual joystick · Directional swipe-to-aim on the Spike button for sharp cross-court cut shots or deep corners · Configurable Left-Handed Layout, Compact/Normal/Large button scale, Assist Level (Assisted, Semi, Manual), and Haptics in Settings.
                </p>
              </div>

              <div className="space-y-2 pb-4 border-b border-white/10">
                <div className="text-sm font-display font-bold text-sky-300">
                  Player 2 Shared-Screen Controls
                </div>
                <p className="text-slate-300 leading-relaxed">
                  Move with Arrow Keys · Pass: I · Set/Tip: O · Spike: P · Jump/Block: Enter · Switch: U.
                </p>
              </div>

              <div className="space-y-2">
                <div className="text-sm font-display font-bold text-sky-300">
                  Jump-Serve Timing & Physics Tuning
                </div>
                <p className="text-slate-300 leading-relaxed">
                  Press Space behind the endline to toss high, then strike L inside the gold meter zone (56%–80%) for maximum topspin dip. Press F3 (or Pause) during any match to inspect live 240Hz trajectory curves, velocity vectors, spin telemetry, and physics tuning sliders.
                </p>
              </div>
            </div>
          )}

          {tab === 'progression' && (
            <div className="space-y-5 text-xs">
              <div className="space-y-2 pb-4 border-b border-white/10">
                <div className="flex items-center gap-2 text-sm font-display font-bold text-sky-300">
                  <Trophy className="w-4 h-4" />
                  <span>Account Levels 1–100</span>
                </div>
                <div className="space-y-1 text-slate-300 font-mono-tabular">
                  <div>1–5 Beginner · 6–10 Rookie · 11–20 Amateur</div>
                  <div>21–30 Rising Star · 31–40 Semi-Professional</div>
                  <div>41–50 Professional · 51–60 Elite Player</div>
                  <div>61–70 Superstar · 71–80 World Class</div>
                  <div>81–90 Legend · 91–99 All-Time Great · 100 Icon</div>
                </div>
              </div>

              <div className="space-y-2 pb-4 border-b border-white/10">
                <div className="text-sm font-display font-bold text-sky-300">
                  11 Career Reputation Ranks & Team Chemistry
                </div>
                <p className="text-slate-300 leading-relaxed">
                  School Prospect → Local Talent → Regional Prospect → National Prospect → National Star → Club Professional → League Star → International Prospect → International Star → World Elite → Legendary Champion. Winning matches and completing team drills builds Team Chemistry (up to 99%), sharpening setter tempo and defensive seam coverage.
                </p>
              </div>

              <div className="space-y-2 pb-4 border-b border-white/10">
                <div className="text-sm font-display font-bold text-sky-300">
                  5 Competition Tiers & 8 Online Divisions
                </div>
                <p className="text-slate-300 leading-relaxed">
                  Offline Tiers: Tier 1 School & Community through Tier 5 International Elite across League, Knockout, Group Stage, Best-of-Series, and Custom formats.
                </p>
                <p className="text-slate-300 leading-relaxed">
                  Online Ranked Elo (K=32): Bronze (III–I) → Silver → Gold → Platinum → Diamond → Master → Grandmaster → World Champion.
                </p>
              </div>
            </div>
          )}

          {tab === 'polyglot' && (
            <div className="space-y-4 text-xs">
              <div className="p-3.5 bg-[#0E1B33] border border-sky-400/25 rounded-lg space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 font-display font-bold text-sm text-sky-300">
                    <Code2 className="w-4 h-4" />
                    <span>Live Python 3.10 RK4 & Monte Carlo</span>
                  </div>
                  <button
                    onClick={runLivePythonEngine}
                    disabled={pyLoading}
                    className="px-3 py-1 bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold rounded transition-colors whitespace-nowrap shrink-0"
                  >
                    {pyLoading ? 'Running…' : 'Execute Python'}
                  </button>
                </div>

                {pyError && <div className="text-rose-400">{pyError}</div>}

                {pyResult && (
                  <div className="space-y-1.5 pt-2 border-t border-white/10 font-mono-tabular text-slate-200">
                    <div className="text-emerald-400 font-semibold">
                      Verified Runtime: {pyResult.runtime}
                    </div>
                    <div>
                      108 km/h Jump Serve → Lands X = +{pyResult.trajectoryRk4.landingX}m (
                      {pyResult.trajectoryRk4.inBounds ? 'IN' : 'OUT'}) · Net Clearance +
                      {pyResult.trajectoryRk4.netClearanceMeters}m
                    </div>
                    <div>
                      {pyResult.monteCarloForecast.trials} Match Sims: Home{' '}
                      {pyResult.monteCarloForecast.homeWinProbabilityPct}% vs Away{' '}
                      {pyResult.monteCarloForecast.awayWinProbabilityPct}% · Set 5 Odds{' '}
                      {pyResult.monteCarloForecast.decidingSetLikelihoodPct}%
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-2.5">
                {[
                  {
                    lang: 'C# 11 · Unity 6 LTS Simulation Suite',
                    path: '/unity_project/OrdToTheCourt_OTC/Assets/Scripts/',
                    desc: 'VolleyRulesEngine, VolleyBallPhysicsSolver (240Hz + Gizmos), VolleyCrossPlatformInput, VolleyAnimatorIKController & VolleyTacticalTeamAI.',
                  },
                  {
                    lang: 'C++20 · Unreal Engine 5.4 Modules',
                    path: '/unreal_project/OrdToTheCourt_OTC/Source/OTC/',
                    desc: 'AVolleyCharacter, UVolleyAnimInstance, UVolleyCharacterPresetAsset, AVolleyBallActor & UVolleyProgressionSubsystem.',
                  },
                  {
                    lang: 'ANSI C11 · Aerodynamics Kernel',
                    path: '/native_engines/c_physics/volley_physics.c',
                    desc: 'SIMD-friendly quadratic drag, Magnus spin lift, net tape deflection & antenna space checks.',
                  },
                  {
                    lang: 'C# 11 · Standalone Two-Bone IK Solver',
                    path: '/native_engines/csharp_ik/VolleyProceduralIK.cs',
                    desc: 'Law-of-cosines elbow/shoulder spike alignment & jump takeoff apex timing solver.',
                  },
                  {
                    lang: 'Java 17 · Ranked Elo Matchmaker',
                    path: '/native_engines/java_matchmaker/VolleyMatchmakingEngine.java',
                    desc: 'Thread-safe Elo queue windowing, 8 Ranked Divisions & anti-farming 100-level XP validation.',
                  },
                  {
                    lang: 'Python 3.10 · Trajectory & Analytics',
                    path: '/native_engines/python_analytics/volley_engine.py',
                    desc: 'Live server-executed 4th-Order Runge-Kutta ball flight integrator & Monte Carlo match predictor.',
                  },
                  {
                    lang: 'GLSL + TypeScript · Live WebGL2 Engine',
                    path: '/src/rendering/AthleteBuilder.ts & /src/engine/VolleySim.ts',
                    desc: 'Interactive 3D Indoor 6v6 & Beach 2v2 simulation, LOD0–LOD2 sculpted athletes, Two-Bone Hand IK & WebSocket multiplayer.',
                  },
                ].map((m) => (
                  <div key={m.lang} className="pb-2.5 border-b border-white/10 space-y-0.5">
                    <div className="font-semibold text-white">{m.lang}</div>
                    <div className="text-[11px] text-sky-300 font-mono-tabular">{m.path}</div>
                    <div className="text-slate-400">{m.desc}</div>
                  </div>
                ))}
              </div>

              <div className="pt-1 text-slate-400 leading-relaxed">
                Architecture Note: Inside the browser preview, the live 3D simulation runs natively on Three.js WebGL2, TypeScript, Express WebSockets, and Python 3.10. Native Unity 6 LTS C# and Unreal Engine 5.4 C++20 source trees are structured on disk for direct compilation inside Unity Editor 6000.0+ or UE 5.4+.
              </div>
            </div>
          )}

          {tab === 'qa' && (
            <div className="space-y-4 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-display font-bold text-sm text-sky-300">
                  Engine Verification ({passedCount}/{qaResults.length} Passing)
                </span>
                <button
                  onClick={onRerunQa}
                  className="px-3 py-1 bg-sky-500 text-slate-950 font-semibold rounded hover:bg-sky-400 transition-colors whitespace-nowrap shrink-0"
                >
                  Re-Run Tests
                </button>
              </div>

              <div className="space-y-2.5">
                {qaResults.map((res) => (
                  <div key={res.name} className="pb-2.5 border-b border-white/10">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-white">{res.name}</span>
                      <span
                        className={`inline-flex items-center gap-1 font-mono-tabular font-semibold shrink-0 ${
                          res.passed ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {res.passed ? 'PASS' : 'FAIL'}
                      </span>
                    </div>
                    <div className="text-slate-400 mt-0.5 font-mono-tabular">{res.details}</div>
                  </div>
                ))}
              </div>

              <div className="pt-2 text-slate-400 leading-relaxed">
                Native Unity 6 LTS C# scripts (/unity_project/OrdToTheCourt_OTC) and UE5.4 C++ modules (/unreal_project/OrdToTheCourt_OTC) mirror the verified rules, 240Hz aerodynamics, Two-Bone Hand IK, and Adaptive Coach suites above.
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
};
