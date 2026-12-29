/** 블록 이름, 새 블록의 기본값, 새 작품 틀 */
export const NAMES = { section: '구역', group: '묶음', text: '글자', image: '그림', images: '그림 여러 장', video: '영상', audio: '소리 버튼', button: '버튼', line: '선', blot: '얼룩', doodle: '낙서', vote: '좋아요와 싫어요', comments: '댓글', pad: '낙서판', list: '작품 목록', logo: '로고', menu: '메뉴', space: '여백', title: '작품 제목', meta: '날짜와 역할', turn: '이전, 다음' };
export const TAGS = { h1: '아주 큰 제목', h2: '큰 제목', h3: '작은 제목', p: '본문', list: '목록', quote: '인용문' };
export const BLOTS = { ink: '잉크', wash: '물에 번진 잉크', ring: '컵 자국', spray: '흩뿌린 점', image: '내 그림' };
export const DOODLE_NAMES = { star: '별', heart: '하트', sun: '태양', moon: '달', cloud: '구름', flower: '꽃', bolt: '번개', smile: '웃는 얼굴', spiral: '소용돌이', note: '음표', drop: '물방울', fish: '물고기' };
export const LINES = { pen: '펜 (손으로 그은 선)', plain: '얇은 선', crayon: '크레용', pencil: '연필', marker: '매직', dash: '긴 점선', dots: '점선', double: '두 줄', wave: '물결', zigzag: '지그재그', none: '없음' };
export const ANIMS = { none: '없음', fade: '서서히 나타나기', rise: '아래에서 올라오기', drop: '위에서 내려오기', left: '왼쪽에서 들어오기', right: '오른쪽에서 들어오기', pop: '커지며 나타나기', blur: '흐릿하다 또렷해지기', wipe: '그려지듯 나타나기', ink: '잉크처럼 번지며 나타나기', wiggle: '흔들흔들', float: '둥실둥실', boil: '꿈틀꿈틀', pulse: '두근두근', shake: '덜덜', spin: '빙글빙글' };
export const FONTS = { loud: '제목 글꼴', hand: '본문 글꼴', plain: '기기 기본 글꼴', 'IBM Plex Sans KR': 'IBM 플렉스 산스', 'Gothic A1': '고딕 A1', Orbit: '오빗', Gaegu: '개구', Dokdo: '독도', 'East Sea Dokdo': '동해독도', 'Gamja Flower': '감자꽃', 'Hi Melody': '하이멜로디', 'Nanum Pen Script': '나눔펜' };

