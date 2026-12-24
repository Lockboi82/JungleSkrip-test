import type { TextScale } from "./limits";

export type ThemeId = "army" | "space" | "matrix";
export type AccountKind = "personal" | "business" | "card";
export type Category = "mail" | "bank" | "chat" | "sub";

export type Profile = {
  language: string;
  theme: ThemeId;
  walkthroughDone: boolean;
  updateChecks: boolean;
  bugShare: boolean;
  agreementsOk: boolean;
  perCapCents: number;
  dayCapCents: number;
  textScale: TextScale;
  highContrast: boolean;
  reduceMotion: boolean;
};

export type Account = {
  id: string;
  name: string;
  kind: AccountKind;
  institution: string;
  last4: string;
  currency: string;
  balanceCents: number | null;
  read: boolean;
  edit: boolean;
  control: boolean;
  sample: boolean;
};

export type Connector = {
  id: string;
  platform: string;
  category: Category;
  note: string;
  read: boolean;
  edit: boolean;
  control: boolean;
  sample: boolean;
};

export type Mail = {
  id: string;
  connectorId: string;
  sender: string;
  subject: string;
  body: string;
  sample: boolean;
  createdAt: string;
  redacted: boolean;
};

export type Thread = {
  id: string;
  connectorId: string;
  channel: string;
  peer: string;
  sample: boolean;
};

export type ChatMessage = {
  id: string;
  threadId: string;
  body: string;
  mine: boolean;
  createdAt: string;
};

export type Subscription = {
  id: string;
  connectorId: string;
  name: string;
  amountCents: number;
  currency: string;
  cadence: "monthly" | "yearly";
  nextOn: string;
  sample: boolean;
};

export type Txn = {
  id: string;
  fromId: string;
  toId: string;
  fromName: string;
  toName: string;
  amountCents: number;
  currency: string;
  memo: string;
  createdAt: string;
};

export type Agent = {
  id: string;
  name: string;
  instructions: string;
  builtin: boolean;
  active: boolean;
};

export type DeskError = {
  id: string;
  message: string;
  context: string;
  diagnosis: string;
  shared: boolean;
  createdAt: string;
};

export type SpentToday = {
  currency: string;
  cents: number;
};

export type Bundle = {
  profile: Profile;
  accounts: Account[];
  connectors: Connector[];
  mail: Mail[];
  threads: Thread[];
  messages: ChatMessage[];
  subs: Subscription[];
  txns: Txn[];
  spentToday: SpentToday[];
  agents: Agent[];
  errors: DeskError[];
};

export type Permit = {
  read: boolean;
  edit: boolean;
  control: boolean;
  accepted: boolean;
};
