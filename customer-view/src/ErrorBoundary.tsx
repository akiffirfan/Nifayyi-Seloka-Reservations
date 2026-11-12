import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';

/**
 * Safety net: if any part of the page throws while rendering, show a short message
 * with a Reload button instead of a blank white page. The error still goes to the console.
 */
export default class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean; message: string }> {
  state = { failed: false, message: '' };
  static getDerivedStateFromError(error: unknown) { return { failed: true, message: error instanceof Error ? error.message : String(error) }; }
  componentDidCatch(error: Error, info: ErrorInfo) { console.error('Page error:', error, info.componentStack); }
  render() {
    if (!this.state.failed) return this.props.children;
    return <main className="page-error" role="alert">
      <h1>Something went wrong</h1>
      <p>Please reload the page. Your request has not been sent.</p>
      <button type="button" onClick={() => window.location.reload()}>Reload the page</button>
      <details><summary>Error details</summary><code>{this.state.message}</code></details>
    </main>;
  }
}
