import profiles from './data/photo-framing.json' with { type: 'json' };
import type { CSSProperties } from 'react';

// Reviewed card-only framing. Full-size popup images retain their originals.
export function getPhotoStyle(image: string | null): CSSProperties | undefined {
  const profile = image ? (profiles as Record<string, { scale: number; x: number; y: number; fit: 'contain' | 'cover'; position: string }>)[image] : undefined;
  if (!profile) return;
  return { objectFit: profile.fit, objectPosition: profile.position, transform: `translate(${profile.x}%, ${profile.y}%) scale(${profile.scale})` };
}
