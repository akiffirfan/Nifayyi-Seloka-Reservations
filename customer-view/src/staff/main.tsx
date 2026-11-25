// Staff view PROTOTYPE (FE-113). Loaded only from staff/main.tsx, never from the customer site.
import React from 'react';
import ReactDOM from 'react-dom/client';
import StaffApp from './StaffApp';
// FE-271 (user, 24 Nov 2026): one font only, the system's own admin font (see staff.css); nothing to download.
import './staff.css';

ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode><StaffApp /></React.StrictMode>);
