import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Eye,
  EyeOff,
  Fish,
  MapPin,
  Navigation,
  RotateCw,
  X,
} from 'lucide-react';
import {
  FACING_LABEL,
  normalizeFacingDirection,
  simulateAegirDevour,
  type DevourBlockReason,
} from '../engine/aegirDevourEngine';
import type {
  BoardMember,
  CovenantData,
  CovenantStatusResult,
  FacingDirection,
  GarrisonMap,
  OperatorData,
} from '../types/game';

interface TacticalBoardProps {
  maps: GarrisonMap[];
  activeMapId: string;
  onChangeMap: (mapId: string) => void;
  boardMembers: BoardMember[];
  statuses: CovenantStatusResult[];
  operatorMap: ReadonlyMap<string, OperatorData>;
  covenantMap: ReadonlyMap<string, CovenantData>;
  jobChangeActivators: Set<string>;
  jobChangeEquipment: Record<string, string>;
  onMoveMemberToCell: (operatorName: string, pos: { col: number; row: number } | null) => void;
  onRotateMember: (operatorName: string, nextDir?: FacingDirection) => void;
  onSelectMember: (operatorName: string) => void;
  selectedMemberName: string | null;
}

type CellHighlightKind = 'aegir-direct' | 'aegir-chain' | 'aegir-blocked' | 'lingqiao';

const TILE_META: Record<
  string,
  { label: string; className: string; deployable: boolean }
> = {
  G: {
    label: '地面',
    className: 'tile-ground border-slate-700/80 bg-[#1a2232] hover:border-sky-400/70',
    deployable: true,
  },
  T: {
    label: '特殊地形',
    className: 'tile-special border-teal-500/50 bg-[#142a2e] hover:border-teal-300',
    deployable: true,
  },
  H: {
    label: '高台',
    className: 'tile-high border-amber-500/45 bg-[#262119] hover:border-amber-300',
    deployable: true,
  },
  X: {
    label: '障碍/不可部署',
    className: 'tile-blocked border-slate-900 bg-[#080b10]/90 opacity-50',
    deployable: false,
  },
  S: {
    label: '敌方红门',
    className: 'tile-spawn border-rose-500/70 bg-rose-950/60',
    deployable: false,
  },
  D: {
    label: '我方蓝门',
    className: 'tile-defense border-sky-400/80 bg-sky-950/70',
    deployable: false,
  },
};

const BLOCK_REASON_LABEL: Record<DevourBlockReason, string> = {
  self: '不可标记自身',
  duplicate: '已标记过该目标',
  already_marked_by_target: '目标已先标记自身（防反咬）',
};

const DIR_GLYPH: Record<FacingDirection, string> = {
  right: '▶',
  down: '▼',
  left: '◀',
  up: '▲',
};

const DIR_BUTTONS: { dir: FacingDirection; label: string; Icon: typeof ArrowRight }[] = [
  { dir: 'left', label: '朝左', Icon: ArrowLeft },
  { dir: 'up', label: '朝上', Icon: ArrowUp },
  { dir: 'down', label: '朝下', Icon: ArrowDown },
  { dir: 'right', label: '朝右', Icon: ArrowRight },
];

function toSvgCenter(pos: { col: number; row: number }): { x: number; y: number } {
  return {
    x: (pos.col + 2) * 100 + 50,
    y: pos.row * 100 + 50,
  };
}

function getTrimmedSegment(
  from: { col: number; row: number },
  to: { col: number; row: number },
  startPad = 24,
  endPad = 26,
): { x1: number; y1: number; x2: number; y2: number } {
  const p1 = toSvgCenter(from);
  const p2 = toSvgCenter(to);
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const len = Math.hypot(dx, dy) || 1;
  return {
    x1: p1.x + (dx / len) * startPad,
    y1: p1.y + (dy / len) * startPad,
    x2: p2.x - (dx / len) * endPad,
    y2: p2.y - (dy / len) * endPad,
  };
}

