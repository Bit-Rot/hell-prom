import {isDeepStrictEqual} from 'node:util';
import {lobby, step, report as challengeReport} from '../challenge/run.mjs';
import {preview} from '../challenge/combat.mjs';
import {character,pool} from '../challenge/dice.mjs';
import {begin} from '../isometric/expedition.mjs';
import {report} from '../isometric/report.mjs';
import {presets} from '../experiments/config.mjs';
import {applyAction, createExpedition, inspectExpedition} from '../experiments/engine.mjs';

export class ExperimentSession {
  serial = 0;
  attempt = null;
  constructor(preset, settings, revision) {
    if (['challenge','numeric-dice','isometric-inventory'].includes(preset)) {
      this.challenge = true;
      this.run = lobby({...settings, mode:preset==='challenge'?undefined:preset});
      this.profile = {};
      this.trace = {kind:'experiment', version:1, revision, preset, settings, steps:[]};
      return;
    }
    if (!Object.hasOwn(presets, preset)) throw new Error('Choose a playable experiment preset.');
    if (preset === 'floor') this.diorama = begin(settings);
    ({run:this.run, profile:this.profile} = this.diorama ?? createExpedition(preset, settings));
    this.trace = {kind:'experiment', version:1, revision, preset, settings:this.run.settings, steps:[]};
  }
  state() {
    if (this.challenge) return {seq:this.serial, ...challengeReport(this.run)};
    const state = this.diorama ? report(this.diorama) : inspectExpedition(this.run);
    return {seq:this.serial, ...state, profile:{...this.profile}};
  }
  inspect(request) {
    const state = this.state();
    if (request.door) {
      const target = state.doors.find(door => door.id === request.door);
      if (!target) throw new Error('Choose a visible doorway.');
      return {door:target, room:state.rooms.find(room => room.id === target.to)};
    }
    if (this.challenge && request.card) {
      const choices=[...state.deck??[],...state.pending?.previews??[],...state.pending?.offers??[]];
      const card=choices.find(c=>c.id===request.card||c.key===request.card);
      if (!card) throw Error('Choose a visible card key or deck ID.');
      return {current:preview(card), upgrade:preview({...card,up:true})};
    }
    if (this.challenge && request.die) {
      const die = [...state.utility, ...(state.sanity ?? []), ...(state.mode ? state.pending?.dice ? pool(this.run) : [] : state.party.map(name=>character(name,state)))].find(d => d.id === request.die);
      if (!die) throw new Error('Choose a visible die.');
      return die;
    }
    const target = state.rooms.find(room => room.id === (request.room ?? state.current));
    if (!target) throw new Error('Choose a visible room.');
    return target;
  }
  act(action, seq) {
    if (seq !== undefined && seq !== this.serial) return {error:'stale-action', seq:this.serial};
    try {
      if (this.challenge) this.run = step(this.run, action);
      else {
        if (this.diorama) this.diorama = this.diorama.step(action);
        ({run:this.run, profile:this.profile} = this.diorama ?? applyAction(this.run, this.profile, action));
      }
    } catch (error) {
      return {error:'unavailable-action', message:error.message, seq:this.serial};
    }
    this.serial += 1;
    const state = this.state();
    this.trace.steps.push({action, state});
    return state;
  }
  result(failure) { return {status:this.run.status, failure, ...this.run.metrics, curses:this.run.curses}; }
  metricsRecord(result) { return {kind:'experiment', preset:this.trace.preset, revision:this.trace.revision, settings:this.run.settings, result}; }
}

export function replayExperiment(trace) {
  const session = new ExperimentSession(trace.preset, trace.settings, trace.revision);
  for (const step of trace.steps) {
    if (!isDeepStrictEqual(session.act(step.action, session.serial), step.state)) return {ok:false, step:session.serial};
  }
  return {ok:true, steps:session.serial, result:session.result()};
}
