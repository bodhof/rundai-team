import { NavLink, Navigate, Route, Routes } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../lib/auth';
import { Employees } from './Employees';
import { Departments } from './Departments';
import { Import } from './Import';
import { ChatGroups } from './ChatGroups';
import { Courses } from './Courses';
import { KnowledgeAdmin } from './KnowledgeAdmin';
import { CourseEditor } from './CourseEditor';

export function Admin() {
  const { t } = useTranslation();
  const { isManager, isOwner } = useAuth();
  if (!isManager) return <Navigate to="/" replace />;

  const tab = ({ isActive }: { isActive: boolean }) => (isActive ? 'on' : '');
  return (
    <div className="admin">
      <h1>{t('admin.title')}</h1>
      <nav className="tabs">
        <NavLink to="mitarbeitende" className={tab}>{t('admin.employees')}</NavLink>
        <NavLink to="abteilungen" className={tab}>{t('admin.departments')}</NavLink>
        <NavLink to="gruppen" className={tab}>{t('admin.groups')}</NavLink>
        <NavLink to="schulungen" className={tab}>{t('nav.training')}</NavLink>
        <NavLink to="wissen" className={tab}>{t('nav.knowledge')}</NavLink>
        {isOwner && <NavLink to="import" className={tab}>{t('admin.import')}</NavLink>}
      </nav>
      <Routes>
        <Route path="mitarbeitende" element={<Employees />} />
        <Route path="abteilungen" element={<Departments />} />
        <Route path="gruppen" element={<ChatGroups />} />
        <Route path="schulungen" element={<Courses />} />
        <Route path="schulungen/:id" element={<CourseEditor />} />
        <Route path="wissen" element={<KnowledgeAdmin />} />
        <Route path="import" element={<Import />} />
        <Route path="*" element={<Navigate to="mitarbeitende" replace />} />
      </Routes>
    </div>
  );
}
