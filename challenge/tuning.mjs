// One schema drives the controls, saved overrides and clipboard comparisons.
const curves = {
  Linear: (t) => t,
  Smooth: (t) => t * t * (3 - 2 * t),
  'Ease in': (t) => t * t,
  'Ease out': (t) => 1 - (1 - t) ** 2,
  'Fast out': (t) => 1 - (1 - t) ** 3,
};
export const ease = (curve, t) => curves[curve](t);
const choices = { autoCollect: ['On', 'Off'], roomReveal: ['Off', 'Doorway', 'Room center'] };
const quickFields = {
  autoCollect: ['Auto-collect free rewards', 'On'],
  quickOpenMs: ['Option pop-in', 200, 0, 600, 'ms'],
  quickRollMs: ['Dice roll', 600, 120, 1500, 'ms'],
  quickSlotMs: ['Auto-slot', 200, 40, 800, 'ms'],
  quickHoldMs: ['Result emphasis', 400, 100, 1600, 'ms'],
  quickExitMs: ['Option exit', 150, 0, 600, 'ms'],
  quickReturnMs: ['Dice return', 150, 40, 600, 'ms'],
  quickRewardMs: ['Reward flight', 440, 100, 1000, 'ms'],
};
const fields = {
  ...quickFields,
  cameraMs: ['Camera duration', 840, 60, 2400, 'ms'],
  // Keep the saved timing keys across changes of scenery effect.
  popStart: ['Sweep during camera', 15, 0, 100, '%'],
  popMs: ['Sweep duration', 720, 60, 2400, 'ms'],
  sweepWidth: ['Brush edge width', 2, 0, 6, '', 0.1],
  brushSize: ['Brush tile size', 5, 0.5, 16, '', 0.1],
  levelOutMs: ['Level exit', 520, 60, 2000, 'ms'],
  levelInMs: ['Level entrance', 680, 60, 2000, 'ms'],
  roomReveal: ['First room visit', 'Off'],
  stretch: ['Stretch', 22, 0, 70, '%'],
  peak: ['Stretch peak', 60, 5, 95, '%'],
  riseEase: ['Stretch easing', 'Smooth'],
  fallEase: ['Snap easing', 'Ease in'],
  cameraEase: ['Camera easing', 'Smooth'],
  moveStart: ['Start during sweep', 80, 0, 100, '%'],
  moveMs: ['Travel time', 570, 40, 2000, 'ms'],
  moveEase: ['Travel easing', 'Smooth'],
  playerArc: ['Player arc', 1.65, 0, 3, '', 0.05],
  objectArc: ['Object arc', 1.55, 0, 3, '', 0.05],
  dialogueMs: ['Dialogue duration', 390, 30, 1500, 'ms'],
  dialogueEase: ['Dialogue easing', 'Ease out'],
  overshoot: ['Overshoot', 12, 0, 35, '%'],
  apex: ['Bounce peak', 68, 10, 95, '%'],
  diceDelay: ['Delay from dialogue start', 0, 0, 1500, 'ms'],
  returnMs: ['Return duration', 660, 60, 2000, 'ms'],
  returnEase: ['Return easing', 'Linear'],
};
const groups = {
  Camera: ['cameraMs', 'cameraEase'],
  'Spherical sweep': ['popStart', 'popMs', 'sweepWidth', 'brushSize'],
  'Levels & rooms': ['levelOutMs', 'levelInMs', 'roomReveal'],
  'Subject squash & stretch': ['stretch', 'peak', 'riseEase', 'fallEase'],
  'Character & object': ['moveStart', 'moveMs', 'moveEase', 'playerArc', 'objectArc'],
  'Dialogue & dice': ['dialogueMs', 'dialogueEase', 'overshoot', 'apex', 'diceDelay'],
  'Return to map': ['returnMs', 'returnEase'],
};
const storage = 'hell-prom.experiments.challenge.transitions.v1';
const entries = Object.entries(fields);
export const defaults = Object.freeze(Object.fromEntries(entries.map(([id, [, value]]) => [id, value])));
export let tuning = defaults;
export function timing(p) {
  const room = (p.cameraMs * p.popStart) / 100;
  const subjects = room + (p.popMs * p.moveStart) / 100;
  const dialogue = Math.max(p.cameraMs, room + p.popMs, subjects + p.moveMs);
  return { room, subjects, dialogue, dice: dialogue + p.diceDelay };
}

