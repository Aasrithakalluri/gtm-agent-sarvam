import json from "../data/featured.json";
import { laterFields, type Conversation } from "./types";

/** Two real runs, picked and saved by npm run samples: one booked, one honest failure. */
export interface Featured { slug: "booked" | "not-booked"; conversation: Conversation }
export const featured = (json as unknown as Featured[]).map((f) => ({ ...f, conversation: { ...laterFields(), ...f.conversation } }));
