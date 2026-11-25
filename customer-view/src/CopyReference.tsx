// FE-311 (user, 25 Nov 2026): one tap copies the booking reference, so the customer can paste it into WhatsApp or notes.
import { Check, Copy } from 'lucide-react';
import { useEffect, useState } from 'react';

export default function CopyReference({ reference }: { reference: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);
  const copy = async () => {
    try { await navigator.clipboard.writeText(reference); setCopied(true); }
    catch { window.prompt('Copy your reference:', reference); } // clipboard blocked: show it ready to copy
  };
  return <button type="button" className="copy-reference" onClick={copy} aria-label={copied ? 'Reference copied' : `Copy reference ${reference}`}>
    {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}{copied ? 'Copied' : 'Copy'}
    <span className="visually-hidden" role="status">{copied ? 'Reference copied' : ''}</span></button>;
}
