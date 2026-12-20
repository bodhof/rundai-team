import { useEffect, useRef, type ReactNode } from 'react';

// Von unten einfahrendes Fenster (auf dem PC mittig)
export function Sheet({ open, onClose, children }: { open: boolean; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} className="sheet" onClose={onClose} onCancel={onClose}>
      {open && <div className="sheet-body">{children}</div>}
    </dialog>
  );
}