export const uid = () => `b${Math.random().toString(36).slice(2, 9)}`;
export const block = (type, o = {}) => ({ id: uid(), type, ...o });
export const fresh = {
  h1: () => block('text', { tag: 'h1', html: '큰 제목' }),
  h2: () => block('text', { tag: 'h2', html: '제목', s: { mt: 40 } }),
  p: () => block('text', { tag: 'p', html: '<p>여기에 글을 적어 주세요.</p>', s: { mt: 24, span: 14 } }),
  list: () => block('text', { tag: 'list', html: '<ul><li>첫 번째</li><li>두 번째</li></ul>', s: { mt: 24, span: 14 } }),
  quote: () => block('text', { tag: 'quote', html: '인용문', s: { mt: 32, span: 14 } }),
  image: (src = '') => block('image', { src, s: { mt: 32, span: 12 } }),
  images: () => block('images', { srcs: [], layout: 'grid', cols: 3, s: { mt: 32 } }),
  video: () => block('video', { src: '', s: { mt: 32, span: 16 } }),
  audio: () => block('audio', { src: '', label: '소리 듣기', s: { mt: 24 } }),
  button: () => block('button', { label: '버튼', to: 'portfolio/', s: { mt: 24 } }),
  line: () => block('line', { line: { type: 'pen', width: 2.6 }, s: { mt: 32 } }),
  blot: () => block('blot', { kind: 'ink', seed: Math.floor(Math.random() * 900) + 1, rough: 45, drops: 6, move: 30, react: 'push', s: { free: true, x: 40, y: 20, w: 240, z: -1 } }),
  pad: () => block('pad', { hint: '여기에 그려 보세요', ratio: '5:4', colors: ['#141414', '#d8331f', '#2447d8', '#1f7a4d', '#f0b400'], line: { type: 'pen', width: 2.6 }, s: { mt: 32, span: 10 } }),
  doodle: () => block('doodle', { shape: 'star', seed: Math.floor(Math.random() * 900) + 1, move: 40, react: 'push', s: { free: true, x: 40, y: 20, w: 120, z: -1 } }),
  vote: () => block('vote', { s: { mt: 72, col: 7, span: 12 }, m: { mt: 48 } }),
  comments: () => block('comments', { s: { mt: 88, col: 7, span: 12 }, m: { mt: 64 } }),
  works: () => block('list', { collection: 'sketchbook', layout: 'scatter', count: 3, s: { mt: 32 } }),
  menu: () => block('menu', { under: true, items: [{ label: '포트폴리오', to: 'portfolio/' }], s: { mt: 24 } }),
  logo: () => block('logo', { s: { mt: 24 } }),
  space: () => block('space', { height: 60 }),
  group: () => block('group', { s: { mt: 32, span: 12 }, children: [] }),
  columns: () => block('group', { dir: 'row', s: { mt: 32, gap: 32 }, children: [] }),
  section: (paper = '') => ({ id: uid(), type: 'section', paper, s: { pt: 88, pb: 88 }, children: [] }),
};
export const PALETTE = [
  ['낙서와 얼룩', [['doodle', '낙서 넣기'], ['blot', '얼룩 넣기']]],
  ['글', [['h1', '큰 제목'], ['h2', '제목'], ['p', '본문'], ['list', '목록'], ['quote', '인용문']]],
  ['그림과 소리', [['image', '그림'], ['images', '여러 장'], ['video', '영상'], ['audio', '소리'], ['pad', '낙서판']]],
  ['연결', [['button', '버튼'], ['works', '작품 목록'], ['menu', '메뉴'], ['logo', '로고'], ['vote', '좋아요, 싫어요'], ['comments', '댓글']]],
  ['꾸미기', [['line', '선'], ['space', '여백'], ['group', '세로 묶음'], ['columns', '가로 묶음'], ['section', '새 구역']]],
];
const esc = (t) => t.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
export const paragraphs = (t) => t.trim().split(/\n{2,}/).filter(Boolean).map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('');

/** 올리기 창에서 적은 내용으로 작품 한 장을 만듭니다. */
export function makeItem(col, { title, date, text, role, images, video }) {
  const mid = col === 'comics' || col === 'writing' ? { col: 7, span: 12 } : { span: 24 }, body = [];
  body.push(block('title', { s: { size: 60, ...mid }, m: { size: 36 } }), block('meta', { s: { mt: 12, ...mid }, ...(col === 'writing' ? { reader: true } : {}) }));
  if (video) body.push(block('video', { src: video, cover: images[0] || '', s: { mt: 56, ...(col === 'comics' ? mid : { span: 18 }) } }));
  if (col === 'comics') { if (images.length && !video) body.push(block('images', { srcs: images, layout: 'stack', s: { mt: 48, gap: 20, ...mid } })); }
  else (video ? images.slice(1) : images).forEach((src, i) => body.push(block('image', { src, s: { mt: i ? 24 : 56, ...mid } })));
  if (text.trim() || col === 'writing') body.push(block('text', { tag: 'p', html: paragraphs(text) || '<p>여기에 글을 적어 주세요.</p>', s: { mt: 32, ...(col === 'comics' || col === 'writing' ? mid : { span: 14 }) } }));
  if (col === 'portfolio') body.push(block('group', { dir: 'row', s: { mt: 32, span: 24 }, children: [block('button', { label: '이런 작업 문의하기', to: 'mail' })] }));
  if (col === 'comics') body.push(block('vote', { s: { mt: 72, ...mid }, m: { mt: 48 } }));
  if (col === 'comics' || col === 'writing') body.push(block('comments', { s: { mt: 104, ...mid }, m: { mt: 72 } }));
  body.push(block('turn', { s: { mt: 120, ...mid }, m: { mt: 72 } }));
  return { title, date, summary: text.trim().split('\n')[0].slice(0, 80), role: role || '', cover: images[0] || '', sample: false, draft: false, sections: [{ id: uid(), type: 'section', paper: '', s: { pt: 80, pb: 140 }, m: { pt: 48, pb: 100 }, children: body }] };
}
