export default function ProjectActivityLoading() {
  return (
    <main
      className="overview-loading"
      id="main-content"
      aria-busy="true"
      aria-live="polite"
    >
      <div className="loading-line loading-line--short" />
      <div className="loading-line loading-line--title" />
      <div className="loading-line" />
      <div className="loading-block" />
      <span className="visually-hidden">Loading project activity…</span>
    </main>
  );
}
