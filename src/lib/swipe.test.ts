// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { attachSwipe, neighbour } from './swipe';

const TABS = ['/start', '/chat', '/aufgaben', '/schulungen', '/wissen'];

describe('neighbour', () => {
  it('geht einen Bereich weiter oder zurück', () => {
    expect(neighbour(TABS, '/chat', 1)).toBe('/aufgaben');
    expect(neighbour(TABS, '/chat', -1)).toBe('/start');
  });
  it('endet am ersten und letzten Bereich', () => {
    expect(neighbour(TABS, '/start', -1)).toBeNull();
    expect(neighbour(TABS, '/wissen', 1)).toBeNull();
  });
  it('gilt nicht in geöffneten Chats, Dokumenten und anderen Seiten', () => {
    expect(neighbour(TABS, '/chat/abc', 1)).toBeNull();
    expect(neighbour(TABS, '/profil', 1)).toBeNull();
  });
});

describe('attachSwipe', () => {
  let root: HTMLElement;
  let detach: () => void;
  let now: number;
  const canGo = vi.fn((_step: 1 | -1) => true);
  const onGo = vi.fn();
  const onDrag = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    canGo.mockReturnValue(true);
    now = 0;
    document.documentElement.dir = 'ltr';
    window.innerWidth = 390;
    document.body.innerHTML = '<main><p id="text">Text</p><div id="row" style="overflow-x: auto"><b>Chip</b></div><dialog><i>Fenster</i></dialog><textarea></textarea></main>';
    root = document.querySelector('main')!;
    detach = attachSwipe(root, { canGo, onGo, onDrag });
  });
  afterEach(() => detach());

  function touch(target: Element, type: string, points: [number, number][], cancelable = true) {
    const e = new Event(type, { bubbles: true, cancelable });
    Object.defineProperties(e, {
      touches: { value: points.map(([clientX, clientY]) => ({ clientX, clientY })) },
      timeStamp: { value: now },
    });
    target.dispatchEvent(e);
    return e;
  }
  // Finger in vier Schritten von a nach b
  function swipe(a: [number, number], b: [number, number], { on = '#text', ms = 200 } = {}) {
    const el = document.querySelector(on)!;
    touch(el, 'touchstart', [a]);
    let last!: Event;
    for (let i = 1; i <= 4; i++) {
      now += ms / 4;
      last = touch(el, 'touchmove', [[a[0] + ((b[0] - a[0]) * i) / 4, a[1] + ((b[1] - a[1]) * i) / 4]]);
    }
    touch(el, 'touchend', []);
    return last;
  }

  it('wechselt nach links zum nächsten, nach rechts zum vorigen Bereich', () => {
    swipe([300, 400], [150, 410]);
    expect(onGo).toHaveBeenLastCalledWith(1);
    swipe([100, 400], [250, 410]);
    expect(onGo).toHaveBeenLastCalledWith(-1);
  });

  it('ist auf Arabisch gespiegelt', () => {
    document.documentElement.dir = 'rtl';
    swipe([300, 400], [150, 400]);
    expect(onGo).toHaveBeenLastCalledWith(-1);
  });

  it('hält die Seite beim Wischen fest, lässt senkrechtes Scrollen aber in Ruhe', () => {
    expect(swipe([300, 400], [150, 410]).defaultPrevented).toBe(true);
    onGo.mockClear();
    expect(swipe([200, 600], [170, 300]).defaultPrevented).toBe(false);
    expect(onGo).not.toHaveBeenCalled();
  });

  it('bleibt senkrecht, auch wenn der Finger danach zur Seite geht', () => {
    const el = document.querySelector('#text')!;
    touch(el, 'touchstart', [[300, 400]]);
    touch(el, 'touchmove', [[298, 360]]);
    touch(el, 'touchmove', [[100, 360]]);
    touch(el, 'touchend', []);
    expect(onGo).not.toHaveBeenCalled();
  });

  it('wechselt bei kurzem Schwung, aber nicht bei kurzem langsamem Ziehen', () => {
    swipe([300, 400], [240, 400], { ms: 100 });
    expect(onGo).toHaveBeenCalledTimes(1);
    swipe([300, 400], [240, 400], { ms: 800 });
    expect(onGo).toHaveBeenCalledTimes(1);
    expect(onDrag).toHaveBeenLastCalledWith(0);
  });

  it('bricht ab, wenn man den Finger zurückführt', () => {
    const el = document.querySelector('#text')!;
    touch(el, 'touchstart', [[300, 400]]);
    for (const x of [200, 120, 180, 240]) {
      now += 50;
      touch(el, 'touchmove', [[x, 400]]);
    }
    touch(el, 'touchend', []);
    expect(onGo).not.toHaveBeenCalled();
  });

  it('überlässt den Bildschirmrand der Zurück-Geste', () => {
    swipe([10, 400], [250, 400]);
    swipe([385, 400], [150, 400]);
    expect(onGo).not.toHaveBeenCalled();
  });

  it('greift nicht in seitlich scrollbaren Inhalten', () => {
    const row = document.querySelector('#row')!;
    Object.defineProperties(row, { scrollWidth: { value: 800 }, clientWidth: { value: 350 } });
    swipe([300, 400], [150, 400], { on: '#row b' });
    expect(onGo).not.toHaveBeenCalled();
  });

  it('greift in einer Reihe, die ganz hineinpasst', () => {
    const row = document.querySelector('#row')!;
    Object.defineProperties(row, { scrollWidth: { value: 350 }, clientWidth: { value: 350 } });
    swipe([300, 400], [150, 400], { on: '#row b' });
    expect(onGo).toHaveBeenCalledWith(1);
  });

  it('greift nicht in geöffneten Fenstern', () => {
    swipe([300, 400], [150, 400], { on: 'dialog i' });
    expect(onGo).not.toHaveBeenCalled();
  });

  it('verwirft keinen angefangenen Text', () => {
    document.querySelector('textarea')!.value = 'Alles Gute';
    swipe([300, 400], [150, 400]);
    expect(onGo).not.toHaveBeenCalled();
  });

  it('greift nicht beim Zoomen mit zwei Fingern', () => {
    const el = document.querySelector('#text')!;
    touch(el, 'touchstart', [[300, 400]]);
    touch(el, 'touchmove', [[260, 400]]);
    touch(el, 'touchstart', [[260, 400], [100, 400]]);
    expect(onDrag).toHaveBeenLastCalledWith(0);
    touch(el, 'touchmove', [[150, 400], [60, 400]]);
    touch(el, 'touchend', []);
    expect(onGo).not.toHaveBeenCalled();
  });

  it('wechselt auch, während das Scrollen noch ausläuft', () => {
    const el = document.querySelector('#text')!;
    touch(el, 'touchstart', [[300, 400]]);
    now += 100;
    touch(el, 'touchmove', [[150, 400]], false);
    touch(el, 'touchend', []);
    expect(onGo).toHaveBeenCalledWith(1);
  });

  it('federt am Ende der Reihe nur leicht nach', () => {
    canGo.mockReturnValue(false);
    swipe([300, 400], [150, 400]);
    expect(onGo).not.toHaveBeenCalled();
    const pulled = Math.max(...onDrag.mock.calls.map(([dx]) => Math.abs(dx)));
    expect(pulled).toBeGreaterThan(0);
    expect(pulled).toBeLessThan(50);
  });
});
