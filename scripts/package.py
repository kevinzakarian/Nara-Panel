"""Create a source release with optional verified Linux cores. Never include databases or local credentials."""
from pathlib import Path
import argparse
import hashlib
import json
import re
import tarfile

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--with-cores', action='store_true', help='Include both pinned Linux core archives')
args = parser.parse_args()
root = Path(__file__).resolve().parent.parent
release = json.loads((root / "release.json").read_text())
version, core_version = release["version"], release["core_version"]
if version != core_version and not re.fullmatch(re.escape(core_version) + r"\.[1-9][0-9]{0,5}", version):
    raise SystemExit("Panel release version must match its core, optionally followed by a positive panel revision.")
manifest = json.loads((root / "core-release.json").read_text())
build = json.loads((root / "core-build.json").read_text())
if manifest["version"] != core_version or any(manifest[k] != build[k] for k in ("version","upstream_commit","release_tag")):
    raise SystemExit("The panel release and compatible core manifest must specify the same core version.")
output = root / "dist"
output.mkdir(exist_ok=True)
variant = "linux" if args.with_cores else "source"
archive = output / f"nara-panel_{version}_{variant}.tar.gz"
included = ["core-bundles/README.md", "core-build.json", "core-release.json", ".github", "nara", "web", "tests", "scripts", "deploy", "screenshots", "README.md", "API.md", "SECURITY_REVIEW.md", "INSTALL.fa.md", "release.json",
            "package.json", "package-lock.json", "FEATURE_REVIEW.md", "VERIFICATION.md", "LICENSE", "requirements.txt", "Dockerfile", "compose.yaml", "install.sh", "update.sh", ".dockerignore", ".gitignore"]
if args.with_cores:
    for arch in ("amd64", "arm64"):
        item = manifest["assets"]["linux-" + arch]
        name = f"nara-sing-box-{core_version}-linux-{arch}.tar.gz"
        path = root / "core-bundles" / name
        if (item["name"] != name or path.is_symlink() or not path.is_file()
                or hashlib.sha256(path.read_bytes()).hexdigest() != item["sha256"]):
            raise SystemExit(f"Missing or mismatched Linux {arch} archive")
        included.append("core-bundles/" + name)
with tarfile.open(archive, "w:gz") as bundle:
    for name in included:
        path = root / name
        entries = sorted(path.rglob("*")) if path.is_dir() else [path]
        for entry in entries:
            if entry.is_file() and "__pycache__" not in entry.parts and entry.suffix != ".pyc":
                bundle.add(entry, arcname=str(Path("nara-panel") / entry.relative_to(root)), recursive=False)
digest = hashlib.sha256(archive.read_bytes()).hexdigest()
(output / (archive.name + ".sha256" if args.with_cores else "SHA256SUMS")).write_text(digest + "  " + archive.name + "\n")
print(archive)
