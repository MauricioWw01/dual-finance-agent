import { compactBRL, niceMax, type MonthPoint } from "@/lib/charts";
import { formatBRL } from "@/lib/categorize";

const W = 560, H = 230, L = 58, R = 8, T = 18, B = 30;

/** Barras agrupadas (entradas × saídas) por mês, em SVG, com tabela de dados para leitores de tela. */
export function MonthlyBars({ id, title, data }: { id: string; title: string; data: MonthPoint[] }) {
  const max = niceMax(Math.max(...data.flatMap((d) => [d.in, d.out]), 0));
  const pw = W - L - R, ph = H - T - B;
  const y = (v: number) => T + ph - (v / max) * ph;
  const group = pw / data.length;
  const bw = Math.min(28, group * 0.32);
  const empty = data.every((d) => d.in === 0 && d.out === 0);
  const summary = data.map((d) => `${d.label}: entradas ${formatBRL(d.in)}, saídas ${formatBRL(d.out)}`).join("; ");

  return (
    <figure className="chart">
      <figcaption><strong>{title}</strong></figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-labelledby={`${id}-t ${id}-d`} preserveAspectRatio="xMidYMid meet">
        <title id={`${id}-t`}>{title}</title>
        <desc id={`${id}-d`}>{summary}</desc>
        {[0, 0.25, 0.5, 0.75, 1].map((f) => (
          <g key={f}>
            <line x1={L} x2={W - R} y1={y(max * f)} y2={y(max * f)} className="grid" />
            <text x={L - 6} y={y(max * f) + 4} textAnchor="end" className="axis">{compactBRL(max * f)}</text>
          </g>
        ))}
        {data.map((d, i) => {
          const cx = L + group * i + group / 2;
          return (
            <g key={d.month}>
              {[{ v: d.in, x: cx - bw - 2, cls: "bar-in", name: "Entradas" }, { v: d.out, x: cx + 2, cls: "bar-out", name: "Saídas" }].map((b) => (
                <g key={b.name}>
                  <rect x={b.x} y={y(b.v)} width={bw} height={Math.max(b.v > 0 ? 1 : 0, T + ph - y(b.v))} rx={2} className={b.cls}>
                    <title>{`${d.label} · ${b.name}: ${formatBRL(b.v)}`}</title>
                  </rect>
                  {b.v > 0 && <text x={b.x + bw / 2} y={y(b.v) - 4} textAnchor="middle" className="val">{compactBRL(b.v).replace("R$ ", "")}</text>}
                </g>
              ))}
              <text x={cx} y={H - 10} textAnchor="middle" className="axis">{d.label}</text>
            </g>
          );
        })}
        {empty && <text x={W / 2} y={H / 2} textAnchor="middle" className="axis">Sem movimentação neste período</text>}
      </svg>
      <details>
        <summary>Ver dados em tabela</summary>
        <table>
          <thead><tr><th>Mês</th><th>Entradas</th><th>Saídas</th><th>Saldo</th></tr></thead>
          <tbody>{data.map((d) => <tr key={d.month}><td>{d.label}</td><td>{formatBRL(d.in)}</td><td>{formatBRL(d.out)}</td><td>{formatBRL(d.in - d.out)}</td></tr>)}</tbody>
        </table>
      </details>
    </figure>
  );
}

/** Barras horizontais de despesas por categoria (com percentual do total). */
export function CategoryBars({ data }: { data: { name: string; total: number }[] }) {
  const total = data.reduce((a, d) => a + d.total, 0);
  const max = Math.max(...data.map((d) => d.total), 1);
  if (data.length === 0) return <p className="muted">Sem despesas neste mês.</p>;
  return (
    <ul className="catbars" aria-label="Despesas por categoria">
      {data.map((d) => (
        <li key={d.name}>
          <span className="catname">{d.name}</span>
          <span className="cattrack" aria-hidden="true"><i style={{ width: `${(d.total / max) * 100}%` }} /></span>
          <span className="catval">{formatBRL(d.total)} <span className="muted">({Math.round((d.total / total) * 100)}%)</span></span>
        </li>
      ))}
    </ul>
  );
}