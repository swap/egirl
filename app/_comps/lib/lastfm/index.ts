import {
  scrape_top,
  scrape_loved,
  scrape_profile,
  scrape_history,
  type ScrapedRow,
} from "./scrape";

const LFM_TRACKS = 16;
const LFM_ALBUMS = 20;
const LFM_ARTISTS = 52;
const LFM_LOVED = 200;

type Entry = {
  name: string;
  artist: string;
  url: string;
  image: string;
  banner?: string;
  video: string;
  plays: number;
  album?: string;
  year?: number;
  secs?: number;
};

type Artist = {
  name: string;
  artist: string;
  url: string;
  image: string;
  banner: string;
  video: string;
  plays: number;
};

type HistoryPoint = {
  from: number;
  to: number;
  scrobbles: number;
  artists: number;
  albums: number;
  tracks: number;
};

function to_entry(row: ScrapedRow): Entry {
  return {
    name: row.name,
    artist: row.artist,
    url: row.url,
    image: row.image,
    video: "",
    plays: row.plays,
  };
}

function lfm_period() {
  const raw = (process.env.LASTFM_PERIOD || "").trim().toLowerCase();
  if (raw === "1m") return "1month";
  if (raw === "1y") return "12month";
  return "overall";
}

async function get_tracks(): Promise<Entry[]> {
  const rows = await scrape_top("tracks", lfm_period(), LFM_TRACKS + 20);
  return rows.map(to_entry);
}

async function get_albums(): Promise<Entry[]> {
  const rows = await scrape_top("albums", lfm_period(), LFM_ALBUMS + 20);
  return rows.map(to_entry);
}

async function get_all_albums(): Promise<Entry[]> {
  const rows = await scrape_top("albums", "overall", 20);
  return rows.map(to_entry);
}

async function get_artists(period = "overall"): Promise<Artist[]> {
  const rows = await scrape_top("artists", period, LFM_ARTISTS + 20);
  return rows.map((row) => ({
    name: row.name,
    artist: row.artist,
    url: row.url,
    image: row.image,
    banner: "",
    video: "",
    plays: row.plays,
  }));
}

async function get_loved(): Promise<Entry[]> {
  const rows = await scrape_loved(LFM_LOVED);
  return rows.map(to_entry);
}

async function get_plays(): Promise<{
  total: number;
  month: number;
  artists: number;
  albums: number;
  tracks: number;
}> {
  const profile = await scrape_profile();
  return {
    total: profile.scrobbles,
    month: 0,
    artists: profile.artists,
    albums: 0,
    tracks: 0,
  };
}

async function get_history(): Promise<HistoryPoint[]> {
  const weeks = await scrape_history(12);
  return weeks.map((w) => ({
    from: w.from,
    to: w.to,
    scrobbles: w.scrobbles,
    artists: 0,
    albums: 0,
    tracks: 0,
  }));
}

export {
  get_tracks,
  get_albums,
  get_all_albums,
  get_artists,
  get_loved,
  get_plays,
  get_history,
  lfm_period,
};
export type { Entry, Artist, HistoryPoint };
