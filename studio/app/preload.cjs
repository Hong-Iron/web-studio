const { contextBridge, ipcRenderer } = require('electron');
// 오류의 종류(code)와 링크가 화면까지 그대로 가도록 결과를 그대로 넘깁니다.
const ask = (name) => (...a) => ipcRenderer.invoke(name, ...a);
const names = ['load', 'save', 'remove', 'add', 'drop', 'status', 'loginToken', 'loginDevice', 'loginStop', 'logout', 'publish', 'pull', 'setDomain', 'checkDomain', 'open', 'openFolder', 'guide', 'update', 'copy', 'checkTalk'];
contextBridge.exposeInMainWorld('bridge', {
  ...Object.fromEntries(names.map((n) => [n, ask(n)])),
  on: (fn) => { ipcRenderer.on('say', (_e, m) => fn(m)); },
});
