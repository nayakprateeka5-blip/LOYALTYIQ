import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export default function ShapChart({ contributions = [], maxItems = 10, height = 340 }) {
  const topItems = contributions.slice(0, maxItems).map((item) => ({
    ...item,
    shortLabel: `${item.label}: ${item.customer_value}`,
  }));

  if (topItems.length === 0) {
    return (
      <div style={{ color: 'var(--text-muted)', fontSize: '0.86rem', padding: '20px 0' }}>
        No SHAP contribution data available yet.
      </div>
    );
  }

  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={topItems}
          layout="vertical"
          margin={{ top: 8, right: 24, left: 16, bottom: 8 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" horizontal={false} />
          <XAxis
            type="number"
            stroke="#94a3b8"
            tick={{ fill: '#94a3b8', fontSize: 11 }}
            tickFormatter={(v) => (v > 0 ? `+${v.toFixed(2)}` : v.toFixed(2))}
          />
          <YAxis
            type="category"
            dataKey="shortLabel"
            width={195}
            stroke="#94a3b8"
            tick={{ fill: '#e2e8f0', fontSize: 11.5 }}
          />
          <ReferenceLine x={0} stroke="rgba(148,163,184,0.45)" />
          <Tooltip
            contentStyle={{
              background: '#0b1124',
              border: '1px solid rgba(139,92,246,0.45)',
              borderRadius: '10px',
              color: '#f1f5f9',
              fontSize: '0.8rem',
            }}
            formatter={(value, _name, props) => {
              const num = Number(value);
              const directionText =
                num > 0
                  ? 'Increases predicted churn likelihood'
                  : num < 0
                    ? 'Reduces predicted churn likelihood'
                    : 'Neutral contribution';
              return [`${num > 0 ? '+' : ''}${num.toFixed(4)} (${directionText})`, props.payload.label];
            }}
          />
          <Bar dataKey="shap_value" radius={[4, 4, 4, 4]}>
            {topItems.map((entry) => (
              <Cell
                key={entry.feature}
                fill={
                  entry.shap_value > 0
                    ? '#ef4444'
                    : entry.shap_value < 0
                      ? '#10b981'
                      : '#64748b'
                }
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

