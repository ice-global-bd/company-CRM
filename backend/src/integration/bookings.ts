/**
 * Consultation bookings made on the public website. The website is the record of
 * truth: it sends the whole booking after every change, and this keeps one lead
 * and one appointment in step with it.
 */
import { BadRequestException, ConflictException } from "@nestjs/common";
import { ApiProperty } from "@nestjs/swagger";
import { Type } from "class-transformer";
import {
  IsEmail,
  IsISO8601,
  IsObject,
  IsOptional,
  Matches,
  ValidateNested,
} from "class-validator";
import { and, asc, desc, eq, inArray, or, sql } from "drizzle-orm";
import { Choice, OptText, Text, Time } from "../common/validation.js";
import type { Tx } from "../database/db.js";
import { appointments, contacts, leads, users } from "../database/schema.js";

/** Website status → CRM appointment status. */
const statuses = {
  pending: "Requested",
  confirmed: "Confirmed",
  rescheduled: "Rescheduled",
  completed: "Attended",
  cancelled: "Cancelled",
  no_show: "No-show",
} as const;
const levels: Record<string, string> = {
  bachelors: "Bachelor's",
  masters: "Master's",
  other: "Other",
};
const reference = /^[A-Za-z0-9-]{4,32}$/;

class BookingPerson {
  @Text() name!: string;
  @Text(60) phone!: string;
  @ApiProperty() @IsEmail() email!: string;
}
class BookingConsultant {
  @OptText(80) id?: string;
  @Text() name!: string;
  @ApiProperty({ required: false }) @IsOptional() @IsEmail() email?: string;
}
class BookingConsent {
  @Choice(["Given", "Withdrawn", "Not recorded"]) status!: string;
  @OptText(40) noticeVersion?: string;
  @IsOptional() @IsISO8601({ strict: true }) at?: string;
}

export class BookingDto {
  @ApiProperty() @Matches(reference) reference!: string;
  @Choice(Object.keys(statuses)) status!: keyof typeof statuses;
  @Time() updatedAt!: string;
  @IsOptional() @IsISO8601({ strict: true }) createdAt?: string;
  @Time() startsAt!: string;
  @Time() endsAt!: string;
  @OptText(100) timeZone?: string;
  @ApiProperty({ type: BookingConsultant })
  @IsObject()
  @ValidateNested()
  @Type(() => BookingConsultant)
  consultant!: BookingConsultant;
  @ApiProperty({ type: BookingPerson })
  @IsObject()
  @ValidateNested()
  @Type(() => BookingPerson)
  person!: BookingPerson;
  @Text() destination!: string;
  @OptText(40) studyLevel?: string;
  @OptText(2000) message?: string;
  @OptText(4000) staffNotes?: string;
  @ApiProperty({ type: BookingConsent, required: false })
  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => BookingConsent)
  consent?: BookingConsent;
}

/** The consultant's CRM account by email, otherwise the owner to reassign. */
async function counsellorFor(db: Tx, email?: string) {
  const bookable = ["owner", "ops", "counsellor"];
  if (email) {
    const [match] = await db
      .select({ id: users.id })
      .from(users)
      .where(
        and(
          sql`lower(${users.email}) = ${email.toLowerCase()}`,
          eq(users.status, "Active"),
          inArray(users.role, bookable),
        ),
      );
    if (match) return { id: match.id, matched: true };
  }
  const [owner] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.status, "Active"), eq(users.role, "owner")))
    .orderBy(asc(users.createdAt))
    .limit(1);
  if (!owner)
    throw new BadRequestException("The CRM has no active account to book with.");
  return { id: owner.id, matched: false };
}

