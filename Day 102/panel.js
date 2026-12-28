// the code panel: these lines are the page's own code, read out of the running program
import { SHELL, FIRE, SEA, GROW, AIR } from './shaders.js';
import { fly } from './planet.js';
const own = (f) => String(f).split('\n');
export const chapters = [
  SHELL.split('\n'),
  FIRE.split('\n'),
  SEA.split('\n'),
  GROW.split('\n'),
  AIR.split('\n'),
  ['// every seed rides the wind upward', ...own(fly)],
];
