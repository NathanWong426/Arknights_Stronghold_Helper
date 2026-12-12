export type CovenantKind = 'core' | 'additional';

export interface TraitEntry {
  traitType: string;
  traitDescription: string;
}

export interface CharacterStats {
  maxHp: number;
  atk: number;
  def: number;
  magicResistance: number;
  cost: number;
  blockCnt: number;
  attackSpeed: number;
  baseAttackTime: number;
  respawnTime: number;
}

export interface CharacterPhaseStats {
  phase: number;
  minLevel: number;
  maxLevel: number;
  minStats: CharacterStats;
  maxStats: CharacterStats;
}

export interface BaseCharacterRecord {
  charId: string;
  name: string;
  appellation: string;
  rarity: number;
  profession: string;
  professionZh: string;
  subProfessionId: string;
  position: 'MELEE' | 'RANGED' | string;
  tagList: string[];
  nationId: string;
  groupId: string;
  teamId: string;
  isObtainable: boolean;
  rangeId: string;
  rangeGrids: { row: number; col: number }[];
  baseStats: CharacterStats;
  phaseStats: CharacterPhaseStats[];
  skills: string[];
}

export interface OperatorData {
  charId: string;
  chessId: string;
  name: string;
  icon: string;
  tier: number;
  rarity: number;
  profession: string;
  professionZh: string;
  position: string;
  coreCovenants: string[];
  additionalCovenants: string[];
  selfSelected: boolean;
  strategyOnly: boolean;
  obtain: string;
  equipmentSlotCount: number;
  normalTraits: TraitEntry[];
  eliteTraits: TraitEntry[];
  baseStats: CharacterStats;
  chessStats?: {
    normal: CharacterStats;
    elite: CharacterStats;
  };
}

export interface CovenantEffectTier {
  condition: string;
  text: string;
}

export interface CovenantData {
  id: string;
  name: string;
  kind: CovenantKind;
  icon: string;
  minimumCount: number;
  maximumCount: number | null;
  thresholds: number[];
  stackMilestones?: number[];
  benchActive: boolean;
  coreActivationBonus: number;
  requiresElite: boolean;
  powerIdList?: string[];
  officialDesc?: string;
  effects: CovenantEffectTier[];
  blackboardParams?: { key: string; value: number }[];
}

export interface EquipmentData {
  itemId: string;
  trapId: string;
  name: string;
  icon: string;
  tier: number;
  purchasePrice: number;
  normalEffect: string;
  eliteEffect: string;
  fusionFormula: string;
  canGiveBond: boolean;
  giveBondId: string;
  jobChangeCovenant: string;
}

export interface EnemyStats {
  maxHp: number;
  atk: number;
  def: number;
  magicResistance: number;
  moveSpeed: number;
  attackSpeed: number;
  baseAttackTime: number;
  rangeRadius: number;
  massLevel: number;
  lifePointReduce: number;
  tauntLevel: number;
}

export interface EnemyImmunities {
  stun: boolean;
  silence: boolean;
  sleep: boolean;
  frozen: boolean;
  levitate: boolean;
  disarmedCombat: boolean;
  feared: boolean;
}

export interface EnemyAbility {
  text: string;
  textFormat: string;
}

export interface EnemySpecialInfo {
  type: string;
  isInFirstHalf: boolean;
  attachedNormalEnemyIds: string[];
  attachedEliteEnemyIds: string[];
}

export interface EnemyRecord {
  enemyId: string;
  enemyIndex: string;
  name: string;
  enemyLevel: 'NORMAL' | 'ELITE' | 'BOSS' | string;
  icon: string;
  roles: string[];
  categories: string[];
  isBoss: boolean;
  bossId: string;
  isHidingBoss: boolean;
  bossBloodByMode: Record<string, number>;
  specialInfo: EnemySpecialInfo | null;
  appearRounds: number[];
  damageType: string[];
  applyWay: string;
  motion: string;
  description: string;
  abilities: EnemyAbility[];
  stats: EnemyStats;
  immunities: EnemyImmunities;
}

export interface GarrisonRoute {
  spawn: [number, number];
  cells: [number, number][];
}

export interface GarrisonMap {
  id: string;
  stageId?: string;
  name: string;
  cells: string[];
  routes: GarrisonRoute[];
  modes?: string[];
}

export interface ModePool {
  coreCovenants: string[];
  additionalCovenants: string[];
}

