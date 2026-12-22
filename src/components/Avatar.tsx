export const PLAYER_AVATARS = [
  { id: 'cyber-1', label: 'Neon Ninja', primary: '#38bdf8', secondary: '#0284c7', accent: '#facc15' },
  { id: 'cyber-2', label: 'Byte Striker', primary: '#4ade80', secondary: '#15803d', accent: '#a3e635' },
  { id: 'cyber-3', label: 'Pixel Mage', primary: '#c084fc', secondary: '#7e22ce', accent: '#38bdf8' },
  { id: 'cyber-4', label: 'Kernel Ace', primary: '#fb923c', secondary: '#c2410c', accent: '#fef08a' },
  { id: 'cyber-5', label: 'Async Ghost', primary: '#f472b6', secondary: '#be185d', accent: '#67e8f9' },
  { id: 'cyber-6', label: 'Stack Knight', primary: '#facc15', secondary: '#a16207', accent: '#f43f5e' },
];

const RIVAL_PALETTES: Record<string, { primary: string; secondary: string; accent: string }> = {
  'bot-rookie': { primary: '#22c55e', secondary: '#14532d', accent: '#86efac' },
  'bot-bandit': { primary: '#10b981', secondary: '#064e3b', accent: '#fde047' },
  'bot-null': { primary: '#3b82f6', secondary: '#1e3a8a', accent: '#f43f5e' },
  'bot-async': { primary: '#8b5cf6', secondary: '#4c1d95', accent: '#22d3ee' },
  'bot-boss': { primary: '#ef4444', secondary: '#7f1d1d', accent: '#facc15' },
};

export function FighterAvatar({
  avatarId,
  size = 56,
  isRival = false,
  className = '',
}: {
  avatarId: string;
  size?: number;
  isRival?: boolean;
  className?: string;
}) {
  const playerDef = PLAYER_AVATARS.find((a) => a.id === avatarId) ?? PLAYER_AVATARS[0];
  const palette = isRival
    ? RIVAL_PALETTES[avatarId] ?? RIVAL_PALETTES['bot-null']
    : playerDef;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <rect x="2" y="2" width="60" height="60" rx="16" fill={palette.secondary} fillOpacity="0.45" stroke={palette.primary} strokeWidth="2.5" />
      <path
        d="M12 52C14 40 22 36 32 36C42 36 50 40 52 52"
        fill={palette.primary}
        fillOpacity="0.28"
        stroke={palette.primary}
        strokeWidth="2"
      />
      {isRival ? (
        <>
          <rect x="18" y="16" width="28" height="20" rx="6" fill="#0f172a" stroke={palette.primary} strokeWidth="2.2" />
          <circle cx="27" cy="26" r="3" fill={palette.accent} />
          <circle cx="37" cy="26" r="3" fill={palette.accent} />
          <path d="M32 10V16" stroke={palette.accent} strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="32" cy="9" r="2.5" fill={palette.accent} />
          <path d="M25 32H39" stroke={palette.primary} strokeWidth="2" strokeLinecap="round" />
        </>
      ) : (
        <>
          <circle cx="32" cy="24" r="12" fill="#0f172a" stroke={palette.primary} strokeWidth="2.2" />
          <rect x="22" y="20" width="20" height="7" rx="3.5" fill={palette.primary} />
          <circle cx="27" cy="23.5" r="1.6" fill="#0b0f17" />
          <circle cx="37" cy="23.5" r="1.6" fill="#0b0f17" />
          <path d="M20 18L32 10L44 18" stroke={palette.accent} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
    </svg>
  );
}
