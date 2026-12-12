import { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  Filter,
  Flame,
  Search,
  ShieldAlert,
  Sparkles,
  Swords,
  UserPlus,
  X,
  Zap,
} from 'lucide-react';
import type {
  CovenantData,
  EquipmentData,
  OperatorData,
  StatusEffectCategory,
  StatusEffectRecord,
} from '../types/game';
import { getTierShort, getTierStyle } from '../utils/tierColors';

interface StatusEffectsPageProps {
  statusEffects: StatusEffectRecord[];
  covenantMap: ReadonlyMap<string, CovenantData>;
  equipmentMap: ReadonlyMap<string, EquipmentData>;
  operatorMap: ReadonlyMap<string, OperatorData>;
  boardNames: ReadonlySet<string>;
  onJumpToCovenant: (covenantName: string) => void;
  onAddOperatorToBoard: (operatorName: string) => void;
}

const CATEGORY_FILTERS: { value: 'ALL' | StatusEffectCategory; label: string }[] = [
  { value: 'ALL', label: '全部异常 (22)' },
  { value: 'hard_control', label: '强控异常' },
  { value: 'movement', label: '行动限制' },
  { value: 'debuff_counter', label: '减益与反制' },
  { value: 'elemental', label: '元素损伤爆发' },
];

const CATEGORY_ACCENTS: Record<
  StatusEffectCategory,
  { border: string; badge: string; bar: string }
> = {
  hard_control: {
    border: 'border-amber-500/45',
    badge: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
    bar: 'bg-gradient-to-r from-amber-400 to-rose-500',
  },
  movement: {
    border: 'border-sky-500/45',
    badge: 'bg-sky-500/15 text-sky-300 border-sky-500/40',
    bar: 'bg-gradient-to-r from-sky-400 to-teal-400',
  },
  debuff_counter: {
    border: 'border-violet-500/45',
    badge: 'bg-violet-500/15 text-violet-300 border-violet-500/40',
    bar: 'bg-gradient-to-r from-violet-400 to-indigo-400',
  },
  elemental: {
    border: 'border-orange-500/50',
    badge: 'bg-orange-500/15 text-orange-300 border-orange-500/45',
    bar: 'bg-gradient-to-r from-orange-400 to-rose-500',
  },
};

const EQUIP_ROLE_STYLE: Record<string, string> = {
  增伤: 'bg-rose-500/20 text-rose-200 border-rose-500/40',
  延长: 'bg-sky-500/20 text-sky-200 border-sky-500/40',
  合成进阶: 'bg-amber-500/20 text-amber-200 border-amber-500/50',
  施加: 'bg-emerald-500/20 text-emerald-200 border-emerald-500/40',
  反制免疫: 'bg-violet-500/20 text-violet-200 border-violet-500/40',
  转职赋能: 'bg-teal-500/20 text-teal-200 border-teal-500/40',
  爆发增伤: 'bg-orange-500/20 text-orange-200 border-orange-500/40',
  '施加+穿甲': 'bg-amber-500/20 text-amber-200 border-amber-500/40',
  联动麻痹: 'bg-yellow-500/20 text-yellow-200 border-yellow-500/40',
  '延长+增伤': 'bg-amber-500/20 text-amber-200 border-amber-500/40',
  我方获益: 'bg-slate-700/70 text-slate-200 border-slate-600',
};

