import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../lib/auth';
import { useUnread } from '../lib/unread';
import { AdminIcon, ChatIcon, ProfileIcon, TasksIcon, TrainingIcon } from './Icons';
import { Wordmark } from './Wordmark';

export function Layout() {
  const { t } = useTranslation();
  const { isManager } = useAuth();
  const { unread } = useUnread();
  const { pathname } = useLocation();
  const [online, setOnline] = useState(navigator.onLine);

  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  const items = [
    { to: '/chat', label: t('nav.chat'), icon: <ChatIcon />, badge: unread },
    { to: '/aufgaben', label: t('nav.tasks'), icon: <TasksIcon /> },
    { to: '/schulungen', label: t('nav.training'), icon: <TrainingIcon /> },
    ...(isManager ? [{ to: '/verwaltung', label: t('nav.admin'), icon: <AdminIcon /> }] : []),
    { to: '/profil', label: t('nav.profile'), icon: <ProfileIcon /> },
  ];
  // Im geöffneten Chat braucht das Eingabefeld den Platz der unteren Leiste
  const inRoom = /^\/chat\/.+/.test(pathname);

  return (
    <div className={`app-shell ${inRoom ? 'in-room' : ''}`}>
      <header className="topbar">
        <Wordmark />
        <img src="/logo-negativ.png" alt="Bodenmaiser Hof" />
      </header>
      {!online && <div className="offline-bar">{t('app.offline')}</div>}
      <nav className="bottomnav">
        <div className="side-brand">
          <Wordmark />
          <img src="/logo-negativ.png" alt="Bodenmaiser Hof" />
        </div>
        {items.map((i) => (
          <NavLink key={i.to} to={i.to} className={({ isActive }) => (isActive ? 'active' : '')}>
            <span className="nav-icon">
              {i.icon}
              {i.badge ? <span className="nav-badge">{i.badge > 99 ? '99+' : i.badge}</span> : null}
            </span>
            <span>{i.label}</span>
          </NavLink>
        ))}
      </nav>
      <main className={`screen ${pathname.startsWith('/verwaltung') || pathname.startsWith('/aufgaben') ? 'wide' : ''}`}>
        <Outlet />
      </main>
    </div>
  );
}
