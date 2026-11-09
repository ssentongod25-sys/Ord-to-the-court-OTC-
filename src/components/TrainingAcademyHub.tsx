import React, { useState } from 'react';
import {
  ACADEMY_PROGRAMS_CATALOG,
  executeInteractiveTrainingSession,
} from '../engine/ProgressionSystem';
import {
  CareerState,
  DrillId,
  SaveFileSchema,
  TrainingAcademyProgram,
  TrainingSessionRecord,
} from '../engine/Types';
import { MaterialIcon } from './VisualAssets';

export interface TrainingAcademyHubProps {
  save: SaveFileSchema;
  onUpdateSave: (updater: (prev: SaveFileSchema) => SaveFileSchema) => void;
  onLaunch3DDrill: (drillId: DrillId) => void;
  onToast?: (headline: string, detail: string) => void;
}

export type TrainingDifficulty = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED' | 'PROFESSIONAL';

export const TrainingAcademyHub: React.FC<TrainingAcademyHubProps> = ({
  save,
  onUpdateSave,
  onLaunch3DDrill,
  onToast,
}) => {
  const [selectedDifficulty, setSelectedDifficulty] = useState<TrainingDifficulty>('INTERMEDIATE');
  const [activeProgramId, setActiveProgramId] = useState<string>('prog_01_jump');
  const [activeTab, setActiveTab] = useState<'PROGRAMS' | 'RECORDS'>('PROGRAMS');

  const career = save.career;
  const trainingRecords = career.trainingRecords ?? [];

  const activeProgram =
    ACADEMY_PROGRAMS_CATALOG.find((p) => p.id === activeProgramId) ??
    ACADEMY_PROGRAMS_CATALOG[0];

  const handleExecuteTraining = (prog: TrainingAcademyProgram) => {
    // Interactive execution with random performance skill score (0.78 - 0.98)
    const performanceRatio = 0.8 + Math.random() * 0.18;
    const res = executeInteractiveTrainingSession(
      career,
      prog.id,
      selectedDifficulty,
      performanceRatio
    );

    onUpdateSave((prev) => ({
      ...prev,
      career: res.nextCareer,
    }));

    onToast?.(res.headline, res.detail);
  };

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-6 space-y-6 animate-page-enter">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-sky-500/15 border border-sky-400/35 flex items-center justify-center text-sky-300">
            <MaterialIcon name="school" className="text-[24px]" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-display font-bold text-white leading-none">
              Pro Training Academy
            </h1>
            <p className="text-xs text-slate-400 mt-1 font-mono-tabular">
              12 Professional Training Curriculums · 4 Difficulty Tiers · Attribute Growth
            </p>
          </div>
        </div>

        {/* View Switcher: Programs vs Records */}
        <div className="flex items-center gap-1 bg-[#0A1428] p-1 rounded-xl border border-white/10">
          <button
            onClick={() => setActiveTab('PROGRAMS')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
              activeTab === 'PROGRAMS'
                ? 'bg-sky-500 text-slate-950 font-bold'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <MaterialIcon name="fitness_center" className="text-[16px]" />
            <span>12 Programmes</span>
          </button>
          <button
            onClick={() => setActiveTab('RECORDS')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
              activeTab === 'RECORDS'
                ? 'bg-amber-500 text-slate-950 font-bold'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <MaterialIcon name="history" className="text-[16px]" />
            <span>Training Log ({trainingRecords.length})</span>
          </button>
        </div>
      </div>

      {activeTab === 'PROGRAMS' ? (
        <div className="space-y-6">
          {/* Difficulty Filter Bar */}
          <div className="bg-[#0D182C] border border-sky-400/20 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-300 font-semibold">Training Intensity:</span>
              <div className="flex items-center gap-1 bg-[#060D1A] p-1 rounded-xl border border-white/10 text-xs font-semibold">
                {(['BEGINNER', 'INTERMEDIATE', 'ADVANCED', 'PROFESSIONAL'] as const).map((diff) => (
                  <button
                    key={diff}
                    onClick={() => setSelectedDifficulty(diff)}
                    className={`px-3 py-1 rounded-lg transition-colors ${
                      selectedDifficulty === diff
                        ? diff === 'PROFESSIONAL'
                          ? 'bg-rose-500 text-white font-bold'
                          : diff === 'ADVANCED'
                          ? 'bg-amber-500 text-slate-950 font-bold'
                          : diff === 'INTERMEDIATE'
                          ? 'bg-sky-500 text-slate-950 font-bold'
                          : 'bg-emerald-500 text-slate-950 font-bold'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {diff.charAt(0) + diff.slice(1).toLowerCase()}
                  </button>
                ))}
              </div>
            </div>

            <div className="text-xs text-slate-400 font-mono-tabular">
              Difficulty Multiplier:{' '}
              <strong className="text-amber-400">
                {selectedDifficulty === 'PROFESSIONAL'
                  ? '1.6x XP/VP'
                  : selectedDifficulty === 'ADVANCED'
                  ? '1.35x XP/VP'
                  : selectedDifficulty === 'INTERMEDIATE'
                  ? '1.15x XP/VP'
                  : '1.0x XP/VP'}
              </strong>
            </div>
          </div>

          {/* 12 Programs Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {ACADEMY_PROGRAMS_CATALOG.map((prog) => {
              const isSelected = activeProgramId === prog.id;
              const targetVal = career.athlete.attributes[prog.targetAttributeKey] ?? 60;
              const diffMultiplier =
                selectedDifficulty === 'PROFESSIONAL'
                  ? 1.6
                  : selectedDifficulty === 'ADVANCED'
                  ? 1.35
                  : selectedDifficulty === 'INTERMEDIATE'
                  ? 1.15
                  : 1.0;
              const calcXp = Math.round(prog.baseXpReward * diffMultiplier);
              const calcVp = Math.round(prog.baseVpReward * diffMultiplier);

              return (
                <div
                  key={prog.id}
                  onClick={() => setActiveProgramId(prog.id)}
                  className={`p-4 rounded-2xl border transition-all flex flex-col justify-between space-y-3 ${
                    isSelected
                      ? 'bg-[#10203C] border-sky-400/60 shadow-lg ring-1 ring-sky-400/30'
                      : 'bg-[#0B1527] border-white/10 hover:border-white/20'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-sky-500/20 border border-sky-400/35 flex items-center justify-center text-sky-300 shrink-0">
                        <MaterialIcon name={prog.iconName} className="text-[22px]" />
                      </div>
                      <div>
                        <span className="text-[10px] font-mono-tabular font-bold text-amber-300 uppercase tracking-wider">
                          Module {prog.programNumber} · {prog.category}
                        </span>
                        <h3 className="text-sm font-display font-bold text-white leading-tight">
                          {prog.title}
                        </h3>
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-slate-300 leading-relaxed min-h-[36px]">
                    {prog.focusSummary}
                  </p>

                  <div className="pt-2 border-t border-white/10 flex items-center justify-between text-xs font-mono-tabular">
                    <div className="text-slate-400">
                      Target:{' '}
                      <strong className="text-emerald-400 font-bold">
                        {prog.targetAttributeKey} ({targetVal})
                      </strong>
                    </div>
                    <div className="text-amber-400 font-bold">
                      +{calcVp} VP · +{calcXp} XP
                    </div>
                  </div>

                  {/* Actions: Live 3D Drill or Interactive Academy Session */}
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    {prog.drillId && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onLaunch3DDrill(prog.drillId!);
                        }}
                        className="py-1.5 px-2 bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-sky-200 text-xs font-semibold rounded-lg flex items-center justify-center gap-1 transition-colors"
                      >
                        <MaterialIcon name="sports_volleyball" className="text-[15px]" />
                        <span>3D Court Drill</span>
                      </button>
                    )}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleExecuteTraining(prog);
                      }}
                      className={`py-1.5 px-2 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold rounded-lg flex items-center justify-center gap-1 transition-colors ${
                        !prog.drillId ? 'col-span-2' : ''
                      }`}
                    >
                      <MaterialIcon name="play_arrow" className="text-[15px]" filled />
                      <span>Execute Practice</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* Training Log Ledger */
        <div className="bg-[#0B1527] border border-sky-400/20 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-white font-display font-bold text-base">
              <MaterialIcon name="receipt_long" className="text-[20px] text-sky-400" />
              <span>Training Academy Session Log</span>
            </div>
            <div className="text-xs text-slate-400 font-mono-tabular">
              Total Sessions Completed: {trainingRecords.length}
            </div>
          </div>

          {trainingRecords.length === 0 ? (
            <div className="py-12 text-center text-slate-500 space-y-2">
              <MaterialIcon name="fitness_center" className="text-[36px] opacity-40 mx-auto" />
              <div>No training sessions completed yet. Start your first session above!</div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-white/10 text-slate-400 font-semibold uppercase tracking-wider text-[10px]">
                    <th className="py-2.5 px-3">Date</th>
                    <th className="py-2.5 px-3">Programme</th>
                    <th className="py-2.5 px-3">Difficulty</th>
                    <th className="py-2.5 px-3">Grade</th>
                    <th className="py-2.5 px-3">Performance</th>
                    <th className="py-2.5 px-3">Skill Gain</th>
                    <th className="py-2.5 px-3 text-right">Rewards</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 font-mono-tabular">
                  {trainingRecords.map((rec) => (
                    <tr key={rec.id} className="hover:bg-white/5 transition-colors">
                      <td className="py-2.5 px-3 text-slate-400 text-[11px]">
                        {new Date(rec.dateIso).toLocaleDateString(undefined, {
                          month: 'short',
                          day: 'numeric',
                        })}
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-white font-sans">
                        {rec.programTitle}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="px-2 py-0.5 rounded bg-white/10 text-slate-300 font-semibold text-[10px]">
                          {rec.difficulty}
                        </span>
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                            rec.grade === 'S'
                              ? 'bg-amber-500/20 text-amber-400 border border-amber-400/40'
                              : rec.grade === 'A'
                              ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-400/40'
                              : rec.grade === 'B'
                              ? 'bg-sky-500/20 text-sky-400 border border-sky-400/40'
                              : 'bg-slate-500/20 text-slate-400'
                          }`}
                        >
                          Grade {rec.grade}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-300">{rec.score}%</td>
                      <td className="py-2.5 px-3">
                        {rec.attrDelta > 0 ? (
                          <span className="text-emerald-400 font-bold">
                            +1 {rec.attrImprovedKey}
                          </span>
                        ) : (
                          <span className="text-slate-500">Trained</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right text-amber-300 font-bold">
                        +{rec.vpAwarded} VP · +{rec.xpAwarded} XP
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
