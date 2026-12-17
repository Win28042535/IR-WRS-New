// ── Core domain types for IR Plus WRS ──

export type FlowType = "flow1" | "flow2";

// Sales-created project (intake) → assigned to a client flow.
export interface Project {
  id: string;            // PRJ-xxxxxx
  company: string;
  industry: string;
  companyType: string;
  pkg: string;           // package
  projectType: string;
  listedStatus: string;  // IPO / Listed (SET/mai) / Non-listed
  flow: FlowType;        // assigned client flow
  clientName?: string;
  clientEmail?: string;
  createdAt: number;
  status: "intake" | "invited" | "in_progress" | "submitted";
  requirementId?: string; // linked Requirement once client submits
}

export type DeviceMode = "desktop" | "tablet" | "mobile";

export type RequirementStatus =
  | "draft"
  | "collecting"      // multi-stakeholder collecting input
  | "submitted"       // pending approval
  | "in_review"
  | "approved"        // all approved, not yet frozen
  | "frozen"          // approved by all levels → locked
  | "change_request"  // reopened for changes
  | "archived";       // closed / parked

/** Colours and font read from the client's current website (see Requirement.ciFound). */
export interface CiFound {
  /** hex, main colour first; up to three are used (main, accent, background) */
  colors: string[];
  /** heading font family, when one could be read */
  font?: string;
}

export interface ReferenceItem {
  id: string;
  category: "industry" | "competitor" | "trend" | "favorite";
  type: "url" | "image" | "file"; // file = a document (PDF), stored as a data-uri
  value: string;        // url or data-uri / filename
  label?: string;
  note?: string;         // customer's own comment on why they picked this one
  likes?: string[];      // what they like about it (REFERENCE_LIKES)
  noteLinks?: string[];  // links pasted into its note, kept apart from the text
}

export interface SelectionRule {
  min: number;
  max: number;
}

export interface Direction {
  id: string;
  label: string;
  badge: string;
  tagline: string;
  desc: string;
  mood: string[];
  palette: string;
  colors: string[];
  layout: string;
  sections: string[];
  bestFor: string[];
  bg: string;           // css gradient
  tags: string[];       // hashtags
}

export interface SectionDef {
  id: string;
  name: string;
  category: string;
  desc: string;
  popular?: boolean;
  businessPurpose?: string;
  example?: string;
  icon?: string;
}

export interface BusinessGoalDef {
  id: string;
  label: string;
  emoji: string;
  desc: string;
  impact: string;
  comps: string[];
  hidden?: boolean;     // kept for corporate-site projects; not offered in the IR flow
}

// Smart Discovery Quiz (Flow 2)
export interface QuizQuestion {
  id: string;
  topic: string;                // short heading shown above the question, e.g. "ความรู้สึกของเว็บ"
  question: string;
  axis: keyof DesignProfile;   // which profile dimension this informs
  optionA: QuizOption;
  optionB: QuizOption;
}
export interface QuizOption {
  label: string;
  desc: string;
  value: number;        // contribution to axis (-1 .. +1 scale via weight)
  preview: string;      // visual hint (gradient)
  mock: string;         // ExploreMock id drawn for this choice, e.g. "q1-a"
  /** optional short line under the name on the quiz card (user test round 2: "เน้นข้อมูล") */
  note?: string;
  hint: string;         // one plain-Thai line: what the visitor gets with this choice (leads the card; the mock only supports it)
}

// Accumulated design profile (-100..100 per axis)
export interface DesignProfile {
  toneCorporate: number;   // + corporate / - modern
  contrastDark: number;    // + dark / - light
  densityData: number;     // + data-heavy / - storytelling
  energyBold: number;      // + bold / - minimal
}

export interface CoDecider { name: string; position: string; email: string }

export interface Stakeholder {
  id: string;
  name: string;
  role: StakeholderRole;
  email: string;
  // their individual input
  preferredDirection?: string;
  priorities: string[];     // selected goal ids
  comment?: string;
  submittedAt?: number;
}

export type StakeholderRole =
  | "Project Owner"
  | "Marketing"
  | "IR Team"
  | "Department Manager"
  | "Executive"
  | "CEO";

export interface Approver {
  id: string;
  role: StakeholderRole;
  name: string;
  status: "pending" | "approved" | "rejected";
  decidedAt?: number;
  note?: string;
}

export interface AuditEntry {
  id: string;
  at: number;
  actor: string;
  action: string;
  detail?: string;
}

export type NotebookCategory = "insight" | "recommendation" | "reasoning" | "gap";

export interface NotebookEntry {
  id: string;
  at: number;
  step: number;
  category: NotebookCategory;
  title: string;
  body: string;
  tags: string[];
  source: "ai" | "system";
}

export type TimelineEventType =
  | "company"
  | "industry"
  | "goal"
  | "quiz"
  | "direction"
  | "section"
  | "layout"
  | "submitted";

