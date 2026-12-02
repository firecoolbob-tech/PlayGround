import '@fontsource/barlow-condensed/600.css';
import '@fontsource/barlow-condensed/700.css';
import '@fontsource/barlow-condensed/800.css';
import '@fontsource/space-grotesk/400.css';
import '@fontsource/space-grotesk/500.css';
import '@fontsource/space-grotesk/700.css';
import './style.css';
import { Game } from './game.js';

const canvas = document.querySelector('#scene');

function boot() {
  try {
    const game = new Game(canvas);
    window.__nightDust = game;
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        const evt = new Event('resize');
        window.dispatchEvent(evt);
      });
    }
  } catch (error) {
    console.error(error);
    const loading = document.querySelector('#loading');
    if (loading) {
      loading.innerHTML = `<span style="color:#ff6b7f;letter-spacing:.16em">WEBGL FAILED TO START — ${String(error.message).replace(/</g, '')}</span>`;
    }
  }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
