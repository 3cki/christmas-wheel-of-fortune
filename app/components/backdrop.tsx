import { DEFAULT_SKY } from "@/lib/game-types";

/** Share of the screen above the snow. "track" leaves room for the race. */
const HORIZON = { track: 26, view: 80 } as const;

/** Mountains at dusk behind every screen. Put it first inside the page. */
export function Backdrop({
  horizon = "view",
  from = DEFAULT_SKY.from,
  to = DEFAULT_SKY.to,
}: {
  horizon?: keyof typeof HORIZON;
  /** Sky colours, top and bottom. */
  from?: string;
  to?: string;
}) {
  const sky = HORIZON[horizon];
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 bg-[#efedff]">
      <div
        className="absolute inset-x-0 top-0"
        style={{ height: `${sky + 2}%`, backgroundImage: `linear-gradient(${from}, ${to})` }}
      />
      <svg
        viewBox="0 0 1600 270"
        preserveAspectRatio="none"
        className="absolute inset-x-0 h-[24%] w-full"
        style={{ top: `${sky - 20}%` }}
      >
        <path
          d="M0 180L160 50 300 140 470 0 660 160 830 60 1010 165 1200 10 1380 150 1500 70 1600 140V270H0z"
          fill="#7d5a9c"
        />
        <path
          d="M470 0L530 52 490 48 465 70 430 35zM1200 10L1265 62 1220 56 1190 76 1150 52z"
          fill="#fff"
        />
        <path d="M0 226Q400 199 800 224T1600 216V271H0z" fill="#efedff" />
      </svg>
    </div>
  );
}
