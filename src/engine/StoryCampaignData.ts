import { ArenaId, AIDifficulty, MatchRulesConfig } from './Types';

export interface StoryChapterDialogue {
  speaker: string;
  roleLabel: string;
  side: 'ALLY' | 'RIVAL' | 'COACH';
  line: string;
}

export interface StoryChapterSpec {
  id: string;
  chapterNumber: number;
  stageBadge: 'HIGH SCHOOL' | 'LOCAL CLUB' | 'REGIONAL' | 'NATIONAL CUP' | 'PRO LEAGUE' | 'CONTINENTAL' | 'NATIONAL TEAM' | 'WORLD STAGE';
  title: string;
  subtitle: string;
  rivalName: string;
  rivalRoleSummary: string;
  opponentTeamId: string;
  arenaId: ArenaId;
  difficulty: AIDifficulty;
  rules: MatchRulesConfig;
  objectiveSummary: string;
  tacticalTip: string;
  bondPartnerId: string;
  bondPartnerName: string;
  bondPartnerRole: string;
  rewardVP: number;
  rewardXP: number;
  dialogues: StoryChapterDialogue[];
}

export interface RankedDivisionSpec {
  id: string;
  name: string;
  minRating: number;
  maxRating: number;
  accentHex: string;
  aiDifficulty: AIDifficulty;
  badgeCode: string;
  winDelta: number;
  lossDelta: number;
}

export const RANKED_DIVISIONS: RankedDivisionSpec[] = [
  {
    id: 'rookie_bronze',
    name: 'Bronze Challenger',
    minRating: 0,
    maxRating: 599,
    accentHex: '#D97706',
    aiDifficulty: AIDifficulty.BEGINNER,
    badgeCode: 'BRZ',
    winDelta: 45,
    lossDelta: 8, // Positive early-climb participation bonus in Bronze so newcomers always upgrade from 0 RP
  },
  {
    id: 'silver_contender',
    name: 'Silver Contender',
    minRating: 600,
    maxRating: 1199,
    accentHex: '#94A3B8',
    aiDifficulty: AIDifficulty.AMATEUR,
    badgeCode: 'SLV',
    winDelta: 38,
    lossDelta: -10,
  },
  {
    id: 'gold_varsity',
    name: 'Gold Tactician',
    minRating: 1200,
    maxRating: 1619,
    accentHex: '#FACC15',
    aiDifficulty: AIDifficulty.INTERMEDIATE,
    badgeCode: 'GLD',
    winDelta: 32,
    lossDelta: -14,
  },
  {
    id: 'platinum_ace',
    name: 'Platinum Spiker',
    minRating: 1620,
    maxRating: 1829,
    accentHex: '#38BDF8',
    aiDifficulty: AIDifficulty.ADVANCED,
    badgeCode: 'PLT',
    winDelta: 28,
    lossDelta: -16,
  },
  {
    id: 'diamond_pro',
    name: 'Diamond Premier',
    minRating: 1830,
    maxRating: 2049,
    accentHex: '#818CF8',
    aiDifficulty: AIDifficulty.PROFESSIONAL,
    badgeCode: 'DIA',
    winDelta: 24,
    lossDelta: -18,
  },
  {
    id: 'world_cross_master',
    name: 'World Cross Icon',
    minRating: 2050,
    maxRating: 9999,
    accentHex: '#F97316',
    aiDifficulty: AIDifficulty.ELITE,
    badgeCode: 'WCI',
    winDelta: 20,
    lossDelta: -20,
  },
];

export function resolveRankedDivision(rating: number): RankedDivisionSpec {
  for (let i = RANKED_DIVISIONS.length - 1; i >= 0; i--) {
    if (rating >= RANKED_DIVISIONS[i].minRating) {
      return RANKED_DIVISIONS[i];
    }
  }
  return RANKED_DIVISIONS[0];
}

