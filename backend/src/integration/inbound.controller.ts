/**
 * The only doorway for the public website and its chatbot. Every write carries an
 * Idempotency-Key, answers contain no more than is needed, and no payload is logged.
 */
import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpException,
  Inject,
  NotFoundException,
  Param,
  Patch,
  Post,
  Put,
  Query,
} from "@nestjs/common";
import { ApiHeader, ApiProperty, ApiTags } from "@nestjs/swagger";
import { Type } from "class-transformer";
import {
  IsEmail,
  IsIn,
  IsISO8601,
  IsObject,
  IsOptional,
  ValidateNested,
} from "class-validator";
import { and, eq, gte, inArray, lt, notInArray, or, sql } from "drizzle-orm";
import { sha256 } from "../auth/crypto.js";
import { Public } from "../auth/decorators.js";
import {
  Choice,
  OptBool,
  OptChoice,
  OptText,
  Text,
  Time,
} from "../common/validation.js";
import { enquiryTypes, handoffPriorities } from "../config/lists.js";
import { DB, Db, Tx } from "../database/db.js";
import {
  activities,
  appointments,
  contacts,
  events,
  handoffs,
  idempotency,
  leads,
  notes,
  notifications,
  tasks,
  users,
} from "../database/schema.js";
import { ApiCaller, Client, Scope } from "./api-key.guard.js";
import { applyBooking, BookingDto } from "./bookings.js";

const websiteChannels = [
  "web_chat",
  "web_form",
  "whatsapp",
  "messenger",
] as const;

class ConsentDto {
  @ApiProperty() @IsIn(["Given", "Withdrawn", "Not recorded"]) status!: string;
  @OptText(40) noticeVersion?: string;
  @IsOptional() @IsISO8601({ strict: true }) at?: string;
  @OptBool() marketing?: boolean;
}

class Interest {
  @OptText() destination?: string;
  @OptText() level?: string;
  @OptText() intake?: string;
  @OptText() service?: string;
  @OptText() preferredHours?: string;
}

class NewLeadDto extends Interest {
  @Text() fullName!: string;
  @OptText(40) phone?: string;
  @ApiProperty({ required: false }) @IsOptional() @IsEmail() email?: string;
  @Choice(enquiryTypes) type!: string;
  @Choice(websiteChannels) source!: string;
  @OptText() campaign?: string;
  @ApiProperty({ type: ConsentDto })
  @IsObject()
  @ValidateNested()
  @Type(() => ConsentDto)
  consent!: ConsentDto;
}

class UpdateLeadDto extends Interest {
  @OptText(500) optOut?: string;
  @ApiProperty({ type: ConsentDto, required: false })
  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => ConsentDto)
  consent?: ConsentDto;
}

class SearchDto {
  @OptText(40) phone?: string;
  @ApiProperty({ required: false }) @IsOptional() @IsEmail() email?: string;
}
class TextDto {
  @Text(5000) text!: string;
}
class FollowUpDto {
  @Time() dueAt!: string;
  @Text() reason!: string;
  @OptText(40) method?: string;
}
class HandoffRequestDto {
  @OptText(80) leadId?: string;
  @Text() person!: string;
  @Choice(websiteChannels) channel!: string;
  @Text() reason!: string;
  @Choice(enquiryTypes) type!: string;
  @OptText() destination?: string;
  @OptChoice(handoffPriorities) priority?: string;
  @Text(5000) summary!: string;
  @OptText(2000) nextStep?: string;
}

const Idempotent = () =>
  ApiHeader({
    name: "Idempotency-Key",
    required: true,
    description: "A new value for each action; repeat it when retrying.",
  });

@ApiTags("website integration")
@Public()
@Controller("integration")
export class InboundController {
  constructor(@Inject(DB) private readonly db: Db) {}

  /** Applies a write once, however many times it is sent. */
  private async once(
    client: Client,
    operation: string,
    key: string | undefined,
    payload: unknown,
    source: string,
    work: (db: Tx) => Promise<{ leadId?: string | null; body: object }>,
  ) {
    if (!key || key.length < 8 || key.length > 100)
      throw new BadRequestException(
        "An Idempotency-Key header of 8 to 100 characters is required.",
      );
    const started = Date.now();
    const requestHash = sha256(`${operation}\n${JSON.stringify(payload)}`);
    const event = {
      apiClientId: client.id,
      operation,
      source,
      idempotencyRef: key,
    };
    try {
      return await this.db.transaction(async (db) => {
        const claimed = await db
          .insert(idempotency)
          .values({ apiClientId: client.id, key, requestHash })
          .onConflictDoNothing()
          .returning();
        if (!claimed.length) {
          const [saved] = await db
            .select()
            .from(idempotency)
            .where(
              and(
                eq(idempotency.apiClientId, client.id),
                eq(idempotency.key, key),
              ),
            );
          if (saved!.requestHash !== requestHash)
            throw new ConflictException(
              "This Idempotency-Key was used for a different request.",
            );
          await db
            .insert(events)
            .values({ ...event, result: "Duplicate ignored" });
          return saved!.response as object;
        }
        const done = await work(db);
        await db
          .update(idempotency)
          .set({ response: done.body })
          .where(
            and(
              eq(idempotency.apiClientId, client.id),
              eq(idempotency.key, key),
            ),
          );
        await db.insert(events).values({
          ...event,
          result: "Processed",
          leadId: done.leadId,
          durationMs: Date.now() - started,
        });
        return done.body;
      });
    } catch (error) {
      await this.db.insert(events).values({
        ...event,
        result: "Failed",
        durationMs: Date.now() - started,
        error:
          error instanceof HttpException ? error.message : "Unexpected error",
      });
      throw error;
    }
  }

