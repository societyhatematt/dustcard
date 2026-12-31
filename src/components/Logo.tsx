export function DustMark({
  size = 28,
  color = "#0F3D2E",
}: {
  size?: number;
  color?: string;
}) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <rect x="6" y="14" width="7" height="7" rx="1.2" fill={color} />
      <rect x="16" y="8" width="7" height="7" rx="1.2" fill={color} />
      <rect x="16" y="20" width="7" height="7" rx="1.2" fill={color} />
      <rect x="6" y="28" width="7" height="7" rx="1.2" fill={color} />
      <rect x="16" y="34" width="7" height="7" rx="1.2" fill={color} />
      <rect x="6" y="42" width="7" height="7" rx="1.2" fill={color} />
      <path
        d="M28 16h22a8 8 0 0 1 8 8v16a8 8 0 0 1-8 8H28"
        stroke={color}
        strokeWidth="4.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function DustWordmark({ inverted = false }: { inverted?: boolean }) {
  const color = inverted ? "#ffffff" : "#0F3D2E";
  return (
    <span className="inline-flex items-center gap-2">
      <DustMark color={color} />
      <span className="text-[17px] font-medium tracking-[-0.02em]" style={{ color }}>
        DustCard
      </span>
    </span>
  );
}