export interface TimelineEntry {
  id: string;
  at: number;
  step: number;
  type: TimelineEventType;
  decision: string;   // what was decided
  reasoning: string;  // why AI-generated context
}

export interface RequirementVersion {
  version: number;
  at: number;
  snapshot: Partial<Requirement>;
  note: string;
}

export interface Requirement {
  id: string;            // IRP-xxxxxx
  flow: FlowType;
  stepScheme?: number;  // numbering flowStep was saved with (see STEP_SCHEME in data.ts)
  flowStep?: number;     // last step reached in the client flow, restored after a reload
  maxFlowStep?: number;  // furthest step reached: the footer dots can jump back to any step up to it
  quizPicks?: { questionId: string; letter: "A" | "B" }[]; // Explore answers, in question order
  status: RequirementStatus;
  projectId?: string;    // links back to the Sales-created Project
  createdAt: number;
  updatedAt: number;

  // contact / company
  name: string;
  company: string;
  website?: string;
  email: string;
  phone: string;
  /** Job title of the person filling in (user test CPALL). */
  position?: string;
  /** "Happy to be called back to talk through more details?" — phone/LINE asked only on yes. */
  callbackOk?: boolean;
  lineId?: string;
  industry: string;
  companyType: string;
  projectType: string;

  // audience who the IR site speaks to (shapes tone, data density, IA)
  // UI presents these as one flat multi-select — no separate "pick primary
  // first" step — but the first audience picked is still tracked as
  // primaryAudience under the hood since downstream AI logic (tone, section
  // priority, density) is written against a single "main" audience.
  primaryAudience?: string;      // audience id
  secondaryAudiences?: string[]; // audience ids

  // corporate identity — does the company have existing brand guidelines
  // (logo, colors, fonts) it wants the AI to reference while designing?
  hasCorporateIdentity?: "yes" | "no" | ""; // "" = not yet answered (new drafts start at "yes")
  /** "no" (team proposes new colours): what tone they have in mind, free text. */
  ciNote?: string;
  /** "no": what the client already has of their CI (logo, CI guide, colours, font) as links,
   *  images or PDFs, same shape as references. Anything missing, the team proposes. */
  ciAssets?: ReferenceItem[];
  /** "yes" (keep the CI from the website): anything to change from it, free text. */
  ciKeepNote?: string;
  /** "yes": what could be read from their website, when it could (colours as hex, main first;
   *  the heading font's family name). Absent = not read → the summary says the team takes
   *  them from the site later. Nothing fills it yet except the ?ci=found preview (ciPreview). */
  ciFound?: CiFound;
  /** Links pasted into a note box, kept apart from its text, by box:
   *  ciKeep · ci (step 2) · structure (step 6) · inspiration (step 7). */
  noteLinks?: Partial<Record<"ciKeep" | "ci" | "structure" | "inspiration", string[]>>;
  logo?: string;          // company logo as a data URL (step 1, optional), shown on the Deliver sheet
  logoName?: string;
  ciPicked?: boolean;
  /** Up to 2 other people at the company who help decide (Deliver, optional) — user test CPALL. */
  coDeciders?: CoDecider[];     // the client chose a CI card themselves (else it follows the website link)
  /** Inspiration step: likes described in words, no link or picture needed. */
  inspirationNote?: string;
  // brand colours captured earlier (older drafts); the colour reader has been removed, the
  // Design DNA card still shows them if present
  brandColors?: string[];  // hex, most prominent first
  brandPrimary?: string;   // the one they confirmed as the main colour
  brandFonts?: string[];   // font families found on the site
  // website font (step 5): "team" (default) = the Direction pairing, "website" = keep the
  // fonts on their current site, "selected" = a Google font they picked (selectedFont = family)
  fontMode?: "team" | "website" | "selected";
  selectedFont?: string;
  fontInterest?: string;  // a font the client liked while browsing ("ให้ทีมเสนอใหม่"): a preference, the team decides

  // design decisions
  selectedMoods: string[];
  selectedDirection: string;     // direction id
  directionLabel: string;
  businessGoals: string[];
  selectedLayout: string;
  selectedSections: string[];
  /** Free note on the homepage step ("หมายเหตุ") — replaces the old "CTA / Section อื่นๆ" pick. */
  structureNote?: string;
  /** The AI-recommended homepage set was filled in once; never refill over the client's edits. */
  structurePrefilled?: boolean;
  /** The suggested audiences / goals were filled in once; never refill over the client's edits. */
  audiencePrefilled?: boolean;
  goalsPrefilled?: boolean;
  references: ReferenceItem[];
  note: string;
  comments: string;
  designProfile?: DesignProfile;
  timeline: TimelineEntry[];
  notebook: NotebookEntry[];

  // collaboration & governance
  stakeholders: Stakeholder[];
  approvers: Approver[];
  audit: AuditEntry[];
  versions: RequirementVersion[];
  frozenAt?: number;
}
