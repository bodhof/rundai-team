import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { canPromptInstall, isIOS, isIOSSafari, isStandalone, onInstallChange, promptInstall } from '../lib/platform';

// Erklärt je nach Handy, wie man die App auf den Home-Bildschirm legt.
export function InstallHelp() {
  const { t } = useTranslation();
  const [, rerender] = useState(0);
  useEffect(() => {
    const off = onInstallChange(() => rerender((n) => n + 1));
    return () => {
      off();
    };
  }, []);

  if (isStandalone()) return <p className="notice ok">{t('setup.installed')}</p>;
  if (isIOS()) return <p className="muted">{isIOSSafari() ? t('setup.installIos') : t('setup.installIosOtherBrowser')}</p>;
  if (canPromptInstall()) {
    return (
      <>
        <p className="muted">{t('setup.installAndroid')}</p>
        <button className="btn dark" onClick={() => promptInstall()}>
          {t('setup.installButton')}
        </button>
      </>
    );
  }
  return <p className="muted">{t('setup.installAndroidManual')}</p>;
}
