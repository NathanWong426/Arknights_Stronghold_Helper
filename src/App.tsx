import { useEffect, useMemo, useState } from 'react';
import {
  COVENANT_MAP,
  EQUIPMENT_MAP,
  GAME_DATA,
  OPERATOR_MAP,
  STATUS_EFFECTS,
} from './data';
import { PRESET_LINEUPS } from './data/presets';
import {
  calculateCovenantStates,
  evaluateOperatorRecommendations,
} from './engine/covenantEngine';
import { nextFacingDirection } from './engine/aegirDevourEngine';
import { decodeLineupShare } from './engine/shareCodec';
import type {
  BenchMember,
  BoardMember,
  FacingDirection,
  LineupStage,
  SavedLineup,
} from './types/game';
import { TopBar, type ActivePage } from './components/TopBar';
import { SynergyPanel } from './components/SynergyPanel';
import { BoardArea } from './components/BoardArea';
import { OperatorPicker } from './components/OperatorPicker';
import { BpBanModal } from './components/BpBanModal';
import { EquipmentModal } from './components/EquipmentModal';
import { LineupDrawer } from './components/LineupDrawer';
import { ShareModal } from './components/ShareModal';
import { AboutProjectsModal } from './components/AboutProjectsModal';
import { DatabaseModal } from './components/DatabaseModal';
import { StatusEffectsPage } from './components/StatusEffectsPage';
import { BountyEnemiesPage } from './components/BountyEnemiesPage';

const STORAGE_SAVED_KEY = 'aksp_saved_lineups_v1';
const STORAGE_DRAFT_KEY = 'aksp_current_draft_v2';
const STORAGE_THEME_KEY = 'aksp_ui_theme_v1';

export type UiTheme = 'dark' | 'light';

function loadInitialTheme(): UiTheme {
  if (typeof window !== 'undefined') {
    const attr = document.documentElement.dataset.theme;
    if (attr === 'light' || attr === 'dark') return attr;
    const saved = window.localStorage.getItem(STORAGE_THEME_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  }
  return 'dark';
}

const MODE_OPTIONS = [
  '绝境模拟',
  '险境模拟',
  '终极模拟',
  '标准模拟',
  '入门协议',
  '极速模拟',
];

function createEmptyLineup(): SavedLineup {
  return {
    id: `draft-${Date.now()}`,
    name: '未命名规程规划',
    author: '博士',
    description: '',
    modeName: '绝境模拟',
    bannedCovenants: [],
    updatedAt: new Date().toISOString(),
    stages: [
      {
        id: 'stage-mid',
        name: '中期过渡',
        populationCap: 8,
        mapId: 'm01',
        boardMembers: [],
        benchMembers: [],
      },
      {
        id: 'stage-final',
        name: '最终阵容',
        populationCap: 8,
        mapId: 'm01',
        boardMembers: [],
        benchMembers: [],
      },
    ],
  };
}

function sanitizeLineup(raw: SavedLineup): SavedLineup {
  return {
    ...raw,
    stages: raw.stages.map((stage) => ({
      ...stage,
      boardMembers: (stage.boardMembers ?? []).filter((m) =>
        OPERATOR_MAP.has(m.operatorName),
      ),
      benchMembers: (stage.benchMembers ?? []).filter((b) =>
        OPERATOR_MAP.has(b.operatorName),
      ),
    })),
  };
}

function loadInitialLineup(): SavedLineup {
  if (typeof window !== 'undefined') {
    const hash = window.location.hash;
    if (hash.includes('plan=')) {
      try {
        return sanitizeLineup(decodeLineupShare(hash));
      } catch {
        // Ignore invalid share URL
      }
    }
    const raw = window.localStorage.getItem(STORAGE_DRAFT_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as SavedLineup;
        if (parsed && Array.isArray(parsed.stages) && parsed.stages.length > 0) {
          return sanitizeLineup(parsed);
        }
      } catch {
        // Ignore corrupted draft
      }
    }
  }
  return createEmptyLineup();
}

function loadSavedLineups(): SavedLineup[] {
  if (typeof window === 'undefined') return [];
  const raw = window.localStorage.getItem(STORAGE_SAVED_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(sanitizeLineup) : [];
  } catch {
    return [];
  }
}

