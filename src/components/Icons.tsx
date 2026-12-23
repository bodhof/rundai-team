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
export const BackIcon = () => (
  <svg viewBox="0 0 24 24" {...base} width="24" height="24" aria-hidden className="flip-rtl"><path d="M15 5l-7 7 7 7" /></svg>
);
export const SendIcon = () => (
  <svg viewBox="0 0 24 24" {...base} width="22" height="22" aria-hidden className="flip-rtl"><path d="M4 12l16-8-6 16-2.5-6.5z" /><path d="M11.5 13.5L20 4" /></svg>
);
export const CameraIcon = () => (
  <svg viewBox="0 0 24 24" {...base} width="24" height="24" aria-hidden><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>
);
export const MicIcon = () => (
  <svg viewBox="0 0 24 24" {...base} width="24" height="24" aria-hidden><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0014 0M12 18v3" /></svg>
);
export const StopIcon = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden><rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" /></svg>
);
export const MegaphoneIcon = () => (
  <svg viewBox="0 0 24 24" {...base} width="22" height="22" aria-hidden><path d="M3 10v4h4l8 5V5L7 10z" /><path d="M18 9a4 4 0 010 6" /></svg>
);
export const PeopleIcon = () => (
  <svg viewBox="0 0 24 24" {...base} width="22" height="22" aria-hidden><circle cx="9" cy="8" r="3" /><path d="M3 19c.8-3 3.2-5 6-5s5.2 2 6 5" /><circle cx="17" cy="9" r="2.4" /><path d="M16 14c2.4 0 4.3 1.6 5 4" /></svg>
);
export const SunIcon = () => (
  <svg viewBox="0 0 24 24" {...base} width="22" height="22" aria-hidden><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>
);
export const StarIcon = ({ filled = false }: { filled?: boolean }) => (
  <svg viewBox="0 0 24 24" {...base} width="22" height="22" aria-hidden fill={filled ? 'currentColor' : 'none'}><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" /></svg>
);
export const CalendarIcon = () => (
  <svg viewBox="0 0 24 24" {...base} width="22" height="22" aria-hidden><rect x="3.5" y="5" width="17" height="15" rx="2" /><path d="M3.5 10h17M8 3v4M16 3v4" /></svg>
);
export const UserIcon = () => (
  <svg viewBox="0 0 24 24" {...base} width="22" height="22" aria-hidden><circle cx="12" cy="8" r="4" /><path d="M4 21c1-4 4.5-6 8-6s7 2 8 6" /></svg>
);
export const ListIcon = () => (
  <svg viewBox="0 0 24 24" {...base} width="22" height="22" aria-hidden><path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" /></svg>
);
export const RepeatIcon = () => (
  <svg viewBox="0 0 24 24" {...base} width="16" height="16" aria-hidden><path d="M17 2l3 3-3 3" /><path d="M4 11V9a4 4 0 014-4h12M7 22l-3-3 3-3" /><path d="M20 13v2a4 4 0 01-4 4H4" /></svg>
);
export const CheckCircle = ({ done }: { done: boolean }) => (
  <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden>
    <circle cx="12" cy="12" r="10" fill={done ? 'var(--terracotta)' : 'none'} stroke={done ? 'var(--terracotta)' : 'var(--ink-soft)'} strokeWidth="1.8" />
    {done && <path d="M7.5 12.5l3 3 6-6.5" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />}
  </svg>
);
