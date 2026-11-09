import React, { useMemo, useState } from 'react';
import {
  COMPREHENSIVE_ATTRIBUTES_CATALOG,
  computeAttributeUpgradeCost,
  getAttributeTier,
  SkillCategory,
} from '../engine/ProgressionSystem';
import { computeOverallRating, SPECIAL_ABILITIES_CATALOG } from '../engine/TeamsData';
import {
  AthleteSpec,
  CareerState,
  DrillId,
  PlayerAttributes,
  PlayerRole,
  SaveFileSchema,
  SpecialAbilityId,
} from '../engine/Types';
import { MaterialIcon } from './VisualAssets';

export interface UpgradeShopPageProps {
  save: SaveFileSchema;
  onUpdateSave: (updater: (prev: SaveFileSchema) => SaveFileSchema) => void;
  onToast?: (headline: string, detail: string) => void;
  onLaunchDrill?: (drillId: DrillId) => void;
}

export type ShopTab = 'PHYSICAL' | 'ATTACKING' | 'DEFENSIVE' | 'SETTING' | 'MENTAL' | 'ABILITIES' | 'SPECIALISATION' | 'ACADEMY';

export const UpgradeShopPage: React.FC<UpgradeShopPageProps> = ({
  save,
  onUpdateSave,
  onToast,
  onLaunchDrill,
}) => {
  const [activeTab, setActiveTab] = useState<ShopTab>('PHYSICAL');
  const [selectedAttrKey, setSelectedAttrKey] = useState<string | null>(null);
  const [showConfirmModal, setShowConfirmModal] = useState<boolean>(false);
  const [pendingUpgrade, setPendingUpgrade] = useState<{
    key: keyof PlayerAttributes;
    label: string;
    currentVal: number;
    cost: number;
  } | null>(null);

  const career = save.career;
  const athlete = career.athlete;
  const vpBalance = career.volleyPoints ?? 0;

  // Calculate current OVR
  const currentOvr = useMemo(() => {
    return computeOverallRating(athlete.attributes, athlete.role);
  }, [athlete.attributes, athlete.role]);

  // Projected OVR if pending upgrade is applied
  const projectedOvr = useMemo(() => {
    if (!pendingUpgrade) return currentOvr;
    const projectedAttrs: PlayerAttributes = {
      ...athlete.attributes,
      [pendingUpgrade.key]: Math.min(100, pendingUpgrade.currentVal + 1),
    };
    return computeOverallRating(projectedAttrs, athlete.role);
  }, [pendingUpgrade, athlete.attributes, athlete.role, currentOvr]);

  const currentAttrs = athlete.attributes;

  const filteredAttributes = useMemo(() => {
    if (activeTab === 'ABILITIES' || activeTab === 'SPECIALISATION' || activeTab === 'ACADEMY') {
      return [];
    }
    return COMPREHENSIVE_ATTRIBUTES_CATALOG.filter((attr) => attr.category === activeTab);
  }, [activeTab]);

  const handleOpenUpgradeConfirm = (attrKey: keyof PlayerAttributes, label: string, currentVal: number) => {
    const cost = computeAttributeUpgradeCost(currentVal);
    if (vpBalance < cost) {
      onToast?.('Insufficient VP', `You need ${cost} VP to upgrade ${label} to Level ${currentVal + 1}`);
      return;
    }
    if (currentVal >= 100) {
      onToast?.('Max Level Reached', `${label} is already at Level 100`);
      return;
    }
    setPendingUpgrade({ key: attrKey, label, currentVal, cost });
    setShowConfirmModal(true);
  };

  const handleExecuteUpgrade = () => {
    if (!pendingUpgrade) return;
    const { key, label, currentVal, cost } = pendingUpgrade;

    if (vpBalance < cost) return;

    const nextVal = Math.min(100, currentVal + 1);

    onUpdateSave((prev) => {
      const prevCareer = prev.career;
      const updatedAttrs: PlayerAttributes = {
        ...prevCareer.athlete.attributes,
        [key]: nextVal,
      };

      return {
        ...prev,
        career: {
          ...prevCareer,
          volleyPoints: prevCareer.volleyPoints - cost,
          athlete: {
            ...prevCareer.athlete,
            attributes: updatedAttrs,
          },
        },
      };
    });

    onToast?.(
      'Upgrade Successful!',
      `${label} upgraded to Level ${nextVal}! (${cost} VP deducted)`
    );
    setShowConfirmModal(false);
    setPendingUpgrade(null);
  };

  const handleUnlockAbility = (abilityId: SpecialAbilityId, abilityName: string, costVp: number) => {
    if (vpBalance < costVp) {
      onToast?.('Insufficient VP', `You need ${costVp} VP to equip ${abilityName}`);
      return;
    }

    onUpdateSave((prev) => ({
      ...prev,
      career: {
        ...prev.career,
        volleyPoints: prev.career.volleyPoints - costVp,
        athlete: {
          ...prev.career.athlete,
          specialAbility: abilityId,
        },
      },
    }));

    onToast?.(
      'Special Ability Equipped!',
      `${abilityName} is now active on ${athlete.firstName} ${athlete.lastName}.`
    );
  };

  const handleSelectSpecialisation = (presetName: string, boosts: Partial<PlayerAttributes>, costVp: number) => {
    if (vpBalance < costVp) {
      onToast?.('Insufficient VP', `Specialisation requires ${costVp} VP to train.`);
      return;
    }

    onUpdateSave((prev) => {
      const newAttrs = { ...prev.career.athlete.attributes };
      for (const [k, v] of Object.entries(boosts)) {
        const cur = (newAttrs as any)[k] ?? 70;
        (newAttrs as any)[k] = Math.min(100, cur + (v as number));
      }
      return {
        ...prev,
        career: {
          ...prev.career,
          volleyPoints: prev.career.volleyPoints - costVp,
          athlete: {
            ...prev.career.athlete,
            playingStyle: presetName,
            attributes: newAttrs,
          },
        },
      };
    });

    onToast?.(
      'Specialisation Mastered!',
      `Trained ${presetName} profile. Boosted core role attributes!`
    );
  };

  return (
    <div className="max-w-6xl mx-auto p-4 sm:p-6 space-y-6 animate-page-enter">
      {/* 1. ATHLETE PROFILE & CURRENCY STATUS HEADER */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#070E1C] via-[#0E1A34] to-[#070E1C] border border-sky-400/30 p-5 shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="relative w-16 h-16 rounded-xl bg-sky-500/10 border-2 border-sky-400/50 flex items-center justify-center shrink-0">
              <span className="text-2xl font-black font-display text-sky-300">
                #{athlete.jerseyNumber}
              </span>
              <div className="absolute -bottom-2 -right-2 px-1.5 py-0.5 rounded bg-amber-500 text-slate-950 font-black text-[10px] tracking-wider uppercase shadow">
                {athlete.role}
              </div>
            </div>

            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl sm:text-3xl font-display font-black text-white tracking-wide">
                  {athlete.firstName} {athlete.lastName}
                </h1>
                <span className="px-2 py-0.5 rounded-full bg-sky-500/20 border border-sky-400/40 text-[11px] font-semibold text-sky-300">
                  {athlete.playingStyle || 'Balanced Pro'}
                </span>
              </div>
              <p className="text-xs text-slate-400 font-mono-tabular mt-0.5">
                Height: {athlete.heightMeters.toFixed(2)}m · Build: {athlete.bodyBuild || 'Athletic'} · Level: {career.level || 1} ({career.xp || 0} XP)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            {/* OVR BADGE */}
            <div className="px-4 py-2 rounded-xl bg-gradient-to-b from-sky-400 to-blue-600 text-slate-950 text-center shadow-lg">
              <div className="text-[10px] font-bold uppercase tracking-wider">OVERALL</div>
              <div className="text-3xl font-black font-display leading-none">{currentOvr}</div>
            </div>

            {/* VP COIN BALANCE */}
            <div className="px-4 py-2 rounded-xl bg-[#070E1C] border border-amber-400/40 text-center shadow-lg">
              <div className="text-[10px] font-bold text-amber-300 uppercase tracking-wider flex items-center justify-center gap-1">
                <MaterialIcon name="monetization_on" className="text-[14px]" />
                <span>Available VP</span>
              </div>
              <div className="text-2xl font-black font-mono-tabular text-amber-400 leading-none mt-0.5">
                {vpBalance.toLocaleString()}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 2. CATEGORY NAVIGATION TABS */}
      <div className="flex items-center gap-1.5 p-1.5 bg-[#070E1C] rounded-xl border border-white/10 overflow-x-auto scrollbar-none">
        {(
          [
            ['PHYSICAL', 'directions_run', 'Physical (8)'],
            ['ATTACKING', 'sports_volleyball', 'Attacking (6)'],
            ['DEFENSIVE', 'shield', 'Defensive (6)'],
            ['SETTING', 'adjust', 'Setting (4)'],
            ['MENTAL', 'psychology', 'Mental (4)'],
            ['ABILITIES', 'military_tech', 'Special Abilities (10)'],
            ['SPECIALISATION', 'star', 'Specialisation (6)'],
            ['ACADEMY', 'fitness_center', 'Training Academy (8)'],
          ] as const
        ).map(([tabKey, icon, label]) => (
          <button
            key={tabKey}
            type="button"
            onClick={() => setActiveTab(tabKey as ShopTab)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap flex items-center gap-1.5 transition-colors ${
              activeTab === tabKey
                ? 'bg-sky-500 text-slate-950 shadow-md'
                : 'text-slate-300 hover:text-white hover:bg-white/5'
            }`}
          >
            <MaterialIcon name={icon} className="text-[16px]" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* 3. ATTRIBUTE UPGRADE GRID (Physical, Attacking, Defensive, Setting, Mental) */}
      {(activeTab === 'PHYSICAL' ||
        activeTab === 'ATTACKING' ||
        activeTab === 'DEFENSIVE' ||
        activeTab === 'SETTING' ||
        activeTab === 'MENTAL') && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredAttributes.map((attr) => {
            const rawVal = (currentAttrs as any)[attr.key];
            const val = typeof rawVal === 'number' ? rawVal : 70;
            const cost = computeAttributeUpgradeCost(val);
            const canAfford = vpBalance >= cost && val < 100;
            const tierInfo = getAttributeTier(val);

            return (
              <div
                key={attr.key}
                className="bg-[#0B1528] border border-white/10 hover:border-sky-400/40 rounded-xl p-4 transition-all space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-lg bg-sky-500/15 border border-sky-400/30 flex items-center justify-center text-sky-300 shrink-0">
                      <MaterialIcon name={attr.iconName} className="text-[20px]" />
                    </div>
                    <div>
                      <div className="text-sm font-display font-bold text-white flex items-center gap-2">
                        <span>{attr.label}</span>
                        <span
                          style={{ color: tierInfo.colorHex }}
                          className="text-[10px] font-mono-tabular uppercase tracking-wider"
                        >
                          [{tierInfo.tier}]
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400">{attr.description}</p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="text-xl font-display font-black text-white font-mono-tabular">
                      {val} <span className="text-[11px] text-slate-500 font-normal">/ 100</span>
                    </div>
                  </div>
                </div>

                {/* Level Progress Bar */}
                <div className="space-y-1">
                  <div className="h-2 w-full bg-slate-900 rounded-full overflow-hidden border border-white/5">
                    <div
                      className="h-full bg-gradient-to-r from-sky-500 to-amber-400 transition-all duration-300"
                      style={{ width: `${Math.min(100, val)}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono-tabular">
                    <span>Impact: {attr.gameplayImpact}</span>
                    <span>L{val} &rarr; L{Math.min(100, val + 1)}</span>
                  </div>
                </div>

                {/* Upgrade Action Footer */}
                <div className="pt-2 border-t border-white/5 flex items-center justify-between gap-2">
                  <span className="text-xs font-mono-tabular text-amber-300 font-semibold flex items-center gap-1">
                    <MaterialIcon name="monetization_on" className="text-[14px]" />
                    <span>Cost: {cost} VP</span>
                  </span>

                  <button
                    type="button"
                    disabled={!canAfford}
                    onClick={() => handleOpenUpgradeConfirm(attr.key, attr.label, val)}
                    className={`px-4 py-1.5 rounded-lg text-xs font-bold font-mono-tabular flex items-center gap-1.5 transition-colors ${
                      canAfford
                        ? 'bg-gradient-to-r from-sky-400 to-blue-500 text-slate-950 hover:from-sky-300 hover:to-blue-400 shadow-md'
                        : 'bg-white/5 text-slate-500 cursor-not-allowed border border-white/10'
                    }`}
                  >
                    <MaterialIcon name="upgrade" className="text-[16px]" />
                    <span>{val >= 100 ? 'MAX LEVEL' : `UPGRADE (+1)`}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 4. SPECIAL ABILITIES TAB */}
      {activeTab === 'ABILITIES' && (
        <div className="space-y-4">
          <div className="p-3.5 bg-sky-500/10 border border-sky-400/30 rounded-xl text-xs text-sky-200">
            Special abilities grant high-impact gameplay perks during critical match rallies. Equip one active ability per match.
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {SPECIAL_ABILITIES_CATALOG.map((ability) => {
              const isEquipped = athlete.specialAbility === ability.id;
              const unlockCost = 600;
              const canAfford = vpBalance >= unlockCost || isEquipped;

              return (
                <div
                  key={ability.id}
                  className={`rounded-xl p-4 border transition-all space-y-3 ${
                    isEquipped
                      ? 'bg-amber-500/10 border-amber-400/60 shadow-lg'
                      : 'bg-[#0B1528] border-white/10 hover:border-sky-400/30'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-display font-bold text-white">
                          {ability.name}
                        </h3>
                        <span
                          style={{ backgroundColor: ability.accentHex }}
                          className="px-2 py-0.5 rounded text-[10px] font-black text-slate-950 uppercase tracking-wider"
                        >
                          {ability.shortLabel}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-1">{ability.effectSummary}</p>
                    </div>
                  </div>

                  <div className="text-[11px] text-slate-300 bg-black/30 p-2.5 rounded-lg border border-white/5 space-y-1">
                    <div>
                      <span className="text-slate-400">Trigger:</span> {ability.conditionSummary}
                    </div>
                    <div>
                      <span className="text-slate-400">Energy Cost:</span> {ability.energyCost} / 100
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-white/10">
                    <span className="text-xs text-slate-400 font-mono-tabular">
                      {isEquipped ? 'Active on Player' : `Unlock & Equip: ${unlockCost} VP`}
                    </span>

                    <button
                      type="button"
                      disabled={isEquipped || !canAfford}
                      onClick={() => handleUnlockAbility(ability.id, ability.name, unlockCost)}
                      className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                        isEquipped
                          ? 'bg-emerald-500 text-slate-950 cursor-default'
                          : canAfford
                          ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                          : 'bg-white/5 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      {isEquipped ? 'EQUIPPED' : 'EQUIP ABILITY'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 5. PLAYER SPECIALISATION TAB */}
      {activeTab === 'SPECIALISATION' && (
        <div className="space-y-4">
          <div className="p-3.5 bg-amber-500/10 border border-amber-400/30 rounded-xl text-xs text-amber-200">
            Specialisations train synergistic attribute clusters to develop your athlete into a distinctive archetype (Power Attacker, Defensive Specialist, Playmaker, Blocking Specialist, Speed Runner, All-Round).
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {(
              [
                {
                  id: 'power_attacker',
                  title: 'Power Attacker',
                  icon: 'sports_volleyball',
                  desc: 'Focus on explosive jumping reach, heavy spike velocity, and devastating jump serves.',
                  boosts: { spikingPower: 4, jumpReach: 3, servingPower: 3 },
                  cost: 450,
                },
                {
                  id: 'defensive_specialist',
                  title: 'Defensive Specialist',
                  icon: 'shield',
                  desc: 'Focus on reflex digging, platform reception precision, diving reach, and agility.',
                  boosts: { digging: 4, passing: 4, reactionTime: 3 },
                  cost: 450,
                },
                {
                  id: 'playmaker',
                  title: 'Playmaker Setter',
                  icon: 'adjust',
                  desc: 'Focus on pinpoint setting accuracy, fast ball distribution, and court tactical awareness.',
                  boosts: { setting: 5, tacticalAwareness: 4, consistency: 3 },
                  cost: 450,
                },
                {
                  id: 'blocking_specialist',
                  title: 'Wall Blocker',
                  icon: 'pan_tool',
                  desc: 'Focus on vertical block height, net sealing, and aggressive downward roof deflections.',
                  boosts: { blocking: 5, jumpReach: 4, reactionTime: 2 },
                  cost: 450,
                },
                {
                  id: 'speed_specialist',
                  title: 'Speed Specialist',
                  icon: 'bolt',
                  desc: 'Focus on rapid court transition, sprint speed, rapid acceleration, and diving recovery.',
                  boosts: { movementSpeed: 5, stamina: 4, reactionTime: 3 },
                  cost: 450,
                },
                {
                  id: 'all_round',
                  title: 'All-Round Master',
                  icon: 'stars',
                  desc: 'Balanced development across offense, defense, physical stamina, and mental consistency.',
                  boosts: { spikingPower: 2, passing: 2, setting: 2, blocking: 2, stamina: 2 },
                  cost: 600,
                },
              ] as const
            ).map((spec) => {
              const isCurrent = athlete.playingStyle === spec.title;
              const canAfford = vpBalance >= spec.cost;

              return (
                <div
                  key={spec.id}
                  className={`bg-[#0B1528] rounded-xl p-4 border transition-all space-y-3 ${
                    isCurrent ? 'border-sky-400 bg-sky-950/20' : 'border-white/10 hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-lg bg-sky-500/15 border border-sky-400/30 flex items-center justify-center text-sky-300">
                      <MaterialIcon name={spec.icon} className="text-[20px]" />
                    </div>
                    <div>
                      <h4 className="text-sm font-display font-bold text-white">{spec.title}</h4>
                      <span className="text-[10px] text-amber-300 font-mono-tabular">Cost: {spec.cost} VP</span>
                    </div>
                  </div>

                  <p className="text-xs text-slate-400">{spec.desc}</p>

                  <div className="text-[11px] text-slate-300 bg-black/30 p-2 rounded-lg border border-white/5 space-y-0.5">
                    <span className="text-[10px] text-sky-300 uppercase tracking-wider font-bold">Guaranteed Boosts:</span>
                    <div className="flex flex-wrap gap-1.5 mt-1">
                      {Object.entries(spec.boosts).map(([k, v]) => (
                        <span key={k} className="px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-200 text-[10px] font-mono-tabular">
                          +{v} {k}
                        </span>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={isCurrent || !canAfford}
                    onClick={() => handleSelectSpecialisation(spec.title, spec.boosts, spec.cost)}
                    className={`w-full py-1.5 rounded-lg text-xs font-bold transition-colors ${
                      isCurrent
                        ? 'bg-sky-500 text-slate-950 cursor-default'
                        : canAfford
                        ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                        : 'bg-white/5 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    {isCurrent ? 'CURRENT SPECIALISATION' : `TRAIN (${spec.cost} VP)`}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 6. TRAINING ACADEMY TAB */}
      {activeTab === 'ACADEMY' && (
        <div className="space-y-4">
          <div className="p-3.5 bg-emerald-500/10 border border-emerald-400/30 rounded-xl text-xs text-emerald-200">
            Complete interactive 3D drills on court to earn XP, VP coins, and permanent skill development!
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {(
              [
                { id: 'serve_targets', name: 'Serve Target Training', icon: 'gps_fixed', attr: 'Serving Accuracy', xp: 120, vp: 80, desc: 'Target corners and deep baseline spots against wind resistance.' },
                { id: 'serve_receive', name: 'Platform Receive Drill', icon: 'target', attr: 'Reception Accuracy', xp: 140, vp: 90, desc: 'Receive high-speed topspin and float serves right into target basket.' },
                { id: 'setter_precision', name: 'Setter Tempo Lab', icon: 'adjust', attr: 'Setting Accuracy', xp: 130, vp: 85, desc: 'Deliver rapid outside, pipe, and middle quick sets under pressure.' },
                { id: 'spike_timing', name: 'Approach Spike Timing', icon: 'sports_volleyball', attr: 'Spike Power', xp: 150, vp: 100, desc: 'Master jump charge apex timing and strike velocity against blockers.' },
                { id: 'net_blocking', name: 'Net Wall Block Drill', icon: 'shield', attr: 'Blocking Power', xp: 140, vp: 90, desc: 'Read setter release and jump to roof spikes back onto opposing court.' },
                { id: 'free_practice', name: '6v6 Scrimmage & Tactics', icon: 'groups', attr: 'Tactical Awareness', xp: 180, vp: 120, desc: 'Full match simulation testing all skills with live FIVB rules.' },
              ] as const
            ).map((drill) => (
              <div key={drill.id} className="bg-[#0B1528] rounded-xl p-4 border border-white/10 space-y-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-lg bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center text-emerald-300">
                    <MaterialIcon name={drill.icon} className="text-[20px]" />
                  </div>
                  <div>
                    <h4 className="text-sm font-display font-bold text-white">{drill.name}</h4>
                    <span className="text-[10px] text-emerald-300 font-mono-tabular">Develops {drill.attr}</span>
                  </div>
                </div>

                <p className="text-xs text-slate-400">{drill.desc}</p>

                <div className="flex items-center justify-between text-[11px] font-mono-tabular text-slate-300 bg-black/30 p-2 rounded-lg border border-white/5">
                  <span>Reward: +{drill.xp} XP</span>
                  <span className="text-amber-400 font-semibold">+{drill.vp} VP</span>
                </div>

                <button
                  type="button"
                  onClick={() => onLaunchDrill?.(drill.id as DrillId)}
                  className="w-full py-1.5 rounded-lg text-xs font-bold bg-emerald-500 hover:bg-emerald-400 text-slate-950 transition-colors flex items-center justify-center gap-1.5"
                >
                  <MaterialIcon name="play_arrow" className="text-[16px]" />
                  <span>START DRILL</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 7. PURCHASE CONFIRMATION MODAL */}
      {showConfirmModal && pendingUpgrade && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs animate-fade-in">
          <div className="w-full max-w-md bg-[#0B1528] border-2 border-sky-400/50 rounded-2xl p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <h3 className="text-lg font-display font-bold text-white flex items-center gap-2">
                <MaterialIcon name="verified" className="text-sky-400 text-[20px]" />
                <span>Confirm Attribute Upgrade</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                className="text-slate-400 hover:text-white"
              >
                <MaterialIcon name="close" className="text-[20px]" />
              </button>
            </div>

            <div className="space-y-3 bg-[#070E1C] p-4 rounded-xl border border-white/10">
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-400">Skill:</span>
                <span className="font-bold text-white">{pendingUpgrade.label}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-400">Level Progression:</span>
                <span className="font-mono-tabular font-bold text-sky-300">
                  Level {pendingUpgrade.currentVal} &rarr; Level {pendingUpgrade.currentVal + 1}
                </span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-400">Upgrade Cost:</span>
                <span className="font-mono-tabular font-bold text-amber-400">
                  {pendingUpgrade.cost} VP
                </span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-400">Remaining Balance:</span>
                <span className="font-mono-tabular text-slate-300">
                  {(vpBalance - pendingUpgrade.cost).toLocaleString()} VP
                </span>
              </div>
              <div className="flex items-center justify-between text-sm pt-2 border-t border-white/10">
                <span className="text-slate-400">Projected OVR:</span>
                <span className="font-display font-black text-emerald-400">
                  {currentOvr} &rarr; {projectedOvr}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-300 hover:text-white bg-white/5 border border-white/10"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleExecuteUpgrade}
                className="px-5 py-2 rounded-lg text-xs font-bold bg-gradient-to-r from-sky-400 to-blue-500 text-slate-950 hover:from-sky-300 hover:to-blue-400 shadow-lg flex items-center gap-1.5"
              >
                <MaterialIcon name="check" className="text-[16px]" />
                <span>CONFIRM PURCHASE</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
