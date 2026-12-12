import type {
  BenchMember,
  BoardMember,
  CovenantActivationStatus,
  CovenantContributor,
  CovenantData,
  CovenantStatusResult,
  GameDataCatalog,
  OperatorData,
  OperatorRecommendation,
} from '../types/game';

/** 兜底：整备区也可计入盟约人数的附加盟约（优先读取 JSON 中 cov.benchActive） */
export const BENCH_ACTIVE_COVENANTS = new Set<string>(['远见', '奇迹', '投资人']);

/** 兜底：各盟约激活人数档位（优先读取 PRTS JSON 同步的 cov.thresholds） */
export const COVENANT_THRESHOLDS: Record<string, number[]> = {
  炎: [3, 6],
  萨尔贡: [3, 6],
  维多利亚: [3, 6],
  谢拉格: [3, 6],
  阿戈尔: [3, 6],
  叙拉古: [3, 6],
  卡西米尔: [3, 6],
  乌萨斯: [3, 6],
  伊比利亚: [3, 6],
  莱塔尼亚: [3, 6],
  精准: [2, 3],
  坚守: [2, 3],
  助力: [2, 3],
  不屈: [2, 3],
  聚合: [2, 3],
  奥术: [2, 3],
  投资人: [3],
  迅捷: [2],
  灵巧: [2],
  远见: [2],
  奇迹: [2],
  突袭: [2],
  协防干员: [2],
  调和: [1],
  独行: [1],
  绝技: [2, 5],
};

export function canOperatorBecomeElite(op: OperatorData): boolean {
  return op.tier > 0 || op.selfSelected;
}

export function getThresholdsForCovenant(cov: CovenantData): number[] {
  if (cov.thresholds && cov.thresholds.length > 0) {
    return cov.thresholds;
  }
  return COVENANT_THRESHOLDS[cov.name] ?? [cov.minimumCount || 1];
}

/**
 * 获取单个干员的有效盟约列表（含“变形同构体 + 转职装备”产生的转职盟约），并附带来源标记。
 */
export function getMemberEffectiveCovenants(
  equipment: string[],
  operator: OperatorData,
  activators: Set<string>,
  jobChangeEquipment: Record<string, string>,
): { inherent: string[]; jobChanged: string[] } {
  const inherentSet = new Set<string>([
    ...operator.coreCovenants,
    ...operator.additionalCovenants,
  ]);
  const jobChanged: string[] = [];

  const hasActivator = equipment.some((item) => activators.has(item));
  if (hasActivator) {
    for (const item of equipment) {
      const granted = jobChangeEquipment[item];
      if (granted && !inherentSet.has(granted) && !jobChanged.includes(granted)) {
        jobChanged.push(granted);
      }
    }
  }

  return {
    inherent: Array.from(inherentSet),
    jobChanged,
  };
}

/**
 * 计算当前棋盘 + 整备区下全部盟约的激活状态、档位、差 1 人提醒与贡献干员列表。
 */
