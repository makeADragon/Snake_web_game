import { useCallback, useEffect, useRef, useState } from "react";
import { sfx } from "./sound";

export const GRID = 21;
export const CELL = 30;
export const SIZE = GRID * CELL;

export type Vec = { x: number; y: number };
export type Difficulty = "easy" | "normal" | "hard";
export type Phase = "menu" | "playing" | "paused" | "gameover";

export interface DiffMeta {
  key: Difficulty;
  label: string;
  sub: string;
  desc: string;
  base: number;
  min: number;
  step: number;
  wrap: boolean;
  color: string;
}

export const DIFFS: Record<Difficulty, DiffMeta> = {
  easy: {
    key: "easy",
    label: "쉬움",
    sub: "EASY",
    desc: "벽을 통과하는 여유로운 모드",
    base: 170,
    min: 105,
    step: 4,
    wrap: true,
    color: "#3ef58c",
  },
  normal: {
    key: "normal",
    label: "보통",
    sub: "NORMAL",
    desc: "클래식 규칙 — 벽에 닿으면 끝",
    base: 125,
    min: 78,
    step: 3.5,
    wrap: false,
    color: "#ffd166",
  },
  hard: {
    key: "hard",
    label: "어려움",
    sub: "HARD",
    desc: "초고속 스피드, 베테랑 전용",
    base: 95,
    min: 60,
    step: 3,
    wrap: false,
    color: "#ff5d73",
  },
};

const BEST_KEY = "neon-snake-bests-v1";
const DIFF_KEY = "neon-snake-diff-v1";
const BONUS_TTL = 6500;

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  sq: boolean;
}

interface Popup {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  max: number;
}

interface World {
  snake: Vec[];
  prev: Vec[];
  dir: Vec;
  queue: Vec[];
  food: Vec;
  bonus: Vec | null;
  bonusExpiry: number;
  foods: number;
  score: number;
  interval: number;
  acc: number;
  gameTime: number;
  shake: number;
  flash: number;
  t: number;
  particles: Particle[];
  popups: Popup[];
  dSnake: Vec[];
  dPrev: Vec[];
  dDir: Vec;
  dFood: Vec;
  dAcc: number;
}

/* ---------- helpers ---------- */

const rnd = (n: number) => Math.floor(Math.random() * n);

function emptyCell(snake: Vec[], extra: Vec | null): Vec {
  const occ = new Set(snake.map((s) => s.x + "," + s.y));
  if (extra) occ.add(extra.x + "," + extra.y);
  const free: Vec[] = [];
  for (let y = 0; y < GRID; y++)
    for (let x = 0; x < GRID; x++) if (!occ.has(x + "," + y)) free.push({ x, y });
  return free.length ? free[rnd(free.length)] : { x: -1, y: -1 };
}

function resetDemo(w: World) {
  const y = 3 + rnd(GRID - 6);
  w.dSnake = [
    { x: 6, y },
    { x: 5, y },
    { x: 4, y },
    { x: 3, y },
  ];
  w.dPrev = w.dSnake.map((s) => ({ ...s }));
  w.dDir = { x: 1, y: 0 };
  w.dFood = { x: 12 + rnd(6), y: 3 + rnd(GRID - 6) };
}

function createWorld(diff: DiffMeta): World {
  const c = Math.floor(GRID / 2);
  const snake: Vec[] = [
    { x: c, y: c },
    { x: c - 1, y: c },
    { x: c - 2, y: c },
    { x: c - 3, y: c },
  ];
  const w: World = {
    snake,
    prev: snake.map((s) => ({ ...s })),
    dir: { x: 1, y: 0 },
    queue: [],
    food: { x: c + 5, y: c },
    bonus: null,
    bonusExpiry: 0,
    foods: 0,
    score: 0,
    interval: diff.base,
    acc: 0,
    gameTime: 0,
    shake: 0,
    flash: 0,
    t: 0,
    particles: [],
    popups: [],
    dSnake: [],
    dPrev: [],
    dDir: { x: 1, y: 0 },
    dFood: { x: 0, y: 0 },
    dAcc: 0,
  };
  w.food = emptyCell(w.snake, null);
  resetDemo(w);
  return w;
}

