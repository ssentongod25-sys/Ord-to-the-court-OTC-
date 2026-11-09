import React, { useState, useMemo } from 'react';
import { CareerState, CoinTransaction } from '../engine/Types';
import { MaterialIcon } from './VisualAssets';

export interface CoinWalletModalProps {
  career: CareerState;
  isOpen: boolean;
  onClose: () => void;
  onNavigateShop?: () => void;
}

export const CoinWalletModal: React.FC<CoinWalletModalProps> = ({
  career,
  isOpen,
  onClose,
  onNavigateShop,
}) => {
  const [filterType, setFilterType] = useState<'ALL' | 'EARN' | 'SPEND'>('ALL');

  const currentBalance = career.volleyPoints ?? 0;
  const lifetimeEarned = career.totalCoinsEarned ?? currentBalance;
  const lifetimeSpent = career.totalCoinsSpent ?? 0;
  const transactions = career.transactions ?? [];

  const filteredTransactions = useMemo(() => {
    if (filterType === 'ALL') return transactions;
    return transactions.filter((tx) => tx.type === filterType);
  }, [transactions, filterType]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-3xl bg-[#091222] border border-sky-400/30 rounded-2xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between bg-[#0B172B]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-400">
              <MaterialIcon name="account_balance_wallet" className="text-[24px]" filled />
            </div>
            <div>
              <h2 className="text-xl font-display font-bold text-white">
                ORD TO THE COURT (OTC) Coins Economy
              </h2>
              <p className="text-xs text-slate-400 font-mono-tabular">
                Secure Persistent OTC Coins Ledger · Non-Inflationary Currency System
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/10 flex items-center justify-center text-slate-400 hover:text-white transition-colors"
          >
            <MaterialIcon name="close" className="text-[20px]" />
          </button>
        </div>

        {/* Balance Overview Cards */}
        <div className="p-6 grid grid-cols-1 sm:grid-cols-3 gap-4 border-b border-white/10 bg-[#070E1A]">
          <div className="bg-[#0E1A30] border border-amber-400/40 rounded-xl p-4 flex flex-col justify-between relative overflow-hidden">
            <div className="text-[11px] font-semibold text-amber-300 uppercase tracking-wider">
              Current Available OTC Coins
            </div>
            <div className="text-3xl font-display font-bold text-amber-400 my-1 font-mono-tabular flex items-center gap-1.5">
              <span>{currentBalance.toLocaleString()}</span>
              <span className="text-sm font-sans font-medium text-amber-300">OTC Coins</span>
            </div>
            <div className="text-[10px] text-slate-400 flex items-center gap-1">
              <MaterialIcon name="verified" className="text-[14px] text-emerald-400" />
              <span>Available for upgrades & gear</span>
            </div>
          </div>

          <div className="bg-[#0E1A30] border border-emerald-500/30 rounded-xl p-4 flex flex-col justify-between">
            <div className="text-[11px] font-semibold text-emerald-300 uppercase tracking-wider">
              Lifetime Earned
            </div>
            <div className="text-2xl font-display font-bold text-emerald-400 my-1 font-mono-tabular">
              +{lifetimeEarned.toLocaleString()} OTC
            </div>
            <div className="text-[10px] text-slate-400">
              From matches, cups, drills & challenges
            </div>
          </div>

          <div className="bg-[#0E1A30] border border-rose-500/30 rounded-xl p-4 flex flex-col justify-between">
            <div className="text-[11px] font-semibold text-rose-300 uppercase tracking-wider">
              Lifetime Invested
            </div>
            <div className="text-2xl font-display font-bold text-rose-400 my-1 font-mono-tabular">
              -{lifetimeSpent.toLocaleString()} OTC
            </div>
            <div className="text-[10px] text-slate-400">
              Invested into skills, abilities & equipment
            </div>
          </div>
        </div>

        {/* Earning Roadmap Guide */}
        <div className="px-6 py-3 bg-[#0B1629] border-b border-white/5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-slate-300">
            <MaterialIcon name="monetization_on" className="text-[16px] text-amber-400" />
            <span className="font-semibold text-white">How To Earn OTC Coins:</span>
            <span className="text-slate-400">
              Match Wins (+95 OTC) · Cups (+340-750 OTC) · 3/3 Daily Sweep (+250 OTC) · Training Drills (+45-65 OTC)
            </span>
          </div>
          {onNavigateShop && (
            <button
              onClick={() => {
                onClose();
                onNavigateShop();
              }}
              className="px-3 py-1 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-md transition-colors flex items-center gap-1"
            >
              <MaterialIcon name="storefront" className="text-[14px]" />
              <span>Open Upgrade Shop</span>
            </button>
          )}
        </div>

        {/* Transaction History Filter & Ledger */}
        <div className="p-6 flex-1 overflow-y-auto space-y-4">
          <div className="flex items-center justify-between">
            <div className="text-sm font-display font-bold text-white flex items-center gap-2">
              <MaterialIcon name="receipt_long" className="text-[18px] text-sky-400" />
              <span>Transaction Ledger ({transactions.length} Records)</span>
            </div>

            <div className="flex items-center gap-1 bg-[#050B14] p-1 rounded-lg border border-white/10 text-xs">
              <button
                onClick={() => setFilterType('ALL')}
                className={`px-3 py-1 rounded-md transition-colors ${
                  filterType === 'ALL'
                    ? 'bg-sky-500 text-slate-950 font-bold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                All
              </button>
              <button
                onClick={() => setFilterType('EARN')}
                className={`px-3 py-1 rounded-md transition-colors ${
                  filterType === 'EARN'
                    ? 'bg-emerald-500 text-slate-950 font-bold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Earned (+)
              </button>
              <button
                onClick={() => setFilterType('SPEND')}
                className={`px-3 py-1 rounded-md transition-colors ${
                  filterType === 'SPEND'
                    ? 'bg-rose-500 text-slate-950 font-bold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Spent (-)
              </button>
            </div>
          </div>

          {filteredTransactions.length === 0 ? (
            <div className="py-12 text-center text-slate-500 space-y-2">
              <MaterialIcon name="receipt" className="text-[36px] opacity-40 mx-auto" />
              <div className="text-sm">No transaction records found under this filter.</div>
            </div>
          ) : (
            <div className="space-y-2">
              {filteredTransactions.map((tx) => {
                const isEarn = tx.type === 'EARN';
                return (
                  <div
                    key={tx.id}
                    className="p-3 bg-[#0B1527] border border-white/5 hover:border-white/15 rounded-xl flex items-center justify-between gap-3 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                          isEarn
                            ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                            : 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                        }`}
                      >
                        <MaterialIcon
                          name={isEarn ? 'arrow_downward' : 'arrow_upward'}
                          className="text-[16px]"
                        />
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-white">{tx.description}</div>
                        <div className="text-[10px] text-slate-400 flex items-center gap-2">
                          <span className="font-mono-tabular">
                            {new Date(tx.timestamp).toLocaleString(undefined, {
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                          <span>•</span>
                          <span className="uppercase tracking-wider text-[9px] text-sky-300">
                            {tx.category.replace(/_/g, ' ')}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="text-right">
                      <div
                        className={`text-sm font-display font-bold font-mono-tabular ${
                          isEarn ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {isEarn ? `+${tx.amount.toLocaleString()}` : `-${tx.amount.toLocaleString()}`} OTC
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono-tabular">
                        Balance: {tx.balanceAfter.toLocaleString()} OTC
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-white/10 bg-[#08101E] flex items-center justify-between text-xs text-slate-400">
          <div className="flex items-center gap-1.5">
            <MaterialIcon name="lock" className="text-[14px] text-amber-400" />
            <span>Anti-Exploit Balance Guard Verified</span>
          </div>
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-white/10 hover:bg-white/15 text-white font-semibold rounded-lg transition-colors"
          >
            Close Wallet
          </button>
        </div>
      </div>
    </div>
  );
};
