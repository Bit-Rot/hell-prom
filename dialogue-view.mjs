import {applyVisualCue, currentDialogue, dialogueSounds, portraitPath, portraitPositions} from './dialogue.mjs';

export const DIALOGUE_SETTINGS_KEY = 'hell-prom.dialogue-settings';

function loadSettings() {
  try {
    return JSON.parse(localStorage.getItem(DIALOGUE_SETTINGS_KEY)) ?? {};
  } catch {
    return {};
  }
}

export function mountDialogue(dialog, act) {
  const stage = dialog.querySelector('.dialogue-stage');
  const speaker = dialog.querySelector('.dialogue-speaker');
  const line = dialog.querySelector('.dialogue-line');
  const announcement = dialog.querySelector('.dialogue-announcement');
  const reading = dialog.querySelector('.dialogue-reading');
  const options = dialog.querySelector('.dialogue-choices');
  const history = dialog.querySelector('.dialogue-history');
  const entries = history.querySelector('ol');
  const next = dialog.querySelector('[data-action="dialogue-advance"]');
  const skip = dialog.querySelector('[data-action="dialogue-skip"]');
  const historyButton = dialog.querySelector('.dialogue-history-toggle');
  const instant = dialog.querySelector('.dialogue-instant');
  const mute = dialog.querySelector('.dialogue-mute');
  const settings = loadSettings();
  instant.checked = settings.instant === true;
  mute.checked = settings.muted === true;
  const slots = new Map(portraitPositions.map(position => {
    const frame = document.createElement('div');
    frame.className = 'dialogue-portrait';
    frame.dataset.position = position;
    const image = document.createElement('img');
    image.alt = '';
    frame.append(image);
    stage.append(frame);
    return [position, {frame, image}];
  }));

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

  function paintStage() {
    for (const [position, {frame, image}] of slots) {
      const character = view.cast[position];
      frame.classList.toggle('is-empty', !character);
      frame.classList.toggle('is-speaker', !!character && view.speaker === character);
      frame.classList.toggle('is-focused', !!character && visual.focus === character);
      if (!character) {
        delete frame.dataset.character;
        delete frame.dataset.expression;
        image.removeAttribute('src');
        continue;
      }
      const expression = visual.expressions[character] ?? 'neutral';
      const source = portraitPath(character, expression);
      if (image.getAttribute('src') !== source) image.src = source;
      frame.dataset.character = character;
      frame.dataset.expression = expression;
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
      if (dialog.open) dialog.close();
      return;
    }
    if (state === game.dialogue && view?.beat === current.beat && dialog.open) return;
    clearTimeout(timer);
    const newScene = state !== game.dialogue;
    state = game.dialogue;
    view = current;
    dialog.dataset.scene = view.scene;
    dialog.dataset.beat = view.beat;
    visual = {expressions:{...view.expressions}, focus:view.focus};
    revealed = false;
    paintStage();
    if (newScene) {
      for (const beat of game.dialogueScenes.find(scene => scene.id === view.scene).beats) {
        for (const segment of beat.segments ?? beat.variants?.flatMap(variant => variant.segments) ?? []) {
          for (const [character, expression] of Object.entries(segment.expressions ?? {})) {
            new Image().src = portraitPath(character, expression);
          }
        }
      }
    }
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
    if (!dialog.open) dialog.showModal();
    announcement.textContent = choosing ? 'Choose a response' : [view.name, view.text].filter(Boolean).join('. ');
    (choosing ? options.firstElementChild : next).focus({preventScroll:true});
    if (!choosing) {
      if (instant.checked || restore) reveal();
      else typeLine();
    }
  }

  dialog.addEventListener('click', event => {
    const control = event.target.closest('[data-action]');
    if (!control || control.hidden) return;
    const {action, value} = control.dataset;
    if (action === 'dialogue-advance' && !revealed) reveal();
    else act(action, value);
  });
  historyButton.addEventListener('click', () => showHistory(history.hidden));
  instant.addEventListener('change', () => {
    if (instant.checked && !view.choices.length && !revealed) reveal();
    saveSettings();
  });
  mute.addEventListener('change', () => {
    if (mute.checked) stopSound();
    saveSettings();
  });
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    if (!history.hidden) {
      showHistory(false);
      historyButton.focus();
    }
  });
  dialog.addEventListener('keydown', event => {
    if (!['Enter', ' '].includes(event.key)) return;
    if (event.repeat) event.preventDefault();
    else if (event.target === dialog && !reading.hidden && !next.hidden) {
      event.preventDefault();
      next.click();
    }
  });
  return {update};
}
