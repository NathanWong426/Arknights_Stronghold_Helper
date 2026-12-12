import {
  ArrowUpRight,
  Crown,
  Grid2x2,
  LayoutGrid,
  Minus,
  Plus,
  Shield,
  Sparkles,
  Star,
  Swords,
  Trash2,
  X,
} from 'lucide-react';
import type {
  BenchMember,
  BoardMember,
  CovenantData,
  CovenantStatusResult,
  EquipmentData,
  FacingDirection,
  GarrisonMap,
  OperatorData,
} from '../types/game';
import { getMemberEffectiveCovenants } from '../engine/covenantEngine';
import { getTierShort, getTierStyle } from '../utils/tierColors';
import { TacticalBoard } from './TacticalBoard';

interface BoardAreaProps {
  viewMode: 'slots' | 'tactical';
  onChangeViewMode: (mode: 'slots' | 'tactical') => void;
  populationCap: number;
  onChangePopulationCap: (next: number) => void;
  boardMembers: BoardMember[];
  benchMembers: BenchMember[];
  statuses: CovenantStatusResult[];
  operatorMap: ReadonlyMap<string, OperatorData>;
  covenantMap: ReadonlyMap<string, CovenantData>;
  equipmentMap: ReadonlyMap<string, EquipmentData>;
  jobChangeActivators: Set<string>;
  jobChangeEquipment: Record<string, string>;
  maps: GarrisonMap[];
  activeMapId: string;
  onChangeMap: (mapId: string) => void;
  selectedMemberName: string | null;
  onSelectMember: (name: string | null) => void;
  onToggleElite: (name: string) => void;
  onToggleCoreFlag: (name: string, field: 'isStackingCore' | 'isDamageCore') => void;
  onRemoveBoardMember: (name: string) => void;
  onMoveBoardToBench: (name: string) => void;
  onMoveBenchToBoard: (name: string) => void;
  onRemoveBenchMember: (name: string) => void;
  onOpenEquipModal: (operatorName: string, slotIndex: number) => void;
  onClearEquipSlot: (operatorName: string, slotIndex: number) => void;
  onMoveMemberToCell: (operatorName: string, pos: { col: number; row: number } | null) => void;
  onRotateMember: (operatorName: string, nextDir?: FacingDirection) => void;
  onFilterByCovenant: (covName: string) => void;
  onClearBoard: () => void;
}

