import { Navigate, Route, Routes } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from './lib/auth';
import { Layout } from './components/Layout';
import { Login } from './pages/Login';
import { Setup } from './pages/Setup';
import { ChatList } from './pages/chat/ChatList';
import { ChatRoom } from './pages/chat/ChatRoom';
import { Tasks } from './pages/tasks/Tasks';
import { TrainingList } from './pages/training/TrainingList';
import { CourseView } from './pages/training/CourseView';
import { UnreadProvider } from './lib/unread';
import { Profile } from './pages/Profile';
import { Admin } from './pages/admin/Admin';
import { Feed } from './pages/feed/Feed';
import { Knowledge } from './pages/knowledge/Knowledge';
import { DocumentView } from './pages/knowledge/DocumentView';
import { Search } from './pages/Search';
import { AddressBook } from './pages/team/AddressBook';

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
    <UnreadProvider>
    <Routes>
      <Route element={<Layout />}>
        <Route path="/start" element={<Feed />} />
        <Route path="/team" element={<AddressBook />} />
        <Route path="/chat" element={<ChatList />} />
        <Route path="/chat/:id" element={<ChatRoom />} />
        <Route path="/aufgaben" element={<Tasks />} />
        <Route path="/aufgaben/:key" element={<Tasks />} />
        <Route path="/schulungen" element={<TrainingList />} />
        <Route path="/schulungen/:id" element={<CourseView />} />
        <Route path="/wissen" element={<Knowledge />} />
        <Route path="/wissen/ordner/:folderId" element={<Knowledge />} />
        <Route path="/wissen/:id" element={<DocumentView />} />
        <Route path="/suche" element={<Search />} />
        <Route path="/profil" element={<Profile />} />
        <Route path="/verwaltung/*" element={<Admin />} />
        <Route path="*" element={<Navigate to="/start" replace />} />
      </Route>
    </Routes>
    </UnreadProvider>
  );
}
