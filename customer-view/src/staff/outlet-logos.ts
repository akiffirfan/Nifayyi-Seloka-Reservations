// FE-274 (user, 24 Nov 2026): each outlet's own logo. Kept out of
// format.ts because the tests import that file and Node cannot load images.
import kafeLogo from '../../assets/nifayyi/logo-kafe.png';
import theaterLogo from '../../assets/nifayyi/logo-theater.png';

export const outletLogos: Record<string, { src: string; width: number; height: number }> = {
  'nifayyi-warung': { src: kafeLogo, width: 640, height: 245 },
  'warung-theater': { src: theaterLogo, width: 640, height: 370 },
};
