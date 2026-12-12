import { Ban, RotateCcw, X } from 'lucide-react';
import type { CovenantData } from '../types/game';

interface BpBanModalProps {
  open: boolean;
  onClose: () => void;
  covenants: CovenantData[];
  manualBans: string[];
  modePoolUnavailable: ReadonlySet<string>;
  onToggleBan: (name: string) => void;
  onClearBans: () => void;
}

export function BpBanModal({
  open,
  onClose,
  covenants,
  manualBans,
  modePoolUnavailable,
  onToggleBan,
  onClearBans,
}: BpBanModalProps) {
  if (!open) return null;
  const manualSet = new Set(manualBans);
  const coreCovs = covenants.filter((c) => c.kind === 'core');
  const addCovs = covenants.filter((c) => c.kind === 'additional');

  const renderGrid = (list: CovenantData[]) => (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {list.map((cov) => {
        const isManualBanned = manualSet.has(cov.name);
        const isModeOut = modePoolUnavailable.has(cov.name);
        return (
          <button
            key={cov.name}
            type="button"
            disabled={isModeOut}
            onClick={() => onToggleBan(cov.name)}
            className={`flex items-center gap-2 rounded border px-2.5 py-2 text-left text-xs transition ${
              isModeOut
                ? 'cursor-not-allowed border-slate-800 bg-slate-950/70 text-slate-600 opacity-50'
                : isManualBanned
                  ? 'cursor-pointer border-rose-500/70 bg-rose-500/15 text-rose-200'
                  : 'cursor-pointer border-slate-800 bg-slate-900/90 text-slate-200 hover:border-slate-600'
            }`}
          >
            <img src={cov.icon} alt={cov.name} className="h-6 w-6 shrink-0 object-contain" />
            <div className="min-w-0 flex-1">
              <div className={`truncate font-semibold ${isManualBanned || isModeOut ? 'line-through' : ''}`}>
                {cov.name}
              </div>
              <div className="text-[10px] text-slate-400">
                {isModeOut ? '模式未开放' : isManualBanned ? '本局已 Ban' : '可用'}
              </div>
            </div>
            {isManualBanned && <Ban className="h-3.5 w-3.5 shrink-0 text-rose-400" />}
          </button>
        );
      })}
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-lg border border-slate-700 bg-[#0e131d] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
          <div>
            <h3 className="text-sm font-bold text-slate-100">
              本局禁用盟约配置 (BP Ban 位)
            </h3>
            <p className="text-xs text-slate-400">
              勾选本局未刷出或被禁用的盟约，系统将自动屏蔽对应激活状态与补位推荐。
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[70vh] space-y-4 overflow-y-auto p-4">
          <div>
            <div className="mb-2 text-xs font-semibold text-sky-300">核心盟约 (10)</div>
            {renderGrid(coreCovs)}
          </div>
          <div>
            <div className="mb-2 text-xs font-semibold text-slate-300">附加盟约 (16)</div>
            {renderGrid(addCovs)}
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-slate-800 px-4 py-2.5">
          <button
            type="button"
            onClick={onClearBans}
            className="flex items-center gap-1 rounded border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>重置全部 Ban 位</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded bg-sky-500 px-4 py-1.5 text-xs font-bold text-slate-950 hover:bg-sky-400 cursor-pointer"
          >
            确认完成
          </button>
        </div>
      </div>
    </div>
  );
}
