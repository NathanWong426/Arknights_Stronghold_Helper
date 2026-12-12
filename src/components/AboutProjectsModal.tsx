import { ExternalLink, X } from 'lucide-react';

interface AboutProjectsModalProps {
  open: boolean;
  onClose: () => void;
}

const REFERENCE_PROJECTS = [
  {
    name: 'Moonfair/ASP_Assistant',
    url: 'https://github.com/Moonfair/ASP_Assistant',
    extraUrl: 'https://aspa.moonfair.cn',
    extraLabel: '在线作业站',
    pros: '拥有精准的 PRTS 解包 V3_1 规程全量数据，盟约激活计算逻辑极其严谨（调和+1、独行限1、绝技按精锐人数、变形同构体+转职装备、暴躁铁皮4槽）。',
    cons: '桌面端为主、强绑定 Windows 侧栏与 OCR；网页作业站偏 1~30 人文本表单堆砌，缺乏云顶之弈规划器那种即点即上场、实时补位推荐的爽快探索体验。',
  },
  {
    name: 'LBEILC/StrongholdAssistant',
    url: 'https://github.com/LBEILC/StrongholdAssistant',
    pros: '明日方舟工业终端 UI 质感出色，整理了完整的 26 个盟约多档数值公式、真实 12×5 卫戍战场地图网格与敌方路线、开局 Ban 位参考。',
    cons: '桌面客户端依赖 ONNX 模型与大量图像模板，安装包与运行依赖较重，仅限 Windows PC 端，不方便纯局外轻量排阵。',
  },
  {
    name: 'bingyunhe/hongxue-stronghold-companion',
    url: 'https://github.com/bingyunhe/hongxue-stronghold-companion',
    pros: '在 ASP_Assistant 基础上提出“多阶段规划”、“目标盟约筛选”以及“受本局 Ban 位影响后的阵容修补”等非常贴近实战的想法。',
    cons: '同样局限于 Windows 客户端与模拟器/ADB 联动，无法直接作为浏览器免安装规划器使用。',
  },
  {
    name: '66jiujiu99/weishu-tool',
    url: 'https://github.com/66jiujiu99/weishu-tool',
    extraUrl: 'https://66jiujiu99.github.io/weishu-tool/',
    extraLabel: '在线网页版',
    pros: '纯静态 HTML 网页、免安装零门槛、点击盟约查看干员的直觉交互非常友好。',
    cons: '仅停留在早期赛季的静态资料查询图鉴，没有“棋盘上场编队”状态，无法实时计算混搭阵容激活了哪些盟约，也不含规程 V3_1 特殊规则。',
  },
  {
    name: 'sganggs/Stronghold-Protocol',
    url: 'https://github.com/sganggs/Stronghold-Protocol',
    pros: '浏览器端完整同人复刻卫戍协议玩法，视觉与战场交互还原度极高。',
    cons: '定位是完整自走棋游戏而非“规划器”——想验证后期成型阵容需要从第一回合开始打完全局，缺少秒级排阵试错能力。',
  },
];

export function AboutProjectsModal({ open, onClose }: AboutProjectsModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex max-h-[85vh] w-full max-w-3xl flex-col rounded-lg border border-slate-700 bg-[#0e131d] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
          <div>
            <h3 className="text-sm font-bold text-slate-100">
              开源项目对比（取其精华，去其糟粕）与规程规则说明
            </h3>
            <p className="text-xs text-slate-400">
              结合云顶之弈内建小队规划器交互 + 卫戍协议·规程 (V3_1) 真实规则引擎
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto p-4 text-xs leading-relaxed text-slate-300">
          <div className="rounded border border-sky-500/30 bg-sky-500/10 p-3 text-slate-200">
            <div className="font-bold text-sky-300">本规划器如何“取其精华，去其糟粕”</div>
            <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-300">
              <li>
                <strong>零安装纯 Web + TFT 即点即配</strong>：吸收 <code className="text-sky-300">weishu-tool</code> 的轻量无门槛，升级为像云顶之弈内建规划器一样<strong>点击上下场、差 1 人自动脉冲提醒、仅看可补齐盟约筛选</strong>的流畅交互。
              </li>
              <li>
                <strong>100% 精准的规程 V3_1 计算引擎</strong>：吸纳 <code className="text-sky-300">ASP_Assistant</code> 的核心规则引擎（调和+1、独行仅限1人、绝技按场上精锐数、远见/奇迹/投资人整备区激活、变形同构体+转职装备、「暴躁铁皮」4 装备槽）。
              </li>
              <li>
                <strong>PRTS.wiki 官方解包直连 JSON 数据库</strong>：通过 <code className="text-sky-300">scripts/sync_prts.py</code> 直接从 <code className="text-sky-300">torappu.prts.wiki</code> 同步全量干员基础数据、卫戍参战干员、盟约规则、装备与全部可能出现的敌人/领袖数据到 <code className="text-sky-300">src/data/db/*.json</code>，更新赛季后自动保持一致性。
              </li>
              <li>
                <strong>真实 12×5 战术棋盘与多阶段规划</strong>：吸收 <code className="text-sky-300">StrongholdAssistant</code> 的工业暗色 UI、26 盟约完整效果及 10 张地图敌方路线，并结合 <code className="text-sky-300">鸿雪卫戍助手</code> 的多阶段构筑与本局 Ban 位修补思路。
              </li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <h4 className="font-bold text-slate-200">现有开源项目链接与对比</h4>
            {REFERENCE_PROJECTS.map((proj) => (
              <div
                key={proj.name}
                className="rounded border border-slate-800 bg-[#131926] p-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <a
                    href={proj.url}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1 font-bold text-sky-300 hover:underline"
                  >
                    <span>{proj.name}</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                  {proj.extraUrl && (
                    <a
                      href={proj.extraUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-1 text-[11px] text-amber-300 hover:underline"
                    >
                      <span>{proj.extraLabel}</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
                <p className="mt-1.5 text-emerald-300/90">
                  <strong>精华：</strong>
                  {proj.pros}
                </p>
                <p className="mt-1 text-slate-400">
                  <strong>不足：</strong>
                  {proj.cons}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
