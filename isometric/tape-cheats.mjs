// Only imported by the non-shipping tape entry. No settings go in a campaign save.
import { icon } from './sprites.mjs';
import { permanentItems } from './tape-lobby.mjs';
import { inspectItem } from './tape-inspect.mjs';
import { groups } from './tape-jingles/index.mjs';
import { sound } from './tape-sound.mjs';

function installJingles(panel) {
  const key = 'hell-prom.experiments.tape.debug.pickup';
  const select = panel.querySelector('select');
  const jingles = [];
  for (const [label, cues] of groups) {
    const group = document.createElement('optgroup');
    group.label = label;
    for (const cue of cues) {
      group.append(new Option(cue.title, cue.id));
      jingles.push(cue);
    }
    select.append(group);
  }
  let saved;
  try { saved = sessionStorage.getItem(key); } catch {}
  sound.pickupJingle = jingles.find(cue => cue.id === saved) ?? jingles[0];
  select.value = sound.pickupJingle.id;

  function preview() {
    sound.pickupJingle = jingles[select.selectedIndex];
    try { sessionStorage.setItem(key, select.value); } catch {}
    sound.sfx('pickup');
  }
  select.onchange = preview;
  panel.onclick = event => {
    const action = event.target.closest('button')?.dataset.jingle;
    if (!action) return;
    event.stopPropagation();
    if (action === 'stop') return sound.stopPickup();
    const step = action === 'next' ? 1 : action === 'prev' ? -1 : 0;
    select.selectedIndex = (select.selectedIndex + step + jingles.length) % jingles.length;
    preview();
  };
}

// Temporary pickup preview. Bypass the room interaction and its save entirely.
function addReplayButton(list, item, error) {
  if (!item.model) return;
  const replay = document.createElement('button');
  replay.type = 'button';
  replay.dataset.cheat = 'replay';
  replay.textContent = '▶ Replay Pickup';
  replay.onclick = event => {
    event.stopPropagation();
    inspectItem(item, { pickup: true }).catch(error);
  };
  list.append(replay);
}

