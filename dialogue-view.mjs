import {activeDialogueScene, applyVisualCue, currentDialogue, dialogueSounds, portraitPath} from './dialogue.mjs';

export function mountDialogue(overlay, gameSurface, act, decorateChoice) {
  const stage = overlay.querySelector('.dialogue-stage');
  const speaker = overlay.querySelector('.dialogue-speaker');
  const line = overlay.querySelector('.dialogue-line');
  const announcement = overlay.querySelector('.dialogue-announcement');
  const options = overlay.querySelector('.dialogue-choices');
  const next = overlay.querySelector('[data-action="dialogue-advance"]');
  const portraits = new Map();

  let state;
  let view;
  let visual;
  let timer;
  let revealed = false;
  let audio;

  function stopSound() {
    audio?.pause();
    audio = null;
  }

  function playSound(key) {
    if (!key) return;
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
    overlay.dataset.skippable = String(view.skippable);
    visual = {expressions:{...view.expressions}, focus:view.focus};
    revealed = false;
    if (newScene) {
      setCast(view.cast);
      for (const beat of activeDialogueScene(game).beats) {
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
    options.hidden = !choosing;
    options.replaceChildren(...view.choices.map(choice => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'button';
      button.dataset.action = 'dialogue-choose';
      button.dataset.value = choice.id;
      button.textContent = choice.text;
      decorateChoice?.(button, choice);
      return button;
    }));
    overlay.hidden = false;
    gameSurface.inert = true;
    announcement.textContent = choosing ? 'Choose a response' : [view.name, view.text].filter(Boolean).join('. ');
    (choosing ? options.firstElementChild : next).focus({preventScroll:true});
    if (!choosing) {
      if (restore) reveal();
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
  overlay.addEventListener('keydown', event => {
    if (event.repeat && ['Enter', ' '].includes(event.key)) event.preventDefault();
  });
  return {update};
}