export function TacticalBoard({
  maps,
  activeMapId,
  onChangeMap,
  boardMembers,
  statuses,
  operatorMap,
  jobChangeActivators,
  jobChangeEquipment,
  onMoveMemberToCell,
  onRotateMember,
  onSelectMember,
  selectedMemberName,
}: TacticalBoardProps) {
  const [showRoutes, setShowRoutes] = useState(true);
  const [showAegirDevour, setShowAegirDevour] = useState(true);
  const [pendingOp, setPendingOp] = useState<string | null>(null);
  const [hoveredOp, setHoveredOp] = useState<string | null>(null);

  const currentMap = maps.find((m) => m.id === activeMapId) ?? maps[0];

  const placedByKey = new Map<string, BoardMember>();
  const placedNameSet = new Set<string>();
  const unplaced: BoardMember[] = [];
  for (const m of boardMembers) {
    if (m.pos && m.pos.col >= -2 && m.pos.col <= 9 && m.pos.row >= 0 && m.pos.row <= 4) {
      placedByKey.set(`${m.pos.col},${m.pos.row}`, m);
      placedNameSet.add(m.operatorName);
    } else {
      unplaced.push(m);
    }
  }

  const devourSim = useMemo(
    () =>
      simulateAegirDevour(
        boardMembers,
        operatorMap,
        jobChangeActivators,
        jobChangeEquipment,
      ),
    [boardMembers, operatorMap, jobChangeActivators, jobChangeEquipment],
  );

  const aegirByName = useMemo(
    () => new Map(devourSim.aegirOrder.map((e) => [e.operatorName, e])),
    [devourSim.aegirOrder],
  );

  const aegirStatus = statuses.find((s) => s.covenant.name === '阿戈尔');
  const aegirActive = Boolean(aegirStatus && aegirStatus.activeTierIndex >= 0);

  // 支持 R 键快速旋转悬停或当前选中的已落位干员
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'r' || e.key === 'R') {
        const targetName = hoveredOp ?? selectedMemberName;
        if (!targetName) return;
        const placed = boardMembers.find((m) => m.operatorName === targetName && m.pos);
        if (!placed) return;
        e.preventDefault();
        onRotateMember(targetName);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hoveredOp, selectedMemberName, boardMembers, onRotateMember]);

  // 计算悬停或选中干员的空间联动高亮（灵巧周围格 / 阿戈尔实际朝向身前与连锁吞噬格）
  const activeInspectName = hoveredOp ?? selectedMemberName;
  const activeInspectMember = boardMembers.find((m) => m.operatorName === activeInspectName);
  const activeInspectOp = activeInspectName ? operatorMap.get(activeInspectName) : undefined;
  const activeInspectAegir = activeInspectName ? aegirByName.get(activeInspectName) : undefined;

  const selectedPlacedMember = selectedMemberName
    ? boardMembers.find(
        (m) =>
          m.operatorName === selectedMemberName &&
          m.pos &&
          m.pos.col >= -2 &&
          m.pos.col <= 9 &&
          m.pos.row >= 0 &&
          m.pos.row <= 4,
      )
    : undefined;

  const highlightedCells = new Map<string, CellHighlightKind>();
  const setHighlight = (col: number, row: number, kind: CellHighlightKind) => {
    const key = `${col},${row}`;
    const rank: Record<CellHighlightKind, number> = {
      lingqiao: 1,
      'aegir-blocked': 2,
      'aegir-chain': 3,
      'aegir-direct': 4,
    };
    const prev = highlightedCells.get(key);
    if (!prev || rank[kind] > rank[prev]) {
      highlightedCells.set(key, kind);
    }
  };

  if (activeInspectMember?.pos && activeInspectOp) {
    const { col, row } = activeInspectMember.pos;
    if (activeInspectOp.additionalCovenants.includes('灵巧')) {
      for (const [dc, dr] of [
        [-1, 0],
        [1, 0],
        [0, -1],
        [0, 1],
      ]) {
        setHighlight(col + dc, row + dr, 'lingqiao');
      }
    }
    if (activeInspectAegir) {
      for (const b of activeInspectAegir.blockedTargets) {
        setHighlight(b.targetPos.col, b.targetPos.row, 'aegir-blocked');
      }
      for (const mt of activeInspectAegir.markedTargets) {
        setHighlight(
          mt.targetPos.col,
          mt.targetPos.row,
          mt.isChain ? 'aegir-chain' : 'aegir-direct',
        );
      }
      const directEdge = devourSim.directEdges.find(
        (d) => d.eaterName === activeInspectAegir.operatorName,
      );
      if (directEdge?.status !== 'blocked') {
        setHighlight(
          activeInspectAegir.frontCell.col,
          activeInspectAegir.frontCell.row,
          'aegir-direct',
        );
      }
    }
  }

  const handleTileClick = (col: number, row: number, deployable: boolean) => {
    const existing = placedByKey.get(`${col},${row}`);
    if (pendingOp) {
      if (!deployable) return;
      onMoveMemberToCell(pendingOp, { col, row });
      setPendingOp(null);
      return;
    }
    if (existing) {
      setPendingOp(existing.operatorName);
      onSelectMember(existing.operatorName);
    }
  };

  if (!currentMap) return null;

  return (
    <div className="space-y-3">
      {/* 地图控制条 */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1.5 rounded border border-slate-700/80 bg-slate-900/90 px-2.5 py-1 text-xs text-slate-300">
            <MapPin className="h-3.5 w-3.5 text-sky-400" />
            <span>战场地图</span>
            <select
              value={currentMap.id}
              onChange={(e) => onChangeMap(e.target.value)}
              className="bg-transparent font-semibold text-sky-300 outline-none cursor-pointer"
            >
              {maps.map((m) => (
                <option key={m.id} value={m.id} className="bg-slate-900 text-slate-200">
                  {m.id.toUpperCase()} · {m.name}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={() => setShowRoutes((v) => !v)}
            className={`flex items-center gap-1 rounded border px-2.5 py-1 text-xs transition cursor-pointer ${
              showRoutes
                ? 'border-rose-500/50 bg-rose-500/15 text-rose-200'
                : 'border-slate-700/80 bg-slate-900/80 text-slate-400'
            }`}
          >
            {showRoutes ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            <span>敌人路线 ({currentMap.routes.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setShowAegirDevour((v) => !v)}
            className={`flex items-center gap-1 rounded border px-2.5 py-1 text-xs transition cursor-pointer ${
              showAegirDevour
                ? 'border-amber-500/55 bg-amber-500/15 text-amber-200'
                : 'border-slate-700/80 bg-slate-900/80 text-slate-400'
            }`}
          >
            <Fish className="h-3.5 w-3.5" />
            <span>阿戈尔吞噬链 ({devourSim.aegirOrder.length})</span>
          </button>

          {selectedPlacedMember && (
            <div className="flex items-center gap-1 rounded border border-sky-500/45 bg-sky-500/10 px-2 py-0.5 text-xs">
              <span className="max-w-[76px] truncate font-semibold text-sky-200">
                {selectedPlacedMember.operatorName}
              </span>
              <span className="text-[10px] text-slate-400">朝向</span>
              {DIR_BUTTONS.map(({ dir, label, Icon }) => {
                const isCur = normalizeFacingDirection(selectedPlacedMember.dir) === dir;
                return (
                  <button
                    key={dir}
                    type="button"
                    aria-label={`${selectedPlacedMember.operatorName}${label}`}
                    title={label}
                    onClick={() => onRotateMember(selectedPlacedMember.operatorName, dir)}
                    className={`rounded p-0.5 transition cursor-pointer ${
                      isCur
                        ? 'bg-amber-400 text-slate-950 font-bold'
                        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    <Icon className="h-3 w-3" />
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => onRotateMember(selectedPlacedMember.operatorName)}
                title="顺时针旋转朝向 (快捷键 R)"
                className="ml-0.5 flex items-center gap-0.5 rounded border border-amber-500/40 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-medium text-amber-200 hover:bg-amber-500/25 cursor-pointer"
              >
                <RotateCw className="h-2.5 w-2.5" />
                <span>R</span>
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
          <span className="flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-sm border border-slate-600 bg-[#1a2232]" />
            地面
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-sm border border-amber-500/60 bg-[#262119]" />
            高台
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-sm border border-rose-500/70 bg-rose-950/80" />
            红门
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-sm border border-sky-400/80 bg-sky-950/80" />
            蓝门
          </span>
          {pendingOp && (
            <span className="rounded border border-sky-400/60 bg-sky-500/20 px-2 py-0.5 text-sky-200">
              正在放置【{pendingOp}】— 请点击可部署格
            </span>
          )}
        </div>
      </div>

      {/* 待落位场上干员托盘 */}
      <div className="flex flex-wrap items-center gap-1.5 rounded border border-slate-800/80 bg-[#0b0f17] px-2.5 py-2">
        <span className="mr-1 text-[11px] text-slate-400">
          待落位干员 ({unplaced.length})：
        </span>
        {unplaced.length === 0 ? (
          <span className="text-[11px] text-slate-500">
            所有场上干员均已在地图上就位（悬停干员可点击右上角旋转朝向 / 按 R 键，或点击/拖拽换位）
          </span>
        ) : (
          unplaced.map((m) => {
            const op = operatorMap.get(m.operatorName);
            const active = pendingOp === m.operatorName;
            return (
              <button
                key={m.operatorName}
                type="button"
                draggable
                onDragStart={(e) => e.dataTransfer.setData('text/plain', m.operatorName)}
                onClick={() => setPendingOp(active ? null : m.operatorName)}
                className={`flex items-center gap-1.5 rounded border px-2 py-1 text-xs transition cursor-pointer ${
                  active
                    ? 'border-sky-400 bg-sky-500/25 text-white ring-1 ring-sky-400'
                    : 'border-slate-700 bg-slate-900 text-slate-200 hover:border-sky-500/60'
                }`}
              >
                {op?.icon && (
                  <img
                    src={op.icon}
                    alt={op.name}
                    className="h-5 w-5 rounded object-cover"
                  />
                )}
                <span>{m.operatorName}</span>
              </button>
            );
          })
        )}
      </div>

      {/* 12x5 卫戍协议网格 */}
      <div className="relative mx-auto w-full max-w-[900px] select-none overflow-hidden rounded-lg border border-slate-800 bg-[#080c12] p-2">
        <div className="relative aspect-[12/5] w-full">
          {/* SVG 敌方路径图层 */}
          {showRoutes && (
            <svg
              viewBox="0 0 1200 500"
              className="pointer-events-none absolute inset-0 z-10 h-full w-full"
            >
              <defs>
                <marker
                  id="route-arrow"
                  viewBox="0 0 10 10"
                  refX="6"
                  refY="5"
                  markerWidth="5"
                  markerHeight="5"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="rgba(244,63,94,0.85)" />
                </marker>
              </defs>
              {currentMap.routes.map((route, idx) => {
                if (!route.cells || route.cells.length < 2) return null;
                const pts = route.cells
                  .map(([col, row]) => `${(col + 2) * 100 + 50},${row * 100 + 50}`)
                  .join(' ');
                return (
                  <polyline
                    key={idx}
                    points={pts}
                    fill="none"
                    stroke="rgba(244,63,94,0.58)"
                    strokeWidth="5"
                    strokeDasharray="14 10"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    markerEnd="url(#route-arrow)"
                  />
                );
              })}
            </svg>
          )}

          {/* SVG 阿戈尔吞噬链指示图层 */}
          {showAegirDevour && devourSim.directEdges.length > 0 && (
            <svg
              viewBox="0 0 1200 500"
              className="pointer-events-none absolute inset-0 z-30 h-full w-full"
            >
              <defs>
                <marker
                  id="aegir-arrow"
                  viewBox="0 0 10 10"
                  refX="7"
                  refY="5"
                  markerWidth="4.5"
                  markerHeight="4.5"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#fbbf24" />
                </marker>
                <marker
                  id="aegir-arrow-blocked"
                  viewBox="0 0 10 10"
                  refX="5"
                  refY="5"
                  markerWidth="5"
                  markerHeight="5"
                  orient="auto"
                >
                  <path
                    d="M 2 2 L 8 8 M 8 2 L 2 8"
                    stroke="#fb7185"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                </marker>
              </defs>

              {devourSim.directEdges.map((edge) => {
                if (
                  edge.toPos.col < -2 ||
                  edge.toPos.col > 9 ||
                  edge.toPos.row < 0 ||
                  edge.toPos.row > 4
                ) {
                  return null;
                }
                const isEmphasized =
                  !activeInspectAegir ||
                  activeInspectAegir.operatorName === edge.eaterName ||
                  activeInspectAegir.markedTargets.some(
                    (mt) => mt.via === edge.eaterName || mt.targetName === edge.eaterName,
                  );

                if (edge.status === 'empty') {
                  if (activeInspectAegir?.operatorName !== edge.eaterName) return null;
                  const seg = getTrimmedSegment(edge.fromPos, edge.toPos, 30, 32);
                  return (
                    <line
                      key={`edge-${edge.eaterName}`}
                      x1={seg.x1}
                      y1={seg.y1}
                      x2={seg.x2}
                      y2={seg.y2}
                      stroke="rgba(251,191,36,0.7)"
                      strokeWidth="4"
                      strokeDasharray="6 6"
                      markerEnd="url(#aegir-arrow)"
                    />
                  );
                }

                const seg = getTrimmedSegment(edge.fromPos, edge.toPos, 24, 24);
                const midX = (seg.x1 + seg.x2) / 2;
                const midY = (seg.y1 + seg.y2) / 2;

                if (edge.status === 'blocked') {
                  return (
                    <g key={`edge-${edge.eaterName}`} opacity={isEmphasized ? 0.95 : 0.35}>
                      <line
                        x1={seg.x1}
                        y1={seg.y1}
                        x2={seg.x2}
                        y2={seg.y2}
                        stroke="#fb7185"
                        strokeWidth="4.5"
                        strokeDasharray="6 5"
                        markerEnd="url(#aegir-arrow-blocked)"
                      />
                    </g>
                  );
                }

                return (
                  <g key={`edge-${edge.eaterName}`} opacity={isEmphasized ? 0.98 : 0.35}>
                    <line
                      x1={seg.x1}
                      y1={seg.y1}
                      x2={seg.x2}
                      y2={seg.y2}
                      stroke="rgba(15,23,42,0.85)"
                      strokeWidth="9"
                      strokeLinecap="round"
                    />
                    <line
                      x1={seg.x1}
                      y1={seg.y1}
                      x2={seg.x2}
                      y2={seg.y2}
                      stroke="#fbbf24"
                      strokeWidth="5"
                      strokeLinecap="round"
                      markerEnd="url(#aegir-arrow)"
                    />
                    {edge.firstStep && (
                      <g transform={`translate(${midX}, ${midY})`}>
                        <circle r="10" fill="#0f172a" stroke="#fbbf24" strokeWidth="2" />
                        <text
                          textAnchor="middle"
                          dominantBaseline="central"
                          fill="#fde68a"
                          fontSize="11"
                          fontWeight="bold"
                        >
                          {edge.firstStep}
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}
            </svg>
          )}

          {/* 12x5 格子矩阵 */}
          <div className="grid h-full w-full grid-cols-12 grid-rows-5 gap-1">
            {currentMap.cells.map((rowStr, rowIdx) =>
              Array.from(rowStr).map((ch, xIdx) => {
                const col = xIdx - 2;
                const meta = TILE_META[ch] ?? TILE_META.X;
                const occupant = placedByKey.get(`${col},${rowIdx}`);
                const occOp = occupant ? operatorMap.get(occupant.operatorName) : undefined;
                const hl = highlightedCells.get(`${col},${rowIdx}`);
                const dir = occupant ? normalizeFacingDirection(occupant.dir) : 'right';
                const occAegir = occupant ? aegirByName.get(occupant.operatorName) : undefined;
                const isSelected = Boolean(
                  occupant &&
                    (pendingOp === occupant.operatorName ||
                      selectedMemberName === occupant.operatorName),
                );

                return (
                  <div
                    key={`${col},${rowIdx}`}
                    onDragOver={(e) => {
                      if (meta.deployable) e.preventDefault();
                    }}
                    onDrop={(e) => {
                      if (!meta.deployable) return;
                      e.preventDefault();
                      const opName = e.dataTransfer.getData('text/plain');
                      if (opName) {
                        onMoveMemberToCell(opName, { col, row: rowIdx });
                        setPendingOp(null);
                      }
                    }}
                    onClick={() => handleTileClick(col, rowIdx, meta.deployable)}
                    title={`(${col}, ${rowIdx}) ${meta.label}${
                      occupant ? ` · ${occupant.operatorName} (${FACING_LABEL[dir]})` : ''
                    }${
                      hl === 'lingqiao'
                        ? ' · 【灵巧】攻速加成范围'
                        : hl === 'aegir-direct'
                          ? ' · 【阿戈尔】身前直接吞噬格'
                          : hl === 'aegir-chain'
                            ? ' · 【阿戈尔】连锁传导吞噬格'
                            : hl === 'aegir-blocked'
                              ? ' · 【阿戈尔】已先标记自身，PRTS 规则阻止反咬'
                              : ''
                    }`}
                    className={`relative flex items-center justify-center rounded border transition ${
                      meta.className
                    } ${
                      pendingOp && meta.deployable ? 'cursor-crosshair ring-1 ring-sky-400/35' : ''
                    } ${
                      hl === 'aegir-direct'
                        ? 'ring-2 ring-amber-400 bg-amber-500/25'
                        : hl === 'aegir-chain'
                          ? 'ring-2 ring-orange-400/85 bg-orange-500/20'
                          : hl === 'aegir-blocked'
                            ? 'ring-2 ring-rose-400/85 bg-rose-500/20'
                            : hl === 'lingqiao'
                              ? 'ring-2 ring-cyan-400/80 bg-cyan-500/15'
                              : ''
                    }`}
                  >
                    {ch === 'S' && (
                      <span className="tile-gate-spawn relative z-20 rounded bg-rose-950/90 px-1 py-0.5 text-[10px] font-bold text-rose-200 shadow-sm">
                        红门
                      </span>
                    )}
                    {ch === 'D' && (
                      <span className="tile-gate-defense relative z-20 rounded bg-sky-950/90 px-1 py-0.5 text-[10px] font-bold text-sky-200 shadow-sm">
                        蓝门
                      </span>
                    )}
                    {ch === 'H' && !occupant && (
                      <span className="tile-high-label text-[9px] text-amber-400/50">高台</span>
                    )}

                    {occupant && occOp && (
                      <div
                        draggable
                        onDragStart={(e) =>
                          e.dataTransfer.setData('text/plain', occupant.operatorName)
                        }
                        onMouseEnter={() => setHoveredOp(occupant.operatorName)}
                        onMouseLeave={() => setHoveredOp(null)}
                        className={`group relative z-20 h-full w-full overflow-hidden rounded border-2 ${
                          pendingOp === occupant.operatorName
                            ? 'border-sky-400 shadow-[0_0_12px_rgba(56,189,248,0.6)]'
                            : occupant.isElite
                              ? 'border-amber-400'
                              : 'border-sky-500/70'
                        } cursor-grab`}
                      >
                        <img
                          src={occOp.icon}
                          alt={occOp.name}
                          className="h-full w-full object-cover"
                        />

                        {/* 始终可见的朝向方向箭头徽标 */}
                        <span
                          className={`keep-dark-overlay pointer-events-none absolute z-10 flex items-center justify-center rounded bg-slate-950/85 px-0.5 text-[9px] font-bold leading-none ${
                            occAegir ? 'text-amber-300' : 'text-sky-300'
                          } ${
                            dir === 'right'
                              ? 'right-0.5 top-1/2 -translate-y-1/2'
                              : dir === 'left'
                                ? 'left-0.5 top-1/2 -translate-y-1/2'
                                : dir === 'up'
                                  ? 'top-0.5 left-1/2 -translate-x-1/2'
                                  : 'bottom-3.5 left-1/2 -translate-x-1/2'
                          }`}
                        >
                          {DIR_GLYPH[dir]}
                        </span>

                        {/* 阿戈尔顺位标记（#1, #2... 按从上到下 > 从左到右） */}
                        {showAegirDevour && occAegir && (
                          <span
                            className="keep-dark-overlay pointer-events-none absolute left-0.5 bottom-3.5 z-10 rounded bg-amber-400/95 px-1 text-[9px] font-extrabold leading-tight text-slate-950 shadow"
                            title={`阿戈尔第 ${occAegir.priority} 顺位触发（行${occAegir.pos.row + 1}列${occAegir.pos.col + 3} · ${FACING_LABEL[dir]}）`}
                          >
                            #{occAegir.priority}
                          </span>
                        )}

                        <div className="keep-dark-overlay absolute inset-x-0 bottom-0 bg-slate-950/85 px-0.5 text-center text-[9px] font-medium leading-tight text-slate-100 truncate">
                          {occOp.name}
                        </div>

                        {/* 左上角：撤回至待落位区 */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onMoveMemberToCell(occupant.operatorName, null);
                          }}
                          aria-label={`撤回 ${occupant.operatorName} 至待落位区`}
                          title="撤回至待落位区"
                          className={`keep-dark-overlay absolute left-0.5 top-0.5 z-30 items-center justify-center rounded bg-slate-950/90 p-0.5 text-slate-300 hover:bg-rose-600 hover:text-white cursor-pointer ${
                            isSelected ? 'flex' : 'hidden group-hover:flex'
                          }`}
                        >
                          <X className="h-2.5 w-2.5" />
                        </button>

                        {/* 右上角：顺时针旋转干员朝向 */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onRotateMember(occupant.operatorName);
                          }}
                          aria-label={`旋转 ${occupant.operatorName} 朝向`}
                          title={`旋转朝向（当前：${FACING_LABEL[dir]}，右→下→左→上，快捷键 R）`}
                          className={`keep-dark-overlay absolute right-0.5 top-0.5 z-30 items-center justify-center rounded bg-slate-950/90 p-0.5 text-amber-300 hover:bg-amber-500 hover:text-slate-950 cursor-pointer ${
                            isSelected ? 'flex' : 'hidden group-hover:flex'
                          }`}
                        >
                          <RotateCw className="h-2.5 w-2.5" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              }),
            )}
          </div>
        </div>
        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-slate-500">
          <span className="flex items-center gap-1">
            <Navigation className="h-3 w-3 text-slate-400" />
            提示：悬停或选中干员后点击右上角旋转图标（或按 R 键）切换朝向，左上角 × 撤回；悬停【阿戈尔】/【灵巧】可预览吞噬与光环范围。
          </span>
          <span>12×5 卫戍协议战场网格</span>
        </div>
      </div>

      {/* 阿戈尔吃鱼（吞噬）顺序与收益明细面板 */}
      {showAegirDevour && devourSim.aegirOrder.length > 0 && (
        <div className="rounded-md border border-amber-500/35 bg-[#0b1019] p-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/90 pb-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="flex items-center gap-1 font-bold text-amber-300">
                <Fish className="h-4 w-4 text-amber-400" />
                阿戈尔吞噬链模拟（吃鱼顺序）
              </span>
              <span
                className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                  aegirActive
                    ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-300'
                    : 'border-slate-700 bg-slate-900 text-slate-400'
                }`}
              >
                {aegirActive
                  ? '【阿戈尔】已激活'
                  : '【阿戈尔】未满 3 人 · 站位预演'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
              <span className="rounded border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 text-amber-200">
                本轮预计总叠层 +{devourSim.totalStackGain} 层
              </span>
              <span className="text-slate-400">
                触发总标记 {devourSim.globalTriggers.length} 次
              </span>
            </div>
          </div>

          <div className="mt-2 space-y-1.5">
            {devourSim.aegirOrder.map((eater) => (
              <div
                key={eater.operatorName}
                onMouseEnter={() => setHoveredOp(eater.operatorName)}
                onMouseLeave={() => setHoveredOp(null)}
                onClick={() => onSelectMember(eater.operatorName)}
                className={`flex flex-wrap items-center justify-between gap-2 rounded border px-2.5 py-1.5 transition cursor-pointer ${
                  activeInspectName === eater.operatorName
                    ? 'border-amber-400/70 bg-amber-500/10'
                    : 'border-slate-800/90 bg-slate-950/60 hover:border-slate-700'
                }`}
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded bg-amber-400/20 px-1.5 py-0.5 font-mono text-[11px] font-bold text-amber-300">
                    #{eater.priority}
                  </span>
                  <span className="font-semibold text-slate-100">{eater.operatorName}</span>
                  {eater.isJobChanged && (
                    <span className="rounded bg-violet-500/20 px-1 py-0.2 text-[10px] text-violet-200">
                      转职
                    </span>
                  )}
                  <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                    行{eater.pos.row + 1}列{eater.pos.col + 3} · {FACING_LABEL[eater.dir]}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onRotateMember(eater.operatorName);
                    }}
                    title="旋转该干员朝向"
                    className="rounded border border-slate-700 bg-slate-900 p-1 text-amber-300 hover:border-amber-400 hover:bg-amber-500/20 cursor-pointer"
                  >
                    <RotateCw className="h-3 w-3" />
                  </button>

                  {eater.markedTargets.length > 0 ? (
                    <span className="flex flex-wrap items-center gap-1 text-[11px] text-slate-200">
                      <span className="text-amber-400">→</span>
                      {eater.markedTargets.map((mt, idx) => (
                        <span key={`${mt.targetName}-${mt.step}`} className="inline-flex items-center gap-1">
                          {idx > 0 && <span className="text-slate-500">→</span>}
                          <span
                            className={`rounded border px-1.5 py-0.5 text-[10px] ${
                              mt.isChain
                                ? 'border-orange-500/40 bg-orange-500/15 text-orange-200'
                                : 'border-amber-500/40 bg-amber-500/15 text-amber-200'
                            }`}
                            title={
                              mt.isChain
                                ? `第 ${mt.step} 顺位触发：经由【${mt.via}】传导标记身前一格（5000 物理流失）`
                                : `第 ${mt.step} 顺位触发：直接标记身前一格（5000 物理流失）`
                            }
                          >
                            ({mt.step}) {mt.targetName}
                            {mt.isChain ? '·链' : ''}
                          </span>
                        </span>
                      ))}
                    </span>
                  ) : (
                    <span className="text-[11px] text-slate-500">身前一格无吞噬目标</span>
                  )}

                  {eater.blockedTargets.map((b) => (
                    <span
                      key={`${b.targetName}-${b.reason}`}
                      className="rounded border border-rose-500/40 bg-rose-500/10 px-1.5 py-0.5 text-[10px] text-rose-300"
                      title={BLOCK_REASON_LABEL[b.reason]}
                    >
                      × 跳过 {b.targetName}（{BLOCK_REASON_LABEL[b.reason]}）
                    </span>
                  ))}
                </div>

                {eater.markedTargets.length > 0 && (
                  <div className="flex items-center gap-2 font-mono text-[11px] text-emerald-300">
                    <span>+{eater.gainedBaseAtk} 基础攻</span>
                    <span>+{eater.gainedBlockCnt} 阻挡</span>
                  </div>
                )}
              </div>
            ))}
          </div>

          <p className="mt-2 text-[10px] leading-relaxed text-slate-400">
            PRTS 规则：按「从上到下 &gt; 从左到右」部署顺位（同行先左、跨行先上）依次标记身前一格及连锁【阿戈尔】身前一格；不会向自身、自身已标记单位或已先标记自身的单位赋予标记（自动防反咬与死循环）。所有标记按全局赋予序号 (1)(2)… 触发 5000 点物理流失，每个被吞噬目标每回合仅 1 次叠加自身等阶的【阿戈尔】层数。
          </p>
        </div>
      )}
    </div>
  );
}