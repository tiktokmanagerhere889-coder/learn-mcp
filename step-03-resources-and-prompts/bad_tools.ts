// Deliberately badly designed version of ONE tool — for the before/after comparison.
// Vague name, loose schema, no description. Not wired into the server.
import { z } from "zod";

export const badAddNoteTool = {
  name: "add",
  description: "Adds a note.",
  inputSchema: z.object({
    // no schema constraints at all — intentionally loose
    data: z.any(),
  }),
};
