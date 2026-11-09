import {
  CompetitionPathwayTier,
  DevelopmentTierId,
  DrillId,
  PlayerRole,
} from './Types';

// ============================================================================
// PILLAR 1: COMPLETE TECHNICAL SKILL DEVELOPMENT (7 CORE SKILLS + 5 SERVES)
// ============================================================================

export interface ServeSubtypeSpec {
  id: 'underhand' | 'overhand' | 'standing_float' | 'jump_float' | 'jump_topspin';
  name: string;
  recommendedTier: DevelopmentTierId;
  targetSpeedKmh: string;
  spinProfile: string;
  tossHeightM: string;
  biomechanicalSequence: string[];
  keyCue: string;
}

export interface ProgressiveDrillSpec {
  id: string;
  name: string;
  level: DevelopmentTierId;
  playersRequired: string;
  workRestPrescription: string;
  setupAndExecution: string;
  coachingCue: string;
  measurableTarget: string;
  linked3DDrillId: DrillId;
}

export interface MistakeCorrectionPair {
  mistake: string;
  biomechanicalCause: string;
  correctionMethod: string;
}

export interface TechnicalSkillModule {
  id: string;
  title: string;
  subtitle: string;
  linked3DDrillId: DrillId;
  biomechanicalPhases: Array<{ phase: string; mechanics: string }>;
  serveSubtypes?: ServeSubtypeSpec[];
  drills: ProgressiveDrillSpec[];
  commonMistakes: MistakeCorrectionPair[];
  assessmentMethod: string;
  tierBenchmarks: Record<DevelopmentTierId, string>;
}

