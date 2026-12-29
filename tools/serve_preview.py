#!/usr/bin/env python3
"""Zero-dependency local preview server with full HTTP Range (206 Partial Content) support
so HTML5 <video> and <audio> timeline seeking works cleanly in every browser.
"""
import argparse
import functools
import http.server
import os
import re
from pathlib import Path

RANGE_RE = re.compile(r"bytes=(\d*)-(\d*)")


class RangeRequestHandler(http.server.SimpleHTTPRequestHandler):
    def send_head(self):
        path = self.translate_path(self.path)
        if os.path.isdir(path):
            parts = self.path.split("?", 1)
            if not parts[0].endswith("/"):
                self.send_response(301)
                new_url = parts[0] + "/" + ("?" + parts[1] if len(parts) > 1 else "")
                self.send_header("Location", new_url)
                self.end_headers()
                return None
            for index in ("index.html", "index.htm"):
                idx = os.path.join(path, index)
                if os.path.exists(idx):
                    path = idx
                    break
            else:
                return super().send_head()

        if not os.path.isfile(path):
            return super().send_head()

        ctype = self.guess_type(path)
        fs_size = os.path.getsize(path)
        range_hdr = self.headers.get("Range")

        if range_hdr:
            m = RANGE_RE.match(range_hdr.strip())
            if m:
                start_s, end_s = m.group(1), m.group(2)
                if start_s == "" and end_s:
                    length = int(end_s)
                    start = max(0, fs_size - length)
                    end = fs_size - 1
                else:
                    start = int(start_s) if start_s else 0
                    end = int(end_s) if end_s else fs_size - 1
                if start >= fs_size or start > end:
                    self.send_response(416)
                    self.send_header("Content-Range", f"bytes */{fs_size}")
                    self.end_headers()
                    return None
                end = min(end, fs_size - 1)
                length = end - start + 1
                f = open(path, "rb")
                f.seek(start)
                self.send_response(206)
                self.send_header("Content-Type", ctype)
                self.send_header("Accept-Ranges", "bytes")
                self.send_header("Content-Range", f"bytes {start}-{end}/{fs_size}")
                self.send_header("Content-Length", str(length))
                self.send_header("Cache-Control", "no-cache")
                self.end_headers()
                self._range_remaining = length
                return f

        f = open(path, "rb")
        self.send_response(200)
        self.send_header("Content-Type", ctype)
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Content-Length", str(fs_size))
        self.send_header("Cache-Control", "no-cache")
        self.end_headers()
        self._range_remaining = None
        return f

    def copyfile(self, source, outputfile):
        rem = getattr(self, "_range_remaining", None)
        if rem is None:
            return super().copyfile(source, outputfile)
        bufsize = 64 * 1024
        while rem > 0:
            chunk = source.read(min(bufsize, rem))
            if not chunk:
                break
            try:
                outputfile.write(chunk)
            except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
                break
            rem -= len(chunk)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", type=int, default=8080)
    ap.add_argument("--bind", default="127.0.0.1")
    ap.add_argument("--dir", default=str(Path(__file__).resolve().parent.parent / "dist"))
    args = ap.parse_args()
    handler = functools.partial(RangeRequestHandler, directory=args.dir)
    srv = http.server.ThreadingHTTPServer((args.bind, args.port), handler)
    print(f"Range-enabled preview server running at http://{args.bind}:{args.port}/ -> {args.dir}", flush=True)
    srv.serve_forever()


if __name__ == "__main__":
    main()
