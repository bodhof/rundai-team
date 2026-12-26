import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { canPromptInstall, isIOS, isIOSSafari, isStandalone, onInstallChange, promptInstall } from '../lib/platform';
import { Sheet } from './Sheet';

// iPhone-Teilen-Symbol (Quadrat mit Pfeil nach oben), so wie es in Safari aussieht
const ShareIcon = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#0a84ff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M12 15V3M8 7l4-4 4 4" /><path d="M7 10H5.5A1.5 1.5 0 004 11.5v8A1.5 1.5 0 005.5 21h13a1.5 1.5 0 001.5-1.5v-8a1.5 1.5 0 00-1.5-1.5H17" />
  </svg>
);
const AddIcon = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
    <rect x="3.5" y="3.5" width="17" height="17" rx="4" /><path d="M12 8v8M8 12h8" />
  </svg>
);

// Knopf "App installieren". Auf Android öffnet er die Installation direkt,
// auf dem iPhone (das keine direkte Installation erlaubt) eine bebilderte Anleitung.
export function InstallHelp({ compact = false }: { compact?: boolean }) {
  const { t } = useTranslation();
  const [, rerender] = useState(0);
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    const off = onInstallChange(() => rerender((n) => n + 1));
    return () => {
      off();
    };
  }, []);

  if (isStandalone()) return compact ? null : <p className="notice ok">{t('setup.installed')}</p>;

  async function install() {
    if (canPromptInstall()) {
      await promptInstall();
      return;
    }
    setOpen(true);
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(location.origin);
      setCopied(true);
    } catch {
      /* Kopieren nicht möglich */
    }
  }

  return (
    <>
      {!compact && <p className="muted">{isIOS() ? t('install.introIos') : t('setup.installAndroid')}</p>}
      <button className={`btn ${compact ? 'small' : 'dark'}`} onClick={install}>{t('setup.installButton')}</button>

      <Sheet open={open} onClose={() => setOpen(false)}>
        <h2>{t('install.title')}</h2>
        {isIOS() && !isIOSSafari() ? (
          <>
            <p>{t('setup.installIosOtherBrowser')}</p>
            <button className="btn secondary" onClick={copyLink}>{copied ? t('install.copied') : t('install.copyLink')}</button>
          </>
        ) : isIOS() ? (
          <ol className="install-steps">
            <li><span className="install-num">1</span><span>{t('install.ios1')}</span><span className="install-icon"><ShareIcon /></span></li>
            <li><span className="install-num">2</span><span>{t('install.ios2')}</span><span className="install-icon"><AddIcon /></span></li>
            <li><span className="install-num">3</span><span>{t('install.ios3')}</span></li>
            <li><span className="install-num">4</span><span>{t('install.ios4')}</span></li>
          </ol>
        ) : (
          <p>{t('setup.installAndroidManual')}</p>
        )}
        {isIOS() && isIOSSafari() && <p className="small muted">{t('install.iosHint')}</p>}
        <button className="btn" style={{ marginTop: 12 }} onClick={() => setOpen(false)}>{t('install.understood')}</button>
      </Sheet>
    </>
  );
}

// Hinweis-Karte auf der Startseite, solange die App nicht vom Home-Bildschirm geöffnet wird
const HIDE_KEY = 'rundai.installHiddenUntil';
export function InstallCard() {
  const { t } = useTranslation();
  const [hidden, setHidden] = useState(() => Number(localStorage.getItem(HIDE_KEY) ?? 0) > Date.now());
  if (isStandalone() || hidden) return null;
  return (
    <div className="install-card">
      <img src="/icons/icon-192.png" alt="" />
      <div className="grow">
        <div className="title">{t('install.cardTitle')}</div>
        <div className="small muted">{t('install.cardText')}</div>
        <div className="row-start" style={{ marginTop: 8 }}>
          <InstallHelp compact />
          <button className="btn ghost small" onClick={() => { localStorage.setItem(HIDE_KEY, String(Date.now() + 7 * 864e5)); setHidden(true); }}>{t('setup.later')}</button>
        </div>
      </div>
    </div>
  );
}
