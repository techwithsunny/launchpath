export default function ProjectOverviewLoading() {
  return (
    <main
      className="overview-loading"
      aria-busy="true"
      aria-label="Loading project overview"
    >
      <div className="loading-line loading-line--short" />
      <div className="loading-line loading-line--title" />
      <div className="loading-line" />
      <div className="loading-block" />
      <span className="visually-hidden">Loading project overview…</span>
    </main>
  );
}
