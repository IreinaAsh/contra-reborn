import { useCallback, useEffect, useRef, useState } from 'react';
import { soundEngine } from './audio/soundEngine';
import { ForgeModal } from './components/ForgeModal';
import { GameHud } from './components/GameHud';
import { LeaderboardModal } from './components/LeaderboardModal';
import { OnlineLobbyModal } from './components/OnlineLobbyModal';
import { type RunSummary, StatusModal } from './components/StatusModal';
import { TitleScreen } from './components/TitleScreen';
import { GameSimulation } from './game/engine';
import { InputManager } from './game/inputManager';
import {
  type LeaderboardData,
  loadLeaderboards,
  recordRunToLeaderboards,
  saveLeaderboards,
} from './game/leaderboard';
import {
  bankRunLoot,
  buildRunLoadout,
  createFullArsenalSave,
  loadMetaSave,
  saveMetaSave,
} from './game/metaProgression';
import { getStageConfig } from './game/stages';
import type { GameMode, GameSnapshot, MetaSaveData, StageId } from './game/types';
import { WEAPON_DEFS } from './game/weapons';
import { MultiplayerClient } from './network/multiplayerClient';
import { HdContraRenderer } from './render/hdRenderer';
import { normalizeRoomCode, type RoomStatePayload } from './shared/protocol';

type ScreenState = 'title' | 'playing' | 'paused' | 'gameover';

const BEST_SCORE_KEY = 'contra_hd_best_score_v1';
const INFINITE_LIVES_KEY = 'contra_hd_infinite_lives_v1';
const HARD_MODE_KEY = 'contra_hd_hard_mode_v1';
const UNLOCK_ALL_ARSENAL_KEY = 'contra_hd_unlock_all_v1';
const SANDBOX_META_STORAGE_KEY = 'contra_hd_sandbox_meta_v1';

function loadBestScore(): number {
  try {
    const raw = window.localStorage.getItem(BEST_SCORE_KEY);
    return raw ? Math.max(0, parseInt(raw, 10) || 0) : 0;
  } catch {
    return 0;
  }
}

function saveBestScore(score: number): void {
  try {
    window.localStorage.setItem(BEST_SCORE_KEY, String(Math.round(score)));
  } catch {
    // ignore storage errors
  }
}

function loadInfiniteLives(): boolean {
  try {
    return window.localStorage.getItem(INFINITE_LIVES_KEY) === '1';
  } catch {
    return false;
  }
}

function saveInfiniteLives(enabled: boolean): void {
  try {
    window.localStorage.setItem(INFINITE_LIVES_KEY, enabled ? '1' : '0');
  } catch {
    // ignore storage errors
  }
}

function loadHardMode(): boolean {
  try {
    return window.localStorage.getItem(HARD_MODE_KEY) === '1';
  } catch {
    return false;
  }
}

function saveHardMode(enabled: boolean): void {
  try {
    window.localStorage.setItem(HARD_MODE_KEY, enabled ? '1' : '0');
  } catch {
    // ignore storage errors
  }
}

function loadUnlockAllArsenal(): boolean {
  try {
    return window.localStorage.getItem(UNLOCK_ALL_ARSENAL_KEY) === '1';
  } catch {
    return false;
  }
}

function saveUnlockAllArsenal(enabled: boolean): void {
  try {
    window.localStorage.setItem(UNLOCK_ALL_ARSENAL_KEY, enabled ? '1' : '0');
  } catch {
    // ignore storage errors
  }
}

function loadSandboxMetaSave(baseSave: MetaSaveData): MetaSaveData {
  try {
    const raw = window.localStorage.getItem(SANDBOX_META_STORAGE_KEY);
    if (!raw) return createFullArsenalSave(baseSave);
    const parsed = JSON.parse(raw) as MetaSaveData;
    return createFullArsenalSave(baseSave, parsed);
  } catch {
    return createFullArsenalSave(baseSave);
  }
}

