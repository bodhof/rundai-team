// Einfache Linien-Symbole (eigene Zeichnung, keine fremden Icon-Pakete)
const base = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

export const ChatIcon = () => (
  <svg viewBox="0 0 24 24" {...base} aria-hidden><path d="M4 5h16v11H9l-5 4z" /><path d="M8 9.5h8M8 12.5h5" /></svg>
);
export const TasksIcon = () => (
  <svg viewBox="0 0 24 24" {...base} aria-hidden><circle cx="6" cy="7" r="2" /><path d="M5.2 7l.6.6 1.2-1.3" /><path d="M11 7h9M11 12h9M11 17h9" /><circle cx="6" cy="12" r="2" /><circle cx="6" cy="17" r="2" /></svg>
);
export const TrainingIcon = () => (
  <svg viewBox="0 0 24 24" {...base} aria-hidden><path d="M2 9l10-5 10 5-10 5z" /><path d="M6 11v5c2 2 10 2 12 0v-5" /><path d="M22 9v6" /></svg>
);
export const ProfileIcon = () => (
  <svg viewBox="0 0 24 24" {...base} aria-hidden><circle cx="12" cy="8" r="4" /><path d="M4 21c1-4 4.5-6 8-6s7 2 8 6" /></svg>
);
export const AdminIcon = () => (
  <svg viewBox="0 0 24 24" {...base} aria-hidden><circle cx="9" cy="8" r="3.2" /><path d="M3 19c.8-3.2 3.2-5 6-5s5.2 1.8 6 5" /><path d="M16 5.5a3 3 0 010 5.6M18 14c1.6.6 2.7 2.4 3 5" /></svg>
);
export const ChevronIcon = () => (
  <svg viewBox="0 0 24 24" {...base} width="20" height="20" aria-hidden style={{ transform: 'var(--chev, none)' }}><path d="M9 6l6 6-6 6" /></svg>
);
