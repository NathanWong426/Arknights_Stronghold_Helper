import type { SavedLineup } from '../types/game';

const SHARE_PREFIX = 'AKSP1:';

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(str: string): Uint8Array {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function encodeLineupShare(lineup: SavedLineup): string {
  const json = JSON.stringify(lineup);
  const bytes = new TextEncoder().encode(json);
  return `${SHARE_PREFIX}${toBase64Url(bytes)}`;
}

export function decodeLineupShare(raw: string): SavedLineup {
  const trimmed = raw.trim();
  let code = trimmed;
  if (trimmed.includes('#plan=')) {
    const idx = trimmed.indexOf('#plan=');
    code = decodeURIComponent(trimmed.slice(idx + 6).split('&')[0]);
  }
  if (!code.startsWith(SHARE_PREFIX)) {
    throw new Error('无效的阵容分享码（前缀需为 AKSP1:）');
  }
  const jsonText = new TextDecoder().decode(fromBase64Url(code.slice(SHARE_PREFIX.length)));
  const parsed = JSON.parse(jsonText) as SavedLineup;
  if (!parsed || !Array.isArray(parsed.stages) || parsed.stages.length === 0) {
    throw new Error('分享码内容缺失有效的阶段配置');
  }
  return parsed;
}
