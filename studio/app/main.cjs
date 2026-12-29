const { app, BrowserWindow, ipcMain, protocol, net, shell, safeStorage, Menu, dialog, session, clipboard } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');
const makeStore = require('./store.cjs');
const makeGithub = require('./github.cjs');
const makeUpdates = require('./update.cjs');

const dev = !app.isPackaged, env = dev ? process.env : {};
const siteDir = dev ? path.join(__dirname, '../../site') : path.join(process.resourcesPath, 'site');
const fontDir = dev ? path.join(siteDir, 'node_modules/@fontsource') : path.join(process.resourcesPath, 'fonts');
// 앱 안의 파일 이름은 영문으로 둡니다. 한글 이름은 맥 설치 파일에서 자모가 나뉘어 저장되어 서명이 깨집니다.
const guideFile = dev ? path.join(__dirname, '../../도메인-등록-가이드.html') : path.join(process.resourcesPath, 'guide.html');
const manualFile = dev ? path.join(__dirname, '../../사용-설명서.html') : path.join(process.resourcesPath, 'manual.html');
if (env.ZEROIN_USERDATA) app.setPath('userData', env.ZEROIN_USERDATA);
protocol.registerSchemesAsPrivileged([{ scheme: 'zeroin', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
// 윈도우 알림은 이 이름표가 설치 파일의 appId와 같아야 뜹니다.
app.setAppUserModelId('io.github.hong-iron.web-studio');
if (!app.requestSingleInstanceLock()) app.quit();

let win, store, gh, updates, busy = false;
const stateFile = () => path.join(app.getPath('userData'), 'state.json'), tokenFile = () => path.join(app.getPath('userData'), 'login.bin');
const state = {
  value: null, secret: undefined,
  get() { if (!this.value) { try { this.value = JSON.parse(fs.readFileSync(stateFile(), 'utf8')); } catch { this.value = {}; } } return this.value; },
  set(v) { this.value = { ...this.get(), ...v }; fs.mkdirSync(app.getPath('userData'), { recursive: true }); fs.writeFileSync(stateFile(), JSON.stringify(this.value, null, 2)); },
  /** 로그인 정보는 컴퓨터의 암호 보관함으로 잠가 둡니다. 잠글 수 없으면 저장하지 않습니다. */
  token(v) {
    if (v !== undefined) {
      this.secret = v;
      if (v && safeStorage.isEncryptionAvailable()) fs.writeFileSync(tokenFile(), safeStorage.encryptString(v), { mode: 0o600 });
      else fs.rmSync(tokenFile(), { force: true });
    }
    if (this.secret === undefined) { try { this.secret = safeStorage.decryptString(fs.readFileSync(tokenFile())); } catch { this.secret = null; } }
    return this.secret;
  },
};
const status = () => ({ ...state.get(), loggedIn: !!state.token(), device: gh.hasDevice, records: state.get().domain ? gh.records() : null, folder: store.root });
const say = (step, text, part) => win && !win.isDestroyed() && win.webContents.send('say', { step, text, part });
const openWeb = (u) => { if (/^(https:\/\/|mailto:)/.test(u) || (dev && /^http:\/\/localhost/.test(u))) return env.ZEROIN_NO_OPEN ? say('opened', u) : shell.openExternal(u); };
const once = async (fn) => { if (busy) throw new Error('이전 작업이 아직 끝나지 않았습니다.'); busy = true; try { return await fn(); } finally { busy = false; } };

function handlers() {
  const on = (name, fn) => ipcMain.handle(name, async (e, ...a) => {
    if (!e.senderFrame || !e.senderFrame.url.startsWith('zeroin://app/')) return { error: { message: '허용되지 않은 요청입니다.' } };
    try { return { value: await fn(...a) }; } catch (err) { return { error: { message: err.message, code: err.code, link: err.link } }; }
  });
  on('load', () => store.load());
  on('save', (k, d) => store.save(k, d));
  on('remove', (k) => store.remove(k));
  on('add', (kind, name, bytes) => store.add(kind, name, bytes));
  on('drop', (kind, f) => store.drop(kind, f));
  on('status', status);
  on('loginToken', async (t) => { await gh.accept(String(t).trim()); return status(); });
  on('loginDevice', async () => { await gh.device((d) => { win.webContents.send('say', { step: 'code', ...d }); openWeb(d.link); }); return status(); });
  on('loginStop', () => { gh.stop(); });
  on('logout', () => { state.token(null); return status(); });
  on('publish', (o) => once(async () => {
    const { mixProblem } = await import(pathToFileURL(path.join(siteDir, 'src/lib/render.js')).href);
    const { docs } = await store.load();
    for (const [k, d] of Object.entries(docs)) if (k.startsWith('page/') && mixProblem(d)) throw new Error(`'${d.title || '첫 화면'}' 페이지에 의뢰 작업과 개인 작업이 섞여 있습니다. 목록 하나를 다른 구역이나 페이지로 옮겨 주세요.`);
    const s = await gh.publish(say, { force: !!(o && o.force) });
    openWeb(s.url);
    return status();
  }));
  on('pull', () => once(async () => { await gh.pull(say); return status(); }));
  on('setDomain', (d) => once(async () => { await gh.setDomain(say, d); return status(); }));
  on('checkDomain', () => gh.checkDomain());
  on('open', (what) => openWeb(what === 'token' ? gh.newTokenUrl : what === 'signup' ? 'https://github.com/signup' : what === 'site' ? state.get().url : String(what)));
  on('update', () => updates.next());
  on('copy', (t) => clipboard.writeText(String(t).slice(0, 100000)));
  /** 댓글 스크립트가 제대로 배포되었는지 한 번 물어봅니다. */
  on('checkTalk', async (u) => {
    if (!/^https:\/\/script\.google\.com\/(a\/macros\/[\w.-]+|macros)\/s\/[\w-]{20,}\/exec$/.test(u)) throw new Error('웹 앱 주소가 아닙니다.');
    const r = await net.fetch(`${env.ZEROIN_TALK || u}?post=check`, { credentials: 'omit', signal: AbortSignal.timeout(20000) }).catch(() => { throw new Error('주소에 연결하지 못했습니다. 인터넷 연결을 확인하고 다시 눌러 주세요.'); });
    const d = await r.json().catch(() => null);
    if (d?.app !== 'web-studio-comments') throw new Error("댓글 스크립트가 응답하지 않습니다. 붙여넣은 내용을 저장했는지와 액세스 권한이 '모든 사용자'인지 확인하고 새로 배포해 주세요.");
    return Number(d.v) || 1;
  });
  on('openFolder', () => shell.openPath(store.root));
  on('guide', () => (env.ZEROIN_NO_OPEN ? say('opened', guideFile) : shell.openPath(guideFile)));
}

const inside = (base, rel) => { const f = path.join(base, path.normalize(`/${rel}`)); return f.startsWith(base + path.sep) ? f : null; };
function serve() {
  const roots = { ui: path.join(__dirname, '../renderer'), engine: path.join(siteDir, 'src'), fonts: fontDir, images: store.at('src/assets/uploads'), media: store.at('public') };
  protocol.handle('zeroin', async (req) => {
    const [, first, ...rest] = decodeURIComponent(new URL(req.url).pathname).split('/');
    const f = roots[first] && inside(roots[first], rest.join('/'));
    if (!f) return new Response('없음', { status: 404 });
    const r = await net.fetch(pathToFileURL(f).href, { headers: req.headers, bypassCustomProtocolHandlers: true }).catch(() => null);
    if (!r) return new Response('없음', { status: 404 });
    const h = new Headers(r.headers);
    if (f.endsWith('.js')) h.set('Content-Type', 'text/javascript');
    if (first !== 'fonts') h.set('Cache-Control', 'no-cache');
    if (f.endsWith('.html')) h.set('Content-Security-Policy', "default-src 'self' zeroin: ; script-src 'self' zeroin:; style-src 'self' zeroin: 'unsafe-inline'; img-src 'self' zeroin: data: blob: https://i.ytimg.com; media-src 'self' zeroin: blob: https:; frame-src 'self' zeroin: https://www.youtube-nocookie.com https://player.vimeo.com; connect-src 'self' zeroin:");
    return new Response(r.body, { status: r.status, headers: h });
  });
}
/** 앱 안에서도 유튜브가 재생되도록, 어디서 틀었는지 알려 줍니다. */
function films() {
  session.defaultSession.webRequest.onBeforeSendHeaders({ urls: ['https://www.youtube-nocookie.com/embed/*'] }, (d, done) => done({ requestHeaders: { ...d.requestHeaders, Referer: 'http://localhost/' } }));
}
function menu() {
  const send = (what) => () => win.webContents.send('say', { step: 'menu', what }), mac = process.platform === 'darwin';
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    ...(mac ? [{ role: 'appMenu' }] : []),
    { label: '파일', submenu: [{ label: '공개하기', accelerator: 'CmdOrCtrl+Shift+P', click: send('publish') }, { label: '사이트 폴더 열기', click: () => shell.openPath(store.root) }, { type: 'separator' }, { role: mac ? 'close' : 'quit', label: '닫기' }] },
    { label: '편집', submenu: [{ label: '되돌리기', accelerator: 'CmdOrCtrl+Z', click: send('undo') }, { label: '다시 하기', accelerator: 'CmdOrCtrl+Shift+Z', click: send('redo') }, { type: 'separator' }, { role: 'cut', label: '잘라내기' }, { role: 'copy', label: '복사' }, { role: 'paste', label: '붙여넣기' }, { role: 'selectAll', label: '모두 선택' }] },
    { label: '보기', submenu: [{ role: 'resetZoom', label: '원래 크기' }, { role: 'zoomIn', label: '크게' }, { role: 'zoomOut', label: '작게' }, { role: 'togglefullscreen', label: '전체 화면' }, ...(dev ? [{ role: 'toggleDevTools' }] : [])] },
    { label: '도움말', submenu: [{ label: '사용 설명서', click: () => shell.openPath(manualFile) }, { label: '도메인 등록 가이드', click: () => shell.openPath(guideFile) }, { type: 'separator' }, { id: 'update', label: '업데이트 확인', click: () => updates.check(true) }] },
  ]));
}
app.whenReady().then(async () => {
  films();
  store = makeStore(env.ZEROIN_HOME || path.join(app.getPath('home'), 'Zeroin 사이트'), siteDir);
  try { await store.init(); } catch (e) { dialog.showErrorBox('사이트 폴더를 준비하지 못했습니다', e.message); return app.quit(); }
  const config = JSON.parse(fs.readFileSync(path.join(__dirname, '../config.json'), 'utf8'));
  gh = makeGithub({ store, state, clientId: env.ZEROIN_CLIENT_ID ?? config.githubClientId, ...(env.ZEROIN_API ? { api: env.ZEROIN_API, web: env.ZEROIN_API, every: 150 } : {}) });
  updates = makeUpdates({
    say: (m) => win && !win.isDestroyed() && win.webContents.send('say', { step: 'update', ...m }),
    openWeb, busy: () => busy, page: `https://github.com/${config.repo}/releases/latest`, feed: env.ZEROIN_UPDATE, quiet: !!env.ZEROIN_HIDE,
    focus: () => { if (win && !win.isDestroyed()) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); } },
  });
  handlers(); serve();
  const open = () => {
    win = new BrowserWindow({ width: 1440, height: 920, minWidth: 1080, minHeight: 680, show: false, title: 'Web Studio', backgroundColor: '#ececec', titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default', trafficLightPosition: { x: 16, y: 18 }, webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: !env.ZEROIN_HIDE } });
    if (!env.ZEROIN_HIDE) win.once('ready-to-show', () => win.show());
    win.webContents.setWindowOpenHandler(({ url }) => { openWeb(url); return { action: 'deny' }; });
    win.webContents.on('will-navigate', (e) => e.preventDefault());
    win.loadURL('zeroin://app/ui/index.html');
  };
  menu(); open(); updates.begin();
  app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) open(); });
});
app.on('second-instance', () => { if (win) { win.restore(); win.focus(); } });
app.on('window-all-closed', () => app.quit());
