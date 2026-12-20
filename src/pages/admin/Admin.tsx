import { NavLink, Navigate, Route, Routes } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../lib/auth';
import { Employees } from './Employees';
import { Departments } from './Departments';
import { Import } from './Import';

export function Admin() {
  const { t } = useTranslation();
  const { isManager, isOwner } = useAuth();
  if (!isManager) return <Navigate to="/" replace />;

  const tab = ({ isActive }: { isActive: boolean }) => (isActive ? 'on' : '');
  return (
    <>
      <h1>{t('admin.title')}</h1>
      <nav className="segmented">
        <NavLink to="mitarbeitende" className={tab} style={segStyle}>{t('admin.employees')}</NavLink>
        <NavLink to="abteilungen" className={tab} style={segStyle}>{t('admin.departments')}</NavLink>
        {isOwner && <NavLink to="import" className={tab} style={segStyle}>{t('admin.import')}</NavLink>}
      </nav>
      <Routes>
        <Route path="mitarbeitende" element={<Employees />} />
        <Route path="abteilungen" element={<Departments />} />
        <Route path="import" element={<Import />} />
        <Route path="*" element={<Navigate to="mitarbeitende" replace />} />
      </Routes>
    </>
  );
}

const segStyle: React.CSSProperties = {
  flex: 1, minHeight: 44, borderRadius: 9, display: 'grid', placeItems: 'center',
  textDecoration: 'none', color: 'inherit', fontWeight: 500,
};
