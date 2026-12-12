import { getMemberEffectiveCovenants } from './covenantEngine';
import type { BoardMember, FacingDirection, OperatorData } from '../types/game';

export const FACING_ORDER: FacingDirection[] = ['right', 'down', 'left', 'up'];

export const FACING_DELTA: Record<FacingDirection, { dc: number; dr: number }> = {
  right: { dc: 1, dr: 0 },
  down: { dc: 0, dr: 1 },
  left: { dc: -1, dr: 0 },
  up: { dc: 0, dr: -1 },
};

export const FACING_LABEL: Record<FacingDirection, string> = {
  right: '朝右',
  down: '朝下',
  left: '朝左',
  up: '朝上',
};

export function normalizeFacingDirection(dir?: FacingDirection): FacingDirection {
  return dir && FACING_ORDER.includes(dir) ? dir : 'right';
}

export function nextFacingDirection(dir?: FacingDirection): FacingDirection {
  const cur = normalizeFacingDirection(dir);
  const idx = FACING_ORDER.indexOf(cur);
  return FACING_ORDER[(idx + 1) % FACING_ORDER.length];
}

export function getFrontCell(
  pos: { col: number; row: number },
  dir?: FacingDirection,
): { col: number; row: number } {
  const { dc, dr } = FACING_DELTA[normalizeFacingDirection(dir)];
  return { col: pos.col + dc, row: pos.row + dr };
}

export type DevourBlockReason = 'self' | 'duplicate' | 'already_marked_by_target';

export interface AegirMarkedTarget {
  targetName: string;
  targetPos: { col: number; row: number };
  targetTier: number;
  step: number;
  isChain: boolean;
  via?: string;
}

export interface AegirBlockedTarget {
  targetName: string;
  targetPos: { col: number; row: number };
  reason: DevourBlockReason;
}

export interface AegirEaterResult {
  priority: number;
  operatorName: string;
  pos: { col: number; row: number };
  dir: FacingDirection;
  frontCell: { col: number; row: number };
  isJobChanged: boolean;
  markedTargets: AegirMarkedTarget[];
  blockedTargets: AegirBlockedTarget[];
  gainedBaseAtk: number;
  gainedBlockCnt: number;
}

export interface AegirDirectEdge {
  eaterName: string;
  priority: number;
  fromPos: { col: number; row: number };
  toPos: { col: number; row: number };
  dir: FacingDirection;
  status: 'devour' | 'blocked' | 'empty';
  targetName?: string;
  blockReason?: DevourBlockReason;
  firstStep?: number;
}

export interface AegirGlobalTrigger {
  step: number;
  eaterName: string;
  targetName: string;
  isChain: boolean;
  via?: string;
}

export interface AegirTargetStats {
  targetName: string;
  totalMarks: number;
  totalDamage: number;
  markedBy: string[];
  stackContribution: number;
}

export interface AegirDevourSimulation {
  aegirOrder: AegirEaterResult[];
  directEdges: AegirDirectEdge[];
  globalTriggers: AegirGlobalTrigger[];
  targetStats: Map<string, AegirTargetStats>;
  totalStackGain: number;
}

function isValidBoardPos(pos?: { col: number; row: number } | null): pos is { col: number; row: number } {
  return Boolean(
    pos && pos.col >= -2 && pos.col <= 9 && pos.row >= 0 && pos.row <= 4,
  );
}

/**
 * 依据 PRTS《卫戍协议·规程》与《卫戍协议/帮助v2》官方机制模拟【阿戈尔】吞噬链：
 * 1. 部署顺位：按「从上到下 > 从左到右」(row 升序, col 升序) 依次判定已布阵的【阿戈尔】干员（含变形同构体转职）。
 * 2. 标记传导：从先部署者开始，依次对「身前一格干员」与「有自身标记的【阿戈尔】干员身前一格干员」付与自身标记。
 * 3. 防环/防反咬规则：不会向「自身」、「自身已付与过标记的单位」或「已将标记付与自身的单位」付与标记。
 * 4. 触发与叠层：按付与顺序触发 5000 点物理流失，每个被吞噬目标每回合仅 1 次提供等同于自身等阶的【阿戈尔】层数。
 */