export function App() {
  const [lineup, setLineup] = useState<SavedLineup>(() => loadInitialLineup());
  const [activeStageId, setActiveStageId] = useState<string>(
    () => lineup.stages[lineup.stages.length - 1]?.id ?? lineup.stages[0].id,
  );
  const [savedLineups, setSavedLineups] = useState<SavedLineup[]>(() =>
    loadSavedLineups(),
  );

  const [theme, setTheme] = useState<UiTheme>(() => loadInitialTheme());
  const [activePage, setActivePage] = useState<ActivePage>('planner');
  const [viewMode, setViewMode] = useState<'slots' | 'tactical'>('slots');
  const [selectedCovenant, setSelectedCovenant] = useState<string | null>(null);
  const [selectedMemberName, setSelectedMemberName] = useState<string | null>(null);

  const [banModalOpen, setBanModalOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [databaseModalOpen, setDatabaseModalOpen] = useState(false);
  const [aboutModalOpen, setAboutModalOpen] = useState(false);
  const [equipTarget, setEquipTarget] = useState<{
    operatorName: string;
    slotIndex: number;
  } | null>(null);

  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
  };

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2400);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.classList.toggle('dark', theme === 'dark');
    window.localStorage.setItem(STORAGE_THEME_KEY, theme);
  }, [theme]);

  useEffect(() => {
    window.localStorage.setItem(STORAGE_DRAFT_KEY, JSON.stringify(lineup));
  }, [lineup]);

  useEffect(() => {
    window.localStorage.setItem(STORAGE_SAVED_KEY, JSON.stringify(savedLineups));
  }, [savedLineups]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setBanModalOpen(false);
        setDrawerOpen(false);
        setShareModalOpen(false);
        setDatabaseModalOpen(false);
        setAboutModalOpen(false);
        setEquipTarget(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const activeStage = useMemo(
    () => lineup.stages.find((s) => s.id === activeStageId) ?? lineup.stages[0],
    [lineup.stages, activeStageId],
  );

  const modePoolUnavailable = useMemo(() => {
    const pool = GAME_DATA.modePools[lineup.modeName];
    if (!pool) return new Set<string>();
    const allowed = new Set([...pool.coreCovenants, ...pool.additionalCovenants]);
    return new Set(
      GAME_DATA.covenants
        .filter((c) => !allowed.has(c.name))
        .map((c) => c.name),
    );
  }, [lineup.modeName]);

  const effectiveBannedSet = useMemo(() => {
    return new Set<string>([
      ...lineup.bannedCovenants,
      ...modePoolUnavailable,
    ]);
  }, [lineup.bannedCovenants, modePoolUnavailable]);

  const jobChangeActivators = useMemo(
    () => new Set(GAME_DATA.jobChangeActivators),
    [],
  );

  const covenantStatuses = useMemo(
    () =>
      calculateCovenantStates(
        activeStage.boardMembers,
        activeStage.benchMembers,
        GAME_DATA,
        effectiveBannedSet,
        OPERATOR_MAP,
      ),
    [activeStage.boardMembers, activeStage.benchMembers, effectiveBannedSet],
  );

  const recommendations = useMemo(
    () =>
      evaluateOperatorRecommendations(
        activeStage.boardMembers,
        activeStage.benchMembers,
        GAME_DATA,
        effectiveBannedSet,
        OPERATOR_MAP,
      ),
    [activeStage.boardMembers, activeStage.benchMembers, effectiveBannedSet],
  );

  const boardNames = useMemo(
    () => new Set(activeStage.boardMembers.map((m) => m.operatorName)),
    [activeStage.boardMembers],
  );
  const benchNames = useMemo(
    () => new Set(activeStage.benchMembers.map((m) => m.operatorName)),
    [activeStage.benchMembers],
  );

  const updateActiveStage = (updater: (stage: LineupStage) => LineupStage) => {
    setLineup((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      stages: prev.stages.map((s) =>
        s.id === activeStage.id ? updater(s) : s,
      ),
    }));
  };

  const handleToggleBoardOperator = (operatorName: string) => {
    if (boardNames.has(operatorName)) {
      updateActiveStage((s) => ({
        ...s,
        boardMembers: s.boardMembers.filter((m) => m.operatorName !== operatorName),
      }));
      if (selectedMemberName === operatorName) setSelectedMemberName(null);
      return;
    }

    const fromBench = activeStage.benchMembers.find(
      (b) => b.operatorName === operatorName,
    );
    const nextMember: BoardMember = {
      operatorName,
      isElite: fromBench?.isElite ?? false,
      isStackingCore: false,
      isDamageCore: false,
      equipment: fromBench?.equipment ? [...fromBench.equipment] : [],
      pos: null,
    };

    updateActiveStage((s) => ({
      ...s,
      benchMembers: s.benchMembers.filter((b) => b.operatorName !== operatorName),
      boardMembers: [...s.boardMembers, nextMember],
    }));
  };

  const handleAddBenchOperator = (operatorName: string) => {
    if (benchNames.has(operatorName)) {
      updateActiveStage((s) => ({
        ...s,
        benchMembers: s.benchMembers.filter((b) => b.operatorName !== operatorName),
      }));
      return;
    }
    if (activeStage.benchMembers.length >= 8) {
      showToast('整备区已满 8 人，请先清理或调遣上场');
      return;
    }
    const fromBoard = activeStage.boardMembers.find(
      (m) => m.operatorName === operatorName,
    );
    const nextBench: BenchMember = {
      operatorName,
      isElite: fromBoard?.isElite ?? false,
      equipment: fromBoard?.equipment ? [...fromBoard.equipment] : [],
    };
    updateActiveStage((s) => ({
      ...s,
      boardMembers: s.boardMembers.filter((m) => m.operatorName !== operatorName),
      benchMembers: [...s.benchMembers, nextBench],
    }));
  };

  const handleToggleElite = (operatorName: string) => {
    updateActiveStage((s) => ({
      ...s,
      boardMembers: s.boardMembers.map((m) =>
        m.operatorName === operatorName ? { ...m, isElite: !m.isElite } : m,
      ),
    }));
  };

  const handleToggleCoreFlag = (
    operatorName: string,
    field: 'isStackingCore' | 'isDamageCore',
  ) => {
    updateActiveStage((s) => ({
      ...s,
      boardMembers: s.boardMembers.map((m) =>
        m.operatorName === operatorName ? { ...m, [field]: !m[field] } : m,
      ),
    }));
  };

  const handleSelectEquipment = (eqName: string) => {
    if (!equipTarget) return;
    const { operatorName, slotIndex } = equipTarget;
    updateActiveStage((s) => ({
      ...s,
      boardMembers: s.boardMembers.map((m) => {
        if (m.operatorName !== operatorName) return m;
        const nextEq = [...m.equipment];
        while (nextEq.length <= slotIndex) nextEq.push('');
        nextEq[slotIndex] = eqName;
        return { ...m, equipment: nextEq.filter((x, idx) => x !== '' || idx < slotIndex) };
      }),
    }));
    setEquipTarget(null);
  };

  const handleClearEquipSlot = (operatorName: string, slotIndex: number) => {
    updateActiveStage((s) => ({
      ...s,
      boardMembers: s.boardMembers.map((m) => {
        if (m.operatorName !== operatorName) return m;
        const nextEq = m.equipment.filter((_, idx) => idx !== slotIndex);
        return { ...m, equipment: nextEq };
      }),
    }));
  };

  const handleMoveMemberToCell = (
    operatorName: string,
    pos: { col: number; row: number } | null,
  ) => {
    updateActiveStage((s) => {
      const displacedPrev = s.boardMembers.find((m) => m.operatorName === operatorName)?.pos ?? null;
      return {
        ...s,
        boardMembers: s.boardMembers.map((m) => {
          if (m.operatorName === operatorName) {
            return { ...m, pos };
          }
          if (pos && m.pos && m.pos.col === pos.col && m.pos.row === pos.row) {
            return { ...m, pos: displacedPrev };
          }
          return m;
        }),
      };
    });
  };

  const handleRotateMember = (operatorName: string, nextDir?: FacingDirection) => {
    updateActiveStage((s) => ({
      ...s,
      boardMembers: s.boardMembers.map((m) =>
        m.operatorName === operatorName
          ? { ...m, dir: nextDir ?? nextFacingDirection(m.dir) }
          : m,
      ),
    }));
  };

  const handleLoadLineup = (loaded: SavedLineup) => {
    const clone = sanitizeLineup(JSON.parse(JSON.stringify(loaded)) as SavedLineup);
    setLineup(clone);
    setActiveStageId(clone.stages[clone.stages.length - 1]?.id ?? clone.stages[0].id);
    setSelectedMemberName(null);
    showToast(`已载入阵容：${clone.name}`);
  };

  const handleSaveCurrentLineup = () => {
    const copy: SavedLineup = {
      ...JSON.parse(JSON.stringify(lineup)),
      id: `saved-${Date.now()}`,
      updatedAt: new Date().toISOString(),
    };
    setSavedLineups((prev) => [copy, ...prev]);
    showToast(`已保存「${copy.name}」到我的阵容`);
  };

  const handleAddStage = () => {
    const newId = `stage-${Date.now()}`;
    const nextStage: LineupStage = {
      id: newId,
      name: `阶段 ${lineup.stages.length + 1}`,
      populationCap: activeStage.populationCap,
      mapId: activeStage.mapId,
      boardMembers: [],
      benchMembers: [],
    };
    setLineup((prev) => ({ ...prev, stages: [...prev.stages, nextStage] }));
    setActiveStageId(newId);
  };

  const handleDuplicateStage = (stageId: string) => {
    const source = lineup.stages.find((s) => s.id === stageId);
    if (!source) return;
    const newId = `stage-${Date.now()}`;
    const cloned: LineupStage = {
      ...JSON.parse(JSON.stringify(source)),
      id: newId,
      name: `${source.name} 副本`,
    };
    setLineup((prev) => ({ ...prev, stages: [...prev.stages, cloned] }));
    setActiveStageId(newId);
  };

  const equipTargetMember = equipTarget
    ? activeStage.boardMembers.find((m) => m.operatorName === equipTarget.operatorName)
    : undefined;

  return (
    <div className="app-shell rhodes-grid-bg min-h-screen">
      <TopBar
        theme={theme}
        onChangeTheme={setTheme}
        activePage={activePage}
        onChangePage={setActivePage}
        seasonLabel={GAME_DATA.season}
        modeName={lineup.modeName}
        modeOptions={MODE_OPTIONS}
        onChangeMode={(modeName) => setLineup((prev) => ({ ...prev, modeName }))}
        bannedCount={effectiveBannedSet.size}
        onOpenBanModal={() => setBanModalOpen(true)}
        stages={lineup.stages}
        activeStageId={activeStage.id}
        onSelectStage={setActiveStageId}
        onAddStage={handleAddStage}
        onDuplicateStage={handleDuplicateStage}
        onRenameStage={(id, name) =>
          setLineup((prev) => ({
            ...prev,
            stages: prev.stages.map((s) => (s.id === id ? { ...s, name } : s)),
          }))
        }
        onDeleteStage={(id) => {
          if (lineup.stages.length <= 1) return;
          const remaining = lineup.stages.filter((s) => s.id !== id);
          setLineup((prev) => ({ ...prev, stages: remaining }));
          if (activeStageId === id) setActiveStageId(remaining[0].id);
        }}
        lineupName={lineup.name}
        onChangeLineupName={(name) => setLineup((prev) => ({ ...prev, name }))}
        presets={PRESET_LINEUPS}
        onLoadPreset={handleLoadLineup}
        onOpenMyLineups={() => setDrawerOpen(true)}
        onOpenShare={() => setShareModalOpen(true)}
        onOpenDatabase={() => setDatabaseModalOpen(true)}
        onOpenAbout={() => setAboutModalOpen(true)}
        onClearStage={() => {
          updateActiveStage((s) => ({
            ...s,
            boardMembers: [],
            benchMembers: [],
          }));
          setSelectedMemberName(null);
          showToast('已清空当前阶段阵容');
        }}
      />

      {activePage === 'bounties' ? (
        <BountyEnemiesPage />
      ) : activePage === 'status-effects' ? (
        <StatusEffectsPage
          statusEffects={STATUS_EFFECTS}
          covenantMap={COVENANT_MAP}
          equipmentMap={EQUIPMENT_MAP}
          operatorMap={OPERATOR_MAP}
          boardNames={boardNames}
          onJumpToCovenant={(covName) => {
            setSelectedCovenant(covName);
            setActivePage('planner');
            showToast(`已跳转棋盘规划器并筛选【${covName}】盟约`);
          }}
          onAddOperatorToBoard={(opName) => {
            if (!boardNames.has(opName)) {
              handleToggleBoardOperator(opName);
              showToast(`已将【${opName}】加入当前阵容`);
            } else {
              setSelectedMemberName(opName);
              showToast(`【${opName}】已在当前阵容中`);
            }
            setActivePage('planner');
          }}
        />
      ) : (
        <main className="mx-auto flex max-w-[1680px] flex-col gap-3 p-3 lg:flex-row lg:items-start">
          <SynergyPanel
            statuses={covenantStatuses}
            selectedCovenant={selectedCovenant}
            onSelectCovenant={setSelectedCovenant}
          />

          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <BoardArea
              viewMode={viewMode}
              onChangeViewMode={setViewMode}
              populationCap={activeStage.populationCap}
              onChangePopulationCap={(populationCap) =>
                updateActiveStage((s) => ({ ...s, populationCap }))
              }
              boardMembers={activeStage.boardMembers}
              benchMembers={activeStage.benchMembers}
              statuses={covenantStatuses}
              operatorMap={OPERATOR_MAP}
              covenantMap={COVENANT_MAP}
              equipmentMap={EQUIPMENT_MAP}
              jobChangeActivators={jobChangeActivators}
              jobChangeEquipment={GAME_DATA.jobChangeEquipment}
              maps={GAME_DATA.maps}
              activeMapId={activeStage.mapId}
              onChangeMap={(mapId) => updateActiveStage((s) => ({ ...s, mapId }))}
              selectedMemberName={selectedMemberName}
              onSelectMember={setSelectedMemberName}
              onToggleElite={handleToggleElite}
              onToggleCoreFlag={handleToggleCoreFlag}
              onRemoveBoardMember={handleToggleBoardOperator}
              onMoveBoardToBench={handleAddBenchOperator}
              onMoveBenchToBoard={handleToggleBoardOperator}
              onRemoveBenchMember={handleAddBenchOperator}
              onOpenEquipModal={(operatorName, slotIndex) =>
                setEquipTarget({ operatorName, slotIndex })
              }
              onClearEquipSlot={handleClearEquipSlot}
              onMoveMemberToCell={handleMoveMemberToCell}
              onRotateMember={handleRotateMember}
              onFilterByCovenant={(covName) => setSelectedCovenant(covName)}
              onClearBoard={() => {
                updateActiveStage((s) => ({
                  ...s,
                  boardMembers: [],
                }));
                setSelectedMemberName(null);
                showToast('已清空当前场上全部干员');
              }}
            />

            <OperatorPicker
              operators={GAME_DATA.operators}
              covenants={GAME_DATA.covenants}
              covenantMap={COVENANT_MAP}
              bannedCovenants={effectiveBannedSet}
              boardNames={boardNames}
              benchNames={benchNames}
              recommendations={recommendations}
              selectedCovenant={selectedCovenant}
              onSelectCovenant={setSelectedCovenant}
              onToggleBoardOperator={handleToggleBoardOperator}
              onAddBenchOperator={handleAddBenchOperator}
            />
          </div>
        </main>
      )}

      {/* Toast 提示 */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded border border-sky-400/50 bg-slate-900/95 px-4 py-2 text-xs font-medium text-sky-200 shadow-xl">
          {toast}
        </div>
      )}

      {/* 各类功能弹窗 */}
      <BpBanModal
        open={banModalOpen}
        onClose={() => setBanModalOpen(false)}
        covenants={GAME_DATA.covenants}
        manualBans={lineup.bannedCovenants}
        modePoolUnavailable={modePoolUnavailable}
        onToggleBan={(name) =>
          setLineup((prev) => ({
            ...prev,
            bannedCovenants: prev.bannedCovenants.includes(name)
              ? prev.bannedCovenants.filter((c) => c !== name)
              : [...prev.bannedCovenants, name],
          }))
        }
        onClearBans={() => setLineup((prev) => ({ ...prev, bannedCovenants: [] }))}
      />

      <EquipmentModal
        open={Boolean(equipTarget)}
        targetOperatorName={equipTarget?.operatorName ?? null}
        targetSlotIndex={equipTarget?.slotIndex ?? 0}
        currentEquipment={equipTargetMember?.equipment ?? []}
        equipment={GAME_DATA.equipment}
        covenantMap={COVENANT_MAP}
        onSelectEquipment={handleSelectEquipment}
        onClose={() => setEquipTarget(null)}
      />

      <LineupDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        savedLineups={savedLineups}
        onSaveCurrent={handleSaveCurrentLineup}
        onLoadLineup={handleLoadLineup}
        onDeleteLineup={(id) =>
          setSavedLineups((prev) => prev.filter((item) => item.id !== id))
        }
      />

      <ShareModal
        open={shareModalOpen}
        onClose={() => setShareModalOpen(false)}
        currentLineup={lineup}
        onImportLineup={handleLoadLineup}
      />

      <DatabaseModal
        open={databaseModalOpen}
        onClose={() => setDatabaseModalOpen(false)}
      />

      <AboutProjectsModal
        open={aboutModalOpen}
        onClose={() => setAboutModalOpen(false)}
      />
    </div>
  );
}

export default App;
