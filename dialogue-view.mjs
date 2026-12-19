import {activeDialogueScene, applyVisualCue, currentDialogue, dialogueSounds, portraitPath} from './dialogue.mjs';

export function mountDialogue(overlay, gameSurface, act, decorateChoice) {
  const stage = overlay.querySelector('.dialogue-stage');
  const speaker = overlay.querySelector('.dialogue-speaker');
  const line = overlay.querySelector('.dialogue-line');
  const announcement = overlay.querySelector('.dialogue-announcement');
  const options = overlay.querySelector('.dialogue-choices');
  const next = overlay.querySelector('[data-action="dialogue-advance"]');
  const portraits = new Map();
  const panel = overlay.querySelector('.dialogue-panel');
  const frame = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  frame.setAttribute('aria-hidden', 'true');
  frame.classList.add('dialogue-frame');
  const path = document.createElementNS(frame.namespaceURI, 'path');
  frame.append(path);
  panel.prepend(frame);

  // Draw a single outline, including the tail. The speaker can change without
  // moving the cast, and a focus cue may point to someone else entirely.
  function outline() {
    if (overlay.hidden || next.hidden) return;
    const {y, width:w, height:h} = panel.getBoundingClientRect();
    const {width, height} = overlay.getBoundingClientRect();
    const actor = portraits.get(view.speaker)?.getBoundingClientRect();
    const clamp = (v, low, high) => Math.max(low, Math.min(high, v));
    const corner = Math.min(24, h * .18);
    const rise = clamp(height * .05, 20, 42);
    let x = (width - w) / 2;
    let top = '';
    let nameRight = false;
    panel.style.removeProperty('--label-inset');

    // Keep portraits grounded unless a tall bubble would cover their faces.
    // Use the shortest portrait so the whole cast clears the top edge.
    if (portraits.size) {
      const shortest = Math.min(...Array.from(portraits.values(), image => image.getBoundingClientRect().height));
      const lift = Math.max(0, height - y + rise + 6 - shortest * .65);
      stage.style.setProperty('--lift', lift + 'px');
    }

    if (actor) {
      const head = actor.x + actor.width / 2;
      const margin = Math.min(x, width * .035);
      x = clamp(x, head - w + 60, head - 60);
      x = clamp(x, margin, width - w - margin);
      const tip = head - x;
      const base = clamp(tip + (tip < w/2 ? 12 : -12), corner + 20, w - corner - 20);
      top = `L${base-14} 0 L${tip} ${-rise} L${base+14} 0`;
      nameRight = base > w/2;
      const offset = (nameRight ? w - base : base) + 28;
      if (offset + speaker.offsetWidth < w - corner) panel.style.setProperty('--label-inset', offset + 'px');
      else nameRight = !nameRight;
    }
    panel.style.setProperty('--bubble-left', x + 'px');
    panel.classList.toggle('name-right', nameRight);
    const d = `M${corner} 0 ${top} L${w-corner*1.4} 0 L${w} ${corner}
      L${w} ${h-corner*.6} L${w-corner} ${h}
      L${corner*1.5} ${h} L0 ${h-corner} L0 ${corner*.65} Z`;
    path.setAttribute('d', d);
  }
  const resize = new ResizeObserver(outline);
  resize.observe(panel);
  resize.observe(stage);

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
    overlay.dataset.speaker = view.speaker ?? '';
    overlay.dataset.skippable = String(view.skippable);
    visual = {expressions:{...view.expressions}, focus:view.focus};
    revealed = false;
    if (newScene) {
      setCast(view.cast);
      const {beats} = activeDialogueScene(game);
      // Reserve the prompt's space for the entire conversation.
      overlay.classList.toggle('has-choices', beats.some(beat => beat.type === 'choice'));
      for (const beat of beats) {
        for (const segment of beat.segments ?? beat.variants?.flatMap(variant => variant.segments) ?? []) {
          for (const [character, expression] of Object.entries(segment.expressions ?? {})) {
            new Image().src = portraitPath(character, expression);
          }
        }
      }
    }
    paintStage();
    const choosing = view.choices.length > 0;
    overlay.classList.toggle('choosing', choosing);
    // Reserve the final text height while the typewriter runs.
    panel.dataset.copy = view.text;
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
    outline();
    gameSurface.inert = true;
    announcement.textContent = choosing ? 'Choose a response' : [view.name, view.text].filter(Boolean).join('. ');
    (choosing ? options.firstElementChild : next).focus({preventScroll:true});
    if (!choosing) {
      if (restore) reveal();
      else typeLine();
    }
  }

  // Keep keyboard focus on Continue or the active choice when tapping the backdrop.
  overlay.addEventListener('mousedown', event => {
    if (!event.target.closest('button')) event.preventDefault();
  });
  overlay.addEventListener('click', event => {
    if (overlay.hidden) return;
    if (!next.hidden) {
      if (!revealed) reveal();
      else act('dialogue-advance', '');
      return;
    }
    const choice = event.target.closest('[data-action="dialogue-choose"]');
    if (choice && !choice.disabled) act('dialogue-choose', choice.dataset.value);
  });
  overlay.addEventListener('keydown', event => {
    if (event.repeat && ['Enter', ' '].includes(event.key)) event.preventDefault();
  });
  return {update};
}
