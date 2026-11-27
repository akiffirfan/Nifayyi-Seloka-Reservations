import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import ErrorBoundary from './ErrorBoundary';
import OutletChooser from './OutletChooser';
import type { BrandSite } from './site';
import './styles.css';

// Shared start-up for each brand's website. It imports no brand: nifayyi/main.tsx and seloka/main.tsx pass their own
// site, so each build only contains that brand's menus.
// FE-146: one page per outlet ("/warung-kafe", "/meru", ...) opens that outlet's booking;
// any other address shows the front page with the brand's outlets. A trailing slash is allowed.
export function startSite(site: BrandSite) {
  const path = window.location.pathname.replace(/\/+$/, '').toLowerCase();
  const outlet = site.outlets.find(candidate => candidate.path === path);
  if (outlet) document.title = `${outlet.name} | Reservations`;

  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode><ErrorBoundary>{outlet
      ? <App site={site} outletId={outlet.id} />
      : <OutletChooser site={site} />}</ErrorBoundary></React.StrictMode>,
  );
}
