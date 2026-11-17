import type { BrandSite } from './site';

function Arrow() { return <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M4 12h15M13 5l7 7-7 7" /></svg>; }
function LocationPin() { return <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z" /><circle cx="12" cy="10" r="2.5" /></svg>; }

/**
 * FE-146: the front page. Customers did not know Nifayyi has two restaurants, so each one gets
 * a large card with its own photo and logo. Each card is a normal link to that outlet's own page,
 * which is also the link staff send on WhatsApp.
 * FE-147: the header shows the plain NIFAYYI wordmark (the full logo belongs to Warung Kafe), and each
 * outlet logo sits on the white panel under the photo, sized so both logos look equally large.
 */
export default function OutletChooser({ site }: { site: BrandSite }) {
  return <div className={`brand-site ${site.id} front-page`}>
    <a className="skip-link" href="#outlets">Skip to restaurants</a>
    <header className="brand-header">
      <a className="brand-home" href="/" aria-label={`${site.name} home`}><img className="wordmark" src="/wordmark.png" alt={site.name} /></a>
    </header>
    <main className="outlet-home" id="outlets">
      <div className="reservation-intro">
        <h1>Make a reservation</h1>
        <p>Choose a restaurant to book your visit and preorder your dishes.</p>
      </div>
      <ul className="outlet-home-list">{site.outlets.map(outlet => {
        const image = outlet.identity?.image ?? site.image;
        return <li key={outlet.id}>
          <a className="outlet-home-card" href={outlet.path}>
            <span className="outlet-home-media"><img src={image} srcSet={image.endsWith('-1600.jpg') ? `${image.replace('-1600.jpg', '-800.jpg')} 800w, ${image} 1600w` : undefined} sizes="(max-width: 760px) 100vw, 50vw" alt="" fetchPriority="high" /></span>
            <span className="outlet-home-body">
              <span className="outlet-home-top">
                <img className={`outlet-logo ${outlet.id}`} src={outlet.logo} alt="" />
                <span className="location-badge"><LocationPin />{outlet.detail}, Ipoh</span>
              </span>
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