export function simulateAegirDevour(
  boardMembers: BoardMember[],
  operatorMap: ReadonlyMap<string, OperatorData>,
  jobChangeActivators: Set<string>,
  jobChangeEquipment: Record<string, string>,
): AegirDevourSimulation {
  const placedByKey = new Map<string, BoardMember>();
  const placedPosByName = new Map<string, { col: number; row: number }>();
  const placedDirByName = new Map<string, FacingDirection>();
  const aegirFlagByName = new Map<string, { isAegir: boolean; isJobChanged: boolean }>();

  const placedAegirMembers: {
    member: BoardMember;
    op: OperatorData;
    pos: { col: number; row: number };
    dir: FacingDirection;
    isJobChanged: boolean;
  }[] = [];

  for (const m of boardMembers) {
    if (!isValidBoardPos(m.pos)) continue;
    const op = operatorMap.get(m.operatorName);
    if (!op) continue;

    const dir = normalizeFacingDirection(m.dir);
    placedByKey.set(`${m.pos.col},${m.pos.row}`, m);
    placedPosByName.set(m.operatorName, m.pos);
    placedDirByName.set(m.operatorName, dir);

    const eff = getMemberEffectiveCovenants(
      m.equipment,
      op,
      jobChangeActivators,
      jobChangeEquipment,
    );
    const inherentAegir = eff.inherent.includes('阿戈尔');
    const jobChangedAegir = eff.jobChanged.includes('阿戈尔');
    const isAegir = inherentAegir || jobChangedAegir;
    aegirFlagByName.set(m.operatorName, {
      isAegir,
      isJobChanged: !inherentAegir && jobChangedAegir,
    });

    if (isAegir) {
      placedAegirMembers.push({
        member: m,
        op,
        pos: m.pos,
        dir,
        isJobChanged: !inherentAegir && jobChangedAegir,
      });
    }
  }

  // PRTS 规程部署顺序：从上到下 (row 升序) -> 从左到右 (col 升序)
  placedAegirMembers.sort((a, b) => a.pos.row - b.pos.row || a.pos.col - b.pos.col);

  const marksGivenBy = new Map<string, Set<string>>();
  for (const item of placedAegirMembers) {
    marksGivenBy.set(item.member.operatorName, new Set());
  }

  const globalTriggers: AegirGlobalTrigger[] = [];
  const targetStats = new Map<string, AegirTargetStats>();
  const aegirOrder: AegirEaterResult[] = [];
  const directEdges: AegirDirectEdge[] = [];

  let stepCounter = 0;

  placedAegirMembers.forEach((item, idx) => {
    const eaterName = item.member.operatorName;
    const eaterSet = marksGivenBy.get(eaterName)!;
    const frontCell = getFrontCell(item.pos, item.dir);
    const markedTargets: AegirMarkedTarget[] = [];
    const blockedTargets: AegirBlockedTarget[] = [];
    const seenBlockedKeys = new Set<string>();

    const recordBlocked = (
      targetName: string,
      targetPos: { col: number; row: number },
      reason: DevourBlockReason,
    ) => {
      const k = `${targetName}:${reason}`;
      if (seenBlockedKeys.has(k)) return;
      seenBlockedKeys.add(k);
      blockedTargets.push({ targetName, targetPos, reason });
    };

    const inspectFront = (sourceName: string, via?: string) => {
      const sourcePos = placedPosByName.get(sourceName);
      const sourceDir = placedDirByName.get(sourceName);
      if (!sourcePos || !sourceDir) return;

      const cell = getFrontCell(sourcePos, sourceDir);
      const targetMember = placedByKey.get(`${cell.col},${cell.row}`);
      if (!targetMember) return;

      const targetName = targetMember.operatorName;
      if (targetName === eaterName) {
        recordBlocked(targetName, cell, 'self');
        return;
      }
      if (eaterSet.has(targetName)) {
        recordBlocked(targetName, cell, 'duplicate');
        return;
      }
      const targetGivenSet = marksGivenBy.get(targetName);
      if (targetGivenSet?.has(eaterName)) {
        recordBlocked(targetName, cell, 'already_marked_by_target');
        return;
      }

      // 合法付与标记
      eaterSet.add(targetName);
      stepCounter += 1;
      const targetOp = operatorMap.get(targetName);
      const targetTier = targetOp?.tier ?? 0;

      markedTargets.push({
        targetName,
        targetPos: cell,
        targetTier,
        step: stepCounter,
        isChain: Boolean(via),
        via,
      });

      globalTriggers.push({
        step: stepCounter,
        eaterName,
        targetName,
        isChain: Boolean(via),
        via,
      });

      const prevStat = targetStats.get(targetName);
      if (prevStat) {
        prevStat.totalMarks += 1;
        prevStat.totalDamage += 5000;
        prevStat.markedBy.push(eaterName);
      } else {
        targetStats.set(targetName, {
          targetName,
          totalMarks: 1,
          totalDamage: 5000,
          markedBy: [eaterName],
          stackContribution: targetTier,
        });
      }

      // 若被标记者同样是【阿戈尔】干员，则继续传递标记其身前一格
      if (aegirFlagByName.get(targetName)?.isAegir) {
        inspectFront(targetName, targetName);
      }
    };

    inspectFront(eaterName, undefined);

    let gainedBaseAtk = 0;
    let gainedBlockCnt = 0;
    for (const mt of markedTargets) {
      const tOp = operatorMap.get(mt.targetName);
      if (tOp) {
        gainedBaseAtk += tOp.baseStats.atk ?? 0;
        gainedBlockCnt += tOp.baseStats.blockCnt ?? 0;
      }
    }

    const directMember = placedByKey.get(`${frontCell.col},${frontCell.row}`);
    let edgeStatus: 'devour' | 'blocked' | 'empty' = 'empty';
    let firstStep: number | undefined;
    let blockReason: DevourBlockReason | undefined;

    if (directMember) {
      const directMark = markedTargets.find(
        (m) => m.targetName === directMember.operatorName && !m.isChain,
      );
      if (directMark) {
        edgeStatus = 'devour';
        firstStep = directMark.step;
      } else {
        const directBlock = blockedTargets.find(
          (b) => b.targetName === directMember.operatorName,
        );
        edgeStatus = 'blocked';
        blockReason = directBlock?.reason;
      }
    }

    directEdges.push({
      eaterName,
      priority: idx + 1,
      fromPos: item.pos,
      toPos: frontCell,
      dir: item.dir,
      status: edgeStatus,
      targetName: directMember?.operatorName,
      blockReason,
      firstStep,
    });

    aegirOrder.push({
      priority: idx + 1,
      operatorName: eaterName,
      pos: item.pos,
      dir: item.dir,
      frontCell,
      isJobChanged: item.isJobChanged,
      markedTargets,
      blockedTargets,
      gainedBaseAtk,
      gainedBlockCnt,
    });
  });

  let totalStackGain = 0;
  for (const stat of targetStats.values()) {
    totalStackGain += stat.stackContribution;
  }

  return {
    aegirOrder,
    directEdges,
    globalTriggers,
    targetStats,
    totalStackGain,
  };
}
