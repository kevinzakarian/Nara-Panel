"""Pin the two native CI artifacts before testing or packaging a release."""
import argparse
import hashlib
import json
from pathlib import Path
import tarfile


def stage(root, directory, revision):
    build = json.loads((root / 'core-build.json').read_text())
    manifest = {key: build[key] for key in ('version', 'upstream_commit', 'release_tag')}
    assets = manifest['assets'] = {}
    for arch in ('amd64', 'arm64'):
        name = f"nara-sing-box-{build['version']}-linux-{arch}.tar.gz"
        archive = directory / name
        digest = hashlib.sha256(archive.read_bytes()).hexdigest()
        if (directory / (name + '.sha256')).read_text().split() != [digest, name]:
            raise ValueError(f'Archive checksum mismatch for {arch}')
        with tarfile.open(archive, 'r:gz') as bundle:
            metadata = json.load(bundle.extractfile('build.json'))
        expected = {**build, 'architecture': arch, 'os': 'linux', 'nara_revision': revision}
        if any(metadata.get(key) != value for key, value in expected.items()):
            raise ValueError(f'Unexpected build provenance for {arch}')
        assets['linux-' + arch] = {'name': name, 'sha256': digest}
    (root / 'core-release.json').write_text(json.dumps(manifest, indent=2) + '\n')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--directory', type=Path, default=Path('core-bundles'))
    parser.add_argument('--revision', required=True)
    args = parser.parse_args()
    stage(Path(__file__).resolve().parent.parent, args.directory, args.revision)