function burst(w: World, cx: number, cy: number, color: string, n: number) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 55 + Math.random() * 170;
    const max = 480 + Math.random() * 380;
    w.particles.push({
      x: (cx + 0.5) * CELL,
      y: (cy + 0.5) * CELL,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      life: max,
      max,
      size: 2 + Math.random() * 3.5,
      color,
      sq: Math.random() < 0.5,
    });
  }
  if (w.particles.length > 320) w.particles.splice(0, w.particles.length - 320);
}

function popup(w: World, cx: number, cy: number, text: string, color: string) {
  w.popups.push({
    x: (cx + 0.5) * CELL,
    y: cy * CELL,
    text,
    color,
    life: 850,
    max: 850,
  });
}

/* ---------- simulation ---------- */

function step(w: World, diff: DiffMeta, onEnd: (win: boolean) => void) {
  while (w.queue.length) {
    const d = w.queue.shift()!;
    if (d.x !== -w.dir.x || d.y !== -w.dir.y) {
      w.dir = d;
      break;
    }
  }
  const head = w.snake[0];
  let nx = head.x + w.dir.x;
  let ny = head.y + w.dir.y;
  if (diff.wrap) {
    nx = (nx + GRID) % GRID;
    ny = (ny + GRID) % GRID;
  } else if (nx < 0 || ny < 0 || nx >= GRID || ny >= GRID) {
    onEnd(false);
    return;
  }
  const nh = { x: nx, y: ny };
  const willEat = nx === w.food.x && ny === w.food.y;
  const willBonus = w.bonus !== null && nx === w.bonus.x && ny === w.bonus.y;
  const body = willEat ? w.snake : w.snake.slice(0, -1);
  if (body.some((s) => s.x === nx && s.y === ny)) {
    onEnd(false);
    return;
  }

  w.prev = w.snake.map((s) => ({ ...s }));
  w.snake = [nh, ...w.snake];
  if (!willEat) w.snake.pop();
  else {
    w.foods++;
    w.score += 10;
    w.interval = Math.max(diff.min, diff.base - w.foods * diff.step);
    burst(w, nx, ny, "#ff5d73", 14);
    burst(w, nx, ny, "#ffd166", 6);
    popup(w, nx, ny, "+10", "#ff8fa3");
    sfx.eat();
    w.food = emptyCell(w.snake, w.bonus);
    if (w.food.x === -1) {
      onEnd(true);
      return;
    }
    if (w.foods % 5 === 0 && !w.bonus) {
      w.bonus = emptyCell(w.snake, w.food);
      if (w.bonus.x === -1) w.bonus = null;
      else w.bonusExpiry = w.gameTime + BONUS_TTL;
    }
  }
  if (willBonus && w.bonus) {
    w.score += 50;
    burst(w, nx, ny, "#ffd166", 26);
    popup(w, nx, ny, "+50", "#ffd166");
    w.shake = Math.max(w.shake, 5);
    sfx.bonus();
    w.bonus = null;
  }
  if (w.bonus && w.gameTime >= w.bonusExpiry) w.bonus = null;
  if (w.snake.length >= GRID * GRID) onEnd(true);
}

function demoStep(w: World) {
  const dirs: Vec[] = [
    { x: 1, y: 0 },
    { x: -1, y: 0 },
    { x: 0, y: 1 },
    { x: 0, y: -1 },
  ];
  const head = w.dSnake[0];
  const wrapDist = (a: Vec, b: Vec) => {
    const dx = Math.abs(a.x - b.x);
    const dy = Math.abs(a.y - b.y);
    return Math.min(dx, GRID - dx) + Math.min(dy, GRID - dy);
  };
  const safe = dirs.filter((d) => {
    if (d.x === -w.dDir.x && d.y === -w.dDir.y) return false;
    const nx = (head.x + d.x + GRID) % GRID;
    const ny = (head.y + d.y + GRID) % GRID;
    return !w.dSnake.slice(0, -1).some((s) => s.x === nx && s.y === ny);
  });
  if (!safe.length) {
    resetDemo(w);
    return;
  }
  safe.sort(
    (a, b) =>
      wrapDist({ x: (head.x + a.x + GRID) % GRID, y: (head.y + a.y + GRID) % GRID }, w.dFood) -
      wrapDist({ x: (head.x + b.x + GRID) % GRID, y: (head.y + b.y + GRID) % GRID }, w.dFood)
  );
  w.dDir = Math.random() < 0.85 ? safe[0] : safe[rnd(safe.length)];
  w.dPrev = w.dSnake.map((s) => ({ ...s }));
  const nh = { x: (head.x + w.dDir.x + GRID) % GRID, y: (head.y + w.dDir.y + GRID) % GRID };
  const ate = nh.x === w.dFood.x && nh.y === w.dFood.y;
  w.dSnake = [nh, ...(ate ? w.dSnake : w.dSnake.slice(0, -1))];
  if (w.dSnake.length > 12) w.dSnake.pop();
  if (ate) w.dFood = emptyCell(w.dSnake, null);
}

