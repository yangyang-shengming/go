import { choose } from './robot.js';

addEventListener('message', ({ data: { id, state, level } }) => postMessage({ id, move: choose(state, { level }) }));