export const TECHNICAL_SKILLS_PROGRAMME: TechnicalSkillModule[] = [
  {
    id: 'tech_serving',
    title: '1. Serving: Underhand, Overhand, Float, Jump Float & Jump Power',
    subtitle: 'Complete 5-serve progression from foundational mechanics to aerodynamic knuckleball float and 115 km/h topspin.',
    linked3DDrillId: 'serve_targets',
    biomechanicalPhases: [
      {
        phase: '1. Pre-Routine & Seam Alignment',
        mechanics: '8-second post-whistle routine: exhale, align hitting shoulder with target seam (Z1–Z6 or Z5–Z6), establish 60% rear-foot load.',
      },
      {
        phase: '2. Repeatable Toss Geometry',
        mechanics: 'Lift smoothly from shoulder 35–45cm ahead of hitting shoulder so forward weight transfer places palm directly behind ball center.',
      },
      {
        phase: '3. Kinetic Chain & Contact Vector',
        mechanics: 'Lead-foot step -> pelvis rotation -> high elbow (>95°) -> rigid-wrist center punch (Float) or full pronated topspin whip (Jump Power).',
      },
    ],
    serveSubtypes: [
      {
        id: 'underhand',
        name: '1. Underhand Foundation Serve',
        recommendedTier: 'BEGINNER',
        targetSpeedKmh: '38–48 km/h',
        spinProfile: 'Gentle forward roll (<2 rev/s)',
        tossHeightM: '0cm toss — hold at waist level',
        biomechanicalSequence: [
          'Staggered stance (non-hitting foot forward), knees flexed 25°.',
          'Hold ball on non-hitting palm directly in front of swinging hip.',
          'Pendulum shoulder swing; strike bottom-back hemisphere with heel of open tense hand or closed fist.',
        ],
        keyCue: 'Step straight at target and swing through — never toss an underhand serve up in the air.',
      },
      {
        id: 'overhand',
        name: '2. Standing Overhand Control Serve',
        recommendedTier: 'BEGINNER',
        targetSpeedKmh: '52–66 km/h',
        spinProfile: 'Controlled topspin (4–6 rev/s) for reliable drop inside 9m',
        tossHeightM: '0.7m – 0.9m above contact reach',
        biomechanicalSequence: [
          'Lift ball 40cm ahead of hitting toe with non-dominant hand.',
          'Take crisp 35cm transfer step with lead foot while drawing hitting elbow high.',
          'Contact high and wrap open palm over top-back quadrant so Magnus force pulls ball inside baseline.',
        ],
        keyCue: 'If left untouched, a perfect standing toss lands 30cm ahead of your lead toe.',
      },
      {
        id: 'standing_float',
        name: '3. Standing Tactical Float Serve',
        recommendedTier: 'INTERMEDIATE',
        targetSpeedKmh: '56–68 km/h (Reynolds boundary turbulence)',
        spinProfile: '< 0.5 rev/s (Spinless knuckle effect)',
        tossHeightM: '0.45m – 0.60m minimal spinless lift',
        biomechanicalSequence: [
          'Two-hand or single-shelf zero-spin lift strictly in line with hitting shoulder.',
          'Lock wrist rigid like a wooden paddle; strike dead-center behind the air valve.',
          'Punch 15cm toward target seam and freeze follow-through.',
        ],
        keyCue: 'Pop the center of the ball and freeze your palm facing the passer’s shoulder.',
      },
      {
        id: 'jump_float',
        name: '4. Jump Float Serve',
        recommendedTier: 'INTERMEDIATE',
        targetSpeedKmh: '62–76 km/h (Flatter net trajectory)',
        spinProfile: '< 0.5 rev/s from elevated 2.75m+ contact point',
        tossHeightM: '0.8m two-hand step-hop lift into the court',
        biomechanicalSequence: [
          '3-step rhythm (Left-Right-Left) holding ball in both hands until the penultimate step.',
          'Push spinless two-hand toss slightly forward, jump off two feet behind baseline, and strike dead-center at peak.',
          'Land balanced inside court and sprint immediately to defensive base.',
        ],
        keyCue: 'Quiet two-hand toss, flat trajectory skimming 15cm over the net tape into Z5–Z6.',
      },
      {
        id: 'jump_topspin',
        name: '5. Jump Power Topspin Serve',
        recommendedTier: 'ADVANCED',
        targetSpeedKmh: '96–122 km/h',
        spinProfile: '9–14 rev/s heavy downward Magnus topspin',
        tossHeightM: '3.2m – 4.2m leading topspin toss into court',
        biomechanicalSequence: [
          'Start 3.8m–4.5m behind endline; high 1-hand forward-spinning toss landing 60cm inside court.',
          'Explosive 4-step spike approach (R-L-R-L) taking off strictly behind the 9m baseline.',
          'Contact at max spike reach with violent wrist snap + thumb-down cut into seam.',
        ],
        keyCue: 'Chase the toss forward in the air — never stall underneath it.',
      },
    ],
    drills: [
      {
        id: 'srv_d1',
        name: 'Toss-Ring Calibration & Deep-Half Gate',
        level: 'BEGINNER',
        playersRequired: '1–6 servers',
        workRestPrescription: '3 sets × 12 serves (60s rest)',
        setupAndExecution: 'Place target ring 35cm ahead of lead foot. Perform 4 toss-drop checks (must hit ring), then 8 standing overhand serves into deep 6m–9m court.',
        coachingCue: 'Fix the toss before fixing the arm swing.',
        measurableTarget: '≥ 9/12 legal serves into deep court strip.',
        linked3DDrillId: 'serve_targets',
      },
      {
        id: 'srv_d2',
        name: 'Jump-Float Seam Sniper (Z1–Z6 & Z5–Z6)',
        level: 'INTERMEDIATE',
        playersRequired: '2 servers + 3 receivers',
        workRestPrescription: '4 sets × 10 serves under 8s whistle',
        setupAndExecution: 'Alternate standing float and jump float into the 1.5m seam corridor between receivers, forcing footwork + midline conflict.',
        coachingCue: 'Rigid wrist, zero spin — make the panel logo stay readable in flight.',
        measurableTarget: '≥ 82% in-seam accuracy; hold passers ≤ 1.95 FIVB rating.',
        linked3DDrillId: 'serve_targets',
      },
      {
        id: 'srv_d3',
        name: '165 BPM Match-Heart-Rate Jump Power & Hybrid Disguise',
        level: 'ADVANCED',
        playersRequired: 'Full 6-server rotation',
        workRestPrescription: '5 rounds × (3 max block jumps + sprint + 8s Jump Serve)',
        setupAndExecution: 'Perform 3 max block jumps at net, sprint to endline, execute 1 max Jump Topspin to Z5 followed next round by a disguised short Z4 drop.',
        coachingCue: '2-second nasal exhale before toss to steady fine motor control at high BPM.',
        measurableTarget: '≥ 88% legal serves with ≥ 1.4 Ace:Error ratio under match fatigue.',
        linked3DDrillId: 'serve_targets',
      },
    ],
    commonMistakes: [
      {
        mistake: 'Float serve sails 1.5m past the baseline',
        biomechanicalCause: 'Toss behind hitting shoulder forces an upward palm angle.',
        correctionMethod: 'Move toss 20cm forward into court and keep chest stacked over lead knee.',
      },
      {
        mistake: 'Unwanted sidespin/topspin on Float serves',
        biomechanicalCause: 'Loose wrist snapping at impact instead of rigid paddle punch.',
        correctionMethod: 'Wall-pop drill from 3m: punch ball so valve mark does not rotate.',
      },
    ],
    assessmentMethod: '20-Serve Multi-Zone Whistle Audit (5×Z1, 5×Z5, 5×Seam, 5×Short Z4) tracking Target-Zone % and Ace:Error ratio.',
    tierBenchmarks: {
      BEGINNER: '76%+ legal standing overhand serves into left/right halves.',
      INTERMEDIATE: '85%+ standing/jump float into 6 FIVB zones; ≥ 1.1 Ace:Error.',
      ADVANCED: '92%+ jump float OR ≥ 98 km/h jump topspin with ≥ 1.5 Ace:Error.',
    },
  },
  {
    id: 'tech_passing',
    title: '2. Passing: Forearm Passing, Serve Reception & Ball Control',
    subtitle: 'Pre-contact split-step, quiet angled forearm platform, overhead float reception, and FIVB 3.00 precision.',
    linked3DDrillId: 'serve_receive',
    biomechanicalPhases: [
      {
        phase: '1. Split-Step Unweighting (-100ms)',
        mechanics: 'Hop-settle onto balls of feet just before server contacts ball to activate ankle stretch reflex.',
      },
      {
        phase: '2. Early Trajectory Read & Footwork First',
        mechanics: 'Shuffle or jab-crossover in first 0.3s to get behind the ball or align it cleanly on outside hip channel.',
      },
      {
        phase: '3. Scapular Shrug & Angled Platform Freeze',
        mechanics: 'Thumbs parallel pointing down, elbows locked straight, drop target-side shoulder to face Z2.5 setter spot — zero upward arm swing.',
      },
    ],
    drills: [
      {
        id: 'pas_d1',
        name: 'Shuffle-Plant-Freeze Forearm Calibration',
        level: 'BEGINNER',
        playersRequired: 'Pairs + Setter target hoop',
        workRestPrescription: '4 sets × 12 lateral feeds',
        setupAndExecution: 'Shuffle 2.5m left/right, plant balanced base BEFORE contact, rebound ball into 2m setter hoop, hold platform frozen 1s.',
        coachingCue: 'Move feet fast, hold arms quiet — tilt your backboard to the setter.',
        measurableTarget: '≥ 9/12 passes inside 2m target circle (≥ 1.75 FIVB scale).',
        linked3DDrillId: 'serve_receive',
      },
      {
        id: 'pas_d2',
        name: '3-Passer Seam Ownership & Overhead Float Clinic',
        level: 'INTERMEDIATE',
        playersRequired: '3 receivers + 2 jump-float servers',
        workRestPrescription: '4 rotations × 15 live serves',
        setupAndExecution: 'Enforce left-shoulder seam ownership and firm open-hand overhead finger passing on chest-high float balls.',
        coachingCue: 'Call "MINE!" before ball crosses net; zero hesitation between forearm and overhead.',
        measurableTarget: 'Team FIVB Pass Rating ≥ 2.10 / 3.00 across 15 serves.',
        linked3DDrillId: 'serve_receive',
      },
      {
        id: 'pas_d3',
        name: '105 km/h Jump-Spin Absorption & 2-Passer Seam Expansion',
        level: 'ADVANCED',
        playersRequired: '2–3 All-Round passers + heavy jump servers',
        workRestPrescription: '3 blocks × 18 live mixed serves',
        setupAndExecution: 'Absorb 100+ km/h topspin by subtle 8cm shoulder/elbow cushioning while maintaining pinpoint Z2.5 apex.',
        coachingCue: 'Faster serve = softer quiet cushion; slower short float = subtle leg press.',
        measurableTarget: 'Individual FIVB Pass Rating ≥ 2.38 / 3.00; < 4% direct error rate.',
        linked3DDrillId: 'serve_receive',
      },
    ],
    commonMistakes: [
      {
        mistake: 'Swinging arms upward and overpassing onto opponent net',
        biomechanicalCause: 'Running with hands already clasped and lifting from shoulder.',
        correctionMethod: 'Sprint with arms free; join thumbs in final 0.2s and keep thumbs pointed down.',
      },
      {
        mistake: 'Shanking side-spin/float serves toward sideline',
        biomechanicalCause: 'Failing to drop inside shoulder to angle platform back to court center.',
        correctionMethod: 'Cue: "Outside shoulder higher than inside shoulder on every sideline ball."',
      },
    ],
    assessmentMethod: '30-Ball Live Serve-Receive Trial (10×Z5, 10×Z6, 10×Z1) graded on official 0–3 FIVB 3.00 scale.',
    tierBenchmarks: {
      BEGINNER: '≥ 1.75 / 3.00 pass rating vs standing serves.',
      INTERMEDIATE: '≥ 2.10 / 3.00 pass rating vs jump-float + clean overhead receive.',
      ADVANCED: '≥ 2.40 / 3.00 pass rating vs 105 km/h jump-spin & hybrid float.',
    },
  },
  {
    id: 'tech_setting',
    title: '3. Setting: Overhead Setting, Back Setting & Advanced Distribution',
    subtitle: 'High-forehead window, unreadable back-set mechanics, multi-tempo timing, and universal out-of-system setting.',
    linked3DDrillId: 'setter_precision',
    biomechanicalPhases: [
      {
        phase: '1. Right-Left Plant Squared to Zone 4',
        mechanics: 'Beat the pass with fast feet, plant Right-Left facing left antenna so front-set and back-set share identical pre-contact body posture.',
      },
      {
        phase: '2. Contoured 10-Pad Window Above Hairline',
        mechanics: 'Pre-shape hands 15cm above forehead; thumbs point at eyebrows, wrists cocked back (dorsiflexed) to absorb and spring.',
      },
      {
        phase: '3. Front, Back & Jump-Set Tempo Release',
        mechanics: 'Extend wrists symmetrically toward Z4 (Front) or flick thumbs upward-back without early spinal arch (Back-Set).',
      },
    ],
    drills: [
      {
        id: 'set_d1',
        name: 'Forehead Window & Front/Back Pin Accuracy',
        level: 'BEGINNER',
        playersRequired: 'Setter + passer + pin hoops',
        workRestPrescription: '4 sets × 15 reps (9 Front Z4, 6 Back Z2)',
        setupAndExecution: 'Sprint from Z1 base, plant Right-Left facing Z4, deliver silent spinless sets landing 0.8m inside left and right antennas.',
        coachingCue: 'Same high forehead contact point whether pushing forward or flicking behind.',
        measurableTarget: '≥ 78% accuracy into 1.2m pin window; 0 double-contact faults.',
        linked3DDrillId: 'setter_precision',
      },
      {
        id: 'set_d2',
        name: 'Neutral Jump-Setting + 51 Quick & Back-Set Disguise',
        level: 'INTERMEDIATE',
        playersRequired: 'Setter + MB + OPP + opposing read blocker',
        workRestPrescription: '4 sets × 12 jump-sets',
        setupAndExecution: 'Jump-set every ≥ 2.0 pass; read opposing MB’s lean in peripheral vision and deliver opposite (51 quick, Go, or Back-set).',
        coachingCue: 'Hold vertical neutral torso in mid-air — zero hip twist or early head tilt.',
        measurableTarget: '≥ 85% accurate tempo delivery + ≥ 60% single-block isolation.',
        linked3DDrillId: 'setter_precision',
      },
      {
        id: 'set_d3',
        name: 'All-Round Out-of-System 6m Bump & Behind-3m Hand Set',
        level: 'ADVANCED',
        playersRequired: 'All 6 roles rotating as secondary setter',
        workRestPrescription: '3 rounds × 15 off-net dug balls',
        setupAndExecution: 'Setter takes 1st dig; any All-Round teammate plants and delivers pinpoint 5m-high set to Z4, Z2, or Pipe (respecting Libero 3m rule).',
        coachingCue: 'Leave 1.1m off the net and 1.0m inside antenna so your hitter has full cross & line angles.',
        measurableTarget: '≥ 90% playable tempo accuracy across both primary and emergency sets.',
        linked3DDrillId: 'setter_precision',
      },
    ],
    commonMistakes: [
      {
        mistake: 'Arching lower back early and telegraphing every back-set',
        biomechanicalCause: 'Letting contact drop to nose level instead of high above hairline.',
        correctionMethod: 'Contact high above forehead and generate back-set distance via wrist/thumb snap.',
      },
      {
        mistake: 'Audible slap or spinning double-contact fault',
        biomechanicalCause: 'Flat stiff palms or asymmetric left/right hand contact while drifting.',
        correctionMethod: 'Plant Right-Left before touch and cushion with thumb-index-middle tripod.',
      },
    ],
    assessmentMethod: '24-Ball Multi-Tempo Distribution Audit (8×Go Z4, 8×Quick Z3, 8×Back Z2 + 10 Out-of-System 6m Sets).',
    tierBenchmarks: {
      BEGINNER: '75%+ accurate high front/back sets; zero double-contact faults.',
      INTERMEDIATE: '84%+ accuracy across Quick, Hut, and Back-set via jump-set.',
      ADVANCED: '92%+ international tempo precision + elite out-of-system secondary setting.',
    },
  },
  {
    id: 'tech_spiking',
    title: '4. Attacking: Spiking, Cross-Court, Line Shots, Tips & Tooling',
    subtitle: 'Explosive 4-step approach, hip-shoulder torque, sharp cross vs line wrist vectoring, and controlled off-speed shots.',
    linked3DDrillId: 'spike_timing',
    biomechanicalPhases: [
      {
        phase: '1. Slow-to-Fast 4-Step Approach (R-L-R-L)',
        mechanics: 'Steps 1–2 read set trajectory; Step 3 (penultimate) drives long and low with full double-arm backswing; Step 4 turns 35° inward to brake into vertical lift.',
      },
      {
        phase: '2. Mid-Air Hip-Shoulder Torque',
        mechanics: 'Open hips/chest 40° toward setter, draw elbow high behind ear, then fire core-to-shoulder whip.',
      },
      {
        phase: '3. Full Shot Arsenal (Cross, Line, Tip, Roll, Wipe)',
        mechanics: 'Thumb-down snap for sharp Z4-to-Z4 cross; thumb-up outside wrap for down-the-line Z1; late decelerated high-reach finger pad placement into Z4/donut for disguised Tip.',
      },
    ],
    drills: [
      {
        id: 'spk_d1',
        name: '4-Step Approach Rhythm & Cross-vs-Line Cone Targeting',
        level: 'BEGINNER',
        playersRequired: 'Hitters + Setter + corner mats',
        workRestPrescription: '4 sets × 10 swings (5 Cross Z5, 5 Line Z1)',
        setupAndExecution: 'Approach from outside court, keep ball 25cm ahead of hitting shoulder, hit 5 cross-court via body angle and 5 down-the-line via wrist rotation.',
        coachingCue: 'Approach cross-court, then either swing with body (Cross) or turn thumb up down-the-line (Line).',
        measurableTarget: '≥ 8/10 in-bounds topspin hits hitting called corner mat.',
        linked3DDrillId: 'spike_timing',
      },
      {
        id: 'spk_d2',
        name: 'Live Double-Block Read: Seam Split, Line Shot & Disguised Tip',
        level: 'INTERMEDIATE',
        playersRequired: 'Hitters + Setter + 2 Blockers + Libero',
        workRestPrescription: '4 sets × 8 live attacks',
        setupAndExecution: 'Blockers flash Line-Closed or Cross-Closed late; hitter uses peripheral vision to blast open alley or place high-elbow disguised tip behind block.',
        coachingCue: 'Never drop your elbow early on a tip — show 100% power swing posture until final 80ms.',
        measurableTarget: '≥ .250 hitting efficiency against live 2-person block.',
        linked3DDrillId: 'spike_timing',
      },
      {
        id: 'spk_d3',
        name: 'Triple-Block High-Hands Tooling, Recycle & Back-Row Pipe/D-Ball',
        level: 'ADVANCED',
        playersRequired: '6v6 Pro Scrimmage Unit',
        workRestPrescription: '3 sets × 12 mixed front/back-row swings',
        setupAndExecution: 'Alternate out-of-system pin swings against triple block (must tool high outside fingers or recycle) with back-row Z6 Pipe and Z1 D-ball.',
        coachingCue: 'When trapped, aim at the top 8cm of the outside blocker’s pinky — never swing low into the chest.',
        measurableTarget: '≥ .320 hitting efficiency; ≤ 7% stuffed/unforced error rate.',
        linked3DDrillId: 'spike_timing',
      },
    ],
    commonMistakes: [
      {
        mistake: 'Contacting ball behind the head (causes net errors, long outs & shoulder pain)',
        biomechanicalCause: 'Starting approach too early before reading set speed.',
        correctionMethod: 'Wait outside sideline ("slow-to-fast") so ball stays 25cm in front of hitting shoulder.',
      },
      {
        mistake: 'Telegraphing tips by dropping elbow to ribs',
        biomechanicalCause: 'Abandoning arm-swing preparation early.',
        correctionMethod: 'Reach to maximum vertical spike height and redirect with stiff high fingertips.',
      },
    ],
    assessmentMethod: '25-Swing Live Block Efficiency Trial computing Hitting Efficiency = (Kills - Errors) / Attempts and Shot-Call Accuracy.',
    tierBenchmarks: {
      BEGINNER: 'Clean 4-step footwork + ≥ .155 hitting efficiency.',
      INTERMEDIATE: 'Line, Cross & Disguised Tip command + ≥ .250 hitting efficiency.',
      ADVANCED: 'Front/Back-row (Pipe/D) + High-Hands Tooling at ≥ .320 efficiency.',
    },
  },
  {
    id: 'tech_blocking',
    title: '5. Blocking: Single Blocking, Double Blocking & Defensive Coordination',
    subtitle: 'Disciplined Ball-Setter-Hitter read, zero-seam double block closure, over-tape penetration, and backcourt funneling.',
    linked3DDrillId: 'net_blocking',
    biomechanicalPhases: [
      {
        phase: '1. Single Block Channeling',
        mechanics: 'When 1-on-1 against a fast set, line up nose on hitter’s hitting shoulder to take away their favorite power cross and funnel line to your waiting digger.',
      },
      {
        phase: '2. Double Block Zero-Seam Closure',
        mechanics: 'Pin blocker sets exact antenna/line reference; Middle uses 3-step crossover or swing-block to seal hip-to-hip with <8cm hand gap.',
      },
      {
        phase: '3. Over-Tape Penetration & Block-Defense Coordination',
        mechanics: 'Press rigid hands 45° across net immediately; communicate pre-serve ("Line Closed" or "Cross Closed") so 3 backcourt diggers sit outside your shadow.',
      },
    ],
    drills: [
      {
        id: 'blk_d1',
        name: 'Single-Block Shoulder Alignment & 3-Step Double Closure',
        level: 'BEGINNER',
        playersRequired: '3 Front-Row Blockers + Coach on boxes',
        workRestPrescription: '4 sets × 8 closures (Rest 75s)',
        setupAndExecution: 'Practice 4 single-block 1-on-1 shoulder reads, then 4 middle-to-pin 3-step closures sealing seam without touching the net.',
        coachingCue: 'Eyes on hitter’s hitting shoulder — penetrate across the tape, never slap down.',
        measurableTarget: '0 net violations; < 10cm seam gap on ≥ 7/8 double blocks.',
        linked3DDrillId: 'net_blocking',
      },
      {
        id: 'blk_d2',
        name: 'Read-Blocking Live 3-Option Setter + Funnel-to-Dig',
        level: 'INTERMEDIATE',
        playersRequired: '3 Blockers + 3 Defenders vs Live Offense',
        workRestPrescription: '4 sets × 12 live side-outs',
        setupAndExecution: 'Blockers call Line or Cross protection pre-serve, read setter release without biting on decoys, and funnel untouched corridor straight to Z5/Z1 digger.',
        coachingCue: 'A soft block touch popped straight up on your side is nearly as valuable as a stuff block.',
        measurableTarget: '≥ 1.15 effective blocks/set; ≥ 65% dig rate in funneled lane.',
        linked3DDrillId: 'net_blocking',
      },
      {
        id: 'blk_d3',
        name: 'Swing-Block Vertical Reach & Triple-Block Out-of-System Wall',
        level: 'ADVANCED',
        playersRequired: '6v6 International Rules',
        workRestPrescription: '3 sets to 15 (Double points for Stuff / Positive Touch -> Kill)',
        setupAndExecution: 'Execute full 3-step arm-swing block on wide pin sets (+7cm reach) and form coordinated 3-person wall on every opponent high ball.',
        coachingCue: 'Turn all outside thumbs inward toward Zone 6; pull hands late on obvious out-of-bounds wipes.',
        measurableTarget: '≥ 1.65 effective blocks/set with < 0.20 net faults/set.',
        linked3DDrillId: 'net_blocking',
      },
    ],
    commonMistakes: [
      {
        mistake: 'Leaving a 30cm "split seam" between pin and middle blocker',
        biomechanicalCause: 'Pin blocker drifting inward instead of holding stationary reference post for middle.',
        correctionMethod: 'Pin blocker plants early at exact line mark; Middle brings inside hip to meet Pin.',
      },
      {
        mistake: 'Jumping blindly with decoy middle on 3.5m off-net pass',
        biomechanicalCause: 'Skipping Step 1 of eyework (reading pass quality first).',
        correctionMethod: 'Call "PASS OFF — RELEASE!" aloud whenever opponent pass stays behind 3m line.',
      },
    ],
    assessmentMethod: '15-Rally Live Read-Block Audit measuring Correct Read %, Seam Closure, Stuff Blocks, Positive Touches, and Net Faults.',
    tierBenchmarks: {
      BEGINNER: '≥ 0.60 effective blocks/set; zero net/centerline violations.',
      INTERMEDIATE: '≥ 1.15 effective blocks/set; coordinated double-block funneling.',
      ADVANCED: '≥ 1.65 effective blocks/set; swing-block + triple-block mastery.',
    },
  },
  {
    id: 'tech_digging',
    title: '6. Digging: Defensive Reactions, Positioning & Ball Recovery',
    subtitle: 'Stopped low base outside block shadow, 100+ km/h spike absorption, and fearless J-stroke, sprawl & pancake saves.',
    linked3DDrillId: 'serve_receive',
    biomechanicalPhases: [
      {
        phase: '1. Base-to-Read Positioning Around Block Shadow',
        mechanics: 'Start in rotational base -> shift into read seam as set travels -> plant stopped wide stance 100ms BEFORE hitter contact with clear sight of hitting shoulder.',
      },
      {
        phase: '2. Sub-180ms Visual Reaction & Velocity Absorption',
        mechanics: 'Keep hands neutral at hip height (ready for underhand platform OR overhead face-save); retract elbows/hips slightly to pop 100 km/h spikes 5m high to court center.',
      },
      {
        phase: '3. Emergency Floor Recovery (Sprawl, Pancake, Barrel Roll)',
        mechanics: 'Drive horizontally off low lunge (<25cm hip height) so chest/thighs glide safely — never drop vertically onto kneecaps.',
      },
    ],
    drills: [
      {
        id: 'dig_d1',
        name: 'Freeze-on-Contact Spike Absorption & Tip Lunge',
        level: 'BEGINNER',
        playersRequired: 'Coach + 3 defenders',
        workRestPrescription: '4 sets × 14 alternating driven/tipped balls',
        setupAndExecution: 'Hold stopped wide stance as coach swings; pop hard balls 5m high to center 3m line and lunge low for short 3m tips.',
        coachingCue: 'Stopped feet at contact = instant 360° reaction; moving feet = stuck in cement.',
        measurableTarget: '≥ 2.2 digs/set equivalent (≥ 72% playable center pops).',
        linked3DDrillId: 'serve_receive',
      },
      {
        id: 'dig_d2',
        name: 'Live Block-Shadow Seam Adjustment & Off-Blocker Peel',
        level: 'INTERMEDIATE',
        playersRequired: 'Pin attacker + 2 blockers + 4 defenders',
        workRestPrescription: '4 sets × 12 live swings',
        setupAndExecution: 'Backcourt defenders micro-adjust step-for-step outside the block hands while off-side front blocker peels to 3.2m for sharp cross/tips.',
        coachingCue: 'Never hide behind your own blockers — find the hitter’s elbow.',
        measurableTarget: '≥ 3.0 digs/set equivalent + ≥ 50% dig-to-kill transition.',
        linked3DDrillId: 'free_practice',
      },
      {
        id: 'dig_d3',
        name: 'All-Out 3-Ball Pursuit: Hard Cross -> Pancake -> Sideline Save',
        level: 'ADVANCED',
        playersRequired: '1 active defender + setter + 2 hitters',
        workRestPrescription: '6 sets × 25s max effort : 75s recovery',
        setupAndExecution: 'Dig 100 km/h cross -> sprawl pancake on Z4 drop -> pop up in <0.7s to chase block deflection 4m past sideline back over antenna.',
        coachingCue: 'Zero hesitation — every ball is playable until the referee blows the whistle.',
        measurableTarget: '≥ 3.8 digs/set (4.3+ Libero) + safe sub-0.7s floor recovery.',
        linked3DDrillId: 'free_practice',
      },
    ],
    commonMistakes: [
      {
        mistake: 'Hopping or creeping forward while the attacker swings',
        biomechanicalCause: 'Guessing tip early instead of trusting forward sprint from stopped base.',
        correctionMethod: 'Cue: "Heels kiss the hardwood at the moment the hitter’s hand starts forward."',
      },
    ],
    assessmentMethod: '20-Attack Live Defense Trial scoring Digs/Set, Dig Success %, and Dug-Ball Transition Side-Out %.',
    tierBenchmarks: {
      BEGINNER: '≥ 2.0 digs/set; safe lunge/roll mechanics.',
      INTERMEDIATE: '≥ 2.95 digs/set; accurate block-shadow seam reading.',
      ADVANCED: '≥ 3.80+ digs/set; elite emergency saves & ≥ 55% transition conversion.',
    },
  },
  {
    id: 'tech_movement',
    title: '7. Court Movement: Footwork, Transitions & Positioning',
    subtitle: 'Eliminating wasted steps: split-steps, hip-turn net peel, block-to-attack transition (<1.7s), and zero-fault rotational geometry.',
    linked3DDrillId: 'free_practice',
    biomechanicalPhases: [
      {
        phase: '1. Lateral Shuffle vs Jab-Crossover Decision Rule',
        mechanics: 'Use low hip-height shuffle (feet never cross) for ≤ 1.8m adjustments; snap hips 90° into explosive crossover sprint for > 2.0m pursuits, then plant facing target.',
      },
      {
        phase: '2. Net-to-Attack Transition Footwork (Open-Sprint-Plant)',
        mechanics: 'Never backpedal slowly off the net! Land from block, open hips 135° toward sideline/3m line, take 2 explosive sprint strides out to 3.4m–4.0m, and turn immediately into 4-step approach.',
      },
      {
        phase: '3. Attack Coverage & Rotational Base Recovery',
        mechanics: 'The 3 players not swinging surge inside a 2.5m low semicircle around the hitter to scoop stuffed blocks, then snap back to base in < 1.2s.',
      },
    ],
    drills: [
      {
        id: 'mov_d1',
        name: '4-Corner No-Backpedal Transition Footwork Circuit',
        level: 'BEGINNER',
        playersRequired: '1–6 players per half-court',
        workRestPrescription: '4 sets × (Block Jump -> Hip-Turn Peel -> 4-Step Approach Jump)',
        setupAndExecution: 'Jump at net -> land balanced -> open hips and sprint (zero backpedaling) to 3.8m cone -> immediately execute 4-step spike approach.',
        coachingCue: 'Turn hips and run — backpedaling steals 0.5 seconds and kills approach momentum.',
        measurableTarget: 'Land-to-Takeoff transition completed cleanly in < 2.2 seconds.',
        linked3DDrillId: 'free_practice',
      },
      {
        id: 'mov_d2',
        name: 'Pass -> Peel Outside -> Hut Approach (<1.9s) & Hitter Coverage',
        level: 'INTERMEDIATE',
        playersRequired: 'Passer/Hitter + Setter + Cover trio',
        workRestPrescription: '4 sets × 10 live transitions',
        setupAndExecution: 'Receive serve at 6m in Z5, immediately release outside left sideline without watching pass, hit 2nd-tempo Hut while teammates seal 2.5m low cover ring.',
        coachingCue: 'Pass and move on the same breath — beat the set to the pin.',
        measurableTarget: '≥ 85% on-time 2nd-tempo footwork + 100% active low coverage.',
        linked3DDrillId: 'spike_timing',
      },
      {
        id: 'mov_d3',
        name: 'All-6-Rotations Switch -> Defend -> Counterattack Chaos Flow',
        level: 'ADVANCED',
        playersRequired: 'Full 6-player unit',
        workRestPrescription: '2 rounds × all 6 rotations (36 continuous transition balls)',
        setupAndExecution: 'Serve -> sprint to specialized base -> shift to read defense -> dig -> transition all 4 hitters simultaneously (51 + Go + Back + Pipe) in < 1.65s.',
        coachingCue: 'Every front and back-row hitter loads on EVERY dig — force blockers to defend 9 full meters.',
        measurableTarget: 'Sub-1.70s net-to-approach transition; zero rotational overlap or collision errors.',
        linked3DDrillId: 'free_practice',
      },
    ],
    commonMistakes: [
      {
        mistake: 'Backpedaling upright off the net and jumping backward on transition swings',
        biomechanicalCause: 'Keeping chest glued to net instead of opening hips to sprint out to 3.8m.',
        correctionMethod: 'Drill "Land -> Open Hips -> 2 Big Strides -> Turn & Attack" until automatic.',
      },
      {
        mistake: 'Standing tall watching your teammate spike ("spectator syndrome")',
        biomechanicalCause: 'Assuming the spike will score instead of anticipating a roof block.',
        correctionMethod: 'Award +2 bonus points in scrimmage for every stuffed block kept alive by low coverage.',
      },
    ],
    assessmentMethod: 'Stopwatch & Video Transition Audit (Block-land to Spike-takeoff time + Coverage Ring compliance % across 20 rallies).',
    tierBenchmarks: {
      BEGINNER: '< 2.25s transition time; zero overlap faults in base rotations.',
      INTERMEDIATE: '< 1.90s transition time + consistent 2.5m hitter coverage.',
      ADVANCED: '< 1.65s elite transition speed across all 6 roles & rotations.',
    },
  },
];

