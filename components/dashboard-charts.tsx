'use client';

import type { ReactElement } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { Dashboard } from '@/lib/detect/dashboard';

function ChartCard({ title, children }: { title: string; children: ReactElement }) {
  return (
    <Card>
      <CardHeader><CardTitle className="text-sm">{title}</CardTitle></CardHeader>
      <CardContent className="h-64">
        <ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer>
      </CardContent>
    </Card>
  );
}

export function DashboardCharts({ data }: { data: Dashboard }) {
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <ChartCard title="Loss by fraud type (confirmed cases)">
        <BarChart data={data.lossByType}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="type" tick={{ fontSize: 11 }} />
          <YAxis tick={{ fontSize: 11 }} />
          <Tooltip formatter={(v) => `₱${Number(v).toLocaleString('en-PH')}`} />
          <Bar dataKey="loss" name="Peso loss" fill="#ef4444" />
        </BarChart>
      </ChartCard>
      <ChartCard title="Claims by week">
        <BarChart data={data.weekly}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="week" tick={{ fontSize: 11 }} />
          <YAxis tick={{ fontSize: 11 }} />
          <Tooltip />
          <Legend />
          <Bar dataKey="allClaims" name="All claims" fill="#d1d5db" />
          <Bar dataKey="flaggedClaims" name="Flagged-cluster claims" fill="#f59e0b" />
        </BarChart>
      </ChartCard>
      <ChartCard title="Branch exposure (% of branch claims to flagged clusters)">
        <BarChart data={data.branchExposure}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="branch" tick={{ fontSize: 11 }} />
          <YAxis unit="%" tick={{ fontSize: 11 }} />
          <Tooltip formatter={(v) => `${v}%`} />
          <Bar dataKey="percent" name="Exposure" fill="#0b5d3b" />
        </BarChart>
      </ChartCard>
    </div>
  );
}
