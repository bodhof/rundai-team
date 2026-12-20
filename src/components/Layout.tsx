import { useEffect, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../lib/auth';
import { AdminIcon, ChatIcon, ProfileIcon, TasksIcon, TrainingIcon } from './Icons';
import { Wordmark } from './Wordmark';

export function Layout() {
  const { t } = useTranslation();
  const { isManager } = useAuth();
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
    { to: '/chat', label: t('nav.chat'), icon: <ChatIcon /> },
    { to: '/aufgaben', label: t('nav.tasks'), icon: <TasksIcon /> },
    { to: '/schulungen', label: t('nav.training'), icon: <TrainingIcon /> },
    ...(isManager ? [{ to: '/verwaltung', label: t('nav.admin'), icon: <AdminIcon /> }] : []),
    { to: '/profil', label: t('nav.profile'), icon: <ProfileIcon /> },
  ];

  return (
    <>
      <header className="topbar">
        <Wordmark />
        <img src="/logo-negativ.png" alt="Bodenmaiser Hof" />
      </header>
      {!online && <div className="offline-bar">{t('app.offline')}</div>}
      <main className="screen">
        <Outlet />
      </main>
      <nav className="bottomnav">
        {items.map((i) => (
          <NavLink key={i.to} to={i.to} className={({ isActive }) => (isActive ? 'active' : '')}>
            {i.icon}
            <span>{i.label}</span>
          </NavLink>
        ))}
      </nav>
    </>
  );
}