export function StatusEffectsPage({
  statusEffects,
  covenantMap,
  equipmentMap,
  operatorMap,
  boardNames,
  onJumpToCovenant,
  onAddOperatorToBoard,
}: StatusEffectsPageProps) {
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | StatusEffectCategory>('ALL');
  const [onlyExpeller, setOnlyExpeller] = useState(false);
  const [onlyWithCovenants, setOnlyWithCovenants] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return statusEffects.filter((st) => {
      if (categoryFilter !== 'ALL' && st.category !== categoryFilter) return false;
      if (onlyExpeller && !st.affectedByExpeller) return false;
      if (onlyWithCovenants && st.synergyCovenants.length === 0) return false;
      if (q) {
        const hay = [
          st.name,
          st.officialTermName,
          ...st.aliases,
          st.description,
          ...st.synergyCovenants.map((c) => `${c.tierLabel} ${c.covenantName} ${c.reason}`),
          ...st.synergyEquipment.map((e) => `${e.equipmentName} ${e.role} ${e.reason}`),
          ...st.synergyOperators.map((o) => `${o.operatorName} ${o.reason}`),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [statusEffects, categoryFilter, onlyExpeller, onlyWithCovenants, query]);

  const expellerCount = useMemo(
    () => statusEffects.filter((s) => s.affectedByExpeller).length,
    [statusEffects],
  );

  return (
    <main className="mx-auto max-w-[1680px] space-y-4 p-4">
      {/* 顶部引导横幅 */}
      <section className="rounded-lg border border-slate-800/90 bg-[#0e131d]/95 p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Zap className="h-5 w-5 text-amber-400" />
              <h2 className="text-base font-bold tracking-wide text-slate-100">
                PRTS // 异常效果说明与卫戍协同图鉴
              </h2>
              <span className="rounded border border-sky-500/40 bg-sky-500/15 px-2 py-0.5 text-[10px] font-semibold text-sky-300">
                PRTS 官方词条直连同步
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              左侧详解每个异常状态的机制效果与敌人免疫统计，右侧并列展示《卫戍协议·规程》中可触发或放大该异常的【盟约】、【装备】与【干员特质】；点击盟约或干员可直接跳转规划器配队。
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded border border-slate-700 bg-slate-900 px-2.5 py-1 text-slate-300">
              收录异常 <strong className="font-mono text-sky-300">{statusEffects.length}</strong> 种
            </span>
            <span className="rounded border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-amber-200">
              驱逐者套联动 <strong className="font-mono">{expellerCount}</strong> 种
            </span>
          </div>
        </div>

        {/* 筛选条 */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-3">
          <div className="relative min-w-[240px] flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索异常名称/别名（如：眩晕、冻结、恐惧、束缚）或反查协同装备/盟约（如：驱逐者警棍、萨尔贡）..."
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
            {CATEGORY_FILTERS.map((cf) => (
              <button
                key={cf.value}
                type="button"
                onClick={() => setCategoryFilter(cf.value)}
                className={`rounded border px-2.5 py-1 text-xs font-medium transition cursor-pointer ${
                  categoryFilter === cf.value
                    ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                    : 'border-slate-800 bg-slate-900/80 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                }`}
              >
                {cf.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Filter className="h-3.5 w-3.5 text-slate-500" />
            <button
              type="button"
              onClick={() => setOnlyExpeller((v) => !v)}
              className={`flex items-center gap-1 rounded border px-2.5 py-1 text-xs transition cursor-pointer ${
                onlyExpeller
                  ? 'border-amber-400 bg-amber-400/20 text-amber-200'
                  : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-amber-500/50'
              }`}
            >
              <Swords className="h-3.5 w-3.5 text-amber-400" />
              <span>仅看驱逐者联动</span>
            </button>

            <button
              type="button"
              onClick={() => setOnlyWithCovenants((v) => !v)}
              className={`flex items-center gap-1 rounded border px-2.5 py-1 text-xs transition cursor-pointer ${
                onlyWithCovenants
                  ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                  : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-emerald-500/50'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
              <span>含盟约协同</span>
            </button>

            <span className="rounded bg-slate-900 px-2 py-1 font-mono text-[11px] text-slate-400">
              匹配 {filtered.length}/{statusEffects.length}
            </span>
          </div>
        </div>
      </section>

      {/* 卡片网格 */}
      {filtered.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-800 bg-[#0e131d]/70 p-12 text-center text-xs text-slate-500">
          未匹配到符合条件的异常效果，请尝试调整关键词或清除筛选条件。
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {filtered.map((st) => {
            const accent = CATEGORY_ACCENTS[st.category];
            return (
              <article
                key={st.id}
                className={`flex flex-col overflow-hidden rounded-lg border bg-[#0e131d]/95 shadow-lg ${accent.border}`}
              >
                <div className={`h-1 w-full ${accent.bar}`} />

                <div className="grid flex-1 grid-cols-1 divide-y divide-slate-800/80 md:grid-cols-[1fr_1.3fr] md:divide-x md:divide-y-0">
                  {/* 左侧：异常状态详情 */}
                  <div className="flex flex-col justify-between gap-3 p-4">
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h3 className="text-base font-bold text-slate-100">
                            {st.name}
                          </h3>
                          {st.aliases.map((al) => (
                            <span
                              key={al}
                              className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-[10px] text-slate-300"
                            >
                              别名: {al}
                            </span>
                          ))}
                        </div>
                        <span
                          className={`rounded border px-2 py-0.5 text-[10px] font-semibold ${accent.badge}`}
                        >
                          {st.categoryLabel}
                        </span>
                      </div>

                      <div className="mt-1 font-mono text-[10px] text-slate-500">
                        PRTS 词条键: {st.termKey}
                      </div>

                      <div className="mt-2.5 rounded-md border border-slate-800/90 bg-[#090d14] p-3 text-xs leading-relaxed text-slate-200">
                        {st.description}
                      </div>
                    </div>

                    {/* 机制标签与卫戍免疫统计 */}
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span
                        className={`rounded border px-2 py-0.5 ${
                          st.affectedByResist
                            ? 'border-sky-500/35 bg-sky-500/10 text-sky-200'
                            : 'border-slate-700/80 bg-slate-900 text-slate-400'
                        }`}
                      >
                        {st.affectedByResist ? '受【抵抗】减半' : '不受【抵抗】影响'}
                      </span>

                      {st.affectedByExpeller && (
                        <span className="flex items-center gap-1 rounded border border-amber-500/45 bg-amber-500/15 px-2 py-0.5 font-medium text-amber-200">
                          <Flame className="h-3 w-3 text-amber-400" />
                          驱逐者系列生效
                        </span>
                      )}

                      {st.immunityField && (
                        <span
                          title="统计来自 PRTS 同步的 318 名卫戍可能出现的敌人"
                          className="flex items-center gap-1 rounded border border-rose-500/35 bg-rose-500/10 px-2 py-0.5 text-rose-200"
                        >
                          <ShieldAlert className="h-3 w-3 text-rose-400" />
                          卫戍免疫: {st.immuneEnemyCount} 敌 / {st.immuneBossCount} 领袖
                        </span>
                      )}
                    </div>
                  </div>

                  {/* 右侧：卫戍协议协同效应（盟约 / 装备 / 干员） */}
                  <div className="space-y-3 bg-[#101623]/75 p-4">
                    {/* 协同盟约 */}
                    {st.synergyCovenants.length > 0 && (
                      <div>
                        <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-sky-300">
                          协同盟约
                        </div>
                        <div className="space-y-1.5">
                          {st.synergyCovenants.map((sc) => {
                            const cov = covenantMap.get(sc.covenantName);
                            return (
                              <button
                                key={`${sc.covenantName}-${sc.tierLabel}`}
                                type="button"
                                onClick={() => onJumpToCovenant(sc.covenantName)}
                                title={`点击跳转棋盘规划器并筛选【${sc.covenantName}】`}
                                className="group flex w-full items-start gap-2.5 rounded border border-sky-500/30 bg-sky-500/10 p-2 text-left transition hover:border-sky-400 hover:bg-sky-500/20 cursor-pointer"
                              >
                                {cov && (
                                  <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded border border-slate-700 bg-slate-950 p-1">
                                    <img
                                      src={cov.icon}
                                      alt={cov.name}
                                      className="h-full w-full object-contain"
                                    />
                                  </div>
                                )}
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-bold text-sky-200">
                                      {sc.tierLabel}
                                    </span>
                                    <span className="flex items-center gap-0.5 text-[10px] text-sky-300/80 opacity-80 group-hover:opacity-100">
                                      规划器筛选
                                      <ArrowUpRight className="h-3 w-3" />
                                    </span>
                                  </div>
                                  <p className="mt-0.5 text-[11px] leading-snug text-slate-300">
                                    {sc.reason}
                                  </p>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* 协同装备 */}
                    {st.synergyEquipment.length > 0 && (
                      <div>
                        <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
                          协同装备
                        </div>
                        <div className="space-y-1.5">
                          {st.synergyEquipment.map((se) => {
                            const eq = equipmentMap.get(se.equipmentName);
                            const tierStyle = eq ? getTierStyle(eq.tier) : getTierStyle(1);
                            const roleCls =
                              EQUIP_ROLE_STYLE[se.role] ??
                              'bg-slate-800 text-slate-200 border-slate-700';
                            return (
                              <div
                                key={`${se.equipmentName}-${se.role}`}
                                className="flex items-start gap-2.5 rounded border border-slate-800 bg-[#131a28] p-2"
                              >
                                {eq && (
                                  <img
                                    src={eq.icon}
                                    alt={eq.name}
                                    className="mt-0.5 h-8 w-8 shrink-0 rounded border border-slate-700 bg-slate-950 object-cover"
                                  />
                                )}
                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="text-xs font-bold text-slate-100">
                                      {se.equipmentName}
                                    </span>
                                    {eq && (
                                      <span
                                        className={`rounded bg-slate-900 px-1 text-[10px] ${tierStyle.text}`}
                                      >
                                        {getTierShort(eq.tier)}阶
                                      </span>
                                    )}
                                    <span
                                      className={`rounded border px-1.5 py-0 text-[10px] font-semibold ${roleCls}`}
                                    >
                                      {se.role}
                                    </span>
                                  </div>
                                  <p className="mt-0.5 text-[11px] leading-snug text-slate-300">
                                    {se.reason}
                                  </p>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* 协同干员特质 */}
                    {st.synergyOperators.length > 0 && (
                      <div>
                        <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                          协同干员特质
                        </div>
                        <div className="space-y-1.5">
                          {st.synergyOperators.map((so) => {
                            const op = operatorMap.get(so.operatorName);
                            const onBoard = boardNames.has(so.operatorName);
                            return (
                              <div
                                key={so.operatorName}
                                className="flex items-start gap-2.5 rounded border border-emerald-500/25 bg-emerald-500/5 p-2"
                              >
                                {op && (
                                  <img
                                    src={op.icon}
                                    alt={op.name}
                                    className="mt-0.5 h-8 w-8 shrink-0 rounded border border-slate-700 bg-slate-950 object-cover"
                                  />
                                )}
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-1.5">
                                      <span className="text-xs font-bold text-emerald-200">
                                        {so.operatorName}
                                      </span>
                                      {op && (
                                        <span className="rounded bg-slate-900 px-1 text-[10px] text-slate-400">
                                          {getTierShort(op.tier)}阶
                                        </span>
                                      )}
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => onAddOperatorToBoard(so.operatorName)}
                                      className={`flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-semibold transition cursor-pointer ${
                                        onBoard
                                          ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                                          : 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                                      }`}
                                    >
                                      {onBoard ? (
                                        <>
                                          <Check className="h-2.5 w-2.5" />
                                          已在场 · 查看
                                        </>
                                      ) : (
                                        <>
                                          <UserPlus className="h-2.5 w-2.5" />
                                          上场规划
                                        </>
                                      )}
                                    </button>
                                  </div>
                                  <p className="mt-0.5 text-[11px] leading-snug text-slate-300">
                                    {so.reason}
                                  </p>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {st.synergyCovenants.length === 0 &&
                      st.synergyEquipment.length === 0 &&
                      st.synergyOperators.length === 0 && (
                        <div className="rounded border border-dashed border-slate-800 p-3 text-xs text-slate-500">
                          暂无卫戍专属装备或盟约直接强化，主要依赖干员自身技能施加或反制。
                        </div>
                      )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
