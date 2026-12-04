import http.server, urllib.request, urllib.error, sys, os, time

PROXY_URL = os.environ.get('PROXY', '')
LFM_COOKIE = os.environ.get('LASTFM_COOKIE', '')
PORT = 4002
MAX_RETRIES = 12

UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'

if PROXY_URL:
    opener = urllib.request.build_opener(
        urllib.request.ProxyHandler({'https': PROXY_URL, 'http': PROXY_URL})
    )
else:
    opener = urllib.request.build_opener()

class H(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        url = f'https://www.last.fm{self.path}'
        hdrs = {
            'User-Agent': UA,
            'Accept': 'text/html,application/xhtml+xml',
            'Accept-Language': 'en-US,en;q=0.9',
        }
        if LFM_COOKIE:
            hdrs['Cookie'] = LFM_COOKIE
        for i in range(MAX_RETRIES):
            try:
                res = opener.open(urllib.request.Request(url, headers=hdrs), timeout=15)
                body = res.read()
                text = body.decode('utf-8', errors='replace')
                if 'Client Challenge' in text and i < MAX_RETRIES - 1:
                    time.sleep(1)
                    continue
                self.send_response(200)
                self.send_header('Content-Type', 'text/html; charset=utf-8')
                self.end_headers()
                self.wfile.write(body)
                return
            except urllib.error.HTTPError as e:
                if e.code in (406, 503, 600) and i < MAX_RETRIES - 1:
                    time.sleep(1)
                    continue
                self.send_response(e.code)
                self.end_headers()
                return
            except Exception:
                if i < MAX_RETRIES - 1:
                    time.sleep(1)
                    continue
                self.send_response(502)
                self.end_headers()
                return
        self.send_response(502)
        self.end_headers()

    def log_message(self, fmt, *args):
        pass

print(f'lfm-relay :{PORT}', flush=True)
http.server.HTTPServer(('127.0.0.1', PORT), H).serve_forever()
