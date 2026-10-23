import { me } from "@/app/_comps/lib/site";

function run(_args: string[]) {
  const lines = [
    me.name || "tess",
    "host  egirl",
    me.email ? `mail  ${me.email}` : "",
    me.telegram ? `tg    ${me.telegram}` : "",
    me.discord ? `dc    ${me.discord}` : "",
    me.description || "",
  ].filter(Boolean);

  return lines.join("\n");
}

const help = "Print identity and contact info";
const group = "system";

export { run, help, group };
