import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Database,
  FileJson,
  Loader2,
  Search,
  ShieldAlert,
  Skull,
  Terminal,
  Users,
  X,
} from 'lucide-react';
import {
  DB_METADATA,
  GAME_DATA,
  loadAllCharacters,
  loadAllEnemies,
} from '../data';
import type { BaseCharacterRecord, EnemyRecord } from '../types/game';

interface DatabaseModalProps {
  open: boolean;
  onClose: () => void;
}

type DbTab = 'enemies' | 'characters' | 'metadata';

const ENEMY_ROLE_FILTERS = [
  { value: 'ALL', label: '全部敌人' },
  { value: 'boss', label: '领袖 Boss' },
  { value: 'special', label: '特训敌人' },
  { value: 'reward', label: '赏金敌人' },
  { value: 'ELITE', label: '精英单位' },
  { value: 'NORMAL', label: '普通单位' },
];

const PROF_LIST = ['全部', '先锋', '近卫', '重装', '狙击', '术师', '医疗', '辅助', '特种'];

const IMMUNITY_LABELS: [keyof EnemyRecord['immunities'], string][] = [
  ['stun', '免疫晕眩'],
  ['silence', '免疫沉默'],
  ['sleep', '免疫睡眠'],
  ['frozen', '免疫冻结'],
  ['levitate', '免疫浮空'],
  ['disarmedCombat', '免疫缴械'],
  ['feared', '免疫战栗'],
];

const CATEGORY_LABELS: Record<string, string> = {
  FLY: '飞行单位',
  TIMES: '多次攻击/连击',
  ELEMENT: '元素损伤',
  SPECIAL: '特殊机制',
  AOE: '范围攻击',
  HIGH_DEF: '高防',
  HIGH_RES: '高法抗',
  STEALTH: '隐匿',
  CONTROL: '控制',
};

