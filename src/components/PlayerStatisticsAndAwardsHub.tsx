import React, { useState, useMemo } from 'react';
import { computeOverallRating, DEFAULT_TEAMS } from '../engine/TeamsData';
import { getCareerProgressionStage } from '../engine/ProgressionSystem';
import { CareerState, MatchHistoryRecord, SaveFileSchema } from '../engine/Types';
import { CircularOvrGauge, MaterialIcon, TeamCrestSvg } from './VisualAssets';

export interface PlayerStatisticsAndAwardsHubProps {
  save: SaveFileSchema;
  onNavigateMatch?: () => void;
}

export const PlayerStatisticsAndAwardsHub: React.FC<PlayerStatisticsAndAwardsHubProps> = ({
  save,
  onNavigateMatch,
}) => {
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'ATTACK' | 'SERVE' | 'DEFENSE' | 'BLOCK' | 'SET' | 'AWARDS'>('OVERVIEW');

  const career = save.career;
  const athlete = career.athlete;
  const matchHistory = save.matchHistory ?? [];
  const careerTotals = career.careerTotals;

  const currentOvr = useMemo(() => {
    return computeOverallRating(athlete.attributes, athlete.role);
  }, [athlete.attributes, athlete.role]);

  const progressionStage = useMemo(() => {
    return getCareerProgressionStage(currentOvr);
  }, [currentOvr]);

  // Aggregate stats from actual match events
  const statsAggregates = useMemo(() => {
    let totalMatches = Math.max(careerTotals.matchesPlayed, matchHistory.length);
    let totalKills = careerTotals.kills;
    let totalAces = careerTotals.aces;
    let totalBlocks = careerTotals.blocks;
    let totalDigs = careerTotals.digs;
    let totalAssists = careerTotals.assists;
    let totalHits = 0;
    let totalPoints = totalKills + totalBlocks + totalAces;

    for (const m of matchHistory) {
      if (m.playerSummary) {
        totalHits += m.playerSummary.hits;
      }
    }
    totalHits = Math.max(totalHits, Math.round(totalKills * 1.85));

    const killPct = totalHits > 0 ? Math.round((totalKills / totalHits) * 100) : 0;
    const killsPerMatch = totalMatches > 0 ? (totalKills / totalMatches).toFixed(1) : '0.0';
    const acesPerMatch = totalMatches > 0 ? (totalAces / totalMatches).toFixed(1) : '0.0';
    const blocksPerMatch = totalMatches > 0 ? (totalBlocks / totalMatches).toFixed(1) : '0.0';
    const digsPerMatch = totalMatches > 0 ? (totalDigs / totalMatches).toFixed(1) : '0.0';
    const assistsPerMatch = totalMatches > 0 ? (totalAssists / totalMatches).toFixed(1) : '0.0';

    return {
      totalMatches,
      totalKills,
      totalAces,
      totalBlocks,
      totalDigs,
      totalAssists,
      totalHits,
      totalPoints,
      killPct,
      killsPerMatch,
      acesPerMatch,
      blocksPerMatch,
      digsPerMatch,
      assistsPerMatch,
    };
  }, [careerTotals, matchHistory]);

  // Award honors catalog
  const awardsList = useMemo(() => {
    const list = [
      {
        id: 'mvp_honors',
        title: 'Most Valuable Player (MVP)',
        category: 'Player Award',
        count: careerTotals.mvpAwards,
        condition: 'Awarded for match-winning leadership & top point scoring',
        icon: 'military_tech',
        accentHex: '#F59E0B',
      },
      {
        id: 'champ_trophies',
        title: 'Championship Trophy',
        category: 'Competition Title',
        count: careerTotals.championshipsWon,
        condition: 'Crowned champions in Tier 1-5 tournaments or leagues',
        icon: 'emoji_events',
        accentHex: '#FACC15',
      },
      {
        id: 'nat_caps',
        title: 'National Team Caps',
        category: 'International Honor',
        count: careerTotals.nationalCaps,
        condition: 'Represented national team in international fixtures',
        icon: 'public',
        accentHex: '#38BDF8',
      },
      {
        id: 'best_attacker',
        title: 'Best Attacker Award',
        category: 'Discipline Honor',
        count: Math.floor(careerTotals.kills / 15),
        condition: 'Awarded for reaching attacking milestone thresholds (15+ kills)',
        icon: 'bolt',
        accentHex: '#EF4444',
      },
      {
        id: 'best_server',
        title: 'Best Server Award',
        category: 'Discipline Honor',
        count: Math.floor(careerTotals.aces / 6),
        condition: 'Awarded for precision aces and aggressive service pressure',
        icon: 'gps_fixed',
        accentHex: '#A855F7',
      },
      {
        id: 'best_blocker',
        title: 'Best Blocker Award',
        category: 'Discipline Honor',
        count: Math.floor(careerTotals.blocks / 8),
        condition: 'Awarded for dominant net presence and roof stuff blocks',
        icon: 'shield',
        accentHex: '#10B981',
      },
    ];
    return list;
  }, [careerTotals]);

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-6 space-y-6 animate-page-enter">
      {/* Top Header Card */}
      <div className="bg-[#0B1527] border border-sky-400/25 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          <CircularOvrGauge rating={currentOvr} size={64} />
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold px-2 py-0.5 rounded bg-sky-500/20 text-sky-300">
                {athlete.role} · #{athlete.jerseyNumber}
              </span>
              <span
                className="text-xs font-bold px-2 py-0.5 rounded uppercase"
                style={{
                  backgroundColor: `${progressionStage.badgeHex}25`,
                  color: progressionStage.badgeHex,
                }}
              >
                {progressionStage.title}
              </span>
            </div>
            <h1 className="text-2xl font-display font-bold text-white mt-1">
              {athlete.firstName} {athlete.lastName}
            </h1>
            <p className="text-xs text-slate-400 font-mono-tabular">
              Career Statistics & Performance Analytics
            </p>
          </div>
        </div>

        {/* Quick Career Summary Pills */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
          <div className="p-2.5 bg-[#070E1A] rounded-xl border border-white/10">
            <div className="text-[10px] text-slate-400 uppercase">Matches</div>
            <div className="text-base font-display font-bold text-white font-mono-tabular">
              {statsAggregates.totalMatches}
            </div>
          </div>
          <div className="p-2.5 bg-[#070E1A] rounded-xl border border-white/10">
            <div className="text-[10px] text-slate-400 uppercase">Total Points</div>
            <div className="text-base font-display font-bold text-amber-400 font-mono-tabular">
              {statsAggregates.totalPoints}
            </div>
          </div>
          <div className="p-2.5 bg-[#070E1A] rounded-xl border border-white/10">
            <div className="text-[10px] text-slate-400 uppercase">Kill %</div>
            <div className="text-base font-display font-bold text-emerald-400 font-mono-tabular">
              {statsAggregates.killPct}%
            </div>
          </div>
          <div className="p-2.5 bg-[#070E1A] rounded-xl border border-white/10">
            <div className="text-[10px] text-slate-400 uppercase">MVP Awards</div>
            <div className="text-base font-display font-bold text-sky-400 font-mono-tabular">
              {careerTotals.mvpAwards}
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 bg-[#070E1A] p-1.5 rounded-xl border border-white/10 text-xs font-semibold">
        {[
          { id: 'OVERVIEW', label: 'Career Overview', icon: 'analytics' },
          { id: 'ATTACK', label: 'Attacking', icon: 'bolt' },
          { id: 'SERVE', label: 'Serving', icon: 'gps_fixed' },
          { id: 'DEFENSE', label: 'Defensive & Digs', icon: 'pan_tool' },
          { id: 'BLOCK', label: 'Blocking', icon: 'shield' },
          { id: 'SET', label: 'Setting', icon: 'adjust' },
          { id: 'AWARDS', label: 'Awards & Honors', icon: 'emoji_events' },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={`px-3.5 py-2 rounded-lg flex items-center gap-1.5 whitespace-nowrap transition-colors ${
              activeTab === tab.id
                ? 'bg-sky-500 text-slate-950 font-bold'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <MaterialIcon name={tab.icon} className="text-[16px]" />
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* Tab 1: Overview */}
      {activeTab === 'OVERVIEW' && (
        <div className="space-y-6">
          {/* 5-Category Stat Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="p-4 rounded-2xl bg-[#0B1527] border border-red-500/30 space-y-1">
              <div className="text-[10px] text-red-300 font-bold uppercase tracking-wider">
                Attacking
              </div>
              <div className="text-2xl font-display font-bold text-white font-mono-tabular">
                {statsAggregates.totalKills}
              </div>
              <div className="text-[11px] text-slate-400">
                {statsAggregates.killsPerMatch} kills/match · {statsAggregates.killPct}% efficiency
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#0B1527] border border-purple-500/30 space-y-1">
              <div className="text-[10px] text-purple-300 font-bold uppercase tracking-wider">
                Serving
              </div>
              <div className="text-2xl font-display font-bold text-white font-mono-tabular">
                {statsAggregates.totalAces}
              </div>
              <div className="text-[11px] text-slate-400">
                {statsAggregates.acesPerMatch} aces/match
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#0B1527] border border-emerald-500/30 space-y-1">
              <div className="text-[10px] text-emerald-300 font-bold uppercase tracking-wider">
                Blocking
              </div>
              <div className="text-2xl font-display font-bold text-white font-mono-tabular">
                {statsAggregates.totalBlocks}
              </div>
              <div className="text-[11px] text-slate-400">
                {statsAggregates.blocksPerMatch} blocks/match
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#0B1527] border border-sky-500/30 space-y-1">
              <div className="text-[10px] text-sky-300 font-bold uppercase tracking-wider">
                Digging
              </div>
              <div className="text-2xl font-display font-bold text-white font-mono-tabular">
                {statsAggregates.totalDigs}
              </div>
              <div className="text-[11px] text-slate-400">
                {statsAggregates.digsPerMatch} digs/match
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#0B1527] border border-amber-500/30 space-y-1">
              <div className="text-[10px] text-amber-300 font-bold uppercase tracking-wider">
                Setting
              </div>
              <div className="text-2xl font-display font-bold text-white font-mono-tabular">
                {statsAggregates.totalAssists}
              </div>
              <div className="text-[11px] text-slate-400">
                {statsAggregates.assistsPerMatch} assists/match
              </div>
            </div>
          </div>

          {/* Match-By-Match Box Scores */}
          <div className="bg-[#0B1527] border border-sky-400/20 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="text-base font-display font-bold text-white flex items-center gap-2">
                <MaterialIcon name="table_chart" className="text-[20px] text-sky-400" />
                <span>Recent Match Performance Box Scores</span>
              </div>
              <span className="text-xs text-slate-400 font-mono-tabular">
                {matchHistory.length} Matches Recorded
              </span>
            </div>

            {matchHistory.length === 0 ? (
              <div className="py-12 text-center text-slate-500 space-y-2">
                <MaterialIcon name="sports_volleyball" className="text-[36px] opacity-40 mx-auto" />
                <div>No match history recorded yet. Complete a match in Play or Career mode!</div>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="border-b border-white/10 text-slate-400 font-semibold uppercase tracking-wider text-[10px]">
                      <th className="py-2.5 px-3">Date</th>
                      <th className="py-2.5 px-3">Mode</th>
                      <th className="py-2.5 px-3">Matchup</th>
                      <th className="py-2.5 px-3 text-center">Result</th>
                      <th className="py-2.5 px-3 text-right">Points</th>
                      <th className="py-2.5 px-3 text-right">Kills</th>
                      <th className="py-2.5 px-3 text-right">Aces</th>
                      <th className="py-2.5 px-3 text-right">Blocks</th>
                      <th className="py-2.5 px-3 text-right">Digs</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5 font-mono-tabular">
                    {matchHistory.slice(0, 15).map((m) => {
                      const sum = m.playerSummary;
                      return (
                        <tr key={m.id} className="hover:bg-white/5 transition-colors">
                          <td className="py-2.5 px-3 text-slate-400 text-[11px]">
                            {new Date(m.dateIso).toLocaleDateString(undefined, {
                              month: 'short',
                              day: 'numeric',
                            })}
                          </td>
                          <td className="py-2.5 px-3 text-sky-300 font-semibold font-sans">
                            {m.mode}
                          </td>
                          <td className="py-2.5 px-3 font-semibold text-white">
                            {m.homeTeamCode} vs {m.awayTeamCode}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <span
                              className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                                m.userWon
                                  ? 'bg-emerald-500/20 text-emerald-400'
                                  : 'bg-rose-500/20 text-rose-400'
                              }`}
                            >
                              {m.userWon ? 'WON' : 'LOST'} ({m.setsScore[0]}-{m.setsScore[1]})
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right font-bold text-amber-300">
                            {sum ? sum.points : '–'}
                          </td>
                          <td className="py-2.5 px-3 text-right text-slate-300">
                            {sum ? sum.kills : '–'}
                          </td>
                          <td className="py-2.5 px-3 text-right text-slate-300">
                            {sum ? sum.aces : '–'}
                          </td>
                          <td className="py-2.5 px-3 text-right text-slate-300">
                            {sum ? sum.blocks : '–'}
                          </td>
                          <td className="py-2.5 px-3 text-right text-slate-300">
                            {sum ? sum.digs : '–'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 2: Attacking Details */}
      {activeTab === 'ATTACK' && (
        <div className="bg-[#0B1527] border border-sky-400/20 rounded-2xl p-6 space-y-4">
          <h3 className="text-lg font-display font-bold text-white flex items-center gap-2">
            <MaterialIcon name="bolt" className="text-[20px] text-red-400" />
            <span>Attacking Analytics & Shot Breakdown</span>
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 bg-[#070E1A] rounded-xl border border-white/10 space-y-1">
              <div className="text-xs text-slate-400">Total Attack Swings</div>
              <div className="text-2xl font-display font-bold text-white font-mono-tabular">
                {statsAggregates.totalHits}
              </div>
            </div>
            <div className="p-4 bg-[#070E1A] rounded-xl border border-white/10 space-y-1">
              <div className="text-xs text-slate-400">Attack Kills</div>
              <div className="text-2xl font-display font-bold text-red-400 font-mono-tabular">
                {statsAggregates.totalKills}
              </div>
            </div>
            <div className="p-4 bg-[#070E1A] rounded-xl border border-white/10 space-y-1">
              <div className="text-xs text-slate-400">Kill Efficiency</div>
              <div className="text-2xl font-display font-bold text-emerald-400 font-mono-tabular">
                {statsAggregates.killPct}%
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: Serving Details */}
      {activeTab === 'SERVE' && (
        <div className="bg-[#0B1527] border border-sky-400/20 rounded-2xl p-6 space-y-4">
          <h3 className="text-lg font-display font-bold text-white flex items-center gap-2">
            <MaterialIcon name="gps_fixed" className="text-[20px] text-purple-400" />
            <span>Serving Analytics & Service Pressure</span>
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 bg-[#070E1A] rounded-xl border border-white/10 space-y-1">
              <div className="text-xs text-slate-400">Direct Service Aces</div>
              <div className="text-2xl font-display font-bold text-purple-400 font-mono-tabular">
                {statsAggregates.totalAces}
              </div>
            </div>
            <div className="p-4 bg-[#070E1A] rounded-xl border border-white/10 space-y-1">
              <div className="text-xs text-slate-400">Aces Per Match</div>
              <div className="text-2xl font-display font-bold text-white font-mono-tabular">
                {statsAggregates.acesPerMatch}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 4: Defense & Digs */}
      {activeTab === 'DEFENSE' && (
        <div className="bg-[#0B1527] border border-sky-400/20 rounded-2xl p-6 space-y-4">
          <h3 className="text-lg font-display font-bold text-white flex items-center gap-2">
            <MaterialIcon name="pan_tool" className="text-[20px] text-sky-400" />
            <span>Defensive Analytics & Floor Coverage</span>
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 bg-[#070E1A] rounded-xl border border-white/10 space-y-1">
              <div className="text-xs text-slate-400">Total Defensive Digs</div>
              <div className="text-2xl font-display font-bold text-sky-400 font-mono-tabular">
                {statsAggregates.totalDigs}
              </div>
            </div>
            <div className="p-4 bg-[#070E1A] rounded-xl border border-white/10 space-y-1">
              <div className="text-xs text-slate-400">Digs Per Match</div>
              <div className="text-2xl font-display font-bold text-white font-mono-tabular">
                {statsAggregates.digsPerMatch}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 5: Blocking */}
      {activeTab === 'BLOCK' && (
        <div className="bg-[#0B1527] border border-sky-400/20 rounded-2xl p-6 space-y-4">
          <h3 className="text-lg font-display font-bold text-white flex items-center gap-2">
            <MaterialIcon name="shield" className="text-[20px] text-emerald-400" />
            <span>Net Defense & Stuff Blocks</span>
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 bg-[#070E1A] rounded-xl border border-white/10 space-y-1">
              <div className="text-xs text-slate-400">Total Roof Blocks</div>
              <div className="text-2xl font-display font-bold text-emerald-400 font-mono-tabular">
                {statsAggregates.totalBlocks}
              </div>
            </div>
            <div className="p-4 bg-[#070E1A] rounded-xl border border-white/10 space-y-1">
              <div className="text-xs text-slate-400">Blocks Per Match</div>
              <div className="text-2xl font-display font-bold text-white font-mono-tabular">
                {statsAggregates.blocksPerMatch}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 6: Setting */}
      {activeTab === 'SET' && (
        <div className="bg-[#0B1527] border border-sky-400/20 rounded-2xl p-6 space-y-4">
          <h3 className="text-lg font-display font-bold text-white flex items-center gap-2">
            <MaterialIcon name="adjust" className="text-[20px] text-amber-400" />
            <span>Playmaking & Setting Assists</span>
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 bg-[#070E1A] rounded-xl border border-white/10 space-y-1">
              <div className="text-xs text-slate-400">Total Setting Assists</div>
              <div className="text-2xl font-display font-bold text-amber-400 font-mono-tabular">
                {statsAggregates.totalAssists}
              </div>
            </div>
            <div className="p-4 bg-[#070E1A] rounded-xl border border-white/10 space-y-1">
              <div className="text-xs text-slate-400">Assists Per Match</div>
              <div className="text-2xl font-display font-bold text-white font-mono-tabular">
                {statsAggregates.assistsPerMatch}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 7: Awards & Trophy Cabinet */}
      {activeTab === 'AWARDS' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {awardsList.map((aw) => (
              <div
                key={aw.id}
                className="p-4 rounded-2xl bg-[#0B1527] border border-white/10 flex flex-col justify-between space-y-3"
              >
                <div className="flex items-start justify-between">
                  <div
                    className="w-12 h-12 rounded-xl flex items-center justify-center text-white"
                    style={{ backgroundColor: `${aw.accentHex}25`, color: aw.accentHex }}
                  >
                    <MaterialIcon name={aw.icon} className="text-[26px]" />
                  </div>
                  <div className="text-right">
                    <span className="text-2xl font-display font-bold text-white font-mono-tabular">
                      x{aw.count}
                    </span>
                    <div className="text-[10px] text-slate-400 uppercase">Honors</div>
                  </div>
                </div>

                <div>
                  <div className="text-xs font-semibold text-amber-300">{aw.category}</div>
                  <h4 className="text-sm font-display font-bold text-white leading-tight mt-0.5">
                    {aw.title}
                  </h4>
                  <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                    {aw.condition}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
