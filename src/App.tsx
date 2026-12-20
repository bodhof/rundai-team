import { Navigate, Route, Routes } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from './lib/auth';
import { Layout } from './components/Layout';
import { Login } from './pages/Login';
import { Setup } from './pages/Setup';
import { Soon } from './pages/Soon';
import { Profile } from './pages/Profile';
import { Admin } from './pages/admin/Admin';

export function App() {
  const { t } = useTranslation();
  const { loading, session, employee, signOut } = useAuth();

  if (loading) {
    return <main className="screen"><p className="muted">{t('app.loading')}</p></main>;
  }
  if (!session) return <Login />;
  if (!employee) {
    // Angemeldet, aber gesperrt oder nicht (mehr) als Mitarbeitende/r eingetragen
    return (
      <main className="screen">
        <div className="card">
          <h1>{t('blocked.title')}</h1>
          <p>{t('blocked.text')}</p>
          <button className="btn secondary" onClick={signOut}>{t('blocked.logout')}</button>
        </div>
      </main>
    );
  }
  if (!employee.onboarded_at) return <Setup />;

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/chat" element={<Soon module="chat" />} />
        <Route path="/aufgaben" element={<Soon module="tasks" />} />
        <Route path="/schulungen" element={<Soon module="training" />} />
        <Route path="/profil" element={<Profile />} />
        <Route path="/verwaltung/*" element={<Admin />} />
        <Route path="*" element={<Navigate to="/chat" replace />} />
      </Route>
    </Routes>
  );
}
