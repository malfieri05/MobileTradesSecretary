export type CollectedLeadData = {
  customerName?: string;
  callbackPhone?: string;
  location?: string;
  rvMakeModel?: string;
  issueSummary?: string;
  urgency?: "no_start" | "drivable_but_unsafe" | "minor_issue" | "unknown";
  requestedWindow?: string;
};

export type ConversationStage =
  | "greeting"
  | "collect_name_phone"
  | "collect_vehicle"
  | "collect_issue"
  | "collect_timeslot"
  | "confirm_booking";

export type ConversationSession = {
  sessionId: string;
  stage: ConversationStage;
  data: CollectedLeadData;
  readyForDispatch: boolean;
  updatedAtIso: string;
};

export type FlowTurnResult = {
  session: ConversationSession;
  assistantText: string;
  missingFields: string[];
};

const PHONE_REGEX = /(?:\+?1[-.\s]?)?\(?(\d{3})\)?[-.\s]?(\d{3})[-.\s]?(\d{4})/;
const NAME_HINT_REGEX = /\bmy name is\s+([a-z][a-z\s'-]{1,40})\b/i;
const LOCATION_HINT_REGEX = /\b(?:at|in|near)\s+([a-z0-9\s#,'-]{3,60})\b/i;
const RV_HINT_REGEX =
  /\b(\d{4}\s+[a-z0-9\s'-]{2,40}(?:rv|motorhome|freedom elite|thor|coachmen|winnebago)?)\b/i;

function nowIso(): string {
  return new Date().toISOString();
}

function normalizePhone(input: string): string | undefined {
  const m = input.match(PHONE_REGEX);
  if (!m) return undefined;
  return `${m[1]}-${m[2]}-${m[3]}`;
}

function inferUrgency(input: string): CollectedLeadData["urgency"] {
  const text = input.toLowerCase();
  if (
    text.includes("won't start") ||
    text.includes("wont start") ||
    text.includes("no start") ||
    text.includes("stuck")
  ) {
    return "no_start";
  }
  if (
    text.includes("unsafe") ||
    text.includes("smoke") ||
    text.includes("burning") ||
    text.includes("brake")
  ) {
    return "drivable_but_unsafe";
  }
  if (text.includes("minor") || text.includes("light issue")) {
    return "minor_issue";
  }
  return "unknown";
}

function extractFields(
  message: string,
  current: CollectedLeadData
): CollectedLeadData {
  const next: CollectedLeadData = { ...current };
  const lower = message.toLowerCase();

  if (!next.callbackPhone) {
    next.callbackPhone = normalizePhone(message);
  }

  if (!next.customerName) {
    const nameMatch = message.match(NAME_HINT_REGEX);
    if (nameMatch) {
      next.customerName = nameMatch[1]
        .trim()
        .replace(/\s+/g, " ")
        .replace(/\b\w/g, (ch) => ch.toUpperCase());
    }
  }

  if (!next.location) {
    const locMatch = message.match(LOCATION_HINT_REGEX);
    if (locMatch) {
      next.location = locMatch[1].trim();
    }
  }

  if (!next.rvMakeModel) {
    const rvMatch = message.match(RV_HINT_REGEX);
    if (rvMatch) {
      next.rvMakeModel = rvMatch[1].trim();
    }
  }

  if (!next.issueSummary && message.trim().length > 12) {
    if (
      lower.includes("won't start") ||
      lower.includes("wont start") ||
      lower.includes("click") ||
      lower.includes("battery") ||
      lower.includes("engine")
    ) {
      next.issueSummary = message.trim();
    }
  }

  if (!next.requestedWindow) {
    if (lower.includes("morning")) next.requestedWindow = "morning";
    else if (lower.includes("afternoon")) next.requestedWindow = "afternoon";
    else if (lower.includes("today")) next.requestedWindow = "today";
  }

  if (!next.urgency || next.urgency === "unknown") {
    next.urgency = inferUrgency(message);
  }

  return next;
}

function missingFields(data: CollectedLeadData): string[] {
  const missing: string[] = [];
  if (!data.customerName) missing.push("customerName");
  if (!data.callbackPhone) missing.push("callbackPhone");
  if (!data.location) missing.push("location");
  if (!data.rvMakeModel) missing.push("rvMakeModel");
  if (!data.issueSummary) missing.push("issueSummary");
  return missing;
}

export function createSession(sessionId: string): ConversationSession {
  return {
    sessionId,
    stage: "greeting",
    data: { urgency: "unknown" },
    readyForDispatch: false,
    updatedAtIso: nowIso(),
  };
}

export function processFlowTurn(
  session: ConversationSession,
  customerMessage: string
): FlowTurnResult {
  const updatedData = extractFields(customerMessage, session.data);
  const missing = missingFields(updatedData);

  let stage: ConversationStage = session.stage;
  let assistantText =
    "Thanks for calling. I can help get a mobile RV tech dispatched today.";

  if (session.stage === "greeting") {
    stage = "collect_name_phone";
    assistantText =
      "Thanks for calling mobile RV repair. I can help right away. Can I get your name and best callback number?";
  } else if (
    session.stage === "collect_name_phone" ||
    !updatedData.customerName ||
    !updatedData.callbackPhone
  ) {
    stage = "collect_name_phone";
    assistantText =
      "Great, and what is your current location plus your RV make and model?";
  } else if (
    session.stage === "collect_vehicle" ||
    !updatedData.location ||
    !updatedData.rvMakeModel
  ) {
    stage = "collect_vehicle";
    assistantText =
      "Thank you. What issue are you seeing right now, and is the RV fully not starting or still drivable?";
  } else if (session.stage === "collect_issue" || !updatedData.issueSummary) {
    stage = "collect_issue";
    assistantText =
      "Understood. I can offer a same-day diagnostic. Do you prefer a morning or afternoon arrival window?";
  } else if (session.stage === "collect_timeslot" || !updatedData.requestedWindow) {
    stage = "collect_timeslot";
    assistantText =
      "Perfect. Diagnostic call-out is 100 dollars, and repairs are always approved before work begins. Should I lock this in now?";
  } else {
    stage = "confirm_booking";
    assistantText =
      `You're all set. I have ${updatedData.customerName ?? "you"} confirmed for ` +
      `${updatedData.requestedWindow ?? "today"} at ${updatedData.location ?? "your location"}. ` +
      "You'll receive a text confirmation, and your technician will call when en route.";
  }

  const ready = stage === "confirm_booking" && missing.length === 0;

  return {
    session: {
      ...session,
      stage,
      data: updatedData,
      readyForDispatch: ready,
      updatedAtIso: nowIso(),
    },
    assistantText,
    missingFields: missing,
  };
}
