// Sign-in MOCK. No account is checked: the button only opens the prototype.
// PRODUCT.md (16 Nov 2026): staff will use their attendance-system account; which system and
// whether it supports single sign-on are not known yet (BACKEND.md Q10), so nothing is connected.
import type { RefObject } from 'react';

export default function SignIn({ headingRef, onSignIn }: { headingRef: RefObject<HTMLHeadingElement | null>; onSignIn: () => void }) {
  return <section className="staff-page sign-in" aria-labelledby="sign-in-title">
    <div className="sign-in-card">
      <h1 id="sign-in-title" ref={headingRef} tabIndex={-1}>Staff sign-in</h1>
      <p>Event requests from the Nifayyi website for Warung Kafe and Warung Theater @ Cathay.</p>
      <button type="button" className="primary-button" onClick={onSignIn}>Sign in with your attendance account</button>
      <p className="sign-in-note">Prototype: sign-in is not connected. Only Event department and Admin will have access.</p>
    </div>
  </section>;
}
