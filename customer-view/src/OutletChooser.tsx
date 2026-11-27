import type { BrandSite } from './site';

/**
 * FE-146: the front page. Customers did not know Nifayyi has two restaurants, so each one gets
 * its own photo and logo. Each block is a normal link to that outlet's own page,
 * which is also the link staff send on WhatsApp.
 * FE-147: the header shows the plain NIFAYYI wordmark (the full logo belongs to Warung Kafe), and each
 * outlet logo sits under the photo, sized so both logos look equally large.
 * FE-167: no card frame. A large photo is the one strong element; the logo, name, area, one factual
 * line and the "Book ..." button sit under it as plain type on the page background.
 */
export default function OutletChooser({ site }: { site: BrandSite }) {
  return <div className={`brand-site ${site.id} front-page`}>
    <a className="skip-link" href="#outlets">Skip to restaurants</a>
    <header className="brand-header">
      <span className="brand-home"><img className="wordmark" src={site.wordmark} alt={site.name} /></span>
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
              {/* Seloka's outlets share the brand logo already in the header, so their cards leave it out */}
              {outlet.logo !== site.wordmark && <span className="outlet-home-logo"><img className={`outlet-logo ${outlet.id}`} src={outlet.logo} alt="" /></span>}
              <strong className="outlet-home-name">{outlet.name}</strong>
              <span className="outlet-home-area">{outlet.detail}, Ipoh</span>
              <span className="outlet-home-summary">{outlet.summary}</span>
              <span className="outlet-home-cta">Reserve here</span>
            </span>
          </a>
        </li>;
      })}</ul>
    </main>
  </div>;
}
