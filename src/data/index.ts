import metadataJson from './db/metadata.json';
import covenantsJson from './db/covenants.json';
import operatorsJson from './db/operators.json';
import equipmentJson from './db/equipment.json';
import mapsJson from './db/maps.json';
import statusEffectsJson from './db/statusEffects.json';
import type {
  BaseCharacterRecord,
  BountyEnemyRecord,
  CovenantData,
  DatabaseMetadata,
  EnemyRecord,
  EquipmentData,
  GameDataCatalog,
  GarrisonMap,
  ModePool,
  OperatorData,
  StatusEffectRecord,
} from '../types/game';

export const DB_METADATA = metadataJson as unknown as DatabaseMetadata;

export const GAME_DATA: GameDataCatalog = {
  season: DB_METADATA.season,
  seasonCode: DB_METADATA.seasonCode,
  versionCode: DB_METADATA.versionCode,
  covenants: covenantsJson.covenants as unknown as CovenantData[],
  coreCovenants: covenantsJson.coreCovenants as string[],
  additionalCovenants: covenantsJson.additionalCovenants as string[],
  jobChangeActivators: covenantsJson.jobChangeActivators as string[],
  jobChangeEquipment: covenantsJson.jobChangeEquipment as Record<string, string>,
  modePools: covenantsJson.modePools as Record<string, ModePool>,
  operators: operatorsJson.operators as unknown as OperatorData[],
  equipment: equipmentJson.equipment as unknown as EquipmentData[],
  maps: mapsJson.maps as unknown as GarrisonMap[],
};

export const OPERATOR_MAP: ReadonlyMap<string, OperatorData> = new Map(
  GAME_DATA.operators.map((op) => [op.name, op]),
);

export const COVENANT_MAP: ReadonlyMap<string, CovenantData> = new Map(
  GAME_DATA.covenants.map((cov) => [cov.name, cov]),
);

export const EQUIPMENT_MAP: ReadonlyMap<string, EquipmentData> = new Map(
  GAME_DATA.equipment.map((eq) => [eq.name, eq]),
);

export const STATUS_EFFECTS = statusEffectsJson.statusEffects as unknown as StatusEffectRecord[];

let charactersCache: BaseCharacterRecord[] | null = null;
let enemiesCache: EnemyRecord[] | null = null;
let bountiesCache: BountyEnemyRecord[] | null = null;

/** 按需动态懒加载全部干员基础数据库（保持首屏打包精简） */
export async function loadAllCharacters(): Promise<BaseCharacterRecord[]> {
  if (charactersCache) return charactersCache;
  const mod = await import('./db/characters.json');
  charactersCache = (mod.default?.characters ?? mod.characters) as unknown as BaseCharacterRecord[];
  return charactersCache;
}

/** 按需动态懒加载全部可能出现的敌人数据库 */
export async function loadAllEnemies(): Promise<EnemyRecord[]> {
  if (enemiesCache) return enemiesCache;
  const mod = await import('./db/enemies.json');
  enemiesCache = (mod.default?.enemies ?? mod.enemies) as unknown as EnemyRecord[];
  return enemiesCache;
}

/** 按需动态懒加载全部赏金敌人与悬赏卡数据库 */
export async function loadAllBounties(): Promise<BountyEnemyRecord[]> {
  if (bountiesCache) return bountiesCache;
  const mod = await import('./db/bounties.json');
  bountiesCache = (mod.default?.bounties ?? mod.bounties) as unknown as BountyEnemyRecord[];
  return bountiesCache;
}
