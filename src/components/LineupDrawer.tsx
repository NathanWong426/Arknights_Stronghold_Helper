import { FolderOpen, Save, Trash2, X } from 'lucide-react';
import type { SavedLineup } from '../types/game';

interface LineupDrawerProps {
  open: boolean;
  onClose: () => void;
  savedLineups: SavedLineup[];
  onSaveCurrent: () => void;
  onLoadLineup: (lineup: SavedLineup) => void;
  onDeleteLineup: (id: string) => void;
}

export function LineupDrawer({
  open,
  onClose,
  savedLineups,
  onSaveCurrent,
  onLoadLineup,
  onDeleteLineup,
}: LineupDrawerProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-md flex-col border-l border-slate-800 bg-[#0e131d] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
          <div>
            <h3 className="text-sm font-bold text-slate-100">我的阵容仓库</h3>
            <p className="text-xs text-slate-400">本地浏览器持久化保存，可随时读档</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="border-b border-slate-800 p-4">
          <button
            type="button"
            onClick={onSaveCurrent}
            className="flex w-full items-center justify-center gap-1.5 rounded bg-sky-500 py-2 text-xs font-bold text-slate-950 transition hover:bg-sky-400 cursor-pointer"
          >
            <Save className="h-4 w-4" />
            <span>将当前阵容保存到本地仓库</span>
          </button>
        </div>

        <div className="flex-1 space-y-2 overflow-y-auto p-4">
          {savedLineups.length === 0 ? (
            <div className="rounded border border-dashed border-slate-800 px-4 py-8 text-center text-xs text-slate-500">
              尚未保存自定义阵容。配置好干员与阶段后，点击上方按钮即可保存。
            </div>
          ) : (
            savedLineups.map((item) => {
              const totalOps = item.stages.reduce(
                (acc, s) => Math.max(acc, s.boardMembers.length),
                0,
              );
              return (
                <div
                  key={item.id}
                  className="rounded-md border border-slate-800 bg-[#131926] p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-slate-100">{item.name}</div>
                      <div className="mt-0.5 text-[11px] text-slate-400">
                        {item.modeName} · {item.stages.length} 个阶段 · 最多 {totalOps} 干员
                      </div>
                    </div>
                    <span className="text-[10px] text-slate-500">
                      {item.updatedAt.slice(0, 10)}
                    </span>
                  </div>
                  <div className="mt-2.5 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => onDeleteLineup(item.id)}
                      className="flex items-center gap-1 rounded border border-slate-700 px-2 py-1 text-[11px] text-slate-400 hover:border-rose-500/60 hover:text-rose-300 cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>删除</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onLoadLineup(item);
                        onClose();
                      }}
                      className="flex items-center gap-1 rounded border border-sky-500/50 bg-sky-500/15 px-2.5 py-1 text-[11px] font-medium text-sky-200 hover:bg-sky-500/25 cursor-pointer"
                    >
                      <FolderOpen className="h-3 w-3" />
                      <span>载入阵容</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
