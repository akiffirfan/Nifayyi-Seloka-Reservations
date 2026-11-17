import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import ErrorBoundary from './ErrorBoundary';
import OutletChooser from './OutletChooser';
import { nifayyiSite } from './nifayyi-site';
import './styles.css';

// FE-146: one page per outlet. "/warung-kafe" and "/warung-theater" open that outlet's booking;
// any other address shows the front page with both outlets. A trailing slash is allowed.
const path = window.location.pathname.replace(/\/+$/, '').toLowerCase();
const outlet = nifayyiSite.outlets.find(candidate => candidate.path === path);
if (outlet) document.title = `${outlet.name} | Reservations`;

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode><ErrorBoundary>{outlet
    ? <App site={nifayyiSite} outletId={outlet.id} />
    : <OutletChooser site={nifayyiSite} />}</ErrorBoundary></React.StrictMode>,
);
