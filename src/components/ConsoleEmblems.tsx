interface ConsoleEmblemProps {
  systemId: string;
  accentHex?: string;
  className?: string;
}

export function ConsoleEmblem({
  systemId,
  accentHex = '#e59a32',
  className = 'w-full h-full',
}: ConsoleEmblemProps) {
  switch (systemId) {
    case 'snes':
      return (
        <svg viewBox="0 0 240 80" fill="none" className={className} aria-label="Super Nintendo">
          <g transform="translate(18 22)">
            <circle cx="14" cy="6" r="6" fill="#3a6cd9" />
            <circle cx="28" cy="18" r="6" fill="#d94a4a" />
            <circle cx="14" cy="30" r="6" fill="#3aa86b" />
            <circle cx="0" cy="18" r="6" fill="#e5b832" />
          </g>
          <text
            x="66"
            y="41"
            fill="currentColor"
            fontFamily="var(--font-display)"
            fontWeight="700"
            fontSize="24"
            letterSpacing="0.06em"
          >
            SUPER NINTENDO
          </text>
          <text
            x="67"
            y="59"
            fill="currentColor"
            opacity="0.58"
            fontFamily="var(--font-body)"
            fontWeight="500"
            fontSize="10"
            letterSpacing="0.22em"
          >
            16-BIT ENTERTAINMENT
          </text>
        </svg>
      );
    case 'ps1':
      return (
        <svg viewBox="0 0 240 80" fill="none" className={className} aria-label="PlayStation">
          <rect x="18" y="20" width="32" height="40" rx="4" stroke={accentHex} strokeWidth="2.5" />
          <circle cx="34" cy="40" r="9" stroke="currentColor" strokeWidth="2" />
          <text
            x="66"
            y="44"
            fill="currentColor"
            fontFamily="var(--font-display)"
            fontWeight="700"
            fontSize="29"
            letterSpacing="0.05em"
          >
            PlayStation
          </text>
          <text
            x="67"
            y="60"
            fill="currentColor"
            opacity="0.55"
            fontFamily="var(--font-mono)"
            fontSize="10"
            letterSpacing="0.16em"
          >
            SCPH-5501 · 32-BIT
          </text>
        </svg>
      );
    case 'ps2':
      return (
        <svg viewBox="0 0 240 80" fill="none" className={className} aria-label="PlayStation 2">
          <path d="M22 24H46V40H22V56H48" stroke={accentHex} strokeWidth="4.5" strokeLinecap="square" />
          <text
            x="68"
            y="44"
            fill="currentColor"
            fontFamily="var(--font-display)"
            fontWeight="700"
            fontSize="28"
            letterSpacing="0.08em"
          >
            PS2
          </text>
          <text
            x="69"
            y="60"
            fill="currentColor"
            opacity="0.58"
            fontFamily="var(--font-mono)"
            fontSize="10"
            letterSpacing="0.18em"
          >
            EMOTION ENGINE · PCSX2
          </text>
        </svg>
      );
    case 'arcade':
      return (
        <svg viewBox="0 0 240 80" fill="none" className={className} aria-label="Arcade Classics">
          <circle cx="34" cy="28" r="9" fill={accentHex} />
          <rect x="31" y="37" width="6" height="16" fill="currentColor" opacity="0.85" />
          <rect x="18" y="51" width="32" height="5" rx="2" fill="currentColor" opacity="0.65" />
          <text
            x="68"
            y="44"
            fill="currentColor"
            fontFamily="var(--font-display)"
            fontWeight="700"
            fontSize="30"
            letterSpacing="0.08em"
          >
            ARCADE
          </text>
          <text
            x="69"
            y="60"
            fill="currentColor"
            opacity="0.58"
            fontFamily="var(--font-mono)"
            fontSize="10"
            letterSpacing="0.18em"
          >
            FBNEO · MAME · NEO GEO
          </text>
        </svg>
      );
    case 'gamecube':
      return (
        <svg viewBox="0 0 240 80" fill="none" className={className} aria-label="GameCube">
          <path d="M34 18L52 28.5V49.5L34 60L16 49.5V28.5L34 18Z" stroke={accentHex} strokeWidth="3" />
          <path d="M34 18V39L52 28.5M34 39L16 28.5" stroke="currentColor" strokeWidth="1.8" opacity="0.7" />
          <text
            x="68"
            y="44"
            fill="currentColor"
            fontFamily="var(--font-display)"
            fontWeight="700"
            fontSize="27"
            letterSpacing="0.06em"
          >
            GAMECUBE
          </text>
          <text
            x="69"
            y="60"
            fill="currentColor"
            opacity="0.58"
            fontFamily="var(--font-mono)"
            fontSize="10"
            letterSpacing="0.16em"
          >
            DOLPHIN · RVZ 60FPS
          </text>
        </svg>
      );
    case 'ports':
      return (
        <svg viewBox="0 0 240 80" fill="none" className={className} aria-label="Ports e PC">
          <rect x="16" y="24" width="36" height="24" rx="3" stroke={accentHex} strokeWidth="2.5" />
          <path d="M26 54H42M34 48V54" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
          <text
            x="68"
            y="44"
            fill="currentColor"
            fontFamily="var(--font-display)"
            fontWeight="700"
            fontSize="27"
            letterSpacing="0.06em"
          >
            PORTS E PC
          </text>
          <text
            x="69"
            y="60"
            fill="currentColor"
            opacity="0.58"
            fontFamily="var(--font-mono)"
            fontSize="10"
            letterSpacing="0.16em"
          >
            EXE · BAT · PORTMASTER
          </text>
        </svg>
      );
    case 'megadrive':
      return (
        <svg viewBox="0 0 240 80" fill="none" className={className} aria-label="Mega Drive">
          <path d="M16 52L28 24H38L26 52H16ZM36 52L48 24H56L44 52H36Z" fill={accentHex} />
          <text
            x="70"
            y="43"
            fill="currentColor"
            fontFamily="var(--font-display)"
            fontWeight="700"
            fontSize="26"
            letterSpacing="0.07em"
          >
            MEGA DRIVE
          </text>
          <text
            x="71"
            y="59"
            fill="currentColor"
            opacity="0.58"
            fontFamily="var(--font-mono)"
            fontSize="10"
            letterSpacing="0.18em"
          >
            SEGA · GENESIS PLUS GX
          </text>
        </svg>
      );
    case 'n64':
      return (
        <svg viewBox="0 0 240 80" fill="none" className={className} aria-label="Nintendo 64">
          <path d="M18 54V24H26L40 44V24H48V54H40L26 34V54H18Z" fill={accentHex} />
          <text
            x="66"
            y="44"
            fill="currentColor"
            fontFamily="var(--font-display)"
            fontWeight="700"
            fontSize="26"
            letterSpacing="0.06em"
          >
            NINTENDO 64
          </text>
          <text
            x="67"
            y="60"
            fill="currentColor"
            opacity="0.58"
            fontFamily="var(--font-mono)"
            fontSize="10"
            letterSpacing="0.16em"
          >
            MUPEN64PLUS-NEXT
          </text>
        </svg>
      );
    case 'psp':
      return (
        <svg viewBox="0 0 240 80" fill="none" className={className} aria-label="PSP">
          <rect x="14" y="26" width="44" height="26" rx="13" stroke={accentHex} strokeWidth="2.5" />
          <rect x="26" y="31" width="20" height="16" rx="1.5" fill="currentColor" opacity="0.7" />
          <text
            x="72"
            y="44"
            fill="currentColor"
            fontFamily="var(--font-display)"
            fontWeight="700"
            fontSize="30"
            letterSpacing="0.14em"
          >
            PSP
          </text>
          <text
            x="73"
            y="60"
            fill="currentColor"
            opacity="0.58"
            fontFamily="var(--font-mono)"
            fontSize="10"
            letterSpacing="0.16em"
          >
            PPSSPP · WIDESCREEN
          </text>
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 240 80" fill="none" className={className} aria-label="Game Boy Advance">
          <rect x="14" y="26" width="44" height="26" rx="8" stroke={accentHex} strokeWidth="2.5" />
          <rect x="27" y="31" width="18" height="16" rx="1.5" fill="currentColor" opacity="0.72" />
          <text
            x="72"
            y="44"
            fill="currentColor"
            fontFamily="var(--font-display)"
            fontWeight="700"
            fontSize="28"
            letterSpacing="0.08em"
          >
            GBA
          </text>
          <text
            x="73"
            y="60"
            fill="currentColor"
            opacity="0.58"
            fontFamily="var(--font-mono)"
            fontSize="10"
            letterSpacing="0.16em"
          >
            MGBA · 32-BIT PORTÁTIL
          </text>
        </svg>
      );
  }
}
