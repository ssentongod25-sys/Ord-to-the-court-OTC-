import React, { useState } from 'react';
import aaaRefFemaleImg from '../assets/images/aaa_reference_female_athlete_1793624949874.jpg';
import aaaRefMaleImg from '../assets/images/aaa_reference_volleyball_athlete_1793624932517.jpg';
import arenaBeachImg from '../assets/images/arena_beach_stadium_1793102638940.jpg';
import arenaCoastalImg from '../assets/images/arena_coastal_hall_1793098072224.jpg';
import arenaMetroImg from '../assets/images/arena_metro_dome_1793098069436.jpg';
import arenaOlympicImg from '../assets/images/arena_olympic_grand_1793098068422.jpg';
import arenaTrainingImg from '../assets/images/arena_training_lab_1793098073219.jpg';
import challengeBlockImg from '../assets/images/challenge_net_block_1793098076867.jpg';
import challengeServeImg from '../assets/images/challenge_serve_streak_1793098076791.jpg';
import heroSpikeImg from '../assets/images/hero_championship_spike_1793098067272.jpg';
import careerAthleteImg from '../assets/images/mode_career_athlete_1793098074269.jpg';
import worldCupTrophyImg from '../assets/images/mode_world_cup_trophy_1793098074452.jpg';
import { ArenaId, KitColors } from '../engine/Types';

export const GAME_IMAGES = {
  heroSpike: heroSpikeImg,
  careerAthlete: careerAthleteImg,
  aaaRefMale: aaaRefMaleImg,
  aaaRefFemale: aaaRefFemaleImg,
  worldCupTrophy: worldCupTrophyImg,
  challengeServe: challengeServeImg,
  challengeBlock: challengeBlockImg,
  arenaOlympic: arenaOlympicImg,
  arenaMetro: arenaMetroImg,
  arenaCoastal: arenaCoastalImg,
  arenaTraining: arenaTrainingImg,
  arenaBeach: arenaBeachImg,
} as const;

export function getArenaPhoto(arenaId: ArenaId): string {
  switch (arenaId) {
    case ArenaId.OLYMPIC_GRAND:
      return GAME_IMAGES.arenaOlympic;
    case ArenaId.METRO_DOME:
      return GAME_IMAGES.arenaMetro;
    case ArenaId.COMMUNITY_HALL:
      return GAME_IMAGES.arenaCoastal;
    case ArenaId.BEACH_PRO:
      return GAME_IMAGES.arenaBeach;
    case ArenaId.TRAINING_LAB:
    default:
      return GAME_IMAGES.arenaTraining;
  }
}

export function getChallengePhoto(key: 'serve' | 'block' | 'spike' | 'lab'): string {
  switch (key) {
    case 'serve':
      return GAME_IMAGES.challengeServe;
    case 'block':
      return GAME_IMAGES.challengeBlock;
    case 'spike':
      return GAME_IMAGES.heroSpike;
    case 'lab':
    default:
      return GAME_IMAGES.arenaTraining;
  }
}

interface VisualPhotoProps {
  src: string;
  alt: string;
  className?: string;
  scrim?: 'bottom' | 'left' | 'full' | 'none';
}

export const VisualPhoto: React.FC<VisualPhotoProps> = ({
  src,
  alt,
  className = '',
  scrim = 'bottom',
}) => {
  const [failed, setFailed] = useState(false);

  return (
    <div className={`relative overflow-hidden bg-[#0A1324] ${className}`}>
      {!failed ? (
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#0F1E3A] to-[#08101E]">
          <svg className="w-12 h-12 text-sky-400/50" viewBox="0 0 48 48" fill="none">
            <circle cx="24" cy="24" r="18" stroke="currentColor" strokeWidth="2.5" />
            <path d="M10 18C18 22 30 22 38 18" stroke="currentColor" strokeWidth="2" />
            <path d="M12 31C20 26 28 26 36 31" stroke="currentColor" strokeWidth="2" />
            <path d="M24 6V42" stroke="currentColor" strokeWidth="2" />
          </svg>
        </div>
      )}
      {scrim === 'bottom' && (
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#070D19] via-[#070D19]/45 to-transparent" />
      )}
      {scrim === 'left' && (
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#070D19]/95 via-[#070D19]/55 to-transparent" />
      )}
      {scrim === 'full' && (
        <div className="pointer-events-none absolute inset-0 bg-[#070D19]/55" />
      )}
    </div>
  );
};

/**
 * Circular Overall Rating Gauge (matching the top-right 82 OVR ring in the reference design)
 */
export const CircularOvrGauge: React.FC<{ rating: number; size?: number; label?: string }> = ({
  rating,
  size = 86,
  label = 'OVR',
}) => {
  const stroke = 6;
  const r = (size - stroke * 2) / 2;
  const circ = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, rating)) / 99;
  const dashOffset = circ * (1 - pct);

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="#081121"
          stroke="rgba(56, 189, 248, 0.18)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="#38BDF8"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={dashOffset}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
        <span className="text-[10px] text-slate-400 font-medium">{label}</span>
        <span className="text-2xl font-display font-bold text-white font-mono-tabular mt-0.5">
          {rating}
        </span>
      </div>
    </div>
  );
};

/**
 * Hexagonal Account Level Shield (matching the Player Level panel in the reference design)
 */
