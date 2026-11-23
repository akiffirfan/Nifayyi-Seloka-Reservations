// Sign-in MOCK. No account is checked: the button only opens the prototype.
// PRODUCT.md (19 Nov 2026): the system will have its own staff accounts (Supabase Auth, roles
// Event, Admin and Manager), each seeing only its assigned outlet(s). Nothing is connected yet.
// FE-238: one sample account per outlet, so the prototype shows what each outlet's staff will see.
import type { RefObject } from 'react';
import { outletName, sampleAccounts } from './format.ts';
import type { StaffAccount } from './format.ts';

export default function SignIn({ headingRef, onSignIn }: { headingRef: RefObject<HTMLHeadingElement | null>; onSignIn: (account: StaffAccount) => void }) {
  return <section className="staff-page sign-in" aria-labelledby="sign-in-title">
    <div className="sign-in-card">
      <h1 id="sign-in-title" ref={headingRef} tabIndex={-1}>Staff sign-in</h1>
      <p>Event requests from the Nifayyi website. Each staff account sees one outlet only.</p>
      <div className="sign-in-accounts" role="group" aria-label="Sample accounts">
        {sampleAccounts.map(account => <button key={account.outletId} type="button" className="primary-button" onClick={() => onSignIn(account)}>
          Sign in as {outletName(account.outletId)} staff</button>)}
      </div>
      <p className="sign-in-note">Prototype: sign-in is not connected. Choose a sample account to see that outlet's view.</p>
    </div>
  </section>;
}
