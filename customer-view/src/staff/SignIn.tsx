// FE-273 (user, 24 Nov 2026): username and password. The account decides the outlet: a Cathay login opens Warung
// Theater @ Cathay, a Fair Park login opens Nifayyi Warung Kafe, the admin sees both. Prototype logins: format.ts.
import { useState } from 'react';
import type { FormEvent, RefObject } from 'react';
import { outletName, outlets, signInWith } from './format.ts';
import { outletLogos } from './outlet-logos.ts';
import type { StaffAccount } from './format.ts';

export default function SignIn({ headingRef, onSignIn }: { headingRef: RefObject<HTMLHeadingElement | null>; onSignIn: (account: StaffAccount) => void }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  function submit(event: FormEvent) {
    event.preventDefault();
    const account = signInWith(username, password);
    if (account) onSignIn(account);
    else { setError('Wrong username or password.'); setPassword(''); }
  }
  return <section className="staff-page sign-in" aria-labelledby="sign-in-title">
    <form className="sign-in-card" onSubmit={submit} noValidate>
      {/* FE-274: both outlets' logos, since the login decides which one opens */}
      <div className="sign-in-logos">{outlets.map(outlet => <img key={outlet.id} src={outletLogos[outlet.id].src} alt={outletName(outlet.id)}
        width={outletLogos[outlet.id].width} height={outletLogos[outlet.id].height} />)}</div>
      <h1 id="sign-in-title" ref={headingRef} tabIndex={-1}>Sign in</h1>
      <label className="filter"><span>Username</span>
        <input name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} value={username} required
          aria-invalid={error ? true : undefined} aria-describedby={error ? 'sign-in-error' : undefined}
          onChange={event => { setUsername(event.target.value); setError(''); }} /></label>
      <label className="filter"><span>Password</span>
        <input name="password" type="password" autoComplete="current-password" value={password} required
          aria-invalid={error ? true : undefined} aria-describedby={error ? 'sign-in-error' : undefined}
          onChange={event => { setPassword(event.target.value); setError(''); }} /></label>
      {error && <p className="field-error" id="sign-in-error" role="alert">{error}</p>}
      <button type="submit" className="primary-button">Sign in</button>
    </form>
  </section>;
}
