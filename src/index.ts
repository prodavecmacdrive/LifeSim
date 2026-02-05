import { Game } from './Game';
import './index.css';
import { sdk } from '@smoud/playable-sdk';
import { preloadAll } from './Preloader';

(window as any).sdk = sdk;

function hideOverlay(): void {
  const overlay = document.getElementById('loading-overlay');
  if (!overlay) return;
  overlay.setAttribute('aria-hidden', 'true');
  overlay.classList.add('loading-hidden');
  const onTransitionEnd = (ev: Event) => {
    if (ev.target === overlay) {
      overlay.style.display = 'none';
      overlay.removeEventListener('transitionend', onTransitionEnd);
    }
  };
  overlay.addEventListener('transitionend', onTransitionEnd);
  setTimeout(() => {
    if (overlay.style.display !== 'none') overlay.style.display = 'none';
  }, 700);
}

function initGame(game: Game): void {
  (window as any).game = game;

  const resumeOnClick = () => {
    game.resume();
    document.removeEventListener('click', resumeOnClick);
    document.removeEventListener('touchstart', resumeOnClick);
  };
  document.addEventListener('click', resumeOnClick);
  document.addEventListener('touchstart', resumeOnClick);

  sdk.on('resize', game.resize, game);
  sdk.on('pause', game.pause, game);
  sdk.on('resume', game.resume, game);
  sdk.on('volume', game.volume, game);
  sdk.on('finish', game.finish, game);

  (window as any).gameStart = () => game.resume();
  (window as any).gameClose = () => game.pause();
  (window as any).gameRetry = () => window.location.reload();

  const onWindowBlur = () => { try { game.pause(); } catch (_) {} };
  const onWindowFocus = () => { try { game.resume(); } catch (_) {} };

  window.addEventListener('blur', onWindowBlur);
  window.addEventListener('focus', onWindowFocus);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) onWindowBlur(); else onWindowFocus();
  });

  sdk.on('finish', () => {
    window.removeEventListener('blur', onWindowBlur);
    window.removeEventListener('focus', onWindowFocus);
  });
}

sdk.init((width: number, height: number) => {
  const statusEl = document.getElementById('loading-status');
  const setStatus = (s: string) => { if (statusEl) statusEl.textContent = s; };

  setStatus('Preparing resources...');
  preloadAll((msg) => setStatus(msg))
    .then((assets) => {
      setStatus('Initializing game...');
      const game = new Game(width, height);
      initGame(game);
      game.start({ gltf: assets?.gltf }).then(hideOverlay).catch(hideOverlay);
    })
    .catch(() => {
      const game = new Game(width, height);
      initGame(game);
      game.start({}).catch(() => {});
    });
});