// ============================================================================
// PILLAR 2: ELITE PHYSICAL DEVELOPMENT (ALL 9 ATHLETIC & RECOVERY DOMAINS)
// ============================================================================

export interface PhysicalConditioningBlock {
  id: string;
  title: string;
  physiologicalFocus: string;
  weeklyFrequency: Record<DevelopmentTierId, string>;
  exercises: Array<{
    name: string;
    prescriptionByTier: Record<DevelopmentTierId, string>;
    restInterval: string;
    biomechanicalNote: string;
  }>;
  safetyAndProgressionGate: string;
}

export const PHYSICAL_DEVELOPMENT_PROGRAMME: PhysicalConditioningBlock[] = [
  {
    id: 'phys_strength',
    title: '1. Strength & Force-Production Conditioning',
    physiologicalFocus: 'Maximal lower-limb concentric impulse, eccentric braking strength, rotational core stiffness, and scapular upward-rotator durability.',
    weeklyFrequency: {
      BEGINNER: '2 sessions/wk (35–45m · Bodyweight & Goblet pattern mastery)',
      INTERMEDIATE: '2–3 sessions/wk (50m · Progressive Trap-Bar & unilateral strength)',
      ADVANCED: '3 sessions/wk (60m · Contrast Force-Velocity PAP complexes)',
    },
    exercises: [
      {
        name: 'Trap-Bar Deadlift / Goblet Squat',
        prescriptionByTier: {
          BEGINNER: '3 × 10 Goblet Squat @ RPE 7 (3s lowering)',
          INTERMEDIATE: '4 × 5 Trap-Bar Deadlift @ 78–82% 1RM',
          ADVANCED: '4 × 3 Trap-Bar Deadlift @ 86–90% 1RM (≥ 0.45 m/s concentric intent)',
        },
        restInterval: '120s – 180s',
        biomechanicalNote: 'Vertical hip-knee extension force underpins approach and block jump elevation.',
      },
      {
        name: 'Rear-Foot Elevated Split Squat (RFESS)',
        prescriptionByTier: {
          BEGINNER: '3 × 8/leg Bodyweight (2s bottom pause)',
          INTERMEDIATE: '3 × 6/leg Dumbbell @ RPE 8',
          ADVANCED: '4 × 5/leg Heavy DB/Bar @ RPE 8.5',
        },
        restInterval: '90s',
        biomechanicalNote: 'Builds single-leg penultimate braking power and asymmetric landing safety.',
      },
      {
        name: 'Landmine Single-Arm Rotational Press & Pull-Ups',
        prescriptionByTier: {
          BEGINNER: '3 × 10/arm Landmine Press + 3 × 8 Inverted Rows',
          INTERMEDIATE: '3 × 8/arm Explosive Press + 3 × 6 Pull-Ups',
          ADVANCED: '4 × 6/arm Ballistic Punch + 4 × 5 Weighted Pull-Ups',
        },
        restInterval: '75s',
        biomechanicalNote: 'Pairs serratus upward scapular rotation with lat pull-down spiking power.',
      },
    ],
    safetyAndProgressionGate: 'Require valgus-free single-leg squat to 80° before loading bilateral lifts > 80% 1RM.',
  },
  {
    id: 'phys_speed_agility',
    title: '2. Court Speed & Multi-Directional Agility',
    physiologicalFocus: '0–6m first-step acceleration, low center-of-mass deceleration, and hip-turn transition mechanics.',
    weeklyFrequency: {
      BEGINNER: '2 × 15m court prep',
      INTERMEDIATE: '2 × 20m neural acceleration blocks',
      ADVANCED: '2–3 × 20m game-geometry sprint transitions',
    },
    exercises: [
      {
        name: '3m Block-Land -> 135° Hip-Turn -> 6m Dig-Plant Sprint',
        prescriptionByTier: {
          BEGINNER: '3 × 4 reps/side (clean footwork)',
          INTERMEDIATE: '4 × 4 reps/side (< 2.35s)',
          ADVANCED: '4 × 5 reps/side (< 2.00s touch-to-plant)',
        },
        restInterval: '60s (1:10 work:rest)',
        biomechanicalNote: 'Replaces slow backpedaling with explosive open-hip court coverage.',
      },
      {
        name: 'Pro-Shuttle 3m–Sideline–3m Low-Hip Change of Direction',
        prescriptionByTier: {
          BEGINNER: '3 × 4 reps @ 90% control',
          INTERMEDIATE: '4 × 4 max-intent shuttle cuts',
          ADVANCED: '5 × 4 reactive coach-point shuttle cuts',
        },
        restInterval: '60s',
        biomechanicalNote: 'Shin angle at 45° drives horizontal push out of every defensive cut.',
      },
    ],
    safetyAndProgressionGate: 'Keep every speed rep ≤ 5 seconds with full CNS rest so movement velocity stays ≥ 96% max.',
  },
  {
    id: 'phys_jump',
    title: '3. Jumping Technique & Reactive Plyometrics',
    physiologicalFocus: 'Penultimate-step momentum conversion, double-arm swing lift (+10–12% jump height), and fast ankle/achilles RSI.',
    weeklyFrequency: {
      BEGINNER: '2 × 35 contacts/wk (Stick landings + rhythm approaches)',
      INTERMEDIATE: '2 × 60 contacts/wk (Hurdle hops + depth jumps)',
      ADVANCED: '2 × 80 contacts/wk Off-Season · 40 contacts/wk In-Season',
    },
    exercises: [
      {
        name: 'Penultimate-to-Block-Foot Approach Jump Mechanics',
        prescriptionByTier: {
          BEGINNER: '3 × 5 approach jumps focusing on 35° inward block-foot plant',
          INTERMEDIATE: '4 × 4 max Vertec reach touches',
          ADVANCED: '5 × 3 Contrast PAP Approach Jumps (3m post heavy Trap-Bar)',
        },
        restInterval: '90s – 120s',
        biomechanicalNote: 'Long penultimate stride lowers center of mass so final inward block-foot vaults torso straight up.',
      },
      {
        name: 'Altitude Drop-to-Stick -> 35cm Box Depth Jump',
        prescriptionByTier: {
          BEGINNER: '3 × 5 Drop-to-Quiet-Stick (30cm box)',
          INTERMEDIATE: '3 × 5 Depth Jump (30cm box, GCT < 220ms)',
          ADVANCED: '4 × 4 Depth Jump to Overhead Target (40cm box, GCT < 185ms)',
        },
        restInterval: '120s',
        biomechanicalNote: 'Stop set immediately if jump reach drops ≥ 3cm below session best.',
      },
    ],
    safetyAndProgressionGate: 'Audit total weekly court + gym jumps; reduce gym plyos by 50% during 2-match competition weeks.',
  },
  {
    id: 'phys_balance',
    title: '4. Balance, Proprioception & Mid-Air Coordination',
    physiologicalFocus: 'Single-leg landing stabilization near centerline, ankle inversion protection, and mid-air trunk adjustment.',
    weeklyFrequency: {
      BEGINNER: '3 × 8m warm-up integration',
      INTERMEDIATE: '3 × 10m ball-tracking perturbation prep',
      ADVANCED: '3 × 10m rotational hop-and-stick with live ball touch',
    },
    exercises: [
      {
        name: '180° Rotational Hop -> Single-Leg Stick + Live Overhead Set',
        prescriptionByTier: {
          BEGINNER: '3 × 6/leg lateral hop & 3s quiet stick',
          INTERMEDIATE: '3 × 6/leg lateral hop + immediate partner set while on 1 foot',
          ADVANCED: '3 × 6/leg 180° turn hop -> single-leg stick + set to target',
        },
        restInterval: '45s',
        biomechanicalNote: 'Trains hip external rotators to keep knee aligned over 2nd toe during awkward off-balance landings.',
      },
    ],
    safetyAndProgressionGate: 'Zero inward knee collapse (valgus) permitted before adding rotational air turns.',
  },
  {
    id: 'phys_mobility',
    title: '5. Flexibility & Joint Mobility',
    physiologicalFocus: 'Thoracic extension/rotation for pain-free spiking, hip-flexor length, ankle dorsiflexion (≥12cm), and posterior shoulder care.',
    weeklyFrequency: {
      BEGINNER: 'Daily 10m pre/post court',
      INTERMEDIATE: 'Daily 12m dynamic prep + post-match decompression',
      ADVANCED: 'Daily 15m targeted joint-range maintenance',
    },
    exercises: [
      {
        name: 'Thoracic Foam-Roller Extensions & Open-Book Rib Rotations',
        prescriptionByTier: {
          BEGINNER: '2 × 8/side slow nasal breaths',
          INTERMEDIATE: '2 × 10/side + lat wall-slide',
          ADVANCED: '3 × 10/side + sleeper posterior-capsule gentle mobilization',
        },
        restInterval: 'Continuous',
        biomechanicalNote: 'Preserves shoulder whip arc so lumbar L4–L5 never hyperextends to compensate.',
      },
      {
        name: 'Knee-to-Wall Ankle Dorsiflexion & Half-Kneeling Couch Stretch',
        prescriptionByTier: {
          BEGINNER: '2 × 30s/side',
          INTERMEDIATE: '2 × 45s/side',
          ADVANCED: 'Maintain ≥ 12cm big-toe-to-wall clearance bilaterally',
        },
        restInterval: '15s',
        biomechanicalNote: 'Adequate ankle dorsiflexion cuts patellar tendon landing load by up to 30%.',
      },
    ],
    safetyAndProgressionGate: 'Dynamic mobility BEFORE court; long (>45s) static stretches strictly AFTER sessions.',
  },
  {
    id: 'phys_endurance',
    title: '6. Volleyball-Specific Repeat-Rally Endurance',
    physiologicalFocus: 'ATP-PCr phosphagen resynthesis between rallies so Set 5 jump height stays ≥ 97% of Set 1.',
    weeklyFrequency: {
      BEGINNER: '2 × rally circuits/wk',
      INTERMEDIATE: '2 × alactic repeat-power intervals/wk',
      ADVANCED: '1 × 25m Zone-2 bike flush + 2 × match-cadence repeat-jump blocks/wk',
    },
    exercises: [
      {
        name: '7s All-Out Rally Burst : 20s Walk Recovery (FIVB Cadence)',
        prescriptionByTier: {
          BEGINNER: '2 sets × 8 bursts (3m rest between sets)',
          INTERMEDIATE: '3 sets × 10 bursts (Block -> Sprawl -> Approach Jump)',
          ADVANCED: '4 sets × 12 bursts maintaining < 3% jump height drop-off',
        },
        restInterval: '20s intra-rally · 180s inter-set',
        biomechanicalNote: 'Avoid slow long-distance pavement jogging — train explosive repeat-power matching real rally work:rest.',
      },
    ],
    safetyAndProgressionGate: 'Target ≥ 28 BPM heart-rate recovery within 60 seconds after final burst.',
  },
  {
    id: 'phys_reaction',
    title: '7. Reaction Time & Visual-Motor Processing Speed',
    physiologicalFocus: 'Sub-180ms visual stimulus-to-first-step latency against 105 km/h deflections and setter dumps.',
    weeklyFrequency: {
      BEGINNER: '2 × 8m pre-practice',
      INTERMEDIATE: '3 × 8m visual-cue primers',
      ADVANCED: 'Daily 8m occluded/strobe or late-cue perceptual drills',
    },
    exercises: [
      {
        name: 'Split-Step Dual-Color Tennis/Volleyball Drop Reaction',
        prescriptionByTier: {
          BEGINNER: '3 × 6 single-ball random drops from 3.0m',
          INTERMEDIATE: '3 × 6 two-ball color-call drops from 3.8m (1-bounce catch)',
          ADVANCED: '4 × 6 over-the-shoulder blind-turn whistle/visual reaction digs',
        },
        restInterval: '45s',
        biomechanicalNote: 'Couples pre-contact split-step directly with peripheral visual recognition.',
      },
    ],
    safetyAndProgressionGate: 'Always run reaction drills fresh at start of session before central nervous system fatigue.',
  },
  {
    id: 'phys_injury_prevention',
    title: '8. Injury Prevention (Shoulder, Patellar Tendon & Ankle Armor)',
    physiologicalFocus: 'Collagen synthesis in patellar/achilles tendons, rotator cuff eccentric braking, and Acute:Chronic Workload Ratio (0.85–1.25).',
    weeklyFrequency: {
      BEGINNER: '2×/wk prehab block',
      INTERMEDIATE: '3×/wk tendon + cuff armor',
      ADVANCED: 'Daily 10m pre-court micro-dose + workload monitoring',
    },
    exercises: [
      {
        name: 'Isometric Banded Spanish Squat (Jumper’s Knee Armor)',
        prescriptionByTier: {
          BEGINNER: '3 × 30s Wall-Sit @ 70° knee flexion',
          INTERMEDIATE: '4 × 45s Heavy Banded Spanish Squat pre-practice',
          ADVANCED: '5 × 45s Spanish Squat @ 75% MVC + 2×/wk Heavy Slow Leg Press (3s up/3s down)',
        },
        restInterval: '90s',
        biomechanicalNote: 'Provides immediate 45-minute tendon analgesia and stimulates healthy collagen alignment.',
      },
      {
        name: '90/90 External Rotation Eccentrics & Prone Y-T-W Scapular Holds',
        prescriptionByTier: {
          BEGINNER: '2 × 12 light band',
          INTERMEDIATE: '3 × 12 (4s eccentric lowering)',
          ADVANCED: '3 × 10 Ballistic Catch & Rhythmic Cuff Perturbation',
        },
        restInterval: '45s',
        biomechanicalNote: 'Protects infraspinatus/supraspinatus against >4,000°/s post-spike deceleration forces.',
      },
    ],
    safetyAndProgressionGate: 'Never spike weekly jump or RPE load by > 15% week-over-week.',
  },
  {
    id: 'phys_recovery_nutrition',
    title: '9. Recovery & Sports Nutrition Fundamentals',
    physiologicalFocus: 'Glycogen resynthesis, myofibrillar protein repair, electrolyte osmolality, and deep slow-wave sleep hormone recovery.',
    weeklyFrequency: {
      BEGINNER: 'Daily hydration + whole-food meal timing',
      INTERMEDIATE: 'Structured pre/intra/post-session fueling + 8.5h sleep',
      ADVANCED: 'Body-mass calibrated macros + multi-match tournament reload protocol',
    },
    exercises: [
      {
        name: 'Pre-, Intra- & Post-Training Fueling Protocol',
        prescriptionByTier: {
          BEGINNER: 'Water bottle courtside + carb/protein meal within 60m post-play',
          INTERMEDIATE: 'Pre (-2h): 1.5g/kg carbs · Intra (>75m): 500–750ml + electrolytes · Post (+30m): 25g protein + 50g carbs',
          ADVANCED: 'Daily: 5–7g/kg carbs, 1.7–2.0g/kg protein, 35–45ml/kg water + 600–900mg sodium/hr for heavy sweaters',
        },
        restInterval: '24h circadian cycle',
        biomechanicalNote: 'Even 2% dehydration degrades vertical jump power by ~6% and setter visual decision accuracy by ~12%.',
      },
      {
        name: 'Parasympathetic Sleep & Tissue Regeneration Routine',
        prescriptionByTier: {
          BEGINNER: '8.5–9.5h sleep (Youth/Teen growth plates) + 5m post-play stretch',
          INTERMEDIATE: '8.5h consistent sleep window + 10m legs-up-the-wall decompression',
          ADVANCED: '8.5–9.5h cool-room sleep + contrast shower/compression + morning HRV/jump check',
        },
        restInterval: 'Nightly',
        biomechanicalNote: 'Over 80% of growth hormone release and motor-engram skill consolidation occurs during sleep.',
      },
    ],
    safetyAndProgressionGate: 'Food-first philosophy: prioritize whole grains, fruit, lean proteins, dairy/plant alternatives, and electrolytes before any supplements.',
  },
];