export const STORY_CHAPTERS: StoryChapterSpec[] = [
  {
    id: 'ch1_school_tryouts',
    chapterNumber: 1,
    stageBadge: 'HIGH SCHOOL',
    title: 'First Step Onto Hardwood',
    subtitle: 'Coastal High Varsity Scrimmage · Prove your timing & first-touch control',
    rivalName: 'Renji Sato (#4 OH)',
    rivalRoleSummary: 'Varsity Senior Captain · Crisp float serves & cross-court angles',
    opponentTeamId: 'la_breakers',
    arenaId: ArenaId.COMMUNITY_HALL,
    difficulty: AIDifficulty.BEGINNER,
    rules: {
      setsToWin: 1,
      pointsPerSet: 15,
      decidingSetPoints: 15,
      netHeightMeters: 2.43,
      enableLibero: true,
      enableRotationFaults: true,
    },
    objectiveSummary: 'Win the 15-point varsity trial set using clean passes and timed apex swings.',
    tacticalTip: 'Watch the ball apex before pressing Spike — hitting at peak jump height triggers PERFECT / BOOM contact.',
    bondPartnerId: ' setter_mentor',
    bondPartnerName: 'Haruto Takeda',
    bondPartnerRole: 'Starting Setter (S)',
    rewardVP: 180,
    rewardXP: 320,
    dialogues: [
      {
        speaker: 'Coach K. Vance',
        roleLabel: 'Head Coach',
        side: 'COACH',
        line: 'Raw jump height means nothing if your platform shanks the serve. Give Haruto a clean 3-point pass first.',
      },
      {
        speaker: 'Renji Sato',
        roleLabel: 'Varsity Captain',
        side: 'RIVAL',
        line: 'Everyone talks about your vertical. Let us see if you can read a float serve under pressure!',
      },
      {
        speaker: 'Haruto Takeda',
        roleLabel: 'Team Setter',
        side: 'ALLY',
        line: 'Get the pass near the net zone and call your tempo. I will put the ball right in your strike window.',
      },
    ],
  },
  {
    id: 'ch2_local_district',
    chapterNumber: 2,
    stageBadge: 'LOCAL CLUB',
    title: 'Iron Wall of the District',
    subtitle: 'Municipal Club Opener · Breaking a disciplined front-row block',
    rivalName: 'Marek Kowalski (#12 MB)',
    rivalRoleSummary: '2.06m Middle Blocker · Fast lateral closing & stuff-block timing',
    opponentTeamId: 'warsaw_hussars',
    arenaId: ArenaId.COMMUNITY_HALL,
    difficulty: AIDifficulty.AMATEUR,
    rules: {
      setsToWin: 1,
      pointsPerSet: 15,
      decidingSetPoints: 15,
      netHeightMeters: 2.43,
      enableLibero: true,
      enableRotationFaults: true,
    },
    objectiveSummary: 'Defeat Warsaw District Club by mixing Quick Sets, Back Sets, and line/feint shots.',
    tacticalTip: 'Hold Left/Right/Forward during Spike or Set to vary between Quick Middle, Back-Set Opposite, Cross-Court, and Soft Tip.',
    bondPartnerId: 'mb_anchor',
    bondPartnerName: 'Daisuke Mori',
    bondPartnerRole: 'Middle Blocker (MB)',
    rewardVP: 220,
    rewardXP: 420,
    dialogues: [
      {
        speaker: 'Marek Kowalski',
        roleLabel: 'Warsaw Blocker',
        side: 'RIVAL',
        line: 'Force every set to the left pin and our double block will shut the door all afternoon.',
      },
      {
        speaker: 'Daisuke Mori',
        roleLabel: 'Middle Blocker',
        side: 'ALLY',
        line: 'Use me as a 1st-tempo decoy in the middle! Freeze their blocker for half a second and the line opens wide.',
      },
    ],
  },
  {
    id: 'ch3_regional_qualifier',
    chapterNumber: 3,
    stageBadge: 'REGIONAL',
    title: 'Speed vs. Floor Defense',
    subtitle: 'Regional Qualifier Final · Relentless rallies against elite floor coverage',
    rivalName: 'Seung-min Oh (#4 L)',
    rivalRoleSummary: 'Regional Best Libero · Split-step digs & Defensive Instinct saves',
    opponentTeamId: 'seoul_phoenix',
    arenaId: ArenaId.COMMUNITY_HALL,
    difficulty: AIDifficulty.INTERMEDIATE,
    rules: {
      setsToWin: 1,
      pointsPerSet: 21,
      decidingSetPoints: 15,
      netHeightMeters: 2.43,
      enableLibero: true,
      enableRotationFaults: true,
    },
    objectiveSummary: 'Win a 21-point Regional Final against Seoul Spikers’ high-speed defensive transitions.',
    tacticalTip: 'Build your Momentum Gauge through clean digs and rallies, then trigger your Special Ability [E / Ability] at the decisive moment.',
    bondPartnerId: 'libero_ace',
    bondPartnerName: 'Kaito Nishida',
    bondPartnerRole: 'Libero (L)',
    rewardVP: 280,
    rewardXP: 520,
    dialogues: [
      {
        speaker: 'Seung-min Oh',
        roleLabel: 'Seoul Libero',
        side: 'RIVAL',
        line: 'No ball hits our Taraflex uncontested. You will have to swing three, four, five times to earn one point.',
      },
      {
        speaker: 'Kaito Nishida',
        roleLabel: 'Team Libero',
        side: 'ALLY',
        line: 'Stay patient in transition! Cover our hitters for block rebounds and reset the 3-touch rhythm.',
      },
    ],
  },
  {
    id: 'ch4_national_cup',
    chapterNumber: 4,
    stageBadge: 'NATIONAL CUP',
    title: 'Thunder From the Service Line',
    subtitle: 'National Invitational Quarterfinal · Surviving 115 km/h jump serves',
    rivalName: 'Bastien Moreau (#4 OPP)',
    rivalRoleSummary: '2.06m Opposite Striker · Heavy topspin jump serves & back-row pipes',
    opponentTeamId: 'paris_lumiere',
    arenaId: ArenaId.METRO_DOME,
    difficulty: AIDifficulty.INTERMEDIATE,
    rules: {
      setsToWin: 2,
      pointsPerSet: 15,
      decidingSetPoints: 15,
      netHeightMeters: 2.43,
      enableLibero: true,
      enableRotationFaults: true,
    },
    objectiveSummary: 'Win a Best-of-3 (15-pt sets) National Cup clash under bright arena spotlights.',
    tacticalTip: 'Move into the landing reticle early on heavy jump serves and cushion the platform toward the setter.',
    bondPartnerId: 'opp_cannon',
    bondPartnerName: 'Lucas Andrade',
    bondPartnerRole: 'Opposite Hitter (OPP)',
    rewardVP: 340,
    rewardXP: 650,
    dialogues: [
      {
        speaker: 'Bastien Moreau',
        roleLabel: 'Paris Opposite',
        side: 'RIVAL',
        line: 'Welcome to a real arena. Watch how fast the ball drops under stadium lights!',
      },
      {
        speaker: 'Coach K. Vance',
        roleLabel: 'Head Coach',
        side: 'COACH',
        line: 'Hold your serve-receive seams tight. Once we side-out, pressure their Zone 1-6 seam with float and topspin!',
      },
    ],
  },
  {
    id: 'ch5_pro_debut',
    chapterNumber: 5,
    stageBadge: 'PRO LEAGUE',
    title: 'SuperLega Spotlight',
    subtitle: 'Pro Division Debut · Tactical chess against European champions',
    rivalName: 'Lorenzo Conti (#6 S)',
    rivalRoleSummary: 'Master Playmaker · Disguised quick sets, pipes & pinpoint float serves',
    opponentTeamId: 'milano_azzurri',
    arenaId: ArenaId.METRO_DOME,
    difficulty: AIDifficulty.ADVANCED,
    rules: {
      setsToWin: 2,
      pointsPerSet: 15,
      decidingSetPoints: 15,
      netHeightMeters: 2.43,
      enableLibero: true,
      enableRotationFaults: true,
    },
    objectiveSummary: 'Outsmart Milano Azzurri in a Best-of-3 pro fixture.',
    tacticalTip: 'Read the setter’s posture before jumping to block — jumping too early opens the straight line.',
    bondPartnerId: 'setter_mentor',
    bondPartnerName: 'Haruto Takeda',
    bondPartnerRole: 'Starting Setter (S)',
    rewardVP: 420,
    rewardXP: 780,
    dialogues: [
      {
        speaker: 'Lorenzo Conti',
        roleLabel: 'Milano Captain',
        side: 'RIVAL',
        line: 'In the pros, athleticism alone gets read in two rotations. Show me your court IQ.',
      },
      {
        speaker: 'Haruto Takeda',
        roleLabel: 'Team Setter',
        side: 'ALLY',
        line: 'Our chemistry is locked in now. Watch my quick-tempo signal when the pass is on the net!',
      },
    ],
  },
  {
    id: 'ch6_continental_semi',
    chapterNumber: 6,
    stageBadge: 'CONTINENTAL',
    title: 'Carnival of Altitude',
    subtitle: 'Continental Club Semifinal · Explosive verticality vs São Paulo',
    rivalName: 'Thiago Silva (#9 OH)',
    rivalRoleSummary: '3.58m Spike Reach · High-altitude cross-court bombs & wipe shots',
    opponentTeamId: 'sao_paulo_sol',
    arenaId: ArenaId.OLYMPIC_GRAND,
    difficulty: AIDifficulty.ADVANCED,
    rules: {
      setsToWin: 2,
      pointsPerSet: 21,
      decidingSetPoints: 15,
      netHeightMeters: 2.43,
      enableLibero: true,
      enableRotationFaults: true,
    },
    objectiveSummary: 'Defeat São Paulo Sol in Best-of-3 (21-pt sets) at OTC Grand Championship Arena.',
    tacticalTip: 'Time coordinated double blocks at the net antenna and counterattack fast before their block sets.',
    bondPartnerId: 'mb_anchor',
    bondPartnerName: 'Daisuke Mori',
    bondPartnerRole: 'Middle Blocker (MB)',
    rewardVP: 500,
    rewardXP: 920,
    dialogues: [
      {
        speaker: 'Thiago Silva',
        roleLabel: 'São Paulo Ace',
        side: 'RIVAL',
        line: 'Sixteen thousand fans roaring and the ball flying at 120 km/h — this is where legends are made!',
      },
      {
        speaker: 'Daisuke Mori',
        roleLabel: 'Middle Blocker',
        side: 'ALLY',
        line: 'I am closing every pin block with you. Seal the cross, let Kaito dig the line!',
      },
    ],
  },
  {
    id: 'ch7_national_callup',
    chapterNumber: 7,
    stageBadge: 'NATIONAL TEAM',
    title: 'Lightning of Tokyo',
    subtitle: 'International Grand Prix · Ultra-fast minus-tempo combinations',
    rivalName: 'Kenji Takahashi (#14 OH)',
    rivalRoleSummary: 'Tokyo Raijin Superstar · Rapid minus-tempo combos & acrobatic floor saves',
    opponentTeamId: 'tokyo_raijin',
    arenaId: ArenaId.OLYMPIC_GRAND,
    difficulty: AIDifficulty.PROFESSIONAL,
    rules: {
      setsToWin: 2,
      pointsPerSet: 21,
      decidingSetPoints: 15,
      netHeightMeters: 2.43,
      enableLibero: true,
      enableRotationFaults: true,
    },
    objectiveSummary: 'Triumph over Tokyo Raijin’s blazing combination offense.',
    tacticalTip: 'Disrupt their 1st-tempo quick attacks with aggressive targeted serves so their setter is forced off the net.',
    bondPartnerId: 'libero_ace',
    bondPartnerName: 'Kaito Nishida',
    bondPartnerRole: 'Libero (L)',
    rewardVP: 620,
    rewardXP: 1150,
    dialogues: [
      {
        speaker: 'Kenji Takahashi',
        roleLabel: 'Tokyo Raijin Ace',
        side: 'RIVAL',
        line: 'Blink on our first pass and four hitters are already airborne. Keep up if you can!',
      },
      {
        speaker: 'Coach K. Vance',
        roleLabel: 'National Coach',
        side: 'COACH',
        line: 'Serve tough into their seams to break their minus-tempo rhythm, then unleash our own combo offense!',
      },
    ],
  },
  {
    id: 'ch8_world_grand_final',
    chapterNumber: 8,
    stageBadge: 'WORLD STAGE',
    title: 'Crown of the World Cross',
    subtitle: 'World Championship Final · Full Championship Showdown',
    rivalName: 'Viktor Novak (#1 OPP)',
    rivalRoleSummary: 'World MVP · Power Spike & Ultimate Block mastery across all 6 rotations',
    opponentTeamId: 'ankara_stars',
    arenaId: ArenaId.OLYMPIC_GRAND,
    difficulty: AIDifficulty.ELITE,
    rules: {
      setsToWin: 2,
      pointsPerSet: 25,
      decidingSetPoints: 15,
      netHeightMeters: 2.43,
      enableLibero: true,
      enableRotationFaults: true,
    },
    objectiveSummary: 'Capture the World Championship Trophy in a full 25-point Best-of-3 Final.',
    tacticalTip: 'Combine every tool: precision jump serves, 3-point receives, tempo sets, double blocks, diving saves, and timed Special Abilities.',
    bondPartnerId: 'opp_cannon',
    bondPartnerName: 'Lucas Andrade',
    bondPartnerRole: 'Opposite Hitter (OPP)',
    rewardVP: 900,
    rewardXP: 1600,
    dialogues: [
      {
        speaker: 'Viktor Novak',
        roleLabel: 'World Champion',
        side: 'RIVAL',
        line: 'From high-school gyms to the World Final. Show the entire stadium everything you have built!',
      },
      {
        speaker: 'Haruto Takeda',
        roleLabel: 'Captain & Setter',
        side: 'ALLY',
        line: 'Every pass, every block, every dive brought us here. One last match — let us take the crown together!',
      },
    ],
  },
];
