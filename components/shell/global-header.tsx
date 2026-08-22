import Link from 'next/link';

type GlobalHeaderProps = Readonly<{
  current?: 'product' | 'projects' | 'about';
}>;

const navigation = [
  { key: 'product', href: '/', label: 'Product' },
  { key: 'projects', href: '/projects', label: 'Demo projects' },
  { key: 'safety', href: '/#data-safety', label: 'Data safety' },
  { key: 'about', href: '/about', label: 'About this build' },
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
        LaunchPath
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
        <span className="wordmark">LaunchPath</span>
        <p>Implementation evidence, connected.</p>
      </div>
      <div className="site-footer__links">
        <Link href="/about">About this build</Link>
        <Link href="/#data-safety">Data safety</Link>
        <span>Fictional data only</span>
      </div>
    </footer>
  );
}
