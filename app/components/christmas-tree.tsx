"use client";

import { useMemo } from "react";
import type { GameCategory } from "@/lib/game-types";
import { TREE, type Bauble, fitLabel, layoutBaubles } from "@/lib/tree-layout";
import { useTreeLight } from "@/app/hooks/use-tree-light";
import { useGameSession } from "./game-context";
import { useLiveGame } from "./live-game";

const CENTER = TREE.width / 2;

/** One layer of branches with a wavy lower edge. */
function tier(top: number, height: number, half: number): string {
  const x = (f: number) => CENTER + half * f;
  const y = (f: number) => top + height * f;
  const base = y(1);
  return [
    `M${CENTER} ${top}`,
    `C${x(-0.3)} ${y(0.45)} ${x(-0.62)} ${y(0.78)} ${x(-1)} ${base}`,
    `Q${x(-0.75)} ${base + 34} ${x(-0.5)} ${base + 8}`,
    `T${CENTER} ${base + 14} T${x(0.5)} ${base + 8} T${x(1)} ${base}`,
    `C${x(0.62)} ${y(0.78)} ${x(0.3)} ${y(0.45)} ${CENTER} ${top}z`,
  ].join("");
}

const TIERS = [
  { d: tier(330, 480, 390), fill: "#1a6b4c" },
  { d: tier(190, 400, 295), fill: "#208058" },
  { d: tier(TREE.top, 320, 205), fill: "#2a9468" },
];

function TreeBauble({
  category,
  place: { x, y, r },
  isLit,
  isDecided,
}: {
  category: GameCategory;
  place: Bauble;
  isLit: boolean;
  isDecided: boolean;
}) {
  const { lines, fontSize } = fitLabel(category.label, r);
  return (
    <g>
      {isLit && <circle cx={x} cy={y} r={r * 1.3} fill="#ffe08a" />}
      <g
        className="transition-transform duration-500 motion-reduce:transition-none"
        style={{
          transformOrigin: `${x}px ${y}px`,
          transform: isLit && isDecided ? "scale(1.18)" : "none",
        }}
      >
        <rect
          x={x - r * 0.16}
          y={y - r * 1.17}
          width={r * 0.32}
          height={r * 0.28}
          fill="#e0a526"
        />
        <circle cx={x} cy={y} r={r} fill={category.color} />
        <path
          d={`M${x - r * 0.72} ${y - r * 0.38}a${r * 0.82} ${r * 0.82} 0 0 1 ${r * 0.5} ${-r * 0.42}`}
          fill="none"
          stroke="#fff"
          strokeOpacity={0.55}
          strokeWidth={r * 0.11}
          strokeLinecap="round"
        />
        <text
          x={x}
          textAnchor="middle"
          dominantBaseline="central"
          fill="#fff"
          fontSize={fontSize}
          fontWeight={700}
        >
          {lines.map((line, i) => (
            <tspan key={i} x={x} y={y + (i - (lines.length - 1) / 2) * fontSize * 1.1}>
              {line}
            </tspan>
          ))}
        </text>
        {isDecided && !isLit && <circle cx={x} cy={y} r={r} fill="#0a2e22" fillOpacity={0.6} />}
      </g>
    </g>
  );
}

/** The tree with a bauble per category. A click lets the light pick one. */
export default function ChristmasTree({ categories }: { categories: GameCategory[] }) {
  const { settings } = useGameSession();
  const { state, isSpinning, pending, send } = useLiveGame();
  const places = useMemo(() => layoutBaubles(categories.length), [categories.length]);
  const { litId, isDecided } = useTreeLight(
    categories.map((c) => c.id),
    state.round,
    isSpinning
  );

  return (
    <div className="flex h-full w-3/5 justify-center">
      <button
        type="button"
        className="h-full max-w-full cursor-pointer select-none disabled:cursor-default"
        onClick={() => send({ type: "spin" })}
        disabled={isSpinning || pending !== null}
        aria-label="Kategorie auslosen"
      >
        <svg viewBox="60 -90 880 990" className="h-full max-w-full" aria-hidden>
          <ellipse cx={CENTER} cy={878} rx={330} ry={20} fill="#fff" />
          <path d="M450 790h100v90H450z" fill="#6b3f2a" />
          {TIERS.map((t) => (
            <path key={t.fill} d={t.d} fill={t.fill} />
          ))}
          {settings.spinImageUrl ? (
            <image
              href={settings.spinImageUrl}
              x={CENTER - 100}
              y={-85}
              width={200}
              height={200}
            />
          ) : (
            <path
              d="M500 -5l27 58 63 7-47 43 13 62-56-31-56 31 13-62-47-43 63-7z"
              fill="#ffe08a"
            />
          )}
          {categories.map((category, i) => (
            <TreeBauble
              key={category.id}
              category={category}
              place={places[i]}
              isLit={category.id === litId}
              isDecided={isDecided}
            />
          ))}
        </svg>
      </button>
    </div>
  );
}
