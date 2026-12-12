import { describe, expect, it } from 'vitest';
import { GAME_DATA } from '../../data';
import { PRESET_LINEUPS } from '../../data/presets';
import {
  calculateCovenantStates,
  evaluateOperatorRecommendations,
} from '../covenantEngine';
import { decodeLineupShare, encodeLineupShare } from '../shareCodec';
import type { BenchMember, BoardMember } from '../../types/game';

function mkBoard(names: string[], opts?: Partial<Record<string, Partial<BoardMember>>>): BoardMember[] {
  return names.map((operatorName) => ({
    operatorName,
    isElite: false,
    isStackingCore: false,
    isDamageCore: false,
    equipment: [],
    ...(opts?.[operatorName] ?? {}),
  }));
}

function getCov(results: ReturnType<typeof calculateCovenantStates>, name: string) {
  const found = results.find((r) => r.covenant.name === name);
  if (!found) throw new Error(`Missing covenant ${name}`);
  return found;
}

describe('covenantEngine V3_1 规则校验', () => {
  it('核心盟约 3/6 激活，且“调和”为 2->3 和 5->6 但不为 0 人盟约加 1', () => {
    const board = mkBoard(['拜松', '诗怀雅', '折光', '车尔尼', '黑键', '卡涅利安', '艾雅法拉', '魔王']);
    const res = calculateCovenantStates(board, [], GAME_DATA);

    // 炎: 2 + 调和(+1) = 3 -> 1阶激活
    const yan = getCov(res, '炎');
    expect(yan.rawCount).toBe(2);
    expect(yan.harmonyBonus).toBe(1);
    expect(yan.effectiveCount).toBe(3);
    expect(yan.status).toBe('active');
    expect(yan.activeTierIndex).toBe(0);

    // 莱塔尼亚: 5 + 调和(+1) = 6 -> 满阶激活
    const leithanien = getCov(res, '莱塔尼亚');
    expect(leithanien.rawCount).toBe(5);
    expect(leithanien.effectiveCount).toBe(6);
    expect(leithanien.status).toBe('maxed');
    expect(leithanien.activeTierIndex).toBe(1);

    // 0人的核心盟约不因调和而变成1人
    const victoria = getCov(res, '维多利亚');
    expect(victoria.effectiveCount).toBe(0);
    expect(victoria.harmonyBonus).toBe(0);
    expect(victoria.status).toBe('inactive');
  });

  it('当“调和”被本局禁用时，不提供核心 +1 加成', () => {
    const board = mkBoard(['拜松', '诗怀雅', '魔王']);
    const res = calculateCovenantStates(board, [], GAME_DATA, ['调和']);
    expect(getCov(res, '调和').status).toBe('banned');
    expect(getCov(res, '炎').harmonyBonus).toBe(0);
    expect(getCov(res, '炎').effectiveCount).toBe(2);
    expect(getCov(res, '炎').status).toBe('almost');
  });

  it('“独行” 1 人激活，2 人立即失效 (overflow)', () => {
    const solo1 = calculateCovenantStates(mkBoard(['地灵']), [], GAME_DATA);
    expect(getCov(solo1, '独行').status).toBe('maxed');
    expect(getCov(solo1, '独行').activeTierIndex).toBe(0);

    const solo2 = calculateCovenantStates(mkBoard(['地灵', '水灯心']), [], GAME_DATA);
    expect(getCov(solo2, '独行').status).toBe('overflow');
    expect(getCov(solo2, '独行').activeTierIndex).toBe(-1);
  });

  it('“绝技”统计全队精锐干员数量（含 2 精锐 / 5 精锐）', () => {
    const board = mkBoard(['拜松', '诗怀雅', '风絮', '折光', '黑键'], {
      拜松: { isElite: true },
      风絮: { isElite: true },
    });
    const res2 = calculateCovenantStates(board, [], GAME_DATA);
    expect(getCov(res2, '绝技').effectiveCount).toBe(2);
    expect(getCov(res2, '绝技').status).toBe('active');
    expect(getCov(res2, '绝技').activeTierIndex).toBe(0);

    const board5 = mkBoard(['拜松', '诗怀雅', '风絮', '折光', '黑键'], {
      拜松: { isElite: true },
      诗怀雅: { isElite: true },
      风絮: { isElite: true },
      折光: { isElite: true },
      黑键: { isElite: true },
    });
    const res5 = calculateCovenantStates(board5, [], GAME_DATA);
    expect(getCov(res5, '绝技').effectiveCount).toBe(5);
    expect(getCov(res5, '绝技').status).toBe('maxed');
    expect(getCov(res5, '绝技').activeTierIndex).toBe(1);
  });

  it('“远见/奇迹/投资人”整备区可激活盟约，且同名不重复计数，非整备盟约不激活', () => {
    const board = mkBoard(['拜松']); // 仅1炎
    const bench: BenchMember[] = [
      { operatorName: '黍', isElite: false, equipment: [] }, // 炎+远见
      { operatorName: '渡桥', isElite: false, equipment: [] }, // 远见
      { operatorName: '折光', isElite: false, equipment: [] }, // 莱塔尼亚（不在整备生效清单）
    ];
    const res = calculateCovenantStates(board, bench, GAME_DATA);
    expect(getCov(res, '远见').benchCount).toBe(2);
    expect(getCov(res, '远见').status).toBe('maxed');
    // 黍在整备区不激活核心“炎”
    expect(getCov(res, '炎').effectiveCount).toBe(1);
    expect(getCov(res, '莱塔尼亚').effectiveCount).toBe(0);
  });

  it('“变形同构体 + 转职装备”正确赋予对应盟约，“暴躁铁皮”支持 4 槽装备', () => {
    const board = mkBoard(['拜松', '诗怀雅', '“暴躁铁皮”'], {
      '“暴躁铁皮”': {
        equipment: ['变形同构体', '炎国短刀', '精准狙击镜', '维式重锤'],
      },
    });
    const res = calculateCovenantStates(board, [], GAME_DATA);
    expect(getCov(res, '炎').effectiveCount).toBe(3);
    expect(getCov(res, '炎').status).toBe('active');
    expect(getCov(res, '精准').effectiveCount).toBe(1);
    expect(getCov(res, '维多利亚').effectiveCount).toBe(1);
  });

  it('补位推荐正确提示可新激活的盟约与破独行警告', () => {
    const board = mkBoard(['拜松', '诗怀雅', '地灵']);
    const recs = evaluateOperatorRecommendations(board, [], GAME_DATA);
    // 风絮为【炎】，加入后使炎达到3人激活
    expect(recs.get('风絮')?.newlyActivated).toContain('炎');
    // 水灯心为【独行】，加入后会破坏独行
    expect(recs.get('水灯心')?.breaksSolo).toBe(true);
  });

  it('预设阵容全部干员和装备存在于图鉴中，且分享码往返编解码无损', () => {
    const opNames = new Set(GAME_DATA.operators.map((o) => o.name));
    const eqNames = new Set(GAME_DATA.equipment.map((e) => e.name));
    for (const preset of PRESET_LINEUPS) {
      expect(preset.modeName).toBe('绝境模拟');
      for (const stage of preset.stages) {
        expect(stage.populationCap).toBe(8);
        expect(stage.name).not.toMatch(/\(\d+人\)/);
        for (const m of stage.boardMembers) {
          expect(opNames.has(m.operatorName)).toBe(true);
          for (const eq of m.equipment) {
            expect(eqNames.has(eq)).toBe(true);
          }
        }
        for (const b of stage.benchMembers) {
          expect(opNames.has(b.operatorName)).toBe(true);
        }
      }
      const code = encodeLineupShare(preset);
      const decoded = decodeLineupShare(code);
      expect(decoded.name).toBe(preset.name);
      expect(decoded.stages.length).toBe(preset.stages.length);
      expect(decoded.stages[0].boardMembers[0].operatorName).toBe(
        preset.stages[0].boardMembers[0].operatorName,
      );
    }
  });
});