export function BoardArea({
  viewMode,
  onChangeViewMode,
  populationCap,
  onChangePopulationCap,
  boardMembers,
  benchMembers,
  statuses,
  operatorMap,
  covenantMap,
  equipmentMap,
  jobChangeActivators,
  jobChangeEquipment,
  maps,
  activeMapId,
  onChangeMap,
  selectedMemberName,
  onSelectMember,
  onToggleElite,
  onToggleCoreFlag,
  onRemoveBoardMember,
  onMoveBoardToBench,
  onMoveBenchToBoard,
  onRemoveBenchMember,
  onOpenEquipModal,
  onClearEquipSlot,
  onMoveMemberToCell,
  onRotateMember,
  onFilterByCovenant,
  onClearBoard,
}: BoardAreaProps) {
  const eliteCount = boardMembers.filter((m) => m.isElite).length;
  const activeCoreCount = statuses.filter(
    (s) => s.covenant.kind === 'core' && s.activeTierIndex >= 0,
  ).length;
  const activeAddCount = statuses.filter(
    (s) => s.covenant.kind === 'additional' && s.activeTierIndex >= 0,
  ).length;
  const almostList = statuses.filter((s) => s.almostActive);
  const overCap = boardMembers.length > populationCap;

  const emptySlotsCount = Math.max(0, populationCap - boardMembers.length);

  return (
    <section className="rounded-lg border border-slate-800/90 bg-[#0e131d]/95 p-3">
      {/* 顶栏状态与模式切换 */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-2.5">
        <div className="flex flex-wrap items-center gap-2">
          {/* 视图切换 */}
          <div className="flex rounded border border-slate-700/80 bg-slate-950 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => onChangeViewMode('slots')}
              className={`flex items-center gap-1 rounded px-2.5 py-1 font-medium transition cursor-pointer ${
                viewMode === 'slots'
                  ? 'bg-sky-500/20 text-sky-200'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span>云顶编队槽</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeViewMode('tactical')}
              className={`flex items-center gap-1 rounded px-2.5 py-1 font-medium transition cursor-pointer ${
                viewMode === 'tactical'
                  ? 'bg-sky-500/20 text-sky-200'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Grid2x2 className="h-3.5 w-3.5" />
              <span>战术棋盘 (12×5)</span>
            </button>
          </div>

          {/* 人口上限调节 */}
          <div className="flex items-center gap-1 rounded border border-slate-700/80 bg-slate-900/90 px-2 py-1 text-xs">
            <span className="text-slate-400">人口</span>
            <button
              type="button"
              onClick={() => onChangePopulationCap(Math.max(3, populationCap - 1))}
              className="rounded p-0.5 text-slate-300 hover:bg-slate-800 cursor-pointer"
              aria-label="减少人口上限"
            >
              <Minus className="h-3 w-3" />
            </button>
            <span
              className={`min-w-[40px] text-center font-mono font-bold ${
                overCap ? 'text-rose-400' : 'text-sky-300'
              }`}
            >
              {boardMembers.length}/{populationCap}
            </span>
            <button
              type="button"
              onClick={() => onChangePopulationCap(Math.min(14, populationCap + 1))}
              className="rounded p-0.5 text-slate-300 hover:bg-slate-800 cursor-pointer"
              aria-label="增加人口上限"
            >
              <Plus className="h-3 w-3" />
            </button>
          </div>

          <button
            type="button"
            disabled={boardMembers.length === 0}
            onClick={onClearBoard}
            title="一键清空当前场上全部干员（保留整备区）"
            className="flex items-center gap-1 rounded border border-rose-500/45 bg-rose-500/15 px-2.5 py-1 text-xs font-medium text-rose-200 transition hover:bg-rose-500/25 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>清空场上</span>
          </button>
        </div>

        {/* 右侧实时战报芯片 */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="flex items-center gap-1 rounded border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 text-amber-200">
            <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
            精锐 {eliteCount}
          </span>
          <span className="rounded border border-sky-500/35 bg-sky-500/10 px-2 py-0.5 text-sky-200">
            核心 {activeCoreCount} · 附加 {activeAddCount}
          </span>
          {almostList.length > 0 && (
            <div className="flex flex-wrap items-center gap-1">
              {almostList.slice(0, 3).map((item) => (
                <button
                  key={item.covenant.name}
                  type="button"
                  onClick={() => onFilterByCovenant(item.covenant.name)}
                  className="flex items-center gap-1 rounded border border-amber-500/50 bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-200 transition hover:bg-amber-500/25 cursor-pointer"
                >
                  <Sparkles className="h-3 w-3 text-amber-400" />
                  <span>差1人: {item.covenant.name}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 主视图区域 */}
      {viewMode === 'tactical' ? (
        <TacticalBoard
          maps={maps}
          activeMapId={activeMapId}
          onChangeMap={onChangeMap}
          boardMembers={boardMembers}
          statuses={statuses}
          operatorMap={operatorMap}
          covenantMap={covenantMap}
          jobChangeActivators={jobChangeActivators}
          jobChangeEquipment={jobChangeEquipment}
          onMoveMemberToCell={onMoveMemberToCell}
          onRotateMember={onRotateMember}
          onSelectMember={(n) => onSelectMember(n)}
          selectedMemberName={selectedMemberName}
        />
      ) : (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
          {boardMembers.map((member) => {
            const op = operatorMap.get(member.operatorName);
            if (!op) return null;
            const tierStyle = getTierStyle(op.tier);
            const { inherent, jobChanged } = getMemberEffectiveCovenants(
              member.equipment,
              op,
              jobChangeActivators,
              jobChangeEquipment,
            );
            const slotCount = op.equipmentSlotCount || 2;
            const isSelected = selectedMemberName === member.operatorName;

            return (
              <div
                key={member.operatorName}
                onClick={() => onSelectMember(isSelected ? null : member.operatorName)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  onRemoveBoardMember(member.operatorName);
                }}
                className={`group relative flex flex-col rounded-md border bg-[#131926] p-2 transition ${
                  member.isElite
                    ? 'border-amber-400/80 shadow-[0_0_14px_rgba(245,184,46,0.16)]'
                    : isSelected
                      ? 'border-sky-400'
                      : 'border-slate-700/80 hover:border-slate-500'
                }`}
              >
                {/* 等阶顶条 */}
                <div className={`mb-1.5 h-1 w-full rounded-full ${tierStyle.bar}`} />

                <div className="flex items-start gap-2">
                  {/* 头像 */}
                  <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded border border-slate-700 bg-slate-950">
                    <img
                      src={op.icon}
                      alt={op.name}
                      className="h-full w-full object-cover"
                    />
                    <span
                      className={`keep-dark-overlay absolute bottom-0 left-0 rounded-tr bg-slate-950/90 px-1 text-[9px] font-bold ${tierStyle.text}`}
                    >
                      {getTierShort(op.tier)}
                    </span>
                  </div>

                  {/* 名称 + 盟约图标 */}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="truncate text-xs font-bold text-slate-100">
                        {op.name}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onRemoveBoardMember(member.operatorName);
                        }}
                        title="移出阵容（也可右键卡片移除）"
                        className="rounded p-0.5 text-slate-500 opacity-70 transition hover:bg-rose-500/20 hover:text-rose-300 group-hover:opacity-100 cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-1">
                      {inherent.map((covName) => {
                        const cov = covenantMap.get(covName);
                        return cov ? (
                          <span
                            key={covName}
                            title={covName}
                            className="inline-flex h-4 w-4 items-center justify-center rounded bg-slate-950/90 p-0.5"
                          >
                            <img
                              src={cov.icon}
                              alt={covName}
                              className="h-full w-full object-contain"
                            />
                          </span>
                        ) : null;
                      })}
                      {jobChanged.map((covName) => {
                        const cov = covenantMap.get(covName);
                        return cov ? (
                          <span
                            key={`jc-${covName}`}
                            title={`转职获得【${covName}】`}
                            className="relative inline-flex rounded border border-amber-400/70 bg-amber-500/15 p-0.5"
                          >
                            <img
                              src={cov.icon}
                              alt={covName}
                              className="h-3.5 w-3.5 object-contain"
                            />
                          </span>
                        ) : null;
                      })}
                    </div>
                  </div>
                </div>

                {/* 快捷状态切换：精锐 / 叠层核 / 输出核 / 移至整备 */}
                <div className="mt-2 flex items-center justify-between gap-1">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleElite(member.operatorName);
                      }}
                      title="切换精锐状态（计入【绝技】人数）"
                      className={`flex items-center gap-0.5 rounded border px-1.5 py-0.5 text-[10px] font-semibold transition cursor-pointer ${
                        member.isElite
                          ? 'border-amber-400 bg-amber-400/20 text-amber-200'
                          : 'border-slate-700 bg-slate-900 text-slate-400 hover:border-amber-500/50 hover:text-amber-300'
                      }`}
                    >
                      <Star
                        className={`h-2.5 w-2.5 ${
                          member.isElite ? 'fill-amber-400 text-amber-400' : ''
                        }`}
                      />
                      <span>精锐</span>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleCoreFlag(member.operatorName, 'isStackingCore');
                      }}
                      title="标记叠层核心"
                      className={`rounded border px-1 py-0.5 text-[10px] transition cursor-pointer ${
                        member.isStackingCore
                          ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-200'
                          : 'border-slate-800 bg-slate-900/70 text-slate-500 hover:text-slate-300'
                      }`}
                    >
                      <Shield className="inline h-2.5 w-2.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleCoreFlag(member.operatorName, 'isDamageCore');
                      }}
                      title="标记输出核心"
                      className={`rounded border px-1 py-0.5 text-[10px] transition cursor-pointer ${
                        member.isDamageCore
                          ? 'border-rose-400/70 bg-rose-500/20 text-rose-200'
                          : 'border-slate-800 bg-slate-900/70 text-slate-500 hover:text-slate-300'
                      }`}
                    >
                      <Swords className="inline h-2.5 w-2.5" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onMoveBoardToBench(member.operatorName);
                    }}
                    title="移入整备区"
                    className="rounded border border-slate-800 bg-slate-900/80 px-1.5 py-0.5 text-[10px] text-slate-400 hover:border-teal-500/50 hover:text-teal-300 cursor-pointer"
                  >
                    整备
                  </button>
                </div>

                {/* 装备槽位 (2 槽或 4 槽) */}
                <div className="mt-2 flex items-center gap-1 border-t border-slate-800/80 pt-1.5">
                  {Array.from({ length: slotCount }).map((_, idx) => {
                    const eqName = member.equipment[idx] ?? '';
                    const eqData = eqName ? equipmentMap.get(eqName) : undefined;
                    return (
                      <div key={idx} className="relative">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenEquipModal(member.operatorName, idx);
                          }}
                          title={
                            eqData
                              ? `${eqData.name}${
                                  eqData.jobChangeCovenant
                                    ? `（转职:${eqData.jobChangeCovenant}）`
                                    : ''
                                }：${eqData.normalEffect.replace(/\\n/g, ' ')}`
                              : `装备槽 ${idx + 1}：点击佩戴装备 / 变形同构体`
                          }
                          className={`flex h-7 w-7 items-center justify-center overflow-hidden rounded border transition cursor-pointer ${
                            eqData
                              ? eqData.name === '变形同构体' || eqData.jobChangeCovenant
                                ? 'border-amber-400/70 bg-slate-950'
                                : 'border-sky-500/50 bg-slate-950'
                              : 'border-dashed border-slate-700 bg-slate-950/60 text-slate-600 hover:border-sky-400/60 hover:text-sky-400'
                          }`}
                        >
                          {eqData ? (
                            <img
                              src={eqData.icon}
                              alt={eqData.name}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <Plus className="h-3 w-3" />
                          )}
                        </button>
                        {eqData && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onClearEquipSlot(member.operatorName, idx);
                            }}
                            title="卸下此装备"
                            className="absolute -right-1 -top-1 hidden h-3.5 w-3.5 items-center justify-center rounded-full bg-rose-600 text-[9px] text-white group-hover:flex cursor-pointer"
                          >
                            ×
                          </button>
                        )}
                      </div>
                    );
                  })}
                  {op.equipmentSlotCount > 2 && (
                    <span className="ml-auto text-[9px] text-amber-300/80">
                      <Crown className="inline h-2.5 w-2.5" /> 4槽
                    </span>
                  )}
                </div>
              </div>
            );
          })}

          {/* 空槽位引导卡 */}
          {Array.from({ length: Math.min(emptySlotsCount, 6) }).map((_, idx) => (
            <div
              key={`empty-${idx}`}
              className="flex min-h-[118px] flex-col items-center justify-center rounded-md border border-dashed border-slate-800/90 bg-[#0b0f17]/60 p-2 text-center text-[11px] text-slate-600"
            >
              <span>空编队位</span>
              <span className="mt-0.5 text-[10px] text-slate-700">
                点击下方干员上场
              </span>
            </div>
          ))}
        </div>
      )}

      {/* 整备区条（Bench Strip） */}
      <div className="mt-3 rounded-md border border-slate-800/90 bg-[#0a0e16] px-2.5 py-2">
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1 text-[11px]">
          <span className="font-semibold text-teal-300">
            整备区 ({benchMembers.length}/8)
          </span>
          <span className="text-slate-500">
            机制说明：【远见】【奇迹】【投资人】干员放在整备区也可直接激活对应盟约；Shift+点击干员池可快速放入整备区
          </span>
        </div>
        <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-8">
          {Array.from({ length: 8 }).map((_, idx) => {
            const b = benchMembers[idx];
            const op = b ? operatorMap.get(b.operatorName) : undefined;
            if (!b || !op) {
              return (
                <div
                  key={`bench-empty-${idx}`}
                  className="flex h-12 items-center justify-center rounded border border-dashed border-slate-800/80 bg-slate-950/50 text-[10px] text-slate-700"
                >
                  备战 {idx + 1}
                </div>
              );
            }
            const activatesInBench = op.additionalCovenants.some((c) =>
              ['远见', '奇迹', '投资人'].includes(c),
            );
            return (
              <div
                key={b.operatorName}
                className={`group relative flex h-12 items-center gap-1.5 rounded border px-1.5 ${
                  activatesInBench
                    ? 'border-teal-500/60 bg-teal-950/25'
                    : 'border-slate-700 bg-slate-900/90'
                }`}
              >
                <img
                  src={op.icon}
                  alt={op.name}
                  className="h-8 w-8 shrink-0 rounded object-cover"
                />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[11px] font-medium text-slate-200">
                    {op.name}
                  </div>
                  <div className="truncate text-[9px] text-teal-300/80">
                    {activatesInBench ? '整备生效' : '备战中'}
                  </div>
                </div>
                <div className="absolute right-0.5 top-0.5 hidden gap-0.5 group-hover:flex">
                  <button
                    type="button"
                    onClick={() => onMoveBenchToBoard(b.operatorName)}
                    title="调遣上场"
                    className="rounded bg-sky-600/90 p-0.5 text-white hover:bg-sky-500 cursor-pointer"
                  >
                    <ArrowUpRight className="h-2.5 w-2.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveBenchMember(b.operatorName)}
                    title="移出整备区"
                    className="rounded bg-rose-600/90 p-0.5 text-white hover:bg-rose-500 cursor-pointer"
                  >
                    <X className="h-2.5 w-2.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
