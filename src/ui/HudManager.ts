import { LOW_FUEL } from '../core/Constants';
import type { GameEngine, GameState } from '../core/GameEngine';

const screens = {
  MENU: [
    'RIVER OPERATIONS',
    'CANYON',
    'VECTOR',
    'Fly the canyon. Skim fuel depots to refuel and take out bridges to secure checkpoints.',
    'Start flight',
  ],
  PAUSED: [
    'FLIGHT ON HOLD',
    'FLIGHT',
    'PAUSED',
    'Your aircraft is holding position.',
    'Resume flight',
  ],
  GAME_OVER: ['SORTIE COMPLETE', 'GAME', 'OVER', '', 'Fly again'],
} as const;

const element = (id: string) => document.getElementById(id)!;

export class HudManager {
  readonly stage = element('stage');
  readonly controls = document.querySelector<HTMLElement>('.controls')!;
  readonly primary = element('primary') as HTMLButtonElement;
  readonly pause = element('pause') as HTMLButtonElement;
  readonly sound = element('sound') as HTMLButtonElement;
  private readonly score = element('score');
  private readonly best = element('best');
  private readonly fuel = element('fuel');
  private readonly fuelValue = element('fuel-value');
  private readonly fuelFill = element('fuel-fill');
  private readonly fuelMeter = element('fuel-meter');
  private readonly lives = element('lives');
  private readonly lifeIcons = this.lives.children;
  private readonly checkpoint = element('checkpoint');
  private readonly stageStatus = element('stage-status');
  private readonly notice = element('notice');
  private readonly overlay = element('overlay');
  private state?: GameState;
  private previousScore = -1;
  private previousBest = -1;
  private previousFuel = -1;
  private previousLives = -1;
  private previousCheckpoint = -1;
  private previousNotice = '';
  private fuelMode = '';

  draw(game: GameEngine) {
    if (this.state !== game.state) this.showScreen(game);
    if (this.previousScore !== game.score) {
      this.previousScore = game.score;
      this.score.textContent = String(game.score).padStart(5, '0');
    }
    if (this.previousBest !== game.best) {
      this.previousBest = game.best;
      this.best.textContent = String(game.best).padStart(5, '0');
    }
    if (this.previousLives !== game.lives) {
      this.previousLives = game.lives;
      for (let i = 0; i < this.lifeIcons.length; i++) {
        this.lifeIcons[i]?.classList.toggle('lost', i >= game.lives);
      }
      this.lives.setAttribute('aria-label', game.lives + ' aircraft remaining');
    }
    if (this.previousCheckpoint !== game.checkpoint) {
      this.previousCheckpoint = game.checkpoint;
      this.checkpoint.textContent =
        'CHECKPOINT ' + String(game.checkpoint).padStart(2, '0');
    }

    const fuel = Math.round(game.player.fuel * 100);
    if (fuel !== this.previousFuel) {
      this.previousFuel = fuel;
      this.fuelValue.textContent = fuel + '%';
      this.fuelFill.style.transform = 'scaleX(' + fuel / 100 + ')';
      this.fuelMeter.setAttribute('aria-valuenow', String(fuel));
    }
    const mode = game.refueling
      ? 'REFUELING'
      : game.player.fuel < LOW_FUEL
        ? 'LOW FUEL'
        : 'FUEL';
    if (this.fuelMode !== mode) {
      this.fuelMode = mode;
      this.fuel.classList.toggle('low', mode === 'LOW FUEL');
      this.fuel.classList.toggle('refueling', mode === 'REFUELING');
      element('fuel-label').textContent = mode;
    }

    const message = game.state === 'PLAYING' ? game.status : '';
    if (message !== this.previousNotice) {
      this.previousNotice = message;
      this.notice.textContent = message;
      this.notice.classList.toggle('visible', !!message);
    }
  }

  private showScreen(game: GameEngine) {
    const { state } = game;
    const hadScreen = this.state !== undefined;
    this.state = state;
    this.overlay.dataset.state = state;
    this.overlay.hidden = state === 'PLAYING';
    this.pause.disabled = state === 'MENU' || state === 'GAME_OVER';
    element('pause-label').textContent =
      state === 'PAUSED' ? 'Resume' : 'Pause';
    this.pause.title = (state === 'PAUSED' ? 'Resume' : 'Pause') + ' (Esc)';
    element('pause-icon').textContent = state === 'PAUSED' ? '▶' : 'Ⅱ';
    this.stageStatus.textContent =
      state === 'MENU'
        ? 'STANDBY'
        : state === 'PLAYING'
          ? 'IN FLIGHT'
          : state === 'PAUSED'
            ? 'HOLDING'
            : 'FLIGHT ENDED';

    if (state === 'PLAYING') {
      if (document.activeElement instanceof HTMLElement)
        document.activeElement.blur();
      return;
    }

    const [label, line1, line2, copy, action] = screens[state];
    const eyebrow = element('eyebrow');
    if (eyebrow.lastChild) eyebrow.lastChild.textContent = ' ' + label;
    const title = element('screen-title');
    if (title.children[0]) title.children[0].textContent = line1;
    if (title.children[1]) title.children[1].textContent = line2;
    element('screen-copy').textContent =
      state === 'GAME_OVER'
        ? `Final score ${game.score.toLocaleString()} · Best ${game.best.toLocaleString()}`
        : copy;
    element('primary-label').textContent = action;
    if (hadScreen) this.primary.focus({ preventScroll: true });
  }

  setSound(muted: boolean) {
    this.sound.setAttribute('aria-pressed', String(muted));
    element('sound-label').textContent = muted ? 'Sound off' : 'Sound on';
  }

  unsupported() {
    this.primary.disabled = true;
    element('screen-copy').textContent =
      'This game needs WebGL 2. Enable hardware acceleration or open it in a browser with WebGL 2 support.';
  }
}
