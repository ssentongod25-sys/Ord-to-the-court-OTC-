import { AIDifficulty, ArenaId, DailyChallengeSpec } from './Types';

export const DAILY_SWEEP_BONUS_VP = 120;
export const DAILY_SWEEP_BONUS_XP = 250;

const SLOT_1_STREAKS: DailyChallengeSpec[] = [
  {
    id: 'daily_10_serve_streak',
    title: '10-Serve Streak',
    shortLabel: '10 Target Serves · Miss Resets',
    description:
      'Land 10 consecutive serves inside the illuminated court target ring before time expires. Any net fault or missed ring resets your streak to zero.',
    type: 'serve_streak',
    timeLimitSec: 135,
    targetCount: 10,
    resetOnMiss: true,
    rewardVP: 150,
    rewardXP: 280,
    difficulty: AIDifficulty.INTERMEDIATE,
    arenaId: ArenaId.TRAINING_LAB,
    visualKey: 'serve',
  },
  {
    id: 'daily_6_ace_streak',
    title: '6-Serve Precision Run',
    shortLabel: '6 Consecutive Deep Corner Serves',
    description:
      'Thread 6 consecutive serves into shifting endline corner rings under clock pressure without a single miss.',
    type: 'serve_streak',
    timeLimitSec: 95,
    targetCount: 6,
    resetOnMiss: true,
    rewardVP: 125,
    rewardXP: 230,
    difficulty: AIDifficulty.ADVANCED,
    arenaId: ArenaId.METRO_DOME,
    visualKey: 'serve',
  },
];

const SLOT_2_TACTICAL: DailyChallengeSpec[] = [
  {
    id: 'daily_iron_wall_blocks',
    title: 'Iron Wall Block Blitz',
    shortLabel: '3 Net Stuff Blocks · 110s',
    description:
      'Read the opposing setter from Front-Center Zone 3 and record 3 stuff blocks before the clock runs out.',
    type: 'block_blitz',
    timeLimitSec: 110,
    targetCount: 3,
    resetOnMiss: false,
    rewardVP: 135,
    rewardXP: 240,
    difficulty: AIDifficulty.ADVANCED,
    arenaId: ArenaId.OLYMPIC_GRAND,
    visualKey: 'block',
  },
  {
    id: 'daily_libero_streak',
    title: '5-Pass Platform Streak',
    shortLabel: '5 Dime Passes in a Row',
    description:
      'Absorb heavy opponent serves and deliver 5 consecutive first-touch passes cleanly into the Setter target ring.',
    type: 'receive_streak',
    timeLimitSec: 105,
    targetCount: 5,
    resetOnMiss: true,
    rewardVP: 130,
    rewardXP: 235,
    difficulty: AIDifficulty.ADVANCED,
    arenaId: ArenaId.COMMUNITY_HALL,
    visualKey: 'lab',
  },
  {
    id: 'daily_setter_tempo',
    title: 'Setter Tempo Clinic',
    shortLabel: '6 Overhead Sets · 100s',
    description:
      'Command second-ball distribution at the net and deliver 6 crisp overhead sets to front-row hitters before time runs out.',
    type: 'setter_clinic',
    timeLimitSec: 100,
    targetCount: 6,
    resetOnMiss: false,
    rewardVP: 120,
    rewardXP: 220,
    difficulty: AIDifficulty.INTERMEDIATE,
    arenaId: ArenaId.TRAINING_LAB,
    visualKey: 'lab',
  },
];

const SLOT_3_CLUTCH: DailyChallengeSpec[] = [
  {
    id: 'daily_tiebreak_comeback',
    title: 'Set 5 Comeback (11–13)',
    shortLabel: 'Win Deciding Set Down 11–13',
    description:
      'Enter a deciding 5th set trailing 11–13 against opponent serve. Rally back and win by 2 before the 3-minute buzzer.',
    type: 'clutch_comeback',
    timeLimitSec: 180,
    targetCount: 1,
    resetOnMiss: false,
    rewardVP: 175,
    rewardXP: 320,
    difficulty: AIDifficulty.PROFESSIONAL,
    arenaId: ArenaId.OLYMPIC_GRAND,
    visualKey: 'spike',
  },
  {
    id: 'daily_cross_court_cannon',
    title: 'Cross-Court Spike Blitz',
    shortLabel: '5 Target-Zone Kills · 120s',
    description:
      'Soar above the block and hammer 5 attack kills inside the highlighted court target ring within two minutes.',
    type: 'spike_streak',
    timeLimitSec: 120,
    targetCount: 5,
    resetOnMiss: false,
    rewardVP: 145,
    rewardXP: 260,
    difficulty: AIDifficulty.ADVANCED,
    arenaId: ArenaId.METRO_DOME,
    visualKey: 'spike',
  },
];

export function getLocalDateKey(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getSecondsUntilNextDailyReset(now: Date = new Date()): number {
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0);
  return Math.max(0, Math.floor((tomorrow.getTime() - now.getTime()) / 1000));
}

export function formatCountdownHMS(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatTimerMMSS(totalSeconds: number): string {
  const s = Math.max(0, Math.ceil(totalSeconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function hashDateKey(dateKey: string): number {
  let h = 2166136261;
  for (let i = 0; i < dateKey.length; i++) {
    h ^= dateKey.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/**
 * Deterministically selects 3 distinct Daily Challenges for any YYYY-MM-DD calendar date.
 * Always features '10-Serve Streak' on odd day-of-month dates (including 2026-10-27) so players can test it immediately.
 */
export function getDailyChallengesForDate(dateKey: string): DailyChallengeSpec[] {
  const dayNum = Number(dateKey.split('-')[2] || 1);
  const seed = hashDateKey(dateKey);

  const c1 = dayNum % 2 === 1 ? SLOT_1_STREAKS[0] : SLOT_1_STREAKS[seed % SLOT_1_STREAKS.length];
  const c2 = SLOT_2_TACTICAL[seed % SLOT_2_TACTICAL.length];
  const c3 = SLOT_3_CLUTCH[(seed >> 3) % SLOT_3_CLUTCH.length];

  return [c1, c2, c3];
}
