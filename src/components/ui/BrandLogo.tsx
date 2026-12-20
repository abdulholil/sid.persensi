export function BrandLogo({ className = "w-9 h-9" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Logo SiPresensi Banten"
    >
      <defs>
        <linearGradient id="shieldGrad" x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#00288e" />
          <stop offset="100%" stopColor="#0058be" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#shieldGrad)" />
      <path
        d="M32 11L49 18V31C49 42.5 41.7 51.4 32 54.5C22.3 51.4 15 42.5 15 31V18L32 11Z"
        fill="#ffffff"
        fillOpacity="0.14"
        stroke="#ffffff"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <circle cx="32" cy="29" r="7.5" stroke="#6ffbbe" strokeWidth="2.75" />
      <path
        d="M28 29L31 32L37 26"
        stroke="#6ffbbe"
        strokeWidth="2.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M24 44C26.2 40.5 29 39 32 39C35 39 37.8 40.5 40 44"
        stroke="#ffffff"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
