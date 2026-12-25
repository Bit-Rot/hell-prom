// Chris Aesthetic Experiment 2: the six students' dice as they start.
// Each die leans one way (hitting, guarding or mending) and still carries one
// face of each of the other two, and a blank. The net is laid out
// top, left, centre, right, below, bottom, so the centre is what they are best at.
import { hit, guard, mend, blank, special } from './riso-dice.mjs';

export const bias = { hunter: 'hit', shaun: 'hit', mirlande: 'guard', nidal: 'guard', sofia: 'mend', caleb: 'mend' };
export const biasWord = { hit: 'fights', guard: 'guards', mend: 'mends' };
export const starter = {
  hunter: () => [hit(3), guard(2), hit(4), mend(2), hit(3), blank()],
  shaun: () => [hit(3), guard(3), hit(4), mend(2), hit(2), blank()],
  mirlande: () => [guard(3), hit(4), guard(4), mend(2), guard(3), blank()],
  nidal: () => [guard(3), special({ expose: 2, hit: 3 }, 'Show Your Working'), guard(4), mend(2), guard(2), blank()],
  sofia: () => [mend(3), hit(4), mend(3), guard(2), mend(2), blank()],
  caleb: () => [mend(2), special({ hit: 5, self: 1 }, 'Not Mine'), mend(3), guard(3), mend(2), blank()],
};
