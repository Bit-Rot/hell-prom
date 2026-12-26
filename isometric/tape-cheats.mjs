// Only imported by the non-shipping tape entry. No settings go in a campaign save.
import { icon } from './sprites.mjs';

export function install({ game, night, save, redraw, error }) {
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
    <button type="button" data-cheat="autoWin">Auto Win Fights</button>`;
  const style = document.createElement('style');
  style.textContent = `
    #tape-cheats {
      position:fixed; inset:auto; margin:0; padding:4px; width:min(185px,88vw);
      color:#e9e0c9; background:#0a0608f2; border:1px solid #e9e0c966;
      box-shadow:0 3px 14px #0009; font:700 12px/1.2 ui-monospace,monospace;
    }
    #tape-cheats::backdrop { pointer-events:none; background:transparent }
    #tape-cheats button {
      display:flex; justify-content:space-between; align-items:center; width:100%;
      padding:6px 7px; min-height:0; border:1px solid transparent; font:inherit;
      text-transform:uppercase; letter-spacing:.03em; color:inherit; background:none;
    }
    #tape-cheats button:hover:enabled { border-color:currentColor; background:#ffffff12 }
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
    // A modal makes everything outside it inert, even other top-layer elements.
    const parent = document.querySelector('dialog:modal') ?? document.body;
    if (menu.parentNode !== parent) parent.append(menu);
    if (!menu.matches(':popover-open')) menu.showPopover();
    const hp = document.querySelector('#hud .hp')?.getBoundingClientRect();
    menu.style.left = hp?.width ? hp.left + 'px' : '4.2vw';
    menu.style.top = (hp?.height ? hp.bottom + 6 : innerHeight * 0.15) + 'px';
    menu.style.maxHeight = 'calc(100dvh - ' + menu.style.top + ' - 6px)';
    button('skip').hidden = !night.state().inLobby || !!night.state().flags.intro;
    button('skip').disabled = !playing();
    button('kill').disabled = !playing() || night.state().inLobby || document.documentElement.classList.contains('titled');
    button('spark').disabled = button('supplies').disabled = !playing();
    for (const key of ['god', 'autoWin']) button(key).setAttribute('aria-pressed', controls[key]);
  }

  // Reload a saved checkpoint to cancel every pending scene, fight and timer.
  function resumeCheckpoint() {
    const { god, autoWin } = controls;
    history.replaceState({ tapeInterrupt: { god, autoWin } }, '', '?resume=1&skiptitle=1');
    location.reload();
  }

  async function activate(key) {
    if (key === 'god' || key === 'autoWin') {
      controls[key] = !controls[key];
      refresh();
      if (key === 'autoWin' && controls.autoWin) controls.win?.();
      return;
    }
    if (!playing()) return;
    const g = game(), state = night.state();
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
  menu.onmousedown = event => event.preventDefault();
  menu.onclick = event => {
    event.stopPropagation();
    const target = event.target.closest('button');
    if (target && !target.disabled) activate(target.dataset.cheat).catch(error);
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
