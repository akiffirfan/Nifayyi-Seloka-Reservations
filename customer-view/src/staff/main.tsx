// Staff view PROTOTYPE (FE-113). Loaded only from staff/main.tsx, never from the customer site.
import React from 'react';
import ReactDOM from 'react-dom/client';
import StaffApp from './StaffApp';
import './staff.css';

ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode><StaffApp /></React.StrictMode>);
