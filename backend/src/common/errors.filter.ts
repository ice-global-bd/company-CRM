import {
  ArgumentsHost,
  BadRequestException,
  Catch,
  ConflictException,
  HttpException,
} from "@nestjs/common";
import { BaseExceptionFilter } from "@nestjs/core";

/** Turns database refusals into clear answers without exposing internals. */
@Catch()
export class ErrorsFilter extends BaseExceptionFilter {
  override catch(error: unknown, host: ArgumentsHost) {
    super.catch(
      error instanceof HttpException ? error : (translate(error) ?? error),
      host,
    );
  }
}

function translate(error: unknown) {
  const code =
    (error as { cause?: { code?: string } })?.cause?.code ??
    (error as { code?: string })?.code;
  if (code === "23505")
    return new ConflictException("That record already exists.");
  if (code === "23503")
    return new BadRequestException("A linked record does not exist.");
  if (code === "23502")
    return new BadRequestException("A required value is missing.");
  if (code?.startsWith("22"))
    return new BadRequestException("A value has the wrong format.");
  return undefined;
}
