const FIELD_LABEL_PARTS = [
  "Auftraggeber:",
  "Empfänger:",
  "Buchungstext:",
  "DS-Info\\s*:",
  "Kto\\/IBAN:",
  "BLZ\\/BIC:",
  "Karte Nr\\.",
  "Ref\\.",
] as const;

const _joined = FIELD_LABEL_PARTS.join("|");
const FIELD_LABEL_LOOKAHEAD = `(?:${_joined}|$)`;
const FIELD_LABELS = new RegExp(`(?:${_joined})`, "gi");

const labelPatternCache = new Map<string, RegExp>();
function extractLabeledField(text: string, label: string): string | null {
  let pattern = labelPatternCache.get(label);
  if (!pattern) {
    pattern = new RegExp(`${label}\\s*([^]*?)(?=${FIELD_LABEL_LOOKAHEAD})`, "i");
    labelPatternCache.set(label, pattern);
  }
  const match = pattern.exec(text);
  return match?.[1]?.trim().replace(/\s+/g, " ") ?? null;
}

function stripRefSuffix(text: string): string {
  return text.replace(/\s*Ref\.\s+\S+\s*$/i, "").trim();
}

function stripPrivacyInfo(text: string): string {
  return text.replace(/\s*DS-Info\s*:?\s*\S+/gi, "").trim();
}

function simplifyPurpose(purpose: string): string {
  return purpose
    .replace(/^ADRNR:\S+\s*/i, "")
    .replace(/^OBJ:\S+\s*/i, "")
    .replace(/^\d{6,}\s+/, "")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanCardMerchant(text: string): string {
  let merchant = text
    .replace(/\s*Karte Nr\.\s+[\dX\s]+.*$/i, "")
    .replace(/\s*Kartenzahlung comdirect Visa-Debitkarte.*$/i, "")
    .replace(/\s*\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2}\s*$/, "")
    .trim();

  merchant = merchant.replace(/,\s*[A-Z\s]{2,}$/, "").trim();

  merchant = merchant.replace(
    /^(?:WWW\.AMAZON\.\*|AMZN Mktp DE\*?\S*,?|AMAZON\*|Amazon\.de\*\S+,?|AMAZON\.DE)\s+/i,
    "Amazon ",
  );

  return merchant.replace(/\s+/g, " ");
}

function formatVisaCardFee(text: string): string {
  const period = /Zeitraum:\s*(\d{2})\.(\d{2})\.(\d{4})\s*bis\s*\d{2}\.\d{2}\.\d{4}/i.exec(text);
  if (period) {
    const month = period[2];
    const year = period[3];
    const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const label = monthNames[Number(month) - 1];
    return label ? `Visa card fee (${label} ${year})` : "Visa card fee";
  }
  return "Visa card fee";
}

function cleanTransferPurpose(purpose: string): string {
  return purpose
    .replace(/^PAYROLL\s+\S+/i, "Salary")
    .replace(/\s*Kto\/IBAN:\s*\S+/gi, "")
    .replace(/\s*BLZ\/BIC:\s*\S+/gi, "")
    .replace(/\s*\d{16}-\d+\s*/g, "")
    .replace(/Ueberweisung von Girokonto auf Visa-Karte-\d+/i, "Transfer to Visa card")
    .replace(/\s+/g, " ")
    .trim();
}

function joinParts(counterparty: string | null, purpose: string | null): string {
  const party = counterparty?.trim();
  const detail = purpose?.trim();
  if (party && detail) return `${party} — ${detail}`;
  return party ?? detail ?? "";
}

export function normalizeComdirectDescription(
  raw: string,
  transactionType: string,
  subAccount: "Girokonto" | "Visa",
): string {
  let text = stripRefSuffix(stripPrivacyInfo(raw.trim()));

  if (subAccount === "Visa") {
    const trimmed = text.replace(/\s+/g, " ").trim();
    if (transactionType === "Visa-Kartenabrechnung") return "Visa monthly statement";
    if (/Uebertrag auf Visa-Karte/i.test(trimmed)) return "Transfer to Visa card";
    return trimmed;
  }

  if (/Entgelt Visa-Kreditkarte/i.test(text)) {
    return formatVisaCardFee(text);
  }

  if (/Summe Monatsabrechnung Visa-Karte/i.test(text)) {
    return "Visa monthly statement (Giro settlement)";
  }

  const auftraggeber = extractLabeledField(text, "Auftraggeber:");
  const buchungstext = extractLabeledField(text, "Buchungstext:");

  if (transactionType === "Kartenverfügung") {
    const merchant = buchungstext ? cleanCardMerchant(buchungstext) : cleanCardMerchant(text);
    return merchant || "Card payment";
  }

  const counterparty = (auftraggeber ?? extractLabeledField(text, "Empfänger:"))?.replace(/\s*Kto\/IBAN:.*$/i, "").trim() ?? null;
  const purpose = buchungstext
    ? simplifyPurpose(cleanTransferPurpose(buchungstext))
    : simplifyPurpose(cleanTransferPurpose(text.replace(FIELD_LABELS, " ").trim()));

  const joined = joinParts(counterparty, purpose);
  if (joined) return joined;

  return text.replace(FIELD_LABELS, " ").replace(/\s+/g, " ").trim();
}
