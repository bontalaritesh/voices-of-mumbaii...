import './style.css';
import { createGame } from './game/createGame';
import { checkBackend } from './ui/backendStatus';
import { setupVoice } from './voice/setupVoice';
import { setupStory } from './story/controller';
import { setupInterface } from './ui/interface';

requestAnimationFrame(() => {
  const game=createGame();
  const story=setupStory(game);
  setupVoice(game,story);
  setupInterface();
  document.querySelector('#loading')?.remove();
});
void checkBackend();
window.setInterval(() => { void checkBackend(); }, 15000);
