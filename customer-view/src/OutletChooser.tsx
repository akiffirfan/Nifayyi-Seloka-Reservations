import type { BrandSite } from './site';

function Arrow() { return <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M4 12h15M13 5l7 7-7 7" /></svg>; }
function LocationPin() { return <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z" /><circle cx="12" cy="10" r="2.5" /></svg>; }

/**
 * FE-146: the front page. Customers did not know Nifayyi has two restaurants, so each one gets
 * a large card with its own photo and logo. Each card is a normal link to that outlet's own page,
 * which is also the link staff send on WhatsApp.
 */
export default function OutletChooser({ site }: { site: BrandSite }) {
  return <div className={`brand-site ${site.id}`}>
    <a className="skip-link" href="#outlets">Skip to restaurants</a>
    <header className="brand-header">
      <a className="brand-home" href="/" aria-label={`${site.name} home`}><img src="/logo.png" alt={site.name} width={128} height="72" /></a>
    </header>
    <main className="outlet-home" id="outlets">
      <div className="outlet-home-intro">
        <h1>Where would you like to dine?</h1>
        <p>Nifayyi has two restaurants in Ipoh. Choose one to plan your visit and preorder.</p>
      </div>
      <ul className="outlet-home-list">{site.outlets.map(outlet => {
        const image = outlet.identity?.image ?? site.image;
        return <li key={outlet.id}>
          <a className={`outlet-home-card ${outlet.id}`} href={outlet.path}>
            <img className="outlet-home-photo" src={image} srcSet={image.endsWith('-1600.jpg') ? `${image.replace('-1600.jpg', '-800.jpg')} 800w, ${image} 1600w` : undefined} sizes="(max-width: 760px) 100vw, 50vw" alt="" fetchPriority="high" />
            <span className="outlet-home-logo"><img src={outlet.logo} alt="" /></span>
            <span className="outlet-home-text">
              <span className="outlet-home-area"><LocationPin />{outlet.detail}, Ipoh</span>
              <strong className="outlet-home-name">{outlet.name}</strong>
              <span className="outlet-home-summary">{outlet.summary}</span>
              <span className="outlet-home-cta">Reserve here <Arrow /></span>
            </span>
          </a>
        </li>;
      })}</ul>
    </main>
  </div>;
}
