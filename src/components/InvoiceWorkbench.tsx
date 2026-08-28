import Link from "next/link";
import { CalendarDays, Link2, Plus } from "lucide-react";
import { ReactNode } from "react";
import { AddPaymentButton } from "@/components/AddPaymentButton";
import { DeleteRecordButton } from "@/components/DeleteRecordButton";
import { InvoicePdfActions } from "@/components/InvoicePdfActions";

export type InvoiceListItem = {
  id: string;
  invoiceNo: string;
  customerName: string;
  dueLabel: string;
  status: string;
  statusTone: "ok" | "warn" | "muted" | "accent";
  amount: string;
  href: string;
  active: boolean;
};

export type InvoiceDetailLine = {
  label: string;
  meta: string;
  amount: string;
};

export type InvoiceDetail = {
  id: string;
  invoiceNo: string;
  status: string;
  statusTone: "ok" | "warn" | "muted" | "accent";
  customerName: string;
  customerMeta: string;
  companyName: string;
  lines: InvoiceDetailLine[];
  subTotal: string;
  total: string;
  balanceDue: string;
  paidAmount: number;
  dueAmount: number;
  lastPaidAt: string | null;
  lastPaymentMethod: string | null;
  lastProofUrl: string | null;
  lastProofName: string | null;
  lastProofMime: string | null;
  lastProofPaymentId: string | null;
};

export function InvoiceWorkbench({
  tabs,
  items,
  detail,
  allowDelete,
  emptyMessage,
  tableFallback,
}: {
  tabs: { id: string; label: string; count: number; href: string; active: boolean }[];
  items: InvoiceListItem[];
  detail: InvoiceDetail | null;
  allowDelete: boolean;
  emptyMessage: string;
  tableFallback?: ReactNode;
}) {
  return (
    <section className="invoice-workbench">
      <div className="invoice-workbench-tabs" role="tablist" aria-label="Invoice status">
        {tabs.map((tab) => (
          <Link
            key={tab.id}
            href={tab.href}
            role="tab"
            aria-selected={tab.active}
            className={`invoice-workbench-tab${tab.active ? " active" : ""}`}
          >
            {tab.label}
            <em>{tab.count}</em>
          </Link>
        ))}
      </div>

      <div className="invoice-workbench-grid">
        <div className="invoice-workbench-list">
          {items.map((item) => (
            <Link
              key={item.id}
              href={item.href}
              className={`invoice-list-item${item.active ? " active" : ""}`}
            >
              <div className="split-avatar">{item.customerName.slice(0, 1).toUpperCase()}</div>
              <div className="split-copy">
                <strong># {item.invoiceNo}</strong>
                <span>
                  {item.customerName} · {item.dueLabel}
                </span>
              </div>
              <div className="split-right">
                <em className={`tag tag-${item.statusTone}`}>{item.status}</em>
                <b>{item.amount}</b>
              </div>
            </Link>
          ))}
          {items.length === 0 ? <p className="split-empty">{emptyMessage}</p> : null}
        </div>

        <div className="invoice-workbench-detail">
          {detail ? (
            <div className="invoice-detail-card">
              <div className="invoice-detail-head">
                <div>
                  <p className="eyebrow">Invoice</p>
                  <h3># {detail.invoiceNo}</h3>
                  <em className={`tag tag-${detail.statusTone}`}>{detail.status}</em>
                </div>
                <div className="invoice-detail-company">
                  <strong>{detail.companyName}</strong>
                  <span>Billing workspace</span>
                </div>
              </div>

              <div className="invoice-detail-customer">
                <div className="split-avatar">{detail.customerName.slice(0, 1).toUpperCase()}</div>
                <div>
                  <strong>{detail.customerName}</strong>
                  <span>{detail.customerMeta}</span>
                </div>
              </div>

              <div className="invoice-detail-items">
                {detail.lines.map((line) => (
                  <article key={`${line.label}-${line.amount}`} className="invoice-detail-item">
                    <p>{line.meta}</p>
                    <h4>{line.label}</h4>
                    <strong>{line.amount}</strong>
                  </article>
                ))}
                <Link href={`/dashboard/sales/${detail.id}/edit`} className="invoice-detail-add">
                  <Plus size={18} />
                  <span>Add item</span>
                </Link>
              </div>

              <div className="invoice-detail-totals">
                <div>
                  <span>Sub Total</span>
                  <strong>{detail.subTotal}</strong>
                </div>
                <div>
                  <span>Total</span>
                  <strong>{detail.total}</strong>
                </div>
                <div className="is-balance">
                  <span>Balance Due</span>
                  <strong>{detail.balanceDue}</strong>
                </div>
              </div>

              <div className="invoice-detail-actions">
                <div className="invoice-detail-icons">
                  <Link
                    href={`/dashboard/sales/${detail.id}/edit`}
                    className="util"
                    aria-label="Open invoice"
                  >
                    <Link2 size={15} />
                  </Link>
                  <span className="util" aria-hidden>
                    <CalendarDays size={15} />
                  </span>
                </div>
                <div className="invoice-detail-cta">
                  <AddPaymentButton
                    kind="sales"
                    id={detail.id}
                    paidAmount={detail.paidAmount}
                    dueAmount={detail.dueAmount}
                    lastPaidAt={detail.lastPaidAt}
                    lastPaymentMethod={detail.lastPaymentMethod}
                    lastProofUrl={detail.lastProofUrl}
                    lastProofName={detail.lastProofName}
                    lastProofMime={detail.lastProofMime}
                    lastProofPaymentId={detail.lastProofPaymentId}
                  />
                  <InvoicePdfActions kind="sales" id={detail.id} />
                  <Link href={`/dashboard/sales/${detail.id}/edit`} className="btn btn-ghost">
                    Edit
                  </Link>
                  {allowDelete ? (
                    <DeleteRecordButton kind="sales" id={detail.id} label={detail.invoiceNo} />
                  ) : null}
                </div>
              </div>
            </div>
          ) : (
            <div className="invoice-detail-card invoice-detail-empty">
              <p className="eyebrow">Selected</p>
              <h3>No invoice selected</h3>
              <p className="muted-line">Choose an invoice from the list to review line items and balance.</p>
            </div>
          )}
        </div>
      </div>

      {tableFallback}
    </section>
  );
}