export function calculateCovenantStates(
  boardMembers: BoardMember[],
  benchMembers: BenchMember[],
  catalog: GameDataCatalog,
  bannedCovenants: ReadonlySet<string> | string[] = [],
  operatorLookup?: ReadonlyMap<string, OperatorData>,
): CovenantStatusResult[] {
  const bannedSet =
    bannedCovenants instanceof Set ? bannedCovenants : new Set(bannedCovenants);
  const opMap =
    operatorLookup ?? new Map(catalog.operators.map((op) => [op.name, op]));
  const activators = new Set(catalog.jobChangeActivators);
  const benchActiveSet = new Set(
    catalog.covenants
      .filter((c) => c.benchActive || BENCH_ACTIVE_COVENANTS.has(c.name))
      .map((c) => c.name),
  );

  const boardCounts = new Map<string, number>();
  const benchCounts = new Map<string, number>();
  const contributorsMap = new Map<string, CovenantContributor[]>();
  const seenBoardOps = new Set<string>();
  const seenBenchOps = new Set<string>();

  const addContributor = (covName: string, entry: CovenantContributor) => {
    const arr = contributorsMap.get(covName);
    if (arr) {
      arr.push(entry);
    } else {
      contributorsMap.set(covName, [entry]);
    }
  };

  let eliteCount = 0;

  for (const member of boardMembers) {
    if (seenBoardOps.has(member.operatorName)) continue;
    const op = opMap.get(member.operatorName);
    if (!op) continue;
    seenBoardOps.add(member.operatorName);

    if (member.isElite && canOperatorBecomeElite(op)) {
      eliteCount += 1;
      addContributor('绝技', { operatorName: op.name, source: 'elite' });
    }

    const { inherent, jobChanged } = getMemberEffectiveCovenants(
      member.equipment,
      op,
      activators,
      catalog.jobChangeEquipment,
    );

    for (const cov of inherent) {
      boardCounts.set(cov, (boardCounts.get(cov) ?? 0) + 1);
      addContributor(cov, { operatorName: op.name, source: 'board' });
    }
    for (const cov of jobChanged) {
      boardCounts.set(cov, (boardCounts.get(cov) ?? 0) + 1);
      addContributor(cov, { operatorName: op.name, source: 'jobChange' });
    }
  }

  for (const member of benchMembers) {
    if (seenBoardOps.has(member.operatorName) || seenBenchOps.has(member.operatorName)) {
      continue;
    }
    const op = opMap.get(member.operatorName);
    if (!op) continue;
    seenBenchOps.add(member.operatorName);

    const { inherent, jobChanged } = getMemberEffectiveCovenants(
      member.equipment,
      op,
      activators,
      catalog.jobChangeEquipment,
    );

    for (const cov of [...inherent, ...jobChanged]) {
      if (benchActiveSet.has(cov)) {
        benchCounts.set(cov, (benchCounts.get(cov) ?? 0) + 1);
        addContributor(cov, { operatorName: op.name, source: 'bench' });
      }
    }
  }

  // 判断“调和”核心盟约激活人数 +1 是否生效
  let coreBonus = 0;
  for (const cov of catalog.covenants) {
    if (cov.coreActivationBonus > 0 && !bannedSet.has(cov.name)) {
      const count = boardCounts.get(cov.name) ?? 0;
      if (count >= cov.minimumCount) {
        coreBonus += cov.coreActivationBonus;
      }
    }
  }

  return catalog.covenants.map((cov): CovenantStatusResult => {
    const thresholds = getThresholdsForCovenant(cov);
    const isBanned = bannedSet.has(cov.name);
    const bCount = cov.requiresElite ? eliteCount : (boardCounts.get(cov.name) ?? 0);
    const beCount = cov.requiresElite ? 0 : (benchCounts.get(cov.name) ?? 0);
    const rawCount = bCount + beCount;
    const harmonyBonus =
      !isBanned && cov.kind === 'core' && rawCount > 0 ? coreBonus : 0;
    const effectiveCount = rawCount + harmonyBonus;
    const contributors = contributorsMap.get(cov.name) ?? [];

    if (isBanned) {
      return {
        covenant: cov,
        status: 'banned',
        boardCount: bCount,
        benchCount: beCount,
        rawCount,
        harmonyBonus: 0,
        effectiveCount: 0,
        thresholds,
        activeTierIndex: -1,
        nextThreshold: null,
        missingForNext: null,
        almostActive: false,
        isBanned: true,
        contributors,
      };
    }

    if (cov.maximumCount !== null && rawCount > cov.maximumCount) {
      return {
        covenant: cov,
        status: 'overflow',
        boardCount: bCount,
        benchCount: beCount,
        rawCount,
        harmonyBonus: 0,
        effectiveCount,
        thresholds,
        activeTierIndex: -1,
        nextThreshold: null,
        missingForNext: null,
        almostActive: false,
        isBanned: false,
        contributors,
      };
    }

    let activeTierIndex = -1;
    for (let i = 0; i < thresholds.length; i += 1) {
      if (effectiveCount >= thresholds[i]) {
        activeTierIndex = i;
      }
    }

    const nextThreshold =
      activeTierIndex + 1 < thresholds.length ? thresholds[activeTierIndex + 1] : null;
    const missingForNext =
      nextThreshold !== null ? Math.max(0, nextThreshold - effectiveCount) : null;
    const almostActive =
      missingForNext === 1 && (cov.maximumCount === null || effectiveCount === 0);

    let status: CovenantActivationStatus;
    if (activeTierIndex >= 0 && activeTierIndex === thresholds.length - 1) {
      status = 'maxed';
    } else if (activeTierIndex >= 0) {
      status = 'active';
    } else if (almostActive) {
      status = 'almost';
    } else if (effectiveCount > 0) {
      status = 'progress';
    } else {
      status = 'inactive';
    }

    return {
      covenant: cov,
      status,
      boardCount: bCount,
      benchCount: beCount,
      rawCount,
      harmonyBonus,
      effectiveCount,
      thresholds,
      activeTierIndex,
      nextThreshold,
      missingForNext,
      almostActive,
      isBanned: false,
      contributors,
    };
  });
}