// ============================================================================
// PILLAR 3: ALL-ROUND PLAYER MASTERY (ALL 6 POSITIONS + TRANSITION MATRIX)
// ============================================================================

export interface PositionTrainingSpec {
  id: string;
  roleCode: PlayerRole;
  title: string;
  archetypeTagline: string;
  linked3DDrillId: DrillId;
  coreResponsibilities: string[];
  essentialSkills: string[];
  advancedTechniques: string[];
  allRoundTransitionTip: string;
  specializedDrillPrescription: {
    name: string;
    prescription: string;
    execution: string;
    targetBenchmark: string;
  };
}

export const POSITION_SPECIFIC_PROGRAMMES: PositionTrainingSpec[] = [
  {
    id: 'pos_setter',
    roleCode: PlayerRole.SETTER,
    title: '1. Setter (S) — Offensive Quarterback',
    archetypeTagline: 'Orchestrates multi-tempo offense, isolates single-blocks, defends Zone 1, and commands floor poise.',
    linked3DDrillId: 'setter_precision',
    coreResponsibilities: [
      'Direct every 2nd contact across all 6 rotations (penetrating from Z1/Z6/Z5; blocking & setting from Z4/Z3/Z2).',
      'Audit opposing Middle Blocker commit habits and call pre-serve tempo combinations.',
      'Defend Right-Back (Zone 1) line drives and behind-block tips.',
    ],
    essentialSkills: [
      'Sprint-to-plant Right-Left footwork squared to Zone 4.',
      'Consistent 1st/2nd/3rd tempo calibration (51, 31, Slide, Go/Hut, Back-Set, Pipe, D-ball).',
      'Right-pin Z2 line-seal blocking discipline.',
    ],
    advancedTechniques: [
      'Neutral Jump-Setting with 180ms peripheral blocker read.',
      'Deceptive front-row 2nd-ball dump into Z4 campfire or deep Z1 corner.',
    ],
    allRoundTransitionTip: 'When an All-Round player rotates into Setter (e.g., in a 6-2 back-row rotation), immediately shift mindset from personal scoring to reading the opposing MB’s shoulders first.',
    specializedDrillPrescription: {
      name: '1-vs-1 Middle Blocker Isolation Duel',
      prescription: '4 sets × 10 live passes vs active read Middle Blocker',
      execution: 'Deliver jump-sets opposite the opposing MB’s lean to create 1-on-1 hitter swings.',
      targetBenchmark: '≥ 65% single-block or split-seam isolation rate.',
    },
  },
  {
    id: 'pos_outside',
    roleCode: PlayerRole.OUTSIDE_HITTER,
    title: '2. Outside Hitter (OH) — Six-Rotation Primary Scorer & Receiver',
    archetypeTagline: 'Anchors 3-person serve-receive, converts tough out-of-system balls, and attacks from Zone 4 & Z6 Pipe.',
    linked3DDrillId: 'spike_timing',
    coreResponsibilities: [
      'Receive serve in all 6 rotations and transition from 6m pass to 3m pin swing in < 1.9s.',
      'Score or tool/recycle difficult out-of-system sets against double and triple blocks.',
      'Defend Zone 5/6 cross-court seam and hit back-row Pipe/Bic.',
    ],
    essentialSkills: [
      'Zero-pause Pass-to-Peel transition footwork.',
      'Complete 4-shot pin toolbox: Hard Cross, Seam, High Deep Line, and Disguised Tip/Roll.',
      'Z4 pin blocking + rapid off-blocker peel to 3.2m.',
    ],
    advancedTechniques: [
      'High-hands horizontal wipe ("brush outside pinky") to win points on trapped sets.',
      'Layered Bic attack at 2nd tempo directly behind MB1 quick.',
    ],
    allRoundTransitionTip: 'Moving from Opposite/Middle to Outside requires mastering left-shoulder seam reception and keeping the ball in front when sets travel from inside-out.',
    specializedDrillPrescription: {
      name: 'Pass -> Peel -> Hut -> Dig -> Pipe Gauntlet',
      prescription: '4 sets × 6 3-ball sequences',
      execution: 'Receive jump-serve -> hit Z4 Hut -> dig cross -> terminate Z6 Pipe.',
      targetBenchmark: '≥ 2.15 pass rating + ≥ .290 hitting efficiency.',
    },
  },
  {
    id: 'pos_opposite',
    roleCode: PlayerRole.OPPOSITE,
    title: '3. Opposite Hitter (OPP) — Right-Pin Artillery & Shutdown Blocker',
    archetypeTagline: 'Shielded from serve-receive to terminate Z2/Z1 swings while shutting down the opponent’s ace Outside Hitter.',
    linked3DDrillId: 'spike_timing',
    coreResponsibilities: [
      'Carry primary scoring load in 2-hitter front-row rotations via Z2 pin and Z1 back-row D-ball.',
      'Set the physical Zone 2 anchor block directly against opposing OH1.',
      'Take 2nd-ball emergency setting duty whenever the Setter digs first contact in Zone 1.',
    ],
    essentialSkills: [
      'Right-side approach geometry (keeping ball on hitting shoulder inside right antenna).',
      'Back-row Z1 D-ball broad-jump behind the 3.0m attack line.',
      'Reliable high Z4 out-of-system overhead/bump setting from Zone 1/2.',
    ],
    advancedTechniques: [
      'Sharp Z2-to-Z4 "Cut-Back" inside a drifting middle blocker.',
      'Fast 2nd-tempo "Red" right-side shoot against teams over-loading left.',
    ],
    allRoundTransitionTip: 'For right-handed All-Rounders moving to Zone 2, start approach slightly narrower so sets cross into your right hitting shoulder rather than trailing behind your head.',
    specializedDrillPrescription: {
      name: 'Shutdown Z2 Block -> Z1/Z2 Counterattack',
      prescription: '4 sets × 8 double-action reps',
      execution: 'Close Z2 block on opposing OH -> open hips to 4.2m -> terminate Z2 or Z1 D-ball.',
      targetBenchmark: '≥ .310 hitting efficiency + 0 3m-line foot faults.',
    },
  },
  {
    id: 'pos_middle',
    roleCode: PlayerRole.MIDDLE_BLOCKER,
    title: '4. Middle Blocker (MB) — Net Guardian & First-Tempo Catalyst',
    archetypeTagline: 'Closes pin-to-pin across 9m of net and freezes opposing defenses with 1st-tempo quick attacks.',
    linked3DDrillId: 'net_blocking',
    coreResponsibilities: [
      'Read opposing setter posture and close seams to both Z4 and Z2 pins.',
      'Be airborne BEFORE or AS setter touches every ≥ 1.8 pass to hold opposing blockers.',
      'Execute tough Zone 1 serves before rotating out for Libero.',
    ],
    essentialSkills: [
      'Ball-Setter-Hitter eye sequence + 3-step crossover / swing-block mechanics.',
      '1st-tempo quick timing (51, 31 gap, Back-1) presenting target hand high in air.',
      'Sub-1.65s Block -> Open -> 3.2m Transition -> Quick jump.',
    ],
    advancedTechniques: [
      'Single-leg Slide behind setter toward right antenna.',
      'Mid-air wrist snap left/right around solo middle blocks.',
    ],
    allRoundTransitionTip: 'When filling in at Middle, shorten your approach to an explosive 2- or 3-step quick rhythm and commit 100% to jumping on every good pass — even when used as a decoy!',
    specializedDrillPrescription: {
      name: 'Pin-Block -> 51 Quick -> Pin-Block -> 31/Slide Triathlon',
      prescription: '4 sets × 4-jump continuous match-speed sequence',
      execution: 'Close Z4 block -> transition 51 -> close Z2 block -> transition 31/Slide.',
      targetBenchmark: 'Airborne on ≥ 90% of transitions; ≥ .380 quick efficiency.',
    },
  },
  {
    id: 'pos_libero',
    roleCode: PlayerRole.LIBERO,
    title: '5. Libero (L) — Backcourt General & Reception Director',
    archetypeTagline: 'Owns 40%+ of serve-receive court, commands defensive seams, and converts digs into transition kills.',
    linked3DDrillId: 'serve_receive',
    coreResponsibilities: [
      'Direct serve-receive seams and step in to shield front-row attackers.',
      'Anchor Zone 5/6 defense around the block shadow and run down tips/deflections.',
      'Act as #1 out-of-system setter when Setter digs first ball (strictly obeying FIVB 3m hand-set rule).',
    ],
    essentialSkills: [
      'Elite forearm + overhead serve-receive (≥ 2.38 / 3.00 scale).',
      'FIVB Rule 19.3.1.4 compliance: Overhead finger set ONLY behind 3m line; jump-bump-set inside 3m.',
      'J-stroke, pancake, chest-slide sprawl & barrel roll.',
    ],
    advancedTechniques: [
      '2.5-Passer seam expansion to hide struggling pin receivers.',
      'Deceptive inside-3m jump-bump-set to both Z4 and Z2.',
    ],
    allRoundTransitionTip: 'Remember when wearing the contrasting Libero jersey: you CANNOT serve (FIVB rules), block, attempt to block, or attack any ball wholly above net height, and if you finger-set in front of 3m no teammate may attack above net height!',
    specializedDrillPrescription: {
      name: 'Expanded Seam Receive + 3m-Rule Emergency Set',
      prescription: '4 sets × 12 dual-ball reps',
      execution: 'Pass heavy seam serve -> sprint to 2nd ball -> execute legal behind-3m finger set or inside-3m jump-bump-set.',
      targetBenchmark: '≥ 2.40 pass rating + 0 front-zone finger-set violations.',
    },
  },
  {
    id: 'pos_ds',
    roleCode: PlayerRole.DEFENSIVE_SPECIALIST,
    title: '6. Defensive Specialist (DS) — Serving & Back-Row Tactical Weapon',
    archetypeTagline: 'Substitutes in for front-row hitters rotating back to deliver lethal serving runs, elite reception, and legal back-row Pipe/D attacks.',
    linked3DDrillId: 'serve_receive',
    coreResponsibilities: [
      'Enter via official substitution (typically for OPP or heavy-arm OH in Zone 1) to spark multi-point service runs.',
      'Pair with Libero in backcourt to create an impenetrable 2-anchor defensive & serve-receive wall.',
      'Unlike the Libero, CAN legally serve AND execute back-row attacks above net height from behind the 3m line!',
    ],
    essentialSkills: [
      '92%+ high-pressure seam Jump Float / Topspin serving off the bench cold.',
      'Seamless Zone 1 / Zone 6 rotational defense and out-of-system overhead setting (no Libero 3m finger-set penalty!).',
      'Surprise back-row Pipe/D-ball roll or swing when opponents ignore backcourt.',
    ],
    advancedTechniques: [
      'Zero-warm-up "Cold Bench Ace/Seam Routine": 30s sideline pulse + instant 2.30+ pass / seam serve on first touch.',
      'Legal inside-3m overhead finger set when Setter digs (major tactical advantage over Libero!).',
    ],
    allRoundTransitionTip: 'DS is the ultimate gateway role for All-Round players breaking into senior/national squads: unlike Libero, your overhead sets inside the 3m zone ARE legal for hitters to spike above the net!',
    specializedDrillPrescription: {
      name: 'Cold-Sub Whistle Entry: 3 Seam Serves + 5 Z1 Line Digs',
      prescription: '4 rounds (90s stationary sideline wait -> instant entry)',
      execution: 'Wait on bench -> sub in at whistle -> hit 3 seam jump-floats -> defend 5 Z1 line drives + overhead set inside 3m.',
      targetBenchmark: '3/3 tough in-zone serves cold + ≥ 80% dig/set conversion.',
    },
  },
];

