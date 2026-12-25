import plex4 from '@fontsource/ibm-plex-sans-kr/400.css?url';
import plex5 from '@fontsource/ibm-plex-sans-kr/500.css?url';
import plex6 from '@fontsource/ibm-plex-sans-kr/600.css?url';
import gothic4 from '@fontsource/gothic-a1/400.css?url';
import gothic6 from '@fontsource/gothic-a1/600.css?url';
import orbit from '@fontsource/orbit/400.css?url';
import gaegu from '@fontsource/gaegu/400.css?url';
import gaeguBold from '@fontsource/gaegu/700.css?url';
import dokdo from '@fontsource/dokdo/400.css?url';
import eastSea from '@fontsource/east-sea-dokdo/400.css?url';
import gamja from '@fontsource/gamja-flower/400.css?url';
import melody from '@fontsource/hi-melody/400.css?url';
import pen from '@fontsource/nanum-pen-script/400.css?url';

/** 고른 글꼴만 불러옵니다. */
const files: Record<string, string[]> = {
  'IBM Plex Sans KR': [plex4, plex5, plex6], 'Gothic A1': [gothic4, gothic6], Orbit: [orbit],
  Gaegu: [gaegu, gaeguBold], Dokdo: [dokdo], 'East Sea Dokdo': [eastSea], 'Gamja Flower': [gamja], 'Hi Melody': [melody], 'Nanum Pen Script': [pen],
};
export function fontsFor(json: string) {
  return Object.entries(files).filter(([name]) => json.includes(`"${name}"`)).flatMap(([, f]) => f);
}
