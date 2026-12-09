/**
 * RYVEX mark: an angular "R" whose leg becomes a play head, cut from a single
 * stroke. Drawn as SVG so it stays crisp in the Windows title bar, the web
 * header, the phone tab bar and the launcher icon at every size.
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
      <path
        d="M6.2 19.4V5.2h6.1c2.9 0 4.8 1.6 4.8 4.2 0 2-1.2 3.4-3.1 3.9l3.6 6.1h-3.4l-3.2-5.6H9.3v5.6z"
        fill="currentColor"
      />
      <path d="M9.3 7.7v4.4h2.6c1.6 0 2.6-.8 2.6-2.2s-1-2.2-2.6-2.2z" fill="#0a0a0b" fillOpacity="0.85" />
      <circle cx="18.3" cy="6.4" r="1.7" fill="currentColor" />
    </svg>
  );
}
