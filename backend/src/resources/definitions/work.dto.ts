import { OmitType, PartialType } from "@nestjs/swagger";
import {
  Choice,
  OptBool,
  OptChoice,
  OptList,
  OptObject,
  OptStrings,
  OptText,
  OptTime,
  OptWhole,
  Text,
  Time,
  Whole,
} from "../../common/validation.js";
import {
  appointmentStatuses,
  channels,
  enquiryTypes,
  handoffPriorities,
  handoffStatuses,
  outcomes,
  priorities,
  taskKinds,
  taskStates,
  verification,
  workflows,
} from "../../config/lists.js";

export class TaskDto {
  @Text() title!: string;
  @OptChoice(taskKinds) kind?: string;
  @OptText(80) leadId?: string;
  @Time() dueAt!: string;
  @OptText(80) ownerId?: string;
  @OptChoice(priorities) priority?: string;
  @OptText(40) method?: string;
  @OptChoice(taskStates) state?: string;
  @OptBool() contacted?: boolean;
  @OptText() outcome?: string;
  @OptText(5000) notes?: string;
  @OptText() reminder?: string;
  @OptText() repeat?: string;
  @OptText() escalation?: string;
}
export class TaskPatch extends PartialType(TaskDto) {}

class AppointmentFields {
  @Text() purpose!: string;
  @Text(80) counsellorId!: string;
  @Time() start!: string;
  @Whole(5, 480) minutes!: number;
  @Text(40) channel!: string;
  @OptText(5000) notes?: string;
  /** Book even though the counsellor already has a booking at this time. */
  @OptBool() allowOverlap?: boolean;
}
export class AppointmentDto extends AppointmentFields {
  @Text(80) leadId!: string;
}
export class AppointmentPatch extends PartialType(AppointmentFields) {
  @OptChoice(appointmentStatuses) status?: string;
  @OptText(5000) recap?: string;
  @OptText(500) cancelReason?: string;
}

export class SourceDto {
  @Text(300) title!: string;
  @Text(2000) url!: string;
  @Choice(["government", "university", "other"]) type!: string;
  @Text() country!: string;
  @OptTime() checkedOn?: string;
  @OptText() reviewer?: string;
  @OptChoice(verification) status?: string;
}
export class SourcePatch extends PartialType(SourceDto) {}

class AssessmentFields {
  @Text(300) programme!: string;
  @Choice(outcomes) admission!: string;
  @Choice(outcomes) visa!: string;
  @Choice(outcomes) financial!: string;
  @OptList(100) requirements?: object[];
  @OptStrings() missing?: string[];
  @OptStrings() alternatives?: string[];
  @OptStrings() sourceIds?: string[];
}
export class AssessmentDto extends AssessmentFields {
  @Text(80) leadId!: string;
}
export class AssessmentPatch extends PartialType(AssessmentFields) {}

export class ConversationDto {
  @OptText(80) leadId?: string;
  @Text() name!: string;
  @Choice(channels) channel!: string;
}
export class ConversationPatch {
  @OptText(80) leadId?: string;
  @OptChoice(["active", "paused"]) aiState?: string;
  @OptWhole(0, 10_000) unread?: number;
  @OptBool() needsReply?: boolean;
  @OptObject() summary?: Record<string, unknown>;
}

export class MessageDto {
  @Text(80) conversationId!: string;
  @Choice(["staff", "note"]) author!: string;
  @Text(10_000) text!: string;
}

export class HandoffDto {
  @OptText(80) conversationId?: string;
  @OptText(80) leadId?: string;
  @Text() person!: string;
  @Choice(channels) channel!: string;
  @Text() reason!: string;
  @Choice(enquiryTypes) type!: string;
  @OptText() destination?: string;
  @OptChoice(handoffPriorities) priority?: string;
  @Text(5000) summary!: string;
  @OptText(2000) nextStep?: string;
}
export class HandoffPatch extends PartialType(
  OmitType(HandoffDto, ["conversationId"] as const),
) {
  @OptChoice(handoffStatuses) status?: string;
  @OptText(80) assigneeId?: string;
}

export class KnowledgeDto {
  @Text() section!: string;
  @Text(300) title!: string;
  @Text() country!: string;
  @OptChoice(verification) status?: string;
  @OptChoice(workflows) workflow?: string;
  @OptTime() lastVerified?: string;
  @OptText() reviewer?: string;
  @OptText(2000) sourceUrl?: string;
  @OptObject() details?: Record<string, string>;
}
export class KnowledgePatch extends PartialType(KnowledgeDto) {}

export class NotificationPatch {
  @OptBool() read?: boolean;
}

export class AnswerPatch {
  @OptText(40) rating?: string;
  @OptText(2000) comment?: string;
}

export class FailurePatch {
  @Choice(["Pending", "Resolved", "Discarded"]) state!: string;
}
