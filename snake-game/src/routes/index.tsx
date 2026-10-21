import { createFileRoute } from "@tanstack/react-router";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Pause, Play, RotateCcw } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

const SIZE = 25;
const SPEED = 115;
const INITIAL_SNAKE: Point[] = [
  { x: 12, y: 12 },
  { x: 11, y: 12 },
  { x: 10, y: 12 },
  { x: 9, y: 12 },
  { x: 9, y: 13 },
  { x: 8, y: 13 },
];

type Point = { x: number; y: number };
type Direction = { x: number; y: number };
type GameStatus = "ready" | "running" | "paused" | "gameover";

const directions = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
} satisfies Record<string, Direction>;

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Snake — Bio-Organic Arcade" },
      {
        name: "description",
        content: "Play a polished neon Snake game with keyboard and touch controls.",
      },
      { property: "og:title", content: "Snake — Bio-Organic Arcade" },
      {
        property: "og:description",
        content: "Guide a living neon serpent, collect energy, and beat your best score.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SnakeGame,
});

function samePoint(a: Point, b: Point) {
  return a.x === b.x && a.y === b.y;
}

function createFood(snake: Point[]): Point {
  const open: Point[] = [];
  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) {
      if (!snake.some((part) => part.x === x && part.y === y)) open.push({ x, y });
    }
  }
  return open[Math.floor(Math.random() * open.length)] ?? { x: 16, y: 7 };
}

function snakePath(snake: Point[]) {
  const points = [...snake].reverse().map((point) => ({ x: point.x + 0.5, y: point.y + 0.5 }));
  if (points.length < 2) return "";
  const first = points[0];
  if (!first) return "";
  let path = `M ${first.x} ${first.y}`;
  for (let index = 1; index < points.length - 1; index += 1) {
    const point = points[index];
    const next = points[index + 1];
    if (!point || !next) continue;
    path += ` Q ${point.x} ${point.y} ${(point.x + next.x) / 2} ${(point.y + next.y) / 2}`;
  }
  const last = points[points.length - 1];
  if (!last) return path;
  return `${path} T ${last.x} ${last.y}`;
}

