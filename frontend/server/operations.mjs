import { z } from "zod";
const required = z.string().trim().min(1).max(160);
const optional = z.string().trim().max(160).default("");
export const empty = z.strictObject({});
export const operations = new Map([
  ...[
    "GET me",
    "POST logout",
    "GET notices",
    "POST notices/read",
    "GET prefs",
    "GET market/alerts",
    "DELETE market/alerts",
    "GET ledger",
    "DELETE ledger",
    "DELETE calendar",
    "PUT calendar/open",
    "PUT calendar/done",
  ].map((op) => [op, empty]),
  [
    "PUT profile",
    z.strictObject({ name: required.max(100), village: optional }),
  ],
  [
    "PUT farm",
    z.strictObject({
      district: required,
      mandal: required,
      village: required,
      crop: required,
      stage: optional,
      soil: required,
      water: required,
      sowing: z.iso.date(),
      lat: z.number().min(-90).max(90),
      lon: z.number().min(-180).max(180),
    }),
  ],
  [
    "PUT prefs",
    z.strictObject({
      pinned: z.array(z.string().trim().max(160)).max(12).default([]),
      unit: z.enum(["kg", "quintal"]).default("kg"),
    }),
  ],
  [
    "POST calendar",
    z.strictObject({
      title: required.max(120),
      due: z.iso.date(),
      sensitive: z.boolean().default(false),
    }),
  ],
  [
    "POST ledger",
    z.strictObject({
      kind: z.enum(["income", "expense"]),
      day: z.iso.date(),
      amount: z.number().positive().lt(100000000),
      category: z.string().trim().max(60).default(""),
      note: z.string().trim().max(200).default(""),
    }),
  ],
  [
    "PUT ledger/acres",
    z.strictObject({ acres: z.number().positive().lt(100000) }),
  ],
  [
    "POST market/alerts",
    z.strictObject({
      commodity: required,
      district: optional,
      direction: z.enum(["above", "below"]),
      target: z.number().positive().lt(1000000),
    }),
  ],
]);
