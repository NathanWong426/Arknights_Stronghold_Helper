import { describe, expect, it } from 'vitest';
import { GAME_DATA, OPERATOR_MAP } from '../../data';
import type { BoardMember } from '../../types/game';
import {
  getFrontCell,
  nextFacingDirection,
  simulateAegirDevour,
} from '../aegirDevourEngine';

function mkPlaced(
  operatorName: string,
  col: number,
  row: number,
  dir?: BoardMember['dir'],
  equipment: string[] = [],
): BoardMember {
  return {
    operatorName,
    isElite: false,
    isStackingCore: false,
    isDamageCore: false,
    equipment,
    pos: { col, row },
    dir,
  };
}

const ACTIVATORS = new Set(GAME_DATA.jobChangeActivators);

describe('aegirDevourEngine 卫戍协议阿戈尔吃鱼规则校验', () => {
  it('四方向身前坐标计算与顺时针旋转顺序 (right -> down -> left -> up)', () => {
    expect(getFrontCell({ col: 3, row: 1 }, 'right')).toEqual({ col: 4, row: 1 });
    expect(getFrontCell({ col: 3, row: 1 }, 'down')).toEqual({ col: 3, row: 2 });
    expect(getFrontCell({ col: 3, row: 1 }, 'left')).toEqual({ col: 2, row: 1 });
    expect(getFrontCell({ col: 3, row: 1 }, 'up')).toEqual({ col: 3, row: 0 });

    let dir = nextFacingDirection(undefined);
    expect(dir).toBe('down');
    dir = nextFacingDirection(dir);
    expect(dir).toBe('left');
    dir = nextFacingDirection(dir);
    expect(dir).toBe('up');
    dir = nextFacingDirection(dir);
    expect(dir).toBe('right');
  });

  it('部署触发顺位严格遵循「从上到下 > 从左到右」(row 优先，其次 col)', () => {
    const board = [
      mkPlaced('浊心斯卡蒂', 0, 2, 'right'), // row 2, col 0 -> #3
      mkPlaced('歌蕾蒂娅', 5, 0, 'down'), // row 0, col 5 -> #2
      mkPlaced('乌尔比安', 2, 0, 'right'), // row 0, col 2 -> #1
      mkPlaced('深巡', 1, 2, 'left'), // row 2, col 1 -> #4
    ];

    const sim = simulateAegirDevour(
      board,
      OPERATOR_MAP,
      ACTIVATORS,
      GAME_DATA.jobChangeEquipment,
    );

    expect(sim.aegirOrder.map((e) => e.operatorName)).toEqual([
      '乌尔比安',
      '歌蕾蒂娅',
      '浊心斯卡蒂',
      '深巡',
    ]);
    expect(sim.aegirOrder.map((e) => e.priority)).toEqual([1, 2, 3, 4]);
  });

  it('一字长蛇阵串联吞噬：正确传导标记、累加基础攻与阻挡、同目标仅叠 1 次等阶层数', () => {
    const board = [
      mkPlaced('乌尔比安', 2, 0, 'right'), // #1
      mkPlaced('歌蕾蒂娅', 3, 0, 'right'), // #2
      mkPlaced('归溟幽灵鲨', 4, 0, 'right'), // #3
      mkPlaced('史尔特尔', 5, 0, 'left'), // 非阿戈尔食材 (T6)
    ];

    const sim = simulateAegirDevour(
      board,
      OPERATOR_MAP,
      ACTIVATORS,
      GAME_DATA.jobChangeEquipment,
    );

    // 全局触发顺序:
    // 乌尔比安: 歌蕾蒂娅(1) -> 归溟幽灵鲨(2) -> 史尔特尔(3)
    // 歌蕾蒂娅: 归溟幽灵鲨(4) -> 史尔特尔(5)
    // 归溟幽灵鲨: 史尔特尔(6)
    expect(sim.globalTriggers.map((t) => `${t.step}:${t.eaterName}->${t.targetName}`)).toEqual([
      '1:乌尔比安->歌蕾蒂娅',
      '2:乌尔比安->归溟幽灵鲨',
      '3:乌尔比安->史尔特尔',
      '4:歌蕾蒂娅->归溟幽灵鲨',
      '5:歌蕾蒂娅->史尔特尔',
      '6:归溟幽灵鲨->史尔特尔',
    ]);

    const ulpia = sim.aegirOrder[0];
    expect(ulpia.operatorName).toBe('乌尔比安');
    expect(ulpia.markedTargets.map((m) => [m.targetName, m.isChain])).toEqual([
      ['歌蕾蒂娅', false],
      ['归溟幽灵鲨', true],
      ['史尔特尔', true],
    ]);

    const expectedAtk =
      OPERATOR_MAP.get('歌蕾蒂娅')!.baseStats.atk +
      OPERATOR_MAP.get('归溟幽灵鲨')!.baseStats.atk +
      OPERATOR_MAP.get('史尔特尔')!.baseStats.atk;
    const expectedBlock =
      OPERATOR_MAP.get('歌蕾蒂娅')!.baseStats.blockCnt +
      OPERATOR_MAP.get('归溟幽灵鲨')!.baseStats.blockCnt +
      OPERATOR_MAP.get('史尔特尔')!.baseStats.blockCnt;
    expect(ulpia.gainedBaseAtk).toBe(expectedAtk);
    expect(ulpia.gainedBlockCnt).toBe(expectedBlock);

    // 歌蕾蒂娅(T5) + 归溟幽灵鲨(T4) + 史尔特尔(T6) = 15，同目标被多次标记仅计 1 次
    expect(sim.totalStackGain).toBe(5 + 4 + 6);
    expect(sim.targetStats.get('史尔特尔')?.totalMarks).toBe(3);
    expect(sim.targetStats.get('史尔特尔')?.totalDamage).toBe(15000);
  });

  it('面对面互指 (A → ← B)：先部署者成功吞噬，后部署者被防反咬规则阻止', () => {
    const board = [
      mkPlaced('乌尔比安', 2, 0, 'right'), // #1 朝右吃歌蕾蒂娅
      mkPlaced('歌蕾蒂娅', 3, 0, 'left'), // #2 朝左试图反咬乌尔比安
    ];

    const sim = simulateAegirDevour(
      board,
      OPERATOR_MAP,
      ACTIVATORS,
      GAME_DATA.jobChangeEquipment,
    );

    const [first, second] = sim.aegirOrder;
    expect(first.operatorName).toBe('乌尔比安');
    expect(first.markedTargets.map((m) => m.targetName)).toEqual(['歌蕾蒂娅']);

    expect(second.operatorName).toBe('歌蕾蒂娅');
    expect(second.markedTargets).toEqual([]);
    expect(second.blockedTargets).toEqual([
      {
        targetName: '乌尔比安',
        targetPos: { col: 2, row: 0 },
        reason: 'already_marked_by_target',
      },
    ]);

    const secondEdge = sim.directEdges.find((e) => e.eaterName === '歌蕾蒂娅');
    expect(secondEdge?.status).toBe('blocked');
    expect(secondEdge?.blockReason).toBe('already_marked_by_target');
  });

  it('四鱼闭环互指 (A→B→D→C→A)：自动在自身与已标记自身处终止，无死循环', () => {
    const board = [
      mkPlaced('乌尔比安', 2, 0, 'right'), // #1 (2,0) -> (3,0) 歌蕾蒂娅
      mkPlaced('歌蕾蒂娅', 3, 0, 'down'), // #2 (3,0) -> (3,1) 深巡
      mkPlaced('归溟幽灵鲨', 2, 1, 'up'), // #3 (2,1) -> (2,0) 乌尔比安
      mkPlaced('深巡', 3, 1, 'left'), // #4 (3,1) -> (2,1) 归溟幽灵鲨
    ];

    const sim = simulateAegirDevour(
      board,
      OPERATOR_MAP,
      ACTIVATORS,
      GAME_DATA.jobChangeEquipment,
    );

    expect(sim.aegirOrder[0].operatorName).toBe('乌尔比安');
    expect(sim.aegirOrder[0].markedTargets.map((m) => m.targetName)).toEqual([
      '歌蕾蒂娅',
      '深巡',
      '归溟幽灵鲨',
    ]);
    expect(sim.aegirOrder[0].blockedTargets.some((b) => b.reason === 'self')).toBe(true);

    // 其余环内阿戈尔均在尝试指向已被自身标记过的上游单位时停止
    expect(sim.aegirOrder[1].markedTargets.map((m) => m.targetName)).toEqual(['深巡', '归溟幽灵鲨']);
    expect(sim.aegirOrder[2].operatorName).toBe('归溟幽灵鲨');
    expect(sim.aegirOrder[2].markedTargets).toEqual([]);
    expect(sim.aegirOrder[3].operatorName).toBe('深巡');
    expect(sim.aegirOrder[3].markedTargets.map((m) => m.targetName)).toEqual(['归溟幽灵鲨']);
  });

  it('「变形同构体 + 阿戈尔重刃」转职阿戈尔同样参与吞噬顺位与吃鱼链', () => {
    const board = [
      mkPlaced('史尔特尔', 2, 0, 'right', ['变形同构体', '阿戈尔重刃']), // #1 转职阿戈尔
      mkPlaced('流明', 3, 0, 'left'), // T4 食材
    ];

    const sim = simulateAegirDevour(
      board,
      OPERATOR_MAP,
      ACTIVATORS,
      GAME_DATA.jobChangeEquipment,
    );

    expect(sim.aegirOrder).toHaveLength(1);
    expect(sim.aegirOrder[0].operatorName).toBe('史尔特尔');
    expect(sim.aegirOrder[0].isJobChanged).toBe(true);
    expect(sim.aegirOrder[0].markedTargets.map((m) => m.targetName)).toEqual(['流明']);
    expect(sim.totalStackGain).toBe(4);
  });
});
