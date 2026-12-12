import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  Check,
  Filter,
  Search,
  Sparkles,
  UserPlus,
  X,
} from 'lucide-react';
import type {
  CovenantData,
  OperatorData,
  OperatorRecommendation,
} from '../types/game';
import { getTierShort, getTierStyle } from '../utils/tierColors';

interface OperatorPickerProps {
  operators: OperatorData[];
  covenants: CovenantData[];
  covenantMap: ReadonlyMap<string, CovenantData>;
  bannedCovenants: ReadonlySet<string>;
  boardNames: ReadonlySet<string>;
  benchNames: ReadonlySet<string>;
  recommendations: ReadonlyMap<string, OperatorRecommendation>;
  selectedCovenant: string | null;
  onSelectCovenant: (name: string | null) => void;
  onToggleBoardOperator: (operatorName: string) => void;
  onAddBenchOperator: (operatorName: string) => void;
}

const TIER_FILTERS = [
  { value: -1, label: '全部等阶' },
  { value: 1, label: 'Ⅰ阶' },
  { value: 2, label: 'Ⅱ阶' },
  { value: 3, label: 'Ⅲ阶' },
  { value: 4, label: 'Ⅳ阶' },
  { value: 5, label: 'Ⅴ阶' },
  { value: 6, label: 'Ⅵ阶' },
];

const TRAIT_FILTERS = ['全部特质', '持续叠加', '整备能力', '作战能力'];
const PROF_FILTERS = ['全部职业', '先锋', '近卫', '重装', '狙击', '术师', '医疗', '辅助', '特种'];
const POS_FILTERS = [
  { value: 'ALL', label: '全站位' },
  { value: 'MELEE', label: '近战' },
  { value: 'RANGED', label: '远程' },
];