function updateFx(w: World, dt: number) {
  const k = dt / 1000;
  for (const p of w.particles) {
    p.x += p.vx * k;
    p.y += p.vy * k;
    p.vx *= Math.max(0, 1 - 2.4 * k);
    p.vy *= Math.max(0, 1 - 2.4 * k);
    p.vy += 55 * k;
    p.life -= dt;
  }
  w.particles = w.particles.filter((p) => p.life > 0);
  for (const t of w.popups) {
    t.y -= 30 * k;
    t.life -= dt;
  }
  w.popups = w.popups.filter((t) => t.life > 0);
}

/* ---------- rendering ---------- */

function tracePath(ctx: CanvasRenderingContext2D, pts: { x: number; y: number }[]) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
}

function drawStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  spikes: number,
  outer: number,
  inner: number,
  rot: number
) {
  ctx.beginPath();
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = rot + (i * Math.PI) / spikes - Math.PI / 2;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function draw(ctx: CanvasRenderingContext2D, w: World, phase: Phase, now: number, diff: DiffMeta) {
  const demo = phase === "menu";
  const snake = demo ? w.dSnake : w.snake;
  const prev = demo ? w.dPrev : w.prev;
  const dir = demo ? w.dDir : w.dir;
  const food = demo ? w.dFood : w.food;
  const bonus = demo ? null : w.bonus;
  const wrap = demo ? true : diff.wrap;
  const t = demo ? Math.min(1, w.dAcc / 140) : w.t;

  ctx.save();
  if (w.shake > 0.2)
    ctx.translate((Math.random() - 0.5) * w.shake, (Math.random() - 0.5) * w.shake);

  /* board */
  ctx.fillStyle = "#07130c";
  ctx.fillRect(-24, -24, SIZE + 48, SIZE + 48);
  ctx.fillStyle = "rgba(110,255,170,0.026)";
  for (let y = 0; y < GRID; y++)
    for (let x = 0; x < GRID; x++)
      if ((x + y) & 1) ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
  const glow = ctx.createRadialGradient(SIZE / 2, SIZE / 2, 40, SIZE / 2, SIZE / 2, SIZE * 0.72);
  glow.addColorStop(0, "rgba(62,245,140,0.065)");
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, SIZE, SIZE);

  if (demo) ctx.globalAlpha = 0.55;

  /* food — apple */
  if (food.x >= 0) {
    const fx = (food.x + 0.5) * CELL;
    const fy = (food.y + 0.5) * CELL;
    const pulse = 1 + Math.sin(now / 170) * 0.09;
    ctx.save();
    ctx.shadowColor = "#ff4757";
    ctx.shadowBlur = 16;
    ctx.fillStyle = "#ff4757";
    ctx.beginPath();
    ctx.arc(fx, fy, CELL * 0.33 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "rgba(255,255,255,0.5)";
    ctx.beginPath();
    ctx.arc(fx - 4, fy - 4, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#8a5a2b";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(fx, fy - CELL * 0.3);
    ctx.lineTo(fx + 2, fy - CELL * 0.46);
    ctx.stroke();
    ctx.fillStyle = "#3ef58c";
    ctx.beginPath();
    ctx.ellipse(fx + 6, fy - CELL * 0.44, 5, 2.6, -0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /* bonus — gold star with timer ring */
  if (bonus) {
    const bx = (bonus.x + 0.5) * CELL;
    const by = (bonus.y + 0.5) * CELL;
    const remain = Math.max(0, w.bonusExpiry - w.gameTime);
    const frac = remain / BONUS_TTL;
    ctx.save();
    if (remain < 1500) ctx.globalAlpha *= 0.45 + 0.55 * Math.abs(Math.sin(now / 110));
    ctx.strokeStyle = "rgba(255,209,102,0.85)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(bx, by, CELL * 0.58, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
    ctx.stroke();
    ctx.shadowColor = "#ffd166";
    ctx.shadowBlur = 18;
    ctx.fillStyle = "#ffd166";
    drawStar(ctx, bx, by, 5, CELL * 0.42 * (1 + Math.sin(now / 150) * 0.07), CELL * 0.19, now / 500);
    ctx.fill();
    ctx.restore();
  }

  /* snake */
  const pts = snake.map((s, i) => {
    const p = prev[i] ?? prev[prev.length - 1] ?? s;
    let px = p.x;
    let py = p.y;
    if (wrap) {
      if (s.x - px > GRID / 2) px += GRID;
      else if (px - s.x > GRID / 2) px -= GRID;
      if (s.y - py > GRID / 2) py += GRID;
      else if (py - s.y > GRID / 2) py -= GRID;
    }
    return {
      x: (px + (s.x - px) * t + 0.5) * CELL,
      y: (py + (s.y - py) * t + 0.5) * CELL,
    };
  });

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, SIZE, SIZE);
  ctx.clip();
  if (pts.length > 1) {
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.strokeStyle = "rgba(62,245,140,0.2)";
    ctx.lineWidth = CELL * 1.06;
    tracePath(ctx, pts);
    ctx.stroke();
    const g0 = pts[0];
    const g1 = pts[pts.length - 1];
    const grad = ctx.createLinearGradient(g0.x, g0.y, g1.x, g1.y);
    grad.addColorStop(0, "#b9ffce");
    grad.addColorStop(0.2, "#3ef58c");
    grad.addColorStop(0.65, "#16c964");
    grad.addColorStop(1, "#0b7a41");
    ctx.strokeStyle = grad;
    ctx.lineWidth = CELL * 0.74;
    tracePath(ctx, pts);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.15)";
    ctx.lineWidth = CELL * 0.2;
    tracePath(ctx, pts);
    ctx.stroke();
  }

  /* head + eyes */
  if (pts.length) {
    const h = pts[0];
    ctx.save();
    ctx.shadowColor = "#3ef58c";
    ctx.shadowBlur = 14;
    ctx.fillStyle = "#d3ffe2";
    ctx.beginPath();
    ctx.arc(h.x, h.y, CELL * 0.46, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    const ex = -dir.y;
    const ey = dir.x;
    for (const sgn of [1, -1]) {
      const cx = h.x + dir.x * 4.5 + ex * 5.5 * sgn;
      const cy = h.y + dir.y * 4.5 + ey * 5.5 * sgn;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(cx, cy, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#0a2415";
      ctx.beginPath();
      ctx.arc(cx + dir.x * 1.7, cy + dir.y * 1.7, 1.9, 0, Math.PI * 2);
      ctx.fill();
    }
    /* occasional tongue */
    if (!demo && phase === "playing" && now % 2200 < 160) {
      ctx.strokeStyle = "#ff5d73";
      ctx.lineWidth = 2.4;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(h.x + dir.x * CELL * 0.42, h.y + dir.y * CELL * 0.42);
      ctx.lineTo(h.x + dir.x * CELL * 0.78, h.y + dir.y * CELL * 0.78);
      ctx.stroke();
    }
  }
  ctx.restore(); // clip

  ctx.globalAlpha = 1;

  /* particles */
  for (const p of w.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    if (p.sq) ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    else {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size / 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  /* score popups */
  if (w.popups.length) {
    ctx.font = '11px "Press Start 2P", monospace';
    ctx.textAlign = "center";
    for (const p of w.popups) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.lineWidth = 4;
      ctx.strokeStyle = "rgba(0,0,0,0.65)";
      ctx.strokeText(p.text, p.x, p.y);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, p.x, p.y);
    }
    ctx.globalAlpha = 1;
  }

  /* death flash */
  if (w.flash > 0) {
    ctx.fillStyle = `rgba(255,70,90,${(w.flash * 0.34).toFixed(3)})`;
    ctx.fillRect(0, 0, SIZE, SIZE);
  }

  /* frame */
  ctx.strokeStyle = "rgba(62,245,140,0.42)";
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, SIZE - 2, SIZE - 2);
  ctx.restore();
}

/* ---------- hook ---------- */

export function useSnakeGame() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<Phase>("menu");
  const [difficulty, setDifficultyState] = useState<Difficulty>(() => {
    try {
      const d = localStorage.getItem(DIFF_KEY);
      if (d === "easy" || d === "normal" || d === "hard") return d;
    } catch {
      /* ignore */
    }
    return "normal";
  });
  const [score, setScore] = useState(0);
  const [len, setLen] = useState(4);
  const [bests, setBests] = useState<Record<Difficulty, number>>(() => {
    const base: Record<Difficulty, number> = { easy: 0, normal: 0, hard: 0 };
    try {
      return { ...base, ...(JSON.parse(localStorage.getItem(BEST_KEY) || "{}") as Partial<Record<Difficulty, number>>) };
    } catch {
      return base;
    }
  });
  const [muted, setMutedState] = useState(false);
  const [win, setWin] = useState(false);
  const [isNewBest, setIsNewBest] = useState(false);

  const worldRef = useRef<World | null>(null);
  if (!worldRef.current) worldRef.current = createWorld(DIFFS[difficulty]);

  const phaseRef = useRef<Phase>("menu");
  const diffRef = useRef<DiffMeta>(DIFFS[difficulty]);
  const bestsRef = useRef(bests);
  const scoreRef = useRef(0);
  const preBestRef = useRef(0);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);
  useEffect(() => {
    sfx.setMuted(muted);
  }, [muted]);

  const updateBest = useCallback((key: Difficulty, val: number) => {
    if (val <= bestsRef.current[key]) return;
    bestsRef.current = { ...bestsRef.current, [key]: val };
    setBests(bestsRef.current);
    try {
      localStorage.setItem(BEST_KEY, JSON.stringify(bestsRef.current));
    } catch {
      /* ignore */
    }
  }, []);

  const handleEnd = useCallback(
    (isWin: boolean) => {
      const w = worldRef.current!;
      if (isWin) {
        setWin(true);
        sfx.win();
        burst(w, GRID / 2, GRID / 2, "#ffd166", 40);
      } else {
        w.shake = 15;
        w.flash = 1;
        w.snake.forEach((s, i) => burst(w, s.x, s.y, i % 3 ? "#3ef58c" : "#ff5d73", 3));
        sfx.die();
      }
      const key = diffRef.current.key;
      updateBest(key, w.score);
      setIsNewBest(w.score > preBestRef.current && w.score > 0);
      setPhase("gameover");
      phaseRef.current = "gameover";
    },
    [updateBest]
  );

  const startGame = useCallback(() => {
    const key = diffRef.current.key;
    worldRef.current = createWorld(diffRef.current);
    scoreRef.current = 0;
    preBestRef.current = bestsRef.current[key];
    setScore(0);
    setLen(4);
    setWin(false);
    setIsNewBest(false);
    setPhase("playing");
    phaseRef.current = "playing";
    sfx.start();
  }, []);

  const togglePause = useCallback(() => {
    if (phaseRef.current === "playing") {
      setPhase("paused");
      phaseRef.current = "paused";
      sfx.pause();
    } else if (phaseRef.current === "paused") {
      setPhase("playing");
      phaseRef.current = "playing";
      sfx.pause();
    }
  }, []);

  const toMenu = useCallback(() => {
    setPhase("menu");
    phaseRef.current = "menu";
    resetDemo(worldRef.current!);
    sfx.click();
  }, []);

  const setDifficulty = useCallback((d: Difficulty) => {
    diffRef.current = DIFFS[d];
    setDifficultyState(d);
    try {
      localStorage.setItem(DIFF_KEY, d);
    } catch {
      /* ignore */
    }
    sfx.click();
  }, []);

  const toggleMute = useCallback(() => {
    setMutedState((m) => {
      sfx.setMuted(!m);
      return !m;
    });
  }, []);

  const queueDir = useCallback(
    (d: Vec) => {
      const ph = phaseRef.current;
      if (ph === "paused" || ph === "gameover") return;
      if (ph === "menu") startGame();
      const w = worldRef.current!;
      const last = w.queue.length ? w.queue[w.queue.length - 1] : w.dir;
      if ((d.x === -last.x && d.y === -last.y) || (d.x === last.x && d.y === last.y)) return;
      if (w.queue.length < 3) w.queue.push(d);
    },
    [startGame]
  );

  /* keyboard */
  useEffect(() => {
    const dirMap: Record<string, Vec> = {
      ArrowUp: { x: 0, y: -1 },
      ArrowDown: { x: 0, y: 1 },
      ArrowLeft: { x: -1, y: 0 },
      ArrowRight: { x: 1, y: 0 },
      w: { x: 0, y: -1 },
      s: { x: 0, y: 1 },
      a: { x: -1, y: 0 },
      d: { x: 1, y: 0 },
      W: { x: 0, y: -1 },
      S: { x: 0, y: 1 },
      A: { x: -1, y: 0 },
      D: { x: 1, y: 0 },
    };
    const onKey = (e: KeyboardEvent) => {
      const k = e.key;
      if (dirMap[k]) {
        e.preventDefault();
        queueDir(dirMap[k]);
        return;
      }
      if (k === " " || k === "p" || k === "P") {
        e.preventDefault();
        const ph = phaseRef.current;
        if (ph === "playing" || ph === "paused") togglePause();
        else startGame();
      } else if (k === "Enter") {
        const ph = phaseRef.current;
        if (ph === "menu" || ph === "gameover") startGame();
        else if (ph === "paused") togglePause();
      } else if (k === "r" || k === "R") {
        if (phaseRef.current !== "menu") startGame();
      } else if (k === "m" || k === "M") {
        toggleMute();
      } else if (k === "Escape") {
        if (phaseRef.current === "playing" || phaseRef.current === "paused") togglePause();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [queueDir, togglePause, startGame, toggleMute]);

  /* main loop */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = SIZE * dpr;
    canvas.height = SIZE * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    try {
      void document.fonts?.load('12px "Press Start 2P"');
    } catch {
      /* ignore */
    }

    let last = performance.now();
    let raf = 0;
    const frame = (now: number) => {
      const dt = Math.min(now - last, 60);
      last = now;
      const w = worldRef.current!;
      const diff = diffRef.current;
      const ph = phaseRef.current;

      if (ph === "playing") {
        w.gameTime += dt;
        w.acc += dt;
        while (w.acc >= w.interval) {
          w.acc -= w.interval;
          step(w, diff, handleEnd);
          if (phaseRef.current !== "playing") {
            w.acc = 0;
            break;
          }
        }
        w.t = phaseRef.current === "playing" ? Math.min(1, w.acc / w.interval) : 1;
        if (w.score !== scoreRef.current) {
          scoreRef.current = w.score;
          setScore(w.score);
          setLen(w.snake.length);
          updateBest(diff.key, w.score);
        }
      } else if (ph === "menu") {
        w.dAcc += dt;
        while (w.dAcc >= 140) {
          w.dAcc -= 140;
          demoStep(w);
        }
      } else {
        w.t = 1;
      }

      updateFx(w, dt);
      if (w.shake > 0) w.shake = Math.max(0, w.shake - dt * 0.022);
      if (w.flash > 0) w.flash = Math.max(0, w.flash - dt * 0.0022);
      draw(ctx, w, ph, now, diff);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [handleEnd, updateBest]);

  return {
    canvasRef,
    phase,
    difficulty,
    diffMeta: DIFFS[difficulty],
    score,
    len,
    best: bests[difficulty],
    bests,
    muted,
    win,
    isNewBest,
    setDifficulty,
    startGame,
    togglePause,
    toMenu,
    toggleMute,
    queueDir,
  };
}
