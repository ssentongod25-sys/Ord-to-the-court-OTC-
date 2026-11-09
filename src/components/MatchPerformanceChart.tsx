import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
  Cell,
} from 'recharts';
import { PlayerRuntimeState, TeamSpec } from '../engine/Types';
import { BarChart3, Radar as RadarIcon, Trophy, Award, Zap, Shield, Target } from 'lucide-react';

interface MatchPerformanceChartProps {
  players: PlayerRuntimeState[];
  homeTeam: TeamSpec;
  awayTeam: TeamSpec;
  selectedPlayerId?: string | null;
  onSelectPlayer?: (playerId: string) => void;
}

type ChartViewMode = 'radar' | 'bar' | 'team_comparison';

export const MatchPerformanceChart: React.FC<MatchPerformanceChartProps> = ({
  players,
  homeTeam,
  awayTeam,
  selectedPlayerId,
  onSelectPlayer,
}) => {
  const [viewMode, setViewMode] = useState<ChartViewMode>('radar');
  const [metricFilter, setMetricFilter] = useState<'all' | 'trio'>('trio'); // 'trio' = Kills, Blocks, Digs

  // Find active selected player, defaulting to the top points/kill scorer if none selected
  const activePlayer = useMemo(() => {
    if (selectedPlayerId) {
      const match = players.find((p) => p.spec.id === selectedPlayerId);
      if (match) return match;
    }
    // Fallback: player with highest combined kills + blocks + digs
    return [...players].sort(
      (a, b) =>
        b.stats.kills + b.stats.blocks + b.stats.digs -
        (a.stats.kills + a.stats.blocks + a.stats.digs)
    )[0] || players[0];
  }, [players, selectedPlayerId]);

  // Calculate Match Average for benchmarking
  const matchAverages = useMemo(() => {
    const total = players.length || 1;
    const sums = players.reduce(
      (acc, p) => {
        acc.kills += p.stats.kills;
        acc.blocks += p.stats.blocks;
        acc.digs += p.stats.digs;
        acc.aces += p.stats.aces;
        acc.assists += p.stats.assists;
        acc.points += p.stats.points;
        return acc;
      },
      { kills: 0, blocks: 0, digs: 0, aces: 0, assists: 0, points: 0 }
    );
    return {
      kills: Number((sums.kills / total).toFixed(1)),
      blocks: Number((sums.blocks / total).toFixed(1)),
      digs: Number((sums.digs / total).toFixed(1)),
      aces: Number((sums.aces / total).toFixed(1)),
      assists: Number((sums.assists / total).toFixed(1)),
      points: Number((sums.points / total).toFixed(1)),
    };
  }, [players]);

  // Home vs Away Team Totals
  const teamTotals = useMemo(() => {
    const home = { kills: 0, blocks: 0, digs: 0, aces: 0, assists: 0, points: 0 };
    const away = { kills: 0, blocks: 0, digs: 0, aces: 0, assists: 0, points: 0 };
    players.forEach((p) => {
      const target = p.teamIndex === 0 ? home : away;
      target.kills += p.stats.kills;
      target.blocks += p.stats.blocks;
      target.digs += p.stats.digs;
      target.aces += p.stats.aces;
      target.assists += p.stats.assists;
      target.points += p.stats.points;
    });
    return { home, away };
  }, [players]);

  // Radar Data for the active player
  const radarData = useMemo(() => {
    if (!activePlayer) return [];
    const s = activePlayer.stats;
    return [
      { metric: 'Kills', value: s.kills, average: matchAverages.kills, fullMark: Math.max(8, s.kills + 2) },
      { metric: 'Blocks', value: s.blocks, average: matchAverages.blocks, fullMark: Math.max(6, s.blocks + 2) },
      { metric: 'Digs', value: s.digs, average: matchAverages.digs, fullMark: Math.max(8, s.digs + 2) },
      { metric: 'Aces', value: s.aces, average: matchAverages.aces, fullMark: Math.max(5, s.aces + 2) },
      { metric: 'Assists', value: s.assists, average: matchAverages.assists, fullMark: Math.max(10, s.assists + 2) },
      { metric: 'Points', value: s.points, average: matchAverages.points, fullMark: Math.max(10, s.points + 2) },
    ];
  }, [activePlayer, matchAverages]);

  // Bar Chart Data: All players or top performers comparing Kills, Blocks, Digs
  const barData = useMemo(() => {
    return players
      .filter((p) => p.stats.kills > 0 || p.stats.blocks > 0 || p.stats.digs > 0 || p.stats.points > 0)
      .map((p) => {
        const teamCode = p.teamIndex === 0 ? homeTeam.shortCode : awayTeam.shortCode;
        return {
          id: p.spec.id,
          name: `#${p.spec.jerseyNumber} ${p.spec.lastName}`,
          shortName: `${p.spec.lastName.slice(0, 7)} (${teamCode})`,
          team: teamCode,
          teamIndex: p.teamIndex,
          role: p.spec.role,
          kills: p.stats.kills,
          blocks: p.stats.blocks,
          digs: p.stats.digs,
          aces: p.stats.aces,
          assists: p.stats.assists,
          points: p.stats.points,
          totalImpact: p.stats.kills + p.stats.blocks + p.stats.digs,
        };
      })
      .sort((a, b) => b.totalImpact - a.totalImpact)
      .slice(0, 10); // Display top 10 impactful players
  }, [players, homeTeam, awayTeam]);

  // Team Comparison Bar Data
  const teamBarData = useMemo(() => {
    return [
      {
        metric: 'Kills',
        [homeTeam.shortCode]: teamTotals.home.kills,
        [awayTeam.shortCode]: teamTotals.away.kills,
      },
      {
        metric: 'Blocks',
        [homeTeam.shortCode]: teamTotals.home.blocks,
        [awayTeam.shortCode]: teamTotals.away.blocks,
      },
      {
        metric: 'Digs',
        [homeTeam.shortCode]: teamTotals.home.digs,
        [awayTeam.shortCode]: teamTotals.away.digs,
      },
      {
        metric: 'Aces',
        [homeTeam.shortCode]: teamTotals.home.aces,
        [awayTeam.shortCode]: teamTotals.away.aces,
      },
      {
        metric: 'Assists',
        [homeTeam.shortCode]: teamTotals.home.assists,
        [awayTeam.shortCode]: teamTotals.away.assists,
      },
    ];
  }, [teamTotals, homeTeam, awayTeam]);

  return (
    <div className="mt-4 pt-4 border-t border-white/10 bg-[#0B0F17]/80 rounded-lg p-3.5 border border-white/5">
      {/* Header with Mode Switchers and Stats Summary */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 pb-2.5 border-b border-white/10">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded bg-sky-500/20 text-sky-400 border border-sky-500/30">
            {viewMode === 'radar' ? (
              <RadarIcon className="w-4 h-4" />
            ) : (
              <BarChart3 className="w-4 h-4" />
            )}
          </div>
          <div>
            <h3 className="text-sm font-display font-bold text-white tracking-wide flex items-center gap-2">
              Match Performance Metrics
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-sky-500/10 text-sky-300 border border-sky-400/20">
                KILLS · BLOCKS · DIGS
              </span>
            </h3>
            <p className="text-[11px] text-slate-400">
              {viewMode === 'radar' && activePlayer
                ? `Athlete Radar: #${activePlayer.spec.jerseyNumber} ${activePlayer.spec.firstName} ${activePlayer.spec.lastName} (${activePlayer.teamIndex === 0 ? homeTeam.name : awayTeam.name})`
                : viewMode === 'bar'
                ? 'Player Comparison: Key offensive and defensive actions'
                : `Team Aggregate Comparison: ${homeTeam.name} vs ${awayTeam.name}`}
            </p>
          </div>
        </div>

        {/* View Switch Buttons */}
        <div className="flex items-center gap-1 bg-[#131A26] p-1 rounded-md border border-white/10">
          <button
            type="button"
            onClick={() => setViewMode('radar')}
            className={`px-2.5 py-1 text-xs font-medium rounded transition-all flex items-center gap-1.5 ${
              viewMode === 'radar'
                ? 'bg-sky-500 text-slate-950 font-semibold shadow-sm'
                : 'text-slate-300 hover:text-white hover:bg-white/5'
            }`}
          >
            <RadarIcon className="w-3.5 h-3.5" />
            <span>Radar Profile</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('bar')}
            className={`px-2.5 py-1 text-xs font-medium rounded transition-all flex items-center gap-1.5 ${
              viewMode === 'bar'
                ? 'bg-sky-500 text-slate-950 font-semibold shadow-sm'
                : 'text-slate-300 hover:text-white hover:bg-white/5'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>Player Bars</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('team_comparison')}
            className={`px-2.5 py-1 text-xs font-medium rounded transition-all flex items-center gap-1.5 ${
              viewMode === 'team_comparison'
                ? 'bg-sky-500 text-slate-950 font-semibold shadow-sm'
                : 'text-slate-300 hover:text-white hover:bg-white/5'
            }`}
          >
            <Trophy className="w-3.5 h-3.5" />
            <span>Team Totals</span>
          </button>
        </div>
      </div>

      {/* Quick Player Filter Selector for Radar View */}
      {viewMode === 'radar' && (
        <div className="mt-2.5 flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-1.5 text-xs text-slate-400">
            <span>Select Athlete:</span>
            <select
              value={activePlayer?.spec.id || ''}
              onChange={(e) => onSelectPlayer && onSelectPlayer(e.target.value)}
              aria-label="Select athlete for radar profile"
              className="bg-[#131A26] text-white border border-white/15 rounded px-2 py-1 text-xs focus:outline-none focus:border-sky-400"
            >
              <optgroup label={homeTeam.name}>
                {players
                  .filter((p) => p.teamIndex === 0)
                  .map((p) => (
                    <option key={p.spec.id} value={p.spec.id}>
                      #{p.spec.jerseyNumber} {p.spec.lastName} ({p.spec.role}) – {p.stats.kills}K / {p.stats.blocks}B / {p.stats.digs}D
                    </option>
                  ))}
              </optgroup>
              <optgroup label={awayTeam.name}>
                {players
                  .filter((p) => p.teamIndex === 1)
                  .map((p) => (
                    <option key={p.spec.id} value={p.spec.id}>
                      #{p.spec.jerseyNumber} {p.spec.lastName} ({p.spec.role}) – {p.stats.kills}K / {p.stats.blocks}B / {p.stats.digs}D
                    </option>
                  ))}
              </optgroup>
            </select>
          </div>

          {/* Quick Stat Badges */}
          {activePlayer && (
            <div className="flex items-center gap-2 text-[11px] font-mono-tabular">
              <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 flex items-center gap-1">
                <Zap className="w-3 h-3 text-amber-400" />
                {activePlayer.stats.kills} Kills
              </span>
              <span className="px-2 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-500/30 flex items-center gap-1">
                <Shield className="w-3 h-3 text-sky-400" />
                {activePlayer.stats.blocks} Blocks
              </span>
              <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
                <Target className="w-3 h-3 text-emerald-400" />
                {activePlayer.stats.digs} Digs
              </span>
              <span className="px-2 py-0.5 rounded bg-purple-500/15 text-purple-300 border border-purple-500/30 font-semibold">
                {activePlayer.stats.points} PTS
              </span>
            </div>
          )}
        </div>
      )}

      {/* Chart Canvas Area */}
      <div className="mt-3 w-full h-[230px] flex items-center justify-center">
        {viewMode === 'radar' && activePlayer && (
          <ResponsiveContainer width="100%" height="100%">
            <RadarChart cx="50%" cy="50%" outerRadius="75%" data={radarData}>
              <PolarGrid stroke="#ffffff22" />
              <PolarAngleAxis
                dataKey="metric"
                tick={{ fill: '#94A3B8', fontSize: 11, fontWeight: 600 }}
              />
              <PolarRadiusAxis
                angle={30}
                domain={[0, 'auto']}
                tick={{ fill: '#64748B', fontSize: 9 }}
                stroke="#ffffff15"
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0B0F17',
                  borderColor: '#38BDF8',
                  borderRadius: '6px',
                  color: '#fff',
                  fontSize: '12px',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.5)',
                }}
                formatter={(value: any, name: any) => [
                  value,
                  name === 'value'
                    ? `${activePlayer.spec.lastName}`
                    : 'Match Average',
                ]}
              />
              <Radar
                name="value"
                dataKey="value"
                stroke="#38BDF8"
                fill="#38BDF8"
                fillOpacity={0.45}
                strokeWidth={2}
              />
              <Radar
                name="average"
                dataKey="average"
                stroke="#F59E0B"
                fill="#F59E0B"
                fillOpacity={0.15}
                strokeWidth={1.5}
                strokeDasharray="3 3"
              />
              <Legend
                wrapperStyle={{ fontSize: '11px', paddingTop: '4px' }}
                formatter={(value) =>
                  value === 'value'
                    ? `${activePlayer.spec.lastName} (${activePlayer.teamIndex === 0 ? homeTeam.shortCode : awayTeam.shortCode})`
                    : 'Match Benchmarks'
                }
              />
            </RadarChart>
          </ResponsiveContainer>
        )}

        {viewMode === 'bar' && (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={barData}
              margin={{ top: 10, right: 10, left: -20, bottom: 25 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" vertical={false} />
              <XAxis
                dataKey="shortName"
                tick={{ fill: '#94A3B8', fontSize: 10 }}
                interval={0}
                angle={-25}
                textAnchor="end"
                height={35}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fill: '#64748B', fontSize: 10 }}
                stroke="#ffffff20"
              />
              <Tooltip
                cursor={{ fill: 'rgba(255, 255, 255, 0.05)' }}
                contentStyle={{
                  backgroundColor: '#0B0F17',
                  borderColor: '#38BDF8',
                  borderRadius: '6px',
                  color: '#fff',
                  fontSize: '12px',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '2px' }} />
              <Bar dataKey="kills" name="Kills" fill="#F59E0B" radius={[3, 3, 0, 0]} />
              <Bar dataKey="blocks" name="Blocks" fill="#38BDF8" radius={[3, 3, 0, 0]} />
              <Bar dataKey="digs" name="Digs" fill="#34D399" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}

        {viewMode === 'team_comparison' && (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={teamBarData}
              margin={{ top: 10, right: 15, left: -15, bottom: 5 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" vertical={false} />
              <XAxis
                dataKey="metric"
                tick={{ fill: '#CBD5E1', fontSize: 11, fontWeight: 600 }}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fill: '#64748B', fontSize: 10 }}
                stroke="#ffffff20"
              />
              <Tooltip
                cursor={{ fill: 'rgba(255, 255, 255, 0.05)' }}
                contentStyle={{
                  backgroundColor: '#0B0F17',
                  borderColor: '#38BDF8',
                  borderRadius: '6px',
                  color: '#fff',
                  fontSize: '12px',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '2px' }} />
              <Bar
                dataKey={homeTeam.shortCode}
                name={`${homeTeam.name} (${homeTeam.shortCode})`}
                fill="#38BDF8"
                radius={[4, 4, 0, 0]}
              />
              <Bar
                dataKey={awayTeam.shortCode}
                name={`${awayTeam.name} (${awayTeam.shortCode})`}
                fill="#F59E0B"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Helpful Hint */}
      <div className="mt-1 flex items-center justify-between text-[10px] text-slate-400">
        <span>Click any row in the box score table above to inspect athlete in Radar</span>
        <span className="font-mono text-slate-400">FIVB Official Analytics Engine</span>
      </div>
    </div>
  );
};
