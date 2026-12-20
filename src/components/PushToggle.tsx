import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { disablePush, enablePush, getPushState, type PushState } from '../lib/push';
import { isIOS, isStandalone } from '../lib/platform';

// Schaltet Push auf diesem Gerät ein oder aus und erklärt, warum es ggf. nicht geht.
export function PushToggle({ onChange, allowDisable = false }: { onChange?: (s: PushState) => void; allowDisable?: boolean }) {
  const { t } = useTranslation();
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    getPushState().then((s) => {
      setState(s);
      onChange?.(s);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function run(fn: () => Promise<PushState>) {
    setBusy(true);
    setError(false);
    try {
      const s = await fn();
      setState(s);
      onChange?.(s);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  if (state === null) return null;
  if (isIOS() && !isStandalone()) return <p className="notice info">{t('setup.pushIosNeedsInstall')}</p>;
  if (state === 'unsupported') return <p className="notice info">{t('setup.pushUnsupported')}</p>;
  if (state === 'denied') return <p className="notice info">{t('setup.pushDenied')}</p>;

  return (
    <>
      {error && <p className="notice error">{t('app.error')}</p>}
      {state === 'on' ? (
        <>
          <p className="notice ok">{t('setup.pushOn')}</p>
          {allowDisable && (
            <button className="btn secondary" disabled={busy} onClick={() => run(disablePush)}>
              {t('profile.pushDisable')}
            </button>
          )}
        </>
      ) : (
        <button className="btn" disabled={busy} onClick={() => run(enablePush)}>
          {t('setup.pushButton')}
        </button>
      )}
    </>
  );
}
