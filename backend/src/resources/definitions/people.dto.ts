import {
  ApiProperty,
  ApiPropertyOptional,
  OmitType,
  PartialType,
} from "@nestjs/swagger";
import { Type } from "class-transformer";
import {
  IsArray,
  IsEmail,
  IsIn,
  IsObject,
  IsOptional,
  ValidateNested,
} from "class-validator";
import {
  Choice,
  OptBool,
  OptChoice,
  OptObject,
  OptStrings,
  OptText,
  OptTime,
  Sum,
  Text,
  Time,
} from "../../common/validation.js";
import {
  caseStatuses,
  channels,
  clientStatuses,
  enquiryTypes,
  leadStageIds,
  priorities,
} from "../../config/lists.js";
import { visaCategoryIds } from "../../config/visa.js";

const OptEmail = (): PropertyDecorator => (target, key) => {
  ApiPropertyOptional()(target, key);
  IsOptional()(target, key);
  IsEmail()(target, key);
};

const Nested =
  (type: () => new () => object): PropertyDecorator =>
  (target, key) => {
    ApiPropertyOptional({ type })(target, key);
    IsOptional()(target, key);
    IsObject()(target, key);
    ValidateNested()(target, key);
    Type(type)(target, key);
  };

const NestedList =
  (type: () => new () => object): PropertyDecorator =>
  (target, key) => {
    ApiPropertyOptional({ type, isArray: true })(target, key);
    IsOptional()(target, key);
    IsArray()(target, key);
    ValidateNested({ each: true })(target, key);
    Type(type)(target, key);
  };

class IdentityDto {
  @Choice(channels) channel!: string;
  @Text() handle!: string;
  @OptBool() verified?: boolean;
}

export class ContactDto {
  @Text() fullName!: string;
  @OptText(40) phone?: string;
  @OptEmail() email?: string;
  @OptChoice(["en", "bn"]) language?: string;
  @NestedList(() => IdentityDto) channelIdentities?: IdentityDto[];
}
export class ContactPatch extends PartialType(ContactDto) {}

class ConsentDto {
  @ApiProperty() @IsIn(["Given", "Withdrawn", "Not recorded"]) status!: string;
  @OptText(40) noticeVersion?: string;
  @OptTime() at?: string;
  @OptBool() marketing?: boolean;
}

export class LeadDto {
  @OptText(80) contactId?: string;
  @Text() fullName!: string;
  @OptText(40) phone?: string;
  @OptEmail() email?: string;
  @Choice(enquiryTypes) type!: string;
  @OptChoice(leadStageIds) stageId?: string;
  @OptText(80) ownerId?: string;
  @OptText() destination?: string;
  @OptText() level?: string;
  @OptText() intake?: string;
  @OptText() service?: string;
  @Choice(channels) source!: string;
  @OptText() campaign?: string;
  @Nested(() => ConsentDto) consent?: ConsentDto;
  @OptText() lostReason?: string;
  @OptText() preferredHours?: string;
  @OptText(500) optOut?: string;
}
export class LeadPatch extends PartialType(
  OmitType(LeadDto, ["contactId"] as const),
) {}

export class ProfileDto {
  @Text(80) id!: string;
}
export class StudyProfileDto extends ProfileDto {
  @OptObject() subject?: object;
  @OptObject() university?: object;
  @OptObject() qualification?: object;
  @OptObject() institution?: object;
  @OptObject() passingYear?: object;
  @OptObject() grade?: object;
  @OptObject() languageTest?: object;
  @OptObject() budget?: object;
  @OptObject() sponsor?: object;
  @OptObject() bankStatementAvailable?: object;
}
export class StudyProfilePatch extends PartialType(
  OmitType(StudyProfileDto, ["id"] as const),
) {}
export class WorkProfileDto extends ProfileDto {
  @OptObject() occupation?: object;
  @OptObject() education?: object;
  @OptObject() experience?: object;
  @OptObject() skills?: object;
  @OptObject() preferredIndustry?: object;
}
export class WorkProfilePatch extends PartialType(
  OmitType(WorkProfileDto, ["id"] as const),
) {}

class ClientFields {
  @OptText(40) phone?: string;
  @OptEmail() email?: string;
  @OptTime() dateOfBirth?: string;
  @OptText() nationality?: string;
  @OptText(40) passportNumber?: string;
  @OptTime() passportExpiry?: string;
  @OptText(500) address?: string;
  @OptText(500) emergencyContact?: string;
  @OptStrings(20) teamIds?: string[];
  @OptChoice(priorities) priority?: string;
  @OptChoice(clientStatuses) status?: string;
}
export class ClientDto extends ClientFields {
  @Text() fullName!: string;
  @Text(80) counsellorId!: string;
}
export class ClientPatch extends PartialType(ClientDto) {}

class RequirementDto {
  @Text(80) id!: string;
  @Text() label!: string;
  @Text() category!: string;
  @OptBool() required?: boolean;
  @OptBool() expires?: boolean;
}
export class VisaTypePatch {
  @OptStrings(30) stages?: string[];
  @NestedList(() => RequirementDto) requirements?: RequirementDto[];
}

class MoneyDto {
  @Sum() amount!: number;
  @Text(3) currency!: string;
}
class DeadlineDto {
  @Text(80) id!: string;
  @Text() label!: string;
  @Time() date!: string;
  @OptBool() done?: boolean;
}

class CaseFields {
  @Text() serviceType!: string;
  @Text() country!: string;
  @OptText() university?: string;
  @OptText() programme?: string;
  @OptText() stage?: string;
  @OptText(80) ownerId?: string;
  @OptChoice(priorities) priority?: string;
  @OptChoice(caseStatuses) status?: string;
  @Nested(() => MoneyDto) fee?: MoneyDto;
  @OptText(2000) scope?: string;
  @NestedList(() => DeadlineDto) deadlines?: DeadlineDto[];
}
export class CaseDto extends CaseFields {
  @Text(80) clientId!: string;
  @Choice(visaCategoryIds) category!: string;
}
export class CasePatch extends PartialType(CaseFields) {}

export class ActivityDto {
  @Text(80) leadId!: string;
  @OptText(80) caseId?: string;
  @Choice([
    "reply",
    "stage",
    "task",
    "booking",
    "handoff",
    "document",
    "counselling",
  ])
  kind!: string;
  @Text(2000) text!: string;
  /** When it happened, if not now. */
  @OptTime() at?: string;
}

export class NoteDto {
  @Text(80) leadId!: string;
  @OptText(80) caseId?: string;
  @Text(10_000) text!: string;
}
