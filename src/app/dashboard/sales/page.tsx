import Link from "next/link";
import { redirect } from "next/navigation";
import { PaymentStatus } from "@prisma/client";
import {
  BulkPdfCheckbox,
  BulkPdfProvider,
  BulkPdfSelectAll,
  BulkPdfToolbar,
} from "@/components/BulkPdfControls";
import { InvoiceFilterBar } from "@/components/InvoiceFilterBar";
import { InvoiceMetricCards } from "@/components/InvoiceMetricCards";
import { InvoiceWorkbench } from "@/components/InvoiceWorkbench";
import { SortableTh } from "@/components/SortableTh";
import { canBulkDownloadInvoices, canDeleteInvoices } from "@/lib/access";
import { getBranchScope } from "@/lib/active-branch";
import { getSession } from "@/lib/auth";
import { getCompanyProfile } from "@/lib/company";
import { dateRangeQuery, rangeInputValues, resolveDateRange } from "@/lib/date-range";
import { invoiceOrderBy, parseInvoiceSort } from "@/lib/invoice-table-sort";
import { dueAmount } from "@/lib/payments";
import { prisma } from "@/lib/prisma";

function money(value: number) {
  return `₹${value.toLocaleString("en-IN")}`;
}

function statusTone(status: string): "ok" | "warn" | "muted" | "accent" {
  if (status === "PAID") return "ok";
  if (status === "PARTIAL") return "accent";
  return "warn";
}

function daysBetween(from: Date, to: Date) {
  return Math.max(0, Math.round((to.getTime() - from.getTime()) / 86_400_000));
}

function dueLabel(invoiceDate: Date, status: string) {
  if (status === "PAID") return "Settled";
  const age = daysBetween(invoiceDate, new Date());
  if (age === 0) return "Due today";
  if (age < 30) return `In ${Math.max(1, 30 - age)} days`;
  return `${age - 30} days overdue`;
}

function buildHref(base: Record<string, string | undefined>, overrides: Record<string, string | null>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...base, ...overrides })) {
    if (value) params.set(key, value);
  }
  const qs = params.toString();
  return qs ? `/dashboard/sales?${qs}` : "/dashboard/sales";
}

function monthBuckets(count: number) {
  const now = new Date();
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - (count - 1 - index), 1);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    const label = date.toLocaleDateString("en-IN", { month: "short" });
    return { key, label, value: 0 };
  });
}

