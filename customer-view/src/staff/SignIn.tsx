// Sign-in MOCK. No account is checked: the button only opens the prototype.
// PRODUCT.md (19 Nov 2026): the system will have its own staff accounts (Supabase Auth, roles
// Event, Admin and Manager), each seeing only its assigned outlet(s). Nothing is connected yet.
import type { RefObject } from 'react';

export default function SignIn({ headingRef, onSignIn }: { headingRef: RefObject<HTMLHeadingElement | null>; onSignIn: () => void }) {
  return <section className="staff-page sign-in" aria-labelledby="sign-in-title">
    <div className="sign-in-card">
      <h1 id="sign-in-title" ref={headingRef} tabIndex={-1}>Staff sign-in</h1>
      <p>Event requests from the Nifayyi website for Warung Kafe and Warung Theater @ Cathay.</p>
      <button type="button" className="primary-button" onClick={onSignIn}>Sign in with your staff account</button>
      <p className="sign-in-note">Use the staff account the restaurant gave you. You see requests for your outlets only. Prototype: sign-in is not connected.</p>
    </div>
  </section>;
}