function SnakeGame() {
  const [snake, setSnake] = useState<Point[]>(INITIAL_SNAKE);
  const [food, setFood] = useState<Point>({ x: 17, y: 8 });
  const [status, setStatus] = useState<GameStatus>("ready");
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const directionRef = useRef<Direction>(directions.right);
  const nextDirectionRef = useRef<Direction>(directions.right);

  useEffect(() => {
    const stored = window.localStorage.getItem("snake-best-score");
    const parsed = Number(stored);
    if (Number.isFinite(parsed)) setBest(parsed);
  }, []);

  const restart = useCallback(() => {
    directionRef.current = directions.right;
    nextDirectionRef.current = directions.right;
    setSnake(INITIAL_SNAKE);
    setFood({ x: 17, y: 8 });
    setScore(0);
    setStatus("running");
  }, []);

  const finishGame = useCallback((finalScore: number) => {
    setStatus("gameover");
    setBest((previous) => {
      const next = Math.max(previous, finalScore);
      window.localStorage.setItem("snake-best-score", String(next));
      return next;
    });
  }, []);

  const steer = useCallback((next: Direction) => {
    const current = directionRef.current;
    if (current.x + next.x === 0 && current.y + next.y === 0) return;
    nextDirectionRef.current = next;
    setStatus((currentStatus) => (currentStatus === "ready" ? "running" : currentStatus));
  }, []);

  const togglePause = useCallback(() => {
    setStatus((current) => {
      if (current === "running") return "paused";
      if (current === "paused" || current === "ready") return "running";
      return current;
    });
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const keyMap: Record<string, Direction | undefined> = {
        ArrowUp: directions.up,
        w: directions.up,
        ArrowDown: directions.down,
        s: directions.down,
        ArrowLeft: directions.left,
        a: directions.left,
        ArrowRight: directions.right,
        d: directions.right,
      };
      const direction = keyMap[event.key];
      if (direction) {
        event.preventDefault();
        steer(direction);
      } else if (event.key.toLowerCase() === "p" || event.key === " ") {
        event.preventDefault();
        togglePause();
      } else if (event.key.toLowerCase() === "r") {
        restart();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [restart, steer, togglePause]);

  useEffect(() => {
    if (status !== "running") return;
    const timer = window.setInterval(() => {
      setSnake((currentSnake) => {
        const direction = nextDirectionRef.current;
        directionRef.current = direction;
        const head = currentSnake[0];
        if (!head) return INITIAL_SNAKE;
        const nextHead = { x: head.x + direction.x, y: head.y + direction.y };
        const ate = samePoint(nextHead, food);
        const collisionBody = ate ? currentSnake : currentSnake.slice(0, -1);
        const hitWall = nextHead.x < 0 || nextHead.x >= SIZE || nextHead.y < 0 || nextHead.y >= SIZE;
        const hitSelf = collisionBody.some((part) => samePoint(part, nextHead));
        if (hitWall || hitSelf) {
          finishGame(score);
          return currentSnake;
        }
        const nextSnake = [nextHead, ...currentSnake];
        if (ate) {
          setScore((currentScore) => currentScore + 1);
          setFood(createFood(nextSnake));
          return nextSnake;
        }
        return nextSnake.slice(0, -1);
      });
    }, SPEED);
    return () => window.clearInterval(timer);
  }, [finishGame, food, score, status]);

  const angle = useMemo(() => {
    const direction = directionRef.current;
    if (direction.x === 1) return 0;
    if (direction.x === -1) return 180;
    return direction.y === 1 ? 90 : -90;
  }, [snake]);

  const head = snake[0] ?? INITIAL_SNAKE[0] ?? { x: 12, y: 12 };
  const tail = snake[snake.length - 1];
  const beforeTail = snake[snake.length - 2];
  const path = snakePath(snake);
  const statusLabel = status === "gameover" ? "signal lost" : status === "paused" ? "suspended" : "active";

  return (
    <TooltipProvider delayDuration={250}>
      <main className="min-h-screen bg-background px-4 py-6 text-foreground selection:bg-primary selection:text-primary-foreground lg:flex lg:items-center lg:px-8">
        <div className="mx-auto grid w-full max-w-6xl grid-cols-1 items-start gap-5 lg:grid-cols-12 lg:gap-6">
          <header className="flex items-end justify-between border-b border-foreground/10 pb-4 lg:col-span-12">
            <div>
              <p className="font-display text-xs uppercase text-primary">Bio-organic arcade</p>
              <h1 className="font-display text-2xl font-extrabold uppercase sm:text-3xl">Snake<span className="text-primary">.life</span></h1>
            </div>
            <div className="flex items-center gap-2 font-display text-[10px] uppercase text-muted-foreground">
              <span className={`h-2 w-2 rounded-full ${status === "gameover" ? "bg-accent" : "bg-primary"}`} />
              {statusLabel}
            </div>
          </header>

          <aside className="grid grid-cols-2 gap-3 lg:col-span-3 lg:grid-cols-1 lg:gap-4">
            <ScorePanel label="Current score" value={score} tone="primary" />
            <ScorePanel label="Best score" value={best} tone="accent" />
            <div className="col-span-2 hidden flex-col gap-3 pt-2 lg:flex">
              <Button variant="game" size="lg" onClick={togglePause} disabled={status === "gameover"}>
                {status === "paused" ? <Play /> : <Pause />}
                {status === "paused" ? "Resume" : "Pause game"}
              </Button>
              <Button variant="gameOutline" size="lg" onClick={restart}>
                <RotateCcw /> Restart
              </Button>
            </div>
          </aside>

          <section className="relative mx-auto aspect-square w-full max-w-[620px] overflow-hidden rounded-3xl border-4 border-foreground/5 bg-card shadow-2xl scanlines lg:col-span-6" aria-label="Snake game board">
            <div className="game-grid absolute inset-0 opacity-60" />
            <svg className="absolute inset-0 h-full w-full" viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label="A neon snake moving toward pink food">
              <defs>
                <filter id="snake-glow" x="-50%" y="-50%" width="200%" height="200%">
                  <feGaussianBlur stdDeviation="0.32" result="blur" />
                  <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
                </filter>
                <radialGradient id="food-core">
                  <stop offset="0%" stopColor="var(--foreground)" />
                  <stop offset="35%" stopColor="var(--accent)" />
                  <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.25" />
                </radialGradient>
              </defs>
              <circle className="food-pulse" cx={food.x + 0.5} cy={food.y + 0.5} r="0.55" fill="url(#food-core)" />
              <circle cx={food.x + 0.5} cy={food.y + 0.5} r="0.78" fill="none" stroke="var(--accent)" strokeWidth="0.08" strokeDasharray="0.16 0.14" opacity="0.7" />

              <path d={path} fill="none" stroke="var(--primary)" strokeOpacity="0.18" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" filter="url(#snake-glow)" />
              <path d={path} fill="none" stroke="var(--primary)" strokeWidth="0.72" strokeLinecap="round" strokeLinejoin="round" />
              {tail && beforeTail && (
                <path d={`M ${tail.x + 0.5} ${tail.y + 0.5} L ${beforeTail.x + 0.5} ${beforeTail.y + 0.5}`} fill="none" stroke="var(--primary)" strokeWidth="0.32" strokeLinecap="round" />
              )}
              <g transform={`translate(${head.x + 0.5} ${head.y + 0.5}) rotate(${angle})`} filter="url(#snake-glow)">
                <ellipse cx="0.05" cy="0" rx="0.68" ry="0.55" fill="var(--primary)" />
                <ellipse cx="0.26" cy="-0.23" rx="0.12" ry="0.15" fill="var(--background)" />
                <ellipse cx="0.26" cy="0.23" rx="0.12" ry="0.15" fill="var(--background)" />
                <circle cx="0.31" cy="-0.23" r="0.04" fill="var(--foreground)" />
                <circle cx="0.31" cy="0.23" r="0.04" fill="var(--foreground)" />
                <path d="M 0.65 0 L 0.94 0 M 0.94 0 L 1.08 -0.11 M 0.94 0 L 1.08 0.11" stroke="var(--accent)" strokeWidth="0.07" strokeLinecap="round" />
              </g>
            </svg>

            {status !== "running" && (
              <div className="absolute inset-0 z-20 flex items-center justify-center bg-background/72 p-6 backdrop-blur-[2px]">
                <div className="text-center">
                  <p className="mb-2 font-display text-xs uppercase text-primary">
                    {status === "gameover" ? `Final score / ${score}` : status === "paused" ? "Movement suspended" : "Specimen ready"}
                  </p>
                  <h2 className="font-display text-3xl font-extrabold uppercase sm:text-5xl">
                    {status === "gameover" ? "Signal lost" : status === "paused" ? "Paused" : "Awaken the snake"}
                  </h2>
                  <Button className="mt-6" variant="game" size="lg" onClick={status === "gameover" ? restart : togglePause}>
                    <Play /> {status === "gameover" ? "Try again" : status === "paused" ? "Resume" : "Start game"}
                  </Button>
                </div>
              </div>
            )}
          </section>

          <aside className="space-y-4 lg:col-span-3">
            <div className="rounded-2xl border border-foreground/10 bg-card p-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-display text-xs uppercase text-muted-foreground">Controller</h2>
                <span className="font-display text-[9px] uppercase text-primary">Arrow keys / WASD</span>
              </div>
              <DirectionPad onSteer={steer} />
            </div>
            <div className="px-2 py-3">
              <div className="mb-2 flex justify-between font-display text-[10px] uppercase text-muted-foreground">
                <span>Growth</span><span className="text-foreground">{snake.length} nodes</span>
              </div>
              <div className="flex gap-2">
                {[0, 1, 2].map((part) => <span key={part} className={`h-1 flex-1 rounded-full ${part <= Math.min(2, Math.floor(score / 4)) ? "bg-primary" : "bg-foreground/15"}`} />)}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 lg:hidden">
              <Button variant="game" size="lg" onClick={togglePause} disabled={status === "gameover"}>
                {status === "paused" ? <Play /> : <Pause />} {status === "paused" ? "Resume" : "Pause"}
              </Button>
              <Button variant="gameOutline" size="lg" onClick={restart}><RotateCcw /> Restart</Button>
            </div>
          </aside>
        </div>
      </main>
    </TooltipProvider>
  );
}

function ScorePanel({ label, value, tone }: { label: string; value: number; tone: "primary" | "accent" }) {
  return (
    <div className="rounded-2xl border border-foreground/10 bg-card p-4 shadow-xl sm:p-5">
      <p className={`mb-1 font-display text-[10px] uppercase sm:text-xs ${tone === "primary" ? "text-primary" : "text-accent"}`}>{label}</p>
      <p className="font-display text-3xl font-extrabold tabular-nums sm:text-5xl">{String(value).padStart(3, "0")}</p>
    </div>
  );
}

function DirectionPad({ onSteer }: { onSteer: (direction: Direction) => void }) {
  const controls = [
    { label: "Move up", icon: ArrowUp, direction: directions.up, position: "col-start-2" },
    { label: "Move left", icon: ArrowLeft, direction: directions.left, position: "col-start-1 row-start-2" },
    { label: "Move down", icon: ArrowDown, direction: directions.down, position: "col-start-2 row-start-2" },
    { label: "Move right", icon: ArrowRight, direction: directions.right, position: "col-start-3 row-start-2" },
  ];
  return (
    <div className="mx-auto grid w-full max-w-48 grid-cols-3 gap-2">
      {controls.map(({ label, icon: Icon, direction, position }) => (
        <Tooltip key={label}>
          <TooltipTrigger asChild>
            <Button className={`aspect-square h-auto w-full ${position}`} variant="control" size="icon" aria-label={label} onClick={() => onSteer(direction)}>
              <Icon className="size-5" strokeWidth={2.5} />
            </Button>
          </TooltipTrigger>
          <TooltipContent>{label}</TooltipContent>
        </Tooltip>
      ))}
    </div>
  );
}