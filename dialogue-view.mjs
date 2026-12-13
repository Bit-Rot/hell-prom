import {applyVisualCue, currentDialogue, dialogueSounds, portraitPath} from './dialogue.mjs';

export const DIALOGUE_SETTINGS_KEY = 'hell-prom.dialogue-settings';

function loadSettings() {
  try {
    return JSON.parse(localStorage.getItem(DIALOGUE_SETTINGS_KEY)) ?? {};
  } catch {
    return {};
  }
}

export function mountDialogue(overlay, gameSurface, act) {
  const stage = overlay.querySelector('.dialogue-stage');
  const speaker = overlay.querySelector('.dialogue-speaker');
  const line = overlay.querySelector('.dialogue-line');
  const announcement = overlay.querySelector('.dialogue-announcement');
  const reading = overlay.querySelector('.dialogue-reading');
  const options = overlay.querySelector('.dialogue-choices');
  const history = overlay.querySelector('.dialogue-history');
  const entries = history.querySelector('ol');
  const next = overlay.querySelector('[data-action="dialogue-advance"]');
  const skip = overlay.querySelector('[data-action="dialogue-skip"]');
  const historyButton = overlay.querySelector('.dialogue-history-toggle');
  const instant = overlay.querySelector('.dialogue-instant');
  const mute = overlay.querySelector('.dialogue-mute');
  const settings = loadSettings();
  instant.checked = settings.instant === true;
  mute.checked = settings.muted === true;
  const portraits = new Map();

  let state;
  let view;
  let visual;
  let timer;
  let revealed = false;
  let audio;

  function saveSettings() {
    try {
      localStorage.setItem(DIALOGUE_SETTINGS_KEY, JSON.stringify({instant:instant.checked, muted:mute.checked}));
    } catch {
      // The controls still work when browser storage is unavailable.
    }
  }

  function stopSound() {
    audio?.pause();
    audio = null;
  }

  function playSound(key) {
    if (!key || mute.checked) return;
    stopSound();
    audio = new Audio(dialogueSounds[key]);
    audio.play().catch(() => {});
  }

  function setCast(cast) {
    const total = cast.left.length + cast.right.length;
    stage.replaceChildren();
    portraits.clear();
    for (const [side, members] of Object.entries(cast)) {
      if (!members.length) continue;
      const group = document.createElement('div');
      group.className = 'dialogue-cast';
      group.dataset.side = side;
      group.style.setProperty('--cast-steps', members.length - 1);
      const width = members.length === total ? 96 : 94 * (members.length + 1) / (total + 2);
      group.style.setProperty('--cast-width', width + 'cqw');
      for (const character of members) {
        const image = document.createElement('img');
        image.className = 'dialogue-portrait';
        image.alt = '';
        image.dataset.character = character;
        group.append(image);
        portraits.set(character, image);
      }
      stage.append(group);
    }
  }

  function paintStage() {
    for (const [character, image] of portraits) {
      image.classList.toggle('is-speaker', view.speaker === character);
      image.classList.toggle('is-focused', visual.focus === character);
      const expression = visual.expressions[character] ?? 'neutral';
      const source = portraitPath(character, expression);
      if (image.getAttribute('src') !== source) image.src = source;
      image.dataset.expression = expression;
    }
  }

  function reveal() {
    clearTimeout(timer);
    for (const segment of view.segments) applyVisualCue(visual, segment);
    paintStage();
    line.textContent = view.text;
    line.dataset.revealed = 'true';
    revealed = true;
  }

  function typeLine() {
    const segments = view.segments;
    function startSegment(index) {
      if (index === segments.length) {
        reveal();
        return;
      }
      const segment = segments[index];
      const start = () => {
        applyVisualCue(visual, segment);
        paintStage();
        playSound(segment.sound);
        const text = [...segment.text];
        const prefix = line.textContent;
        let count = 0;
        function typeCharacter() {
          line.textContent = prefix + text.slice(0, ++count).join('');
          if (count === text.length) startSegment(index + 1);
          else timer = setTimeout(typeCharacter, 22);
        }
        typeCharacter();
      };
      if (segment.pause) timer = setTimeout(start, segment.pause);
      else start();
    }
    startSegment(0);
  }

  function showHistory(open) {
    history.hidden = !open;
    reading.hidden = open;
    historyButton.setAttribute('aria-expanded', String(open));
    historyButton.textContent = open ? 'Back to scene' : 'History';
    if (!open) return;
    const items = revealed && view.text ? [...view.history, {name:view.name, text:view.text}] : view.history;
    entries.replaceChildren(...items.map(({name, text}) => {
      const item = document.createElement('li');
      if (name) {
        const label = document.createElement('strong');
        label.textContent = name;
        item.append(label);
      }
      item.append(text);
      return item;
    }));
    history.querySelector('p').hidden = items.length > 0;
    history.scrollTop = history.scrollHeight;
    history.focus();
  }

  function update(game, {restore = false} = {}) {
    const current = currentDialogue(game);
    if (!current) {
      clearTimeout(timer);
      stopSound();
      state = view = null;
      overlay.hidden = true;
      gameSurface.inert = false;
      return;
    }
    if (state === game.dialogue && view?.beat === current.beat && !overlay.hidden) return;
    clearTimeout(timer);
    const newScene = state !== game.dialogue;
    state = game.dialogue;
    view = current;
    overlay.dataset.scene = view.scene;
    overlay.dataset.beat = view.beat;
    visual = {expressions:{...view.expressions}, focus:view.focus};
    revealed = false;
    if (newScene) {
      setCast(view.cast);
      for (const beat of game.dialogueScenes.find(scene => scene.id === view.scene).beats) {
        for (const segment of beat.segments ?? beat.variants?.flatMap(variant => variant.segments) ?? []) {
          for (const [character, expression] of Object.entries(segment.expressions ?? {})) {
            new Image().src = portraitPath(character, expression);
          }
        }
      }
    }
    paintStage();
    const choosing = view.choices.length > 0;
    speaker.textContent = view.name ?? '';
    speaker.hidden = !view.name;
    line.hidden = choosing;
    line.textContent = '';
    line.dataset.revealed = 'false';
    next.hidden = choosing;
    skip.hidden = !view.skippable;
    options.hidden = !choosing;
    options.replaceChildren(...view.choices.map(({id, text}) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'button';
      button.dataset.action = 'dialogue-choose';
      button.dataset.value = id;
      button.textContent = text;
      return button;
    }));
    showHistory(false);
    overlay.hidden = false;
    gameSurface.inert = true;
    announcement.textContent = choosing ? 'Choose a response' : [view.name, view.text].filter(Boolean).join('. ');
    (choosing ? options.firstElementChild : next).focus({preventScroll:true});
    if (!choosing) {
      if (instant.checked || restore) reveal();
      else typeLine();
    }
  }

  overlay.addEventListener('click', event => {
    const control = event.target.closest('[data-action]');
    if (!control || control.hidden) return;
    const {action, value} = control.dataset;
    if (action === 'dialogue-advance' && !revealed) reveal();
    else act(action, value);
  });
  historyButton.addEventListener('click', () => showHistory(history.hidden));
  instant.addEventListener('change', () => {
    if (instant.checked && view && !view.choices.length && !revealed) reveal();
    saveSettings();
  });
  mute.addEventListener('change', () => {
    if (mute.checked) stopSound();
    saveSettings();
  });
  overlay.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !history.hidden) {
      event.preventDefault();
      showHistory(false);
      historyButton.focus();
    }
    if (event.repeat && ['Enter', ' '].includes(event.key)) event.preventDefault();
  });
  return {update};
}