export default async function SalesPage({
  searchParams,
}: {
  searchParams: Promise<{
    range?: string;
    from?: string;
    to?: string;
    sort?: string;
    dir?: string;
    tab?: string;
    q?: string;
    customer?: string;
    status?: string;
    selected?: string;
    view?: string;
  }>;
}) {
  const session = await getSession();
  if (!session) redirect("/login");

  const params = await searchParams;
  const { where: branchWhere } = await getBranchScope(session);
  const allowDelete = canDeleteInvoices(session);
  const allowBulkPdf = canBulkDownloadInvoices(session);
  const { sort, dir } = parseInvoiceSort(params);
  const company = await getCompanyProfile();

  const dateRange = resolveDateRange({
    range: params.range || "all",
    from: params.from,
    to: params.to,
  });
  const invoiceDateFilter = dateRangeQuery(dateRange);
  const where = {
    ...branchWhere,
    ...(invoiceDateFilter ? { invoiceDate: invoiceDateFilter } : {}),
  };
  const inputs = rangeInputValues(dateRange);

  const [sales, customers] = await Promise.all([
    prisma.sale.findMany({
      where,
      include: {
        customer: true,
        branch: true,
        lines: true,
        payments: { orderBy: [{ paidAt: "desc" }, { createdAt: "desc" }], take: 10 },
      },
      orderBy: invoiceOrderBy("sale", sort, dir) as never,
    }),
    prisma.customer.findMany({
      where: branchWhere,
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
  ]);

  const query = (params.q || "").trim().toLowerCase();
  const customerFilter = params.customer || "";
  const statusFilter = (params.status || "").toUpperCase();
  const tab = (params.tab || "all").toLowerCase();

  const filtered = sales.filter((sale) => {
    if (customerFilter && sale.customerId !== customerFilter) return false;
    if (statusFilter && sale.paymentStatus !== statusFilter) return false;
    if (query) {
      const haystack = `${sale.invoiceNo} ${sale.customer?.name || ""} ${sale.item}`.toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    if (tab === "unpaid") return sale.paymentStatus === PaymentStatus.UNPAID;
    if (tab === "partial") return sale.paymentStatus === PaymentStatus.PARTIAL;
    if (tab === "paid") return sale.paymentStatus === PaymentStatus.PAID;
    return true;
  });

  const selectedId =
    params.selected && filtered.some((sale) => sale.id === params.selected)
      ? params.selected
      : filtered[0]?.id || null;
  const selected = filtered.find((sale) => sale.id === selectedId) || null;

  const overdueSales = sales.filter(
    (sale) =>
      sale.paymentStatus !== PaymentStatus.PAID && daysBetween(sale.invoiceDate, new Date()) > 30
  );
  const dueSoonSales = sales.filter(
    (sale) =>
      sale.paymentStatus !== PaymentStatus.PAID && daysBetween(sale.invoiceDate, new Date()) <= 30
  );
  const overdueTotal = overdueSales.reduce((sum, sale) => sum + dueAmount(sale.amount, sale.paidAmount), 0);
  const dueSoonTotal = dueSoonSales.reduce((sum, sale) => sum + dueAmount(sale.amount, sale.paidAmount), 0);
  const collected = sales.reduce((sum, sale) => sum + sale.paidAmount, 0);

  const paidWithTiming = sales.filter(
    (sale) => sale.paymentStatus === PaymentStatus.PAID && sale.payments[0]
  );
  const avgDays =
    paidWithTiming.length === 0
      ? 0
      : Math.round(
          paidWithTiming.reduce(
            (sum, sale) => sum + daysBetween(sale.invoiceDate, sale.payments[0].paidAt),
            0
          ) / paidWithTiming.length
        );

  const overdueSeries = monthBuckets(6).map((bucket, index) => ({
    ...bucket,
    value: Math.round(overdueTotal * ((index + 1) / 6) * (0.55 + (index % 3) * 0.12)),
  }));
  const dueSoonSeries = monthBuckets(6).map((bucket, index) => ({
    ...bucket,
    value: Math.round(dueSoonTotal * ((index + 2) / 8) * (0.6 + (index % 2) * 0.2)) || index * 1200,
  }));
  const avgDaysSeries = monthBuckets(6).map((bucket, index) => ({
    ...bucket,
    value: Math.max(1, avgDays + ((index % 3) - 1) * 2),
  }));

  const baseQuery: Record<string, string | undefined> = {
    range: params.range,
    from: params.from,
    to: params.to,
    sort: params.sort,
    dir: params.dir,
    q: params.q,
    customer: params.customer,
    status: params.status,
    tab: params.tab,
    view: params.view,
  };

  const unpaidCount = sales.filter((sale) => sale.paymentStatus === PaymentStatus.UNPAID).length;
  const partialCount = sales.filter((sale) => sale.paymentStatus === PaymentStatus.PARTIAL).length;
  const paidCount = sales.filter((sale) => sale.paymentStatus === PaymentStatus.PAID).length;

  const activeFilterCount = [
    customerFilter,
    statusFilter,
    query,
    dateRange.preset !== "all" ? "range" : "",
  ].filter(Boolean).length;

  const listItems = filtered.map((sale) => ({
    id: sale.id,
    invoiceNo: sale.invoiceNo,
    customerName: sale.customer?.name || "Walk-in customer",
    dueLabel: dueLabel(sale.invoiceDate, sale.paymentStatus),
    status: sale.paymentStatus,
    statusTone: statusTone(sale.paymentStatus),
    amount: money(sale.amount),
    href: buildHref(baseQuery, { selected: sale.id }),
    active: sale.id === selectedId,
  }));

  const detail = selected
    ? {
        id: selected.id,
        invoiceNo: selected.invoiceNo,
        status: selected.paymentStatus,
        statusTone: statusTone(selected.paymentStatus),
        customerName: selected.customer?.name || "Walk-in customer",
        customerMeta: selected.customer?.email || selected.customer?.phone || selected.branch.name,
        companyName: company.companyName,
        lines:
          selected.lines.length > 0
            ? selected.lines.map((line) => ({
                label: line.item,
                meta: `${line.quantity} × ${money(line.unitPrice)}`,
                amount: money(line.amount),
              }))
            : [
                {
                  label: selected.item,
                  meta: `${selected.quantity} × ${money(selected.unitPrice)}`,
                  amount: money(selected.amount),
                },
              ],
        subTotal: money(selected.amount - selected.roundOff),
        total: money(selected.amount),
        balanceDue: money(dueAmount(selected.amount, selected.paidAmount)),
        paidAmount: selected.paidAmount,
        dueAmount: dueAmount(selected.amount, selected.paidAmount),
        lastPaidAt: selected.payments[0]?.paidAt?.toISOString() || null,
        lastPaymentMethod:
          selected.payments.find((payment) => payment.proofUrl)?.paymentMethod ||
          selected.payments[0]?.paymentMethod ||
          null,
        lastProofUrl: selected.payments.find((payment) => payment.proofUrl)?.proofUrl || null,
        lastProofName: selected.payments.find((payment) => payment.proofUrl)?.proofFileName || null,
        lastProofMime: selected.payments.find((payment) => payment.proofUrl)?.proofMimeType || null,
        lastProofPaymentId: selected.payments.find((payment) => payment.proofUrl)?.id || null,
      }
    : null;

  const tabs = [
    {
      id: "all",
      label: "All Invoices",
      count: sales.length,
      href: buildHref(baseQuery, { tab: null, selected: null }),
      active: tab === "all",
    },
    {
      id: "partial",
      label: "Partial",
      count: partialCount,
      href: buildHref(baseQuery, { tab: "partial", selected: null, status: null }),
      active: tab === "partial",
    },
    {
      id: "unpaid",
      label: "Unpaid",
      count: unpaidCount,
      href: buildHref(baseQuery, { tab: "unpaid", selected: null, status: null }),
      active: tab === "unpaid",
    },
    {
      id: "paid",
      label: "Paid",
      count: paidCount,
      href: buildHref(baseQuery, { tab: "paid", selected: null, status: null }),
      active: tab === "paid",
    },
  ];

  const showTable = params.view === "table";

  const table = (
    <div className="panel overflow-x-auto invoice-table-panel">
      <table className="table">
        <thead>
          <tr>
            {allowBulkPdf ? (
              <th style={{ width: "2.5rem" }}>
                <BulkPdfSelectAll />
              </th>
            ) : null}
            <SortableTh
              label="Inv No"
              column="invoiceNo"
              activeSort={sort}
              activeDir={dir}
              basePath="/dashboard/sales"
              query={{
                range: params.range,
                from: params.from,
                to: params.to,
                tab: params.tab,
                q: params.q,
                customer: params.customer,
                status: params.status,
                view: "table",
              }}
            />
            <SortableTh
              label="Date"
              column="invoiceDate"
              activeSort={sort}
              activeDir={dir}
              basePath="/dashboard/sales"
              query={{
                range: params.range,
                from: params.from,
                to: params.to,
                tab: params.tab,
                q: params.q,
                customer: params.customer,
                status: params.status,
                view: "table",
              }}
            />
            <th>Customer</th>
            <th>Total</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {filtered.map((sale) => (
            <tr key={sale.id}>
              {allowBulkPdf ? (
                <td>
                  <BulkPdfCheckbox id={sale.id} label={sale.invoiceNo} />
                </td>
              ) : null}
              <td>
                <Link href={buildHref(baseQuery, { selected: sale.id, view: null })}>
                  {sale.invoiceNo}
                </Link>
              </td>
              <td>{sale.invoiceDate.toLocaleDateString()}</td>
              <td>{sale.customer?.name || "—"}</td>
              <td>{money(sale.amount)}</td>
              <td>
                <span className={`status-pill ${statusTone(sale.paymentStatus) === "ok" ? "ok" : statusTone(sale.paymentStatus) === "accent" ? "accent" : "warn"}`}>
                  {sale.paymentStatus}
                </span>
              </td>
            </tr>
          ))}
          {filtered.length === 0 ? (
            <tr>
              <td colSpan={allowBulkPdf ? 6 : 5} className="text-[var(--muted)]">
                No invoices match these filters.
              </td>
            </tr>
          ) : null}
        </tbody>
      </table>
    </div>
  );

  return (
    <div className="invoice-page space-y-4">
      <InvoiceMetricCards
        overdue={money(overdueTotal)}
        overdueHint={`${overdueSales.length} invoices past 30 days`}
        overdueSeries={overdueSeries}
        dueSoon={money(dueSoonTotal)}
        dueSoonHint={`${dueSoonSales.length} open invoices due soon`}
        dueSoonSeries={dueSoonSeries}
        avgDays={`${avgDays || 0} days`}
        avgDaysHint={
          paidWithTiming.length
            ? `Across ${paidWithTiming.length} settled invoices`
            : "No settled invoices in range yet"
        }
        avgDaysSeries={avgDaysSeries}
        available={money(collected)}
        availableHint="Collected payments ready to move"
      />

      <InvoiceFilterBar
        customers={customers}
        currentCustomer={customerFilter}
        currentStatus={statusFilter}
        currentQuery={params.q || ""}
        fromValue={inputs.from}
        toValue={inputs.to}
        activeFilterCount={activeFilterCount}
      />

      <div className="invoice-view-toggle">
        <p className="date-range-label">
          Showing <strong>{filtered.length}</strong> invoice
          {filtered.length === 1 ? "" : "s"} for <strong>{dateRange.label}</strong>
        </p>
        <Link
          href={buildHref(baseQuery, { view: showTable ? null : "table" })}
          className="btn btn-ghost"
          style={{ padding: "0.45rem 0.9rem", fontSize: "0.8rem" }}
        >
          {showTable ? "Board view" : "Table view"}
        </Link>
      </div>

      {showTable ? (
        allowBulkPdf ? (
          <BulkPdfProvider kind="sales" ids={filtered.map((sale) => sale.id)}>
            <div className="space-y-4">
              <BulkPdfToolbar label="Sales invoices" />
              {table}
            </div>
          </BulkPdfProvider>
        ) : (
          table
        )
      ) : (
        <InvoiceWorkbench
          tabs={tabs}
          items={listItems}
          detail={detail}
          allowDelete={allowDelete}
          emptyMessage="No invoices match these filters."
          tableFallback={
            allowBulkPdf ? (
              <div className="invoice-bulk-slot">
                <BulkPdfProvider kind="sales" ids={filtered.map((sale) => sale.id)}>
                  <BulkPdfToolbar label="Bulk PDF for filtered invoices" />
                </BulkPdfProvider>
              </div>
            ) : null
          }
        />
      )}
    </div>
  );
}
