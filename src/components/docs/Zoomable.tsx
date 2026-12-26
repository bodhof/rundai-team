import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

const STEPS = [1, 1.5, 2, 3];

// Seiten größer stellen; bei Vergrößerung lässt sich der Inhalt seitlich schieben
export function Zoomable({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const [step, setStep] = useState(0);
  return (
    <div className="doc-pages">
      <div className="doc-zoom">
        <button aria-label={t('kb.zoomOut')} disabled={step === 0} onClick={() => setStep(step - 1)}>−</button>
        <span>{STEPS[step] * 100} %</span>
        <button aria-label={t('kb.zoomIn')} disabled={step === STEPS.length - 1} onClick={() => setStep(step + 1)}>+</button>
      </div>
      <div className="doc-scroll" dir="ltr">
        <div style={{ width: `${STEPS[step] * 100}%` }}>{children}</div>
      </div>
    </div>
  );
}
