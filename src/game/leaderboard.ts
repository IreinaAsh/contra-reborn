import type { StageId } from './types';

export const LEADERBOARD_STORAGE_KEY = 'contra_hd_leaderboards_v1';
const MAX_CELL_RECORDS = 20;
const MAX_CLEAR_RECORDS = 30;

export interface CellLeaderboardEntry {
  id: string;
  stageId: StageId;
  stageShortName: string;
  cells: number;
  score: number;
  kills: number;
  clearTimeSec: number;
  outcome: 'victory' | 'gameover';
  weaponName: string;
  runNumber: number;
  timestamp: number;
}

export interface ClearLeaderboardEntry {
  id: string;
  stageId: StageId;
  stageShortName: string;
  clearTimeSec: number;
  cells: number;
  score: number;
  kills: number;
  weaponName: string;
  difficultyTier: number;
  runNumber: number;
  timestamp: number;
}

export interface LeaderboardData {
  cellRecords: CellLeaderboardEntry[];
  clearRecords: ClearLeaderboardEntry[];
}

export interface RecordRunLeaderboardInput {
  stageId: StageId;
  stageShortName: string;
  cells: number;
  score: number;
  kills: number;
  clearTimeSec: number;
  outcome: 'victory' | 'gameover';
  weaponName: string;
  difficultyTier: number;
  runNumber: number;
  usedInfiniteLives: boolean;
  usedUnlockAll?: boolean;
  timestamp?: number;
}

export function createEmptyLeaderboards(): LeaderboardData {
  return {
    cellRecords: [],
    clearRecords: [],
  };
}

export function formatStageTimer(seconds: number): string {
  const clamped = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const mins = Math.floor(clamped / 60);
  const secs = Math.floor(clamped % 60);
  const tenths = Math.floor((clamped * 10) % 10);
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}.${tenths}`;
}

export function recordRunToLeaderboards(
  current: LeaderboardData,
  input: RecordRunLeaderboardInput
): { data: LeaderboardData; recordedCells: boolean; recordedClear: boolean } {
  // Strictly exclude runs that used Infinite Lives or Full-Arsenal test mode.
  if (input.usedInfiniteLives || input.usedUnlockAll) {
    return { data: current, recordedCells: false, recordedClear: false };
  }

  const ts = input.timestamp ?? Date.now();
  const baseId = `${ts}-${input.stageId}-${input.runNumber}-${Math.round(input.score)}`;
  const cleanCells = Math.max(0, Math.round(input.cells));
  const cleanScore = Math.max(0, Math.round(input.score));
  const cleanTime = Math.max(0.1, Number(input.clearTimeSec.toFixed(2)));

  let cellRecords = current.cellRecords;
  let recordedCells = false;
  if (cleanCells > 0) {
    const entry: CellLeaderboardEntry = {
      id: `cell_${baseId}`,
      stageId: input.stageId,
      stageShortName: input.stageShortName,
      cells: cleanCells,
      score: cleanScore,
      kills: Math.max(0, Math.round(input.kills)),
      clearTimeSec: cleanTime,
      outcome: input.outcome,
      weaponName: input.weaponName,
      runNumber: input.runNumber,
      timestamp: ts,
    };
    cellRecords = [...current.cellRecords, entry]
      .sort((a, b) => {
        if (b.cells !== a.cells) return b.cells - a.cells;
        if (b.score !== a.score) return b.score - a.score;
        return a.clearTimeSec - b.clearTimeSec;
      })
      .slice(0, MAX_CELL_RECORDS);
    recordedCells = cellRecords.some((r) => r.id === entry.id);
  }

  let clearRecords = current.clearRecords;
  let recordedClear = false;
  if (input.outcome === 'victory') {
    const entry: ClearLeaderboardEntry = {
      id: `clear_${baseId}`,
      stageId: input.stageId,
      stageShortName: input.stageShortName,
      clearTimeSec: cleanTime,
      cells: cleanCells,
      score: cleanScore,
      kills: Math.max(0, Math.round(input.kills)),
      weaponName: input.weaponName,
      difficultyTier: input.difficultyTier,
      runNumber: input.runNumber,
      timestamp: ts,
    };
    clearRecords = [...current.clearRecords, entry]
      .sort((a, b) => {
        if (a.clearTimeSec !== b.clearTimeSec) return a.clearTimeSec - b.clearTimeSec;
        if (b.stageId !== a.stageId) return b.stageId - a.stageId;
        return b.cells - a.cells;
      })
      .slice(0, MAX_CLEAR_RECORDS);
    recordedClear = clearRecords.some((r) => r.id === entry.id);
  }

  return {
    data: { cellRecords, clearRecords },
    recordedCells,
    recordedClear,
  };
}

export function loadLeaderboards(): LeaderboardData {
  try {
    const raw = window.localStorage.getItem(LEADERBOARD_STORAGE_KEY);
    if (!raw) return createEmptyLeaderboards();
    const parsed = JSON.parse(raw) as Partial<LeaderboardData>;
    return {
      cellRecords: Array.isArray(parsed.cellRecords) ? parsed.cellRecords : [],
      clearRecords: Array.isArray(parsed.clearRecords) ? parsed.clearRecords : [],
    };
  } catch {
    return createEmptyLeaderboards();
  }
}

export function saveLeaderboards(data: LeaderboardData): void {
  try {
    window.localStorage.setItem(LEADERBOARD_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage quota errors
  }
}
