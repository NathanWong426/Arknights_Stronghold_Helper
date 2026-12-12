import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Sparkles,
} from 'lucide-react';
import type { CovenantStatusResult } from '../types/game';

interface SynergyPanelProps {
  statuses: CovenantStatusResult[];
  selectedCovenant: string | null;
  onSelectCovenant: (name: string | null) => void;
}

const STATUS_WEIGHT: Record<CovenantStatusResult['status'], number> = {
  overflow: 0,
  maxed: 1,
  active: 2,
  almost: 3,
  progress: 4,
  inactive: 5,
  banned: 6,
};

export function SynergyPanel({
  statuses,
  selectedCovenant,
  onSelectCovenant,
}: SynergyPanelProps) {
  const [showInactive, setShowInactive] = useState(false);
  const [expandedDetail, setExpandedDetail] = useState<string | null>(null);

  const sorted = useMemo(() => {
    return [...statuses].sort((a, b) => {
      const wa = STATUS_WEIGHT[a.status];
      const wb = STATUS_WEIGHT[b.status];
      if (wa !== wb) return wa - wb;
      if (b.effectiveCount !== a.effectiveCount) {
        return b.effectiveCount - a.effectiveCount;
      }
      if (a.covenant.kind !== b.covenant.kind) {
        return a.covenant.kind === 'core' ? -1 : 1;
      }
      return a.covenant.name.localeCompare(b.covenant.name, 'zh-CN');
    });
  }, [statuses]);

  const activeList = sorted.filter(
    (s) => s.status !== 'inactive' && s.status !== 'banned',
  );
  const inactiveList = sorted.filter(
    (s) => s.status === 'inactive' || s.status === 'banned',
  );

  const activatedCount = statuses.filter(
    (s) => s.status === 'active' || s.status === 'maxed',
  ).length;
  const almostCount = statuses.filter((s) => s.almostActive).length;
  const harmonyActive = statuses.some(
    (s) => s.covenant.coreActivationBonus > 0 && s.activeTierIndex >= 0,
  );

  const renderRow = (item: CovenantStatusResult) => {
    const { covenant, status, effectiveCount, thresholds, activeTierIndex } = item;
    const isSelected = selectedCovenant === covenant.name;
    const isExpanded = expandedDetail === covenant.name;

    let cardStyle =
      'border-slate-800/90 bg-[#121722]/90 text-slate-400 hover:border-slate-700';
    let countStyle = 'bg-slate-800 text-slate-400';
    let badgeText = '';

    if (status === 'maxed') {
      cardStyle =
        'border-amber-400/70 bg-gradient-to-r from-amber-500/15 via-[#151c29] to-[#121722] text-amber-100 shadow-[0_0_16px_rgba(245,184,46,0.12)]';
      countStyle = 'bg-amber-400 text-slate-950 font-bold';
      badgeText = '满阶';
    } else if (status === 'active') {
      cardStyle =
        'border-sky-400/60 bg-gradient-to-r from-sky-500/15 via-[#141c2a] to-[#121722] text-sky-100';
      countStyle = 'bg-sky-400 text-slate-950 font-bold';
      badgeText = '激活';
    } else if (status === 'almost') {
      cardStyle =
        'border-amber-500/45 bg-amber-950/20 text-slate-200 hover:border-amber-400/70';
      countStyle = 'bg-amber-500/25 text-amber-300 border border-amber-500/50 font-semibold';
      badgeText = '差1人';
    } else if (status === 'overflow') {
      cardStyle =
        'border-rose-500/75 bg-rose-950/30 text-rose-200';
      countStyle = 'bg-rose-500 text-white font-bold';
      badgeText = '失效';
    } else if (status === 'banned') {
      cardStyle =
        'border-slate-800/60 bg-slate-950/60 text-slate-500 opacity-65';
      countStyle = 'bg-slate-900 text-rose-400/80';
      badgeText = '禁用';
    } else if (status === 'progress') {
      cardStyle =
        'border-slate-700/80 bg-[#141a26] text-slate-300 hover:border-slate-600';
      countStyle = 'bg-slate-800 text-slate-200 font-semibold';
    }

    return (
      <div
        key={covenant.name}
        className={`rounded-md border transition ${cardStyle} ${
          isSelected ? 'ring-2 ring-sky-400 ring-offset-1 ring-offset-[#0b0e14]' : ''
        }`}
      >
        <div className="flex items-center gap-2.5 px-2.5 py-2">
          {/* 图标 */}
          <button
            type="button"
            onClick={() =>
              onSelectCovenant(isSelected ? null : covenant.name)
            }
            className="flex min-w-0 flex-1 items-center gap-2.5 text-left cursor-pointer"
          >
            <div className="relative h-8 w-8 shrink-0 overflow-hidden rounded border border-slate-700/70 bg-slate-950 p-1">
              <img
                src={covenant.icon}
                alt={covenant.name}
                className={`h-full w-full object-contain ${
                  status === 'inactive' || status === 'banned' ? 'opacity-45 grayscale' : ''
                }`}
              />
              {status === 'banned' && (
                <Ban className="absolute inset-0 m-auto h-4 w-4 text-rose-400" />
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="truncate text-sm font-semibold">
                  {covenant.name}
                </span>
                <span
                  className={`rounded px-1 py-0.2 text-[9px] font-medium ${
                    covenant.kind === 'core'
                      ? 'bg-sky-500/15 text-sky-300'
                      : 'bg-slate-700/70 text-slate-300'
                  }`}
                >
                  {covenant.kind === 'core' ? '核心' : '附加'}
                </span>
                {badgeText && (
                  <span
                    className={`rounded px-1 text-[10px] font-semibold ${
                      status === 'almost'
                        ? 'animate-pulse bg-amber-500/20 text-amber-300'
                        : status === 'overflow'
                          ? 'bg-rose-500/25 text-rose-200'
                          : status === 'maxed'
                            ? 'bg-amber-400/20 text-amber-200'
                            : status === 'active'
                              ? 'bg-sky-400/20 text-sky-200'
                              : 'bg-rose-500/15 text-rose-300'
                    }`}
                  >
                    {badgeText}
                  </span>
                )}
              </div>

              {/* 档位进度 & 特殊加成提示 */}
              <div className="mt-1 flex flex-wrap items-center gap-1 text-[11px]">
                <div className="flex items-center gap-1">
                  {thresholds.map((t, idx) => {
                    const reached = status !== 'overflow' && status !== 'banned' && effectiveCount >= t;
                    return (
                      <span
                        key={t}
                        className={`rounded px-1.5 py-0 text-[10px] font-mono ${
                          reached
                            ? idx === thresholds.length - 1
                              ? 'bg-amber-400/25 text-amber-200 font-bold'
                              : 'bg-sky-400/25 text-sky-200 font-bold'
                            : 'bg-slate-800/90 text-slate-500'
                        }`}
                      >
                        {t}
                      </span>
                    );
                  })}
                </div>
                {item.harmonyBonus > 0 && (
                  <span className="rounded bg-emerald-500/20 px-1 text-[10px] text-emerald-300">
                    调和+{item.harmonyBonus}
                  </span>
                )}
                {item.benchCount > 0 && (
                  <span className="rounded bg-teal-500/20 px-1 text-[10px] text-teal-300">
                    整备+{item.benchCount}
                  </span>
                )}
                {covenant.requiresElite && (
                  <span className="text-[10px] text-amber-300/80">精锐数</span>
                )}
              </div>
            </div>
          </button>

          {/* 人数计数器 & 详情展开按钮 */}
          <div className="flex shrink-0 items-center gap-1.5">
            <span
              className={`flex h-7 min-w-[28px] items-center justify-center rounded px-1.5 font-mono text-xs ${countStyle}`}
            >
              {status === 'banned' ? '-' : effectiveCount}
            </span>
            <button
              type="button"
              onClick={() => setExpandedDetail(isExpanded ? null : covenant.name)}
              title="查看盟约效果与贡献干员"
              className={`rounded p-1 transition cursor-pointer ${
                isExpanded
                  ? 'bg-sky-500/25 text-sky-300'
                  : 'text-slate-500 hover:bg-slate-800 hover:text-slate-200'
              }`}
            >
              <HelpCircle className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* 展开后的效果文本与贡献干员 */}
        {isExpanded && (
          <div className="border-t border-slate-800/80 bg-[#0b0f17] px-3 py-2 text-xs leading-relaxed text-slate-300">
            <div className="space-y-1.5">
              {covenant.effects.map((eff, idx) => {
                const highlight =
                  activeTierIndex >= 0 &&
                  (idx === 0 || (idx === covenant.effects.length - 1 && status === 'maxed'));
                return (
                  <div
                    key={idx}
                    className={`rounded p-1.5 ${
                      highlight
                        ? 'border border-sky-500/30 bg-sky-500/10 text-slate-100'
                        : 'bg-slate-900/70 text-slate-400'
                    }`}
                  >
                    {eff.condition && (
                      <span className="mr-1.5 inline-block rounded bg-amber-500/20 px-1 py-0.2 text-[10px] font-semibold text-amber-300">
                        {eff.condition}
                      </span>
                    )}
                    <span>{eff.text}</span>
                  </div>
                );
              })}
            </div>
            {item.contributors.length > 0 && (
              <div className="mt-2 border-t border-slate-800 pt-1.5">
                <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  当前贡献干员
                </div>
                <div className="flex flex-wrap gap-1">
                  {item.contributors.map((c, i) => (
                    <span
                      key={`${c.operatorName}-${i}`}
                      className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-[11px] text-slate-200"
                    >
                      {c.operatorName}
                      {c.source === 'bench' && (
                        <span className="ml-1 text-[9px] text-teal-400">整备</span>
                      )}
                      {c.source === 'jobChange' && (
                        <span className="ml-1 text-[9px] text-amber-400">转职</span>
                      )}
                      {c.source === 'elite' && (
                        <span className="ml-1 text-[9px] text-amber-300">★精锐</span>
                      )}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <aside className="flex w-full flex-col rounded-lg border border-slate-800/90 bg-[#0e131d]/95 lg:w-[320px] lg:shrink-0">
      <div className="flex items-center justify-between border-b border-slate-800/90 px-3.5 py-2.5">
        <div>
          <h2 className="text-sm font-bold tracking-wide text-slate-100">
            盟约羁绊追踪
          </h2>
          <p className="text-[11px] text-slate-400">
            点击任意盟约可联动筛选下方干员池
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <span className="whitespace-nowrap rounded border border-sky-500/40 bg-sky-500/15 px-2 py-0.5 text-xs font-semibold text-sky-300">
            已激活 {activatedCount}
          </span>
          {almostCount > 0 && (
            <span className="whitespace-nowrap rounded border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-xs font-semibold text-amber-300">
              差1人 {almostCount}
            </span>
          )}
        </div>
      </div>

      {harmonyActive && (
        <div className="mx-3 mt-2.5 flex items-center gap-1.5 rounded border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] text-emerald-200">
          <Sparkles className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
          <span>【调和】已激活：所有已有干员的核心盟约人数 +1</span>
        </div>
      )}

      {statuses.some((s) => s.status === 'overflow') && (
        <div className="mx-3 mt-2 flex items-center gap-1.5 rounded border border-rose-500/45 bg-rose-500/15 px-2.5 py-1.5 text-[11px] text-rose-200">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-rose-400" />
          <span>场上存在 ≥2 名【独行】干员，独行效果已失效</span>
        </div>
      )}

      <div className="flex-1 space-y-2 overflow-y-auto p-3 lg:max-h-[calc(100vh-195px)]">
        {activeList.length === 0 ? (
          <div className="rounded-md border border-dashed border-slate-800 px-3 py-6 text-center text-xs text-slate-500">
            暂未上场干员，点击右侧/下方干员头像即可实时激活对应盟约。
          </div>
        ) : (
          activeList.map(renderRow)
        )}

        {inactiveList.length > 0 && (
          <div className="pt-1">
            <button
              type="button"
              onClick={() => setShowInactive((v) => !v)}
              className="flex w-full items-center justify-between rounded border border-slate-800/80 bg-slate-900/50 px-2.5 py-1.5 text-xs text-slate-400 transition hover:border-slate-700 hover:text-slate-200 cursor-pointer"
            >
              <span>
                {showInactive ? '收起' : '展开'}未激活 / 禁用盟约 ({inactiveList.length})
              </span>
              {showInactive ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
            {showInactive && (
              <div className="mt-2 space-y-1.5">{inactiveList.map(renderRow)}</div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
