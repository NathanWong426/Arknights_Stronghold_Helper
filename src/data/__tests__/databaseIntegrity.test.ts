import { describe, expect, it } from 'vitest';
import {
  COVENANT_MAP,
  DB_METADATA,
  EQUIPMENT_MAP,
  GAME_DATA,
  OPERATOR_MAP,
  STATUS_EFFECTS,
  loadAllBounties,
  loadAllCharacters,
  loadAllEnemies,
} from '../index';

describe('PRTS 结构化 JSON 数据库完整性校验', () => {
  it('metadata.json 包含有效 PRTS 数据版本与来源哈希校验', () => {
    expect(DB_METADATA.schemaVersion).toBe('2.0.0');
    expect(DB_METADATA.prtsDataVersion).toContain('Stream://');
    expect(DB_METADATA.sources.length).toBeGreaterThanOrEqual(5);
    for (const src of DB_METADATA.sources) {
      expect(src.url).toContain('torappu.prts.wiki');
      expect(src.sha256).toMatch(/^[0-9a-f]{64}$/);
    }
  });

  it('covenants.json 包含 10 核心 + 16 附加盟约且门槛参数完整', () => {
    expect(GAME_DATA.coreCovenants.length).toBe(10);
    expect(GAME_DATA.additionalCovenants.length).toBe(16);
    expect(GAME_DATA.covenants.length).toBe(26);
    for (const cov of GAME_DATA.covenants) {
      expect(cov.thresholds.length).toBeGreaterThanOrEqual(1);
      expect(cov.effects.length).toBeGreaterThanOrEqual(1);
      expect(cov.icon).toMatch(/^\.\/assets\/covenants\/.+\.png$/);
    }
    expect(COVENANT_MAP.get('远见')?.benchActive).toBe(true);
    expect(COVENANT_MAP.get('奇迹')?.benchActive).toBe(true);
    expect(COVENANT_MAP.get('投资人')?.benchActive).toBe(true);
    expect(COVENANT_MAP.get('独行')?.maximumCount).toBe(1);
    expect(COVENANT_MAP.get('绝技')?.requiresElite).toBe(true);
    expect(COVENANT_MAP.get('绝技')?.thresholds).toEqual([2, 5]);
  });

  it('characters.json 完整收录全部干员基础数据与面板', async () => {
    const chars = await loadAllCharacters();
    expect(chars.length).toBeGreaterThanOrEqual(400);
    expect(chars.length).toBe(DB_METADATA.counts.characters);

    const charIds = new Set(chars.map((c) => c.charId));
    for (const c of chars) {
      expect(c.charId.startsWith('char_')).toBe(true);
      expect(c.rarity).toBeGreaterThanOrEqual(1);
      expect(c.rarity).toBeLessThanOrEqual(6);
      expect(c.baseStats.maxHp).toBeGreaterThan(0);
      expect(c.professionZh.length).toBeGreaterThan(0);
    }

    // 校验所有卫戍协议干员外键均能关联到基础角色库
    for (const op of GAME_DATA.operators) {
      expect(charIds.has(op.charId)).toBe(true);
      expect(op.baseStats.maxHp).toBeGreaterThan(0);
      for (const cn of [...op.coreCovenants, ...op.additionalCovenants]) {
        expect(COVENANT_MAP.has(cn)).toBe(true);
      }
    }
  });

  it('operators.json 严格仅包含本期《卫戍协议·规程》143 名干员且无往期自选协防', () => {
    expect(GAME_DATA.operators.length).toBe(143);
    expect(GAME_DATA.operators.length).toBe(DB_METADATA.counts.operators);
    expect(DB_METADATA.counts.regularOperators).toBe(143);
    expect(DB_METADATA.counts.selfSelectedOperators).toBe(0);

    for (const op of GAME_DATA.operators) {
      expect(op.selfSelected).toBe(false);
      expect(op.tier).toBeGreaterThanOrEqual(1);
      expect(op.tier).toBeLessThanOrEqual(6);
    }

    // 10 个核心盟约严格各自包含 10 名本期干员
    for (const covName of GAME_DATA.coreCovenants) {
      const count = GAME_DATA.operators.filter((op) =>
        op.coreCovenants.includes(covName),
      ).length;
      expect(count).toBe(10);
    }

    // 往期自选协防及非当期列表干员不应出现
    for (const removed of [
      '令',
      '银灰',
      '陈',
      '煌',
      '重岳',
      '维什戴尔',
      '丰川祥子',
      '预备干员-医疗',
      'Touch',
    ]) {
      expect(OPERATOR_MAP.has(removed)).toBe(false);
    }

    // 当期卫戍协议·规程干员及策略隐藏干员应完整保留
    for (const current of [
      '凛御银灰',
      '圣聆初雪',
      '烛煌',
      '克莱门莎',
      '塔露拉',
      '盟约·辅助干员',
      '“暴躁铁皮”',
    ]) {
      expect(OPERATOR_MAP.has(current)).toBe(true);
    }
  });

  it('equipment.json 包含变形同构体与全部转职装备映射', () => {
    expect(GAME_DATA.equipment.length).toBeGreaterThanOrEqual(60);
    expect(GAME_DATA.jobChangeActivators).toContain('变形同构体');
    const activator = EQUIPMENT_MAP.get('变形同构体');
    expect(activator?.canGiveBond).toBe(true);
    for (const [eqName, covName] of Object.entries(GAME_DATA.jobChangeEquipment)) {
      expect(EQUIPMENT_MAP.has(eqName)).toBe(true);
      expect(COVENANT_MAP.has(covName)).toBe(true);
    }
  });

  it('enemies.json 收录全部可能出现的敌人、特训敌人与 16 名领袖 Boss', async () => {
    const enemies = await loadAllEnemies();
    expect(enemies.length).toBeGreaterThanOrEqual(250);
    expect(enemies.length).toBe(DB_METADATA.counts.enemies);

    const bosses = enemies.filter((e) => e.isBoss);
    expect(bosses.length).toBeGreaterThanOrEqual(16);
    for (const boss of bosses) {
      expect(Object.keys(boss.bossBloodByMode).length).toBeGreaterThan(0);
      expect(boss.stats.maxHp).toBeGreaterThan(0);
    }

    for (const enemy of enemies) {
      expect(enemy.description).not.toMatch(/<[$@][^>]+>/);
      for (const ab of enemy.abilities) {
        expect(ab.text).not.toMatch(/<[$@][^>]+>/);
      }
    }

    const specials = enemies.filter((e) => e.roles.includes('special'));
    expect(specials.length).toBeGreaterThanOrEqual(80);
  });

  it('statusEffects.json 收录 22 种异常状态且卫戍协同外键全部合法', () => {
    expect(STATUS_EFFECTS.length).toBeGreaterThanOrEqual(20);
    const byId = new Map(STATUS_EFFECTS.map((s) => [s.id, s]));

    for (const s of STATUS_EFFECTS) {
      expect(s.description.length).toBeGreaterThan(0);
      expect(s.description).not.toMatch(/<[$@][^>]+>/);
      for (const sc of s.synergyCovenants) {
        expect(COVENANT_MAP.has(sc.covenantName)).toBe(true);
      }
      for (const se of s.synergyEquipment) {
        expect(EQUIPMENT_MAP.has(se.equipmentName)).toBe(true);
      }
      for (const so of s.synergyOperators) {
        expect(OPERATOR_MAP.has(so.operatorName)).toBe(true);
      }
    }

    expect(byId.get('stun')?.aliases).toContain('眩晕');
    expect(byId.get('stun')?.synergyEquipment.some((e) => e.equipmentName === '驱逐者警棍')).toBe(true);
    expect(byId.get('frozen')?.synergyCovenants.some((c) => c.covenantName === '谢拉格')).toBe(true);
    expect(byId.get('fear')?.synergyOperators.some((o) => o.operatorName === '妮芙')).toBe(true);
    expect(byId.get('root')?.synergyCovenants.some((c) => c.covenantName === '萨尔贡')).toBe(true);
  });

  it('bounties.json 完整收录全部赏金敌人、悬赏卡与数值面板', async () => {
    const bounties = await loadAllBounties();
    expect(bounties.length).toBeGreaterThanOrEqual(117);
    expect(bounties.length).toBe(DB_METADATA.counts.bounties);

    const totalCards = bounties.reduce((acc, b) => acc + b.bountyCards.length, 0);
    expect(totalCards).toBeGreaterThanOrEqual(130);

    for (const b of bounties) {
      expect(b.stats.maxHp).toBeGreaterThan(0);
      expect(b.maxCoin).toBeGreaterThanOrEqual(0);
      expect(b.description).not.toMatch(/<[$@][^>]+>/);
      for (const c of b.bountyCards) {
        expect(c.desc).not.toMatch(/<[$@][^>]+>/);
        expect(c.rewardCoin).toBeGreaterThanOrEqual(0);
      }
    }
  });
});
