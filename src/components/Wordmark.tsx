export function Wordmark({ className = '' }: { className?: string }) {
  return (
    <span className={`wordmark ${className}`} aria-label="Rundai.Team">
      Rundai<span className="dot">.</span>
      <span className="accent">Team</span>
    </span>
  );
}
