import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../lib/auth';
import { LanguagePicker } from '../components/LanguagePicker';
import { InstallHelp } from '../components/InstallHelp';
import { PushToggle } from '../components/PushToggle';
import { isStandalone } from '../lib/platform';
import type { PushState } from '../lib/push';

// Einrichtung beim ersten Start: Sprache, App installieren, Benachrichtigungen
export function Setup() {
  const { t } = useTranslation();
  const { employee, updateMe } = useAuth();
  const [push, setPush] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  if (!employee) return null;

  async function finish() {
    setBusy(true);
    await updateMe({ onboarded_at: new Date().toISOString() });
  }

  return (
    <main className="screen" style={{ paddingTop: 'calc(env(safe-area-inset-top) + 24px)' }}>
      <h1>{t('setup.title')}</h1>
      <p>{t('setup.hello', { name: '\u2068' + employee.first_name + '\u2069' })}</p>

      <section className="card step done">
        <div className="num">1</div>
        <div className="body">
          <h2>{t('lang.choose')}</h2>
          <p className="muted">{t('setup.stepLanguage')}</p>
          <LanguagePicker value={employee.language} onChange={(l) => updateMe({ language: l })} />
        </div>
      </section>

      <section className={`card step ${isStandalone() ? 'done' : ''}`}>
        <div className="num">2</div>
        <div className="body">
          <h2>{t('setup.stepInstall')}</h2>
          <InstallHelp />
        </div>
      </section>

      <section className={`card step ${push === 'on' ? 'done' : ''}`}>
        <div className="num">3</div>
        <div className="body">
          <h2>{t('setup.stepPush')}</h2>
          <p className="muted">{t('setup.pushText')}</p>
          <PushToggle onChange={setPush} />
        </div>
      </section>

      <div className="stack">
        <button className="btn" onClick={finish} disabled={busy}>
          {push === 'on' ? t('setup.done') : t('setup.later')}
        </button>
      </div>
    </main>
  );
}
