import { Body, Controller, Get, Param, Patch, Post, Query } from "@nestjs/common";
import { ApiBearerAuth, ApiQuery, ApiTags } from "@nestjs/swagger";
import { CurrentUser, Require } from "../auth/decorators.js";
import type { Principal } from "../auth/principal.js";
import * as dto from "./finance.dto.js";
import { FinanceService } from "./finance.service.js";

/** There is deliberately no way to delete a financial record. */
@ApiTags("finance")
@ApiBearerAuth()
@Controller()
export class FinanceController {
  constructor(private readonly finance: FinanceService) {}

  @Require("finance")
  @ApiQuery({
    name: "range",
    enum: [
      "This month",
      "Last month",
      "This year",
      "Last 7 days",
      "Last 14 days",
      "Last 30 days",
      "Last 90 days",
      "All time",
    ],
  })
  @Get("finance/summary")
  summary(@Query("range") range = "This month") {
    return this.finance.summary(range);
  }

  @Require("finance", "create")
  @Post("invoices")
  createInvoice(@CurrentUser() user: Principal, @Body() body: dto.InvoiceDto) {
    return this.finance.createInvoice(body, user);
  }

  @Require("finance", "update")
  @Patch("invoices/:id")
  editInvoice(
    @CurrentUser() user: Principal,
    @Param("id") id: string,
    @Body() body: dto.InvoicePatch,
  ) {
    return this.finance.editInvoice(id, body, user);
  }

  @Require("finance", "update")
  @Post("invoices/:id/issue")
  issue(@CurrentUser() user: Principal, @Param("id") id: string) {
    return this.finance.issueInvoice(id, user);
  }

  @Require("finance", "update")
  @Post("invoices/:id/void")
  voidInvoice(
    @CurrentUser() user: Principal,
    @Param("id") id: string,
    @Body() body: dto.ReasonDto,
  ) {
    return this.finance.voidInvoice(id, body.reason, user);
  }

  @Require("finance", "create")
  @Post("payments")
  pay(@CurrentUser() user: Principal, @Body() body: dto.PaymentDto) {
    return this.finance.recordPayment(body, user);
  }

  @Require("finance", "update")
  @Post("payments/:id/confirm")
  confirm(@CurrentUser() user: Principal, @Param("id") id: string) {
    return this.finance.settle(id, "Completed", user);
  }

  @Require("finance", "update")
  @Post("payments/:id/fail")
  fail(@CurrentUser() user: Principal, @Param("id") id: string) {
    return this.finance.settle(id, "Failed", user);
  }

  @Require("finance", "create")
  @Post("payments/:id/refund")
  refund(
    @CurrentUser() user: Principal,
    @Param("id") id: string,
    @Body() body: dto.RefundDto,
  ) {
    return this.finance.refund(id, body, user);
  }

  @Require("finance", "create")
  @Post("payments/:id/reverse")
  reverse(
    @CurrentUser() user: Principal,
    @Param("id") id: string,
    @Body() body: dto.ReasonDto,
  ) {
    return this.finance.reverse(id, body.reason, user);
  }

  @Require("finance", "create")
  @Post("expenses")
  submit(@CurrentUser() user: Principal, @Body() body: dto.ExpenseDto) {
    return this.finance.submitExpense(body, user);
  }

  @Require("finance", "update")
  @Patch("expenses/:id")
  editExpense(
    @CurrentUser() user: Principal,
    @Param("id") id: string,
    @Body() body: dto.ExpensePatch,
  ) {
    return this.finance.editExpense(id, body, user);
  }

  @Require("finance", "update")
  @Post("expenses/:id/approve")
  approve(
    @CurrentUser() user: Principal,
    @Param("id") id: string,
    @Body() body: dto.DecisionDto,
  ) {
    return this.finance.decideExpense(id, "Approved", body.reason, user);
  }

  @Require("finance", "update")
  @Post("expenses/:id/reject")
  reject(
    @CurrentUser() user: Principal,
    @Param("id") id: string,
    @Body() body: dto.DecisionDto,
  ) {
    return this.finance.decideExpense(id, "Rejected", body.reason, user);
  }

  @Require("finance", "create")
  @Post("statement-lines")
  line(@CurrentUser() user: Principal, @Body() body: dto.StatementDto) {
    return this.finance.addStatementLine(body, user);
  }

  @Require("finance", "update")
  @Post("statement-lines/:id/match")
  match(
    @CurrentUser() user: Principal,
    @Param("id") id: string,
    @Body() body: dto.MatchDto,
  ) {
    return this.finance.matchLine(id, body.paymentId, user);
  }
}
