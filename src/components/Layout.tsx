import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../lib/auth';
import { useUnread } from '../lib/unread';
import { useSwipe } from '../lib/swipe';
import { useWide } from '../lib/useWide';
import { reportOnline, useWhileVisible } from '../lib/presence';
import { AdminIcon, BookIcon, ChatIcon, HomeIcon, ProfileIcon, SearchIcon, SettingsIcon, TasksIcon, TeamIcon, TrainingIcon } from './Icons';
import { Wordmark } from './Wordmark';
import { Avatar } from './Avatar';

export function Layout() {
  const { t } = useTranslation();
  const { isManager, employee } = useAuth();
  const { unread } = useUnread();
  const { pathname } = useLocation();
  const [online, setOnline] = useState(navigator.onLine);
  useWhileVisible(reportOnline);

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

  // Unten auf dem Handy: fünf Bereiche. Suche, Team, Profil und Verwaltung liegen oben rechts
  // (am Computer stehen alle im Seitenmenü).
  const items = [
    { to: '/start', label: t('nav.home'), icon: <HomeIcon /> },
    { to: '/chat', label: t('nav.chat'), icon: <ChatIcon />, badge: unread },
    { to: '/aufgaben', label: t('nav.tasks'), icon: <TasksIcon /> },
    { to: '/schulungen', label: t('nav.training'), icon: <TrainingIcon /> },
    { to: '/wissen', label: t('nav.knowledge'), icon: <BookIcon /> },
  ];
  const main = useSwipe(items.map((i) => i.to), !useWide());
  const deskOnly = [
    { to: '/suche', label: t('search.title'), icon: <SearchIcon /> },
    { to: '/team', label: t('nav.team'), icon: <TeamIcon /> },
    ...(isManager ? [{ to: '/verwaltung', label: t('nav.admin'), icon: <AdminIcon /> }] : []),
    { to: '/profil', label: t('nav.profile'), icon: <ProfileIcon /> },
  ];
  const wide = ['/verwaltung', '/aufgaben', '/team', '/wissen'].some((p) => pathname.startsWith(p));
  // Im geöffneten Chat braucht das Eingabefeld den Platz der unteren Leiste
  const inRoom = /^\/chat\/.+/.test(pathname);

  return (
    <div className={`app-shell ${inRoom ? 'in-room' : ''}`}>
      <header className="topbar">
        <Wordmark />
        <div className="topbar-actions">
          <Link to="/suche" className="icon-btn" aria-label={t('search.title')}><SearchIcon /></Link>
          <Link to="/team" className="icon-btn" aria-label={t('nav.team')}><TeamIcon /></Link>
          {isManager && (
            <Link to="/verwaltung" className="icon-btn" aria-label={t('nav.admin')}><SettingsIcon /></Link>
          )}
          <Link to="/profil" aria-label={t('nav.profile')} className="avatar-link">
            <Avatar id={employee?.id} name={employee ? `${employee.first_name} ${employee.last_name}` : ''} />
          </Link>
        </div>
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
        <span className="nav-spacer" />
        {deskOnly.map((i) => (
          <NavLink key={i.to} to={i.to} className={({ isActive }) => `desk-only ${isActive ? 'active' : ''}`}>
            <span className="nav-icon">{i.icon}</span>
            <span>{i.label}</span>
          </NavLink>
        ))}
      </nav>
      <main ref={main} className={`screen ${wide ? 'wide' : ''}`}>
        <Outlet />
      </main>
    </div>
  );
}
