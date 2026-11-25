// FE-274 (user, 24 Nov 2026): each outlet's own logo. Kept out of
// format.ts because the tests import that file and Node cannot load images.
import kafeLogo from '../../assets/nifayyi/logo-kafe.png';
import theaterLogo from '../../assets/nifayyi/logo-theater.png';
import selokaLogo from '../../assets/seloka/logo.png'; // FE-294: from selokanasilemak.com (ASSET_SOURCES.md)

export const outletLogos: Partial<Record<string, { src: string; width: number; height: number }>> = {
  'nifayyi-warung': { src: kafeLogo, width: 640, height: 245 },
  'warung-theater': { src: theaterLogo, width: 640, height: 370 },
  'seloka-station-18': { src: selokaLogo, width: 640, height: 206 },
  'seloka-meru': { src: selokaLogo, width: 640, height: 206 },
};
