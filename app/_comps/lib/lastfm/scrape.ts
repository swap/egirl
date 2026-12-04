const LFM_USER = process.env.LASTFM_USER!;
const LFM_COOKIE = process.env.LASTFM_COOKIE || "";
const LFM_PROXY = process.env.PROXY || "";
const LFM_RELAY = LFM_PROXY ? "http://127.0.0.1:4002" : "";

const BASE_DIRECT = "https://www.last.fm";
const BASE = LFM_RELAY || BASE_DIRECT;

async function lfm_page(path: string, retries = 5): Promise<string> {
  const url = `${BASE}${path}`;
  const headers: Record<string, string> = {
    "User-Agent":
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    Accept: "text/html,application/xhtml+xml",
    "Accept-Language": "en-US,en;q=0.9",
  };
  if (!LFM_RELAY && LFM_COOKIE) headers.Cookie = LFM_COOKIE;
  const opts: RequestInit & { proxy?: string } = { headers };
  if (!LFM_RELAY && LFM_PROXY) opts.proxy = LFM_PROXY;
  for (let i = 0; i <= retries; i++) {
    const res = await fetch(url, opts);
    if (res.ok) {
      const text = await res.text();
      if (text.includes("<title>Client Challenge</title>") && i < retries) {
        await new Promise((r) => setTimeout(r, 1500 * (i + 1)));
        continue;
      }
      return text;
    }
    if (res.status === 406) {
      throw new Error(
        "lastfm 406: fastly blocked this IP. set PROXY to a residential proxy",
      );
    }
    if ((res.status === 503 || res.status === 600) && i < retries) {
      await new Promise((r) => setTimeout(r, 1500 * (i + 1)));
      continue;
    }
    if (res.status === 403 || res.status === 429) {
      throw new Error(`lastfm blocked (${res.status})`);
    }
    throw new Error(`lastfm ${res.status}`);
  }
  throw new Error("lastfm unreachable");
}

function lfm_img_big(url: string) {
  if (!url) return "";
  if (url.includes("2a96cbd8b46e442fc41c2b86b821562f")) return "";
  return url.replace(/\/i\/u\/\w+\//, "/i/u/300x300/");
}

function decode_html(s: string) {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&#x2F;/g, "/")
    .replace(/<[^>]*>/g, "")
    .trim();
}

function extract_num(text: string) {
  return parseInt(text.replace(/[^\d]/g, ""), 10) || 0;
}

type ScrapedRow = {
  name: string;
  artist: string;
  url: string;
  image: string;
  plays: number;
};

function parse_chartlist(html: string, is_artist = false): ScrapedRow[] {
  const out: ScrapedRow[] = [];
  const row_re =
    /<tr[^>]*class="[^"]*chartlist-row[^"]*"[^>]*>([\s\S]*?)<\/tr>/g;
  let m;
  while ((m = row_re.exec(html)) !== null) {
    const row = m[1];

    let name = "";
    let track_url = "";
    const name_cell = row.match(
      /class="[^"]*chartlist-name[^"]*"[^>]*>([\s\S]*?)<\/td>/,
    );
    if (name_cell) {
      const link = name_cell[1].match(/<a[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/);
      if (link) {
        track_url = link[1];
        name = decode_html(link[2]);
      }
    }

    let artist = "";
    if (is_artist) {
      artist = name;
    } else {
      const artist_cell = row.match(
        /class="[^"]*chartlist-artist[^"]*"[^>]*>([\s\S]*?)<\/td>/,
      );
      if (artist_cell) {
        const link = artist_cell[1].match(/<a[^>]*href="[^"]*"[^>]*>([\s\S]*?)<\/a>/);
        if (link) artist = decode_html(link[1]);
      }
    }

    let image = "";
    const img_m = row.match(
      /src="(https:\/\/lastfm[^"]*\.(jpg|png|gif|webp)[^"]*)"/i,
    );
    if (img_m) image = lfm_img_big(img_m[1]);

    let plays = 0;
    const plays_m = row.match(
      /chartlist-count-bar-value[^>]*>([\s\S]*?)</,
    );
    if (plays_m) plays = extract_num(plays_m[1]);

    if (name) {
      out.push({
        name,
        artist: artist || name,
        url: track_url.startsWith("/") ? `${BASE_DIRECT}${track_url}` : track_url,
        image,
        plays,
      });
    }
  }
  return out;
}

type ProfileInfo = {
  scrobbles: number;
  artists: number;
  loved: number;
  avatar: string;
  display_name: string;
  registered: string;
};

function parse_profile(html: string): ProfileInfo {
  const meta: string[] = [];
  const meta_re =
    /class="[^"]*header-metadata-display[^"]*"[^>]*>([\s\S]*?)<\//g;
  let m;
  while ((m = meta_re.exec(html)) !== null) meta.push(m[1]);

  const scrobbles = meta[0] ? extract_num(meta[0]) : 0;
  const artists = meta[1] ? extract_num(meta[1]) : 0;
  const loved = meta[2] ? extract_num(meta[2]) : 0;

  const avatar_m = html.match(
    /class="[^"]*header-avatar[^"]*"[\s\S]*?<img[^>]*src="([^"]*)"/,
  );
  const avatar = avatar_m?.[1] || "";

  const name_m = html.match(
    /class="[^"]*header-title-display-name[^"]*"[^>]*>([\s\S]*?)</,
  );
  const display_name = name_m ? decode_html(name_m[1]) : "";

  const since_m = html.match(/scrobbling since\s+([\s\S]*?)</i);
  const registered = since_m ? since_m[1].trim() : "";

  return { scrobbles, artists, loved, avatar, display_name, registered };
}