function overrides(values) {
  return Object.fromEntries(
    entries.filter(([key]) => values[key] !== defaults[key]).map(([key]) => [key, values[key]]),
  );
}
export function settings(values) {
  const result = { ...defaults };
  for (const [key, [, base, min, max, , step = 1]] of entries) {
    const v = values?.[key];
    if (typeof base === 'string') {
      if ((choices[key] ?? Object.keys(curves)).includes(v)) result[key] = v;
    } else if (Number.isFinite(v) && v >= min && v <= max) {
      result[key] = Number((Math.round(v / step) * step).toFixed(2));
    }
  }
  return result;
}
export function changes(values) {
  const groups = new Map();
  for (const [key, v] of Object.entries(overrides(values))) {
    const title = Object.hasOwn(quickFields, key) ? 'Quick Interactions' : 'Environment Transition';
    if (!groups.has(title)) groups.set(title, [title]);
    const [name, base, , , unit = ''] = fields[key];
    const suffix = unit === 'ms' ? ' ms' : unit;
    groups.get(title).push(name + '  ' + base + suffix + ' → ' + v + suffix);
  }
  return [...groups.values()].flat().join('\n');
}
function control(key) {
  const [name, base, min, max, unit, step = 1] = fields[key];
  const limits = `min="${min}" max="${max}" step="${step}"`;
  const input =
    typeof base === 'string'
      ? `<select id="t-${key}">${(choices[key] ?? Object.keys(curves))
          .map((c) => `<option>${c}</option>`)
          .join('')}</select>`
      : `<input type="range" aria-label="${name} slider" ${limits}><input type="number" id="t-${key}" ${limits}><span>${unit}</span>`;
  return `<div class="knob" data-key="${key}"><label for="t-${key}">${name}</label>${input}</div>`;
}

export function installTuning() {
  try {
    tuning = settings(JSON.parse(localStorage.getItem(storage)));
  } catch {
    /* Per-session controls still work. */
  }
  const panel = document.createElement('dialog');
  panel.id = 'tuning';
  panel.setAttribute('aria-labelledby', 'tuning-title');
  panel.innerHTML =
    '<div class="tune-title"><h2 id="tuning-title">Tuning</h2><button aria-label="Close tuning">×</button></div>' +
    '<div class="tune-body"><details name="tuning" open><summary>Environment Transition</summary>' +
    '<p>Changes apply on the next interaction. Press T to return to the game.</p><div class="tune-grid">' +
    Object.entries(groups)
      .map(([title, keys]) => '<section><h3>' + title + '</h3>' + keys.map(control).join('') + '</section>')
      .join('') +
    '<section><h3>Start times</h3><div class="tune-times"></div></section></div></details>' +
    '<details name="tuning"><summary>Quick Interactions</summary><p>Silver Piles and Hallucinations. Turn off auto-collect to choose every payout. Purchased dice always need your approval.</p><div class="tune-grid"><section>' +
    Object.keys(quickFields).map(control).join('') +
    '</section></div></details></div><div class="tune-actions"><button class="reset">Reset defaults</button><span role="status"></span><button class="primary" title="Copy changes to clipboard">Copy changes</button></div>';
  const status = panel.querySelector('[role=status]');
  const copy = panel.querySelector('.primary');
  const reset = panel.querySelector('.reset');
  const rows = panel.querySelectorAll('.knob');
  function refresh() {
    for (const row of rows) {
      const key = row.dataset.key;
      row.classList.toggle('changed', tuning[key] !== defaults[key]);
      for (const item of row.querySelectorAll('input,select')) {
        if (item !== document.activeElement || item.type !== 'number') item.value = tuning[key];
      }
    }
    const times = timing(tuning);
    panel.querySelector('.tune-times').innerHTML = Object.entries(times)
      .map(([key, value]) => `<span>${key}<b>${Math.round(value)} ms</b></span>`)
      .join('');
    panel.querySelector('textarea')?.remove();
    const count = Object.keys(overrides(tuning)).length;
    status.textContent = count ? count + ' change' + (count === 1 ? '' : 's') : 'Using defaults';
    copy.disabled = reset.disabled = !count;
  }
  function update(next) {
    tuning = settings(next);
    refresh();
    try {
      localStorage.setItem(storage, JSON.stringify(overrides(tuning)));
    } catch {
      status.textContent = 'Session only';
    }
  }
  panel.addEventListener('input', ({ target }) => {
    const key = target.closest('.knob')?.dataset.key;
    if (!key) return;
    if (target.tagName === 'SELECT') update({ ...tuning, [key]: target.value });
    else if (target.value !== '' && target.validity.valid) update({ ...tuning, [key]: target.valueAsNumber });
  });
  panel.addEventListener('focusout', ({ target }) => {
    if (target.type === 'number') target.value = tuning[target.closest('.knob').dataset.key];
  });
  reset.onclick = () => update(defaults);
  copy.onclick = async () => {
    const text = changes(tuning);
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      status.textContent = 'Copied!';
    } catch {
      panel.querySelector('textarea')?.remove();
      const area = document.createElement('textarea');
      area.readOnly = true;
      area.value = text;
      panel.querySelector('.tune-body').prepend(area);
      area.select();
      if (document.execCommand('copy')) {
        area.remove();
        status.textContent = 'Copied!';
      } else status.textContent = 'Press Ctrl+C';
    }
  };
  panel.querySelector('.tune-title button').onclick = () => panel.close();
  panel.onclose = () => {
    if (!panel.open) panel.remove();
  };
  document.addEventListener(
    'keydown',
    (e) => {
      if (panel.open && e.key === 'Escape') {
        e.stopImmediatePropagation();
        return;
      }
      if (e.key.toLowerCase() !== 't' || e.altKey || e.ctrlKey || e.metaKey || e.isComposing) return;
      if (!panel.open && (e.target.isContentEditable || e.target.matches('input,textarea,select'))) return;
      e.preventDefault();
      if (e.repeat) return;
      if (panel.open) panel.close();
      else {
        document.body.append(panel);
        refresh();
        panel.showModal();
      }
    },
    true,
  );
}
