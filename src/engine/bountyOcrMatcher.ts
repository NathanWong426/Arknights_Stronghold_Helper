import type { BountyEnemyRecord, BountyOcrMatch } from '../types/game';

const PUNCT_AND_SPACE_RE = /[\s\u3000"'“”‘’·•・`~!@#$%^&*()\-_=+[\]{}\\|;:'",<.>/?，。！？；：、（）【】《》「」『』]/g;

/**
 * 标准化 OCR 文本或敌人名称：统一全角字符为半角、大写英文字母、移除标点与空白。
 */
export function normalizeOcrText(text: string): string {
  const halfWidth = text.replace(/[\uff01-\uff5e]/g, (ch) =>
    String.fromCharCode(ch.charCodeAt(0) - 0xfee0),
  );
  return halfWidth.replace(PUNCT_AND_SPACE_RE, '').toUpperCase();
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp = new Array<number>(n + 1);
  for (let j = 0; j <= n; j += 1) dp[j] = j;
  for (let i = 1; i <= m; i += 1) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j += 1) {
      const temp = dp[j];
      if (a[i - 1] === b[j - 1]) {
        dp[j] = prev;
      } else {
        dp[j] = Math.min(prev, dp[j], dp[j - 1]) + 1;
      }
      prev = temp;
    }
  }
  return dp[n];
}

function similarity(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const maxLen = Math.max(a.length, b.length);
  return Math.max(0, 1 - levenshtein(a, b) / maxLen);
}

/**
 * 对同名异 ID 的赏金敌人去重，优先保留带有悬赏卡与高资金的条目。
 */
function pickPreferredBounties(bounties: BountyEnemyRecord[]): BountyEnemyRecord[] {
  const byNormName = new Map<string, BountyEnemyRecord>();
  const score = (b: BountyEnemyRecord) =>
    (b.bountyCards.length > 0 ? 100 : 0) + b.maxCoin * 10 + b.bountyCards.length;

  for (const b of bounties) {
    const key = normalizeOcrText(b.name);
    const existing = byNormName.get(key);
    if (!existing || score(b) > score(existing)) {
      byNormName.set(key, b);
    }
  }
  return Array.from(byNormName.values());
}

function overlapsClaimed(start: number, end: number, claimed: [number, number][]): boolean {
  return claimed.some(([s, e]) => start < e && end > s);
}

/**
 * 从 OCR 识别文本中匹配卫戍协议赏金敌人：
 * 1) 精确子串匹配（按名称长度降序优先，避免短名误截长名）；
 * 2) 若仍有空闲位置，对未命中片段做滑动窗口容错模糊匹配（容忍 OCR 错别字/漏字）。
 * 返回按原文出现顺序排列的匹配列表。
 */
export function matchBountiesFromOcrText(
  rawText: string,
  bounties: BountyEnemyRecord[],
  limit = 6,
): BountyOcrMatch[] {
  const normFull = normalizeOcrText(rawText);
  if (!normFull || bounties.length === 0) return [];

  const preferred = pickPreferredBounties(bounties);
  const candidates = preferred
    .map((enemy) => ({
      enemy,
      normName: normalizeOcrText(enemy.name),
    }))
    .filter((c) => c.normName.length >= 2)
    .sort((a, b) => b.normName.length - a.normName.length);

  const matches: BountyOcrMatch[] = [];
  const matchedIds = new Set<string>();
  const claimedSpans: [number, number][] = [];

  // 第一轮：精确子串匹配（长名称优先，不重复占用已被更长名称占用的区间）
  for (const cand of candidates) {
    let searchFrom = 0;
    while (searchFrom < normFull.length) {
      const idx = normFull.indexOf(cand.normName, searchFrom);
      if (idx === -1) break;
      const end = idx + cand.normName.length;
      if (!overlapsClaimed(idx, end, claimedSpans)) {
        claimedSpans.push([idx, end]);
        matchedIds.add(cand.enemy.enemyId);
        matches.push({
          enemy: cand.enemy,
          matchType: 'exact',
          confidence: 1,
          matchedText: cand.enemy.name,
          position: idx,
        });
        break;
      }
      searchFrom = idx + 1;
    }
  }

  // 第二轮：滑窗容错模糊匹配（处理 OCR 错字，如 "泥炭巨像" -> "泥岩巨像"）
  if (matches.length < limit) {
    const fuzzyPool: BountyOcrMatch[] = [];

    for (const cand of candidates) {
      if (matchedIds.has(cand.enemy.enemyId)) continue;
      const target = cand.normName;
      const minSim = target.length <= 2 ? 0.85 : target.length === 3 ? 0.66 : 0.65;
      const minWin = Math.max(2, target.length - 1);
      const maxWin = target.length + 1;

      let bestSim = 0;
      let bestPos = -1;
      let bestEnd = -1;
      let bestSlice = '';

      for (let i = 0; i < normFull.length; i += 1) {
        for (let w = minWin; w <= maxWin; w += 1) {
          if (i + w > normFull.length) continue;
          if (overlapsClaimed(i, i + w, claimedSpans)) continue;
          const slice = normFull.slice(i, i + w);
          // 快速剪枝：至少有 1 个共同字符才计算编辑距离
          let shared = 0;
          for (let k = 0; k < target.length; k += 1) {
            if (slice.includes(target[k])) shared += 1;
          }
          if (shared < Math.ceil(target.length * 0.5)) continue;

          const sim = similarity(slice, target);
          if (sim >= minSim && sim > bestSim) {
            bestSim = sim;
            bestPos = i;
            bestEnd = i + w;
            bestSlice = slice;
          }
        }
      }

      if (bestPos >= 0) {
        fuzzyPool.push({
          enemy: cand.enemy,
          matchType: 'fuzzy',
          confidence: Number(bestSim.toFixed(2)),
          matchedText: bestSlice,
          position: bestPos,
        });
        // 暂不立即 claim，先按相似度降序择优后再 claim 防止截断更优候选
        void bestEnd;
      }
    }

    fuzzyPool.sort((a, b) => b.confidence - a.confidence || a.position - b.position);
    for (const fm of fuzzyPool) {
      if (matches.length >= limit) break;
      const normLen = normalizeOcrText(fm.enemy.name).length;
      if (!overlapsClaimed(fm.position, fm.position + normLen, claimedSpans)) {
        claimedSpans.push([fm.position, fm.position + normLen]);
        matchedIds.add(fm.enemy.enemyId);
        matches.push(fm);
      }
    }
  }

  return matches
    .sort((a, b) => a.position - b.position)
    .slice(0, limit);
}
