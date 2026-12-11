'use client';

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

export type ImpactChart = {
  key: string;
  title: string;
  pre: number | null;
  post: number | null;
  target: number | null;
  targetIsReference: boolean;
  max?: number;
};

export function ImpactCharts({ charts, labels, reductionText }: {
  charts: ImpactChart[];
  labels: { pre: string; post: string; target: string; reference: string; notAvailable: string };
  reductionText: string;
}) {
  return <div className="grid gap-4 md:grid-cols-2" dir="rtl">
    {charts.map((chart) => {
      const data = [
        { name: labels.pre, value: chart.pre ?? undefined },
        { name: labels.post, value: chart.post ?? undefined },
        ...(chart.target != null ? [{ name: labels.target, value: chart.target }] : []),
      ];
      return <section key={chart.key} className="rounded-2xl border border-slate-200 p-3">
        <h3 className="font-bold">{chart.title}{chart.targetIsReference && chart.target != null ? ` · ${labels.reference}` : ''}</h3>
        {chart.pre == null && chart.post == null
          ? <p role="status" className="py-10 text-center text-slate-600">{labels.notAvailable}</p>
          : <ResponsiveContainer width="100%" height={220}>
              <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 8 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" reversed />
                <YAxis domain={[0, chart.max ?? 'auto']} />
                <Tooltip />
                <Bar dataKey="value" fill="#0f766e" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>}
        {chart.key === 'kpi4_redirections' && <p className="mt-1 font-semibold">{reductionText}</p>}
      </section>;
    })}
  </div>;
}
