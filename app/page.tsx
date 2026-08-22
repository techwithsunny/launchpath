export default function Home() {
  return (
    <main className="foundation-shell">
      <header className="masthead">
        <span className="wordmark">LaunchPath</span>
        <span className="packet">WP-0.1</span>
      </header>

      <section className="intro" aria-labelledby="page-title">
        <h1 id="page-title">Foundation in place.</h1>
        <p>
          LaunchPath is being built as a SaaS implementation control tower. This
          first work packet establishes a typed application, deterministic
          domain testing, and a repeatable quality gate.
        </p>
      </section>

      <div className="status-grid">
        <section aria-labelledby="available-title">
          <h2 id="available-title">Available in this scaffold</h2>
          <ul>
            <li>Strict TypeScript and a production Next.js build</li>
            <li>A pure reconciliation policy with a deterministic unit test</li>
            <li>Locked dependencies and matching local and CI checks</li>
          </ul>
        </section>

        <section aria-labelledby="planned-title">
          <h2 id="planned-title">Planned product work</h2>
          <p>
            Customer implementations, migration validation, UAT, readiness, and
            public demo projects belong to later roadmap packets and are not
            available yet.
          </p>
        </section>
      </div>

      <footer>
        <span>No customer data</span>
        <span>No external integrations</span>
      </footer>
    </main>
  );
}
