"use client";

import { useState } from "react";
import { MetricGrid } from "@/components/MetricGrid";

type SeriesPoint = { key: string; label: string; value: number };

export function InvoiceMetricCards({
  overdue,
  overdueHint,
  overdueSeries,
  dueSoon,
  dueSoonHint,
  dueSoonSeries,
  avgDays,
  avgDaysHint,
  avgDaysSeries,
  available,
  availableHint,
}: {
  overdue: string;
  overdueHint: string;
  overdueSeries: SeriesPoint[];
  dueSoon: string;
  dueSoonHint: string;
  dueSoonSeries: SeriesPoint[];
  avgDays: string;
  avgDaysHint: string;
  avgDaysSeries: SeriesPoint[];
  available: string;
  availableHint: string;
}) {
  const [payoutMethod, setPayoutMethod] = useState<"visa" | "stripe" | "paypal">("stripe");

  return (
    <div className="invoice-metrics">
      <MetricGrid
        className="invoice-metrics-grid"
        items={[
          {
            label: "Overdue",
            value: overdue,
            hint: overdueHint,
            tone: "red",
            points: overdueSeries,
          },
          {
            label: "Due within next month",
            value: dueSoon,
            hint: dueSoonHint,
            tone: "blue",
            points: dueSoonSeries,
          },
          {
            label: "Average time to get paid",
            value: avgDays,
            hint: avgDaysHint,
            tone: "green",
            variant: "trend",
            pill: "DAYS",
            points: avgDaysSeries,
            touchHint: "Tap points to inspect",
          },
        ]}
      />

      <article className="metric-card invoice-payout-card tone-purple">
        <div className="metric-copy">
          <p className="label">Available for Instant Payout</p>
          <p className="value">{available}</p>
          <p className="hint">{availableHint}</p>
        </div>

        <div className="invoice-payout-methods" role="group" aria-label="Payout method">
          {(
            [
              { id: "visa", label: "Visa" },
              { id: "stripe", label: "Stripe" },
              { id: "paypal", label: "PayPal" },
            ] as const
          ).map((method) => (
            <button
              key={method.id}
              type="button"
              className={`invoice-payout-method${payoutMethod === method.id ? " active" : ""}`}
              onClick={() => setPayoutMethod(method.id)}
              aria-pressed={payoutMethod === method.id}
            >
              {method.label}
            </button>
          ))}
        </div>

        <button type="button" className="btn-dark invoice-payout-btn">
          Payout now
        </button>
      </article>
    </div>
  );
}
