"use client";

import { FormEvent, useEffect, useState } from "react";
import { Search, SlidersHorizontal } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";

type CustomerOption = { id: string; name: string };

export function InvoiceFilterBar({
  customers,
  currentCustomer,
  currentStatus,
  currentQuery,
  fromValue,
  toValue,
  activeFilterCount,
}: {
  customers: CustomerOption[];
  currentCustomer: string;
  currentStatus: string;
  currentQuery: string;
  fromValue: string;
  toValue: string;
  activeFilterCount: number;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [query, setQuery] = useState(currentQuery);
  const [from, setFrom] = useState(fromValue);
  const [to, setTo] = useState(toValue);

  useEffect(() => {
    setQuery(currentQuery);
    setFrom(fromValue);
    setTo(toValue);
  }, [currentQuery, fromValue, toValue]);

  function buildParams(overrides: Record<string, string | null | undefined>) {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(overrides)) {
      if (!value) params.delete(key);
      else params.set(key, value);
    }
    return params;
  }

  function push(overrides: Record<string, string | null | undefined>) {
    const params = buildParams(overrides);
    const qs = params.toString();
    router.push(qs ? `/dashboard/sales?${qs}` : "/dashboard/sales");
  }

  function onSearch(event: FormEvent) {
    event.preventDefault();
    push({ q: query.trim() || null });
  }

  return (
    <section className="invoice-filter-bar" aria-label="Invoice filters">
      <div className="invoice-filter-active">
        <SlidersHorizontal size={14} />
        <span>Active filters</span>
        {activeFilterCount > 0 ? <em>{activeFilterCount}</em> : null}
      </div>

      <select
        className="field invoice-filter-select"
        value={currentCustomer}
        aria-label="Customer"
        onChange={(event) => push({ customer: event.target.value || null, selected: null })}
      >
        <option value="">All customers</option>
        {customers.map((customer) => (
          <option key={customer.id} value={customer.id}>
            {customer.name}
          </option>
        ))}
      </select>

      <select
        className="field invoice-filter-select"
        value={currentStatus}
        aria-label="Status"
        onChange={(event) => push({ status: event.target.value || null, tab: null, selected: null })}
      >
        <option value="">All statuses</option>
        <option value="UNPAID">Unpaid</option>
        <option value="PARTIAL">Partial</option>
        <option value="PAID">Paid</option>
      </select>

      <label className="invoice-filter-date">
        <span>From</span>
        <input
          className="field"
          type="date"
          value={from}
          onChange={(event) => {
            setFrom(event.target.value);
            push({
              range: "custom",
              from: event.target.value || null,
              to: to || null,
              selected: null,
            });
          }}
        />
      </label>

      <label className="invoice-filter-date">
        <span>To</span>
        <input
          className="field"
          type="date"
          value={to}
          onChange={(event) => {
            setTo(event.target.value);
            push({
              range: "custom",
              from: from || null,
              to: event.target.value || null,
              selected: null,
            });
          }}
        />
      </label>

      <form className="invoice-filter-search" onSubmit={onSearch}>
        <Search size={15} aria-hidden />
        <input
          className="field"
          type="search"
          placeholder="Enter invoice #"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          aria-label="Search invoice number"
        />
      </form>
    </section>
  );
}
