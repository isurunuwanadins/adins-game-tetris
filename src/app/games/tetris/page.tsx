'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import {
  Blocks,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Sun,
  Moon,
  Play,
  Pause,
  RotateCcw,
  RotateCw,
  Trophy,
  ArrowDownToLine,
} from 'lucide-react';

const COLS = 10;
const ROWS = 20;

type PieceKey = 'I' | 'O' | 'T' | 'S' | 'Z' | 'J' | 'L';

const SHAPES: Record<PieceKey, { shape: number[][]; color: string }> = {
  I: { shape: [[1, 1, 1, 1]], color: '#06B6D4' },
  O: { shape: [[1, 1], [1, 1]], color: '#EAB308' },
  T: { shape: [[0, 1, 0], [1, 1, 1]], color: '#A855F7' },
  S: { shape: [[0, 1, 1], [1, 1, 0]], color: '#10B981' },
  Z: { shape: [[1, 1, 0], [0, 1, 1]], color: '#EF4444' },
  J: { shape: [[1, 0, 0], [1, 1, 1]], color: '#2563EB' },
  L: { shape: [[0, 0, 1], [1, 1, 1]], color: '#F97316' },
};

const KEYS: PieceKey[] = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];

interface ActivePiece {
  key: PieceKey;
  matrix: number[][];
  color: string;
  x: number;
  y: number;
}

function createEmptyBoard(): (string | null)[][] {
  return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
}

function randomPiece(): ActivePiece {
  const key = KEYS[Math.floor(Math.random() * KEYS.length)];
  const def = SHAPES[key];
  return {
    key,
    matrix: def.shape.map((r) => [...r]),
    color: def.color,
    x: Math.floor((COLS - def.shape[0].length) / 2),
    y: 0,
  };
}

function rotateMatrix(m: number[][]): number[][] {
  const rows = m.length;
  const cols = m[0].length;
  return Array.from({ length: cols }, (_, c) =>
    Array.from({ length: rows }, (_, r) => m[rows - 1 - r][c])
  );
}

function collides(board: (string | null)[][], piece: ActivePiece, dx = 0, dy = 0, testMatrix = piece.matrix): boolean {
  for (let r = 0; r < testMatrix.length; r++) {
    for (let c = 0; c < testMatrix[r].length; c++) {
      if (!testMatrix[r][c]) continue;
      const nx = piece.x + c + dx;
      const ny = piece.y + r + dy;
      if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
      if (ny >= 0 && board[ny][nx] !== null) return true;
    }
  }
  return false;
}

