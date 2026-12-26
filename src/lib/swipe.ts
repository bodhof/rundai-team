import { useLayoutEffect, useRef, type RefObject } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

type Step = 1 | -1;

// Bereich links oder rechts daneben. Nur auf den Übersichten selbst, nicht in einem geöffneten Chat, Kurs oder Dokument.
export function neighbour(tabs: readonly string[], pathname: string, step: Step): string | null {
  const i = tabs.indexOf(pathname);
  return i < 0 ? null : (tabs[i + step] ?? null);
}

const EDGE = 28; // px am Rand gehören der Zurück-Geste von iPhone und Android
const SLOP = 10; // px, ab denen feststeht, ob gewischt oder gescrollt wird
const FAR = 0.3; // Anteil der Breite, ab dem auch langsames Ziehen wechselt
const FLICK = 40; // px, die bei schnellem Wischen reichen
const FAST = 0.3; // px pro ms
const PAUSE = 100; // ms Stillstand vor dem Loslassen: kein Schwung mehr

const scrollsSideways = (el: Element) =>
  el.scrollWidth > el.clientWidth && /auto|scroll/.test(getComputedStyle(el).overflowX);

function swipeable(target: Element, root: HTMLElement): boolean {
  if (target.closest('dialog, video, audio, input[type="range"]')) return false;
  for (let el: Element | null = target; el && el !== root; el = el.parentElement) {
    if (scrollsSideways(el)) return false;
  }
  // Im Eingabefeld verschiebt der Finger die Schreibmarke
  if (target === document.activeElement && target.matches('input, textarea')) return false;
  // Ein angefangener Kommentar oder Glückwunsch ginge beim Wechseln verloren
  const drafts = root.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('textarea, input[type="text"], input:not([type])');
  if ([...drafts].some((f) => f.value.trim())) return false;
  // Vergrößerte Seite verschieben, markierten Text erweitern
  return (window.visualViewport?.scale ?? 1) <= 1.01 && !document.getSelection()?.toString();
}

type Handlers = {
  canGo: (step: Step) => boolean;
  onGo: (step: Step) => void;
  // Verschiebung in px, 0 = zurück an den Platz
  onDrag: (dx: number) => void;
};

export function attachSwipe(root: HTMLElement, { canGo, onGo, onDrag }: Handlers): () => void {
  let start: { x: number; y: number } | null = null;
  let dragging = false;
  let last = { x: 0, t: 0, speed: 0 };

  // Nach links geht es weiter, auf Arabisch nach rechts
  const stepFor = (dx: number): Step => ((dx < 0) !== (document.documentElement.dir === 'rtl') ? 1 : -1);

  function cancel() {
    if (dragging) onDrag(0);
    start = null;
    dragging = false;
  }

  function onStart(e: TouchEvent) {
    cancel();
    if (e.touches.length !== 1) return;
    const { clientX: x, clientY: y } = e.touches[0];
    if (x < EDGE || x > window.innerWidth - EDGE || !swipeable(e.target as Element, root)) return;
    start = { x, y };
    last = { x, t: e.timeStamp, speed: 0 };
  }

  function onMove(e: TouchEvent) {
    if (!start) return;
    const { clientX: x, clientY: y } = e.touches[0];
    const dx = x - start.x;
    if (!dragging) {
      const dy = y - start.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < SLOP) return;
      // Nicht deutlich waagrecht: normales Scrollen
      if (Math.abs(dx) < Math.abs(dy) * 1.5) {
        start = null;
        return;
      }
      dragging = true;
    }
    // Läuft das Scrollen noch aus, lässt der Browser sich nicht aufhalten. Gewechselt wird trotzdem.
    if (e.cancelable) e.preventDefault();
    last = { x, t: e.timeStamp, speed: (x - last.x) / Math.max(e.timeStamp - last.t, 1) };
    onDrag(canGo(stepFor(dx)) ? dx : dx * 0.15);
  }

  function onEnd(e: TouchEvent) {
    if (!start || !dragging) return cancel();
    const dx = last.x - start.x;
    // Positiv: Der Finger war beim Loslassen noch in Wischrichtung unterwegs
    const speed = e.timeStamp - last.t > PAUSE ? 0 : last.speed * Math.sign(dx);
    const far = Math.abs(dx) > window.innerWidth * FAR && speed > -0.1;
    const flick = Math.abs(dx) > FLICK && speed > FAST;
    const step = stepFor(dx);
    if (!(far || flick) || !canGo(step)) return cancel();
    start = null;
    dragging = false;
    onGo(step);
  }

  root.addEventListener('touchstart', onStart, { passive: true });
  // Nicht passiv: Beim Wischen darf die Seite nicht gleichzeitig scrollen
  root.addEventListener('touchmove', onMove, { passive: false });
  root.addEventListener('touchend', onEnd);
  root.addEventListener('touchcancel', cancel);
  return () => {
    root.removeEventListener('touchstart', onStart);
    root.removeEventListener('touchmove', onMove);
    root.removeEventListener('touchend', onEnd);
    root.removeEventListener('touchcancel', cancel);
  };
}

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Auf dem Handy seitlich zwischen den Bereichen der unteren Leiste wischen
export function useSwipe(tabs: readonly string[], enabled: boolean): RefObject<HTMLElement> {
  const ref = useRef<HTMLElement>(null);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const latest = useRef({ tabs, pathname, navigate });
  latest.current = { tabs, pathname, navigate };
  // Seite, von der der neue Bereich hereinkommt: 1 = rechts, -1 = links
  const enterFrom = useRef<Step | null>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    const from = enterFrom.current;
    enterFrom.current = null;
    if (!el || !from) return;
    el.style.transition = '';
    el.style.transform = '';
    window.scrollTo(0, 0);
    if (!calm()) {
      el.animate([{ transform: `translateX(${from * 40}%)`, opacity: 0.2 }, { transform: 'none', opacity: 1 }], { duration: 200, easing: 'ease-out' });
    }
  }, [pathname]);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !enabled) return;
    const target = (step: Step) => neighbour(latest.current.tabs, latest.current.pathname, step);
    // Auf der ganzen Seite, denn unter kurzen Listen ist der Inhalt schon zu Ende
    const detach = attachSwipe(document.documentElement, {
      canGo: (step) => target(step) !== null,
      onGo: (step) => {
        const to = target(step);
        if (!to) return;
        enterFrom.current = document.documentElement.dir === 'rtl' ? (-step as Step) : step;
        latest.current.navigate(to);
      },
      onDrag: (dx) => {
        if (calm()) return;
        el.style.transition = dx ? 'none' : 'transform .2s ease-out';
        el.style.transform = dx ? `translateX(${dx}px)` : '';
      },
    });
    return () => {
      detach();
      el.style.transition = '';
      el.style.transform = '';
    };
  }, [enabled]);

  return ref;
}
