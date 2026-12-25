/** 지금 페이지가 떠 있는 동안만 유효한 신호. 페이지를 갈아 끼우면 그 페이지가 창에 걸어 둔 것들이 한꺼번에 풀립니다. */
let c = new AbortController();
export const life = { get signal() { return c.signal; }, renew() { c.abort(); c = new AbortController(); } };
