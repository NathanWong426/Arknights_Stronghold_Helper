import type { SavedLineup } from '../types/game';

export const PRESET_LINEUPS: SavedLineup[] = [
  {
    id: 'preset-yan-precision',
    name: '炎·精准调和流（双6炎核心）',
    author: 'PRTS 战术库',
    description:
      '利用「魔王」的调和(+1核心)配合5名【炎】干员达成6炎与3精准，烛煌/夕/蕾缪安主C，黍在整备区即可协同触发远见经济与减费。',
    modeName: '绝境模拟',
    bannedCovenants: [],
    updatedAt: '2026-11-24',
    stages: [
      {
        id: 'stage-mid',
        name: '中期过渡',
        populationCap: 8,
        mapId: 'm01',
        boardMembers: [
          { operatorName: '拜松', isElite: false, isStackingCore: false, isDamageCore: false, equipment: [], pos: { col: 3, row: 1 } },
          { operatorName: '诗怀雅', isElite: false, isStackingCore: true, isDamageCore: false, equipment: [], pos: { col: 3, row: 2 } },
          { operatorName: '风絮', isElite: true, isStackingCore: true, isDamageCore: false, equipment: [], pos: { col: 4, row: 1 } },
          { operatorName: '余', isElite: true, isStackingCore: false, isDamageCore: false, equipment: [], pos: { col: 2, row: 1 } },
          { operatorName: '空弦', isElite: false, isStackingCore: false, isDamageCore: true, equipment: [], pos: { col: 2, row: 0 } },
          { operatorName: '旅骨', isElite: false, isStackingCore: false, isDamageCore: false, equipment: [], pos: { col: 4, row: 2 } },
          { operatorName: '盟约·辅助干员', isElite: false, isStackingCore: false, isDamageCore: false, equipment: [], pos: { col: 3, row: 0 } },
        ],
        benchMembers: [
          { operatorName: '渡桥', isElite: false, equipment: [] },
        ],
      },
      {
        id: 'stage-final',
        name: '最终阵容',
        populationCap: 8,
        mapId: 'm01',
        boardMembers: [
          { operatorName: '烛煌', isElite: true, isStackingCore: false, isDamageCore: true, equipment: ['炎国短刀'], pos: { col: 5, row: 2 } },
          { operatorName: '夕', isElite: true, isStackingCore: false, isDamageCore: true, equipment: [], pos: { col: 3, row: 0 } },
          { operatorName: '余', isElite: true, isStackingCore: true, isDamageCore: false, equipment: [], pos: { col: 4, row: 2 } },
          { operatorName: '风絮', isElite: true, isStackingCore: true, isDamageCore: false, equipment: [], pos: { col: 4, row: 1 } },
          { operatorName: '老鲤', isElite: false, isStackingCore: true, isDamageCore: false, equipment: [], pos: { col: 5, row: 1 } },
          { operatorName: '魔王', isElite: true, isStackingCore: false, isDamageCore: false, equipment: ['变形同构体', '精准狙击镜'], pos: { col: 3, row: 1 } },
          { operatorName: '蕾缪安', isElite: true, isStackingCore: false, isDamageCore: true, equipment: [], pos: { col: 2, row: 0 } },
          { operatorName: '空弦', isElite: false, isStackingCore: false, isDamageCore: false, equipment: [], pos: { col: 2, row: 1 } },
        ],
        benchMembers: [
          { operatorName: '黍', isElite: false, equipment: [] },
          { operatorName: '锡人', isElite: false, equipment: [] },
        ],
      },
    ],
  },
  {
    id: 'preset-leithanien-arcane',
    name: '莱塔尼亚·奥术聚合音律',
    author: 'PRTS 战术库',
    description:
      '6莱塔尼亚配合3奥术+2聚合+5精锐绝技，高频率击倒敌人召唤乐部，纯烬艾雅法拉与黑键快速拉满层数。',
    modeName: '绝境模拟',
    bannedCovenants: [],
    updatedAt: '2026-11-24',
    stages: [
      {
        id: 'stage-final',
        name: '最终阵容',
        populationCap: 8,
        mapId: 'm10',
        boardMembers: [
          { operatorName: '黑键', isElite: true, isStackingCore: true, isDamageCore: true, equipment: [] },
          { operatorName: '艾雅法拉', isElite: true, isStackingCore: false, isDamageCore: true, equipment: [] },
          { operatorName: '纯烬艾雅法拉', isElite: true, isStackingCore: true, isDamageCore: false, equipment: [] },
          { operatorName: '薇薇安娜', isElite: true, isStackingCore: false, isDamageCore: true, equipment: [] },
          { operatorName: '锏', isElite: true, isStackingCore: false, isDamageCore: true, equipment: [] },
          { operatorName: '车尔尼', isElite: false, isStackingCore: true, isDamageCore: false, equipment: [] },
          { operatorName: '逻各斯', isElite: true, isStackingCore: false, isDamageCore: true, equipment: [] },
          { operatorName: '流明', isElite: false, isStackingCore: false, isDamageCore: false, equipment: [] },
        ],
        benchMembers: [
          { operatorName: '寒檀', isElite: false, equipment: [] },
        ],
      },
    ],
  },
  {
    id: 'preset-victoria-hammer',
    name: '维多利亚·重锤叠装流',
    author: 'PRTS 战术库',
    description:
      '以维多利亚6核心与「“暴躁铁皮”」4装备槽为核心输出机制，配合变形同构体将协防强力干员转为维多利亚吃满维式重锤倍率。',
    modeName: '绝境模拟',
    bannedCovenants: [],
    updatedAt: '2026-11-24',
    stages: [
      {
        id: 'stage-final',
        name: '最终阵容',
        populationCap: 8,
        mapId: 'm01',
        boardMembers: [
          { operatorName: '酒神', isElite: true, isStackingCore: false, isDamageCore: true, equipment: ['终极维式重锤', '维式重锤'] },
          { operatorName: '维娜·维多利亚', isElite: true, isStackingCore: false, isDamageCore: true, equipment: ['灼燃维式重锤'] },
          { operatorName: '涤火杰西卡', isElite: true, isStackingCore: true, isDamageCore: false, equipment: ['坚固维式重锤'] },
          { operatorName: '白铁', isElite: true, isStackingCore: true, isDamageCore: false, equipment: ['加速维式重锤'] },
          { operatorName: '哈洛德', isElite: false, isStackingCore: false, isDamageCore: false, equipment: [] },
          { operatorName: '凯瑟琳', isElite: false, isStackingCore: false, isDamageCore: false, equipment: [] },
          { operatorName: '“暴躁铁皮”', isElite: true, isStackingCore: false, isDamageCore: true, equipment: ['变形同构体', '维式重锤', '战栗维式重锤', '电流维式重锤'] },
          { operatorName: '初雪', isElite: false, isStackingCore: false, isDamageCore: false, equipment: [] },
        ],
        benchMembers: [
          { operatorName: '渡桥', isElite: false, equipment: [] },
        ],
      },
    ],
  },
  {
    id: 'preset-kjerag-freeze',
    name: '谢拉格·不融冰控制流',
    author: 'PRTS 战术库',
    description:
      '6谢拉格召唤雪山巨人，搭配灵知/圣聆初雪/凛御银灰持续冻结与奥术减抗，配合魔王调和补齐双核心。',
    modeName: '绝境模拟',
    bannedCovenants: [],
    updatedAt: '2026-11-24',
    stages: [
      {
        id: 'stage-final',
        name: '最终阵容',
        populationCap: 8,
        mapId: 'm01',
        boardMembers: [
          { operatorName: '凛御银灰', isElite: true, isStackingCore: true, isDamageCore: true, equipment: [] },
          { operatorName: '圣聆初雪', isElite: true, isStackingCore: false, isDamageCore: true, equipment: [] },
          { operatorName: '灵知', isElite: true, isStackingCore: true, isDamageCore: false, equipment: [] },
          { operatorName: '锏', isElite: true, isStackingCore: false, isDamageCore: true, equipment: [] },
          { operatorName: '耶拉', isElite: false, isStackingCore: true, isDamageCore: false, equipment: [] },
          { operatorName: '极光', isElite: false, isStackingCore: false, isDamageCore: false, equipment: [] },
          { operatorName: '魔王', isElite: true, isStackingCore: false, isDamageCore: false, equipment: ['变形同构体', '奥术法阵'] },
          { operatorName: '艾雅法拉', isElite: true, isStackingCore: false, isDamageCore: false, equipment: [] },
        ],
        benchMembers: [
          { operatorName: '复奏', isElite: false, equipment: [] },
        ],
      },
    ],
  },
  {
    id: 'preset-aegir-devour',
    name: '阿戈尔·调和吞噬不屈流',
    author: 'PRTS 战术库',
    description:
      '6阿戈尔吞噬身前一格干员叠层且前3名可复活，搭配不屈快速再部署充能，适合高难站场抗压。',
    modeName: '绝境模拟',
    bannedCovenants: [],
    updatedAt: '2026-11-24',
    stages: [
      {
        id: 'stage-final',
        name: '最终阵容',
        populationCap: 8,
        mapId: 'm01',
        boardMembers: [
          { operatorName: '乌尔比安', isElite: true, isStackingCore: false, isDamageCore: true, equipment: ['阿戈尔重刃'], pos: { col: 2, row: 0 }, dir: 'right' },
          { operatorName: '歌蕾蒂娅', isElite: true, isStackingCore: true, isDamageCore: false, equipment: [], pos: { col: 3, row: 0 }, dir: 'right' },
          { operatorName: '归溟幽灵鲨', isElite: true, isStackingCore: true, isDamageCore: true, equipment: [], pos: { col: 4, row: 0 }, dir: 'right' },
          { operatorName: '史尔特尔', isElite: true, isStackingCore: false, isDamageCore: true, equipment: [], pos: { col: 5, row: 0 }, dir: 'left' },
          { operatorName: '深巡', isElite: false, isStackingCore: false, isDamageCore: false, equipment: [], pos: { col: 3, row: 1 }, dir: 'right' },
          { operatorName: '浊心斯卡蒂', isElite: true, isStackingCore: false, isDamageCore: false, equipment: [], pos: { col: 4, row: 1 }, dir: 'right' },
          { operatorName: '流明', isElite: false, isStackingCore: false, isDamageCore: false, equipment: [], pos: { col: 5, row: 1 }, dir: 'left' },
          { operatorName: '魔王', isElite: true, isStackingCore: false, isDamageCore: false, equipment: ['变形同构体', '不屈弹射器'], pos: { col: 4, row: 2 }, dir: 'right' },
        ],
        benchMembers: [],
      },
    ],
  },
];
