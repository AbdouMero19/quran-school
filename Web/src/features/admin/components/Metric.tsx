export function Metric({ label, value }: { label: string; value: number }) {
  return (
    <section className="card">
      <span className="metric-value">{value}</span>
      <span className="metric-label">{label}</span>
    </section>
  );
}
