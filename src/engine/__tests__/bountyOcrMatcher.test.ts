import { describe, expect, it } from 'vitest';
import { loadAllBounties } from '../../data';
import { matchBountiesFromOcrText, normalizeOcrText } from '../bountyOcrMatcher';

describe('bountyOcrMatcher 截图 OCR 赏金敌人智能匹配', () => {
  it('normalizeOcrText 正确统一标点、空格与全半角字母', () => {
    expect(normalizeOcrText(' “萨科塔之眼” · 悬赏 Ａ２ ')).toBe('萨科塔之眼悬赏A2');
  });

  it('单人 3 赏金精确匹配且按出现顺序排列', async () => {
    const bounties = await loadAllBounties();
    const ocrSample = `
      悬赏决策
      法术大师A2·悬赏   大鲍勃·悬赏   “萨科塔之眼”·悬赏
      击败后获得2资金
    `;
    const matched = matchBountiesFromOcrText(ocrSample, bounties, 3);
    expect(matched.map((m) => m.enemy.name)).toEqual([
      '法术大师A2',
      '大鲍勃',
      '“萨科塔之眼”',
    ]);
    expect(matched.every((m) => m.matchType === 'exact')).toBe(true);
  });

  it('多人 6 赏金精确匹配并正确处理长短名包含与同名去重', async () => {
    const bounties = await loadAllBounties();
    const ocrSample = `
      深池暗影术师队长   泥岩巨像   鸭爵
      山海众头目   遮天面包机   元核孽生者
    `;
    const matched = matchBountiesFromOcrText(ocrSample, bounties, 6);
    expect(matched.length).toBe(6);
    expect(matched.map((m) => m.enemy.name)).toEqual([
      '深池暗影术师队长',
      '泥岩巨像',
      '鸭爵',
      '山海众头目',
      '遮天面包机',
      '元核孽生者',
    ]);
    // 确保匹配长名“深池暗影术师队长”不会误同时召回短名“深池暗影术师”
    expect(matched.some((m) => m.enemy.name === '深池暗影术师')).toBe(false);
    // 鸭爵应优先选用带悬赏卡的条目
    const duck = matched.find((m) => m.enemy.name === '鸭爵');
    expect(duck?.enemy.bountyCards.length).toBeGreaterThan(0);
  });

  it('容错模糊匹配可正确纠正 OCR 常见错字', async () => {
    const bounties = await loadAllBounties();
    const ocrTypos = `
      泥炭巨像·悬赏
      法术大帅A2
      遮天面色机
    `;
    const matched = matchBountiesFromOcrText(ocrTypos, bounties, 6);
    expect(matched.map((m) => m.enemy.name)).toEqual([
      '泥岩巨像',
      '法术大师A2',
      '遮天面包机',
    ]);
    expect(matched.every((m) => m.matchType === 'fuzzy')).toBe(true);
  });

  it('空文本或无关噪音返回空数组', async () => {
    const bounties = await loadAllBounties();
    expect(matchBountiesFromOcrText('   ', bounties, 6)).toEqual([]);
    expect(matchBountiesFromOcrText('无关杂乱文字12345', bounties, 6)).toEqual([]);
  });
});
