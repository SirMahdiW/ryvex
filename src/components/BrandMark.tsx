/**
 * Brand mark: a cut groove with a violet signal arc. Drawn as SVG so it stays
 * crisp in the Windows title bar, the web header and the phone tab bar.
 */
export default function BrandMark({ size = 22, className = "" }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect x="1.5" y="1.5" width="21" height="21" rx="6.5" stroke="currentColor" strokeOpacity="0.35" />
      <path
        d="M7.2 15.4c1.5 1.1 3.1 1.6 4.8 1.6 2.4 0 4.1-1.1 4.1-2.8 0-1.6-1.3-2.3-3.6-2.8-2.6-.6-3.9-1.4-3.9-3.1 0-1.9 1.8-3.1 4.4-3.1 1.6 0 3 .4 4.2 1.2"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <circle cx="17.6" cy="17.2" r="1.4" fill="currentColor" />
    </svg>
  );
}
