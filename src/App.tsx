import { useRef, type ReactNode } from "react";
import {
  useSnakeGame,
  DIFFS,
  type Difficulty,
  type Vec,
  type Phase,
} from "./game/useSnakeGame";

/* ---------- inline SVG icons ---------- */

const I = {
  play: (s = 16) => (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M7 4.5v15l13-7.5-13-7.5z" />
    </svg>
  ),
  pause: (s = 16) => (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <rect x="5.5" y="4.5" width="4.6" height="15" rx="1.2" />
      <rect x="13.9" y="4.5" width="4.6" height="15" rx="1.2" />
    </svg>
  ),
  restart: (s = 16) => (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden>
      <path d="M20 12a8 8 0 1 1-2.34-5.66" />
      <path d="M20 3v4.5h-4.5" strokeLinejoin="round" />
    </svg>
  ),
  home: (s = 16) => (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M3 11.5 12 4l9 7.5" />
      <path d="M5.5 10.5V20h13v-9.5" />
    </svg>
  ),
  sound: (s = 16) => (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M11 5 6.5 9H3v6h3.5L11 19V5z" fill="currentColor" stroke="none" />
      <path d="M15 9.5a4 4 0 0 1 0 5" />
      <path d="M17.5 7a8 8 0 0 1 0 10" />
    </svg>
  ),
  mute: (s = 16) => (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
      <path d="M11 5 6.5 9H3v6h3.5L11 19V5z" fill="currentColor" stroke="none" />
      <path d="m15.5 9.5 5 5M20.5 9.5l-5 5" />
    </svg>
  ),
  chevron: (s = 22) => (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="m6 14 6-6 6 6" />
    </svg>
  ),
  crown: (s = 13) => (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M3 8.5 7.5 12 12 5.5 16.5 12 21 8.5V17a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17V8.5z" />
    </svg>
  ),
  logo: (s = 26) => (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M4 17.5c0-3 2.6-4.4 5.5-4.4h5c1.9 0 3.5-1.3 3.5-3.1S16.4 6.9 14.5 6.9H9"
        stroke="#3ef58c"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <circle cx="18.6" cy="16.6" r="2.6" fill="#3ef58c" />
      <circle cx="19.4" cy="15.9" r="0.8" fill="#06130b" />
      <circle cx="4.6" cy="7" r="1.6" fill="#ff5d73" />
    </svg>
  ),
};

/* ---------- small UI atoms ---------- */

function KeyCap({ children }: { children: ReactNode }) {
  return <span className="keycap">{children}</span>;
}

const blur = (e: React.MouseEvent<HTMLButtonElement>) => e.currentTarget.blur();
const vib = () => {
  try {
    navigator.vibrate?.(12);
  } catch {
    /* ignore */
  }
};

const PHASE_LABEL: Record<Phase, { text: string; color: string }> = {
  menu: { text: "대기 중", color: "#7fa592" },
  playing: { text: "플레이 중", color: "#3ef58c" },
  paused: { text: "일시정지", color: "#ffd166" },
  gameover: { text: "게임 오버", color: "#ff5d73" },
};

function SpeedBar({ len }: { len: number }) {
  const level = Math.min(10, 1 + Math.floor((len - 4) / 3));
  return (
    <div className="flex items-end gap-2">
      <div className="flex items-end gap-[3px] h-5">
        {Array.from({ length: 10 }).map((_, i) => (
          <span
            key={i}
            className="w-[5px] rounded-[1px] transition-all duration-200"
            style={{
              height: `${8 + i * 1.2}px`,
              background:
                i < level
                  ? i < 5
                    ? "#3ef58c"
                    : i < 8
                      ? "#ffd166"
                      : "#ff5d73"
                  : "rgba(127,165,146,0.18)",
              boxShadow: i < level ? "0 0 6px rgba(62,245,140,0.35)" : "none",
            }}
          />
        ))}
      </div>
      <span className="font-pixel text-[9px] text-[#9fc4ae] pb-[2px]">LV.{level}</span>
    </div>
  );
}

