import { start } from '/engine/note/book.js';
document.documentElement.classList.add('js');
window.engine = { start };
parent.postMessage('preview-ready', '*');
