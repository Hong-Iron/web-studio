/** 새 버전 확인과 알림. 윈도우에서는 내려받아 설치까지 하고, 맥에서는 내려받는 페이지를 엽니다. */
const { app, Notification } = require('electron');
const { autoUpdater: up } = require('electron-updater');
const EVERY = 4 * 60 * 60 * 1000;

module.exports = function updates({ say, openWeb, focus, busy, page, feed, quiet }) {
  const install = process.platform === 'win32';
  let now = null, told = '', keep = null;
  up.autoDownload = false; up.autoInstallOnAppQuit = false; up.logger = null;
  if (feed) { up.forceDevUpdateConfig = true; up.setFeedURL({ provider: 'generic', url: feed }); }
  const set = (v) => { now = { ...now, install, ...v }; say(now); };
  function notify(title, body, click) {
    app.emit('update-notified', title);
    if (quiet || !Notification.isSupported()) return;
    keep = new Notification({ title, body });
    keep.on('click', () => { focus(); click(); });
    keep.show();
  }
  /** 직접 눌러 확인했을 때만 '최신입니다'나 오류를 알려 줍니다. */
  async function check(asked) {
    if (now?.state === 'loading' || now?.state === 'ready') return set({});
    if (!app.isPackaged && !feed) return asked && say({ state: 'none', version: app.getVersion() });
    try {
      const r = await up.checkForUpdates();
      if (!r?.isUpdateAvailable) return asked && say({ state: 'none', version: app.getVersion() });
      const { version } = r.updateInfo;
      set({ state: 'new', version });
      if (told !== version) { told = version; notify(`Web Studio ${version} 버전이 나왔습니다`, install ? '누르면 다운로드합니다. 만들던 사이트는 그대로 남습니다.' : '누르면 다운로드 페이지가 열립니다.', next); }
    } catch { if (asked) say({ state: 'error' }); }
  }
  /** 알림이나 단추를 눌렀을 때 다음 단계로 넘어갑니다. */
  async function next() {
    if (!now || now.state === 'loading') return;
    if (!install) return openWeb(page);
    if (now.state === 'ready') {
      if (busy()) throw new Error('공개가 끝난 뒤에 설치해 주세요.');
      return up.quitAndInstall(true, true);
    }
    set({ state: 'loading', percent: 0 });
    try {
      await up.downloadUpdate();
      set({ state: 'ready' });
      notify('새 버전을 설치할 준비가 됐습니다', '누르면 Web Studio를 다시 켜면서 설치합니다.', () => say({ ...now, go: true }));
    } catch { set({ state: 'new' }); say({ state: 'error' }); }
  }
  up.on('download-progress', (p) => set({ state: 'loading', percent: Math.floor(p.percent) }));
  up.on('error', () => {});
  return { check, next, begin() { setTimeout(check, 4000); setInterval(check, EVERY).unref?.(); } };
};
