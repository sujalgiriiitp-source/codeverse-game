"""Package committed CodeVerse source/builds/history without runtime data or secrets."""
from datetime import datetime, timezone
from io import BytesIO
from pathlib import Path
import argparse
import hashlib
import json
import subprocess
import tarfile
import tempfile
import zipfile

parser = argparse.ArgumentParser()
parser.add_argument("output", type=Path)
args = parser.parse_args()
root = Path(__file__).resolve().parents[1]


def git(*arguments):
    return subprocess.check_output(["git", *arguments], cwd=root)


if git("status", "--porcelain").strip():
    raise SystemExit("Commit the reviewed source before packaging.")
for required in ["dist/index.html", "build-server/index.mjs"]:
    if not (root / required).is_file():
        raise SystemExit("Build frontend and backend before packaging.")

commit = git("rev-parse", "HEAD").decode().strip()
tree = git("rev-parse", "HEAD^{tree}").decode().strip()
version = json.loads((root / "package.json").read_text())["version"]
release = {
    "project": "CodeVerse",
    "phase": 8,
    "version": version,
    "createdAt": datetime.now(timezone.utc).isoformat(),
    "localCommit": commit,
    "tree": tree,
    "branch": git("branch", "--show-current").decode().strip(),
    "repository": "https://github.com/sujalgiriiitp-source/codeverse-game",
    "remotePhase8Head": "3d227bce85b0684697b95fdb271e02cfc9c9fad3",
    "remoteUploadStatus": "blocked_by_automatic_approval_review_pending_destination_approval",
    "phase8Frontend": None,
    "phase8Backend": None,
    "deploymentStatus": "prepared_only_not_provisioned",
    "tests": {"full": 229, "fullPassed": 229, "championship": 19, "championshipPassed": 19},
    "renderedPhase8Gameplay": "not_verified",
    "android": "not_verified",
    "databaseBackup": "not_performed",
    "databaseRestore": "not_performed",
    "secretsIncluded": False,
}
args.output.parent.mkdir(parents=True, exist_ok=True)
prefix = "CodeVerse_Phase8/"
with tempfile.TemporaryDirectory(prefix="codeverse-phase8-package-") as temporary:
    bundle = Path(temporary) / "codeverse-history.bundle"
    subprocess.run(["git", "bundle", "create", str(bundle), "--all"], cwd=root, check=True, capture_output=True)
    subprocess.run(["git", "bundle", "verify", str(bundle)], cwd=root, check=True, capture_output=True)
    with zipfile.ZipFile(args.output, "w", zipfile.ZIP_DEFLATED, compresslevel=7) as archive:
        with tarfile.open(fileobj=BytesIO(git("archive", "--format=tar", "HEAD"))) as source:
            for entry in source:
                if not entry.isfile():
                    continue
                path = Path(entry.name)
                if any(part in {"node_modules", ".git", ".codeverse-data", ".local-data"} for part in path.parts):
                    raise SystemExit("Unexpected runtime content in source archive.")
                if path.name.startswith(".env") and path.name != ".env.example":
                    raise SystemExit("Unexpected environment file in source archive.")
                archive.writestr(prefix + entry.name, source.extractfile(entry).read())
        for folder in ["dist", "build-server"]:
            for path in sorted((root / folder).rglob("*")):
                if path.is_file():
                    archive.write(path, prefix + path.relative_to(root).as_posix())
        archive.write(bundle, prefix + bundle.name)
        archive.writestr(prefix + "RELEASE.json", json.dumps(release, indent=2) + "\n")
        archive.writestr(prefix + "START_HERE.txt", """CodeVerse Phase 8: tested local championship milestone.

Read README.md and docs/PHASE8_REPORT.md for exact scope and evidence.
Prebuilt frontend: python3 PLAY_GAME.py
Development: Node 24; npm ci; npm run dev:server; separately npm run dev
Tests: npm test or npm run test:championships

Two independent accounts can form a real private tournament locally.
In PROFILE set backend http://localhost:8080 when using the packaged build.
The packaged default staging hostname is proposed only and is NOT live.
No Phase 8 cloud deployment, GitHub upload or backup success is claimed.
See docs/PHASE8_DEPLOYMENT_PLAN.md for the exact additional resource proposal.

No preview key, password, database dump, active account fixture, node_modules
or existing account database is included. Runtime test fixture passwords in
automated source tests are local-only examples, not hosted account secrets.
Rendered Phase 8 WebGL, actual Android and hosted acceptance remain pending.
""")

with zipfile.ZipFile(args.output) as archive:
    if archive.testzip() is not None:
        raise SystemExit("Archive integrity failure.")
    names = archive.namelist()
    if any(".." in Path(name).parts for name in names):
        raise SystemExit("Invalid archive path.")
    for required in ["src/App.tsx", "server/championships/engine.ts", "server/migrations/005_championships.sql", "tests/championships-network.test.ts", "dist/index.html", "build-server/index.mjs", "codeverse-history.bundle", "RELEASE.json"]:
        if prefix + required not in names:
            raise SystemExit("Required release entry missing: " + required)

result = {**release, "file": args.output.name, "bytes": args.output.stat().st_size, "files": len(names), "sha256": hashlib.sha256(args.output.read_bytes()).hexdigest(), "zipIntegrity": "PASS", "gitBundleVerified": True}
args.output.with_suffix(".metadata.json").write_text(json.dumps(result, indent=2) + "\n")
print(json.dumps(result))