  private async lead(db: Db | Tx, id: string) {
    const [row] = await db.select().from(leads).where(eq(leads.id, id));
    if (!row) throw new NotFoundException("Lead not found.");
    return row;
  }

  private async activity(db: Tx, leadId: string, client: Client, text: string) {
    const at = new Date().toISOString();
    await db
      .insert(activities)
      .values({ leadId, kind: "integration", text, actor: client.name, at });
    await db
      .update(leads)
      .set({ lastActivityAt: at })
      .where(eq(leads.id, leadId));
  }

  /** Alerts carry no names or details. */
  private async alert(db: Tx, title: string, href: string, owner?: string | null) {
    const recipients = await db
      .select({ id: users.id })
      .from(users)
      .where(
        and(
          eq(users.status, "Active"),
          owner ? eq(users.id, owner) : inArray(users.role, ["owner", "ops"]),
        ),
      );
    if (recipients.length)
      await db.insert(notifications).values(
        recipients.map((r) => ({
          userId: r.id,
          title,
          href,
          priority: "Immediate",
        })),
      );
  }

  @Scope("lead:create")
  @Idempotent()
  @Post("leads")
  createLead(
    @ApiCaller() client: Client,
    @Body() body: NewLeadDto,
    @Headers("idempotency-key") key?: string,
  ) {
    if (!body.phone && !body.email)
      throw new BadRequestException("A phone number or email is needed.");
    return this.once(client, "create lead", key, body, body.source, async (db) => {
      const { fullName, phone, email } = body;
      const [contact] = await db
        .insert(contacts)
        .values({ fullName, phone, email })
        .returning();
      const [lead] = await db
        .insert(leads)
        .values({
          ...body,
          consent: { ...body.consent },
          contactId: contact!.id,
          fromChatbot: true,
        })
        .returning();
      await this.activity(db, lead!.id, client, "Enquiry received");
      await this.alert(db, "New website enquiry", `/leads/${lead!.id}`);
      return {
        leadId: lead!.id,
        body: { leadId: lead!.id, stage: lead!.stageId },
      };
    });
  }

  @Scope("lead:search")
  @Post("leads/search")
  @HttpCode(200)
  async search(@Body() body: SearchDto) {
    const digits = (body.phone ?? "").replace(/\D/g, "").slice(-10);
    const matches = [
      digits.length >= 7
        ? sql`right(regexp_replace(coalesce(${leads.phone}, ''), '[^0-9]', '', 'g'), 10) = ${digits}`
        : undefined,
      body.email
        ? sql`lower(${leads.email}) = ${body.email.toLowerCase()}`
        : undefined,
    ].filter(Boolean);
    if (!matches.length)
      throw new BadRequestException("Give a full phone number or an email.");
    const rows = await this.db
      .select({ leadId: leads.id, type: leads.type, stage: leads.stageId })
      .from(leads)
      .where(or(...matches))
      .limit(5);
    return { matches: rows };
  }

  @Scope("lead:read")
  @Get("leads/:id")
  async read(@Param("id") id: string) {
    const row = await this.lead(this.db, id);
    return {
      leadId: row.id,
      type: row.type,
      stage: row.stageId,
      destination: row.destination,
      assigned: Boolean(row.ownerId),
    };
  }

  @Scope("lead:update")
  @Idempotent()
  @Patch("leads/:id")
  update(
    @ApiCaller() client: Client,
    @Param("id") id: string,
    @Body() body: UpdateLeadDto,
    @Headers("idempotency-key") key?: string,
  ) {
    return this.once(client, "update lead", key, { id, body }, "web_chat", async (db) => {
      const current = await this.lead(db, id);
      if (!current.fromChatbot || current.clientId)
        throw new ConflictException("This record is managed by staff.");
      const { consent, ...rest } = body;
      const patch = {
        ...Object.fromEntries(
          Object.entries(rest).filter(([, v]) => v !== undefined),
        ),
        ...(consent ? { consent: { ...consent } } : {}),
      };
      if (Object.keys(patch).length)
        await db.update(leads).set(patch).where(eq(leads.id, id));
      await this.activity(db, id, client, "Details updated by the website");
      return { leadId: id, body: { leadId: id } };
    });
  }

