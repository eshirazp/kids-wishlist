const LIGHTS = [
  "#8E2438",
  "#1F6B45",
  "#C6A15B",
  "#8E2438",
  "#1F6B45",
  "#C6A15B",
  "#8E2438",
  "#1F6B45",
  "#C6A15B",
]

const FLAKES = [
  { left: "0%", size: 14 },
  { left: "22%", size: 10 },
  { left: "78%", size: 12 },
  { left: "100%", size: 11 },
]

export function Lights() {
  return (
    <div className="relative mx-auto mb-6 max-w-xs pt-6" aria-hidden="true">
      {FLAKES.map((flake) => (
        <svg
          key={flake.left}
          viewBox="0 0 24 24"
          className="absolute top-0"
          style={{
            left: flake.left,
            width: flake.size,
            height: flake.size,
            transform: "translateX(-50%)",
            color: "oklch(0.55 0.04 230)",
          }}
        >
          <path
            d="M12 2v20M4.5 6.5l15 11M4.5 17.5l15-11"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
      ))}
      <div className="relative flex items-center justify-between">
        <div className="absolute inset-x-0 top-1/2 h-px bg-foreground/15" />
        {LIGHTS.map((color, index) => (
          <span
            key={`${color}-${index}`}
            className="bulb relative size-3 rounded-full"
            style={{
              backgroundColor: color,
              color,
              animationDelay: `${index * 0.25}s`,
            }}
          />
        ))}
      </div>
    </div>
  )
}