export function install({ game, night, save, redraw, refreshRoom, error }) {
  const resume = history.state?.tapeInterrupt;
  const controls = { god: !!resume?.god, autoWin: !!resume?.autoWin, refresh };
  const menu = document.createElement('aside');
  menu.id = 'tape-cheats';
  menu.popover = 'manual';
  menu.setAttribute('aria-label', 'Cheats');
  menu.innerHTML = `
    <button type="button" data-cheat="skip">Skip Intro</button>
    <button type="button" data-cheat="kill">Kill Self</button>
    <button type="button" data-cheat="god">God Mode</button>
    <button type="button" data-cheat="spark">Add Spark <b>+1</b></button>
    <button type="button" data-cheat="supplies">Add Supplies <b>+5</b></button>
    <button type="button" data-cheat="autoWin">Auto Win Fights</button>
    <details><summary>Key Items</summary></details>
    <details class="jingles">
      <summary>Pickup Jingle</summary>
      <select data-cheat="jingle" aria-label="Pickup jingle"></select>
      <div class="transport">
        <button type="button" data-jingle="prev" aria-label="Previous jingle">◀</button>
        <button type="button" data-jingle="play">▶ Play</button>
        <button type="button" data-jingle="stop">■ Stop</button>
        <button type="button" data-jingle="next" aria-label="Next jingle">▶</button>
      </div>
    </details>`;
  installJingles(menu.querySelector('.jingles'));
  const list = menu.querySelector('details');
  for (const item of permanentItems) {
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.dataset.cheat = 'key-item';
    toggle.dataset.itemId = item.id;
    const image = document.createElement('img');
    image.alt = '';
    image.src = item.icon;
    toggle.append(image, item.name);
    list.append(toggle);
    addReplayButton(list, item, error);
  }
  const style = document.createElement('style');
  style.textContent = `
    #tape-cheats {
      position:fixed; inset:auto; left:var(--hp-left); margin:0; padding:4px; width:min(185px,88vw);
      color:#e9e0c9; background:#0a0608f2; border:1px solid #e9e0c966;
      box-shadow:0 3px 14px #0009; font:700 12px/1.2 ui-monospace,monospace;
    }
    #tape-cheats:has(details[open]) { width:min(210px,88vw) }
    #tape-cheats:has(.jingles[open]) { width:min(262px,88vw) }
    #tape-cheats select { width:100%; font:inherit; padding:7px 5px; color:inherit; background:#18111b; border:1px solid #e9e0c966 }
    #tape-cheats .transport { display:grid; grid-template-columns:auto 1fr 1fr auto; gap:4px; margin:5px 0 1px }
    #tape-cheats .transport button { justify-content:center; border-color:#e9e0c944; padding:7px 10px }
    #tape-cheats [data-jingle="play"] { color:#ffd23a }
    #tape-dice #tape-cheats { left:auto; right:4.2vw }
    #tape-inspect #night-inventory { visibility:visible }
    #tape-cheats::backdrop { pointer-events:none; background:transparent }
    #tape-cheats button {
      display:flex; justify-content:space-between; align-items:center; width:100%;
      padding:6px 7px; min-height:0; border:1px solid transparent; font:inherit;
      text-transform:uppercase; letter-spacing:.03em; color:inherit; background:none;
    }
    #tape-cheats details { border-top:1px solid #e9e0c944; margin-top:3px }
    #tape-cheats summary { color:inherit; padding:7px 8px; cursor:pointer; text-transform:uppercase; letter-spacing:.03em }
    #tape-cheats summary::marker, #tape-cheats [data-cheat="replay"] { color:#ffd23a }
    #tape-cheats [data-cheat="key-item"] { justify-content:flex-start; gap:5px; text-align:left }
    #tape-cheats [data-cheat="key-item"]::after { margin-left:auto }
    #tape-cheats img { width:20px; height:20px; image-rendering:pixelated }
    #tape-cheats [data-cheat="replay"] { padding-left:32px; font-size:11px }
    #tape-cheats summary:hover, #tape-cheats button:hover:enabled { border-color:currentColor; background:#ffffff12 }
    #tape-cheats button:disabled { opacity:.38; cursor:default }
    #tape-cheats [data-cheat="kill"] { color:#ff7082 }
    #tape-cheats b { color:#ffd23a }
    #tape-cheats [aria-pressed="false"]::after { content:"OFF"; color:#ae9fa5 }
    #tape-cheats [aria-pressed="true"]::after { content:"ON"; color:#9ff5d4 }
    #tape-cheats [aria-pressed="true"] { background:#9ff5d414 }
  `;
  document.head.append(style);
  const button = key => menu.querySelector('[data-cheat="' + key + '"]');
  let open = !!resume, killing = false;
  function playing() {
    return !killing && game()?.run.status === 'playing' && !document.querySelector('#game').inert;
  }
  function refresh() {
    if (!open) return;
    // Keep the inspection unobstructed. Restore the expanded menu on close.
    if (document.querySelector('#tape-inspect[open]')) return menu.remove();
    // A modal makes everything outside it inert, even other top-layer elements.
    const parent = document.querySelector('dialog:modal') ?? document.body;
    if (menu.parentNode !== parent) parent.append(menu);
    if (!menu.matches(':popover-open')) menu.showPopover();
    const hp = document.querySelector('#hud .hp')?.getBoundingClientRect();
    menu.style.setProperty('--hp-left', hp?.width ? hp.left + 'px' : '4.2vw');
    menu.style.top = (hp?.height ? hp.bottom + 6 : innerHeight * 0.15) + 'px';
    menu.style.maxHeight = 'calc(100dvh - ' + menu.style.top + ' - 6px)';
    button('skip').hidden = !night.state().inLobby || !!night.state().flags.intro;
    button('skip').disabled = !playing();
    button('kill').disabled = !playing() || night.state().inLobby || document.documentElement.classList.contains('titled');
    button('spark').disabled = button('supplies').disabled = !playing();
    for (const control of list.querySelectorAll('button')) {
      control.disabled = !playing();
      if (control.dataset.itemId) {
        control.setAttribute('aria-pressed', night.state().hub.inventory.includes(control.dataset.itemId));
      }
    }
    for (const key of ['god', 'autoWin']) button(key).setAttribute('aria-pressed', controls[key]);
  }

  // Reload a saved checkpoint to cancel every pending scene, fight and timer.
  function resumeCheckpoint() {
    const { god, autoWin } = controls;
    history.replaceState({ tapeInterrupt: { god, autoWin } }, '', '?resume=1&skiptitle=1');
    location.reload();
  }

  async function activate(key, itemId) {
    if (key === 'god' || key === 'autoWin') {
      controls[key] = !controls[key];
      refresh();
      if (key === 'autoWin' && controls.autoWin) controls.win?.();
      return;
    }
    if (!playing()) return;
    const g = game(), state = night.state();
    if (key === 'key-item') {
      const items = state.hub.inventory;
      state.hub.inventory = items.includes(itemId) ? items.filter(id => id !== itemId) : [...items, itemId];
      night.refreshResources();
      refresh();
      await save();
      if (game() === g && state.inLobby && playing()) await refreshRoom();
      return;
    }
    if (key === 'skip') {
      if (!state.inLobby || state.flags.intro) return;
      night.completeIntro();
      refresh();
      await save();
      if (night.isBusy()) return resumeCheckpoint();
      return night.leaveTitle();
    }
    if (key === 'kill') {
      if (state.inLobby) return;
      killing = true;
      refresh();
      g.run.hp = 0;
      g.finish(false);
      await save();
      if (night.isBusy() || document.querySelector('#battle:not([hidden]), #tape-dice[open]')) {
        return resumeCheckpoint();
      }
      killing = false;
      return redraw();
    }
    if (key === 'spark') state.sparks = (state.sparks ?? 0) + 1;
    if (key === 'supplies') {
      // A fixed grant is independent of the Tool belt reward bonus.
      g.run.supplies += 5;
    }
    await save();
    if (g !== game()) return;
    night.refreshResources();
    document.querySelector('#hud .supplies').innerHTML = icon('supplies') + g.run.supplies;
  }

  // Leave keyboard focus with the game, including a selected die or inventory tab.
  menu.onmousedown = event => {
    if (event.target.tagName !== 'SELECT') event.preventDefault();
  };
  menu.onclick = event => {
    event.stopPropagation();
    const target = event.target.closest('button');
    if (target && !target.disabled) activate(target.dataset.cheat, target.dataset.itemId).catch(error);
  };
  addEventListener('keydown', event => {
    if (event.key !== 'F2') return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (event.repeat) return;
    open = !open;
    if (open) refresh();
    else menu.remove();
  }, true);
  addEventListener('resize', refresh);
  const observer = new MutationObserver(refresh);
  observer.observe(document.querySelector('#panel'), { childList: true });
  observer.observe(document.body, {
    subtree: true, attributes: true, attributeFilter: ['open', 'inert'],
  });
  return controls;
}
