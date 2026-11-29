interface JalebiBarsProps {
  active: boolean;
  className?: string;
}

/** Small blue equalizer flourish shown only while audio is playing. */
export default function JalebiBars({ active, className = "" }: JalebiBarsProps) {
  return (
    <span
      className={`jalebi-bars ${active ? "jalebi-bars-active" : ""} ${className}`.trim()}
      aria-hidden="true"
    >
      <span />
      <span />
      <span />
      <span />
    </span>
  );
}
