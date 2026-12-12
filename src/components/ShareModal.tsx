import { useState } from 'react';
import { Check, Copy, Link, Upload, X } from 'lucide-react';
import type { SavedLineup } from '../types/game';
import { decodeLineupShare, encodeLineupShare } from '../engine/shareCodec';

interface ShareModalProps {
  open: boolean;
  onClose: () => void;
  currentLineup: SavedLineup;
  onImportLineup: (lineup: SavedLineup) => void;
}

export function ShareModal({
  open,
  onClose,
  currentLineup,
  onImportLineup,
}: ShareModalProps) {
  const [importText, setImportText] = useState('');
  const [error, setError] = useState('');
  const [copiedType, setCopiedType] = useState<'code' | 'url' | null>(null);

  if (!open) return null;

  const shareCode = encodeLineupShare(currentLineup);
  const shareUrl = `${window.location.origin}${window.location.pathname}#plan=${encodeURIComponent(shareCode)}`;

  const handleCopy = async (text: string, kind: 'code' | 'url') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(kind);
      setTimeout(() => setCopiedType(null), 1800);
    } catch {
      setError('浏览器剪贴板写入失败，请手动全选复制。');
    }
  };

  const handleImport = () => {
    setError('');
    try {
      const parsed = decodeLineupShare(importText);
      onImportLineup(parsed);
      setImportText('');
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : '无法解析分享码');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-lg border border-slate-700 bg-[#0e131d] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
          <h3 className="text-sm font-bold text-slate-100">分享与导入规划阵容</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-4 text-xs">
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="font-semibold text-slate-200">当前阵容分享码</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleCopy(shareUrl, 'url')}
                  className="flex items-center gap-1 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-slate-200 hover:border-sky-400 cursor-pointer"
                >
                  {copiedType === 'url' ? (
                    <Check className="h-3 w-3 text-emerald-400" />
                  ) : (
                    <Link className="h-3 w-3 text-sky-400" />
                  )}
                  <span>{copiedType === 'url' ? '已复制链接' : '复制分享链接'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleCopy(shareCode, 'code')}
                  className="flex items-center gap-1 rounded border border-sky-500/50 bg-sky-500/15 px-2 py-1 text-[11px] text-sky-200 hover:bg-sky-500/25 cursor-pointer"
                >
                  {copiedType === 'code' ? (
                    <Check className="h-3 w-3 text-emerald-400" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                  <span>{copiedType === 'code' ? '已复制分享码' : '复制分享码'}</span>
                </button>
              </div>
            </div>
            <textarea
              readOnly
              value={shareCode}
              rows={3}
              onClick={(e) => (e.target as HTMLTextAreaElement).select()}
              className="w-full rounded border border-slate-800 bg-slate-950 p-2 font-mono text-[11px] text-slate-400 outline-none"
            />
          </div>

          <div className="border-t border-slate-800 pt-3">
            <div className="mb-1.5 font-semibold text-slate-200">
              导入分享码或完整分享链接
            </div>
            <textarea
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              rows={3}
              placeholder="在此粘贴 AKSP1:... 分享码或包含 #plan= 的链接..."
              className="w-full rounded border border-slate-700 bg-slate-950 p-2 font-mono text-[11px] text-slate-200 outline-none focus:border-sky-400"
            />
            {error && <p className="mt-1 text-rose-400">{error}</p>}
            <div className="mt-2 flex justify-end">
              <button
                type="button"
                disabled={!importText.trim()}
                onClick={handleImport}
                className="flex items-center gap-1 rounded bg-sky-500 px-3 py-1.5 font-bold text-slate-950 transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>解析并载入</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