function parse_pagination(html: string): number {
  const pages: number[] = [];
  const re = /class="[^"]*pagination[^"]*"[\s\S]*?<\/nav>/;
  const nav = html.match(re)?.[0] || "";
  const link_re = /\?page=(\d+)/g;
  let m;
  while ((m = link_re.exec(nav)) !== null) pages.push(parseInt(m[1], 10));
  return pages.length ? Math.max(...pages) : 1;
}

function period_preset(period: string): string {
  switch (period) {
    case "7day":
      return "LAST_7_DAYS";
    case "1month":
      return "LAST_30_DAYS";
    case "3month":
      return "LAST_90_DAYS";
    case "6month":
      return "LAST_180_DAYS";
    case "12month":
      return "LAST_365_DAYS";
    default:
      return "";
  }
}

async function scrape_top(
  kind: "artists" | "albums" | "tracks",
  period: string,
  limit: number,
): Promise<ScrapedRow[]> {
  const preset = period_preset(period);
  const qs = preset ? `?date_preset=${preset}` : "";
  const html = await lfm_page(`/user/${LFM_USER}/library/${kind}${qs}`);
  let rows = parse_chartlist(html, kind === "artists");

  if (rows.length < limit) {
    const pages = Math.min(parse_pagination(html), Math.ceil(limit / 50));
    for (let p = 2; p <= pages && rows.length < limit; p++) {
      try {
        const page_html = await lfm_page(
          `/user/${LFM_USER}/library/${kind}${qs}${qs ? "&" : "?"}page=${p}`,
        );
        rows = rows.concat(parse_chartlist(page_html, kind === "artists"));
      } catch {
        break;
      }
    }
  }

  return rows.slice(0, limit);
}

async function scrape_loved(limit: number): Promise<ScrapedRow[]> {
  let rows: ScrapedRow[] = [];
  const max_pages = Math.ceil(limit / 50);

  for (let p = 1; p <= max_pages; p++) {
    try {
      const qs = p > 1 ? `?page=${p}` : "";
      const html = await lfm_page(`/user/${LFM_USER}/loved${qs}`);
      const page = parse_chartlist(html);
      if (!page.length) break;
      rows = rows.concat(page);
      if (rows.length >= limit) break;
      if (parse_pagination(html) <= p) break;
    } catch {
      break;
    }
  }

  return rows.slice(0, limit);
}

async function scrape_profile(): Promise<ProfileInfo> {
  const html = await lfm_page(`/user/${LFM_USER}`);
  return parse_profile(html);
}

type WeekPoint = { from: number; to: number; scrobbles: number };

function week_ranges(weeks: number): { from: string; to: string; ts_from: number; ts_to: number }[] {
  const now = new Date();
  const day = now.getUTCDay();
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - day));
  const ranges = [];
  for (let i = 0; i < weeks; i++) {
    const to = new Date(end.getTime() - i * 7 * 86400000);
    const from = new Date(to.getTime() - 7 * 86400000);
    const fmt = (d: Date) =>
      `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
    ranges.push({
      from: fmt(from),
      to: fmt(to),
      ts_from: Math.floor(from.getTime() / 1000),
      ts_to: Math.floor(to.getTime() / 1000),
    });
  }
  return ranges;
}

function sum_plays(html: string): number {
  let total = 0;
  const re = /chartlist-count-bar-value[^>]*>([\s\S]*?)</g;
  let m;
  while ((m = re.exec(html)) !== null) {
    total += parseInt(m[1].replace(/[^\d]/g, ""), 10) || 0;
  }
  return total;
}

async function scrape_history(weeks = 12): Promise<WeekPoint[]> {
  const ranges = week_ranges(weeks);
  const points: WeekPoint[] = [];
  for (const r of ranges) {
    try {
      const html = await lfm_page(
        `/user/${LFM_USER}/library/tracks?from=${r.from}&to=${r.to}`,
      );
      points.push({ from: r.ts_from, to: r.ts_to, scrobbles: sum_plays(html) });
    } catch {
      points.push({ from: r.ts_from, to: r.ts_to, scrobbles: 0 });
    }
  }
  return points.reverse();
}

export {
  scrape_top,
  scrape_loved,
  scrape_profile,
  scrape_history,
  lfm_page,
  parse_chartlist,
  lfm_img_big,
  period_preset,
};
export type { ScrapedRow, ProfileInfo, WeekPoint };