export function DatabaseModal({ open, onClose }: DatabaseModalProps) {
  const [tab, setTab] = useState<DbTab>('enemies');
  const [characters, setCharacters] = useState<BaseCharacterRecord[] | null>(null);
  const [enemies, setEnemies] = useState<EnemyRecord[] | null>(null);
  const [loading, setLoading] = useState(false);

  // 敌人筛选
  const [enemyQuery, setEnemyQuery] = useState('');
  const [enemyRole, setEnemyRole] = useState('ALL');
  const [enemyRound, setEnemyRound] = useState(0);
  const [expandedBossId, setExpandedBossId] = useState<string | null>(null);

  // 干员筛选
  const [charQuery, setCharQuery] = useState('');
  const [charProf, setCharProf] = useState('全部');
  const [charRarity, setCharRarity] = useState(0);
  const [charPos, setCharPos] = useState('ALL');
  const [charInMode, setCharInMode] = useState<'ALL' | 'IN' | 'OUT'>('IN');

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    Promise.all([loadAllCharacters(), loadAllEnemies()])
      .then(([chars, ens]) => {
        if (cancelled) return;
        setCharacters(chars);
        setEnemies(ens);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  const strongholdCharIds = useMemo(() => {
    const map = new Map<string, string>();
    for (const op of GAME_DATA.operators) {
      map.set(op.charId, op.strategyOnly ? `策略特供 T${op.tier}` : `常规 T${op.tier}`);
    }
    return map;
  }, []);

  const filteredEnemies = useMemo(() => {
    if (!enemies) return [];
    const q = enemyQuery.trim().toLowerCase();
    return enemies.filter((e) => {
      if (enemyRole === 'boss' && !e.isBoss) return false;
      if (enemyRole === 'special' && !e.roles.includes('special')) return false;
      if (enemyRole === 'reward' && !e.roles.includes('reward')) return false;
      if (enemyRole === 'ELITE' && e.enemyLevel !== 'ELITE') return false;
      if (enemyRole === 'NORMAL' && e.enemyLevel !== 'NORMAL') return false;
      if (enemyRound > 0 && !e.appearRounds.includes(enemyRound)) return false;
      if (q) {
        const hay = [
          e.name,
          e.enemyId,
          e.enemyIndex,
          e.description,
          ...e.abilities.map((a) => a.text),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [enemies, enemyQuery, enemyRole, enemyRound]);

  const filteredCharacters = useMemo(() => {
    if (!characters) return [];
    const q = charQuery.trim().toLowerCase();
    return characters.filter((c) => {
      if (charProf !== '全部' && c.professionZh !== charProf) return false;
      if (charRarity > 0 && c.rarity !== charRarity) return false;
      if (charPos !== 'ALL' && c.position !== charPos) return false;
      const inStronghold = strongholdCharIds.has(c.charId);
      if (charInMode === 'IN' && !inStronghold) return false;
      if (charInMode === 'OUT' && inStronghold) return false;
      if (q) {
        const hay = `${c.name} ${c.appellation} ${c.charId} ${c.subProfessionId} ${c.tagList.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [characters, charProf, charRarity, charPos, charInMode, charQuery, strongholdCharIds]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex h-[88vh] w-full max-w-6xl flex-col rounded-lg border border-slate-700 bg-[#0d121c] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <Database className="h-5 w-5 text-sky-400" />
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-slate-100">
                  敌人数据
                </h3>
                <span className="rounded border border-emerald-500/40 bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300">
                  {DB_METADATA.prtsDataVersion.split('\n')[0]}
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                全量干员基础数据 ({DB_METADATA.counts.characters}) · 可能出现的敌人 ({DB_METADATA.counts.enemies}) · 卫戍棋池 ({DB_METADATA.counts.operators}) · 装备 ({DB_METADATA.counts.equipment})
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1 border-b border-slate-800 bg-[#0a0d14] px-4 py-2">
          <button
            type="button"
            onClick={() => setTab('enemies')}
            className={`flex items-center gap-1.5 rounded border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
              tab === 'enemies'
                ? 'border-rose-500/60 bg-rose-500/15 text-rose-200'
                : 'border-slate-800 bg-slate-900/60 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Skull className="h-3.5 w-3.5" />
            <span>可能出现的敌人 ({DB_METADATA.counts.enemies})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('characters')}
            className={`flex items-center gap-1.5 rounded border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
              tab === 'characters'
                ? 'border-sky-500/60 bg-sky-500/15 text-sky-200'
                : 'border-slate-800 bg-slate-900/60 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            <span>全干员基础数据 ({DB_METADATA.counts.characters})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('metadata')}
            className={`flex items-center gap-1.5 rounded border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
              tab === 'metadata'
                ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-200'
                : 'border-slate-800 bg-slate-900/60 text-slate-400 hover:text-slate-200'
            }`}
          >
            <FileJson className="h-3.5 w-3.5" />
            <span>同步校验与更新指南</span>
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4">
          {loading && tab !== 'metadata' ? (
            <div className="flex h-64 items-center justify-center gap-2 text-xs text-slate-400">
              <Loader2 className="h-4 w-4 animate-spin text-sky-400" />
              <span>正在加载 PRTS JSON 数据库...</span>
            </div>
          ) : null}

          {!loading && tab === 'enemies' && enemies && (
            <div className="space-y-3">
              {/* 敌人筛选栏 */}
              <div className="flex flex-wrap items-center gap-2 rounded border border-slate-800 bg-[#101623] p-2.5">
                <div className="relative min-w-[200px] flex-1">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={enemyQuery}
                    onChange={(e) => setEnemyQuery(e.target.value)}
                    placeholder="搜索敌人名称 / 编号 / 技能机制（如：假想敌、冰冻、元素）..."
                    className="w-full rounded border border-slate-700 bg-slate-950 py-1.5 pl-8 pr-3 text-xs text-slate-100 outline-none focus:border-rose-400"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-1">
                  {ENEMY_ROLE_FILTERS.map((f) => (
                    <button
                      key={f.value}
                      type="button"
                      onClick={() => setEnemyRole(f.value)}
                      className={`rounded border px-2 py-1 text-[11px] transition cursor-pointer ${
                        enemyRole === f.value
                          ? 'border-rose-400 bg-rose-500/20 text-rose-200'
                          : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <label className="flex items-center gap-1 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-slate-300">
                  <span>回合</span>
                  <select
                    value={enemyRound}
                    onChange={(e) => setEnemyRound(Number(e.target.value))}
                    className="bg-transparent text-sky-300 outline-none cursor-pointer"
                  >
                    <option value={0} className="bg-slate-900">全部回合</option>
                    {Array.from({ length: 15 }, (_, i) => i + 1).map((r) => (
                      <option key={r} value={r} className="bg-slate-900">
                        第 {r} 回合
                      </option>
                    ))}
                  </select>
                </label>

                <span className="font-mono text-[11px] text-slate-400">
                  共 {filteredEnemies.length} 名
                </span>
              </div>

              {/* 敌人列表 */}
              <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-2">
                {filteredEnemies.slice(0, 120).map((enemy) => {
                  const activeImmunities = IMMUNITY_LABELS.filter(
                    ([k]) => enemy.immunities[k],
                  );
                  const bossExpanded = expandedBossId === enemy.enemyId;
                  return (
                    <div
                      key={enemy.enemyId}
                      className={`rounded-md border p-3 ${
                        enemy.isBoss
                          ? 'border-rose-500/60 bg-gradient-to-br from-rose-950/30 via-[#121824] to-[#101520]'
                          : enemy.enemyLevel === 'ELITE'
                            ? 'border-amber-500/40 bg-[#121824]'
                            : 'border-slate-800 bg-[#111622]'
                      }`}
                    >
                      <div className="flex items-start gap-3">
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
                            <span className="text-xs font-bold text-slate-100">
                              {enemy.name}
                            </span>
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
                            {enemy.roles.includes('special') && (
                              <span className="rounded bg-violet-500/20 px-1.5 py-0.2 text-[10px] text-violet-200">
                                特训
                              </span>
                            )}
                            {enemy.roles.includes('reward') && (
                              <span className="rounded bg-emerald-500/20 px-1.5 py-0.2 text-[10px] text-emerald-200">
                                赏金
                              </span>
                            )}
                            {enemy.motion === 'FLY' && (
                              <span className="rounded bg-sky-500/20 px-1.5 py-0.2 text-[10px] text-sky-200">
                                飞行
                              </span>
                            )}
                            {enemy.categories.map((cat) => (
                              <span
                                key={cat}
                                className="rounded bg-slate-800/90 px-1 text-[9px] text-slate-400"
                              >
                                {CATEGORY_LABELS[cat] ?? cat}
                              </span>
                            ))}
                          </div>

                          {/* 基础面板 */}
                          <div className="mt-1.5 grid grid-cols-4 gap-1 rounded bg-slate-950/75 px-2 py-1 font-mono text-[10px] text-slate-300">
                            <span>HP {enemy.stats.maxHp.toLocaleString()}</span>
                            <span>攻 {enemy.stats.atk}</span>
                            <span>防 {enemy.stats.def}</span>
                            <span>法抗 {enemy.stats.magicResistance}</span>
                            <span>移速 {enemy.stats.moveSpeed}</span>
                            <span>攻间 {enemy.stats.baseAttackTime}s</span>
                            <span>重量 {enemy.stats.massLevel}</span>
                            <span>扣血 {enemy.stats.lifePointReduce}</span>
                          </div>

                          {/* 免疫与回合 */}
                          <div className="mt-1.5 flex flex-wrap items-center gap-1 text-[10px]">
                            {enemy.appearRounds.length > 0 && (
                              <span className="rounded border border-sky-500/30 bg-sky-500/10 px-1.5 py-0.2 text-sky-200">
                                回合: R{enemy.appearRounds.join('/R')}
                              </span>
                            )}
                            {activeImmunities.map(([k, label]) => (
                              <span
                                key={k}
                                className="rounded border border-rose-500/30 bg-rose-500/10 px-1 py-0.2 text-rose-200"
                              >
                                {label}
                              </span>
                            ))}
                          </div>

                          {/* 描述或技能 */}
                          {(enemy.abilities.length > 0 || enemy.description) && (
                            <p className="mt-1.5 text-[11px] leading-snug text-slate-400">
                              {enemy.abilities.length > 0
                                ? enemy.abilities.map((a) => a.text).join('；')
                                : enemy.description}
                            </p>
                          )}

                          {/* 领袖各模式血量 */}
                          {enemy.isBoss && Object.keys(enemy.bossBloodByMode).length > 0 && (
                            <div className="mt-2">
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedBossId(bossExpanded ? null : enemy.enemyId)
                                }
                                className="rounded border border-rose-500/40 bg-rose-500/15 px-2 py-0.5 text-[10px] font-medium text-rose-200 hover:bg-rose-500/25 cursor-pointer"
                              >
                                {bossExpanded ? '收起各模式领袖血量' : '查看各模拟模式领袖血量'}
                              </button>
                              {bossExpanded && (
                                <div className="mt-1.5 grid grid-cols-2 gap-1 rounded border border-slate-800 bg-slate-950 p-2 font-mono text-[10px] sm:grid-cols-3">
                                  {Object.entries(enemy.bossBloodByMode).map(([mode, hp]) => (
                                    <div key={mode} className="flex justify-between gap-2">
                                      <span className="truncate text-slate-400">{mode}</span>
                                      <span className="text-rose-300">{hp.toLocaleString()}</span>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
              {filteredEnemies.length > 120 && (
                <p className="text-center text-[11px] text-slate-500">
                  当前匹配 {filteredEnemies.length} 名敌人，为保持流畅仅展示前 120 项，请使用上方搜索或回合筛选进一步缩小范围。
                </p>
              )}
            </div>
          )}

          {!loading && tab === 'characters' && characters && (
            <div className="space-y-3">
              {/* 干员筛选栏 */}
              <div className="flex flex-wrap items-center gap-2 rounded border border-slate-800 bg-[#101623] p-2.5">
                <div className="relative min-w-[200px] flex-1">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={charQuery}
                    onChange={(e) => setCharQuery(e.target.value)}
                    placeholder="搜索干员中文名 / 英文名 / charId / 标签..."
                    className="w-full rounded border border-slate-700 bg-slate-950 py-1.5 pl-8 pr-3 text-xs text-slate-100 outline-none focus:border-sky-400"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-1">
                  {PROF_LIST.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setCharProf(p)}
                      className={`rounded border px-2 py-1 text-[11px] transition cursor-pointer ${
                        charProf === p
                          ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                          : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>

                <select
                  value={charRarity}
                  onChange={(e) => setCharRarity(Number(e.target.value))}
                  className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-slate-200 outline-none cursor-pointer"
                >
                  <option value={0}>全部星级</option>
                  {[6, 5, 4, 3, 2, 1].map((r) => (
                    <option key={r} value={r}>{r} 星</option>
                  ))}
                </select>

                <select
                  value={charPos}
                  onChange={(e) => setCharPos(e.target.value)}
                  className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-slate-200 outline-none cursor-pointer"
                >
                  <option value="ALL">全站位</option>
                  <option value="MELEE">近战</option>
                  <option value="RANGED">远程</option>
                </select>

                <select
                  value={charInMode}
                  onChange={(e) => setCharInMode(e.target.value as 'ALL' | 'IN' | 'OUT')}
                  className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-slate-200 outline-none cursor-pointer"
                >
                  <option value="IN">本期卫戍干员 ({strongholdCharIds.size} 名)</option>
                  <option value="ALL">全部干员基础库 ({characters.length} 名)</option>
                  <option value="OUT">未进入本期卫戍</option>
                </select>

                <span className="font-mono text-[11px] text-slate-400">
                  匹配 {filteredCharacters.length} 名
                </span>
              </div>

              {/* 干员数据表格 */}
              <div className="overflow-x-auto rounded border border-slate-800">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 bg-slate-950 text-[11px] text-slate-400">
                      <th className="px-3 py-2">干员名称 / ID</th>
                      <th className="px-2 py-2">星级</th>
                      <th className="px-2 py-2">职业 / 分支</th>
                      <th className="px-2 py-2">站位</th>
                      <th className="px-2 py-2">卫戍棋池</th>
                      <th className="px-2 py-2 text-right">生命</th>
                      <th className="px-2 py-2 text-right">攻击</th>
                      <th className="px-2 py-2 text-right">防御</th>
                      <th className="px-2 py-2 text-right">法抗</th>
                      <th className="px-2 py-2 text-right">费用</th>
                      <th className="px-2 py-2 text-right">阻挡</th>
                      <th className="px-2 py-2 text-right">攻间</th>
                      <th className="px-2 py-2 text-right">再部署</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70 bg-[#101520]">
                    {filteredCharacters.slice(0, 150).map((c) => {
                      const shTag = strongholdCharIds.get(c.charId);
                      return (
                        <tr key={c.charId} className="hover:bg-slate-900/70">
                          <td className="px-3 py-1.5">
                            <div className="font-semibold text-slate-100">{c.name}</div>
                            <div className="font-mono text-[10px] text-slate-500">
                              {c.charId}
                            </div>
                          </td>
                          <td className="px-2 py-1.5 font-mono text-amber-300">
                            {c.rarity}★
                          </td>
                          <td className="px-2 py-1.5">
                            <span className="text-slate-200">{c.professionZh}</span>
                            <span className="ml-1 text-[10px] text-slate-500">
                              {c.subProfessionId}
                            </span>
                          </td>
                          <td className="px-2 py-1.5 text-[11px] text-slate-300">
                            {c.position === 'RANGED' ? '远程' : '近战'}
                          </td>
                          <td className="px-2 py-1.5">
                            {shTag ? (
                              <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-[10px] text-sky-300">
                                {shTag}
                              </span>
                            ) : (
                              <span className="text-[10px] text-slate-600">-</span>
                            )}
                          </td>
                          <td className="px-2 py-1.5 text-right font-mono text-slate-200">
                            {c.baseStats.maxHp}
                          </td>
                          <td className="px-2 py-1.5 text-right font-mono text-slate-200">
                            {c.baseStats.atk}
                          </td>
                          <td className="px-2 py-1.5 text-right font-mono text-slate-200">
                            {c.baseStats.def}
                          </td>
                          <td className="px-2 py-1.5 text-right font-mono text-slate-300">
                            {c.baseStats.magicResistance}
                          </td>
                          <td className="px-2 py-1.5 text-right font-mono text-slate-300">
                            {c.baseStats.cost}
                          </td>
                          <td className="px-2 py-1.5 text-right font-mono text-slate-300">
                            {c.baseStats.blockCnt}
                          </td>
                          <td className="px-2 py-1.5 text-right font-mono text-slate-300">
                            {c.baseStats.baseAttackTime}s
                          </td>
                          <td className="px-2 py-1.5 text-right font-mono text-slate-400">
                            {c.baseStats.respawnTime}s
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {filteredCharacters.length > 150 && (
                <p className="text-center text-[11px] text-slate-500">
                  当前匹配 {filteredCharacters.length} 名干员，表格展示前 150 行，请结合职业/星级/名称搜索查看精确条目。
                </p>
              )}
            </div>
          )}

          {tab === 'metadata' && (
            <div className="space-y-4 text-xs text-slate-300">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                {[
                  ['PRTS 赛季', DB_METADATA.season],
                  ['盟约规则', `${DB_METADATA.counts.covenants} 项`],
                  ['全干员基础库', `${DB_METADATA.counts.characters} 名`],
                  ['卫戍参战干员', `${DB_METADATA.counts.operators} 名`],
                  ['敌人 / 领袖', `${DB_METADATA.counts.enemies} / ${DB_METADATA.counts.bossEnemies} 名`],
                ].map(([label, val]) => (
                  <div
                    key={label}
                    className="rounded border border-slate-800 bg-[#121824] p-3"
                  >
                    <div className="text-[11px] text-slate-400">{label}</div>
                    <div className="mt-1 font-mono text-sm font-bold text-sky-300">
                      {val}
                    </div>
                  </div>
                ))}
              </div>

              <div className="rounded border border-emerald-500/35 bg-emerald-500/10 p-3">
                <div className="flex items-center gap-1.5 font-bold text-emerald-300">
                  <Terminal className="h-4 w-4" />
                  <span>PRTS 增量更新与一致性保证</span>
                </div>
                <p className="mt-1.5 leading-relaxed text-slate-200">
                  所有游戏数据均结构化存储于 <code className="text-sky-300">src/data/db/</code> 下的 9 个 JSON 文件（<code className="text-sky-300">metadata.json</code>、<code className="text-sky-300">covenants.json</code>、<code className="text-sky-300">characters.json</code>、<code className="text-sky-300">operators.json</code>、<code className="text-sky-300">equipment.json</code>、<code className="text-sky-300">enemies.json</code>、<code className="text-sky-300">bounties.json</code>、<code className="text-sky-300">statusEffects.json</code>、<code className="text-sky-300">maps.json</code>）。盟约激活门槛、整备区规则、转职装备、当期 143 名参战干员与全量敌人均直接从 PRTS 官方解包表自动解析，后续新干员或赛季更新只需执行：
                </p>
                <pre className="mt-2 rounded border border-slate-800 bg-slate-950 p-2.5 font-mono text-[11px] text-emerald-300">
                  npm run sync-data &amp;&amp; npm test
                </pre>
              </div>

              <div className="space-y-2">
                <div className="font-bold text-slate-200">
                  数据源 SHA-256 校验记录（同步于 {DB_METADATA.syncedAt}）
                </div>
                {DB_METADATA.sources.map((src) => (
                  <div
                    key={src.url}
                    className="rounded border border-slate-800 bg-[#111622] p-2.5 font-mono text-[11px]"
                  >
                    <div className="flex items-center gap-1.5 text-sky-300">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                      <span className="break-all">{src.url}</span>
                    </div>
                    <div className="mt-1 flex flex-wrap gap-4 text-[10px] text-slate-400">
                      <span>Last-Modified: {src.lastModified || '-'}</span>
                      <span>SHA-256: {src.sha256}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
