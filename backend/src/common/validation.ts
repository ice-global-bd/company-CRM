/** Short validator and Swagger decorators, so request classes stay readable. */
import { applyDecorators, ValidationPipe } from "@nestjs/common";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Transform } from "class-transformer";
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsISO8601,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from "class-validator";

type Rule = PropertyDecorator;

const required = (...rules: Rule[]) => applyDecorators(ApiProperty(), ...rules);
const optional = (...rules: Rule[]) =>
  applyDecorators(ApiPropertyOptional(), IsOptional(), ...rules);

const trim = () =>
  Transform(({ value }) => (typeof value === "string" ? value.trim() : value));

const textRules = (max: number) => [
  trim(),
  IsString(),
  MinLength(1),
  MaxLength(max),
];

export const Text = (max = 200) => required(...textRules(max));
export const OptText = (max = 200) =>
  optional(trim(), IsString(), MaxLength(max));
export const Choice = (values: readonly string[]) =>
  required(IsIn([...values]));
export const OptChoice = (values: readonly string[]) =>
  optional(IsIn([...values]));
export const Time = () => required(IsISO8601({ strict: true }));
export const OptTime = () => optional(IsISO8601({ strict: true }));
export const OptBool = () => optional(IsBoolean());
export const Whole = (min: number, max: number) =>
  required(IsInt(), Min(min), Max(max));
export const OptWhole = (min: number, max: number) =>
  optional(IsInt(), Min(min), Max(max));
export const Sum = (min = 0) =>
  required(IsNumber({ maxDecimalPlaces: 2 }), Min(min), Max(999_999_999_999));
export const OptSum = () =>
  optional(IsNumber({ maxDecimalPlaces: 2 }), Min(0), Max(999_999_999_999));
export const OptObject = () => optional(IsObject());
export const OptList = (max = 200) => optional(IsArray(), ArrayMaxSize(max));
export const OptStrings = (max = 100) =>
  optional(IsArray(), ArrayMaxSize(max), IsString({ each: true }));

/** Unknown properties are refused, so server-managed fields cannot be set. */
export const validation = (expectedType?: new () => object) =>
  new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    expectedType,
  });
