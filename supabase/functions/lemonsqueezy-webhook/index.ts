// The only code that writes public.subscriptions. Secrets are listed in .env.example.
import { handle } from "./handler.js";
import { asServer } from "../_shared/server.js";

Deno.serve((request: Request) =>
  handle(request, Deno.env.toObject(), async (row: Record<string, string | null>) => {
    const r = await asServer("/rest/v1/rpc/apply_subscription", { method: "POST", body: JSON.stringify(row) });
    if (!r.ok) throw new Error("database " + r.status);
    return await r.json();
  }),
);