export interface AllRoundFormationSystem {
  systemCode: '4-2' | '6-2' | '5-1';
  name: string;
  idealLevel: string;
  setterConfiguration: string;
  allRoundPlayerRole: string;
  tacticalProsAndCons: string;
}

export const ALL_ROUND_FORMATION_SYSTEMS: AllRoundFormationSystem[] = [
  {
    systemCode: '4-2',
    name: '4-2 Foundation System (4 Hitters, 2 Front-Row Setters)',
    idealLevel: 'Beginner / School Development',
    setterConfiguration: '2 Setters placed opposite each other; whichever setter is in the Front Row sets all balls.',
    allRoundPlayerRole: 'Learn universal court geometry: pass, set from front-center, and hit both pins without complex back-row penetrations.',
    tacticalProsAndCons: 'Pros: Simple overlaps, zero long setter runs. Cons: Only 2 front-row attackers available per rotation.',
  },
  {
    systemCode: '6-2',
    name: '6-2 All-Round Hybrid System (6 Hitters, 2 Back-Row Setters)',
    idealLevel: 'Intermediate -> High-Power Club (Ultimate All-Rounder System!)',
    setterConfiguration: 'Setter always penetrates from the Back Row (Z1, Z6, Z5) — either via Setter/Opposite double-subs OR true All-Round Setter-Hitters who set for 3 back-row rotations and spike/block in Z2 for 3 front-row rotations!',
    allRoundPlayerRole: 'The crown jewel for an All-Round Player: play Setter in R1–R3 (back row) and play Opposite Hitter & Right-Side Blocker in R4–R6 (front row)!',
    tacticalProsAndCons: 'Pros: 3 front-row attackers in ALL 6 rotations! Cons: Requires dual-rhythm chemistry with two setters and high sub usage if not using true Setter-Hitters.',
  },
  {
    systemCode: '5-1',
    name: '5-1 International Pro Standard (5 Hitters, 1 Universal Setter)',
    idealLevel: 'Regional, National & International Pro',
    setterConfiguration: '1 dedicated Setter directs all 6 rotations (3 back-row penetrations yielding 3 front hitters; 3 front-row rotations yielding 2 front hitters + Setter dump + Pipe/D-ball).',
    allRoundPlayerRole: 'Compete as a complete 6-rotation Outside Hitter, Opposite-Setter backup, or multi-role DS/Utility sparkplug.',
    tacticalProsAndCons: 'Pros: Maximum offensive rhythm consistency & front-row setter dump threat. Cons: R4/R5/R6 require elite Pipe/Slide execution to avoid 2-hitter predictability.',
  },
];

// ============================================================================
// PILLAR 4 SUPPLEMENT: SERVE-RECEIVE SYSTEMS, TEMPOS, READING & SCENARIOS
// ============================================================================

export interface ServeReceiveSystemSpec {
  id: string;
  name: string;
  passerCount: string;
  bestUsedAt: string;
  seamAndTacticalRules: string;
}

export const SERVE_RECEIVE_SYSTEMS: ServeReceiveSystemSpec[] = [
  {
    id: 'sr_w5',
    name: '5-Passer "W" Formation',
    passerCount: '5 Receivers (Front row @ 4.5m, Back row @ 7.0m seams)',
    bestUsedAt: 'School / Novice Level (against high-arc standing serves)',
    seamAndTacticalRules: 'Eliminates open floor holes for beginners, but pulls Middle & Opposite into passing lanes — slowing 1st-tempo quick attacks. Graduate out of W-formation once passers reach 1.75+ rating.',
  },
  {
    id: 'sr_3flat',
    name: '3-Passer Cup / Flat International Standard (OH1 + Libero + OH2)',
    passerCount: '3 Dedicated Receivers @ 6.0m–6.5m depth',
    bestUsedAt: 'Club, Regional, National & Olympic 6v6 Standard',
    seamAndTacticalRules: 'Frees Setter, Middle Blocker, and Opposite completely from passing duty so all 4 offensive routes fire simultaneously. Enforce strict Left-Shoulder Seam Rule (or Libero-Command Seam Rule).',
  },
  {
    id: 'sr_2pocket',
    name: '2-Passer / 2.5-Pocket Overload (Libero + Primary OH)',
    passerCount: '2 Elite Receivers splitting 9m width (4.5m each)',
    bestUsedAt: 'Advanced Tactical Adjustment (against Standing/Jump Float)',
    seamAndTacticalRules: 'Used when one front-row OH is being targeted or preparing a lightning-fast 1st/2nd tempo Shoot/Hut. Never use 2-passer against 115 km/h Jump Topspin servers.',
  },
];

export interface AttackingTempoPlay {
  code: string;
  name: string;
  tempoClass: '1st Tempo' | '2nd Tempo' | '3rd Tempo';
  setFlightTimeSec: string;
  hitterTakeoffRule: string;
  tacticalPurpose: string;
}

export const ADVANCED_ATTACKING_PLAYS: AttackingTempoPlay[] = [
  {
    code: '51 / A-Quick',
    name: 'Front Quick (0.5m ahead of Setter)',
    tempoClass: '1st Tempo',
    setFlightTimeSec: '0.28s – 0.38s',
    hitterTakeoffRule: 'Middle leaves floor BEFORE ball touches Setter’s hands.',
    tacticalPurpose: 'Freezes opposing MB in center, creating 1-on-1 seams on both pins.',
  },
  {
    code: '31 / Shoot-Gap',
    name: 'Gap Quick (2.2m ahead of Setter in Z3–Z4 seam)',
    tempoClass: '1st Tempo',
    setFlightTimeSec: '0.35s – 0.45s',
    hitterTakeoffRule: 'Middle plants in Z3–Z4 seam as ball enters Setter’s hands.',
    tacticalPurpose: 'Splits opposing MB and Z2 blocker; sets up X-play or Bic directly behind.',
  },
  {
    code: 'Slide / C-Wide',
    name: 'Single-Leg Slide Behind Setter to Right Pin',
    tempoClass: '1st Tempo',
    setFlightTimeSec: '0.45s – 0.60s',
    hitterTakeoffRule: 'Middle loops behind Setter and takes off on inside foot moving wide.',
    tacticalPurpose: 'Stretches opposing OH blocker horizontally in 2-hitter rotations.',
  },
  {
    code: 'Go / Hut',
    name: 'Fast Left-Pin Shoot (Zone 4)',
    tempoClass: '2nd Tempo',
    setFlightTimeSec: '0.85s – 1.10s',
    hitterTakeoffRule: 'OH is on Step 2 (Right-LEFT) as ball leaves Setter’s hands.',
    tacticalPurpose: 'Beats opposing MB to the antenna for clean 1-on-1 or split seam.',
  },
  {
    code: 'Pipe / Bic',
    name: 'Back-Row Center Attack (Zone 6 behind 3m)',
    tempoClass: '2nd Tempo',
    setFlightTimeSec: '0.70s (Bic) – 1.05s (Pipe)',
    hitterTakeoffRule: 'Back-row OH broad-jumps from 3.1m directly behind MB1 quick.',
    tacticalPurpose: 'Vertical stack: if opposing MB commits to 51 quick, Bic hits over zero block.',
  },
  {
    code: 'High Ball / Moon',
    name: 'Out-of-System Safety High Set (5.5m apex)',
    tempoClass: '3rd Tempo',
    setFlightTimeSec: '1.55s – 1.95s',
    hitterTakeoffRule: 'Hitter waits outside court until ball passes apex, then tools high hands.',
    tacticalPurpose: 'Allows controlled approach against triple block to wipe or recycle.',
  },
];

export interface OpponentReadingCue {
  phase: string;
  visualFocus: string;
  tellDetected: string;
  immediateTacticalAction: string;
}

