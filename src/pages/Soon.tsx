import { useTranslation } from 'react-i18next';
import { ChatIcon, TasksIcon, TrainingIcon } from '../components/Icons';

// Platzhalter für die Module der nächsten Stufen
export function Soon({ module }: { module: 'chat' | 'tasks' | 'training' }) {
  const { t } = useTranslation();
  const icon = { chat: <ChatIcon />, tasks: <TasksIcon />, training: <TrainingIcon /> }[module];
  const title = { chat: t('nav.chat'), tasks: t('nav.tasks'), training: t('nav.training') }[module];
  return (
    <>
      <h1>{title}</h1>
      <div className="card empty">
        {icon}
        <h2>
          <span className="accent">{t('soon.title')}</span>
        </h2>
        <p className="muted">{t(`soon.${module}`)}</p>
      </div>
    </>
  );
}
