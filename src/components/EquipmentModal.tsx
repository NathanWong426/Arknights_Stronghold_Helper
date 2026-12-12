import { useMemo, useState } from 'react';
import { Search, Sparkles, X } from 'lucide-react';
import type { CovenantData, EquipmentData } from '../types/game';
import { getTierShort, getTierStyle } from '../utils/tierColors';

interface EquipmentModalProps {
  open: boolean;
  targetOperatorName: string | null;
  targetSlotIndex: number;
  currentEquipment: string[];
  equipment: EquipmentData[];
  covenantMap: ReadonlyMap<string, CovenantData>;
  onSelectEquipment: (eqName: string) => void;
  onClose: () => void;
}

export function EquipmentModal({
  open,
  targetOperatorName,
  targetSlotIndex,
  currentEquipment,
  equipment,
  covenantMap,
  onSelectEquipment,
  onClose,
}: EquipmentModalProps) {
  const [query, setQuery] = useState('');
  const [onlyJobChange, setOnlyJobChange] = useState(false);

  const hasActivatorEquipped = currentEquipment.includes('变形同构体');

  const sortedFiltered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = equipment.filter((eq) => {
      if (onlyJobChange && eq.name !== '变形同构体' && !eq.jobChangeCovenant) {
        return false;
      }
      if (q) {
        const hay = `${eq.name} ${eq.jobChangeCovenant} ${eq.normalEffect} ${eq.eliteEffect}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      // 置顶“变形同构体”
      if (a.name === '变形同构体') return -1;
      if (b.name === '变形同构体') return 1;
      // 其次置顶转职装备
      const aj = a.jobChangeCovenant ? 0 : 1;
      const bj = b.jobChangeCovenant ? 0 : 1;
      if (aj !== bj) return aj - bj;
      if (a.tier !== b.tier) return a.tier - b.tier;
      return a.name.localeCompare(b.name, 'zh-CN');
    });
  }, [equipment, onlyJobChange, query]);

  if (!open || !targetOperatorName) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex max-h-[82vh] w-full max-w-3xl flex-col rounded-lg border border-slate-700 bg-[#0e131d] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
          <div>
            <h3 className="text-sm font-bold text-slate-100">
              为【{targetOperatorName}】配置第 {targetSlotIndex + 1} 号装备槽
            </h3>
            <p className="text-xs text-slate-400">
              {hasActivatorEquipped
                ? '已佩戴「变形同构体」：再佩戴任意带【转职】标记的装备，即可立即赋予对应盟约！'
                : '提示：同时佩戴「变形同构体」与对应「转职装备」可使该干员获得额外盟约。'}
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

        <div className="flex flex-wrap items-center gap-2 border-b border-slate-800/80 px-4 py-2.5">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索装备名称、转职盟约或属性..."
              className="w-full rounded border border-slate-700 bg-slate-950 py-1.5 pl-8 pr-3 text-xs text-slate-100 outline-none focus:border-sky-400"
            />
          </div>
          <button
            type="button"
            onClick={() => setOnlyJobChange((v) => !v)}
            className={`flex items-center gap-1 rounded border px-2.5 py-1.5 text-xs transition cursor-pointer ${
              onlyJobChange
                ? 'border-amber-400 bg-amber-400/20 text-amber-200'
                : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-600'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5 text-amber-400" />
            <span>仅看变形同构体与转职装备</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2 overflow-y-auto p-4 sm:grid-cols-2">
          {sortedFiltered.map((eq) => {
            const tierStyle = getTierStyle(eq.tier);
            const covIcon = eq.jobChangeCovenant
              ? covenantMap.get(eq.jobChangeCovenant)?.icon
              : undefined;
            const isActivator = eq.name === '变形同构体';

            return (
              <button
                key={eq.name}
                type="button"
                onClick={() => onSelectEquipment(eq.name)}
                className={`flex items-start gap-2.5 rounded-md border p-2.5 text-left transition cursor-pointer ${
                  isActivator
                    ? 'border-amber-400/80 bg-amber-500/10 hover:bg-amber-500/20'
                    : eq.jobChangeCovenant
                      ? 'border-sky-500/40 bg-[#131a28] hover:border-sky-400'
                      : 'border-slate-800 bg-[#111622] hover:border-slate-600'
                }`}
              >
                <img
                  src={eq.icon}
                  alt={eq.name}
                  className="h-11 w-11 shrink-0 rounded border border-slate-700 bg-slate-950 object-cover"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-bold text-slate-100">{eq.name}</span>
                    <span className={`rounded bg-slate-900 px-1 text-[10px] ${tierStyle.text}`}>
                      {getTierShort(eq.tier)}阶
                    </span>
                    {isActivator && (
                      <span className="rounded bg-amber-400/25 px-1.5 text-[10px] font-semibold text-amber-200">
                        转职激活器
                      </span>
                    )}
                    {eq.jobChangeCovenant && (
                      <span className="flex items-center gap-0.5 rounded border border-sky-500/40 bg-sky-500/15 px-1 text-[10px] text-sky-200">
                        {covIcon && (
                          <img
                            src={covIcon}
                            alt={eq.jobChangeCovenant}
                            className="h-3 w-3 object-contain"
                          />
                        )}
                        转职:{eq.jobChangeCovenant}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 whitespace-pre-line text-[11px] leading-snug text-slate-300">
                    {(eq.normalEffect || eq.eliteEffect).replace(/\\n/g, '\n')}
                  </p>
                  {eq.fusionFormula && (
                    <p className="mt-0.5 text-[10px] text-amber-300/80">
                      合成：{eq.fusionFormula}
                    </p>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