export const OPPONENT_READING_MATRIX: OpponentReadingCue[] = [
  {
    phase: '1. Server Toss',
    visualFocus: 'Toss height, spin & server runway depth',
    tellDetected: '0.5m spinless lift vs 3.8m topspin runway toss',
    immediateTacticalAction: 'Step forward 60cm & ready firm overhead hands for Float; shift 70cm deep & soften cushion for Jump Topspin.',
  },
  {
    phase: '2. Pass Quality',
    visualFocus: 'Ball landing relative to 3m attack line',
    tellDetected: 'Pass > 3.2m off net or pulled wide toward sideline',
    immediateTacticalAction: 'Call "PASS OFF!" — release quick decoy and pre-load double/triple block on pins.',
  },
  {
    phase: '3. Setter Posture',
    visualFocus: 'Spine angle & ball height relative to forehead',
    tellDetected: 'Ball drops to nose/chin -> Front only; arched back behind hairline -> Back-set',
    immediateTacticalAction: 'Gain +120ms head start on 3-step lateral block closure.',
  },
  {
    phase: '4. Hitter Approach & Elbow',
    visualFocus: 'Approach line, ball relationship & elbow height',
    tellDetected: 'Dropped elbow (<90°) or ball trailing behind head',
    immediateTacticalAction: 'Dropped elbow = roll/tip -> Z6/Z1 sprint in; ball inside shoulder = cross-court angle only.',
  },
];

export interface TacticalMatchSituation {
  id: string;
  scenario: string;
  wrongAmateurChoice: string;
  proTacticalDecision: string;
  onCourtExercise: string;
}

export const REALISTIC_TACTICAL_SITUATIONS: TacticalMatchSituation[] = [
  {
    id: 'sit_1',
    scenario: 'Score 23–23 · Your pass is shanked 4.5m off the net near Zone 5 sideline; opponent sets a 3-person block on your Outside Hitter.',
    wrongAmateurChoice: 'Swing downward at 100% power into the middle of the 3-person block (stuffed for opponent match point) OR send a lollipop free-ball to opponent setter.',
    proTacticalDecision: 'Swing fast and flat at the TOP 8cm of the outside blocker’s fingers toward the deep corner (tool out-of-bounds) OR softly rebound ("recycle") off the top of the block hands back to your covered teammates to run a fresh in-system 4-hitter attack!',
    onCourtExercise: 'Out-of-System Recycle Game: Hitter earns +2 pts for a block-out tool, +1 pt for a controlled recycle re-attack kill, and -2 pts for getting stuffed inside 3m.',
  },
  {
    id: 'sit_2',
    scenario: 'Opponent goes on a 3-0 Jump-Serve run targeting Seam Z5–Z6 in Rotation 3 (Setter in Z5).',
    wrongAmateurChoice: 'Keep standing in exact same spacing hoping the server misses, while rushing low-percentage quick sets off 1.2 passes.',
    proTacticalDecision: '(1) Libero shifts 75cm left to own the Z5–Z6 seam explicitly; (2) Pass target moved conservatively to X=2.0m center (2.5-rating safety zone); (3) Call high-percentage 2nd-tempo Go or Back-row D-ball to earn 1 clean side-out.',
    onCourtExercise: '3-Point Run-Breaker Scrimmage: Server keeps serving until receiving unit executes a deliberate seam shift + 2.0m safety pass side-out.',
  },
  {
    id: 'sit_3',
    scenario: 'Defense-to-Attack Transition: Your Libero digs a 100 km/h cross-court blast straight up to 4.5m at the 3m line.',
    wrongAmateurChoice: 'Middle Blocker stays standing at the net watching; Setter sets predictable slow high ball to left pin every time.',
    proTacticalDecision: 'Instant 4-route transition (<1.65s): Middle opens hips and sprints to 3.0m to present fast transition 51/31 quick, freezing the opposing middle so Outside/Opposite/Pipe swing against a late single block.',
    onCourtExercise: 'Transition Quick Bonus Wash: Transition kills by the Middle Blocker or Pipe count as 3 points in 6v6 scrimmage.',
  },
];

// ============================================================================
// PILLAR 5: COMPLETE TRAINING TIMETABLES (DAILY, WEEKLY, MONTHLY, 3M, 6M, 12M)
// ============================================================================

export interface DailyScheduleBlock {
  minuteWindow: string;
  phaseTitle: string;
  targetRpe: string;
  session90MinSchoolClub: string;
  session120MinProNational: string;
}

export const DAILY_TRAINING_SCHEDULE: DailyScheduleBlock[] = [
  {
    minuteWindow: '00 – 15 min',
    phaseTitle: '1. RAMP Mobility, Tendon Isometrics & Split-Step Reaction',
    targetRpe: 'RPE 4',
    session90MinSchoolClub: 'Dynamic thoracic/ankle prep, band Y-T-W cuff armor, 3×30s Spanish squat, visual drop-ball reaction.',
    session120MinProNational: 'Joint screening, 5×45s Spanish squat analgesia, cuff perturbation, dual-color drop reaction sprints.',
  },
  {
    minuteWindow: '15 – 35 min',
    phaseTitle: '2. Individual Ball Control & Adaptive Weakness Block',
    targetRpe: 'RPE 6',
    session90MinSchoolClub: 'Directional pepper + out-of-system bump-setting + 12m dedicated work on Assessment Priority #1.',
    session120MinProNational: 'Multi-role skill lab: Set/Bump-Set calibration, Float/Spin reception machine, & Priority #1/#2 corrective reps.',
  },
  {
    minuteWindow: '35 – 60 min',
    phaseTitle: '3. Position Transitions & Block-Defense Coupling',
    targetRpe: 'RPE 7',
    session90MinSchoolClub: '3-Passer seam serve-receive -> 4-step pin/quick approach vs controlled single/double block.',
    session120MinProNational: 'High-speed 1st/2nd tempo side-out combos + Pipe/Bic vs live Ball-Setter-Hitter read blockers & seam diggers.',
  },
  {
    minuteWindow: '60 – 82 min',
    phaseTitle: '4. Tactical 6v6 All-Rotations & Defense-to-Attack Wash',
    targetRpe: 'RPE 8–9',
    session90MinSchoolClub: '6v6 First-Ball Side-Out across R1–R6 (must convert 2 of 3 balls to rotate clockwise).',
    session120MinProNational: '35m Tactical Scrimmage: R1/R4 focus + Perimeter vs Rotational switches + "21–21" Red-Zone deuce sets.',
  },
  {
    minuteWindow: '82 – 90 / 120 min',
    phaseTitle: '5. Elevated-HR Serving Gate, Cooldown & Fueling',
    targetRpe: 'RPE 6 -> 2',
    session90MinSchoolClub: '12/15 seam-serve accuracy gate under whistle -> 5m static hip/lat stretch & hydration.',
    session120MinProNational: '20-serve hybrid audit @ 155+ BPM -> parasympathetic breathing, static decompression & 25g protein + 50g carb reload.',
  },
];

export interface WeeklyMicrocycleDay {
  id: string;
  day: string;
  focusTheme: string;
  beginnerPlan: string;
  intermediatePlan: string;
  advancedPlan: string;
}

export const WEEKLY_MICROCYCLE_PLAN: WeeklyMicrocycleDay[] = [
  {
    id: 'mon_tech',
    day: 'Monday',
    focusTheme: 'Serve-Receive Precision & Lower-Body Force',
    beginnerPlan: '75m Court (Serve & Forearm Pass) + 30m Bodyweight Squat/Landing.',
    intermediatePlan: '90m Court (Seam Receive + Tempo Setting) + 45m Trap-Bar/RFESS Lift.',
    advancedPlan: 'AM: 60m Heavy Force Lift + Video · PM: 105m All-Round Reception & Tempo Lab.',
  },
  {
    id: 'tue_sc',
    day: 'Tuesday',
    focusTheme: 'Block-Defense System & Defense-to-Attack Transition',
    beginnerPlan: 'Rest / 20m Wall Control & Mobility.',
    intermediatePlan: '90m Court (Single/Double Read Block, Dig Shadow & Transition Counterattack).',
    advancedPlan: '115m High-Intensity Block-Defense, Emergency Pursuit & 4-Route Transition.',
  },
  {
    id: 'wed_rec',
    day: 'Wednesday',
    focusTheme: 'Active Regeneration, Mobility & Tactical Walkthrough',
    beginnerPlan: '75m Court (4-Step Spiking & 3v3 All-Round Mini-Games).',
    intermediatePlan: '25m Mobility + Tendon/Cuff Prehab + R1–R6 Overlap Board Walkthrough.',
    advancedPlan: '25m Zone-2 Bike Flush + Tissue Care + 30m Opponent Scouting & 6-2/5-1 Study.',
  },
  {
    id: 'thu_plyo',
    day: 'Thursday',
    focusTheme: 'Vertical Plyometrics, Attack Arsenal & 6v6 Wash',
    beginnerPlan: 'Rest / 20m Core, Single-Leg Balance & Reaction Drops.',
    intermediatePlan: '40m Depth/Approach Plyos + 90m 6v6 All-Rotations Competitive Wash.',
    advancedPlan: 'AM: 45m Contrast PAP Speed-Strength · PM: 110m Match-Speed 6v6 Scrimmage.',
  },
  {
    id: 'fri_walk',
    day: 'Friday',
    focusTheme: 'CNS Primer, Hybrid Serving & 21–21 Clutch Scenarios',
    beginnerPlan: '75m Court (6v6 Rotation Rules & 15-pt Practice Sets).',
    intermediatePlan: '65m Crisp Serve-Pass + Low-Jump 21–21 Red-Zone Scenarios.',
    advancedPlan: '60m Arena Sightline Serve-Pass + Double-Sub / Endgame Tactical Rehearsal.',
  },
  {
    id: 'sat_comp',
    day: 'Saturday',
    focusTheme: 'Competition Fixture OR Standardized Assessment',
    beginnerPlan: 'School / Local Match Day + Weekly KPI Check-in.',
    intermediatePlan: 'Regional Tournament / League Fixture + Match Analysis Worksheet.',
    advancedPlan: 'National / Pro Fixture + Post-Match KPI Log & Glycogen/Sleep Protocol.',
  },
  {
    id: 'sun_off',
    day: 'Sunday',
    focusTheme: 'Complete Physiological & Mental Off-Day',
    beginnerPlan: 'Full Rest & Unstructured Recovery.',
    intermediatePlan: 'Full Off-Feet Rest, 8.5h+ Sleep & Adaptive Plan Review.',
    advancedPlan: 'Complete CNS & Tendon Off-Day, Hydration & Next-Week Goal Lock.',
  },
];

export interface MonthlyMesocycleWeek {
  weekNumber: 1 | 2 | 3 | 4;
  phaseName: string;
  volumePct: number;
  intensityPct: number;
  technicalObjective: string;
  physicalObjective: string;
  milestoneDeliverable: string;
}

export const MONTHLY_IMPROVEMENT_MESOCYCLE: MonthlyMesocycleWeek[] = [
  {
    weekNumber: 1,
    phaseName: 'Week 1 · Biomechanical Accumulation & Baseline Audit',
    volumePct: 90,
    intensityPct: 72,
    technicalObjective: 'Isolate spinless toss, split-step timing, Right-Left setting plant, and 4-step R-L-R-L approach.',
    physicalObjective: 'Eccentric landing mechanics, Spanish squat tendon armor & structural strength (3–4×6–8 @ RPE 7.5).',
    milestoneDeliverable: 'Log Baseline 10-Domain Assessment & lock Adaptive Priority #1/#2.',
  },
  {
    weekNumber: 2,
    phaseName: 'Week 2 · Multi-Role Integration & Force Overload',
    volumePct: 95,
    intensityPct: 82,
    technicalObjective: 'Connect 3-passer reception into 1st/2nd tempo attacks + secondary out-of-system setting across R1–R6.',
    physicalObjective: 'Heavy lower-body force (80–86% 1RM) + reactive approach jump stiffness.',
    milestoneDeliverable: 'Zero rotational overlap faults across all 6 rotations in live wash.',
  },
  {
    weekNumber: 3,
    phaseName: 'Week 3 · Game-Speed Tactical Pressure & Overreach',
    volumePct: 85,
    intensityPct: 92,
    technicalObjective: 'High-pressure 6v6 vs committed blocks: Cross/Line/Tip/Tooling + Perimeter/Rotational switches.',
    physicalObjective: 'Contrast PAP complexes + 7s:20s repeat-rally endurance preservation.',
    milestoneDeliverable: 'Achieve ≥ 60% First-Ball Side-Out in competitive scrimmage.',
  },
  {
    weekNumber: 4,
    phaseName: 'Week 4 · Deload Taper, Supercompensation & Re-Evaluation',
    volumePct: 62,
    intensityPct: 88,
    technicalObjective: 'Low-volume crisp serve-pass polish, 21–21 clutch sets, and standardized practical tests.',
    physicalObjective: 'Reduce jump/gym volume by 35% to unlock +2–4cm vertical supercompensation.',
    milestoneDeliverable: 'Log Monthly 10-Domain Evaluation & regenerate next month’s Adaptive Split.',
  },
];

export interface LongTermRoadmapHorizon {
  horizonId: '3_MONTH' | '6_MONTH' | '12_MONTH';
  title: string;
  subtitle: string;
  phases: Array<{
    window: string;
    focusTitle: string;
    technicalMilestones: string;
    physicalMilestones: string;
    tacticalAndAllRoundGoal: string;
    measurablePromotionGate: string;
  }>;
}

