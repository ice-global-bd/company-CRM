import type { RoleId } from "../config/lists.js";

/** The signed-in staff member, reloaded from the database on every request. */
export interface Principal {
  id: string;
  name: string;
  email: string;
  role: RoleId;
  sessionId: string;
}
