import React, { useState, useMemo } from 'react';
import {
  canUnlockSkillNode,
  SKILL_TREES_CATALOG,
  unlockSkillTreeNode,
} from '../engine/ProgressionSystem';
import {
  CareerState,
  SaveFileSchema,
  SkillTreeBranch,
  SkillTreeNode,
} from '../engine/Types';
import { MaterialIcon } from './VisualAssets';

export interface SkillTreesPageProps {
  save: SaveFileSchema;
  onUpdateSave: (updater: (prev: SaveFileSchema) => SaveFileSchema) => void;
  onToast?: (headline: string, detail: string) => void;
  onOpenWallet?: () => void;
}

const TREE_TABS: Array<{
  id: SkillTreeBranch;
  label: string;
  subtitle: string;
  icon: string;
  colorHex: string;
}> = [
  {
    id: 'ATTACKING',
    label: 'Attacking Specialist',
    subtitle: 'Spike Velocity · Angles · Wipe-Offs',
    icon: 'sports_volleyball',
    colorHex: '#EF4444',
  },
  {
    id: 'DEFENSIVE',
    label: 'Defensive Specialist',
    subtitle: 'Digging · Platform Pop · Diving Saves',
    icon: 'shield',
    colorHex: '#38BDF8',
  },
  {
    id: 'BLOCKING',
    label: 'Blocking Specialist',
    subtitle: 'Roof Penetration · Seams · Stuff Blocks',
    icon: 'front_hand',
    colorHex: '#10B981',
  },
  {
    id: 'PLAYMAKER',
    label: 'Playmaker',
    subtitle: 'Setting Tempo · Back-Sets · Distribution',
    icon: 'adjust',
    colorHex: '#F59E0B',
  },
  {
    id: 'ALL_ROUND',
    label: 'All-Round Specialist',
    subtitle: 'Core Balance · Float Serves · Clutch Mastery',
    icon: 'stars',
    colorHex: '#A855F7',
  },
];

