# Local Linux core archives

The bundled installer includes the two Linux archives named in `core-release.json`.
The downloader checks the archive, architecture, build metadata and payload hashes
before installation. A damaged local archive fails installation without switching sources.
The source-only package downloads the corresponding published NARA release instead.
