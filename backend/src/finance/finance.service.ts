/**
 * Money rules: posted records are never removed or rewritten; mistakes are
 * answered by a void, refund or reversal that carries a reason; nobody approves
 * their own expense.
 */
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { and, eq, sql } from "drizzle-orm";
import { AuditService } from "../audit/audit.service.js";
import type { Principal } from "../auth/principal.js";
import { ENV, Env } from "../config/env.js";
import { DB, Db, Tx } from "../database/db.js";
import {
  cases,
  counters,
  expenses,
  invoices,
  payments,
  statementLines,
} from "../database/schema.js";
import { findLead, logActivity } from "../resources/helpers.js";
import { compact } from "../resources/resource.service.js";
import type {
  ExpenseDto,
  ExpensePatch,
  InvoiceDto,
  InvoicePatch,
  PaymentDto,
  RefundDto,
  StatementDto,
} from "./finance.dto.js";
import { presentInvoice, presentMoney } from "./finance.resources.js";

const cents = (value: number) => Math.round(value * 100);
const now = () => new Date().toISOString();

type InvoiceRow = typeof invoices.$inferSelect;
type PaymentRow = typeof payments.$inferSelect;

const invoiceOut = (row: InvoiceRow) => compact(presentInvoice(row));
const moneyOut = (row: object) => compact(presentMoney(row));