function StatCell({
  label,
  sub,
  children,
}: {
  label: string;
  sub: string;
  children: ReactNode;
}) {
  return (
    <div className="px-3 sm:px-4 py-2.5 min-w-0">
      <div className="text-[10px] font-bold tracking-[0.14em] text-[#7fa592] whitespace-nowrap">
        {label} <span className="font-pixel text-[7px] opacity-70">{sub}</span>
      </div>
      <div className="mt-0.5">{children}</div>
    </div>
  );
}

/* ---------- overlays ---------- */

function MenuOverlay({ g }: { g: ReturnType<typeof useSnakeGame> }) {
  return (
    <div className="absolute inset-0 z-20 flex flex-col items-center gap-4 overflow-y-auto bg-[#04100a]/90 px-5 py-6 text-center anim-fade">
      <div className="anim-floaty mt-1">
        <div className="font-pixel text-[8px] tracking-[0.34em] text-[#7fa592]">
          NEON ARCADE
        </div>
        <h1 className="font-pixel title-glow mt-3 text-4xl sm:text-5xl leading-none">
          SNAKE
        </h1>
        <div
          className="anim-shimmer mx-auto mt-4 h-[3px] w-44 rounded-full"
          style={{
            background:
              "linear-gradient(90deg, transparent, #3ef58c 35%, #ffd166 65%, transparent)",
          }}
        />
      </div>

      <p className="-mt-1 text-[13px] text-[#9fc4ae]">
        사과를 먹고 자라나라 — 꼬리와 벽을 조심하며!
      </p>

      <div className="w-full max-w-[300px]">
        <div className="mb-2 text-[11px] font-bold tracking-[0.22em] text-[#7fa592]">
          난이도 선택
        </div>
        <div className="grid grid-cols-3 gap-2">
          {(Object.keys(DIFFS) as Difficulty[]).map((k) => {
            const d = DIFFS[k];
            const sel = g.difficulty === k;
            return (
              <button
                key={k}
                type="button"
                onClick={(e) => {
                  g.setDifficulty(k);
                  blur(e);
                }}
                className={`cursor-pointer rounded-lg border px-1.5 py-2.5 transition-all duration-150 ${
                  sel ? "" : "opacity-50 hover:opacity-90 hover:-translate-y-[1px]"
                }`}
                style={
                  sel
                    ? {
                        borderColor: d.color,
                        background: `${d.color}1c`,
                        boxShadow: `0 0 20px ${d.color}40`,
                      }
                    : { borderColor: "rgba(126,255,180,0.18)", background: "rgba(9,26,17,0.6)" }
                }
              >
                <div className="font-pixel text-[8px]" style={{ color: d.color }}>
                  {d.sub}
                </div>
                <div className="mt-1 text-sm font-bold text-[#e8f5ec]">{d.label}</div>
                <div className="mt-1.5 font-pixel text-[7px] text-[#7fa592]">
                  BEST {g.bests[k]}
                </div>
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-[11px] text-[#7fa592]">{g.diffMeta.desc}</p>
      </div>

      <button
        type="button"
        onClick={(e) => {
          g.startGame();
          blur(e);
        }}
        className="btn btn-primary anim-pulseglow mt-1 px-10 py-3.5 text-lg"
      >
        게임 시작
        <span className="font-pixel text-[9px] opacity-60">ENTER</span>
      </button>

      <div className="font-pixel anim-blink text-[8px] text-[#3ef58c]">
        PRESS ENTER TO START
      </div>

      <div className="panel w-full max-w-[300px] space-y-2 px-4 py-3 text-left text-[11px] text-[#9fc4ae]">
        <div className="flex items-center gap-2 flex-wrap">
          <KeyCap>↑↓←→</KeyCap>
          <KeyCap>WASD</KeyCap>
          <span>이동</span>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <KeyCap>SPACE</KeyCap>
          <span>일시정지</span>
          <KeyCap>R</KeyCap>
          <span>다시 시작</span>
          <KeyCap>M</KeyCap>
          <span>소리</span>
        </div>
        <div className="border-t border-[rgba(62,245,140,0.12)] pt-2 md:hidden">
          모바일: 보드 위에서 <b className="text-[#e8f5ec]">스와이프</b>하거나 아래 패드를
          사용하세요
        </div>
      </div>
    </div>
  );
}

function PauseOverlay({ g }: { g: ReturnType<typeof useSnakeGame> }) {
  return (
    <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-5 bg-[#04100a]/85 px-6 anim-fade">
      <div className="font-pixel title-glow text-3xl">PAUSE</div>
      <p className="-mt-3 text-[13px] text-[#9fc4ae]">숨을 고르고 다시 출발!</p>
      <div className="anim-rise flex w-full max-w-[240px] flex-col gap-2.5" style={{ animationDelay: "0.08s" }}>
        <button
          type="button"
          className="btn btn-primary"
          onClick={(e) => {
            g.togglePause();
            blur(e);
          }}
        >
          {I.play(15)} 계속하기
        </button>
        <button
          type="button"
          className="btn btn-ghost"
          onClick={(e) => {
            g.startGame();
            blur(e);
          }}
        >
          {I.restart(15)} 다시 시작
        </button>
        <button
          type="button"
          className="btn btn-gold"
          onClick={(e) => {
            g.toMenu();
            blur(e);
          }}
        >
          {I.home(15)} 메뉴로
        </button>
      </div>
      <div className="flex items-center gap-2 text-[11px] text-[#7fa592]">
        <KeyCap>SPACE</KeyCap> 이어서 하기
      </div>
    </div>
  );
}

function GameOverOverlay({ g }: { g: ReturnType<typeof useSnakeGame> }) {
  return (
    <div
      className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-4 bg-[#0b0507]/82 px-6 anim-fade"
      style={{ animationDelay: "0.4s" }}
    >
      <div
        className="anim-rise flex w-full flex-col items-center gap-4"
        style={{ animationDelay: "0.55s" }}
      >
        {g.win ? (
          <div className="font-pixel title-gold text-2xl sm:text-3xl">PERFECT!</div>
        ) : (
          <div className="font-pixel title-danger text-2xl sm:text-3xl">GAME OVER</div>
        )}

        {g.isNewBest && (
          <div className="anim-record font-pixel rounded-md bg-[#ffd166] px-3.5 py-2 text-[10px] text-[#241a02] shadow-[0_0_26px_rgba(255,209,102,0.65)]">
            ★ NEW RECORD ★
          </div>
        )}

        <div className="panel grid grid-cols-2 gap-x-8 gap-y-1 px-7 py-4 text-center">
          <div>
            <div className="text-[10px] font-bold tracking-[0.18em] text-[#7fa592]">
              이번 점수
            </div>
            <div className="font-pixel mt-1.5 text-2xl text-[#3ef58c]">{g.score}</div>
          </div>
          <div>
            <div className="flex items-center justify-center gap-1 text-[10px] font-bold tracking-[0.18em] text-[#7fa592]">
              <span className="text-[#ffd166]">{I.crown()}</span> 최고 기록
            </div>
            <div className="font-pixel mt-1.5 text-2xl text-[#ffd166]">{g.best}</div>
          </div>
          <div className="col-span-2 mt-1 border-t border-[rgba(62,245,140,0.12)] pt-2 text-[11px] text-[#7fa592]">
            길이 {g.len} · 난이도 {g.diffMeta.label}
          </div>
        </div>

        <div className="flex w-full max-w-[260px] flex-col gap-2.5">
          <button
            type="button"
            className="btn btn-primary"
            onClick={(e) => {
              g.startGame();
              blur(e);
            }}
          >
            {I.restart(15)} 다시 하기
            <span className="font-pixel text-[8px] opacity-60">ENTER</span>
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={(e) => {
              g.toMenu();
              blur(e);
            }}
          >
            {I.home(15)} 메뉴로
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------- touch d-pad ---------- */

function DPad({ g }: { g: ReturnType<typeof useSnakeGame> }) {
  const dir = (d: Vec, node: ReactNode, aria: string) => (
    <button
      type="button"
      aria-label={aria}
      className="dpad-btn"
      onPointerDown={(e) => {
        e.preventDefault();
        vib();
        g.queueDir(d);
      }}
    >
      {node}
    </button>
  );
  const canPause = g.phase === "playing" || g.phase === "paused";
  return (
    <div className="dpad-wrap mt-4 flex justify-center">
      <div className="dpad">
        <div />
        {dir({ x: 0, y: -1 }, I.chevron(), "위로")}
        <div />
        {dir({ x: -1, y: 0 }, <span className="-rotate-90 inline-flex">{I.chevron()}</span>, "왼쪽")}
        <button
          type="button"
          aria-label="일시정지"
          className="dpad-btn"
          style={{ color: "#ffd166", borderColor: "rgba(255,209,102,0.35)" }}
          onPointerDown={(e) => {
            e.preventDefault();
            vib();
            if (canPause) g.togglePause();
          }}
        >
          {g.phase === "paused" ? I.play(18) : I.pause(18)}
        </button>
        {dir({ x: 1, y: 0 }, <span className="rotate-90 inline-flex">{I.chevron()}</span>, "오른쪽")}
        <div />
        {dir({ x: 0, y: 1 }, <span className="rotate-180 inline-flex">{I.chevron()}</span>, "아래로")}
        <div />
      </div>
    </div>
  );
}

/* ---------- app ---------- */

export default function App() {
  const g = useSnakeGame();
  const touchRef = useRef<{ x: number; y: number } | null>(null);
  const status = PHASE_LABEL[g.phase];
  const inGame = g.phase === "playing" || g.phase === "paused";

  return (
    <div className="app-bg relative flex min-h-svh flex-col overflow-hidden">
      {/* ambient layers */}
      <div className="grid-lines pointer-events-none absolute inset-0" />
      <div className="scanlines pointer-events-none fixed inset-0 z-40 opacity-25" />

      {/* header */}
      <header className="relative z-10 mx-auto w-full max-w-5xl px-4 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className="panel flex h-11 w-11 items-center justify-center shadow-[0_0_22px_rgba(62,245,140,0.18)]"
              style={{ borderRadius: 10 }}
            >
              {I.logo()}
            </div>
            <div>
              <div className="font-pixel text-[13px] tracking-[0.18em] text-[#eafff1]">
                SNAKE
              </div>
              <div className="text-[11px] font-medium text-[#7fa592]">
                네온 스네이크 아케이드
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span
              className="panel flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold"
              style={{ borderRadius: 999 }}
            >
              <span
                className={`h-2 w-2 rounded-full ${g.phase === "playing" ? "anim-dot" : ""}`}
                style={{ background: status.color, boxShadow: `0 0 8px ${status.color}` }}
              />
              <span style={{ color: status.color }}>{status.text}</span>
            </span>
            <span
              className="panel hidden items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold sm:flex"
              style={{ borderRadius: 999, color: g.diffMeta.color, borderColor: `${g.diffMeta.color}55` }}
            >
              {g.diffMeta.label}
            </span>
            <button
              type="button"
              className={`icon-btn ${inGame ? "" : "pointer-events-none opacity-35"}`}
              aria-label="일시정지"
              title="일시정지 (Space)"
              onClick={(e) => {
                g.togglePause();
                blur(e);
              }}
            >
              {g.phase === "paused" ? I.play() : I.pause()}
            </button>
            <button
              type="button"
              className={`icon-btn ${g.phase !== "menu" ? "" : "pointer-events-none opacity-35"}`}
              aria-label="다시 시작"
              title="다시 시작 (R)"
              onClick={(e) => {
                g.startGame();
                blur(e);
              }}
            >
              {I.restart()}
            </button>
            <button
              type="button"
              className="icon-btn"
              aria-label="소리 켜기/끄기"
              title="소리 (M)"
              onClick={(e) => {
                g.toggleMute();
                blur(e);
              }}
            >
              {g.muted ? I.mute() : I.sound()}
            </button>
          </div>
        </div>

        {/* stats bar */}
        <div className="panel mt-3 grid grid-cols-2 divide-x divide-[rgba(62,245,140,0.1)] sm:grid-cols-4">
          <StatCell label="점수" sub="SCORE">
            <span key={g.score} className="score-pop font-pixel text-lg text-[#3ef58c] sm:text-xl">
              {g.score}
            </span>
          </StatCell>
          <StatCell label="최고" sub="BEST">
            <span className="font-pixel flex items-center gap-1.5 text-lg text-[#ffd166] sm:text-xl">
              <span className="translate-y-[-1px]">{I.crown()}</span>
              {Math.max(g.best, g.score)}
            </span>
          </StatCell>
          <StatCell label="길이" sub="LEN">
            <span className="font-pixel text-lg text-[#e8f5ec] sm:text-xl">{g.len}</span>
          </StatCell>
          <StatCell label="속도" sub="SPD">
            <SpeedBar len={g.len} />
          </StatCell>
        </div>
      </header>

      {/* board */}
      <main className="relative z-10 flex flex-1 flex-col items-center justify-center px-4 py-4">
        <div className="board-wrap">
          <div
            className="rounded-xl p-[9px] shadow-[0_24px_70px_rgba(0,0,0,0.6)]"
            style={{
              background:
                "linear-gradient(135deg, rgba(62,245,140,0.5), rgba(13,42,26,0.9) 30%, rgba(10,26,17,0.95) 65%, rgba(255,209,102,0.4))",
            }}
          >
            <div
              className="relative touch-none overflow-hidden rounded-md"
              style={{ boxShadow: "inset 0 0 44px rgba(0,0,0,0.55)" }}
              onTouchStart={(e) => {
                const t = e.touches[0];
                touchRef.current = { x: t.clientX, y: t.clientY };
              }}
              onTouchMove={(e) => {
                const s = touchRef.current;
                if (!s) return;
                const t = e.touches[0];
                const dx = t.clientX - s.x;
                const dy = t.clientY - s.y;
                if (Math.abs(dx) < 24 && Math.abs(dy) < 24) return;
                if (Math.abs(dx) > Math.abs(dy)) g.queueDir({ x: dx > 0 ? 1 : -1, y: 0 });
                else g.queueDir({ x: 0, y: dy > 0 ? 1 : -1 });
                touchRef.current = { x: t.clientX, y: t.clientY };
              }}
              onTouchEnd={() => {
                touchRef.current = null;
              }}
            >
              <canvas ref={g.canvasRef} className="block h-auto w-full" />
              <div className="scanlines pointer-events-none absolute inset-0 opacity-40" />

              {g.phase === "menu" && <MenuOverlay g={g} />}
              {g.phase === "paused" && <PauseOverlay g={g} />}
              {g.phase === "gameover" && <GameOverOverlay g={g} />}
            </div>
          </div>
        </div>

        <DPad g={g} />
      </main>

      {/* footer */}
      <footer className="relative z-10 mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-2 px-4 pb-5 pt-1 text-[11px] text-[#5f8471]">
        <span className="font-pixel text-[7px] tracking-[0.2em]">SNAKE · CANVAS ARCADE</span>
        <div className="hidden items-center gap-1.5 md:flex">
          <KeyCap>↑↓←→</KeyCap>
          <span>이동</span>
          <span className="opacity-40">·</span>
          <KeyCap>SPACE</KeyCap>
          <span>일시정지</span>
          <span className="opacity-40">·</span>
          <KeyCap>R</KeyCap>
          <span>다시 시작</span>
          <span className="opacity-40">·</span>
          <KeyCap>M</KeyCap>
          <span>소리</span>
        </div>
        <span className="md:hidden">보드에서 스와이프하거나 패드로 조작하세요</span>
      </footer>
    </div>
  );
}
