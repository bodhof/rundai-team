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
export const HomeIcon = () => (
  <svg viewBox="0 0 24 24" {...base} aria-hidden><path d="M4 10.5L12 4l8 6.5V20h-5v-5.5H9V20H4z" /></svg>
);
export const TeamIcon = () => (
  <svg viewBox="0 0 24 24" {...base} aria-hidden><path d="M5 4h12a2 2 0 012 2v14H7a2 2 0 01-2-2z" /><circle cx="12" cy="10" r="2.6" /><path d="M8.5 16.5c.6-1.8 2-2.7 3.5-2.7s2.9.9 3.5 2.7" /><path d="M5 18a2 2 0 012-2h12" /></svg>
);
export const PhoneIcon = () => (
  <svg viewBox="0 0 24 24" {...base} aria-hidden width="20" height="20"><path d="M6.5 3.5h3l1.5 4-2 1.3a11 11 0 006.2 6.2l1.3-2 4 1.5v3a2 2 0 01-2.2 2A17 17 0 014.5 5.7a2 2 0 012-2.2z" /></svg>
);
export const MailIcon = () => (
  <svg viewBox="0 0 24 24" {...base} aria-hidden width="20" height="20"><rect x="3" y="5.5" width="18" height="13" rx="2" /><path d="M3.5 7l8.5 6 8.5-6" /></svg>
);
export const HeartIcon = ({ filled = false }: { filled?: boolean }) => (
  <svg viewBox="0 0 24 24" {...base} fill={filled ? 'currentColor' : 'none'} aria-hidden width="20" height="20"><path d="M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z" /></svg>
);
export const CommentIcon = () => (
  <svg viewBox="0 0 24 24" {...base} aria-hidden width="20" height="20"><path d="M20 12a8 8 0 01-11.6 7.1L4 20l1-4A8 8 0 1120 12z" /></svg>
);
export const CakeIcon = () => (
  <svg viewBox="0 0 24 24" {...base} aria-hidden><path d="M4 20h16M5 20v-6a2 2 0 012-2h10a2 2 0 012 2v6" /><path d="M5 16c1.5 1 2.5 1 3.5 0s2.5-1 3.5 0 2.5 1 3.5 0 2-1 3.5 0" /><path d="M12 12V9M12 6.5c-.8-.8-.8-1.7 0-2.5.8.8.8 1.7 0 2.5z" /></svg>
);
export const StarBadgeIcon = () => (
  <svg viewBox="0 0 24 24" {...base} aria-hidden><circle cx="12" cy="9" r="6" /><path d="M12 6l1 2 2.2.3-1.6 1.5.4 2.2-2-1-2 1 .4-2.2L8.8 8.3 11 8z" /><path d="M8.5 14L7 21l5-2.5 5 2.5-1.5-7" /></svg>
);
export const PollIcon = () => (
  <svg viewBox="0 0 24 24" {...base} aria-hidden width="20" height="20"><path d="M5 20V11M12 20V4M19 20v-6" /></svg>
);
export const PinIcon = () => (
  <svg viewBox="0 0 24 24" {...base} aria-hidden width="16" height="16"><path d="M9 4h6l-1 5 3 3H7l3-3zM12 12v8" /></svg>
);
export const ImageIcon = () => (
  <svg viewBox="0 0 24 24" {...base} aria-hidden width="20" height="20"><rect x="3" y="4.5" width="18" height="15" rx="2.5" /><circle cx="8.5" cy="9.5" r="1.8" /><path d="M21 16l-5-5-9 8.5" /></svg>
);
export const SettingsIcon = () => (
  <svg viewBox="0 0 24 24" {...base} aria-hidden width="22" height="22"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z" /></svg>
);
export const SearchIcon = () => (
  <svg viewBox="0 0 24 24" {...base} aria-hidden width="18" height="18"><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></svg>
);
export const BookIcon = () => (
  <svg viewBox="0 0 24 24" {...base} aria-hidden><path d="M12 6.5C10 5 7 4.5 3.5 4.8v13.4c3.5-.3 6.5.2 8.5 1.8 2-1.6 5-2.1 8.5-1.8V4.8C17 4.5 14 5 12 6.5z" /><path d="M12 6.5V20" /></svg>
);
export const FolderIcon = () => (
  <svg viewBox="0 0 24 24" {...base} aria-hidden><path d="M3.5 6.5a1.5 1.5 0 011.5-1.5h4l2 2.5h8a1.5 1.5 0 011.5 1.5v8.5a1.5 1.5 0 01-1.5 1.5H5a1.5 1.5 0 01-1.5-1.5z" /></svg>
);
export const BriefcaseIcon = () => (
  <svg viewBox="0 0 24 24" {...base} aria-hidden width="22" height="22"><rect x="3.5" y="7.5" width="17" height="12" rx="2" /><path d="M9 7.5V6a1.5 1.5 0 011.5-1.5h3A1.5 1.5 0 0115 6v1.5M3.5 12.5h17" /></svg>
);