export function OperatorPicker({
  operators,
  covenants,
  covenantMap,
  bannedCovenants,
  boardNames,
  benchNames,
  recommendations,
  selectedCovenant,
  onSelectCovenant,
  onToggleBoardOperator,
  onAddBenchOperator,
}: OperatorPickerProps) {
  const [query, setQuery] = useState('');
  const [tierFilter, setTierFilter] = useState(-1);
  const [traitFilter, setTraitFilter] = useState('全部特质');
  const [profFilter, setProfFilter] = useState('全部职业');
  const [posFilter, setPosFilter] = useState('ALL');
  const [onlyRecommended, setOnlyRecommended] = useState(false);
  const [hoveredOp, setHoveredOp] = useState<OperatorData | null>(null);

  const filteredOperators = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = operators.filter((op) => {
      if (tierFilter !== -1 && op.tier !== tierFilter) return false;
      if (profFilter !== '全部职业' && op.professionZh !== profFilter) return false;
      if (posFilter !== 'ALL' && op.position !== posFilter) return false;
      if (
        selectedCovenant &&
        !op.coreCovenants.includes(selectedCovenant) &&
        !op.additionalCovenants.includes(selectedCovenant)
      ) {
        return false;
      }
      if (traitFilter !== '全部特质') {
        const hasTrait =
          op.normalTraits.some((t) => t.traitType === traitFilter) ||
          op.eliteTraits.some((t) => t.traitType === traitFilter);
        if (!hasTrait) return false;
      }
      if (onlyRecommended) {
        const rec = recommendations.get(op.name);
        if (
          !rec ||
          (rec.newlyActivated.length === 0 &&
            rec.upgraded.length === 0 &&
            rec.helpsAlmost.length === 0)
        ) {
          return false;
        }
      }
      if (q) {
        const hay = [
          op.name,
          op.professionZh,
          ...op.coreCovenants,
          ...op.additionalCovenants,
          ...op.normalTraits.map((t) => t.traitDescription),
          ...op.eliteTraits.map((t) => t.traitDescription),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (onlyRecommended) {
        const sa = recommendations.get(a.name)?.score ?? 0;
        const sb = recommendations.get(b.name)?.score ?? 0;
        if (sb !== sa) return sb - sa;
      }
      const ta = a.tier === 0 ? 99 : a.tier;
      const tb = b.tier === 0 ? 99 : b.tier;
      if (ta !== tb) return ta - tb;
      return a.name.localeCompare(b.name, 'zh-CN');
    });
  }, [
    operators,
    tierFilter,
    profFilter,
    posFilter,
    selectedCovenant,
    traitFilter,
    onlyRecommended,
    query,
    recommendations,
  ]);

  const coreCovs = covenants.filter((c) => c.kind === 'core');
  const addCovs = covenants.filter((c) => c.kind === 'additional');

  return (
    <section className="flex flex-col rounded-lg border border-slate-800/90 bg-[#0e131d]/95">
      {/* 粘性筛选工具栏 */}
      <div className="space-y-2 border-b border-slate-800/90 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索干员名 / 职业 / 盟约 / 特质关键词（如：击倒、休整期）..."
              className="w-full rounded border border-slate-700/80 bg-slate-950/80 py-1.5 pl-8 pr-8 text-xs text-slate-100 placeholder-slate-500 outline-none transition focus:border-sky-400"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setOnlyRecommended((v) => !v)}
              className={`flex items-center gap-1 rounded border px-2.5 py-1 text-xs font-medium transition cursor-pointer ${
                onlyRecommended
                  ? 'border-amber-400 bg-amber-400/20 text-amber-200 shadow-[0_0_12px_rgba(245,184,46,0.2)]'
                  : 'border-slate-700/80 bg-slate-900/90 text-slate-300 hover:border-amber-500/60 hover:text-amber-200'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 text-amber-400" />
              <span>仅看可补齐盟约</span>
            </button>

            <span className="rounded bg-slate-900 px-2 py-1 text-[11px] font-mono text-slate-400">
              匹配 {filteredOperators.length}/{operators.length}
            </span>
          </div>
        </div>

        {/* 等阶 & 特质类型筛选 */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1">
            {TIER_FILTERS.map((t) => (
              <button
                key={t.value}
                type="button"
                onClick={() => setTierFilter(t.value)}
                className={`rounded border px-2 py-0.5 text-[11px] font-medium transition cursor-pointer ${
                  tierFilter === t.value
                    ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                    : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1">
            <Filter className="h-3 w-3 text-slate-500" />
            {TRAIT_FILTERS.map((tf) => (
              <button
                key={tf}
                type="button"
                onClick={() => setTraitFilter(tf)}
                className={`rounded border px-2 py-0.5 text-[11px] transition cursor-pointer ${
                  traitFilter === tf
                    ? 'border-emerald-400/70 bg-emerald-500/15 text-emerald-200'
                    : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:text-slate-200'
                }`}
              >
                {tf}
              </button>
            ))}
          </div>
        </div>

        {/* 职业 & 站位筛选（来自 PRTS 基础数据） */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1">
            {PROF_FILTERS.map((pf) => (
              <button
                key={pf}
                type="button"
                onClick={() => setProfFilter(pf)}
                className={`rounded border px-2 py-0.5 text-[11px] transition cursor-pointer ${
                  profFilter === pf
                    ? 'border-violet-400/70 bg-violet-500/20 text-violet-200'
                    : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:text-slate-200'
                }`}
              >
                {pf}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1">
            {POS_FILTERS.map((pos) => (
              <button
                key={pos.value}
                type="button"
                onClick={() => setPosFilter(pos.value)}
                className={`rounded border px-2 py-0.5 text-[11px] transition cursor-pointer ${
                  posFilter === pos.value
                    ? 'border-amber-400/70 bg-amber-500/15 text-amber-200'
                    : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:text-slate-200'
                }`}
              >
                {pos.label}
              </button>
            ))}
          </div>
        </div>

        {/* 盟约图标快捷筛选条（双向同步） */}
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-1">
            <span className="mr-1 text-[10px] font-semibold uppercase tracking-wider text-sky-400">
              核心
            </span>
            {coreCovs.map((cov) => {
              const active = selectedCovenant === cov.name;
              const banned = bannedCovenants.has(cov.name);
              return (
                <button
                  key={cov.name}
                  type="button"
                  onClick={() => onSelectCovenant(active ? null : cov.name)}
                  className={`flex items-center gap-1 rounded border px-1.5 py-0.5 text-[11px] transition cursor-pointer ${
                    active
                      ? 'border-sky-400 bg-sky-500/25 text-white'
                      : banned
                        ? 'border-slate-800 bg-slate-950/60 text-slate-500 opacity-55'
                        : 'border-slate-800 bg-slate-900/80 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <img src={cov.icon} alt={cov.name} className="h-3.5 w-3.5 object-contain" />
                  <span className={banned ? 'line-through' : ''}>{cov.name}</span>
                  {banned && <Ban className="h-2.5 w-2.5 text-rose-400" />}
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-1">
            <span className="mr-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              附加
            </span>
            {addCovs.map((cov) => {
              const active = selectedCovenant === cov.name;
              const banned = bannedCovenants.has(cov.name);
              return (
                <button
                  key={cov.name}
                  type="button"
                  onClick={() => onSelectCovenant(active ? null : cov.name)}
                  className={`flex items-center gap-1 rounded border px-1.5 py-0.5 text-[11px] transition cursor-pointer ${
                    active
                      ? 'border-sky-400 bg-sky-500/25 text-white'
                      : banned
                        ? 'border-slate-800 bg-slate-950/60 text-slate-500 opacity-55'
                        : 'border-slate-800 bg-slate-900/80 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <img src={cov.icon} alt={cov.name} className="h-3.5 w-3.5 object-contain" />
                  <span className={banned ? 'line-through' : ''}>{cov.name}</span>
                  {banned && <Ban className="h-2.5 w-2.5 text-rose-400" />}
                </button>
              );
            })}
            {selectedCovenant && (
              <button
                type="button"
                onClick={() => onSelectCovenant(null)}
                className="ml-1 rounded border border-rose-500/40 bg-rose-500/15 px-1.5 py-0.5 text-[10px] text-rose-200 hover:bg-rose-500/25 cursor-pointer"
              >
                清除筛选
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 干员悬停即时详情条（含 PRTS 基础面板数据 + 卫戍特质） */}
      <div className="min-h-[46px] border-b border-slate-800/70 bg-[#0a0d14] px-3 py-1.5 text-xs">
        {hoveredOp ? (
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold text-sky-300">{hoveredOp.name}</span>
              <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300">
                {getTierStyle(hoveredOp.tier).label}
              </span>
              <span className="rounded bg-violet-500/15 px-1.5 py-0.5 text-[10px] text-violet-200">
                {hoveredOp.rarity}★ {hoveredOp.professionZh} ·{' '}
                {hoveredOp.position === 'RANGED' ? '远程' : '近战'}
              </span>
              {hoveredOp.baseStats && (
                <span className="font-mono text-[11px] text-slate-300">
                  HP {hoveredOp.baseStats.maxHp} | 攻 {hoveredOp.baseStats.atk} | 防{' '}
                  {hoveredOp.baseStats.def} | 法抗 {hoveredOp.baseStats.magicResistance} | 费{' '}
                  {hoveredOp.baseStats.cost} | 阻 {hoveredOp.baseStats.blockCnt} | 间隔{' '}
                  {hoveredOp.baseStats.baseAttackTime}s
                </span>
              )}
              {hoveredOp.obtain && (
                <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] text-amber-300">
                  {hoveredOp.obtain}
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <span className="text-slate-300">
                {hoveredOp.normalTraits.length > 0
                  ? hoveredOp.normalTraits.map((t) => `[${t.traitType}] ${t.traitDescription}`).join(' | ')
                  : '常规协防干员（无额外词条）'}
              </span>
              {hoveredOp.eliteTraits.length > 0 && (
                <span className="text-amber-300/90">
                  ★精锐：{hoveredOp.eliteTraits.map((t) => t.traitDescription).join(' | ')}
                </span>
              )}
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between py-1 text-[11px] text-slate-500">
            <span>
              操作提示：左键点击干员一键上场 / 移出；点击卡片右下角「+备」或 Shift+点击放入整备区；悬停查看 PRTS 基础面板与特质。
            </span>
          </div>
        )}
      </div>

      {/* 干员网格 */}
      <div className="grid max-h-[470px] grid-cols-3 gap-2 overflow-y-auto p-3 sm:grid-cols-4 md:grid-cols-6 xl:grid-cols-8">
        {filteredOperators.map((op) => {
          const onBoard = boardNames.has(op.name);
          const onBench = benchNames.has(op.name);
          const rec = recommendations.get(op.name);
          const tierStyle = getTierStyle(op.tier);

          let recBadge: { label: string; cls: string } | null = null;
          if (!onBoard && rec) {
            if (rec.breaksSolo) {
              recBadge = {
                label: '⚠破独行',
                cls: 'bg-rose-500/90 text-white',
              };
            } else if (rec.newlyActivated.length > 0) {
              recBadge = {
                label: `+激活 ${rec.newlyActivated[0]}`,
                cls: 'bg-emerald-500 text-slate-950 font-bold',
              };
            } else if (rec.upgraded.length > 0) {
              recBadge = {
                label: `+升 ${rec.upgraded[0]}`,
                cls: 'bg-amber-400 text-slate-950 font-bold',
              };
            } else if (rec.helpsAlmost.length > 0) {
              recBadge = {
                label: `补 ${rec.helpsAlmost[0]}`,
                cls: 'bg-sky-500/90 text-slate-950 font-semibold',
              };
            }
          }

          return (
            <div
              key={op.name}
              onMouseEnter={() => setHoveredOp(op)}
              onClick={(e) => {
                if (e.shiftKey) {
                  onAddBenchOperator(op.name);
                } else {
                  onToggleBoardOperator(op.name);
                }
              }}
              className={`group relative flex cursor-pointer flex-col overflow-hidden rounded-md border bg-[#131926] transition select-none ${
                onBoard
                  ? 'border-sky-400 ring-1 ring-sky-400/60 shadow-[0_0_12px_rgba(56,189,248,0.2)]'
                  : onBench
                    ? 'border-teal-400/70'
                    : recBadge && !rec?.breaksSolo
                      ? 'border-amber-500/50 hover:border-amber-400'
                      : 'border-slate-800 hover:border-slate-600'
              }`}
            >
              <div className="relative aspect-square w-full bg-slate-950">
                <img
                  src={op.icon}
                  alt={op.name}
                  loading="lazy"
                  className={`h-full w-full object-cover transition group-hover:scale-105 ${
                    onBoard ? 'brightness-90' : ''
                  }`}
                />

                <span
                  className={`keep-dark-overlay absolute left-1 top-1 rounded bg-slate-950/85 px-1 py-0.2 text-[9px] font-bold ${tierStyle.text}`}
                >
                  {getTierShort(op.tier)}
                </span>

                {onBoard ? (
                  <span className="absolute right-1 top-1 flex items-center gap-0.5 rounded bg-sky-500 px-1 py-0.2 text-[9px] font-bold text-slate-950">
                    <Check className="h-2.5 w-2.5" />
                    场上
                  </span>
                ) : onBench ? (
                  <span className="absolute right-1 top-1 rounded bg-teal-500 px-1 py-0.2 text-[9px] font-bold text-slate-950">
                    整备
                  </span>
                ) : recBadge ? (
                  <span
                    className={`absolute right-1 top-1 flex items-center gap-0.5 rounded px-1 py-0.2 text-[9px] ${recBadge.cls}`}
                  >
                    {rec?.breaksSolo && <AlertTriangle className="h-2.5 w-2.5" />}
                    {recBadge.label}
                  </span>
                ) : null}

                <div className="absolute bottom-1 left-1 flex items-center gap-0.5">
                  {[...op.coreCovenants, ...op.additionalCovenants].map((covName) => {
                    const cov = covenantMap.get(covName);
                    if (!cov) return null;
                    return (
                      <span
                        key={covName}
                        title={covName}
                        className="keep-dark-overlay inline-flex h-4 w-4 items-center justify-center rounded bg-slate-950/90 p-0.5"
                      >
                        <img
                          src={cov.icon}
                          alt={covName}
                          className="h-full w-full object-contain"
                        />
                      </span>
                    );
                  })}
                </div>

                {!onBoard && !onBench && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onAddBenchOperator(op.name);
                    }}
                    title="放入整备区"
                    className="keep-dark-overlay absolute bottom-1 right-1 hidden items-center gap-0.5 rounded bg-slate-950/90 px-1 py-0.5 text-[9px] text-teal-300 hover:bg-teal-600 hover:text-white group-hover:flex cursor-pointer"
                  >
                    <UserPlus className="h-2.5 w-2.5" />
                    备
                  </button>
                )}
              </div>

              <div className={`h-0.5 w-full ${tierStyle.bar}`} />
              <div className="truncate px-1.5 py-1 text-center text-[11px] font-medium text-slate-200">
                {op.name}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