export const LONG_TERM_DEVELOPMENT_ROADMAPS: LongTermRoadmapHorizon[] = [
  {
    horizonId: '3_MONTH',
    title: '3-Month Accelerated Skill & All-Round Foundation Programme',
    subtitle: '12-Week Transformation: Eliminate mechanical leaks, establish pain-free jump/shoulder armor, and become a reliable 6-rotation contributor.',
    phases: [
      {
        window: 'Month 1 (Weeks 1–4)',
        focusTitle: 'Clean Contact Mechanics & Movement Base',
        technicalMilestones: 'Zero-spin standing float toss, split-step forearm platform (≥1.85 rating), silent overhead setting window, goofy-foot-free 4-step spike approach.',
        physicalMilestones: 'Valgus-free single-leg stick, ≥11cm ankle dorsiflexion, 4×45s Spanish squat + rotator cuff eccentric armor.',
        tacticalAndAllRoundGoal: 'Master FIVB 6-zone coordinates, legal overlap rules (Rule 7.4), and 4-2 / basic 5-1 home bases.',
        measurablePromotionGate: 'Serve ≥ 80% in-zone · Pass ≥ 1.85 / 3.00 · Zero double-contact set faults.',
      },
      {
        window: 'Month 2 (Weeks 5–8)',
        focusTitle: 'Speed-Strength & Two-Way Skill Coupling',
        technicalMilestones: 'Jump Float seam serving, overhead finger serve-receive, cross vs line wrist control, 3-step double-block closure.',
        physicalMilestones: '+3–5cm approach vertical gain; Trap-Bar 1.5× BW equivalent; < 2.0s net-to-attack hip-turn peel.',
        tacticalAndAllRoundGoal: 'Execute all 6 rotations (R1–R6) in 3-passer serve-receive + Perimeter (6-Back) defense + 6m out-of-system bump-setting.',
        measurablePromotionGate: 'Pass ≥ 2.05 / 3.00 · Hitting Eff ≥ .220 · Effective Blocks ≥ 0.95/set.',
      },
      {
        window: 'Month 3 (Weeks 9–12)',
        focusTitle: 'Competitive Transfer & Pressure Consistency',
        technicalMilestones: 'Disguised high-elbow tip/roll, block-shadow dig positioning, J-stroke/sprawl recovery, secondary jump/hand setting.',
        physicalMilestones: '7s:20s repeat-rally endurance (<4% Set-3 jump drop-off) + sub-190ms split-step visual reaction.',
        tacticalAndAllRoundGoal: 'Play comfortably in at least 3 distinct roles (e.g., OH, OPP, DS/Setter in 6-2) and execute 16s 4R mental reset.',
        measurablePromotionGate: 'Composite All-Round Score ≥ 72/100 (Regional Competition Standard).',
      },
    ],
  },
  {
    horizonId: '6_MONTH',
    title: '6-Month Competitive Multi-Position Development Roadmap',
    subtitle: '24-Week Progression: Bridge from Regional Club starter to high-IQ, multi-tempo Championship All-Round Athlete.',
    phases: [
      {
        window: 'Months 1–2',
        focusTitle: 'Technical Consistency & Structural Strength',
        technicalMilestones: 'Complete Month 1–3 foundations + high-velocity spike absorption and 1st-tempo (51/31) timing.',
        physicalMilestones: 'Build unilateral RFESS + pull-up/landmine upper sling + tendon capacity for 250+ jumps/week.',
        tacticalAndAllRoundGoal: 'Master 6-2 Setter-Hitter duality (setting from back row, attacking/blocking from front row).',
        measurablePromotionGate: 'Set Accuracy ≥ 84% · Pass ≥ 2.15 / 3.00.',
      },
      {
        window: 'Months 3–4',
        focusTitle: 'Advanced Offensive Combinations & Read Defense',
        technicalMilestones: 'Back-row Pipe (Z6) & D-ball (Z1) attacks, Jump Topspin / Hybrid Float serving, Swing-Block footwork.',
        physicalMilestones: 'Contrast PAP speed-strength cycle (+5–7cm cumulative approach vertical jump; GCT < 200ms).',
        tacticalAndAllRoundGoal: 'Seamless live switching between Perimeter, Rotational, and Middle-Up defenses based on opponent scouting.',
        measurablePromotionGate: 'Hitting Eff ≥ .275 · Digs ≥ 3.1/set · Blocks ≥ 1.30/set.',
      },
      {
        window: 'Months 5–6',
        focusTitle: 'Tournament Peak, Scouting Execution & Clutch Mastery',
        technicalMilestones: 'High-hands block tooling/recycling against triple blocks; cold-bench ace/dig execution.',
        physicalMilestones: 'In-season maintenance taper; multi-match weekend glycogen/sleep recovery mastery (ACWR 0.9–1.2).',
        tacticalAndAllRoundGoal: 'Lead floor communication across all 3 rally phases and win ≥ 58% of 20–20 red-zone clutch points.',
        measurablePromotionGate: 'Composite All-Round Score ≥ 83/100 (National Championship Standard).',
      },
    ],
  },
  {
    horizonId: '12_MONTH',
    title: '12-Month Elite International Preparation Macrocycle',
    subtitle: '52-Week Annual Pro Plan: Full Olympic/Pro periodization balancing Off-Season hypertrophy/jump gains, Pre-Season systems, In-Season peaking, and Transition regeneration.',
    phases: [
      {
        window: 'Q1 · Months 1–3 (Off-Season Hypertrophy & Technical Rebuild)',
        focusTitle: 'Anatomical Adaptation, Max Strength & Motor Remodeling',
        technicalMilestones: 'High-rep isolated biomechanics: remodel jump-serve toss/arm-whip, ambidextrous one-arm saves, neutral jump-setting, and 2v2 sand cross-training for 360° court vision.',
        physicalMilestones: '4×/wk gym priority: hypertrophy -> maximal force (Trap-Bar 1.8–2.1× BW) + progressive tendon loading.',
        tacticalAndAllRoundGoal: '2v2 & 3v3 small-sided wash (maximizes touches per hour 3× over 6v6) to sharpen universal all-round instincts.',
        measurablePromotionGate: '+12% lower-body force output + clean high-speed video biomechanics across all 7 skills.',
      },
      {
        window: 'Q2 · Months 4–6 (Pre-Season Power Conversion & Tactical Systems)',
        focusTitle: 'Force-to-Velocity Conversion & Full 5-1 / 6-2 Integration',
        technicalMilestones: '100+ km/h Jump Topspin + late-breaking Jump Float; sub-0.35s 1st-tempo 51/31/Slide + layered Bic combos.',
        physicalMilestones: 'French Contrast PAP plyometrics (+7–10cm vertical peak) + 7s:20s repeat-rally power conditioning.',
        tacticalAndAllRoundGoal: 'Install full R1–R6 playbook, triple-block out-of-system discipline, and opponent Setter/Hitter cue reading.',
        measurablePromotionGate: 'Team FBSO ≥ 63% in pre-season fixtures · Individual Composite ≥ 86/100.',
      },
      {
        window: 'Q3 · Months 7–10 (In-Season League & National Championship)',
        focusTitle: 'Competitive Consistency, Scouting Adaptation & Load Precision',
        technicalMilestones: 'Micro-dosed high-precision serve-pass & video-guided weekly adjustments targeting next opponent’s seams.',
        physicalMilestones: '2×/wk high-intent low-volume lifts (3×3 @ 85%) preserving neuromuscular snap with zero soreness.',
        tacticalAndAllRoundGoal: 'Execute multi-role versatility (OH/OPP/S/L/DS) under championship pressure with < 6% unforced error rate.',
        measurablePromotionGate: 'Pass ≥ 2.42 / 3.00 · Hitting Eff ≥ .335 · Serve ≥ 92% with ≥ 1.5 Ace:Error.',
      },
      {
        window: 'Q4 · Months 11–12 (Championship Peak & Active Regeneration)',
        focusTitle: 'Playoff Taper Supercompensation -> 3-Week Tissue Unload',
        technicalMilestones: 'Peak championship execution in Months 11, followed by 3 weeks of zero-impact movement & mental recharge in Month 12.',
        physicalMilestones: 'Championship 40% volume taper for peak RSI -> Post-season joint/tendon audit & bloodwork/nutrition reset.',
        tacticalAndAllRoundGoal: 'Complete Annual 10-Domain Audit, archive full-season trend graphs, and set next macrocycle targets.',
        measurablePromotionGate: 'Composite All-Round Score ≥ 91/100 (International Pro Standard).',
      },
    ],
  },
];

export interface PracticalAssessmentExercise {
  id: string;
  title: string;
  skillTested: string;
  protocol: string;
  passRubricByTier: Record<DevelopmentTierId, string>;
  linked3DDrillId: DrillId;
}

export const PRACTICAL_ASSESSMENT_EXERCISES: PracticalAssessmentExercise[] = [
  {
    id: 'assess_1_serve',
    title: 'Test 1 · 20-Serve Multi-Zone & Velocity Whistle Audit',
    skillTested: 'Serving (All 5 Types)',
    protocol: '20 consecutive serves under 8s whistle: 5×Z1, 5×Z5, 5×Z5–Z6 Seam, 5×Short Z4.',
    passRubricByTier: {
      BEGINNER: '≥ 15/20 in target halves (75%) via Overhand.',
      INTERMEDIATE: '≥ 17/20 in exact zones (85%) via Standing/Jump Float.',
      ADVANCED: '≥ 18/20 in exact seams (90%) via Jump Float OR ≥ 98 km/h Jump Topspin.',
    },
    linked3DDrillId: 'serve_targets',
  },
  {
    id: 'assess_2_pass',
    title: 'Test 2 · 30-Ball FIVB 3.00 Serve-Receive Trial',
    skillTested: 'Passing & Serve Reception',
    protocol: 'Receive 30 live serves (10×Z5, 10×Z6, 10×Z1) graded strictly 3-2-1-0.',
    passRubricByTier: {
      BEGINNER: '≥ 1.75 / 3.00 vs standing serves.',
      INTERMEDIATE: '≥ 2.10 / 3.00 vs live jump-float serves.',
      ADVANCED: '≥ 2.40 / 3.00 vs mixed 105 km/h jump-spin & float.',
    },
    linked3DDrillId: 'serve_receive',
  },
  {
    id: 'assess_3_set',
    title: 'Test 3 · 24-Ball Front, Back & Out-of-System Setting Gate',
    skillTested: 'Setting & Distribution',
    protocol: '8×Go Z4, 8×Quick Z3, 8×Back-Set Z2 (plus 8×6m out-of-system bump-sets).',
    passRubricByTier: {
      BEGINNER: '≥ 75% playable sets; 0 double-contacts.',
      INTERMEDIATE: '≥ 84% in-tempo accuracy with jump-set.',
      ADVANCED: '≥ 92% tempo precision with unreadable posture.',
    },
    linked3DDrillId: 'setter_precision',
  },
  {
    id: 'assess_4_attack',
    title: 'Test 4 · 25-Swing Cross, Line, Tip & Tooling Efficiency Test',
    skillTested: 'Attacking Effectiveness',
    protocol: '25 swings (18 in-system, 7 out-of-system) vs live double block + 3 defenders.',
    passRubricByTier: {
      BEGINNER: 'Hitting Eff ≥ .155 + clean 4-step footwork.',
      INTERMEDIATE: 'Hitting Eff ≥ .250 across Cross, Line & Tip.',
      ADVANCED: 'Hitting Eff ≥ .320 including Pipe/D-ball & high-hands tools.',
    },
    linked3DDrillId: 'spike_timing',
  },
  {
    id: 'assess_5_block',
    title: 'Test 5 · 15-Rally Single & Double Read-Block Audit',
    skillTested: 'Blocking & Funneling',
    protocol: '15 live rallies vs 3-option setter grading eye sequence, <10cm seam seal & touches.',
    passRubricByTier: {
      BEGINNER: '≥ 11/15 balanced jumps, 0 net faults, ≥ 4 touches.',
      INTERMEDIATE: '≥ 12/15 closed seams + ≥ 6 positive touches/stuffs.',
      ADVANCED: '≥ 14/15 correct reads + ≥ 8 stuffs/controlled Z6 touches.',
    },
    linked3DDrillId: 'net_blocking',
  },
  {
    id: 'assess_6_movement',
    title: 'Test 6 · Transition Speed (<1.7s) & Approach Jump Repeat Test',
    skillTested: 'Court Movement & Athletic Power',
    protocol: 'Time Block-Land -> Hip-Turn -> 3.8m Approach Takeoff + 6×(7s:20s) jump retention.',
    passRubricByTier: {
      BEGINNER: 'Transition < 2.25s · Approach Vertical ≥ 46cm.',
      INTERMEDIATE: 'Transition < 1.90s · Approach Vertical ≥ 62cm (<5% drop).',
      ADVANCED: 'Transition < 1.65s · Approach Vertical ≥ 78–92cm (<3% drop).',
    },
    linked3DDrillId: 'free_practice',
  },
];

// ============================================================================
// PILLAR 6: COMPETITION PREPARATION (ALL 5 TIERS: SCHOOL -> INTERNATIONAL)
// ============================================================================

export interface CompetitionTierGuide {
  tier: CompetitionPathwayTier;
  title: string;
  typicalFormat: string;
  preMatchTimeline: string[];
  opponentScoutingFocus: string[];
  postMatchEvaluationFocus: string;
  tournamentRecoveryProtocol: string;
}

