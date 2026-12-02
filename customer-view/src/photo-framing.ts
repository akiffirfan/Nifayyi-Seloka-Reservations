import profiles from './data/photo-framing.json' with { type: 'json' };
import type { CSSProperties } from 'react';

// Reviewed card-only framing. Full-size popup images retain their originals.
export function getPhotoStyle(image: string | null): CSSProperties | undefined {
  const profile = image ? (profiles as Record<string, { scale: number; x: number; y: number; fit: 'contain' | 'cover'; position: string }>)[image] : undefined;
  if (!profile) return;
  return { objectFit: profile.fit, objectPosition: profile.position, transform: `translate(${profile.x}%, ${profile.y}%) scale(${profile.scale})` };
}

/** FE-334 (1 Dec 2026): the small copy of a dish photo (longest side 480 px, made by
 *  tools/make-dish-thumbnails.py). Cards show photos at ~104-300 px, so phones no longer download
 *  the 1080-1600 px originals. Framing above still uses the original path as its key. */
export function dishThumb(image: string): string {
  return image.replace('/menu/', '/menu-480/');
}

/** srcSet for a menu card: the small copy, or the original on sharp wide screens that need more pixels. */
export function dishSrcSet(image: string): string {
  return `${dishThumb(image)} 480w, ${image} 1080w`;
}
