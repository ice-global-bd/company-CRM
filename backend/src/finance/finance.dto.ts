import { ApiProperty, ApiPropertyOptional, PartialType } from "@nestjs/swagger";
import { Type } from "class-transformer";
import { IsObject, IsOptional, Matches, ValidateNested } from "class-validator";
import {
  OptChoice,
  OptSum,
  OptText,
  OptTime,
  Sum,
  Text,
  Time,
} from "../common/validation.js";

export class MoneyDto {
  @Sum(0.01) amount!: number;
  @ApiProperty({ example: "BDT" }) @Matches(/^[A-Z]{3}$/) currency!: string;
}

const Money = (): PropertyDecorator => (target, key) => {
  ApiProperty({ type: MoneyDto })(target, key);
  IsObject()(target, key);
  ValidateNested()(target, key);
  Type(() => MoneyDto)(target, key);
};

export class InvoiceDto {
  @Text(80) leadId!: string;
  @OptText(80) caseId?: string;
  @Time() dueAt!: string;
  @Money() total!: MoneyDto;
  @Text(2000) description!: string;
}
export class InvoicePatch extends PartialType(InvoiceDto) {}

export class ReasonDto {
  @Text(500) reason!: string;
}

export class PaymentDto {
  @Text(80) invoiceId!: string;
  @Text(40) method!: string;
  @Text(120) reference!: string;
  @Money() amount!: MoneyDto;
  @OptSum() fee?: number;
  @OptTime() at?: string;
  @OptChoice(["Pending", "Completed"]) status?: string;
}

export class RefundDto extends ReasonDto {
  @Sum(0.01) amount!: number;
  @Text(40) method!: string;
  @Text(120) reference!: string;
}

export class ExpenseDto {
  @OptTime() at?: string;
  @Text(80) category!: string;
  @Text() vendor!: string;
  @Text(2000) purpose!: string;
  @Money() amount!: MoneyDto;
  @OptText(500) evidence?: string;
}
export class ExpensePatch extends PartialType(ExpenseDto) {}

export class DecisionDto {
  @ApiPropertyOptional() @IsOptional() @Matches(/\S/) reason?: string;
}

export class StatementDto {
  @Time() at!: string;
  @Text(500) line!: string;
  @Money() amount!: MoneyDto;
}

export class MatchDto {
  @Text(80) paymentId!: string;
}