/** The person by email or phone number, otherwise a new lead. */
async function leadFor(db: Tx, body: BookingDto, ownerId: string | null) {
  const { name, phone } = body.person;
  const email = body.person.email.toLowerCase();
  const digits = phone.replace(/\D/g, "").slice(-10);
  const [found] = await db
    .select()
    .from(leads)
    .where(
      or(
        sql`lower(${leads.email}) = ${email}`,
        digits.length >= 7
          ? sql`right(regexp_replace(coalesce(${leads.phone}, ''), '[^0-9]', '', 'g'), 10) = ${digits}`
          : undefined,
      ),
    )
    .orderBy(desc(leads.createdAt))
    .limit(1);
  const level = body.studyLevel
    ? (levels[body.studyLevel] ?? body.studyLevel)
    : undefined;
  if (found) {
    // Only gaps are filled: what staff recorded is never overwritten.
    const gaps = {
      ...(found.destination ? {} : { destination: body.destination }),
      ...(found.level || !level ? {} : { level }),
    };
    if (Object.keys(gaps).length)
      await db.update(leads).set(gaps).where(eq(leads.id, found.id));
    return found;
  }
  const [contact] = await db
    .insert(contacts)
    .values({ fullName: name, phone, email })
    .returning();
  const [created] = await db
    .insert(leads)
    .values({
      contactId: contact!.id,
      fullName: name,
      phone,
      email,
      type: "study",
      source: "web_form",
      destination: body.destination,
      level,
      ownerId,
      consent: body.consent ? { ...body.consent } : undefined,
    })
    .returning();
  return created!;
}

export async function applyBooking(db: Tx, body: BookingDto) {
  const start = Date.parse(body.startsAt);
  const minutes = Math.round((Date.parse(body.endsAt) - start) / 60_000);
  if (!(minutes >= 5 && minutes <= 480))
    throw new BadRequestException("The booking must last 5 minutes to 8 hours.");

  const [current] = await db
    .select()
    .from(appointments)
    .where(eq(appointments.externalRef, body.reference))
    .for("update");
  const version = new Date(body.updatedAt).toISOString();
  if (
    current?.externalUpdatedAt &&
    Date.parse(current.externalUpdatedAt) > Date.parse(version)
  )
    throw new ConflictException("The CRM already has a newer version.");

  const counsellor = await counsellorFor(db, body.consultant.email);
  const status = statuses[body.status];
  const notes =
    [
      body.message && `Visitor's message: ${body.message}`,
      body.staffNotes && `Website staff note: ${body.staffNotes}`,
    ]
      .filter(Boolean)
      .join("\n") || null;
  const now = new Date().toISOString();
  const values = {
    purpose: `Consultation: ${body.destination}`,
    counsellorId: counsellor.id,
    start: new Date(start).toISOString(),
    minutes,
    status,
    notes,
    cancelReason: status === "Cancelled" ? "Cancelled on the website" : null,
    externalUpdatedAt: version,
  };

  if (!current) {
    const lead = await leadFor(
      db,
      body,
      counsellor.matched ? counsellor.id : null,
    );
    const [made] = await db
      .insert(appointments)
      .values({
        ...values,
        leadId: lead.id,
        channel: "Office visit",
        externalRef: body.reference,
        history: [
          { at: now, text: `${status} on the website`, actor: "Website" },
        ],
      })
      .returning();
    return {
      appointment: made!,
      leadId: lead.id,
      counsellorMatched: counsellor.matched,
      change: "booked" as const,
    };
  }

  const changes = [
    Date.parse(current.start) !== start || current.minutes !== minutes
      ? "Time changed on the website"
      : "",
    current.counsellorId !== counsellor.id
      ? "Consultant changed on the website"
      : "",
    current.status !== status ? `${status} on the website` : "",
  ].filter(Boolean);
  const [saved] = await db
    .update(appointments)
    .set({
      ...values,
      history: [
        ...current.history,
        ...changes.map((text) => ({ at: now, text, actor: "Website" })),
      ],
    })
    .where(eq(appointments.id, current.id))
    .returning();
  return {
    appointment: saved!,
    leadId: current.leadId,
    counsellorMatched: counsellor.matched,
    change: changes.length ? ("changed" as const) : ("none" as const),
  };
}
