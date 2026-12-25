import { mountAll, start, playAnim } from '/engine/lib/runtime.js';
import { demo } from '/engine/lib/leap.js';
window.engine = { mountAll, start, playAnim, demo };
parent.postMessage('preview-ready', '*');
