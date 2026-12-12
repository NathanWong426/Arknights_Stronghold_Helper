import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ClipboardPaste,
  Coins,
  FileText,
  ImagePlus,
  Loader2,
  Pin,
  PinOff,
  Search,
  ShieldAlert,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { loadAllBounties } from '../data';
import { matchBountiesFromOcrText } from '../engine/bountyOcrMatcher';
import { recognizeScreenshotText } from '../engine/ocrService';
import type { BountyEnemyRecord, EnemyImmunities } from '../types/game';

interface PinnedBountyEntry {
  enemy: BountyEnemyRecord;
  source: 'exact' | 'fuzzy' | 'manual';
  confidence?: number;
}

const IMMUNITY_LABELS: [keyof EnemyImmunities, string][] = [
  ['stun', '免疫晕眩'],
  ['silence', '免疫沉默'],
  ['sleep', '免疫睡眠'],
  ['frozen', '免疫冻结'],
  ['levitate', '免疫浮空'],
  ['disarmedCombat', '免疫缴械'],
  ['feared', '免疫战栗'],
];

const DAMAGE_LABELS: Record<string, string> = {
  PHYSIC: '物理',
  MAGIC: '法术',
  NO_DAMAGE: '不攻击',
  HEAL: '治疗',
};

const CARD_KIND_LABEL: Record<string, { label: string; cls: string }> = {
  bounty: {
    label: '悬赏',
    cls: 'border-amber-500/40 bg-amber-500/15 text-amber-200',
  },
  multi_round: {
    label: '多轮悬赏',
    cls: 'border-rose-500/45 bg-rose-500/15 text-rose-200',
  },
  training: {
    label: '战术特训',
    cls: 'border-sky-500/40 bg-sky-500/15 text-sky-200',
  },
};

