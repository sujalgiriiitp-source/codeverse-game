"""Serve the included production game locally using only Python's standard library."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import argparse

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Play the included CodeVerse production build")
    parser.add_argument("--port", type=int, default=5173)
    args = parser.parse_args()
    game_directory = Path(__file__).resolve().parent / "dist"
    if not (game_directory / "index.html").exists():
        raise SystemExit("Production build missing. Run npm ci and npm run build first.")
    handler = partial(SimpleHTTPRequestHandler, directory=str(game_directory))
    with ThreadingHTTPServer(("127.0.0.1", args.port), handler) as server:
        print(f"CodeVerse is ready: http://127.0.0.1:{args.port}/", flush=True)
        print("Open the URL in a browser with WebGL 2. Press Ctrl+C to stop.", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
