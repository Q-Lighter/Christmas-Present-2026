// DOM overlays: minimal name input and the parchment letter.
import { MESSAGES } from './config.js';

export function createUI({ onSubmitName }) {
  const $ = (id) => document.getElementById(id);
  const panel = $('name-panel');
  const form = $('name-form');
  const input = $('name-input');
  const msg = $('name-msg');
  const nameBackdrop = panel.querySelector('.name-backdrop');
  const letter = $('letter-overlay');
  const letterName = $('letter-name');
  const letterBackdrop = letter.querySelector('.letter-backdrop');
  const parchment = letter.querySelector('.parchment');

  let nameOpen = false;
  let letterOpen = false;

  function setMsg(text, isError) {
    msg.textContent = text;
    msg.classList.toggle('error', !!isError);
  }

  function openNamePanel() {
    if (nameOpen || letterOpen) return;
    nameOpen = true;
    setMsg(MESSAGES.hint, false);
    panel.classList.add('open');
    panel.setAttribute('aria-hidden', 'false');
    input.value = '';
    // focus right inside the tap gesture so phones open the keyboard
    input.focus({ preventScroll: true });
    requestAnimationFrame(() => {
      if (nameOpen && document.activeElement !== input) input.focus({ preventScroll: true });
    });
  }

  function closeNamePanel() {
    if (!nameOpen) return;
    nameOpen = false;
    panel.classList.remove('open');
    panel.setAttribute('aria-hidden', 'true');
    input.blur();
    form.classList.remove('shake');
  }

  function showNameError(text) {
    setMsg(text || MESSAGES.notListed, true);
    form.classList.remove('shake');
    void form.offsetWidth; // restart the animation
    form.classList.add('shake');
    input.focus({ preventScroll: true });
    input.select();
  }

  function submit() {
    onSubmitName(input.value);
  }

  input.addEventListener('input', () => {
    if (msg.classList.contains('error')) setMsg(MESSAGES.hint, false);
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      submit();
    }
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    submit();
  });
  nameBackdrop.addEventListener('click', closeNamePanel);

  function openLetter(name) {
    if (letterOpen) return;
    letterOpen = true;
    letterName.textContent = name || '';
    letter.classList.add('open');
    letter.setAttribute('aria-hidden', 'false');
    setTimeout(() => {
      if (letterOpen) parchment.focus({ preventScroll: true });
    }, 80);
  }

  function closeLetter() {
    if (!letterOpen) return;
    letterOpen = false;
    letter.classList.remove('open');
    letter.setAttribute('aria-hidden', 'true');
  }

  letterBackdrop.addEventListener('click', closeLetter);
  // tapping the card itself must not close it
  parchment.addEventListener('click', (e) => e.stopPropagation());
  parchment.addEventListener('pointerdown', (e) => e.stopPropagation());

  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (letterOpen) closeLetter();
    else if (nameOpen) closeNamePanel();
  });

  document.addEventListener('contextmenu', (e) => e.preventDefault());

  return {
    openNamePanel,
    closeNamePanel,
    showNameError,
    openLetter,
    closeLetter,
    isNameOpen: () => nameOpen,
    isLetterOpen: () => letterOpen,
  };
}
