import { handle } from "./handler.js";
import { asServer } from "../_shared/server.js";

Deno.serve((request: Request) =>
  handle(request, {
    allowed: Deno.env.get("SITE_ORIGIN") ?? "https://athletelab.dev",
    async whoIs(token: string) {
      const r = await asServer("/auth/v1/user", { headers: { Authorization: "Bearer " + token } });
      return r.ok ? (await r.json()).id : null;
    },
    remove: async (id: string) => (await asServer("/auth/v1/admin/users/" + id, { method: "DELETE" })).ok,
  }),
);
