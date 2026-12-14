type Requirement = {
  id: string;
  item_name: string;
  unit: string;
  finished_quantity: number;
  required_quantity: number;
  consumed_quantity: number;
  remaining_quantity: number;
  current_quantity: number;
  yield_rate: number;
};

const number = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 3 });

function requirementDetails(row: Requirement) {
  const format = (value: number) => `${number.format(value)} ${row.unit}`;
  const projected = row.current_quantity - row.remaining_quantity;
  return {
    fields: [
      ["Peso pronto previsto", format(row.finished_quantity)],
      ["Matéria-prima total", format(row.required_quantity)],
      ["Já baixado", format(row.consumed_quantity)],
      ["Falta baixar", format(row.remaining_quantity)],
      ["Estoque agora", format(row.current_quantity)],
      ["Saldo após pedido", format(projected)],
    ],
    yieldLabel: row.yield_rate < 1 ? `Rendimento ${(row.yield_rate * 100).toLocaleString("pt-BR")}%` : null,
    status: projected < 0 ? `Falta comprar ${format(Math.abs(projected))}` : "Saldo suficiente",
    statusColor: projected < 0 ? "text-[#ffad62]" : "text-[#b8c980]",
  };
}

export function OrderRequirements({ rows }: { rows: Requirement[] }) {
  const entries = rows.map(row => ({ row, ...requirementDetails(row) }));
  return (
    <>
      <ul aria-label="Insumos e rendimento" className="m-0 list-none space-y-3 p-0 min-[801px]:hidden">
        {entries.map(({ row, fields, yieldLabel, status, statusColor }) => (
          <li key={row.id} className="rounded-xl border border-white/10 bg-white/[.02] p-3 [overflow-wrap:normal]">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <strong className="text-sm text-white">{row.item_name}</strong>
              <span className={`text-xs font-black ${statusColor}`}>{status}</span>
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-3 border-t border-white/10 pt-3">
              {fields.map(([label, value], index) => (
                <div key={label} className="min-w-0">
                  <dt className="text-[11px] leading-snug text-white/65">{label}</dt>
                  <dd className={`mt-0.5 whitespace-nowrap text-sm font-semibold tabular-nums ${index === 5 ? statusColor : "text-white"}`}>{value}</dd>
                  {index === 1 && yieldLabel && <dd className="text-[11px] leading-snug text-white/60">{yieldLabel}</dd>}
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
      <div tabIndex={0} role="region" aria-label="Tabela de insumos e rendimento" className="hidden overflow-x-auto rounded-xl border border-white/10 min-[801px]:block">
        <table className="w-full min-w-[600px] text-left text-xs [overflow-wrap:normal]">
          <thead className="text-white/65">
            <tr>
              <th scope="col" className="p-2">Insumo</th>
              {entries[0]?.fields.map(([label]) => <th key={label} scope="col" className="p-2">{label}</th>)}
              <th scope="col" className="p-2">Situação</th>
            </tr>
          </thead>
          <tbody>
            {entries.map(({ row, fields, yieldLabel, status, statusColor }) => (
              <tr key={row.id} className="border-t border-white/10">
                <th scope="row" className="min-w-24 p-2 font-bold">{row.item_name}</th>
                {fields.map(([label, value], index) => (
                  <td key={label} className={`whitespace-nowrap p-2 tabular-nums ${index === 5 ? `font-bold ${statusColor}` : ""}`}>
                    {value}
                    {index === 1 && yieldLabel && <div className="text-[10px] text-white/60">{yieldLabel}</div>}
                  </td>
                ))}
                <td className={`min-w-20 p-2 font-black ${statusColor}`}>{status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
