/**
 * One bold colour per stage and per source (tokens in styles/tokens.css), keyed
 * by the shown label so tags, board headings and charts always agree.
 */
const byLabel: Record<string, string> = {
  // Lead stages
  New: "stage-new",
  Contacted: "stage-contacted",
  Qualified: "stage-qualified",
  "Consultation booked": "stage-booked",
  Proposal: "stage-proposal",
  Won: "stage-won",
  "Won / Closed": "stage-won",
  Nurture: "neutral-solid",
  "Closed – lost": "stage-lost",
  // Visa case stages: start, paperwork, offer or permit, sent, interview, decision
  Assessment: "stage-new",
  "Business documents": "stage-contacted",
  "Admission application": "stage-contacted",
  "Visa documents": "stage-contacted",
  Documents: "stage-contacted",
  "Relationship evidence": "stage-contacted",
  "Income evidence": "stage-contacted",
  "Offer received": "stage-offer",
  "Job offer": "stage-offer",
  "Work permit": "stage-permit",
  "Sponsor documents": "stage-permit",
  "Application submitted": "stage-qualified",
  "Visa submitted": "stage-qualified",
  Interview: "stage-booked",
  "Interview or biometrics": "stage-booked",
  Decision: "stage-proposal",
  Completed: "stage-won",
  // Sources
  "Website chat": "source-chat",
  WhatsApp: "source-whatsapp",
  Messenger: "source-messenger",
  Instagram: "source-instagram",
  "Website form": "source-form",
  Manual: "neutral-solid",
  "Referral / Other": "source-referral",
  // Consent
  Given: "success-solid",
  "Not recorded": "warning-solid",
  Withdrawn: "danger-solid",
};

/** The chart colour for a label, or undefined when it has none of its own. */
export const labelColor = (label: string) =>
  byLabel[label] ? `var(--${byLabel[label]})` : undefined;

/** Fill and text colour for a solid tag. A stage the office added itself is slate. */
export const labelFill = (label: string) => {
  const token = byLabel[label] ?? "neutral-solid";
  return {
    background: `var(--${token})`,
    color: `var(--${token}-ink, var(--on-brand))`,
  };
};
