import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { callFunction } from '../lib/supabase';
import type { MuteReason } from '../../supabase/functions/_shared/mute.ts';

type TestResult = { sent: number; reasons: MuteReason[] };
type Outcome = 'sent' | 'no_device' | 'failed' | MuteReason;

const TEXT = {
  sent: 'testPush.sent',
  no_device: 'testPush.noDevice',
  failed: 'app.error',
  off: 'testPush.off',
  off_duty: 'testPush.offDuty',
  quiet: 'testPush.quiet',
} as const satisfies Record<Outcome, string>;

// Schickt eine Testnachricht nach denselben Regeln wie echte Nachrichten
// und erklärt, warum gegebenenfalls nichts ankommt.
export function TestPush({ className }: { className: string }) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);

  async function send() {
    setBusy(true);
    setOutcome(null);
    try {
      const res = await callFunction<TestResult>('send-push', { test: true });
      setOutcome(res.reasons[0] ?? (res.sent > 0 ? 'sent' : 'no_device'));
    } catch {
      setOutcome('failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" className={className} disabled={busy} onClick={send}>{t('testPush.button')}</button>
      {outcome && (
        <p role="status" className={`notice small ${outcome === 'sent' ? 'ok' : outcome === 'failed' ? 'error' : 'info'}`}>{t(TEXT[outcome])}</p>
      )}
    </>
  );
}