export interface DatabaseMetadata {
  schemaVersion: string;
  prtsDataVersion: string;
  season: string;
  seasonCode: string;
  versionCode: string;
  syncedAt: string;
  counts: {
    covenants: number;
    characters: number;
    operators: number;
    regularOperators: number;
    selfSelectedOperators: number;
    equipment: number;
    enemies: number;
    bossEnemies: number;
    specialEnemies: number;
    bounties?: number;
    statusEffects?: number;
    maps: number;
  };
  sources: {
    url: string;
    lastModified: string;
    etag: string;
    sha256: string;
  }[];
}

export type BountyCardKind = 'bounty' | 'multi_round' | 'training';

export interface BountyCardInfo {
  effectId: string;
  name: string;
  desc: string;
  rewardCoin: number;
  spawnCount: number;
  durationRounds: number;
  kind: BountyCardKind;
}

export interface BountyEnemyRecord {
  enemyId: string;
  enemyIndex: string;
  name: string;
  enemyLevel: 'NORMAL' | 'ELITE' | 'BOSS' | string;
  icon: string;
  motion: string;
  damageType: string[];
  categories: string[];
  description: string;
  abilities: EnemyAbility[];
  stats: EnemyStats;
  immunities: EnemyImmunities;
  rewardType: 'enemy_kill' | 'enemy_alive' | string;
  maxCoin: number;
  hasMultiRound: boolean;
  bountyCards: BountyCardInfo[];
}

export interface BountyOcrMatch {
  enemy: BountyEnemyRecord;
  matchType: 'exact' | 'fuzzy';
  confidence: number;
  matchedText: string;
  position: number;
}

export type StatusEffectCategory =
  | 'hard_control'
  | 'movement'
  | 'debuff_counter'
  | 'elemental';

export interface StatusSynergyCovenant {
  covenantName: string;
  tierLabel: string;
  reason: string;
}

export interface StatusSynergyEquipment {
  equipmentName: string;
  role: string;
  reason: string;
}

export interface StatusSynergyOperator {
  operatorName: string;
  reason: string;
}

export interface StatusEffectRecord {
  id: string;
  termKey: string;
  name: string;
  officialTermName: string;
  aliases: string[];
  category: StatusEffectCategory;
  categoryLabel: string;
  description: string;
  affectedByResist: boolean;
  affectedByExpeller: boolean;
  immunityField: string;
  immuneEnemyCount: number;
  immuneBossCount: number;
  synergyCovenants: StatusSynergyCovenant[];
  synergyEquipment: StatusSynergyEquipment[];
  synergyOperators: StatusSynergyOperator[];
}

export interface GameDataCatalog {
  season: string;
  seasonCode: string;
  versionCode: string;
  covenants: CovenantData[];
  coreCovenants: string[];
  additionalCovenants: string[];
  jobChangeActivators: string[];
  jobChangeEquipment: Record<string, string>;
  modePools: Record<string, ModePool>;
  operators: OperatorData[];
  equipment: EquipmentData[];
  maps: GarrisonMap[];
}

export type FacingDirection = 'right' | 'down' | 'left' | 'up';

export interface BoardMember {
  operatorName: string;
  isElite: boolean;
  isStackingCore: boolean;
  isDamageCore: boolean;
  equipment: string[];
  pos?: { col: number; row: number } | null;
  dir?: FacingDirection;
}

export interface BenchMember {
  operatorName: string;
  isElite: boolean;
  equipment: string[];
}

export interface LineupStage {
  id: string;
  name: string;
  populationCap: number;
  boardMembers: BoardMember[];
  benchMembers: BenchMember[];
  mapId: string;
}

export interface SavedLineup {
  id: string;
  name: string;
  author: string;
  description: string;
  modeName: string;
  bannedCovenants: string[];
  stages: LineupStage[];
  updatedAt: string;
}

export type CovenantActivationStatus =
  | 'banned'
  | 'maxed'
  | 'active'
  | 'almost'
  | 'progress'
  | 'overflow'
  | 'inactive';

export interface CovenantContributor {
  operatorName: string;
  source: 'board' | 'bench' | 'jobChange' | 'elite';
}

export interface CovenantStatusResult {
  covenant: CovenantData;
  status: CovenantActivationStatus;
  boardCount: number;
  benchCount: number;
  rawCount: number;
  harmonyBonus: number;
  effectiveCount: number;
  thresholds: number[];
  activeTierIndex: number; // -1 if inactive
  nextThreshold: number | null;
  missingForNext: number | null;
  almostActive: boolean;
  isBanned: boolean;
  contributors: CovenantContributor[];
}

export interface OperatorRecommendation {
  operatorName: string;
  newlyActivated: string[];
  upgraded: string[];
  helpsAlmost: string[];
  breaksSolo: boolean;
  score: number;
}
