import './style.css';
import { AudioSynthesizer } from './core/AudioSynthesizer';
import { GameEngine } from './core/GameEngine';
import { InputManager } from './core/InputManager';
import { SceneManager } from './rendering/SceneManager';
import { HudManager } from './ui/HudManager';

function bootstrap() {
  const hud = new HudManager();
  let scene: SceneManager;
  try {
    scene = new SceneManager(hud.stage);
  } catch (error) {
    console.error(error);
    hud.unsupported();
    return;
  }

  const audio = new AudioSynthesizer();
  const input = new InputManager(hud.controls);
  const listeners = new AbortController();
  const { signal } = listeners;
  const toggleAudio = () => {
    audio.unlock();
    audio.toggle();
    hud.setSound(audio.muted);
  };

  const game = new GameEngine(
    input,
    {
      draw(current, dt) {
        scene.draw(current, dt);
        hud.draw(current);
        audio.drive(
          current.player.speed,
          current.state === 'PLAYING' && current.recovery <= 0,
        );
      },
      effect(effect, x, distance) {
        scene.effect(effect, x, distance);
        audio.play(effect);
      },
      reset() {
        scene.reset();
      },
    },
    toggleAudio,
    () => audio.unlock(),
  );

  hud.primary.addEventListener(
    'click',
    () => {
      if (game.state === 'PAUSED') game.resume();
      else game.start();
    },
    { signal },
  );
  hud.pause.addEventListener(
    'click',
    () => {
      if (game.state === 'PLAYING') game.pause();
      else game.resume();
    },
    { signal },
  );
  hud.sound.addEventListener('click', toggleAudio, { signal });
  window.addEventListener(
    'keydown',
    (event) => {
      if (['Enter', 'Space', 'Escape', 'KeyP', 'KeyM'].includes(event.code))
        audio.unlock();
    },
    { signal },
  );
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden) game.pause();
    },
    { signal },
  );

  const resize = new ResizeObserver(() => scene.resize());
  resize.observe(hud.stage);
  const dispose = () => {
    listeners.abort();
    resize.disconnect();
    game.dispose();
    input.dispose();
    scene.dispose();
    audio.dispose();
  };
  window.addEventListener(
    'pagehide',
    (event) => {
      if (!event.persisted) dispose();
      else game.pause();
    },
    { signal },
  );

  game.run();
}

bootstrap();
