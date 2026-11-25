// FE-293: an outlet's logo, or its name in plain text when the project has no logo file for it (Seloka for now).
import { outletLogos } from './outlet-logos.ts';
import { outletName, outlets } from './format.ts';

export default function OutletMark({ outletId, className }: { outletId: string; className?: string }) {
  const logo = outletLogos[outletId];
  return logo
    ? <img className={className} src={logo.src} alt={outletName(outletId)} width={logo.width} height={logo.height} />
    : <span className={`text-mark${className ? ` ${className}` : ''}`} role="img" aria-label={outletName(outletId)}>
        {outlets.find(outlet => outlet.id === outletId)?.brand === 'seloka' ? 'Seloka' : outletName(outletId)}</span>;
}
