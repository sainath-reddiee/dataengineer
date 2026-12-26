import React from 'react';

// Enhancement isolation (26 Dec 2026): a lazy below-article block, reader
// chrome or toast that fails to load/render must disappear silently —
// never replace the article/page via the route/global error boundary.
class SilentBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    // Log once for diagnosis; no reader-facing error for an enhancement.
    console.warn('Enhancement disabled:', this.props.label || 'unnamed', error?.message || error);
  }

  render() {
    if (this.state.failed) return this.props.fallback ?? null;
    return this.props.children;
  }
}

export default SilentBoundary;
