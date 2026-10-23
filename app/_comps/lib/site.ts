import { parse } from "yaml";
import data_raw from "@/static/data/data.yaml?raw";
import info_raw from "@/static/data/info.yaml?raw";
import projects_raw from "@/static/data/projects.yaml?raw";
import commission_raw from "@/static/data/commission.yaml?raw";
import type { Info } from "@/app/_comps/ui/envoirment/shared";
import type { Data, Item } from "@/app/_comps/ui/projects/shared";
import type { Skills } from "@/app/_comps/ui/skills/shared";

declare const __SPONSOR_URL__: string;

const media_files = import.meta.glob(
  "../../../static/images/projects/**/*.{svg,png,jpg,jpeg,gif,webp,avif,ico,bmp}",
);

type Basic = {
  name?: string;
  handle?: string;
  greeting?: string;
  avatar?: string;
  description?: string;
  telegram?: string;
  discord?: string;
  github?: string;
  dolls?: string;
  email?: string;
  timezone?: string;
};

type Game = {
  name?: string;
  cover?: string;
  tags?: string[] | string;
};

type Section = {
  label?: string;
  description?: string;
  games?: Game[];
};

type FileData = {
  "basic-info"?: Basic;
  commissions?: { enabled?: boolean };
  sections?: Section[];
  sponsor?: Record<string, unknown>;
};

type Work = { name?: string };

function slug(name: string) {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function served(path: string) {
  const norm = path.replace(/\\/g, "/");
  const i = norm.lastIndexOf("/images/projects/");
  return i === -1 ? "" : norm.slice(i);
}

function media(name: string) {
  const s = slug(name);
  let logo = "";
  let banner = "";
  for (const path of Object.keys(media_files)) {
    const url = served(path);
    const m = url.match(/\/images\/projects\/([^/]+)\/(logo|banner)\.[^.]+$/i);
    if (!m || m[1] !== s) continue;
    if (m[2].toLowerCase() === "logo") logo = url;
    else banner = url;
  }
  return { logo, banner };
}

function str(v: unknown) {
  return v == null ? "" : String(v);
}

function cover_url(raw: string) {
  if (!raw) return "";
  if (raw.startsWith("http") || raw.startsWith("/")) return raw;
  return `/images/games/${raw}`;
}

function tags_of(raw: string[] | string | undefined) {
  if (Array.isArray(raw)) return raw.map((t) => str(t).trim()).filter(Boolean);
  if (typeof raw === "string" && raw.trim()) {
    return raw
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
  }
  return [] as string[];
}

function discord_link(d: string) {
  if (!d) return "";
  if (d.startsWith("http")) return d;
  if (/^\d{16,20}$/.test(d)) return `https://discord.com/users/${d}`;
  return "";
}

function avatar_url(raw: string) {
  if (!raw) return "";
  if (raw.startsWith("http") || raw.startsWith("/")) return raw;
  return `/images/web/${raw}`;
}

const file = parse(data_raw) as FileData;
const basic = file["basic-info"] || {};
const name = str(basic.name).trim() || "tess";
const github = str(basic.github).trim();
const telegram = str(basic.telegram).trim();
const discord = str(basic.discord).trim();
const email = str(basic.email).trim();
const dolls = str(basic.dolls).trim();

const sections = (Array.isArray(file.sections) ? file.sections : [])
  .map((s) => {
    const label = str(s.label).trim();
    const games = (Array.isArray(s.games) ? s.games : [])
      .map((g) => ({
        name: str(g.name).trim(),
        cover: cover_url(str(g.cover).trim()),
        tags: tags_of(g.tags),
      }))
      .filter((g) => g.name);
    return {
      label,
      id: label,
      description: str(s.description).trim(),
      games,
    };
  })
  .filter((s) => s.label && (s.description || s.games.length > 0));

const me = {
  name,
  handle: str(basic.handle).trim() || discord || name,
  greeting: basic.greeting || "hey there",
  avatar: avatar_url(str(basic.avatar).trim()),
  description: str(basic.description).trim(),
  sections,
  telegram,
  discord,
  github,
  dolls,
  email,
  timezone: str(basic.timezone).trim() || "UTC",
  links: {
    projects: "/projects",
    github: github ? `https://github.com/${github}` : "",
    telegram: telegram ? `https://t.me/${telegram}` : "",
    discord: discord_link(discord),
    email: email ? `mailto:${email}` : "",
    dolls: dolls ? `https://dol.ls/${dolls}` : "",
  },
  commissions: {
    enabled: file.commissions?.enabled !== false,
  },
};

if (!str(basic.name).trim()) throw new Error("static/data/data.yaml");

const info = parse(info_raw) as Info & { skills?: Skills };

function listed(items: Item[] | undefined) {
  return (items || []).map((item) => {
    // shortcut: yaml version only, restore the github commit lookup if versions go stale
    const version =
      item.version == null || item.version === ""
        ? ""
        : String(item.version).trim();
    return { ...item, ...media(item.name), version };
  });
}

const raw_projects = parse(projects_raw) as Data;

const projects: Data = {
  projects: listed(raw_projects.projects),
  small: listed(raw_projects.small),
  contributions: listed(raw_projects.contributions),
  older: listed(raw_projects.older),
};

const sponsor_url = typeof __SPONSOR_URL__ === "string" ? __SPONSOR_URL__ : "";

const sponsor = {
  ...(file.sponsor ?? {}),
  url: sponsor_url,
};

const commission_file = parse(commission_raw) as { work?: Work };

const commission = {
  ...commission_file,
  work: commission_file.work?.name
    ? { ...commission_file.work, ...media(commission_file.work.name) }
    : commission_file.work,
};

export { me, info, projects, sponsor, commission };