export const COMPETITION_PATHWAY_GUIDE: CompetitionTierGuide[] = [
  {
    tier: 'SCHOOL',
    title: '1. School Competitions',
    typicalFormat: 'Best-of-3 sets (25, 25, 15) · Short 10–12m shared court warm-up',
    preMatchTimeline: [
      'T-90m: Digestible carbohydrate snack (banana/oat bar/toast) + 500ml water.',
      'T-35m: Complete RAMP mobility & Spanish squats in hallway BEFORE court opens.',
      'T-10m: High-touch Serve-and-Pass pairs so every starter contacts 25+ balls pre-whistle.',
    ],
    opponentScoutingFocus: [
      'Spot the 1 weakest serve-receiver and direct 70% of serves into their seam.',
      'Note whether opposing setter dumps on 2nd ball or sets 80% high Z4.',
    ],
    postMatchEvaluationFocus: 'Keep team unforced errors (missed serves + net touches + wild swings) ≤ 5 per set.',
    tournamentRecoveryProtocol: 'Sip water/electrolytes courtside; eat fruit + sandwich within 30m post-match.',
  },
  {
    tier: 'LOCAL',
    title: '2. Local Club & Weekend Tournaments',
    typicalFormat: '4–5 pool/bracket matches in a single day (21 or 25-point sets)',
    preMatchTimeline: [
      'Pack full tournament cooler (rice cakes, fruit, turkey wraps, electrolyte packets — never rely on venue fast food).',
      'T-25m (Match 1): Full 15m RAMP + CNS reaction drops.',
      'T-15m (Matches 2–5): Abbreviated 6m re-activation pulse if gap was > 45 minutes.',
    ],
    opponentScoutingFocus: [
      'Watch 10 rallies of your next opponent while refereeing/resting: chart their #1 hitter’s favorite cross angle and weakest rotation.',
    ],
    postMatchEvaluationFocus: 'Audit energy consistency from Match 1 through Semi/Finals (serve accuracy & communication in late afternoon).',
    tournamentRecoveryProtocol: 'Between matches: take shoes off for 15m legs-elevated rest, consume 30g fast carbs + electrolytes immediately after each match, put dry jersey on.',
  },
  {
    tier: 'REGIONAL',
    title: '3. Regional Championships',
    typicalFormat: '2–3 day seeded pools + Best-of-5 medal brackets',
    preMatchTimeline: [
      'T-150m: 1.5g/kg carb + lean protein pre-match meal.',
      'T-45m: 8-minute tactical whiteboard locking Line vs Cross block protection per opponent pin hitter.',
      'T-20m: Structured 6v6 side-out pulse at full match speed.',
    ],
    opponentScoutingFocus: [
      'Identify opponent’s weakest 2-hitter front-row rotation (usually R4/R5) to unleash aggressive jump-floats.',
      'Track opposing Middle Blocker speed closing to Zone 2 vs Zone 4.',
    ],
    postMatchEvaluationFocus: 'First-Ball Side-Out % (target ≥ 58%) and Dig-to-Kill Transition % (target ≥ 48%).',
    tournamentRecoveryProtocol: 'Day-1 Evening: 25g whey/protein + 70g carbs within 25m of last whistle, 10m contrast shower, lights out for 8.5h+ sleep.',
  },
  {
    tier: 'NATIONAL',
    title: '4. National Championships',
    typicalFormat: 'Best-of-5 FIVB Rules (25, 25, 25, 25, 15) · Large arena depth-perception ceilings',
    preMatchTimeline: [
      'Morning: 25m arena serve-and-pass sightline session under high dome ceiling lights.',
      'T-60m: Video clip review of opposing setter front/back posture tells.',
      'T-25m: Official FIVB timed warm-up (Pepper -> 4m Attack/Block -> 4m Serve -> Starting Lineup).',
    ],
    opponentScoutingFocus: [
      'Rotation-by-rotation setter distribution % (In-System vs Out-of-System).',
      'Opposing jump-servers’ preferred seam corridors across R1–R6.',
    ],
    postMatchEvaluationFocus: 'Rotation +/- differential across all 6 rotations and 20–20 Red-Zone side-out efficiency.',
    tournamentRecoveryProtocol: 'Compression/normatec flush, 6g/kg daily carbohydrate reload, morning jump-RSI readiness check.',
  },
  {
    tier: 'INTERNATIONAL',
    title: '5. International & FIVB Pro Competitions',
    typicalFormat: 'Best-of-5 FIVB + Video Challenge System · Cross-border travel & multi-day pools',
    preMatchTimeline: [
      'D-2: Circadian morning sunlight + meal-clock synchronization to host time zone.',
      'T-75m: Individual CNS priming, Spanish squat tendon analgesia & bench live-stat calibration.',
      'T-15m: Official FIVB march-in, calm breath anchor & Rotation-1 play call.',
    ],
    opponentScoutingFocus: [
      'Detect live mid-set defensive switches (Perimeter <-> Rotational <-> 6-Up).',
      'Disciplined Video Challenge calls (net grazes, block pinky touches, pancake clears).',
    ],
    postMatchEvaluationFocus: 'Complete 10-Domain International KPI Audit: FBSO ≥ 66%, Break-Point ≥ 36%, Hitting Eff ≥ .350.',
    tournamentRecoveryProtocol: 'Strategic double-substitutions + rotation rest in pool play to conserve 20+ jumps/match for knockout medal rounds.',
  },
];

// ============================================================================
// PILLAR 7: MENTAL & LEADERSHIP DEVELOPMENT (ALL 9 PSYCHOLOGICAL MODULES)
// ============================================================================

export interface MentalPillarSpec {
  id: string;
  title: string;
  psychologicalPrinciple: string;
  onCourtProtocol: string;
  dailyPracticeHabit: string;
  clutchCue: string;
}

export const MENTAL_DEVELOPMENT_PROGRAMME: MentalPillarSpec[] = [
  {
    id: 'men_confidence',
    title: '1. Evidence-Based Confidence',
    psychologicalPrinciple: 'Durable confidence is built on logged court percentages, never fragile ego or luck.',
    onCourtProtocol: 'Recall your verified 20-serve / 30-pass training numbers before stepping onto the court.',
    dailyPracticeHabit: 'Record 2 objective pressure executions at the end of every practice.',
    clutchCue: 'Trust the reps you already banked.',
  },
  {
    id: 'men_discipline',
    title: '2. Tactical & Technical Discipline',
    psychologicalPrinciple: 'Championship defense collapses the moment one player abandons their assigned seam to gamble.',
    onCourtProtocol: 'Hold your scouting-assigned block line and defensive base with 100% integrity every rally.',
    dailyPracticeHabit: 'Never let a lazy practice ball hit the floor without a disciplined footwork pursuit.',
    clutchCue: 'Own your 1/6th of the court completely.',
  },
  {
    id: 'men_concentration',
    title: '3. Concentration & The 16-Second 4R Reset',
    psychologicalPrinciple: 'Over 70% of match clock time occurs between rallies — win the 16-second reset window.',
    onCourtProtocol: '1. RELEASE (3s exhale) -> 2. REVIEW (3s tactical fact) -> 3. RESET (4s breath on ball) -> 4. ROUTINE (6s visual read cue).',
    dailyPracticeHabit: 'Mandatory 3-second center-court 6-player huddle touch after every single practice point.',
    clutchCue: 'Flush the last ball — win the next 7 seconds.',
  },
  {
    id: 'men_resilience',
    title: '4. Competitive Resilience ("Next-Ball Bounceback")',
    psychologicalPrinciple: 'Even Olympic MVPs get stuffed or aced; elite resilience prevents 1 error from compounding into a 4-point run.',
    onCourtProtocol: 'After getting aced or blocked, immediately call for the very next serve/set with tall shoulders and explicit seam clarity.',
    dailyPracticeHabit: 'Run "-4 Deficit Comeback Sets" (start practice set down 17–21 and find tactical solutions without panic).',
    clutchCue: 'One error is data; two in a row from frustration is a choice.',
  },
  {
    id: 'men_leadership',
    title: '5. Floor Leadership & Emotional Thermostat',
    psychologicalPrinciple: 'Body language transmits through a team 5× faster than words.',
    onCourtProtocol: 'When momentum dips, slow the huddle breath down; when energy lags, sprint first to the endline and celebrate block touches.',
    dailyPracticeHabit: 'Lead vocal pre-serve front-row hitter callouts from any position on court.',
    clutchCue: 'Shoulders tall, voice calm, eyes connected.',
  },
  {
    id: 'men_teamwork',
    title: '6. Selfless Teamwork & Decoy Commitment',
    psychologicalPrinciple: 'Every pin kill in volleyball is created by a teammate’s pass, cover, or full-effort decoy quick jump.',
    onCourtProtocol: 'Sprint and jump at 100% speed on every Middle/Pipe route even when you know the ball is going elsewhere — your jump pulls a blocker off your teammate.',
    dailyPracticeHabit: 'Point immediately to the passer and decoy middle after scoring a kill.',
    clutchCue: 'Freeze a blocker for your teammate on every rally.',
  },
  {
    id: 'men_communication',
    title: '7. High-Signal 3-Phase Communication',
    psychologicalPrinciple: 'Early 1-word directional calls accelerate teammate reaction by 150+ milliseconds.',
    onCourtProtocol: 'Pre-Serve: "14 Left, 8 Quick, Setter Back!" · Flight: "MINE! SHORT!" · Attack: "LINE OPEN!" / "TWO UP!"',
    dailyPracticeHabit: 'Replay any practice wash point won in silence.',
    clutchCue: 'Early, loud, and specific.',
  },
  {
    id: 'men_sportsmanship',
    title: '8. International Sportsmanship & Composure',
    psychologicalPrinciple: 'Arguing officiating calls hijacks prefrontal cortex decision speed for the next 3 points.',
    onCourtProtocol: 'Leave referee inquiries strictly to the Floor Captain; respect opponents, officials, and teammates unconditionally.',
    dailyPracticeHabit: 'Zero eye-rolls or complaint gestures tolerated on deliberately tight coach line-calls in practice.',
    clutchCue: 'Control the controllables.',
  },
  {
    id: 'men_pressure',
    title: '9. Decision-Making Under Pressure (20–20 Red Zone)',
    psychologicalPrinciple: 'Under deuce adrenaline, smart aggressive swings at high hands beat both timid tips and low-margin line paint.',
    onCourtProtocol: 'Serve aggressive seam targets 1m inside lines; swing fast at high outside block fingers when out-of-system at 24–24.',
    dailyPracticeHabit: 'Finish every team practice with two "21–21 win-by-2" pressure sets.',
    clutchCue: 'Aggressive swing at smart targets.',
  },
];

// ============================================================================
// PILLAR 9: PROFESSIONAL COACHING RESOURCES & EQUIPMENT STANDARDS
// ============================================================================

export interface EquipmentStandardRow {
  category: string;
  youthBeginnerSpec: string;
  clubRegionalSpec: string;
  fivbSeniorProSpec: string;
  coachingRationale: string;
}

export const EQUIPMENT_SPECIFICATIONS_TABLE: EquipmentStandardRow[] = [
  {
    category: 'Volleyball Weight & Pressure',
    youthBeginnerSpec: 'U12 Lite: 200–220g · 0.28 kgf/cm²',
    clubRegionalSpec: 'Size 5 Microfiber: 260–280g · 65–67cm',
    fivbSeniorProSpec: 'FIVB Official (V200W): 260–280g · 0.300–0.325 kgf/cm² (4.26–4.61 psi)',
    coachingRationale: 'Correct inflation ensures true float-vortex physics and protects youth thumbs during overhead setting.',
  },
  {
    category: 'Official Net Heights',
    youthBeginnerSpec: 'U12/U13: 2.00m – 2.15m',
    clubRegionalSpec: 'U15/U16: 2.20m (W) / 2.24m–2.35m (M)',
    fivbSeniorProSpec: 'Women: 2.24m · Men: 2.43m · 1.80m antennas at 9.00m sidelines',
    coachingRationale: 'Antennas define legal crossing space; always train pin hitters with antennas mounted.',
  },
  {
    category: 'Court Footwear & Protection',
    youthBeginnerSpec: 'Gum-rubber court shoe + high-density EVA knee pads',
    clubRegionalSpec: 'Lateral-outrigger volleyball shoe + contoured knee pads',
    fivbSeniorProSpec: 'Dual-density forefoot cushioning + torsional shank + ankle brace/tape if prior sprain',
    coachingRationale: 'Never wear flared-heel running shoes on court (high lateral inversion sprain risk).',
  },
];

export interface CoachingCueTranslation {
  skillContext: string;
  ineffectiveInternalCue: string;
  worldClassExternalCue: string;
  motorLearningWhy: string;
}

export const COACHING_CUE_DICTIONARY: CoachingCueTranslation[] = [
  {
    skillContext: 'Serve-Receive Platform',
    ineffectiveInternalCue: '"Extend elbows 180° and internally rotate shoulders."',
    worldClassExternalCue: '"Point thumbs to the hardwood and angle your backboard to the Setter’s right ear."',
    motorLearningWhy: 'External focus cues improve accuracy and retention by ~20% under match pressure.',
  },
  {
    skillContext: 'Approach Vertical Jump',
    ineffectiveInternalCue: '"Extend hip, knee, and ankle joints rapidly."',
    worldClassExternalCue: '"Crack the floor on your last two steps and drive your head toward the arena rafters."',
    motorLearningWhy: 'Ground-reaction + external ceiling target unlocks immediate +2–3.5cm jump height.',
  },
  {
    skillContext: 'Float Serve Knuckle',
    ineffectiveInternalCue: '"Prevent wrist flexion at ball impact."',
    worldClassExternalCue: '"Punch straight through the air-valve with a wooden paddle and freeze your palm."',
    motorLearningWhy: 'Produces <0.5 rev/s spinless impact cleanly.',
  },
  {
    skillContext: 'Net Block Penetration',
    ineffectiveInternalCue: '"Flex shoulders and pike trunk at jump apex."',
    worldClassExternalCue: '"Slide all 10 fingers over the tape and point both thumbs at Zone 6."',
    motorLearningWhy: 'Eliminates downward net-slapping faults and angles deflections inside opponent court.',
  },
];

export interface WeeklyCoachChecklistItem {
  id: string;
  category: 'Technical' | 'Physical & Load' | 'Tactical' | 'Mental';
  item: string;
}

export const WEEKLY_COACH_ASSESSMENT_CHECKLIST: WeeklyCoachChecklistItem[] = [
  { id: 'wc_1', category: 'Technical', item: 'Graded ≥ 30 live serve-receive passes on 0–3 FIVB scale' },
  { id: 'wc_2', category: 'Technical', item: 'Completed 20-serve multi-zone whistle audit at ≥ 150 BPM' },
  { id: 'wc_3', category: 'Technical', item: 'Practiced secondary out-of-system setting + both pin & back-row swings' },
  { id: 'wc_4', category: 'Physical & Load', item: 'Completed Spanish squat patellar tendon + Y-T-W rotator cuff armor (3×)' },
  { id: 'wc_5', category: 'Physical & Load', item: 'Maintained 8.5h+ sleep, hydration & safe jump load (ACWR 0.85–1.25)' },
  { id: 'wc_6', category: 'Tactical', item: 'Rehearsed all 6 rotations (R1–R6) + Perimeter & Rotational defense switches' },
  { id: 'wc_7', category: 'Mental', item: 'Executed 16s 4R huddle reset & played ≥ 2 "21–21" red-zone pressure sets' },
  { id: 'wc_8', category: 'Mental', item: 'Logged Weekly 10-Domain Assessment to update Adaptive Session Split' },
];
