const bindings: Readonly<Record<string, string>> = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ArrowUp: 'faster',
  KeyW: 'faster',
  ArrowDown: 'slower',
  KeyS: 'slower',
  Space: 'fire',
  Escape: 'pause',
  KeyP: 'pause',
  Enter: 'start',
  KeyM: 'mute',
};

export class InputManager {
  private readonly keys = new Map<string, string>();
  private readonly touches = new Map<number, HTMLElement>();
  private readonly actions = new Set<string>();
  private readonly listeners = new AbortController();

  constructor(controls: HTMLElement) {
    const { signal } = this.listeners;
    window.addEventListener('keydown', this.keyDown, { signal });
    window.addEventListener('keyup', this.keyUp, { signal });
    window.addEventListener('blur', this.clear, { signal });
    controls.addEventListener(
      'pointerdown',
      (event) => {
        if (event.button !== 0) return;
        const button = (event.target as HTMLElement).closest<HTMLElement>(
          '[data-control]',
        );
        if (!button?.dataset.control) return;
        event.preventDefault();
        button.setPointerCapture(event.pointerId);
        this.touches.set(event.pointerId, button);
        button.classList.add('held');
        if (button.dataset.control === 'fire') this.actions.add('fire');
      },
      { signal },
    );
    for (const type of [
      'pointerup',
      'pointercancel',
      'lostpointercapture',
    ] as const) {
      controls.addEventListener(
        type,
        (event) => {
          const button = this.touches.get(event.pointerId);
          this.touches.delete(event.pointerId);
          if (!button) return;
          for (const held of this.touches.values()) {
            if (held === button) return;
          }
          button.classList.remove('held');
        },
        { signal },
      );
    }
    this.clearTouchStyles = () => {
      controls
        .querySelectorAll('.held')
        .forEach((button) => button.classList.remove('held'));
    };
  }

  private readonly clearTouchStyles: () => void;

  private readonly keyDown = (event: KeyboardEvent) => {
    let action = bindings[event.code];
    if (!action || event.altKey || event.ctrlKey || event.metaKey) return;
    if (
      event.target instanceof HTMLButtonElement &&
      (action === 'start' || action === 'fire')
    ) {
      action = event.target.dataset.control;
      if (!action) return;
    }
    event.preventDefault();
    this.keys.set(event.code, action);
    if (
      !event.repeat &&
      (action === 'fire' ||
        action === 'start' ||
        action === 'pause' ||
        action === 'mute')
    ) {
      this.actions.add(action);
    }
  };

  private readonly keyUp = (event: KeyboardEvent) => {
    this.keys.delete(event.code);
  };

  pressed(action: string): boolean {
    for (const held of this.keys.values()) if (held === action) return true;
    for (const button of this.touches.values())
      if (button.dataset.control === action) return true;
    return false;
  }

  take(action: string): boolean {
    return this.actions.delete(action);
  }

  readonly clear = () => {
    this.keys.clear();
    this.touches.clear();
    this.actions.clear();
    this.clearTouchStyles();
  };

  dispose() {
    this.clear();
    this.listeners.abort();
  }
}
