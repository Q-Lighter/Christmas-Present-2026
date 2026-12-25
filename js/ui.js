import { niceName } from './config.js';

export function createUI(handlers = {}) {
  const app = document.getElementById('app');
  const stage = document.getElementById('stage');
  const hint = document.getElementById('hint');
  const nameplateHit = document.getElementById('nameplate-hit');
  const letterHit = document.getElementById('letter-hit');
  const unlockOverlay = document.getElementById('unlock');
  const unlockForm = document.getElementById('unlock-form');
  const unlockCard = unlockForm;
  const nameInput = document.getElementById('name-input');
  const unlockMsg = document.getElementById('unlock-msg');
  const letterOverlay = document.getElementById('letter');
  const letterWrap = document.getElementById('letter-wrap');
  const letterCard = document.getElementById('letter-card');
  const letterName = document.getElementById('letter-name');
  const loader = document.getElementById('loader');
  const fatal = document.getElementById('fatal');

  let unlockCloseTimer = 0;
  let letterCloseTimer = 0;
  let hintQuietTimer = 0;

  /* ---------------- Hint ---------------- */

  function setHint(text, options = {}) {
    const { visible = true, quiet = false, autoQuiet = 0 } = options;
    window.clearTimeout(hintQuietTimer);
    hint.textContent = text || '';
    hint.classList.toggle('is-hidden', !visible || !text);
    hint.classList.toggle('is-quiet', quiet);
    if (visible && text && autoQuiet > 0) {
      hintQuietTimer = window.setTimeout(() => hint.classList.add('is-quiet'), autoQuiet);
    }
  }

  /* ---------------- Invisible hotspots ---------------- */

  function setHotspotEnabled(element, enabled) {
    element.hidden = !enabled;
    element.disabled = !enabled;
    element.tabIndex = enabled ? 0 : -1;
    if (!enabled) element.style.visibility = 'hidden';
  }

  function positionHotspot(element, rect) {
    if (!rect || element.hidden) return;
    element.style.left = `${rect.left.toFixed(2)}px`;
    element.style.top = `${rect.top.toFixed(2)}px`;
    element.style.width = `${rect.width.toFixed(2)}px`;
    element.style.height = `${rect.height.toFixed(2)}px`;
    element.style.visibility = 'visible';
  }

  function hideHotspot(element) {
    element.style.visibility = 'hidden';
  }

  /* ---------------- Unlock overlay ---------------- */

  function clearUnlockMessage() {
    unlockMsg.textContent = '';
    unlockMsg.classList.remove('is-visible');
    unlockCard.classList.remove('has-message');
    nameInput.classList.remove('is-invalid');
    nameInput.removeAttribute('aria-invalid');
  }

  function showUnlockMessage(message) {
    unlockMsg.textContent = message;
    unlockMsg.classList.add('is-visible');
    unlockCard.classList.add('has-message');
    nameInput.classList.add('is-invalid');
    nameInput.setAttribute('aria-invalid', 'true');
  }

  function openUnlock() {
    window.clearTimeout(unlockCloseTimer);
    unlockOverlay.classList.remove('is-closing');
    unlockOverlay.hidden = false;
    unlockOverlay.setAttribute('aria-hidden', 'false');
    nameInput.value = '';
    clearUnlockMessage();
    setHint('', { visible: false });
    // Focus inside the tap/click gesture so the phone keyboard opens at once.
    nameInput.focus({ preventScroll: true });
    requestAnimationFrame(() => {
      if (!unlockOverlay.hidden) nameInput.focus({ preventScroll: true });
    });
    handlers.onUnlockOpen?.();
  }

  function closeUnlock(animated = false, silent = false) {
    if (unlockOverlay.hidden) return;
    unlockOverlay.setAttribute('aria-hidden', 'true');
    nameInput.blur();

    const finish = () => {
      unlockOverlay.hidden = true;
      unlockOverlay.classList.remove('is-closing');
      clearUnlockMessage();
      if (!silent) handlers.onUnlockClose?.();
    };

    if (animated) {
      unlockOverlay.classList.add('is-closing');
      unlockCloseTimer = window.setTimeout(finish, 220);
    } else {
      finish();
    }
  }

  unlockForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const raw = nameInput.value;
    const trimmed = raw.trim();
    const ok = handlers.onUnlockSubmit?.(raw);

    if (ok) {
      closeUnlock(true, true);
      return;
    }

    if (!trimmed) {
      showUnlockMessage("Type a name to find who's on Santa's list.");
    } else {
      const shown = niceName(trimmed).slice(0, 22);
      showUnlockMessage(`“${shown}” isn't on Santa's list. Try their usual name.`);
    }
    nameInput.focus({ preventScroll: true });
    nameInput.select();
    nameInput.setAttribute('aria-invalid', 'true');
  });

  nameInput.addEventListener('input', () => {
    if (nameInput.classList.contains('is-invalid')) clearUnlockMessage();
  });

  nameInput.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      closeUnlock(false);
    }
  });

  unlockOverlay.addEventListener('click', (event) => {
    if (event.target === unlockOverlay) closeUnlock(false);
  });

  /* ---------------- Letter overlay ---------------- */

  function openLetter(name) {
    window.clearTimeout(letterCloseTimer);
    letterOverlay.classList.remove('is-closing');
    letterName.textContent = name;
    letterOverlay.hidden = false;
    letterOverlay.setAttribute('aria-hidden', 'false');
    app.classList.add('letter-open');
    hint.classList.add('is-hidden');
    letterCard.focus({ preventScroll: true });
    requestAnimationFrame(() => {
      if (!letterOverlay.hidden) letterCard.focus({ preventScroll: true });
    });
    handlers.onLetterOpen?.();
  }

  function closeLetter() {
    if (letterOverlay.hidden || letterOverlay.classList.contains('is-closing')) return;
    letterOverlay.setAttribute('aria-hidden', 'true');
    letterOverlay.classList.add('is-closing');
    window.clearTimeout(letterCloseTimer);
    letterCloseTimer = window.setTimeout(() => {
      letterOverlay.hidden = true;
      letterOverlay.classList.remove('is-closing');
      app.classList.remove('letter-open');
      handlers.onLetterClose?.();
    }, 230);
  }

  letterOverlay.addEventListener('click', (event) => {
    if (!event.target.closest('.letter-wrap')) closeLetter();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    if (!letterOverlay.hidden) {
      event.preventDefault();
      closeLetter();
    } else if (!unlockOverlay.hidden) {
      event.preventDefault();
      closeUnlock(false);
    }
  });

  /* ---------------- Static bindings ---------------- */

  nameplateHit.addEventListener('click', () => handlers.onNameplateTap?.());
  letterHit.addEventListener('click', () => handlers.onLetterTap?.());

  function setParchmentBackground(dataURL) {
    if (!dataURL) return;
    letterCard.style.setProperty('--parchment-bg', `url("${dataURL}")`);
  }

  function hideLoader() {
    if (loader.classList.contains('is-done')) return;
    loader.classList.add('is-done');
    window.setTimeout(() => {
      loader.hidden = true;
    }, 1000);
  }

  function showFatal() {
    loader.hidden = true;
    fatal.hidden = false;
  }

  return {
    app,
    stage,
    hint,
    nameplateHit,
    letterHit,
    unlockOverlay,
    unlockCard,
    nameInput,
    unlockMsg,
    letterOverlay,
    letterCard,
    letterWrap,
    loader,
    fatal,
    setHint,
    setHotspotEnabled,
    positionHotspot,
    hideHotspot,
    openUnlock,
    closeUnlock,
    openLetter,
    closeLetter,
    setParchmentBackground,
    hideLoader,
    showFatal
  };
}