export function BountyEnemiesPage() {
  const [bounties, setBounties] = useState<BountyEnemyRecord[]>([]);
  const [loadingDb, setLoadingDb] = useState(true);

  const [slotLimit, setSlotLimit] = useState<3 | 6>(6);
  const [pinnedList, setPinnedList] = useState<PinnedBountyEntry[]>([]);

  // OCR 状态
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [ocrRunning, setOcrRunning] = useState(false);
  const [ocrProgressText, setOcrProgressText] = useState('');
  const [ocrProgressPct, setOcrProgressPct] = useState(0);
  const [ocrRawText, setOcrRawText] = useState('');
  const [ocrError, setOcrError] = useState('');
  const [showTextBox, setShowTextBox] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // 下方全量赏金筛选
  const [query, setQuery] = useState('');
  const [coinFilter, setCoinFilter] = useState(-1);
  const [kindFilter, setKindFilter] = useState<'ALL' | 'bounty' | 'multi_round' | 'training' | 'alive'>('ALL');
  const [levelFilter, setLevelFilter] = useState('ALL');
  const [motionFilter, setMotionFilter] = useState('ALL');

  useEffect(() => {
    let cancelled = false;
    setLoadingDb(true);
    loadAllBounties()
      .then((data) => {
        if (!cancelled) setBounties(data);
      })
      .finally(() => {
        if (!cancelled) setLoadingDb(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const applyOcrTextMatching = useCallback(
    (text: string, limitOverride?: 3 | 6) => {
      const cap = limitOverride ?? slotLimit;
      const matches = matchBountiesFromOcrText(text, bounties, cap);
      setPinnedList(
        matches.map((m) => ({
          enemy: m.enemy,
          source: m.matchType,
          confidence: m.confidence,
        })),
      );
      if (matches.length === 0 && text.trim()) {
        setOcrError('未从识别文本中匹配到赏金敌人名称，可展开“识别文本微调”手动修正错字后重试。');
        setShowTextBox(true);
      } else {
        setOcrError('');
      }
    },
    [bounties, slotLimit],
  );

  const handleImageFile = useCallback(
    async (file: File | Blob) => {
      if (bounties.length === 0) return;
      setOcrError('');
      setOcrRunning(true);
      setOcrProgressText('准备识别截图...');
      setOcrProgressPct(5);

      const nextUrl = URL.createObjectURL(file);
      setPreviewUrl((old) => {
        if (old) URL.revokeObjectURL(old);
        return nextUrl;
      });

      try {
        const text = await recognizeScreenshotText(file, (label, prog) => {
          setOcrProgressText(label);
          setOcrProgressPct(Math.round(prog * 100));
        });
        setOcrRawText(text);
        applyOcrTextMatching(text);
      } catch (err) {
        setOcrError(err instanceof Error ? err.message : 'OCR 识别失败');
        setShowTextBox(true);
      } finally {
        setOcrRunning(false);
      }
    },
    [bounties.length, applyOcrTextMatching],
  );

  // 支持在页面任意处 Ctrl+V 粘贴截图
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const blob = item.getAsFile();
          if (blob) {
            e.preventDefault();
            void handleImageFile(blob);
            return;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [handleImageFile]);

  const handleChangeSlotLimit = (nextLimit: 3 | 6) => {
    setSlotLimit(nextLimit);
    if (ocrRawText.trim()) {
      applyOcrTextMatching(ocrRawText, nextLimit);
    } else if (pinnedList.length > nextLimit) {
      setPinnedList((prev) => prev.slice(0, nextLimit));
    }
  };

  const togglePinEnemy = (enemy: BountyEnemyRecord) => {
    setPinnedList((prev) => {
      const exists = prev.some((p) => p.enemy.enemyId === enemy.enemyId);
      if (exists) {
        return prev.filter((p) => p.enemy.enemyId !== enemy.enemyId);
      }
      const nextEntry: PinnedBountyEntry = { enemy, source: 'manual' };
      if (prev.length >= slotLimit) {
        return [...prev.slice(0, slotLimit - 1), nextEntry];
      }
      return [...prev, nextEntry];
    });
  };

  const pinnedIds = useMemo(
    () => new Set(pinnedList.map((p) => p.enemy.enemyId)),
    [pinnedList],
  );

  const filteredBounties = useMemo(() => {
    const q = query.trim().toLowerCase();
    return bounties.filter((b) => {
      if (coinFilter !== -1 && b.maxCoin !== coinFilter) return false;
      if (levelFilter !== 'ALL' && b.enemyLevel !== levelFilter) return false;
      if (motionFilter !== 'ALL' && b.motion !== motionFilter) return false;
      if (kindFilter === 'alive' && b.rewardType !== 'enemy_alive') return false;
      if (
        (kindFilter === 'bounty' || kindFilter === 'multi_round' || kindFilter === 'training') &&
        !b.bountyCards.some((c) => c.kind === kindFilter)
      ) {
        return false;
      }
      if (q) {
        const hay = [
          b.name,
          b.enemyId,
          b.enemyIndex,
          b.description,
          ...b.abilities.map((a) => a.text),
          ...b.bountyCards.map((c) => `${c.name} ${c.desc}`),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [bounties, query, coinFilter, kindFilter, levelFilter, motionFilter]);

  const renderBountyCard = (
    enemy: BountyEnemyRecord,
    pinnedMeta?: { index: number; entry: PinnedBountyEntry },
  ) => {
    const isPinned = pinnedIds.has(enemy.enemyId);
    const activeImmunities = IMMUNITY_LABELS.filter(([k]) => enemy.immunities[k]);
    const dmgZh = enemy.damageType.map((d) => DAMAGE_LABELS[d] ?? d).join('/') || '未知';

    return (
      <article
        key={`${pinnedMeta ? 'pin-' : 'all-'}${enemy.enemyId}`}
        className={`flex flex-col justify-between rounded-lg border p-3 transition ${
          pinnedMeta
            ? 'border-amber-400/75 bg-gradient-to-br from-amber-500/10 via-[#131926] to-[#0e131d] shadow-[0_0_16px_rgba(245,184,46,0.12)]'
            : isPinned
              ? 'border-sky-400/70 bg-[#131926]'
              : 'border-slate-800/90 bg-[#111622]/95 hover:border-slate-600'
        }`}
      >
        <div>
          {/* 卡片顶栏：匹配来源/位置 + 最高资金 + 置顶操作 */}
          <div className="mb-2 flex items-center justify-between gap-2 border-b border-slate-800/70 pb-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {pinnedMeta && (
                <span className="rounded bg-amber-400 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-950">
                  #{pinnedMeta.index + 1}
                </span>
              )}
              {pinnedMeta && (
                <span
                  className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                    pinnedMeta.entry.source === 'exact'
                      ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-200'
                      : pinnedMeta.entry.source === 'fuzzy'
                        ? 'border-amber-500/45 bg-amber-500/15 text-amber-200'
                        : 'border-sky-500/45 bg-sky-500/15 text-sky-200'
                  }`}
                >
                  {pinnedMeta.entry.source === 'exact'
                    ? 'OCR 精确'
                    : pinnedMeta.entry.source === 'fuzzy'
                      ? `OCR 模糊 ${Math.round((pinnedMeta.entry.confidence ?? 0.8) * 100)}%`
                      : '手动置顶'}
                </span>
              )}
              <span className="flex items-center gap-0.5 rounded border border-amber-500/45 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-200">
                <Coins className="h-3 w-3 text-amber-400" />
                {enemy.maxCoin > 0 ? `最高 +${enemy.maxCoin} 资金` : '0 资金(凑杀敌)'}
              </span>
              {enemy.hasMultiRound && (
                <span className="rounded border border-rose-500/40 bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-rose-200">
                  多回合
                </span>
              )}
            </div>

            {pinnedMeta ? (
              <button
                type="button"
                onClick={() => togglePinEnemy(enemy)}
                title="从置顶决策区移出"
                className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded border border-slate-700 bg-slate-900 px-2 py-0.5 text-[10px] text-slate-300 hover:border-rose-500/50 hover:text-rose-300 cursor-pointer"
              >
                <X className="h-3 w-3" />
                <span>移出</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => togglePinEnemy(enemy)}
                className={`flex shrink-0 items-center gap-1 whitespace-nowrap rounded border px-2 py-0.5 text-[10px] font-semibold transition cursor-pointer ${
                  isPinned
                    ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                    : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-amber-400 hover:text-amber-200'
                }`}
              >
                {isPinned ? (
                  <>
                    <PinOff className="h-3 w-3" />
                    <span>取消置顶</span>
                  </>
                ) : (
                  <>
                    <Pin className="h-3 w-3" />
                    <span>置顶对比</span>
                  </>
                )}
              </button>
            )}
          </div>

          {/* 头像 + 基本身份 */}
          <div className="flex items-start gap-2.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded border border-slate-700 bg-slate-950">
              {enemy.icon ? (
                <img
                  src={enemy.icon}
                  alt={enemy.name}
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
              ) : (
                <ShieldAlert className="h-6 w-6 text-slate-500" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                {enemy.enemyIndex && (
                  <span className="rounded bg-slate-800 px-1.5 py-0.2 font-mono text-[10px] text-slate-300">
                    {enemy.enemyIndex}
                  </span>
                )}
                <h3 className="text-sm font-bold text-slate-100">{enemy.name}</h3>
                <span
                  className={`rounded px-1.5 py-0.2 text-[10px] font-semibold ${
                    enemy.enemyLevel === 'BOSS'
                      ? 'bg-rose-500/25 text-rose-200'
                      : enemy.enemyLevel === 'ELITE'
                        ? 'bg-amber-500/20 text-amber-200'
                        : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {enemy.enemyLevel === 'BOSS'
                    ? '领袖'
                    : enemy.enemyLevel === 'ELITE'
                      ? '精英'
                      : '普通'}
                </span>
                <span
                  className={`rounded px-1.5 py-0.2 text-[10px] ${
                    enemy.motion === 'FLY'
                      ? 'bg-sky-500/20 text-sky-200'
                      : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {enemy.motion === 'FLY' ? '飞行' : '地面'} · {dmgZh}
                </span>
              </div>

              {/* 属性面板 */}
              <div className="mt-1.5 grid grid-cols-[minmax(72px,1.25fr)_minmax(60px,1fr)_minmax(48px,0.85fr)_minmax(44px,0.85fr)] gap-x-1 gap-y-0.5 rounded bg-slate-950/75 px-2 py-1 font-mono text-[10px] text-slate-300">
                <span className="whitespace-nowrap">HP {enemy.stats.maxHp.toLocaleString()}</span>
                <span className="whitespace-nowrap">攻 {enemy.stats.atk}</span>
                <span className="whitespace-nowrap">防 {enemy.stats.def}</span>
                <span className="whitespace-nowrap">法抗 {enemy.stats.magicResistance}</span>
                <span className="whitespace-nowrap">移速 {enemy.stats.moveSpeed}</span>
                <span className="whitespace-nowrap">攻间 {enemy.stats.baseAttackTime}s</span>
                <span className="whitespace-nowrap">重量 {enemy.stats.massLevel}</span>
                <span className="whitespace-nowrap">扣血 {enemy.stats.lifePointReduce}</span>
              </div>
            </div>
          </div>

          {/* 悬赏/特训卡详情 */}
          {enemy.bountyCards.length > 0 ? (
            <div className="mt-2.5 space-y-1">
              {enemy.bountyCards.map((card, cIdx) => {
                const kindMeta = CARD_KIND_LABEL[card.kind] ?? CARD_KIND_LABEL.bounty;
                return (
                  <div
                    key={`${card.effectId}-${cIdx}`}
                    className="rounded border border-slate-800 bg-[#0b0f17] px-2 py-1.5 text-[11px]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <div className="flex items-center gap-1.5">
                        <span className={`rounded border px-1 py-0 text-[9px] font-semibold ${kindMeta.cls}`}>
                          {kindMeta.label}
                        </span>
                        <span className="font-semibold text-slate-200">{card.name}</span>
                      </div>
                      <span className="font-mono text-[10px] text-amber-300">
                        {card.spawnCount}只 · {card.durationRounds >= 99 ? '每场' : `${card.durationRounds}场`} · +{card.rewardCoin}资金
                      </span>
                    </div>
                    <p className="mt-0.5 leading-snug text-slate-400">{card.desc}</p>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="mt-2 rounded border border-slate-800 bg-[#0b0f17] px-2 py-1.5 text-[11px] text-slate-300">
              {enemy.rewardType === 'enemy_alive'
                ? '特殊保护类赏金目标：保护其存活至战斗结束即可获得额外资金奖励。'
                : '特殊波次赏金目标：击败后获得额外资金奖励。'}
            </div>
          )}

          {/* 免疫与能力描述 */}
          {activeImmunities.length > 0 && (
            <div className="mt-2 flex flex-wrap items-center gap-1">
              {activeImmunities.map(([k, label]) => (
                <span
                  key={k}
                  className="rounded border border-rose-500/35 bg-rose-500/10 px-1.5 py-0.2 text-[10px] text-rose-200"
                >
                  {label}
                </span>
              ))}
            </div>
          )}

          {(enemy.abilities.length > 0 || enemy.description) && (
            <p className="mt-2 text-[11px] leading-snug text-slate-400">
              {enemy.abilities.length > 0
                ? enemy.abilities.map((a) => a.text).join('；')
                : enemy.description}
            </p>
          )}
        </div>
      </article>
    );
  };

  return (
    <main className="mx-auto max-w-[1680px] space-y-4 p-4">
      {/* 上部：OCR 截图识别 + 置顶赏金敌人决策区 */}
      <section className="rounded-lg border border-slate-800/90 bg-[#0e131d]/95 p-4">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800/80 pb-3">
          <div>
            <div className="flex items-center gap-2">
              <Coins className="h-5 w-5 text-amber-400" />
              <h2 className="text-base font-bold tracking-wide text-slate-100">
                PRTS // 赏金敌人决策与截图 OCR 置顶
              </h2>
              <span className="rounded border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
                共 {bounties.length} 名赏金敌人
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              支持 <kbd className="rounded border border-slate-700 bg-slate-900 px-1 py-0.2 font-mono text-[10px] text-slate-200">Ctrl+V</kbd> 直接粘贴游戏悬赏界面截图、拖入图片或点击上传，自动 OCR 识别并将匹配的赏金敌人按固定每行 3 个（单人 3 槽 / 多人 6 槽两行）置顶对比。
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* 单人 3 / 多人 6 模式切换 */}
            <div className="flex items-center rounded-md border border-slate-700/80 bg-slate-950 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => handleChangeSlotLimit(3)}
                className={`rounded px-2.5 py-1 font-medium transition cursor-pointer ${
                  slotLimit === 3
                    ? 'bg-sky-500/20 text-sky-200'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                单人 3 赏金 (1×3)
              </button>
              <button
                type="button"
                onClick={() => handleChangeSlotLimit(6)}
                className={`rounded px-2.5 py-1 font-medium transition cursor-pointer ${
                  slotLimit === 6
                    ? 'bg-amber-400/20 text-amber-200'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                多人 6 赏金 (2×3)
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowTextBox((v) => !v)}
              className={`flex items-center gap-1 rounded border px-2.5 py-1.5 text-xs transition cursor-pointer ${
                showTextBox
                  ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                  : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-sky-500/50'
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              <span>识别文本微调</span>
            </button>

            <button
              type="button"
              disabled={pinnedList.length === 0 && !previewUrl && !ocrRawText}
              onClick={() => {
                setPinnedList([]);
                setOcrRawText('');
                setOcrError('');
                setPreviewUrl((old) => {
                  if (old) URL.revokeObjectURL(old);
                  return null;
                });
              }}
              className="flex items-center gap-1 rounded border border-rose-500/45 bg-rose-500/15 px-2.5 py-1.5 text-xs font-medium text-rose-200 transition hover:bg-rose-500/25 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>清空置顶</span>
            </button>
          </div>
        </div>

        {/* 截图上传 / 粘贴 / 拖拽区 */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            const file = e.dataTransfer.files?.[0];
            if (file && file.type.startsWith('image/')) {
              void handleImageFile(file);
            }
          }}
          className={`mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border-2 border-dashed p-3 transition ${
            isDragging
              ? 'border-sky-400 bg-sky-500/15'
              : 'border-slate-700/80 bg-[#0a0d14]'
          }`}
        >
          <div className="flex flex-wrap items-center gap-3">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  void handleImageFile(file);
                }
                e.target.value = '';
              }}
            />

            <button
              type="button"
              disabled={ocrRunning || loadingDb}
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-1.5 rounded bg-sky-500 px-3 py-1.5 text-xs font-bold text-slate-950 transition hover:bg-sky-400 disabled:opacity-50 cursor-pointer"
            >
              {ocrRunning ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ImagePlus className="h-4 w-4" />
              )}
              <span>{ocrRunning ? 'OCR 识别中...' : '上传悬赏截图'}</span>
            </button>

            <span className="flex items-center gap-1 text-xs text-slate-400">
              <ClipboardPaste className="h-3.5 w-3.5 text-amber-400" />
              可直接在本页按 <strong className="text-slate-200">Ctrl+V</strong> 粘贴截图，或将截图拖入此框
            </span>
          </div>

          {previewUrl && (
            <div className="flex items-center gap-2">
              <img
                src={previewUrl}
                alt="悬赏截图预览"
                className="h-12 max-w-[160px] rounded border border-slate-700 object-contain bg-slate-950"
              />
              <span className="text-[11px] text-slate-400">已载入截图</span>
            </div>
          )}
        </div>

        {/* OCR 进度条与报错提示 */}
        {ocrRunning && (
          <div className="mt-2 rounded border border-sky-500/40 bg-sky-500/10 p-2.5 text-xs">
            <div className="flex items-center justify-between text-sky-200">
              <span>{ocrProgressText}</span>
              <span className="font-mono">{ocrProgressPct}%</span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full bg-sky-400 transition-all"
                style={{ width: `${ocrProgressPct}%` }}
              />
            </div>
          </div>
        )}

        {ocrError && (
          <div className="mt-2 flex items-center gap-2 rounded border border-rose-500/45 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
            <span>{ocrError}</span>
          </div>
        )}

        {/* OCR 文本微调 / 手动文本匹配区 */}
        {showTextBox && (
          <div className="mt-2.5 rounded border border-slate-800 bg-[#0b0f17] p-3 text-xs">
            <div className="mb-1.5 flex items-center justify-between">
              <span className="font-semibold text-slate-200">
                OCR 识别文本（可直接粘贴文字或修正错别字后重新匹配）
              </span>
              <button
                type="button"
                onClick={() => applyOcrTextMatching(ocrRawText)}
                className="flex items-center gap-1 rounded border border-emerald-500/50 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/25 cursor-pointer"
              >
                <Sparkles className="h-3 w-3" />
                <span>重新匹配置顶</span>
              </button>
            </div>
            <textarea
              value={ocrRawText}
              onChange={(e) => setOcrRawText(e.target.value)}
              rows={3}
              placeholder="在此粘贴或修正赏金敌人名称，例如：泥岩巨像 鸭爵 法术大师A2 遮天面包机 山海众头目 元核孽生者..."
              className="w-full rounded border border-slate-700 bg-slate-950 p-2 font-mono text-xs text-slate-200 outline-none focus:border-sky-400"
            />
          </div>
        )}

        {/* 置顶赏金敌人决策区：固定每行三个，单人 3 槽 / 多人 6 槽两行 */}
        <div className="mt-4">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 font-bold text-amber-300">
              <Sparkles className="h-3.5 w-3.5" />
              置顶赏金决策对比区（{pinnedList.length}/{slotLimit}）
            </span>
            <span className="text-[11px] text-slate-500">
              固定每行 3 个敌人信息（多人模式 2 行共 6 个），也可在下方列表中点击「置顶对比」手动加入
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {Array.from({ length: slotLimit }).map((_, idx) => {
              const item = pinnedList[idx];
              if (item) {
                return renderBountyCard(item.enemy, { index: idx, entry: item });
              }
              return (
                <div
                  key={`empty-bounty-${idx}`}
                  className="flex min-h-[180px] flex-col items-center justify-center rounded-lg border border-dashed border-slate-800 bg-[#0a0d14]/70 p-4 text-center text-xs text-slate-500"
                >
                  <span className="font-mono text-[11px] text-slate-400">
                    待决策赏金槽 #{idx + 1}
                  </span>
                  <span className="mt-1 text-[11px]">
                    上传/粘贴截图 OCR 识别，或在下方点击「置顶对比」
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 下部：全量赏金敌人图鉴 (122 名) */}
      <section className="rounded-lg border border-slate-800/90 bg-[#0e131d]/95 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-3">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-bold text-slate-100">
              全部赏金敌人图鉴
            </h3>
            <span className="rounded bg-slate-900 px-2 py-0.5 font-mono text-[11px] text-slate-400">
              匹配 {filteredBounties.length}/{bounties.length}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[220px]">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="搜索赏金敌人名称 / 悬赏卡 / 技能..."
                className="w-full rounded border border-slate-700/80 bg-slate-950/80 py-1.5 pl-8 pr-7 text-xs text-slate-100 outline-none focus:border-sky-400"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <select
              value={coinFilter}
              onChange={(e) => setCoinFilter(Number(e.target.value))}
              className="rounded border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-slate-200 outline-none cursor-pointer"
            >
              <option value={-1}>全部资金</option>
              <option value={3}>3 资金</option>
              <option value={2}>2 资金</option>
              <option value={1}>1 资金</option>
              <option value={0}>0 资金</option>
            </select>

            <select
              value={kindFilter}
              onChange={(e) =>
                setKindFilter(e.target.value as 'ALL' | 'bounty' | 'multi_round' | 'training' | 'alive')
              }
              className="rounded border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-slate-200 outline-none cursor-pointer"
            >
              <option value="ALL">全部赏金类型</option>
              <option value="bounty">普通悬赏</option>
              <option value="multi_round">多轮悬赏</option>
              <option value="training">战术特训</option>
              <option value="alive">保护存活类</option>
            </select>

            <select
              value={levelFilter}
              onChange={(e) => setLevelFilter(e.target.value)}
              className="rounded border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-slate-200 outline-none cursor-pointer"
            >
              <option value="ALL">全部分级</option>
              <option value="BOSS">领袖</option>
              <option value="ELITE">精英</option>
              <option value="NORMAL">普通</option>
            </select>

            <select
              value={motionFilter}
              onChange={(e) => setMotionFilter(e.target.value)}
              className="rounded border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-slate-200 outline-none cursor-pointer"
            >
              <option value="ALL">全行动方式</option>
              <option value="FLY">飞行单位</option>
              <option value="WALK">地面单位</option>
            </select>
          </div>
        </div>

        {loadingDb ? (
          <div className="flex h-40 items-center justify-center gap-2 text-xs text-slate-400">
            <Loader2 className="h-4 w-4 animate-spin text-sky-400" />
            <span>正在加载赏金敌人数据库...</span>
          </div>
        ) : filteredBounties.length === 0 ? (
          <div className="rounded border border-dashed border-slate-800 p-8 text-center text-xs text-slate-500">
            没有符合当前筛选条件的赏金敌人。
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {filteredBounties.map((enemy) => renderBountyCard(enemy))}
          </div>
        )}
      </section>
    </main>
  );
}
