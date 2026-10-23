import type { APIRoute } from "astro";
import { readFileSync } from "fs";
import { join } from "path";
import { uptime } from "node:process";
import { allow, client_ip, limited } from "@/app/_comps/lib/limit";
import { me } from "@/app/_comps/lib/site";

type Pkg = {
  dependencies?: Record<string, string>;
  packageManager?: string;
};

function ver(raw: string | undefined) {
  if (!raw) return "?";
  return raw.replace(/^[\^~>=<\s]+/, "");
}

function runtime(pkg: Pkg) {
  const bun = (globalThis as { Bun?: { version?: string } }).Bun?.version;
  if (bun) return `bun ${bun}`;
  const pm = pkg.packageManager || "";
  const m = pm.match(/^bun@(.+)$/);
  if (m) return `bun ${m[1]}`;
  return "bun";
}

export const GET: APIRoute = function get({ request }) {
  const ip = client_ip(request);
  const gate = allow(ip, "me", 30, 60_000);
  if (!gate.ok) return limited(gate.retry);

  let pkg: Pkg = {};
  try {
    pkg = JSON.parse(
      readFileSync(join(process.cwd(), "package.json"), "utf8"),
    ) as Pkg;
  } catch {}

  const deps = pkg.dependencies || {};

  return Response.json({
    ...me,
    host: "egirl",
    stack: {
      framework: `astro ${ver(deps.astro)}`,
      lib: `react ${ver(deps.react)}`,
      runtime: runtime(pkg),
      css: `tailwind ${ver(deps.tailwindcss)}`,
      uptime: uptime(),
      date: new Date().toISOString().slice(0, 10),
      tz: me.timezone,
    },
  });
};
