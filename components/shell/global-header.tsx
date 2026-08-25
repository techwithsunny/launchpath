import Link from 'next/link';

type GlobalHeaderProps = Readonly<{
  current?: 'product' | 'projects' | 'tour' | 'about' | 'workspace';
}>;

const navigation = [
  { key: 'product', href: '/', label: 'Prompt book' },
  { key: 'projects', href: '/projects', label: 'Project index' },
  { key: 'tour', href: '/tour', label: 'Guided review' },
  { key: 'about', href: '/about', label: 'Build notes' },
  { key: 'workspace', href: '/workspaces', label: 'Workspace' },
] as const;

export function GlobalHeader({ current }: GlobalHeaderProps) {
  return (
    <header className="global-header">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <Link className="wordmark" href="/" aria-label="LaunchPath home">
        <span className="wordmark__mark" aria-hidden="true">
          LP
        </span>
        <span className="wordmark__copy">
          <strong>LaunchPath</strong>
          <small>Go-live prompt book</small>
        </span>
      </Link>

      <nav className="desktop-navigation" aria-label="Global navigation">
        {navigation.map((item) => (
          <Link
            aria-current={current === item.key ? 'page' : undefined}
            href={item.href}
            key={item.key}
          >
            {item.label}
          </Link>
        ))}
      </nav>

      <details className="mobile-navigation">
        <summary>Menu</summary>
        <nav aria-label="Global navigation">
          {navigation.map((item) => (
            <Link
              aria-current={current === item.key ? 'page' : undefined}
              href={item.href}
              key={item.key}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </details>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div>
        <span className="site-footer__cue">End cue / public review</span>
        <strong>LaunchPath</strong>
        <p>Implementation evidence, connected from discovery to clearance.</p>
      </div>
      <div className="site-footer__links">
        <Link href="/tour">Run the guided review</Link>
        <Link href="/about">Inspect the build</Link>
        <Link href="/#data-safety">Data safety</Link>
      </div>
      <span className="site-footer__safety">Fictional data only</span>
    </footer>
  );
}
