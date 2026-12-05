/** Reading financial records. Changes go through the finance controller. */
import { and, eq, inArray, lt, sql } from "drizzle-orm";
import {
  expenses,
  invoices,
  payments,
  statementLines,
} from "../database/schema.js";
import { without } from "../resources/helpers.js";
import type { ResourceDefinition, Row } from "../resources/types.js";

const open = ["Issued", "Partly paid"];

/** "Overdue" is worked out from the due date, so it is never out of date. */
export const presentInvoice = (row: Row) => ({
  ...without(row, "currency", "createdBy"),
  number: row.number ?? "",
  total: { amount: row.total, currency: row.currency },
  status:
    open.includes(row.status) && row.dueAt < new Date().toISOString()
      ? "Overdue"
      : row.status,
});

export const presentMoney = (row: Row) => ({
  ...without(row, "currency", "createdBy"),
  amount: { amount: row.amount, currency: row.currency },
});

export const invoiceResource: ResourceDefinition = {
  path: "invoices",
  table: invoices,
  module: "finance",
  search: ["number", "description"],
  sort: ["dueAt", "desc"],
  filters: {
    status(value) {
      const past = lt(invoices.dueAt, new Date().toISOString());
      if (value === "Overdue") return and(inArray(invoices.status, open), past);
      if (open.includes(value))
        return and(eq(invoices.status, value), sql`not (${past})`);
      return undefined;
    },
  },
  present: (rows) => rows.map(presentInvoice),
};

export const paymentResource: ResourceDefinition = {
  path: "payments",
  table: payments,
  module: "finance",
  search: ["reference", "receiptNo", "method"],
  sort: ["at", "desc"],
  present: (rows) => rows.map(presentMoney),
};

export const expenseResource: ResourceDefinition = {
  path: "expenses",
  table: expenses,
  module: "finance",
  search: ["vendor", "purpose", "category"],
  sort: ["at", "desc"],
  present: (rows) => rows.map(presentMoney),
};

export const statementResource: ResourceDefinition = {
  path: "statement-lines",
  table: statementLines,
  module: "finance",
  search: ["line"],
  sort: ["at", "desc"],
  present: (rows) => rows.map(presentMoney),
};

export const financeResources = [
  invoiceResource,
  paymentResource,
  expenseResource,
  statementResource,
];
