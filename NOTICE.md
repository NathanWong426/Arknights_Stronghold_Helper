# 数据来源与开源归属声明 (NOTICE)

本项目（**PRTS // 卫戍协议·规程 棋盘规划器**）为《明日方舟》非官方同人策略规划工具，无商业用途。

## PRTS 官方解包数据与开源参考归属

1. **PRTS.wiki (`https://torappu.prts.wiki` / `https://media.prts.wiki`)**
   - 通过 `scripts/sync_prts.py` 直接同步结构化 JSON 数据库至 `src/data/db/`，包含：`metadata.json`、`covenants.json`、`characters.json`（全量干员基础数据）、`operators.json`（卫戍协议参战干员）、`equipment.json`、`enemies.json`（全部可能出现的普通/精英/特训/赏金敌人与领袖 Boss 数据）及 `maps.json`。

2. **Moonfair/ASP_Assistant** (`https://github.com/Moonfair/ASP_Assistant`, Apache-2.0 / 官网 `https://aspa.moonfair.cn`)
   - 参考了盟约计算规则思路（调和核心加成、独行上限、绝技全队精锐人数统计、变形同构体 + 转职装备赋能、「暴躁铁皮」4 装备槽位）与 PRTS 卫戍表解析方式。

3. **LBEILC/StrongholdAssistant** (`https://github.com/LBEILC/StrongholdAssistant`, Apache-2.0)
   - 参考并保留了 26 个盟约多档详细数值公式文案与 10 张卫戍协议 12×5 战术地图布局及敌方行进路线。

3. **其他启发项目**
   - **bingyunhe/hongxue-stronghold-companion** (`https://github.com/bingyunhe/hongxue-stronghold-companion`, Apache-2.0)：多阶段构筑规划与受 Ban 位影响的阵容修补思路。
   - **66jiujiu99/weishu-tool** (`https://github.com/66jiujiu99/weishu-tool`)：轻量级纯静态 Web 图鉴与盟约联动筛选交互启发。
   - **sganggs/Stronghold-Protocol** (`https://github.com/sganggs/Stronghold-Protocol`, GPL-3.0)：同人复刻项目对比参考（未引用代码）。

4. **游戏知识产权声明**
   - 《明日方舟》(Arknights) 及其「卫戍协议」模式中的角色、立绘头像、盟约图标、装备名称及玩法数值版权归 **上海鹰角网络科技有限公司 (Hypergryph)** 所有，底层静态解包索引参考 PRTS Wiki (`https://prts.wiki`)。
