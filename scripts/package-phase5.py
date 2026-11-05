"""Package committed CodeVerse source, verified builds and Git history; never private access files."""
from pathlib import Path
from io import BytesIO
import hashlib, json, subprocess, tarfile, zipfile, argparse, tempfile

parser=argparse.ArgumentParser()
parser.add_argument('output',type=Path)
args=parser.parse_args()
root=Path(__file__).resolve().parents[1]
def git(*args):
    return subprocess.check_output(['git',*args],cwd=root)
if git('status','--porcelain').strip():
    raise SystemExit('Commit the intended source before packaging.')
for name in ['dist/index.html','build-server/index.mjs']:
    if not (root/name).is_file():
        raise SystemExit('Run npm run build:all before packaging.')
commit=git('rev-parse','HEAD').decode().strip()
args.output.parent.mkdir(parents=True,exist_ok=True)
prefix='CodeVerse_Phase5/'
with tempfile.TemporaryDirectory(prefix='codeverse-package-') as temporary:
    bundle=Path(temporary)/'codeverse-history.bundle'
    subprocess.run(['git','bundle','create',str(bundle),'--all'],cwd=root,check=True,capture_output=True)
    with zipfile.ZipFile(args.output,'w',zipfile.ZIP_DEFLATED,compresslevel=7) as archive:
        with tarfile.open(fileobj=BytesIO(git('archive','--format=tar','HEAD'))) as source:
            for entry in source:
                if entry.isfile():
                    name=entry.name
                    if any(part in ['node_modules','.git','.codeverse-data','.local-data'] for part in Path(name).parts) or (Path(name).name.startswith('.env') and Path(name).name!='.env.example'):
                        raise SystemExit('Unexpected private/runtime content in source archive.')
                    archive.writestr(prefix+name,source.extractfile(entry).read())
        for folder in ['dist','build-server']:
            for path in sorted((root/folder).rglob('*')):
                if path.is_file():
                    archive.write(path,prefix+path.relative_to(root).as_posix())
        archive.write(bundle,prefix+'codeverse-history.bundle')
        archive.writestr(prefix+'RELEASE_COMMIT.txt',commit+'\nSee docs/PHASE5_DEPLOYMENT_RESULT.md for equivalent remote history and runtime deployment commits.\n')
        archive.writestr(prefix+'START_HERE.txt','CodeVerse Phase 5 AlgoArena staging milestone.\n\nPrebuilt frontend: python3 PLAY_GAME.py\nMultiplayer backend: Node 24; npm ci; npm run start:server\nFrontend development: npm run dev\nTests: npm test\n\nHosted private preview and access instructions are supplied separately. No invitation key, account password, database or node_modules is included. Frontend public default points to the isolated private staging backend. Set backend address in Profile when testing locally.\n\nRead README.md and docs/PHASE5_REPORT.md for exact verified scope and limitations. Android, broad human capacity and full browser PvP/revive remain unverified.\n')
with zipfile.ZipFile(args.output) as archive:
    assert archive.testzip() is None
    names=archive.namelist()
    assert all('..' not in Path(name).parts for name in names)
    for required in ['src/App.tsx','server/arena/simulation.ts','server/migrations/002_algoarena.sql','dist/index.html','build-server/index.mjs','codeverse-history.bundle','RELEASE_COMMIT.txt']:
        assert prefix+required in names
report={'file':args.output.name,'bytes':args.output.stat().st_size,'files':len(names),'sha256':hashlib.sha256(args.output.read_bytes()).hexdigest(),'sourceCommit':commit,'zipIntegrity':'PASS','privateAccessIncluded':False}
args.output.with_suffix('.metadata.json').write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps(report))
