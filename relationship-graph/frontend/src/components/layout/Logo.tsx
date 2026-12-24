/** A grinning chilli in a VR headset, on fire: the app's brand mark. Keep public/favicon.svg the same. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} role="img" aria-label="โลโก้ นี้มันเรื่องราวสไปซี้นิ่">
      <defs>
        <linearGradient id="logo-chilli" x1="14" y1="14" x2="50" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FF6A3D" />
          <stop offset="100%" stopColor="#C81E1E" />
        </linearGradient>
        <linearGradient id="logo-fire" x1="32" y1="0" x2="32" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FACC15" />
          <stop offset="100%" stopColor="#FF7A1A" />
        </linearGradient>
      </defs>
      <path
        d="M32 1 C35 9 42 11 45 17 C47 15 47 12 46.5 9 C54 15 61 25 61 37 C61 53 48 63 32 63 C16 63 3 53 3 37 C3 28 8 21 13 16 C13.5 20 15 22 17.5 23 C18 14 25 9 32 1 Z"
        fill="url(#logo-fire)"
      />
      <path
        d="M15 33 C15 23 22 19 31 19 C42 19 50 24 50 35 C50 47 42 56 27 59.5 C24 60 23 57.5 25.5 56 C29 54 29.5 52 28 50 C19 46 15 41 15 33 Z"
        fill="url(#logo-chilli)"
      />
      <path
        d="M22 20.5 C25 16.5 28 17 30.5 16.5 C30.5 13.5 32.5 11.5 35.5 11 C37.5 10.7 38.3 13 36.7 13.8 C35.2 14.5 34.8 15.3 34.8 16.5 C38 17 41.5 18.5 43 21.5 C40 21 38 21.5 36 23.5 C34 21.3 31 21.3 28.8 23.2 C27 21 24.5 20.2 22 20.5 Z"
        fill="#2F9E44"
      />
      <rect x="11" y="27" width="42" height="16" rx="8" fill="#2B1408" />
      <circle cx="23" cy="35" r="5.5" fill="#FFD9B0" />
      <circle cx="41" cy="35" r="5.5" fill="#FFD9B0" />
      <path
        d="M20 36.3 Q23 32 26 36.3 M38 36.3 Q41 32 44 36.3"
        stroke="#2B1408"
        strokeWidth="2.4"
        fill="none"
        strokeLinecap="round"
      />
      <path d="M26 46.5 Q33 51 40 46" stroke="#2B1408" strokeWidth="2.6" fill="none" strokeLinecap="round" />
      <path d="M33.5 48.9 L38.3 47.2 C39.6 50.8 38.6 53 36.8 53.4 C34.9 53.8 33.7 51.9 33.5 48.9 Z" fill="#FF9DA8" />
    </svg>
  );
}