export default function TetrisPage() {
  const [board, setBoard] = useState<(string | null)[][]>(() => createEmptyBoard());
  const [piece, setPiece] = useState<ActivePiece>(() => randomPiece());
  const [nextPiece, setNextPiece] = useState<ActivePiece>(() => randomPiece());
  const [score, setScore] = useState(0);
  const [lines, setLines] = useState(0);
  const [level, setLevel] = useState(1);
  const [highScore, setHighScore] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [gameOver, setGameOver] = useState(false);

  const [railCollapsed, setRailCollapsed] = useState(false);
  const [isDark, setIsDark] = useState(false);

  const stateRef = useRef({ board, piece, nextPiece, score, lines, level, highScore, isPlaying, gameOver });
  stateRef.current = { board, piece, nextPiece, score, lines, level, highScore, isPlaying, gameOver };

  useEffect(() => {
    setIsDark(document.documentElement.classList.contains('dark'));
    try {
      const saved = localStorage.getItem('tetris_best_score');
      if (saved) setHighScore(Number(saved) || 0);
    } catch {}
  }, []);

  const toggleTheme = () => {
    const next = !isDark;
    setIsDark(next);
    document.documentElement.classList.toggle('dark', next);
    try {
      localStorage.setItem('theme', next ? 'dark' : 'light');
    } catch {}
  };

  const resetGame = () => {
    setBoard(createEmptyBoard());
    setPiece(randomPiece());
    setNextPiece(randomPiece());
    setScore(0);
    setLines(0);
    setLevel(1);
    setGameOver(false);
    setIsPlaying(true);
  };

  const lockPiece = useCallback((currBoard: (string | null)[][], currPiece: ActivePiece) => {
    const merged = currBoard.map((r) => [...r]);
    for (let r = 0; r < currPiece.matrix.length; r++) {
      for (let c = 0; c < currPiece.matrix[r].length; c++) {
        if (!currPiece.matrix[r][c]) continue;
        const ny = currPiece.y + r;
        const nx = currPiece.x + c;
        if (ny >= 0 && ny < ROWS && nx >= 0 && nx < COLS) {
          merged[ny][nx] = currPiece.color;
        }
      }
    }

    const kept = merged.filter((row) => row.some((cell) => cell === null));
    const cleared = ROWS - kept.length;
    const newRows = Array.from({ length: cleared }, () => Array(COLS).fill(null));
    const finalBoard = [...newRows, ...kept];

    const linePts = [0, 100, 300, 500, 800][cleared] || 800;
    const { score: s, lines: l, level: lv, highScore: hs, nextPiece: np } = stateRef.current;
    const nextLines = l + cleared;
    const nextLevel = Math.floor(nextLines / 10) + 1;
    const nextScore = s + linePts * lv;

    setBoard(finalBoard);
    setLines(nextLines);
    setLevel(nextLevel);
    setScore(nextScore);

    if (nextScore > hs) {
      setHighScore(nextScore);
      try {
        localStorage.setItem('tetris_best_score', String(nextScore));
      } catch {}
    }

    const spawned = np;
    setNextPiece(randomPiece());
    if (collides(finalBoard, spawned, 0, 0)) {
      setPiece(spawned);
      setGameOver(true);
      setIsPlaying(false);
    } else {
      setPiece(spawned);
    }
  }, []);

  const stepDown = useCallback(() => {
    const { board: b, piece: p, isPlaying: playing, gameOver: go } = stateRef.current;
    if (!playing || go) return;
    if (!collides(b, p, 0, 1)) {
      setPiece({ ...p, y: p.y + 1 });
    } else {
      lockPiece(b, p);
    }
  }, [lockPiece]);

  const moveHorizontal = useCallback((dx: number) => {
    const { board: b, piece: p, isPlaying: playing, gameOver: go } = stateRef.current;
    if (!playing || go) return;
    if (!collides(b, p, dx, 0)) {
      setPiece({ ...p, x: p.x + dx });
    }
  }, []);

  const rotatePiece = useCallback(() => {
    const { board: b, piece: p, isPlaying: playing, gameOver: go } = stateRef.current;
    if (!playing || go) return;
    const rotated = rotateMatrix(p.matrix);
    for (const kick of [0, -1, 1, -2, 2]) {
      if (!collides(b, p, kick, 0, rotated)) {
        setPiece({ ...p, x: p.x + kick, matrix: rotated });
        return;
      }
    }
  }, []);

  const hardDrop = useCallback(() => {
    const { board: b, piece: p, isPlaying: playing, gameOver: go } = stateRef.current;
    if (!playing || go) return;
    let dy = 0;
    while (!collides(b, p, 0, dy + 1)) dy++;
    lockPiece(b, { ...p, y: p.y + dy });
  }, [lockPiece]);

  useEffect(() => {
    if (!isPlaying || gameOver) return;
    const speed = Math.max(110, 680 - (level - 1) * 55);
    const id = setInterval(stepDown, speed);
    return () => clearInterval(id);
  }, [isPlaying, gameOver, level, stepDown]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!stateRef.current.isPlaying || stateRef.current.gameOver) return;
      if (e.key === 'ArrowLeft' || e.key === 'a') {
        e.preventDefault();
        moveHorizontal(-1);
      } else if (e.key === 'ArrowRight' || e.key === 'd') {
        e.preventDefault();
        moveHorizontal(1);
      } else if (e.key === 'ArrowDown' || e.key === 's') {
        e.preventDefault();
        stepDown();
      } else if (e.key === 'ArrowUp' || e.key === 'w') {
        e.preventDefault();
        rotatePiece();
      } else if (e.key === ' ') {
        e.preventDefault();
        hardDrop();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [moveHorizontal, stepDown, rotatePiece, hardDrop]);

  // Compute ghost piece y
  let ghostY = piece.y;
  while (!collides(board, piece, 0, ghostY - piece.y + 1)) ghostY++;

  return (
    <div className="fixed inset-0 z-[90] w-full h-[100dvh] overflow-hidden flex flex-col bg-[#F3F5F8] dark:bg-[#0B0F17] text-[#0F172A] dark:text-slate-100 transition-colors">
      <header className="h-[52px] shrink-0 bg-white dark:bg-[#111827] border-b border-[#E5E7EB] dark:border-slate-800 px-3 sm:px-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link
            href="/games"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#F8FAFC] dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 hover:bg-[#EFF6FF] dark:hover:bg-slate-700 text-[12px] font-semibold shrink-0"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Back to Arcade</span>
            <span className="sm:hidden">Arcade</span>
          </Link>
          <div className="min-w-0">
            <div className="text-[14px] font-bold truncate flex items-center gap-1.5">
              <Blocks className="w-4 h-4 text-[#2563EB] shrink-0" />
              Tetris Classic Studio
            </div>
            <div className="text-[11px] text-[#94A3B8] truncate">
              Level {level} • {lines} Lines • Ghost Piece &amp; Hard Drop • 100% Offline
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <div className="hidden sm:flex items-center gap-2 px-2.5 py-1 rounded-lg bg-[#F8FAFC] dark:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700 text-xs font-mono font-bold">
            <span className="text-[#2563EB]">Score: {score}</span>
            <span className="text-slate-400">•</span>
            <span className="text-amber-500">Best: {highScore}</span>
          </div>
          {!gameOver && (
            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              className={`px-3 py-1.5 rounded-lg text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer ${isPlaying ? 'bg-amber-600' : 'bg-emerald-600'}`}
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{isPlaying ? 'Pause' : 'Start'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={resetGame}
            className="px-2.5 py-1.5 rounded-lg bg-[#F8FAFC] dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 text-xs font-semibold flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Reset</span>
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            className="p-2 rounded-lg bg-[#F8FAFC] dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 cursor-pointer"
          >
            {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-600" />}
          </button>
        </div>
      </header>

      <div className="flex-1 flex overflow-hidden">
        <aside className={`hidden md:flex flex-col shrink-0 bg-white dark:bg-[#111827] border-r border-[#E5E7EB] dark:border-slate-800 transition-all duration-200 ${railCollapsed ? 'w-[52px]' : 'w-[252px]'}`}>
          <div className="p-2.5 border-b border-[#E5E7EB] dark:border-slate-800 flex items-center justify-between">
            {!railCollapsed && (
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-1.5">Next &amp; Stats</span>
            )}
            <button type="button" onClick={() => setRailCollapsed((v) => !v)} className="p-1.5 rounded-lg hover:bg-[#F8FAFC] dark:hover:bg-slate-800 text-slate-500 ml-auto cursor-pointer">
              {railCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>
          </div>
          {!railCollapsed && (
            <div className="flex-1 overflow-y-auto p-3 space-y-4 text-xs">
              <div className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-slate-800/60 border border-[#E5E7EB] dark:border-slate-700 space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Next Piece</div>
                <div className="flex justify-center py-2">
                  <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${nextPiece.matrix[0].length}, 18px)` }}>
                    {nextPiece.matrix.flatMap((row, r) =>
                      row.map((val, c) => (
                        <div
                          key={`${r}-${c}`}
                          className="w-[18px] h-[18px] rounded-[3px]"
                          style={{ backgroundColor: val ? nextPiece.color : 'transparent' }}
                        />
                      ))
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="p-2.5 rounded-xl bg-[#F8FAFC] dark:bg-slate-800/60 border border-[#E5E7EB] dark:border-slate-700">
                  <div className="text-[10px] text-slate-400 uppercase font-bold">Level</div>
                  <div className="text-lg font-black font-mono text-[#2563EB]">{level}</div>
                </div>
                <div className="p-2.5 rounded-xl bg-[#F8FAFC] dark:bg-slate-800/60 border border-[#E5E7EB] dark:border-slate-700">
                  <div className="text-[10px] text-slate-400 uppercase font-bold">Lines</div>
                  <div className="text-lg font-black font-mono text-emerald-500">{lines}</div>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-slate-800/60 border border-[#E5E7EB] dark:border-slate-700 space-y-1">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <Trophy className="w-3.5 h-3.5 text-amber-500" /> Best Score
                </div>
                <div className="text-lg font-black font-mono text-amber-500">{highScore}</div>
              </div>

              <div className="p-3 rounded-xl bg-[#EFF6FF] dark:bg-blue-600/10 border border-[#2563EB]/20 text-[11px] text-slate-600 dark:text-slate-300 space-y-1">
                <div><strong>← / →</strong> Move</div>
                <div><strong>↑</strong> Rotate</div>
                <div><strong>↓</strong> Soft Drop</div>
                <div><strong>Space</strong> Hard Drop</div>
              </div>
            </div>
          )}
        </aside>

        <main className="flex-1 flex flex-col items-center justify-center p-3 sm:p-5 overflow-y-auto select-none">
          <div className="p-3 rounded-2xl bg-[#0F172A] border-4 border-slate-700 shadow-2xl relative">
            <div className="grid gap-[1px] bg-slate-800" style={{ gridTemplateColumns: `repeat(${COLS}, minmax(0, 1fr))` }}>
              {Array.from({ length: ROWS * COLS }).map((_, idx) => {
                const r = Math.floor(idx / COLS);
                const c = idx % COLS;
                let cellColor = board[r][c];
                let isGhost = false;

                // Active piece overlay
                const pr = r - piece.y;
                const pc = c - piece.x;
                if (pr >= 0 && pr < piece.matrix.length && pc >= 0 && pc < piece.matrix[0].length && piece.matrix[pr][pc]) {
                  cellColor = piece.color;
                } else {
                  const gr = r - ghostY;
                  if (gr >= 0 && gr < piece.matrix.length && pc >= 0 && pc < piece.matrix[0].length && piece.matrix[gr][pc] && !cellColor) {
                    isGhost = true;
                  }
                }

                return (
                  <div
                    key={idx}
                    className="w-5 h-5 sm:w-6 sm:h-6 rounded-[2px]"
                    style={{
                      backgroundColor: cellColor || (isGhost ? `${piece.color}33` : '#0B0F17'),
                      border: isGhost ? `1px dashed ${piece.color}` : undefined,
                    }}
                  />
                );
              })}
            </div>

            {(!isPlaying || gameOver) && (
              <div className="absolute inset-0 bg-black/75 backdrop-blur-xs flex flex-col items-center justify-center gap-3 text-white p-4 text-center rounded-xl">
                <div className="text-xl font-black">{gameOver ? 'Game Over!' : 'Tetris Ready'}</div>
                {gameOver && <div className="text-xs font-mono text-amber-400">Final Score: {score}</div>}
                <button
                  type="button"
                  onClick={gameOver ? resetGame : () => setIsPlaying(true)}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" /> {gameOver ? 'Play Again' : 'Start Game'}
                </button>
              </div>
            )}
          </div>

          {/* Touch / On-screen controls */}
          <div className="flex items-center gap-2 mt-3">
            <button type="button" onClick={() => moveHorizontal(-1)} className="p-2.5 rounded-xl bg-white dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 cursor-pointer"><ChevronLeft className="w-4 h-4" /></button>
            <button type="button" onClick={rotatePiece} className="p-2.5 rounded-xl bg-white dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 cursor-pointer"><RotateCw className="w-4 h-4" /></button>
            <button type="button" onClick={stepDown} className="p-2.5 rounded-xl bg-white dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 cursor-pointer"><ChevronDown className="w-4 h-4" /></button>
            <button type="button" onClick={() => moveHorizontal(1)} className="p-2.5 rounded-xl bg-white dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 cursor-pointer"><ChevronRight className="w-4 h-4" /></button>
            <button type="button" onClick={hardDrop} className="px-3 py-2.5 rounded-xl bg-[#2563EB] text-white text-xs font-bold flex items-center gap-1 cursor-pointer"><ArrowDownToLine className="w-4 h-4" /> Drop</button>
          </div>
        </main>
      </div>
    </div>
  );
}

// Copyright (c) 2026 Isuru Sameera (https://adins.lk)