  private addNote(
    client: Client,
    operation: string,
    id: string,
    text: string,
    key: string | undefined,
  ) {
    return this.once(client, operation, key, { id, text }, "web_chat", async (db) => {
      await this.lead(db, id);
      await db.insert(notes).values({ leadId: id, author: client.name, text });
      await this.activity(db, id, client, operation === "add summary" ? "Chat summary added" : "Note added");
      return { leadId: id, body: { leadId: id } };
    });
  }

  @Scope("lead:summary")
  @Idempotent()
  @Post("leads/:id/summary")
  summary(
    @ApiCaller() client: Client,
    @Param("id") id: string,
    @Body() body: TextDto,
    @Headers("idempotency-key") key?: string,
  ) {
    return this.addNote(
      client,
      "add summary",
      id,
      `AI summary (not confirmed by staff): ${body.text}`,
      key,
    );
  }

  @Scope("lead:note")
  @Idempotent()
  @Post("leads/:id/notes")
  note(
    @ApiCaller() client: Client,
    @Param("id") id: string,
    @Body() body: TextDto,
    @Headers("idempotency-key") key?: string,
  ) {
    return this.addNote(client, "add note", id, body.text, key);
  }

  @Scope("followup:request")
  @Idempotent()
  @Post("leads/:id/follow-ups")
  followUp(
    @ApiCaller() client: Client,
    @Param("id") id: string,
    @Body() body: FollowUpDto,
    @Headers("idempotency-key") key?: string,
  ) {
    return this.once(client, "follow-up request", key, { id, body }, "web_chat", async (db) => {
      const lead = await this.lead(db, id);
      const [task] = await db
        .insert(tasks)
        .values({
          title: body.reason,
          kind: "follow_up",
          leadId: id,
          dueAt: body.dueAt,
          ownerId: lead.ownerId,
          method: body.method,
        })
        .returning();
      await this.activity(db, id, client, "Follow-up requested");
      await this.alert(db, "Follow-up requested", "/tasks", lead.ownerId);
      return { leadId: id, body: { taskId: task!.id } };
    });
  }

  @Scope("handoff:create")
  @Idempotent()
  @Post("handoffs")
  handoff(
    @ApiCaller() client: Client,
    @Body() body: HandoffRequestDto,
    @Headers("idempotency-key") key?: string,
  ) {
    return this.once(client, "handoff", key, body, body.channel, async (db) => {
      if (body.leadId) await this.lead(db, body.leadId);
      const [row] = await db.insert(handoffs).values(body).returning();
      if (body.leadId)
        await this.activity(db, body.leadId, client, "Asked for a person");
      await this.alert(db, "New handoff waiting", "/inbox/handoffs");
      return { leadId: body.leadId, body: { handoffId: row!.id, status: "New" } };
    });
  }

  /** A website consultation booking: sent when it is made and after every change. */
  @Scope("booking:write")
  @Idempotent()
  @Put("bookings/:reference")
  booking(
    @ApiCaller() client: Client,
    @Param("reference") reference: string,
    @Body() body: BookingDto,
    @Headers("idempotency-key") key?: string,
  ) {
    if (reference !== body.reference)
      throw new BadRequestException("The reference in the address differs.");
    return this.once(client, "booking", key, body, "web_form", async (db) => {
      const done = await applyBooking(db, body);
      const { leadId, appointment, change } = done;
      if (change !== "none") {
        const title =
          change === "booked"
            ? "New website booking"
            : "Website booking changed";
        await this.activity(
          db,
          leadId,
          client,
          `${title}: ${body.reference} (${appointment.status})`,
        );
        // An unmatched consultant means the owner and operations must reassign.
        await this.alert(
          db,
          title,
          "/appointments",
          done.counsellorMatched ? appointment.counsellorId : null,
        );
      }
      return {
        leadId,
        body: {
          reference: body.reference,
          leadId,
          appointmentId: appointment.id,
          counsellorMatched: done.counsellorMatched,
        },
      };
    });
  }

  /**
   * Booked times only. Working hours are not defined yet, so free slots are not
   * claimed; a request stays "Requested" until staff or a calendar confirm it.
   */
  @Scope("availability:read")
  @Get("availability")
  async availability(@Query("from") from: string, @Query("to") to: string) {
    const start = Date.parse(from);
    const end = Date.parse(to);
    if (!(end > start) || end - start > 31 * 86_400_000)
      throw new BadRequestException("Give a period of up to 31 days.");
    const busy = await this.db
      .select({
        counsellorId: appointments.counsellorId,
        start: appointments.start,
        minutes: appointments.minutes,
      })
      .from(appointments)
      .where(
        and(
          gte(appointments.start, new Date(start).toISOString()),
          lt(appointments.start, new Date(end).toISOString()),
          notInArray(appointments.status, ["Cancelled", "No-show"]),
        ),
      );
    return { busy };
  }
}