@Injectable()
export class FinanceService {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(ENV) private readonly env: Env,
    private readonly audit: AuditService,
  ) {}

  private log(
    db: Tx,
    user: Principal,
    action: string,
    object: string,
    details: { before?: unknown; after?: unknown; reason?: string } = {},
  ) {
    return this.audit.record(db, {
      actor: user.name,
      action,
      object,
      module: "finance",
      sensitive: true,
      ...details,
    });
  }

  private async next(db: Tx, name: string, prefix: string) {
    const year = new Date().getUTCFullYear();
    const [row] = await db
      .insert(counters)
      .values({ name: `${name}-${year}`, value: 1 })
      .onConflictDoUpdate({
        target: counters.name,
        set: { value: sql`${counters.value} + 1` },
      })
      .returning();
    return `${prefix}-${year}-${String(row!.value).padStart(4, "0")}`;
  }

  /** Locks the row until the transaction ends, so two people cannot post at once. */
  private async lockInvoice(db: Tx, id: string) {
    const [row] = await db
      .select()
      .from(invoices)
      .where(eq(invoices.id, id))
      .for("update");
    if (!row) throw new NotFoundException("Invoice not found.");
    return row;
  }

  private async lockPayment(db: Tx, id: string) {
    const [found] = await db.select().from(payments).where(eq(payments.id, id));
    if (!found) throw new NotFoundException("Payment not found.");
    const invoice = await this.lockInvoice(db, found.invoiceId);
    const [payment] = await db
      .select()
      .from(payments)
      .where(eq(payments.id, id));
    return { payment: payment!, invoice };
  }

  private async checkTarget(db: Tx, leadId: string, caseId?: string | null) {
    await findLead(db, leadId);
    if (!caseId) return;
    const [item] = await db.select().from(cases).where(eq(cases.id, caseId));
    if (item?.leadId !== leadId)
      throw new BadRequestException("The case belongs to someone else.");
  }

  createInvoice(input: InvoiceDto, user: Principal) {
    return this.db.transaction(async (db) => {
      await this.checkTarget(db, input.leadId, input.caseId);
      const { total, ...rest } = input;
      const [row] = await db
        .insert(invoices)
        .values({
          ...rest,
          total: total.amount,
          currency: total.currency,
          createdBy: user.id,
        })
        .returning();
      await this.log(db, user, "Drafted an invoice", `invoices/${row!.id}`, {
        after: input,
      });
      return invoiceOut(row!);
    });
  }

  editInvoice(id: string, input: InvoicePatch, user: Principal) {
    return this.db.transaction(async (db) => {
      const current = await this.lockInvoice(db, id);
      if (current.status !== "Draft")
        throw new ConflictException(
          "An issued invoice cannot be edited. Void it and raise a new one.",
        );
      await this.checkTarget(
        db,
        input.leadId ?? current.leadId,
        input.caseId ?? current.caseId,
      );
      const { total, ...rest } = input;
      const [row] = await db
        .update(invoices)
        .set({
          ...rest,
          total: total?.amount ?? current.total,
          currency: total?.currency ?? current.currency,
        })
        .where(eq(invoices.id, id))
        .returning();
      await this.log(db, user, "Changed a draft invoice", `invoices/${id}`, {
        before: current,
        after: input,
      });
      return invoiceOut(row!);
    });
  }

  issueInvoice(id: string, user: Principal) {
    return this.db.transaction(async (db) => {
      const current = await this.lockInvoice(db, id);
      if (current.status !== "Draft")
        throw new ConflictException("Only a draft can be issued.");
      const number = await this.next(db, "invoice", "INV");
      const [row] = await db
        .update(invoices)
        .set({ status: "Issued", number, issuedAt: now() })
        .where(eq(invoices.id, id))
        .returning();
      await this.log(db, user, "Issued an invoice", `invoices/${id}`, {
        after: number,
      });
      await logActivity(
        { db, user, now: now() },
        row!.leadId,
        "counselling",
        `Invoice ${number} issued`,
        row!.caseId,
      );
      return invoiceOut(row!);
    });
  }

  voidInvoice(id: string, reason: string, user: Principal) {
    return this.db.transaction(async (db) => {
      const current = await this.lockInvoice(db, id);
      if (current.status === "Voided")
        throw new ConflictException("The invoice is already void.");
      const pending = await db
        .select()
        .from(payments)
        .where(and(eq(payments.invoiceId, id), eq(payments.status, "Pending")));
      if (current.paid > 0 || pending.length)
        throw new ConflictException(
          "Refund, reverse or fail the payments before voiding.",
        );
      const [row] = await db
        .update(invoices)
        .set({ status: "Voided", voidReason: reason })
        .where(eq(invoices.id, id))
        .returning();
      await this.log(db, user, "Voided an invoice", `invoices/${id}`, {
        before: current.status,
        after: "Voided",
        reason,
      });
      return invoiceOut(row!);
    });
  }

  /** The invoice balance is always recalculated from its payment records. */
  private async rebalance(db: Tx, invoice: InvoiceRow) {
    const rows = await db
      .select()
      .from(payments)
      .where(
        and(
          eq(payments.invoiceId, invoice.id),
          eq(payments.status, "Completed"),
        ),
      );
    const paid = rows.reduce(
      (sum, p) =>
        sum +
        (p.kind === "Payment"
          ? cents(p.amount)
          : p.kind === "Refund"
            ? -cents(p.amount)
            : 0),
      0,
    );
    const status =
      paid <= 0
        ? "Issued"
        : paid < cents(invoice.total)
          ? "Partly paid"
          : "Completed";
    await db
      .update(invoices)
      .set({ paid: paid / 100, status })
      .where(eq(invoices.id, invoice.id));
    return paid;
  }

  /** Completed payments plus those still pending must not exceed the total. */
  private async assertRoom(db: Tx, invoice: InvoiceRow, amount: number) {
    const pending = await db
      .select()
      .from(payments)
      .where(
        and(
          eq(payments.invoiceId, invoice.id),
          eq(payments.status, "Pending"),
        ),
      );
    const committed =
      cents(invoice.paid) +
      pending.reduce((sum, p) => sum + cents(p.amount), 0);
    if (committed + cents(amount) > cents(invoice.total))
      throw new BadRequestException("This is more than is still owed.");
  }

  recordPayment(input: PaymentDto, user: Principal) {
    return this.db.transaction(async (db) => {
      const invoice = await this.lockInvoice(db, input.invoiceId);
      if (["Draft", "Voided"].includes(invoice.status))
        throw new ConflictException("Payments need an issued invoice.");
      if (input.amount.currency !== invoice.currency)
        throw new BadRequestException("The currency differs from the invoice.");
      await this.assertRoom(db, invoice, input.amount.amount);
      const status = input.status ?? "Completed";
      const [row] = await db
        .insert(payments)
        .values({
          invoiceId: invoice.id,
          at: input.at,
          method: input.method,
          reference: input.reference,
          amount: input.amount.amount,
          currency: input.amount.currency,
          fee: input.fee ?? 0,
          kind: "Payment",
          status,
          receiptNo:
            status === "Completed"
              ? await this.next(db, "receipt", "RCT")
              : null,
          createdBy: user.id,
        })
        .returning();
      await this.rebalance(db, invoice);
      await this.log(db, user, "Recorded a payment", `payments/${row!.id}`, {
        after: input,
      });
      return moneyOut(row!);
    });
  }

  settle(id: string, status: "Completed" | "Failed", user: Principal) {
    return this.db.transaction(async (db) => {
      const { payment, invoice } = await this.lockPayment(db, id);
      if (payment.status !== "Pending")
        throw new ConflictException("Only a pending payment can be settled.");
      const [row] = await db
        .update(payments)
        .set({
          status,
          receiptNo:
            status === "Completed"
              ? await this.next(db, "receipt", "RCT")
              : null,
        })
        .where(eq(payments.id, id))
        .returning();
      await this.rebalance(db, invoice);
      await this.log(db, user, `Marked a payment ${status}`, `payments/${id}`, {
        before: "Pending",
        after: status,
      });
      return moneyOut(row!);
    });
  }

  private async refunded(db: Tx, paymentId: string) {
    const rows = await db
      .select()
      .from(payments)
      .where(
        and(eq(payments.originalId, paymentId), eq(payments.kind, "Refund")),
      );
    return rows.reduce((sum, p) => sum + cents(p.amount), 0);
  }

  private assertCompletedPayment(payment: PaymentRow) {
    if (payment.kind !== "Payment" || payment.status !== "Completed")
      throw new ConflictException("This applies to completed payments only.");
  }

  refund(id: string, input: RefundDto, user: Principal) {
    return this.db.transaction(async (db) => {
      const { payment, invoice } = await this.lockPayment(db, id);
      this.assertCompletedPayment(payment);
      const left = cents(payment.amount) - (await this.refunded(db, id));
      if (cents(input.amount) > left)
        throw new BadRequestException("This is more than can be refunded.");
      const [row] = await db
        .insert(payments)
        .values({
          invoiceId: invoice.id,
          method: input.method,
          reference: input.reference,
          amount: input.amount,
          currency: payment.currency,
          kind: "Refund",
          status: "Completed",
          reason: input.reason,
          originalId: id,
          createdBy: user.id,
        })
        .returning();
      await this.rebalance(db, invoice);
      await this.log(db, user, "Refunded a payment", `payments/${id}`, {
        after: input.amount,
        reason: input.reason,
      });
      return moneyOut(row!);
    });
  }

  reverse(id: string, reason: string, user: Principal) {
    return this.db.transaction(async (db) => {
      const { payment, invoice } = await this.lockPayment(db, id);
      this.assertCompletedPayment(payment);
      if (await this.refunded(db, id))
        throw new ConflictException("A refunded payment cannot be reversed.");
      await db
        .update(payments)
        .set({ status: "Reversed" })
        .where(eq(payments.id, id));
      const [row] = await db
        .insert(payments)
        .values({
          invoiceId: invoice.id,
          method: payment.method,
          reference: payment.reference,
          amount: payment.amount,
          currency: payment.currency,
          kind: "Reversal",
          status: "Completed",
          reason,
          originalId: id,
          createdBy: user.id,
        })
        .returning();
      await this.rebalance(db, invoice);
      await this.log(db, user, "Reversed a payment", `payments/${id}`, {
        before: "Completed",
        after: "Reversed",
        reason,
      });
      return moneyOut(row!);
    });
  }

  submitExpense(input: ExpenseDto, user: Principal) {
    return this.db.transaction(async (db) => {
      const { amount, ...rest } = input;
      const [row] = await db
        .insert(expenses)
        .values({
          ...rest,
          amount: amount.amount,
          currency: amount.currency,
          submitterId: user.id,
        })
        .returning();
      await this.log(db, user, "Submitted an expense", `expenses/${row!.id}`, {
        after: input,
      });
      return moneyOut(row!);
    });
  }

  private async lockExpense(db: Tx, id: string) {
    const [row] = await db
      .select()
      .from(expenses)
      .where(eq(expenses.id, id))
      .for("update");
    if (!row) throw new NotFoundException("Expense not found.");
    if (row.status !== "Submitted")
      throw new ConflictException("This expense has already been decided.");
    return row;
  }

  editExpense(id: string, input: ExpensePatch, user: Principal) {
    return this.db.transaction(async (db) => {
      const current = await this.lockExpense(db, id);
      if (current.submitterId !== user.id)
        throw new ForbiddenException("Only the submitter may change it.");
      const { amount, ...rest } = input;
      const [row] = await db
        .update(expenses)
        .set({
          ...rest,
          amount: amount?.amount ?? current.amount,
          currency: amount?.currency ?? current.currency,
        })
        .where(eq(expenses.id, id))
        .returning();
      await this.log(db, user, "Changed an expense", `expenses/${id}`, {
        before: current,
        after: input,
      });
      return moneyOut(row!);
    });
  }

  decideExpense(
    id: string,
    status: "Approved" | "Rejected",
    reason: string | undefined,
    user: Principal,
  ) {
    return this.db.transaction(async (db) => {
      const current = await this.lockExpense(db, id);
      if (current.submitterId === user.id)
        throw new ForbiddenException("You cannot decide your own expense.");
      if (status === "Rejected" && !reason)
        throw new BadRequestException("A reason is needed to reject.");
      const [row] = await db
        .update(expenses)
        .set({ status, reason, approverId: user.id })
        .where(eq(expenses.id, id))
        .returning();
      await this.log(db, user, `${status} an expense`, `expenses/${id}`, {
        before: "Submitted",
        after: status,
        reason,
      });
      return moneyOut(row!);
    });
  }

  addStatementLine(input: StatementDto, user: Principal) {
    return this.db.transaction(async (db) => {
      const [row] = await db
        .insert(statementLines)
        .values({
          at: input.at,
          line: input.line,
          amount: input.amount.amount,
          currency: input.amount.currency,
        })
        .returning();
      await this.log(
        db,
        user,
        "Added a statement line",
        `statement-lines/${row!.id}`,
        { after: input },
      );
      return moneyOut(row!);
    });
  }

  matchLine(id: string, paymentId: string, user: Principal) {
    return this.db.transaction(async (db) => {
      const [line] = await db
        .select()
        .from(statementLines)
        .where(eq(statementLines.id, id))
        .for("update");
      if (!line) throw new NotFoundException("Statement line not found.");
      if (line.matched)
        throw new ConflictException("This line is already matched.");
      const { payment } = await this.lockPayment(db, paymentId);
      if (payment.reconciled || payment.status !== "Completed")
        throw new ConflictException("That payment cannot be matched.");
      if (payment.currency !== line.currency)
        throw new BadRequestException("The currencies differ.");
      const difference = (cents(line.amount) - cents(payment.amount)) / 100;
      const state = difference ? "Difference" : "Matched";
      const [row] = await db
        .update(statementLines)
        .set({
          matched: paymentId,
          state,
          difference: difference
            ? { amount: difference, currency: line.currency }
            : null,
        })
        .where(eq(statementLines.id, id))
        .returning();
      if (!difference)
        await db
          .update(payments)
          .set({ reconciled: true })
          .where(eq(payments.id, paymentId));
      await this.log(db, user, "Matched a statement line", `statement-lines/${id}`, {
        after: { paymentId, state },
      });
      return moneyOut(row!);
    });
  }

  /**
   * Totals in the base currency. Periods follow Asia/Dhaka. There is no rule for
   * forecasting yet, so the forecast is left empty rather than invented.
   */
  async summary(range: string) {
    const offset = 6 * 3_600_000;
    const local = new Date(Date.now() + offset);
    const year = local.getUTCFullYear();
    const month = local.getUTCMonth();
    const day = 86_400_000;
    const tomorrow = Date.UTC(year, month, local.getUTCDate() + 1);
    const periods: Record<string, [number, number]> = {
      "This month": [Date.UTC(year, month, 1), Date.UTC(year, month + 1, 1)],
      "Last month": [Date.UTC(year, month - 1, 1), Date.UTC(year, month, 1)],
      "This year": [Date.UTC(year, 0, 1), Date.UTC(year + 1, 0, 1)],
      "Last 7 days": [tomorrow - 7 * day, tomorrow],
      "Last 14 days": [tomorrow - 14 * day, tomorrow],
      "Last 30 days": [tomorrow - 30 * day, tomorrow],
      "Last 90 days": [tomorrow - 90 * day, tomorrow],
      "All time": [0, tomorrow],
    };
    const period = periods[range];
    if (!period) throw new BadRequestException("Unknown date range.");
    const [from, to] = period;
    // Months for a year, weeks for shorter periods, calendar years for all time.
    const step =
      range === "All time" ? "year" : to - from > 100 * day ? "month" : "week";
    const first = new Date(from);
    /** The bucket of a moment inside the period, or undefined outside it. */
    const bucket = (at: string) => {
      const time = Date.parse(at) + offset;
      if (time < from || time >= to) return undefined;
      const date = new Date(time);
      if (step === "year") return date.getUTCFullYear() - (year - 4);
      if (step === "month") return date.getUTCMonth() - first.getUTCMonth();
      return Math.floor((time - from) / (7 * day));
    };
    const labels =
      step === "year"
        ? Array.from({ length: 5 }, (_, i) => String(year - 4 + i))
        : step === "month"
          ? "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ")
          : Array.from(
              { length: Math.ceil((to - from) / (7 * day)) },
              (_, i) => `Week ${i + 1}`,
            );
    const movement = labels.map((label) => ({
      label,
      received: 0,
      expenses: 0,
    }));
    const base = this.env.baseCurrency;
    const others = new Set<string>();
    const mine = <T extends { currency: string }>(rows: T[]) =>
      rows.filter((row) => {
        if (row.currency === base) return true;
        others.add(row.currency);
        return false;
      });
    const sums = { received: 0, refunds: 0, fees: 0, expenses: 0 };
    for (const p of mine(await this.db.select().from(payments))) {
      const slot = bucket(p.at);
      if (slot === undefined || p.status !== "Completed") continue;
      if (p.kind === "Payment") {
        sums.received += cents(p.amount);
        sums.fees += cents(p.fee);
        if (movement[slot]) movement[slot].received += p.amount;
      } else if (p.kind === "Refund") sums.refunds += cents(p.amount);
    }
    for (const e of mine(await this.db.select().from(expenses))) {
      const slot = bucket(e.at);
      if (slot === undefined || e.status !== "Approved") continue;
      sums.expenses += cents(e.amount);
      if (movement[slot]) movement[slot].expenses += e.amount;
    }
    const outstanding = mine(await this.db.select().from(invoices))
      .filter((i) => ["Issued", "Partly paid"].includes(i.status))
      .reduce((sum, i) => sum + cents(i.total) - cents(i.paid), 0);
    const money = (value: number) => ({ amount: value / 100, currency: base });
    return {
      received: money(sums.received),
      outstanding: money(outstanding),
      expenses: money(sums.expenses),
      refunds: money(sums.refunds),
      fees: money(sums.fees),
      net: money(sums.received - sums.refunds - sums.expenses),
      forecast: null,
      movement,
      excludedCurrencies: [...others],
    };
  }
}