export const LevelShieldBadge: React.FC<{ level: number; size?: 'sm' | 'lg' }> = ({
  level,
  size = 'lg',
}) => {
  const dim = size === 'lg' ? 'w-20 h-22' : 'w-11 h-12';
  return (
    <div className={`relative inline-flex items-center justify-center shrink-0 ${dim}`}>
      <svg viewBox="0 0 80 88" className="w-full h-full">
        <polygon
          points="40,3 75,21 75,65 40,85 5,65 5,21"
          fill="#0D1F3C"
          stroke="#38BDF8"
          strokeWidth="3"
        />
        <polygon
          points="40,10 68,25 68,61 40,77 12,61 12,25"
          fill="#09152B"
          stroke="#F59E0B"
          strokeWidth="1.4"
          strokeOpacity="0.65"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
        {size === 'lg' && <span className="text-[10px] text-sky-300 font-medium">Level</span>}
        <span
          className={`font-display font-bold text-white font-mono-tabular ${
            size === 'lg' ? 'text-2xl mt-0.5' : 'text-sm'
          }`}
        >
          {level}
        </span>
      </div>
    </div>
  );
};

/**
 * Club / National Shield Crest SVG
 */
export const TeamCrestSvg: React.FC<{
  shortCode: string;
  primary: string;
  secondary: string;
  size?: number;
}> = ({ shortCode, primary, secondary, size = 36 }) => (
  <svg width={size} height={size} viewBox="0 0 44 48" className="shrink-0">
    <path
      d="M22 3L40 10V24C40 35 32 42 22 46C12 42 4 35 4 24V10L22 3Z"
      fill={primary}
      stroke={secondary}
      strokeWidth="2.5"
    />
    <path
      d="M22 6L36 11.5V23.5C36 32.5 29.8 38.4 22 41.8V6Z"
      fill="rgba(255,255,255,0.12)"
    />
    <text
      x="22"
      y="27"
      textAnchor="middle"
      fill="#FFFFFF"
      fontSize="11"
      fontWeight="700"
      fontFamily="Barlow Condensed, sans-serif"
    >
      {shortCode}
    </text>
  </svg>
);

/**
 * Ranked Division Emblem (Bronze -> World Champion)
 */
export const DivisionCrestSvg: React.FC<{
  division: string;
  active?: boolean;
  size?: number;
}> = ({ division, active = false, size = 52 }) => {
  const palette: Record<string, { fill: string; rim: string }> = {
    Bronze: { fill: '#7C4A2D', rim: '#D97757' },
    Silver: { fill: '#475569', rim: '#CBD5E1' },
    Gold: { fill: '#B45309', rim: '#FBBF24' },
    Platinum: { fill: '#0F766E', rim: '#5EEAD4' },
    Diamond: { fill: '#1D4ED8', rim: '#38BDF8' },
    Master: { fill: '#6D28D9', rim: '#C084FC' },
    Grandmaster: { fill: '#BE123C', rim: '#FDA4AF' },
    'World Champion': { fill: '#D97706', rim: '#FEF08A' },
  };
  const colors = palette[division] ?? palette.Silver;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 60 64"
      className={`shrink-0 transition-transform duration-150 ${active ? 'scale-110' : 'opacity-65'}`}
    >
      <polygon
        points="30,4 54,18 46,52 30,60 14,52 6,18"
        fill={colors.fill}
        stroke={active ? '#FFFFFF' : colors.rim}
        strokeWidth={active ? '3' : '2'}
      />
      <polygon
        points="30,13 44,22 39,46 30,51 21,46 16,22"
        fill="rgba(255,255,255,0.18)"
        stroke={colors.rim}
        strokeWidth="1.2"
      />
      <circle cx="30" cy="31" r="7" fill={colors.rim} />
    </svg>
  );
};

/**
 * Live Customized Jersey & Shorts Visual Preview SVG
 */
export const JerseyKitPreviewSvg: React.FC<{
  kit: KitColors;
  number?: number;
  isLibero?: boolean;
  size?: number;
}> = ({ kit, number = 10, isLibero = false, size = 120 }) => {
  const topColor = isLibero ? kit.liberoPrimary : kit.primary;
  return (
    <svg width={size} height={size * 1.15} viewBox="0 0 120 138" className="shrink-0">
      {/* Jersey Torso */}
      <path
        d="M34 14L48 8H72L86 14L104 34L91 46L82 36V86H38V36L29 46L16 34L34 14Z"
        fill={topColor}
        stroke={kit.secondary}
        strokeWidth="3"
      />
      {/* Collar */}
      <path d="M48 8L60 22L72 8" fill="none" stroke={kit.secondary} strokeWidth="3.5" />
      {/* Number */}
      <text
        x="60"
        y="62"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize="26"
        fontWeight="700"
        fontFamily="Barlow Condensed, sans-serif"
      >
        {number}
      </text>
      {/* Shorts */}
      <path
        d="M39 90H81L86 124H63L60 108L57 124H34L39 90Z"
        fill={kit.shorts}
        stroke={kit.secondary}
        strokeWidth="2"
      />
    </svg>
  );
};

/**
 * Crisp Google Material Symbols Outlined Icon Component
 */
export const MaterialIcon: React.FC<{
  name: string;
  className?: string;
  filled?: boolean;
}> = ({ name, className = 'text-[20px]', filled = false }) => (
  <span
    aria-hidden="true"
    style={{
      fontVariationSettings: `'FILL' ${filled ? 1 : 0}, 'wght' 500, 'GRAD' 0, 'opsz' 24`,
    }}
    className={`material-symbols-outlined shrink-0 leading-none ${className}`}
  >
    {name}
  </span>
);
