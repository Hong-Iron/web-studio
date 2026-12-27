import { mountAll, start, playAnim } from '/engine/lib/runtime.js';
import { refreshDoodles } from '/engine/lib/doodle.js';
import { demo } from '/engine/lib/leap.js';
window.engine = { mountAll, start, playAnim, demo, refreshDoodles };
parent.postMessage('preview-ready', '*');