export const SkillTreesPage: React.FC<SkillTreesPageProps> = ({
  save,
  onUpdateSave,
  onToast,
  onOpenWallet,
}) => {
  const [selectedBranch, setSelectedBranch] = useState<SkillTreeBranch>('ATTACKING');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  const career = save.career;
  const unlockedNodeIds = useMemo(
    () => new Set(career.unlockedSkillNodeIds ?? []),
    [career.unlockedSkillNodeIds]
  );

  const branchNodes = useMemo(() => {
    return SKILL_TREES_CATALOG.filter((n) => n.treeId === selectedBranch).sort(
      (a, b) => a.tier - b.tier
    );
  }, [selectedBranch]);

  const activeNode = useMemo(() => {
    if (selectedNodeId) {
      const found = branchNodes.find((n) => n.id === selectedNodeId);
      if (found) return found;
    }
    return branchNodes[0];
  }, [selectedNodeId, branchNodes]);

  const activeTabMeta = TREE_TABS.find((t) => t.id === selectedBranch) ?? TREE_TABS[0];

  // Tree mastery percentage
  const branchMasteredCount = branchNodes.filter((n) => unlockedNodeIds.has(n.id)).length;
  const branchMasteryPct = Math.round((branchMasteredCount / branchNodes.length) * 100);

  const handleUnlockNode = (node: SkillTreeNode) => {
    const res = unlockSkillTreeNode(career, node.id);
    if (!res.success) {
      onToast?.('Cannot Unlock Skill', res.message);
      return;
    }

    onUpdateSave((prev) => ({
      ...prev,
      career: res.nextCareer,
    }));

    onToast?.('Skill Mastered!', res.message);
  };

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-6 space-y-6 animate-page-enter">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-purple-500/15 border border-purple-400/35 flex items-center justify-center text-purple-300">
            <MaterialIcon name="account_tree" className="text-[24px]" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-display font-bold text-white leading-none">
              Specialisation Skill Trees
            </h1>
            <p className="text-xs text-slate-400 mt-1 font-mono-tabular">
              5 Mastery Paths · 25 Tiered Nodes · Signature Keystone Abilities
            </p>
          </div>
        </div>

        {/* Currency summary badge */}
        <div className="flex items-center gap-3 bg-[#08101E] px-4 py-2 rounded-xl border border-white/10">
          <div className="text-right">
            <div className="text-[10px] text-slate-400 uppercase font-semibold">Available Funds</div>
            <div className="text-sm font-display font-bold text-amber-400 font-mono-tabular flex items-center gap-1 justify-end">
              <span>{(career.volleyPoints ?? 0).toLocaleString()} VP</span>
              <span className="text-slate-500">·</span>
              <span className="text-sky-300">{(career.xp ?? 0).toLocaleString()} XP</span>
            </div>
          </div>
          {onOpenWallet && (
            <button
              onClick={onOpenWallet}
              className="p-1.5 bg-amber-500/15 hover:bg-amber-500/30 text-amber-400 rounded-lg transition-colors"
              title="Open Coin Wallet"
            >
              <MaterialIcon name="account_balance_wallet" className="text-[18px]" />
            </button>
          )}
        </div>
      </div>

      {/* Specialization Tab Selector */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {TREE_TABS.map((tab) => {
          const isSelected = selectedBranch === tab.id;
          const tabNodes = SKILL_TREES_CATALOG.filter((n) => n.treeId === tab.id);
          const unlockedCount = tabNodes.filter((n) => unlockedNodeIds.has(n.id)).length;
          const pct = Math.round((unlockedCount / tabNodes.length) * 100);

          return (
            <button
              key={tab.id}
              onClick={() => {
                setSelectedBranch(tab.id);
                setSelectedNodeId(null);
              }}
              className={`p-3.5 rounded-xl text-left border transition-all flex flex-col justify-between space-y-2 ${
                isSelected
                  ? 'bg-[#101D36] border-amber-400/60 shadow-lg'
                  : 'bg-[#0A1222] border-white/10 hover:border-white/20'
              }`}
            >
              <div className="flex items-center justify-between">
                <div
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-white"
                  style={{ backgroundColor: `${tab.colorHex}25`, color: tab.colorHex }}
                >
                  <MaterialIcon name={tab.icon} className="text-[18px]" />
                </div>
                <span className="text-[10px] font-mono-tabular font-bold text-slate-400">
                  {unlockedCount}/{tabNodes.length}
                </span>
              </div>

              <div>
                <div className="text-xs font-display font-bold text-white leading-tight">
                  {tab.label}
                </div>
                <div className="text-[10px] text-slate-400 truncate">{tab.subtitle}</div>
              </div>

              {/* Mini progress bar */}
              <div className="w-full h-1 bg-white/10 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all"
                  style={{ width: `${pct}%`, backgroundColor: tab.colorHex }}
                />
              </div>
            </button>
          );
        })}
      </div>

      {/* Main Skill Tree Canvas & Node Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Tree Visual Hierarchy (Tier 1 to Tier 5 Keystone) */}
        <div className="lg:col-span-7 bg-[#0A1324] border border-sky-400/20 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-white/10">
            <div>
              <div className="text-xs text-sky-300 font-semibold uppercase tracking-wider">
                Progression Path
              </div>
              <div className="text-lg font-display font-bold text-white">
                {activeTabMeta.label}
              </div>
            </div>
            <div className="text-right">
              <div className="text-xs font-mono-tabular font-bold text-amber-400">
                {branchMasteryPct}% Mastered
              </div>
              <div className="text-[10px] text-slate-400">
                {branchMasteredCount} of {branchNodes.length} Nodes
              </div>
            </div>
          </div>

          {/* Vertical Node Chain with connecting line */}
          <div className="relative space-y-4 py-2">
            <div className="absolute top-6 bottom-6 left-6 w-0.5 bg-gradient-to-b from-sky-400/40 via-amber-400/40 to-purple-400/40 -z-0" />

            {branchNodes.map((node, index) => {
              const isMastered = unlockedNodeIds.has(node.id);
              const isSelected = activeNode?.id === node.id;
              const check = canUnlockSkillNode(career, node);
              const canUnlock = check.canUnlock;
              const isKeystone = node.tier === 5;

              return (
                <div
                  key={node.id}
                  onClick={() => setSelectedNodeId(node.id)}
                  className={`relative z-10 p-3.5 rounded-xl border cursor-pointer transition-all flex items-center justify-between gap-4 ${
                    isSelected
                      ? 'bg-[#122240] border-amber-400 shadow-md ring-1 ring-amber-400/40'
                      : isMastered
                      ? 'bg-[#0B172E] border-emerald-500/40 hover:border-emerald-500/70'
                      : canUnlock
                      ? 'bg-[#0C1933] border-sky-400/40 hover:border-sky-400'
                      : 'bg-[#070D18] border-white/5 opacity-65 hover:opacity-85'
                  }`}
                >
                  <div className="flex items-center gap-3.5">
                    {/* Tier Indicator Circle */}
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                        isMastered
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-400'
                          : canUnlock
                          ? 'bg-sky-500/20 border-sky-400 text-sky-300'
                          : 'bg-white/5 border-white/10 text-slate-500'
                      }`}
                    >
                      {isMastered ? (
                        <MaterialIcon name="check_circle" className="text-[20px]" filled />
                      ) : (
                        <MaterialIcon name={node.iconName} className="text-[20px]" />
                      )}
                    </div>

                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-mono-tabular px-1.5 py-0.5 rounded bg-white/10 text-slate-300 font-semibold">
                          Tier {node.tier}
                        </span>
                        {isKeystone && (
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-purple-500/30 text-purple-300 uppercase">
                            Signature Keystone
                          </span>
                        )}
                      </div>
                      <div className="text-sm font-display font-bold text-white mt-0.5">
                        {node.title}
                      </div>
                      <div className="text-[11px] text-slate-400">{node.shortDesc}</div>
                    </div>
                  </div>

                  {/* Status badge */}
                  <div className="text-right shrink-0">
                    {isMastered ? (
                      <span className="text-[11px] font-bold text-emerald-400 flex items-center gap-1 justify-end">
                        <MaterialIcon name="verified" className="text-[14px]" />
                        <span>Mastered</span>
                      </span>
                    ) : canUnlock ? (
                      <span className="text-[11px] font-bold text-sky-400 animate-pulse">
                        Ready to Master
                      </span>
                    ) : (
                      <span className="text-[11px] text-slate-500 flex items-center gap-1 justify-end">
                        <MaterialIcon name="lock" className="text-[14px]" />
                        <span>Locked</span>
                      </span>
                    )}
                    <div className="text-[10px] text-amber-300 font-mono-tabular mt-0.5">
                      {node.costVp} VP · {node.costXp} XP
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Selected Node Detailed Inspector & Action */}
        <div className="lg:col-span-5 bg-[#0D182C] border border-sky-400/25 rounded-2xl p-5 space-y-5">
          {activeNode ? (
            <>
              <div className="flex items-start justify-between gap-3 pb-4 border-b border-white/10">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-400">
                    <MaterialIcon name={activeNode.iconName} className="text-[26px]" />
                  </div>
                  <div>
                    <span className="text-[10px] font-mono-tabular font-bold uppercase tracking-wider text-amber-300">
                      Tier {activeNode.tier} Skill Node
                    </span>
                    <h3 className="text-lg font-display font-bold text-white leading-tight">
                      {activeNode.title}
                    </h3>
                  </div>
                </div>

                {unlockedNodeIds.has(activeNode.id) && (
                  <span className="px-2.5 py-1 rounded bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-bold text-[10px] uppercase">
                    Active
                  </span>
                )}
              </div>

              {/* Description & Gameplay Benefit */}
              <div className="space-y-3">
                <div className="p-3 rounded-xl bg-[#070E1A] border border-white/10 space-y-1">
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    Core Technique
                  </div>
                  <div className="text-xs text-slate-300 leading-relaxed">
                    {activeNode.shortDesc}
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-400/30 space-y-1">
                  <div className="text-[10px] font-bold text-amber-300 uppercase tracking-wider flex items-center gap-1">
                    <MaterialIcon name="bolt" className="text-[14px]" />
                    <span>Gameplay Impact</span>
                  </div>
                  <div className="text-xs font-semibold text-white">
                    {activeNode.gameplayBenefit}
                  </div>
                </div>

                {/* Attribute Gain Preview */}
                <div className="p-3 rounded-xl bg-[#070E1A] border border-white/10 flex items-center justify-between">
                  <span className="text-xs text-slate-400">Attribute Improvement</span>
                  <span className="text-xs font-display font-bold text-emerald-400 font-mono-tabular">
                    +{activeNode.attributeGainAmount} {activeNode.attributeGainKey}
                  </span>
                </div>

                {activeNode.unlockedAbilityId && (
                  <div className="p-3.5 rounded-xl bg-purple-500/15 border border-purple-400/40 space-y-1">
                    <div className="text-[10px] font-bold text-purple-300 uppercase tracking-wider flex items-center gap-1">
                      <MaterialIcon name="auto_awesome" className="text-[14px]" />
                      <span>Signature Special Ability Unlocked</span>
                    </div>
                    <div className="text-xs text-purple-200">
                      Unlocks and equips the <strong className="text-white">{activeNode.title}</strong>{' '}
                      ability for in-match clutch activation!
                    </div>
                  </div>
                )}
              </div>

              {/* Cost & Unlock Action */}
              <div className="pt-3 border-t border-white/10 space-y-3">
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-2.5 bg-[#070E1A] rounded-lg border border-white/10 text-center">
                    <div className="text-[10px] text-slate-400">Required VP</div>
                    <div className="text-sm font-bold text-amber-400 font-mono-tabular">
                      {activeNode.costVp} VP
                    </div>
                  </div>
                  <div className="p-2.5 bg-[#070E1A] rounded-lg border border-white/10 text-center">
                    <div className="text-[10px] text-slate-400">Required XP</div>
                    <div className="text-sm font-bold text-sky-400 font-mono-tabular">
                      {activeNode.costXp} XP
                    </div>
                  </div>
                </div>

                {unlockedNodeIds.has(activeNode.id) ? (
                  <div className="w-full py-2.5 bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-bold text-xs rounded-xl text-center flex items-center justify-center gap-1.5">
                    <MaterialIcon name="check_circle" className="text-[16px]" filled />
                    <span>Skill Node Fully Mastered</span>
                  </div>
                ) : (
                  (() => {
                    const check = canUnlockSkillNode(career, activeNode);
                    return (
                      <div className="space-y-1.5">
                        <button
                          disabled={!check.canUnlock}
                          onClick={() => handleUnlockNode(activeNode)}
                          className={`w-full py-2.5 rounded-xl font-display font-bold text-xs flex items-center justify-center gap-1.5 transition-all ${
                            check.canUnlock
                              ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-lg cursor-pointer'
                              : 'bg-white/5 text-slate-500 cursor-not-allowed border border-white/10'
                          }`}
                        >
                          <MaterialIcon name="lock_open" className="text-[16px]" />
                          <span>Master Technique ({activeNode.costVp} VP)</span>
                        </button>
                        {!check.canUnlock && (
                          <div className="text-[11px] text-rose-400 text-center font-medium">
                            {check.reason}
                          </div>
                        )}
                      </div>
                    );
                  })()
                )}
              </div>
            </>
          ) : (
            <div className="py-12 text-center text-slate-500">
              Select a node from the progression path to view details.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
