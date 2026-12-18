import {active, command, portraits} from './view.mjs';

const stages = {
  early: {title: 'The School', caption: 'The stage ends at a back wall. Work lights pick out the exit, center aisle and equipment case.',
    img: 'A school auditorium from the rear-left balcony. Three students face a wooden stage framed by red prom curtains.'},
  late: {title: 'Descent', caption: 'The exit, chairs and equipment case stay in place. Beyond the curtains, the stage extends into an electric-blue horizon.',
    img: 'The same auditorium and three students. The stage opens into a void of enormous repeating arches and blue light.'},
};
const portray = ['max', 'felix', 'riley'];

function theater() {
  return '<div class="theater-plan" aria-label="Auditorium plan: stage north, seating left and right, exit southwest, equipment case east">' +
    '<span class="plan-stage">Stage</span><span class="plan-exit">Exit</span><span class="plan-case">Case</span>' +
    '<span class="plan-party">●</span><span class="plan-aisle"></span><span class="plan-seats left"></span><span class="plan-seats right"></span></div>';
}

function study(mode, stage, focus) {
  const entry = stages[stage];
  const plate = '<img class="study-plate" src="./experiments/studies/' + stage + '.webp" alt="' + entry.img + '">';
  const mockup = mode === 'tiles' ?
    '<div class="study-tile-map"><span>Lobby</span><span>Hallway</span><strong>Auditorium</strong></div><div class="study-image">' +
      plate + '<span class="study-marker case">◇ Case</span><span class="study-marker door">▯ Exit</span></div>' :
    '<div class="study-floor-map">' + theater() + '<div class="study-image' + (focus ? ' focused' : '') + '">' +
      plate + '</div></div>';
  return '<figure class="study-card ' + mode + ' ' + stage + '"><figcaption><strong>' +
    (mode === 'tiles' ? 'Equal tiles' : 'Schematic floor plan') + '</strong><span>' + entry.title +
    '</span></figcaption><div class="study-screen"><div class="study-status">' + portraits(portray) +
    '<span><b>24 / 32</b> HP</span><span><b>2 / 6</b> Turns</span><span><b>4 / 6</b> Move</span></div>' +
    mockup + '<div class="study-actions"><span>Auditorium · Equipment case</span>' +
    '<span class="study-control">Move to case · 3 MP</span></div></div><p>' + entry.caption + '</p></figure>';
}

export function artView(axis, pick, focus) {
  return '<main class="art-page"><header class="page-intro"><p class="eyebrow">Hell Prom · Experiments</p><h1>Art Studies</h1>' +
    '<p>Compare the auditorium across both map formats and at two points in the expedition.</p></header>' +
    '<div class="comparison-tools" aria-label="Comparison controls">' +
    command('Compare early / late', 'art-axis', 'time', {extra: active(axis === 'time')}) +
    command('Compare tiles / floor plan', 'art-axis', 'map', {extra: active(axis === 'map')}) +
    (axis === 'time' ? command('Equal tiles', 'art-pick', 'tiles', {extra: active(pick === 'tiles')}) +
      command('Floor plan', 'art-pick', 'floor', {extra: active(pick === 'floor')}) :
      command('Early', 'art-pick', 'early', {extra: active(pick === 'early')}) +
      command('Late', 'art-pick', 'late', {extra: active(pick === 'late')})) +
    ((axis === 'map' || pick === 'floor') ? command('Focus auditorium artwork', 'art-focus', '', {extra: active(focus)}) : '') +
    '</div><div class="study-comparison">' +
    (axis === 'time' ? study(pick, 'early', focus) + study(pick, 'late', focus) :
      study('tiles', pick, focus) + study('floor', pick, focus)) +
    '</div></main>';
}
