"use client";

import React from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
} from "recharts";

export interface CashFlowPoint {
  month: string;
  entradas: number;
  saidas: number;
  saldo: number;
}

export interface AttendancePoint {
  semana: string;
  membros: number;
  visitantes: number;
  decisoes: number;
}

export interface DistributionPoint {
  name: string;
  value: number;
  color: string;
}

function formatAxisMoney(val: number): string {
  if (val >= 1000) return `R$${Math.round(val / 1000)}k`;
  return `R$${val}`;
}

export function CashFlowChart({ data }: { data: CashFlowPoint[] }) {
  return (
    <div className="w-full h-64">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} barGap={6} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 4" stroke="var(--line)" vertical={false} />
          <XAxis
            dataKey="month"
            tick={{ fill: "var(--muted)", fontSize: 12 }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            tickFormatter={formatAxisMoney}
            tick={{ fill: "var(--muted)", fontSize: 11 }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            cursor={{ fill: "var(--well)", radius: 8 }}
            contentStyle={{
              backgroundColor: "var(--panel)",
              border: "1px solid var(--line-2)",
              borderRadius: "14px",
              color: "var(--ink)",
              fontSize: "12px",
              boxShadow: "var(--shadow)",
            }}
            formatter={(value: unknown, name: unknown) => [
              new Intl.NumberFormat("pt-BR", {
                style: "currency",
                currency: "BRL",
              }).format(Number(value || 0)),
              name === "entradas" ? "Entradas" : "Saídas",
            ]}
          />
          <Bar dataKey="entradas" fill="var(--sig)" radius={[7, 7, 3, 3]} maxBarSize={32} />
          <Bar dataKey="saidas" fill="var(--chart-out)" radius={[7, 7, 3, 3]} maxBarSize={32} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function CellAttendanceChart({ data }: { data: AttendancePoint[] }) {
  return (
    <div className="w-full h-64">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <defs>
            <linearGradient id="rcsMembersGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#34c398" stopOpacity={0.45} />
              <stop offset="95%" stopColor="#34c398" stopOpacity={0.02} />
            </linearGradient>
            <linearGradient id="rcsVisitorsGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#7ec4ee" stopOpacity={0.4} />
              <stop offset="95%" stopColor="#7ec4ee" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 4" stroke="var(--line)" vertical={false} />
          <XAxis
            dataKey="semana"
            tick={{ fill: "var(--muted)", fontSize: 12 }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            tick={{ fill: "var(--muted)", fontSize: 11 }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: "var(--panel)",
              border: "1px solid var(--line-2)",
              borderRadius: "14px",
              color: "var(--ink)",
              fontSize: "12px",
            }}
          />
          <Area
            type="monotone"
            dataKey="membros"
            name="Membros"
            stroke="#34c398"
            strokeWidth={2.4}
            fill="url(#rcsMembersGrad)"
          />
          <Area
            type="monotone"
            dataKey="visitantes"
            name="Visitantes"
            stroke="#7ec4ee"
            strokeWidth={2}
            fill="url(#rcsVisitorsGrad)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function MemberDonutChart({ data }: { data: DistributionPoint[] }) {
  return (
    <div className="w-44 h-44 mx-auto">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            cx="50%"
            cy="50%"
            innerRadius={48}
            outerRadius={72}
            paddingAngle={3}
            stroke="none"
          >
            {data.map((entry) => (
              <Cell key={entry.name} fill={entry.color} />
            ))}
          </Pie>
          <Tooltip
            contentStyle={{
              backgroundColor: "var(--panel)",
              border: "1px solid var(--line-2)",
              borderRadius: "12px",
              color: "var(--ink)",
              fontSize: "12px",
            }}
          />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