/**
 * 评估候选干员加入场上后带来的盟约激活/升阶变化，用于云顶式“高亮补位推荐”。
 */
export function evaluateOperatorRecommendations(
  boardMembers: BoardMember[],
  benchMembers: BenchMember[],
  catalog: GameDataCatalog,
  bannedCovenants: ReadonlySet<string> | string[] = [],
  operatorLookup?: ReadonlyMap<string, OperatorData>,
): Map<string, OperatorRecommendation> {
  const opMap =
    operatorLookup ?? new Map(catalog.operators.map((op) => [op.name, op]));
  const baseline = calculateCovenantStates(
    boardMembers,
    benchMembers,
    catalog,
    bannedCovenants,
    opMap,
  );
  const baseByCov = new Map(baseline.map((s) => [s.covenant.name, s]));
  const onBoardSet = new Set(boardMembers.map((m) => m.operatorName));
  const result = new Map<string, OperatorRecommendation>();

  for (const op of catalog.operators) {
    if (onBoardSet.has(op.name)) {
      result.set(op.name, {
        operatorName: op.name,
        newlyActivated: [],
        upgraded: [],
        helpsAlmost: [],
        breaksSolo: false,
        score: 0,
      });
      continue;
    }

    const simulatedBoard: BoardMember[] = [
      ...boardMembers,
      {
        operatorName: op.name,
        isElite: false,
        isStackingCore: false,
        isDamageCore: false,
        equipment: [],
      },
    ];
    const simulatedBench = benchMembers.filter((b) => b.operatorName !== op.name);
    const nextStates = calculateCovenantStates(
      simulatedBoard,
      simulatedBench,
      catalog,
      bannedCovenants,
      opMap,
    );

    const newlyActivated: string[] = [];
    const upgraded: string[] = [];
    const helpsAlmost: string[] = [];
    let breaksSolo = false;
    let score = 0;

    for (const next of nextStates) {
      const prev = baseByCov.get(next.covenant.name);
      if (!prev || next.isBanned) continue;

      if (prev.status !== 'overflow' && next.status === 'overflow') {
        breaksSolo = true;
        score -= 25;
        continue;
      }

      if (prev.activeTierIndex < 0 && next.activeTierIndex >= 0) {
        newlyActivated.push(next.covenant.name);
        score += next.covenant.kind === 'core' ? 40 : 28;
      } else if (next.activeTierIndex > prev.activeTierIndex) {
        upgraded.push(`${next.covenant.name}(${next.thresholds[next.activeTierIndex]})`);
        score += next.covenant.kind === 'core' ? 35 : 22;
      } else if (
        next.effectiveCount > prev.effectiveCount &&
        next.missingForNext !== null &&
        next.missingForNext <= 1
      ) {
        helpsAlmost.push(next.covenant.name);
        score += 10;
      } else if (next.effectiveCount > prev.effectiveCount) {
        score += 3;
      }
    }

    result.set(op.name, {
      operatorName: op.name,
      newlyActivated,
      upgraded,
      helpsAlmost,
      breaksSolo,
      score,
    });
  }

  return result;
}
