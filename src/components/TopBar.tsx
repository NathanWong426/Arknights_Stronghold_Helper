import {
  Ban,
  BookOpen,
  Coins,
  Copy,
  Database,
  FolderHeart,
  Info,
  LayoutGrid,
  Moon,
  Plus,
  Share2,
  Sparkles,
  Sun,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import type { LineupStage, SavedLineup } from '../types/game';
import type { UiTheme } from '../App';

export type ActivePage = 'planner' | 'status-effects' | 'bounties';

interface TopBarProps {
  theme: UiTheme;
  onChangeTheme: (theme: UiTheme) => void;
  activePage: ActivePage;
  onChangePage: (page: ActivePage) => void;
  seasonLabel: string;
  modeName: string;
  modeOptions: string[];
  onChangeMode: (mode: string) => void;
  bannedCount: number;
  onOpenBanModal: () => void;
  stages: LineupStage[];
  activeStageId: string;
  onSelectStage: (id: string) => void;
  onAddStage: () => void;
  onDuplicateStage: (id: string) => void;
  onRenameStage: (id: string, name: string) => void;
  onDeleteStage: (id: string) => void;
  lineupName: string;
  onChangeLineupName: (name: string) => void;
  presets: SavedLineup[];
  onLoadPreset: (preset: SavedLineup) => void;
  onOpenMyLineups: () => void;
  onOpenShare: () => void;
  onOpenDatabase: () => void;
  onOpenAbout: () => void;
  onClearStage: () => void;
}

export function TopBar({
  theme,
  onChangeTheme,
  activePage,
  onChangePage,
  seasonLabel,
  modeName,
  modeOptions,
  onChangeMode,
  bannedCount,
  onOpenBanModal,
  stages,
  activeStageId,
  onSelectStage,
  onAddStage,
  onDuplicateStage,
  onRenameStage,
  onDeleteStage,
  lineupName,
  onChangeLineupName,
  presets,
  onLoadPreset,
  onOpenMyLineups,
  onOpenShare,
  onOpenDatabase,
  onOpenAbout,
  onClearStage,
}: TopBarProps) {
  return (
    <header className="border-b border-slate-800/90 bg-[#0d111a]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1680px] flex-wrap items-center justify-between gap-3 px-4 py-2.5">
        {/* 左侧品牌标题 + 一级页面导航 */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded border border-sky-500/40 bg-sky-500/10 text-sky-400 shadow-[0_0_16px_rgba(56,189,248,0.18)]">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-bold tracking-wide text-slate-100">
                PRTS // 卫戍协议·规程 棋盘规划器
              </h1>
              <span className="rounded border border-amber-500/40 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-amber-300">
                {seasonLabel}
              </span>
            </div>
            <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-400">
              <span>当前规划：</span>
              <input
                type="text"
                value={lineupName}
                onChange={(e) => onChangeLineupName(e.target.value)}
                aria-label="阵容名称"
                maxLength={50}
                className="w-44 rounded border border-slate-700/70 bg-slate-900/80 px-2 py-0.5 text-xs text-slate-200 outline-none transition focus:border-sky-400 sm:w-56"
                placeholder="输入自定义阵容名称..."
              />
            </div>
          </div>

          <div className="flex items-center rounded-md border border-slate-700/80 bg-slate-950 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => onChangePage('planner')}
              className={`flex items-center gap-1.5 rounded px-2.5 py-1.5 font-semibold transition cursor-pointer ${
                activePage === 'planner'
                  ? 'bg-sky-500/20 text-sky-200 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span>棋盘规划器</span>
            </button>
            <button
              type="button"
              onClick={() => onChangePage('status-effects')}
              className={`flex items-center gap-1.5 rounded px-2.5 py-1.5 font-semibold transition cursor-pointer ${
                activePage === 'status-effects'
                  ? 'bg-amber-500/20 text-amber-200 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Zap className="h-3.5 w-3.5 text-amber-400" />
              <span>异常效果说明</span>
            </button>
            <button
              type="button"
              onClick={() => onChangePage('bounties')}
              className={`flex items-center gap-1.5 rounded px-2.5 py-1.5 font-semibold transition cursor-pointer ${
                activePage === 'bounties'
                  ? 'bg-amber-400/20 text-amber-200 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Coins className="h-3.5 w-3.5 text-amber-400" />
              <span>赏金敌人</span>
            </button>
          </div>
        </div>

        {/* 右侧控制栏 */}
        <div className="flex flex-wrap items-center gap-2">
          {/* 模式切换 */}
          <label className="flex items-center gap-1.5 rounded border border-slate-700/80 bg-slate-900/90 px-2.5 py-1 text-xs text-slate-300">
            <span className="text-slate-400">模拟模式</span>
            <select
              value={modeName}
              onChange={(e) => onChangeMode(e.target.value)}
              className="bg-transparent font-medium text-sky-300 outline-none cursor-pointer"
            >
              {modeOptions.map((m) => (
                <option key={m} value={m} className="bg-slate-900 text-slate-200">
                  {m}
                </option>
              ))}
            </select>
          </label>

          {/* 本局 Ban 位 */}
          <button
            type="button"
            onClick={onOpenBanModal}
            className={`flex items-center gap-1.5 rounded border px-2.5 py-1.5 text-xs font-medium transition cursor-pointer ${
              bannedCount > 0
                ? 'border-rose-500/60 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25'
                : 'border-slate-700/80 bg-slate-900/90 text-slate-300 hover:border-slate-600 hover:text-white'
            }`}
          >
            <Ban className="h-3.5 w-3.5" />
            <span>本局 Ban 位</span>
            {bannedCount > 0 && (
              <span className="rounded-full bg-rose-500 px-1.5 text-[10px] font-bold text-white">
                {bannedCount}
              </span>
            )}
          </button>

          {/* 热门预设下拉 */}
          <div className="relative flex items-center rounded border border-slate-700/80 bg-slate-900/90 px-2.5 py-1 text-xs text-slate-300">
            <BookOpen className="mr-1.5 h-3.5 w-3.5 text-amber-400" />
            <select
              value=""
              aria-label="加载预设阵容"
              onChange={(e) => {
                const found = presets.find((p) => p.id === e.target.value);
                if (found) onLoadPreset(found);
              }}
              className="bg-transparent font-medium text-slate-200 outline-none cursor-pointer"
            >
              <option value="" disabled className="bg-slate-900 text-slate-400">
                热门预设 ({presets.length})
              </option>
              {presets.map((p) => (
                <option key={p.id} value={p.id} className="bg-slate-900 text-slate-200">
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={onOpenMyLineups}
            className="flex items-center gap-1.5 rounded border border-slate-700/80 bg-slate-900/90 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-sky-500/60 hover:text-sky-300 cursor-pointer"
          >
            <FolderHeart className="h-3.5 w-3.5 text-sky-400" />
            <span>我的阵容</span>
          </button>

          <button
            type="button"
            onClick={onOpenShare}
            className="flex items-center gap-1.5 rounded border border-sky-500/40 bg-sky-500/15 px-2.5 py-1.5 text-xs font-medium text-sky-200 transition hover:bg-sky-500/25 cursor-pointer"
          >
            <Share2 className="h-3.5 w-3.5" />
            <span>分享/导入</span>
          </button>

          <button
            type="button"
            onClick={onClearStage}
            title="清空当前阶段棋盘与整备区"
            className="flex items-center gap-1 rounded border border-slate-700/80 bg-slate-900/90 px-2.5 py-1.5 text-xs font-medium text-slate-400 transition hover:border-rose-500/50 hover:text-rose-300 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>清空</span>
          </button>

          <button
            type="button"
            onClick={onOpenDatabase}
            title="浏览从 PRTS.wiki 同步的敌人数据、全量干员基础数据与更新校验"
            className="flex items-center gap-1 rounded border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1.5 text-xs font-medium text-emerald-200 transition hover:bg-emerald-500/25 cursor-pointer"
          >
            <Database className="h-3.5 w-3.5 text-emerald-400" />
            <span>敌人数据</span>
          </button>

          <button
            type="button"
            onClick={onOpenAbout}
            title="开源项目对比与规则说明"
            className="flex items-center gap-1 rounded border border-slate-700/80 bg-slate-900/90 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:border-amber-500/50 hover:text-amber-300 cursor-pointer"
          >
            <Info className="h-3.5 w-3.5 text-amber-400" />
            <span className="hidden sm:inline">项目对比/说明</span>
          </button>

          {/* UI 配色主题切换 */}
          <div
            role="group"
            aria-label="界面配色切换"
            className="flex items-center rounded-md border border-slate-700/80 bg-slate-950 p-0.5 text-xs"
          >
            <button
              type="button"
              onClick={() => onChangeTheme('dark')}
              title="切换为暗色工业终端配色"
              className={`flex items-center gap-1 rounded px-2 py-1 font-medium transition cursor-pointer ${
                theme === 'dark'
                  ? 'bg-sky-500/20 text-sky-200'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Moon className="h-3.5 w-3.5" />
              <span>暗色</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeTheme('light')}
              title="切换为罗德岛洁白终端配色"
              className={`flex items-center gap-1 rounded px-2 py-1 font-medium transition cursor-pointer ${
                theme === 'light'
                  ? 'bg-amber-400 text-slate-950 font-semibold shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Sun className="h-3.5 w-3.5" />
              <span>白色</span>
            </button>
          </div>
        </div>
      </div>

      {/* 阶段标签栏（仅在棋盘规划器页面展示） */}
      {activePage === 'planner' && (
      <div className="border-t border-slate-800/70 bg-[#0a0d14]">
        <div className="mx-auto flex max-w-[1680px] items-center gap-1.5 overflow-x-auto px-4 py-1.5">
          <span className="mr-1 shrink-0 text-[11px] font-medium uppercase tracking-wider text-slate-500">
            构筑阶段
          </span>
          {stages.map((stage) => {
            const isActive = stage.id === activeStageId;
            return (
              <div
                key={stage.id}
                className={`group flex shrink-0 items-center gap-1 rounded border px-2 py-0.5 text-xs transition ${
                  isActive
                    ? 'border-sky-500/70 bg-sky-500/15 text-sky-200'
                    : 'border-slate-800 bg-slate-900/60 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectStage(stage.id)}
                  onDoubleClick={() => {
                    const next = window.prompt('重命名当前阶段：', stage.name);
                    if (next && next.trim()) onRenameStage(stage.id, next.trim());
                  }}
                  title="单击切换阶段，双击重命名"
                  className="cursor-pointer font-medium"
                >
                  {stage.name}
                </button>
                <span className="text-[10px] opacity-60">
                  ({stage.boardMembers.length}/{stage.populationCap})
                </span>
                <button
                  type="button"
                  onClick={() => onDuplicateStage(stage.id)}
                  title="复制此阶段"
                  className="ml-0.5 hidden rounded p-0.5 text-slate-400 hover:bg-slate-700 hover:text-white group-hover:inline-flex cursor-pointer"
                >
                  <Copy className="h-3 w-3" />
                </button>
                {stages.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onDeleteStage(stage.id)}
                    title="删除阶段"
                    className="hidden rounded p-0.5 text-slate-400 hover:bg-rose-500/30 hover:text-rose-200 group-hover:inline-flex cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
            );
          })}
          <button
            type="button"
            onClick={onAddStage}
            className="flex shrink-0 items-center gap-1 rounded border border-dashed border-slate-700 px-2 py-0.5 text-xs text-slate-400 transition hover:border-sky-500/60 hover:text-sky-300 cursor-pointer"
          >
            <Plus className="h-3 w-3" />
            <span>新增阶段</span>
          </button>
        </div>
      </div>
      )}
    </header>
  );
}
