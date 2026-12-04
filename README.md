# egirl v2

A minimalistic portfolio website, free to download, use, and modify. v1 was disbanded this is the replacement.

Licensed under [MIT](LICENSE). Updates will be committed here as the project grows. I will not provide support or maintain custom use cases or accept contributions, as this is my personal project and portfolio.

## tools

### music

Live “now playing” and lyrics:

- **Spotify API** — current track, progress, play/pause
- **[Musixmatch](https://www.musixmatch.com/)** — synced lyrics (word-level when available)
- **spdrm** — downloads the Spotify track as ogg for local streaming with the lyrics

Stats (top tracks, albums, artists, loved tracks, scrobble count):

- **Last.fm web scraper** — scrapes your public Last.fm profile pages (no API key needed)
- **Spotify search** — enriches Last.fm data with high-res artwork, canvas videos, and artist banners

#### Last.fm setup

The scraper reads your public Last.fm profile HTML. It needs your Last.fm session cookie to bypass Fastly CDN bot detection.

1. Log into [last.fm](https://www.last.fm) in your browser
2. Open DevTools → Application → Cookies → `https://www.last.fm`
3. Copy the values of `sessionid` and `csrftoken`
4. Set `LASTFM_COOKIE` in `.env`:
   ```
   LASTFM_COOKIE=sessionid=YOUR_SESSION_ID; csrftoken=YOUR_CSRF_TOKEN
   ```

The session cookie lasts as long as you stay logged in (weeks to months). The csrf token lasts ~1 year. If stats stop loading, re-export the cookies.

#### Proxy (production / datacenter servers)

Last.fm's CDN (Fastly) blocks datacenter IPs. If your server gets 406 errors or empty stats, set a residential proxy:

```
PROXY=http://user:pass@host:port
```

The production build runs a Python relay (`lfm-relay.py`) that routes Last.fm requests through the proxy using Python's HTTP client, which gets better treatment from proxy providers than Bun's fetch on datacenter servers. This starts automatically via `nixpacks.toml`. Locally you don't need it — Bun fetches Last.fm directly.


## Getting started

1. install [bun](https://bun.sh/)
2. rename `.env.example` to `.env`and add the variables
3. run:

```bash     
bun install
bun dev # bun build > bun start for production
```

Open at [localhost:2000](http://localhost:2000).

## Stack

- [Astro](https://astro.build) 7.3
- [React](https://react.dev) 19
- [Tailwind CSS](https://tailwindcss.com) 4
- [Bun](https://bun.sh) 1.3

## Support

feel free to support me or the project on ko-fi:

[![ko-fi](https://ko-fi.com/img/githubbutton_sm.svg)](https://ko-fi.com/E1E01DZ4X3)