function saveSandboxMetaSave(data: MetaSaveData): void {
  try {
    window.localStorage.setItem(SANDBOX_META_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage errors
  }
}

export default function App() {
  const [screen, setScreen] = useState<ScreenState>('title');
  const [mode, setMode] = useState<GameMode>('solo');
  const [selectedStage, setSelectedStage] = useState<StageId>(1);
  const [muted, setMuted] = useState(false);
  const [infiniteLives, setInfiniteLives] = useState<boolean>(() => loadInfiniteLives());
  const [hardMode, setHardMode] = useState<boolean>(() => loadHardMode());
  const [unlockAllArsenal, setUnlockAllArsenal] = useState<boolean>(() => loadUnlockAllArsenal());
  const [bestScore, setBestScore] = useState<number>(() => loadBestScore());
  const [metaSave, setMetaSave] = useState<MetaSaveData>(() => loadMetaSave());
  const [sandboxMetaSave, setSandboxMetaSave] = useState<MetaSaveData>(() =>
    loadSandboxMetaSave(loadMetaSave())
  );
  const [leaderboards, setLeaderboards] = useState<LeaderboardData>(() => loadLeaderboards());
  const [forgeOpen, setForgeOpen] = useState(false);
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);
  const [hudSnapshot, setHudSnapshot] = useState<GameSnapshot | null>(null);
  const [runSummary, setRunSummary] = useState<RunSummary | null>(null);

  // Online multiplayer lobby state
  const [lobbyOpen, setLobbyOpen] = useState(false);
  const [wsConnected, setWsConnected] = useState(false);
  const [wsConnecting, setWsConnecting] = useState(false);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [roomState, setRoomState] = useState<RoomStatePayload | null>(null);
  const [roomError, setRoomError] = useState<string | null>(null);
  const [initialInviteCode, setInitialInviteCode] = useState('');

  // Decoupled simulation & canvas refs (zero React re-renders per frame!)
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const simRef = useRef<GameSimulation | null>(null);
  const rendererRef = useRef<HdContraRenderer | null>(null);
  const inputRef = useRef<InputManager | null>(null);
  const mpRef = useRef<MultiplayerClient | null>(null);
  const platformsRef = useRef(getStageConfig(1).platforms);
  const platformsStageIdRef = useRef<StageId>(1);

  const screenRef = useRef<ScreenState>('title');
  const modeRef = useRef<GameMode>('solo');
  const selectedStageRef = useRef<StageId>(1);
  const lobbyOpenRef = useRef<boolean>(false);
  const forgeOpenRef = useRef<boolean>(false);
  const effectiveMetaSave = unlockAllArsenal ? sandboxMetaSave : metaSave;
  const metaSaveRef = useRef<MetaSaveData>(metaSave);
  const sandboxMetaSaveRef = useRef<MetaSaveData>(sandboxMetaSave);
  const unlockAllArsenalRef = useRef<boolean>(unlockAllArsenal);
  const effectiveMetaSaveRef = useRef<MetaSaveData>(effectiveMetaSave);
  const runUsedUnlockAllRef = useRef<boolean>(false);
  const leaderboardsRef = useRef<LeaderboardData>(leaderboards);
  const lootBankedRef = useRef<boolean>(false);
  const latestOnlineSnapshotRef = useRef<GameSnapshot | null>(null);
  const lastConsumedTickRef = useRef<number>(-1);
  const bestScoreRef = useRef<number>(bestScore);
  const infiniteLivesRef = useRef<boolean>(infiniteLives);
  const hardModeRef = useRef<boolean>(hardMode);
  const endBeatTimerRef = useRef<number | null>(null);

  const handleSelectStage = useCallback((stage: StageId) => {
    selectedStageRef.current = stage;
    setSelectedStage(stage);
  }, []);

  const handleUpdateMetaSave = useCallback((next: MetaSaveData) => {
    if (unlockAllArsenalRef.current) {
      sandboxMetaSaveRef.current = next;
      effectiveMetaSaveRef.current = next;
      setSandboxMetaSave(next);
      saveSandboxMetaSave(next);
      return;
    }
    metaSaveRef.current = next;
    effectiveMetaSaveRef.current = next;
    setMetaSave(next);
    saveMetaSave(next);
  }, []);

  const handleToggleUnlockAll = useCallback(() => {
    const nextEnabled = !unlockAllArsenalRef.current;
    unlockAllArsenalRef.current = nextEnabled;
    setUnlockAllArsenal(nextEnabled);
    saveUnlockAllArsenal(nextEnabled);
    if (nextEnabled) {
      const refreshed = createFullArsenalSave(metaSaveRef.current, sandboxMetaSaveRef.current);
      sandboxMetaSaveRef.current = refreshed;
      effectiveMetaSaveRef.current = refreshed;
      setSandboxMetaSave(refreshed);
      saveSandboxMetaSave(refreshed);
    } else {
      effectiveMetaSaveRef.current = metaSaveRef.current;
    }
  }, []);

  const handleToggleInfiniteLives = useCallback(() => {
    const next = !infiniteLivesRef.current;
    infiniteLivesRef.current = next;
    setInfiniteLives(next);
    saveInfiniteLives(next);
    if (simRef.current && modeRef.current !== 'online2p') {
      simRef.current.setInfiniteLives(next);
      setHudSnapshot(simRef.current.getSnapshot());
    }
  }, []);

  const handleToggleHardMode = useCallback(() => {
    const next = !hardModeRef.current;
    hardModeRef.current = next;
    setHardMode(next);
    saveHardMode(next);
  }, []);

  useEffect(() => {
    lobbyOpenRef.current = lobbyOpen;
  }, [lobbyOpen]);

  useEffect(() => {
    forgeOpenRef.current = forgeOpen;
  }, [forgeOpen]);

  useEffect(() => {
    screenRef.current = screen;
    document.body.dataset.state = screen;
  }, [screen]);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    bestScoreRef.current = bestScore;
  }, [bestScore]);

  const clearEndBeat = () => {
    if (endBeatTimerRef.current !== null) {
      window.clearTimeout(endBeatTimerRef.current);
      endBeatTimerRef.current = null;
    }
  };

  const buildSummary = useCallback(
    (snap: GameSnapshot, outcome: 'paused' | 'victory' | 'gameover'): RunSummary => {
      const combinedScore =
        snap.players[0].score + (snap.players[1].active ? snap.players[1].score : 0);
      const nextBest = Math.max(bestScoreRef.current, combinedScore);
      if (nextBest > bestScoreRef.current) {
        bestScoreRef.current = nextBest;
        setBestScore(nextBest);
        saveBestScore(nextBest);
      }

      let bonusCells = 0;
      let recordedToLeaderboard = false;
      const usedInfiniteLives = Boolean(snap.usedInfiniteLives || snap.infiniteLives);
      const usedUnlockAll = Boolean(runUsedUnlockAllRef.current || unlockAllArsenalRef.current);
      if (outcome !== 'paused' && !lootBankedRef.current) {
        lootBankedRef.current = true;
        const activeSave = effectiveMetaSaveRef.current;
        bonusCells =
          outcome === 'victory' ? 55 + activeSave.difficultyTier * 20 : 0;
        const nextSave = bankRunLoot(activeSave, snap);
        handleUpdateMetaSave(nextSave);

        const activeWepType =
          snap.players[0].weapons[snap.players[0].activeWeaponIndex]?.type ?? 'rifle';
        const lbRes = recordRunToLeaderboards(leaderboardsRef.current, {
          stageId: snap.stageId,
          stageShortName: snap.stageShortName,
          cells: snap.runLoot.cells + bonusCells,
          score: combinedScore,
          kills: snap.totalKills,
          clearTimeSec: snap.time,
          outcome,
          weaponName: WEAPON_DEFS[activeWepType]?.shortName ?? '突击步枪',
          difficultyTier: snap.difficultyTier,
          runNumber: snap.runNumber,
          usedInfiniteLives,
          usedUnlockAll,
        });
        if (lbRes.recordedCells || lbRes.recordedClear) {
          leaderboardsRef.current = lbRes.data;
          setLeaderboards(lbRes.data);
          saveLeaderboards(lbRes.data);
          recordedToLeaderboard = true;
        }
      }

      const maxLv = Math.max(
        snap.players[0].weapons[0].level,
        snap.players[0].weapons[1].level,
        snap.players[1].active ? snap.players[1].weapons[0].level : 1,
        snap.players[1].active ? snap.players[1].weapons[1].level : 1
      );
      return {
        outcome,
        stageId: snap.stageId,
        stageName: snap.stageName,
        hasNextStage: snap.stageId < 10,
        score: combinedScore,
        bestScore: nextBest,
        totalKills: snap.totalKills,
        clearTimeSec: snap.time,
        zoneName: snap.zoneName,
        maxWeaponLevel: maxLv,
        runLoot: {
          cells: snap.runLoot.cells,
          materials: { ...snap.runLoot.materials },
        },
        bonusCells,
        difficultyTier: snap.difficultyTier,
        runNumber: snap.runNumber,
        usedInfiniteLives,
        usedUnlockAll,
        recordedToLeaderboard,
        hardMode: Boolean(snap.hardMode),
      };
    },
    [handleUpdateMetaSave]
  );

  const launchLocalGame = useCallback(
    (
      nextMode: 'solo' | 'local2p',
      stageOverride?: StageId,
      warpBoss = false,
      hardOverride?: boolean
    ) => {
      clearEndBeat();
      soundEngine.unlock();
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      inputRef.current?.clearAll();
      rendererRef.current?.particles.clear();

      const stageToRun = stageOverride ?? selectedStageRef.current;
      selectedStageRef.current = stageToRun;
      setSelectedStage(stageToRun);
      runUsedUnlockAllRef.current = unlockAllArsenalRef.current;
      const runHardMode = hardOverride ?? hardModeRef.current;

      const loadout = buildRunLoadout(
        effectiveMetaSaveRef.current,
        infiniteLivesRef.current,
        stageToRun,
        runHardMode
      );
      const sim = new GameSimulation(nextMode, '比尔 P1', '兰斯 P2', loadout);
      if (warpBoss) {
        sim.warpToBossArena();
      }
      simRef.current = sim;
      platformsRef.current = sim.platforms;
      platformsStageIdRef.current = sim.stageId;
      lootBankedRef.current = false;
      latestOnlineSnapshotRef.current = null;
      lastConsumedTickRef.current = -1;

      setMode(nextMode);
      modeRef.current = nextMode;
      setLobbyOpen(false);
      setForgeOpen(false);
      setLeaderboardOpen(false);
      setRunSummary(null);
      setHudSnapshot(sim.getSnapshot());
      setScreen('playing');
      screenRef.current = 'playing';
      document.body.dataset.state = 'playing';
    },
    []
  );

  const ensureMultiplayerConnected = useCallback(async () => {
    if (!mpRef.current) {
      const mp = new MultiplayerClient();
      mp.setCallbacks({
        onOpen: () => {
          setWsConnected(true);
          setWsConnecting(false);
          setRoomError(null);
        },
        onClose: () => {
          setWsConnected(false);
          setWsConnecting(false);
        },
        onLatency: (ms) => setLatencyMs(ms),
        onRoomState: (room) => {
          setRoomState(room);
          setRoomError(null);
        },
        onError: (message) => setRoomError(message),
        onGameStarted: () => {
          clearEndBeat();
          soundEngine.unlock();
          if (document.activeElement instanceof HTMLElement) {
            document.activeElement.blur();
          }
          inputRef.current?.clearAll();
          rendererRef.current?.particles.clear();
          lootBankedRef.current = false;
          latestOnlineSnapshotRef.current = null;
          lastConsumedTickRef.current = -1;
          setMode('online2p');
          modeRef.current = 'online2p';
          setLobbyOpen(false);
          setForgeOpen(false);
          setRunSummary(null);
          setScreen('playing');
          screenRef.current = 'playing';
          document.body.dataset.state = 'playing';
        },
        onSnapshot: (snap) => {
          latestOnlineSnapshotRef.current = snap;
        },
      });
      mpRef.current = mp;
    }

    if (!mpRef.current.isConnected()) {
      setWsConnecting(true);
      setRoomError(null);
      try {
        await mpRef.current.connect();
      } catch (err) {
        setWsConnecting(false);
        setRoomError(err instanceof Error ? err.message : '连接失败');
      }
    }
  }, []);

  const handleOpenOnlineLobby = useCallback(() => {
    soundEngine.unlock();
    setForgeOpen(false);
    setLobbyOpen(true);
    ensureMultiplayerConnected();
  }, [ensureMultiplayerConnected]);

  const handleOpenForge = useCallback(() => {
    soundEngine.unlock();
    setLobbyOpen(false);
    setForgeOpen(true);
  }, []);

  const handleTogglePause = useCallback(() => {
    if (screenRef.current === 'playing') {
      const snap =
        modeRef.current === 'online2p'
          ? latestOnlineSnapshotRef.current
          : simRef.current?.getSnapshot() ?? null;
      if (snap) {
        setRunSummary(buildSummary(snap, 'paused'));
      }
      inputRef.current?.clearAll();
      setScreen('paused');
    } else if (screenRef.current === 'paused') {
      inputRef.current?.clearAll();
      setRunSummary(null);
      setScreen('playing');
    }
  }, [buildSummary]);

  const handleRestart = useCallback(() => {
    if (modeRef.current === 'online2p') {
      lootBankedRef.current = false;
      mpRef.current?.restartGame();
      setRunSummary(null);
      setForgeOpen(false);
      setScreen('playing');
      return;
    }
    launchLocalGame(modeRef.current === 'local2p' ? 'local2p' : 'solo');
  }, [launchLocalGame]);

  const handleBackToTitle = useCallback(() => {
    clearEndBeat();
    if (modeRef.current === 'online2p') {
      mpRef.current?.leaveRoom();
      setRoomState(null);
    }
    inputRef.current?.clearAll();
    setRunSummary(null);
    setForgeOpen(false);
    setScreen('title');
    document.body.dataset.state = 'title';
  }, []);

  const handleToggleMute = useCallback(() => {
    const next = soundEngine.toggleMute();
    setMuted(next);
  }, []);

  const handleNextStage = useCallback(() => {
    const nextStage = Math.min(10, selectedStageRef.current + 1) as StageId;
    launchLocalGame(modeRef.current === 'local2p' ? 'local2p' : 'solo', nextStage);
  }, [launchLocalGame]);

  // Mount isolated 60fps canvas loop, ResizeObserver, InputManager, and URL query hooks ONCE
  useEffect(() => {
    const input = new InputManager();
    const detachInput = input.attach();
    inputRef.current = input;
    const renderer = new HdContraRenderer();
    rendererRef.current = renderer;

    // Handle ?autostart=1&stage=1..10&boss=1&hard=1 or ?room=XXXX query params
    const params = new URLSearchParams(window.location.search);
    const stageParam = Number.parseInt(params.get('stage') || '', 10);
    const validStage: StageId =
      stageParam >= 1 && stageParam <= 10 ? (stageParam as StageId) : 1;
    if (stageParam >= 1 && stageParam <= 10) {
      selectedStageRef.current = validStage;
      setSelectedStage(validStage);
    }
    const hardParam = params.get('hard');
    const hardOverride =
      hardParam === '1' ? true : hardParam === '0' ? false : undefined;
    if (hardOverride !== undefined) {
      hardModeRef.current = hardOverride;
      setHardMode(hardOverride);
    }
    if (params.get('autostart') === '1') {
      launchLocalGame('solo', validStage, params.get('boss') === '1', hardOverride);
    } else {
      const invite = normalizeRoomCode(params.get('room') || '');
      if (invite.length === 4) {
        setInitialInviteCode(invite);
        setLobbyOpen(true);
        ensureMultiplayerConnected();
      }
    }

    // Global shortcut listener (Enter/Space on Title, P/Esc Pause, M Mute, R Restart)
    const onGlobalKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }
      if (e.code === 'KeyM') {
        handleToggleMute();
        return;
      }
      if (forgeOpenRef.current) {
        if (e.code === 'Escape') {
          e.preventDefault();
          setForgeOpen(false);
        }
        return;
      }
      if (screenRef.current === 'title' && !lobbyOpenRef.current) {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          launchLocalGame('solo');
        }
        return;
      }
      if (screenRef.current === 'playing' || screenRef.current === 'paused') {
        if (e.code === 'Escape' || e.code === 'KeyP') {
          e.preventDefault();
          handleTogglePause();
        } else if (e.code === 'KeyR' && screenRef.current === 'playing') {
          e.preventDefault();
          handleRestart();
        }
      }
    };
    window.addEventListener('keydown', onGlobalKeyDown);

    // ResizeObserver for crisp DPR-aware full-viewport canvas
    const syncCanvasSize = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(320, Math.round(rect.width * dpr));
      const h = Math.max(200, Math.round(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
    };

    const ro = new ResizeObserver(syncCanvasSize);
    if (canvasRef.current) ro.observe(canvasRef.current);
    syncCanvasSize();

    // Isolated 60Hz Simulation + Rendering RAF Loop
    let rafId = 0;
    let lastTime = performance.now();
    let hudSyncAccum = 0;
    let hudPickupDebounce = 0;
    let netSendAccum = 0;
    let cachedCtx: CanvasRenderingContext2D | null = null;
    let cachedCanvas: HTMLCanvasElement | null = null;

    const frame = (now: number) => {
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(Math.max(rawDt, 0), 0.05);

      const canvas = canvasRef.current;
      const curScreen = screenRef.current;

      if (canvas && curScreen !== 'title') {
        if (canvas !== cachedCanvas || !cachedCtx) {
          cachedCanvas = canvas;
          cachedCtx = canvas.getContext('2d', { alpha: false });
        }
        const ctx = cachedCtx;
        if (ctx) {
          let snapshot: GameSnapshot | null = null;

          if (modeRef.current === 'online2p') {
            if (curScreen === 'playing') {
              netSendAccum += dt;
              const [localInput] = input.sampleInputs('online2p');
              const hasEdge =
                localInput.jumpJustPressed ||
                localInput.shootJustPressed ||
                localInput.swapJustPressed ||
                localInput.meleeJustPressed ||
                localInput.dodgeJustPressed ||
                localInput.grappleJustPressed ||
                localInput.useItemJustPressed;
              if (hasEdge || netSendAccum >= 1 / 30) {
                netSendAccum = 0;
                mpRef.current?.sendInput(localInput);
              }
            }
            snapshot = latestOnlineSnapshotRef.current;
            if (snapshot && snapshot.tick !== lastConsumedTickRef.current) {
              lastConsumedTickRef.current = snapshot.tick;
              if (snapshot.stageId !== platformsStageIdRef.current) {
                platformsRef.current = getStageConfig(snapshot.stageId).platforms;
                platformsStageIdRef.current = snapshot.stageId;
              }
              for (const plat of platformsRef.current) {
                if (!plat.moveAxis) continue;
                const offset =
                  Math.sin(snapshot.time * (plat.moveSpeed ?? 1.5) + (plat.movePhase ?? 0)) *
                  (plat.moveAmp ?? 100);
                if (plat.moveAxis === 'x' && plat.baseX !== undefined) plat.x = plat.baseX + offset;
                if (plat.moveAxis === 'y' && plat.baseY !== undefined) plat.y = plat.baseY + offset;
              }
              renderer.consumeEvents(snapshot.events);
              soundEngine.playEvents(snapshot.events);
            }
          } else if (simRef.current) {
            if (curScreen === 'playing') {
              const inputs = input.sampleInputs(modeRef.current);
              snapshot = simRef.current.stepLocal(dt, inputs);
              renderer.consumeEvents(snapshot.events);
              soundEngine.playEvents(snapshot.events);
            } else {
              snapshot = simRef.current.getRenderView();
            }
          }

          if (snapshot && curScreen !== 'paused') {
            const viewW = renderer.render(
              ctx,
              canvas.width,
              canvas.height,
              snapshot,
              platformsRef.current,
              dt
            );
            if (simRef.current) {
              simRef.current.viewWidth = viewW;
            }

            // Detect Victory / Game Over transition with brief final impact beat
            if (
              curScreen === 'playing' &&
              (snapshot.status === 'victory' || snapshot.status === 'gameover') &&
              endBeatTimerRef.current === null
            ) {
              const frozenSnap =
                modeRef.current === 'online2p'
                  ? snapshot
                  : (simRef.current?.getSnapshot() ?? snapshot);
              const frozen = buildSummary(frozenSnap, snapshot.status);
              endBeatTimerRef.current = window.setTimeout(() => {
                endBeatTimerRef.current = null;
                setRunSummary(frozen);
                setScreen('gameover');
                document.body.dataset.state = 'gameover';
              }, 520);
            }

            // Throttled HUD sync (~7Hz), immediate on critical state events, debounced on burst pickups
            hudSyncAccum += dt;
            hudPickupDebounce += dt;
            let hasCriticalHudEvent = false;
            let hasPickupHudEvent = false;
            for (const ev of snapshot.events) {
              if (
                ev.type === 'levelup' ||
                ev.type === 'weapon_swap' ||
                ev.type === 'parry' ||
                ev.type === 'shield_shatter' ||
                ev.type === 'player_hurt' ||
                ev.type === 'boss_wake' ||
                ev.type === 'boss_phase' ||
                ev.type === 'boss_defeat' ||
                ev.type === 'victory' ||
                ev.type === 'gameover'
              ) {
                hasCriticalHudEvent = true;
                break;
              }
              if (ev.type === 'pickup' || ev.type === 'cell_pickup') {
                hasPickupHudEvent = true;
              }
            }
            const shouldSyncHud =
              hudSyncAccum >= 0.14 ||
              hasCriticalHudEvent ||
              (hasPickupHudEvent && hudPickupDebounce >= 0.06);
            if (shouldSyncHud) {
              hudSyncAccum = 0;
              if (hasPickupHudEvent) hudPickupDebounce = 0;
              setHudSnapshot(
                modeRef.current === 'online2p'
                  ? snapshot
                  : (simRef.current?.getSnapshot() ?? snapshot)
              );
            }
          }
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      detachInput();
      window.removeEventListener('keydown', onGlobalKeyDown);
      mpRef.current?.disconnect();
      clearEndBeat();
    };
  }, [
    buildSummary,
    ensureMultiplayerConnected,
    handleRestart,
    handleToggleMute,
    handleTogglePause,
    launchLocalGame,
  ]);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0b1016]">
      {/* Isolated Full-Viewport Game Canvas */}
      <canvas
        ref={canvasRef}
        data-testid="game-canvas"
        className={`block w-full h-full ${screen === 'title' ? 'hidden' : 'block'}`}
      />

      {/* Title Screen */}
      {screen === 'title' && (
        <TitleScreen
          bestScore={bestScore}
          metaSave={effectiveMetaSave}
          selectedStage={selectedStage}
          onSelectStage={handleSelectStage}
          infiniteLives={infiniteLives}
          onToggleInfiniteLives={handleToggleInfiniteLives}
          hardMode={hardMode}
          onToggleHardMode={handleToggleHardMode}
          unlockAllArsenal={unlockAllArsenal}
          onToggleUnlockAll={handleToggleUnlockAll}
          onStartSolo={() => launchLocalGame('solo')}
          onStartLocal2P={() => launchLocalGame('local2p')}
          onOpenOnlineLobby={handleOpenOnlineLobby}
          onOpenForge={handleOpenForge}
          onOpenLeaderboard={() => setLeaderboardOpen(true)}
          paused={forgeOpen || lobbyOpen || leaderboardOpen}
        />
      )}

      {/* Online 2P Multiplayer Room Lobby */}
      {lobbyOpen && screen === 'title' && (
        <OnlineLobbyModal
          connected={wsConnected}
          connecting={wsConnecting}
          latencyMs={latencyMs}
          room={roomState}
          error={roomError}
          initialRoomCode={initialInviteCode}
          onClose={() => {
            setLobbyOpen(false);
            setRoomError(null);
          }}
          onCreateRoom={(name) => mpRef.current?.createRoom(name)}
          onJoinRoom={(code, name) => mpRef.current?.joinRoom(code, name)}
          onLeaveRoom={() => {
            mpRef.current?.leaveRoom();
            setRoomState(null);
          }}
          onStartOnlineGame={() => mpRef.current?.startGame()}
        />
      )}

      {/* Active Gameplay HUD */}
      {(screen === 'playing' || screen === 'paused') && hudSnapshot && (
        <GameHud
          snapshot={hudSnapshot}
          muted={muted}
          roomCode={mode === 'online2p' ? roomState?.roomCode ?? null : null}
          latencyMs={mode === 'online2p' ? latencyMs : null}
          grappleLevel={effectiveMetaSave.mobility.grappleHook}
          maxAirJumps={effectiveMetaSave.mobility.doubleJump}
          onToggleInfiniteLives={mode !== 'online2p' ? handleToggleInfiniteLives : undefined}
          onToggleMute={handleToggleMute}
          onPause={handleTogglePause}
          onRestart={handleRestart}
          onTouchInput={(btn, down) => inputRef.current?.setTouchButton(btn, down)}
        />
      )}

      {/* Pause / Victory / Game Over Modal */}
      {(screen === 'paused' || screen === 'gameover') &&
        runSummary &&
        !forgeOpen &&
        !leaderboardOpen && (
          <StatusModal
            summary={runSummary}
            infiniteLives={mode !== 'online2p' ? infiniteLives : undefined}
            onToggleInfiniteLives={
              screen === 'paused' && mode !== 'online2p' ? handleToggleInfiniteLives : undefined
            }
            onResume={screen === 'paused' ? handleTogglePause : undefined}
            onNextStage={
              screen === 'gameover' &&
              runSummary.outcome === 'victory' &&
              runSummary.hasNextStage &&
              mode !== 'online2p'
                ? handleNextStage
                : undefined
            }
            onOpenForge={screen === 'gameover' ? handleOpenForge : undefined}
            onOpenLeaderboard={
              screen === 'gameover' ? () => setLeaderboardOpen(true) : undefined
            }
            onRestart={handleRestart}
            onBackToTitle={handleBackToTitle}
          />
        )}

      {/* Armory & Synthesis Forge Modal (accessible from Title or Post-Run!) */}
      {forgeOpen && (
        <ForgeModal
          save={effectiveMetaSave}
          onUpdateSave={handleUpdateMetaSave}
          unlockAllArsenal={unlockAllArsenal}
          onToggleUnlockAll={handleToggleUnlockAll}
          onClose={() => setForgeOpen(false)}
          onStartRun={() =>
            launchLocalGame(modeRef.current === 'local2p' ? 'local2p' : 'solo')
          }
        />
      )}

      {/* Standard Mode Leaderboards Modal (Cells & Speedrun Clears) */}
      {leaderboardOpen && (
        <LeaderboardModal
          data={leaderboards}
          onClose={() => setLeaderboardOpen(false)}
        />
      )}
    </div>
  );
}
