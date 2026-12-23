# NARA Panel 1.14.11.1 verification

Local run on 23 December 2026 using macOS arm64, Python 3.12.16, grpcio 1.86.1, OpenSSL 3.5.10, Node.js 26.15.0 and Caddy 2.11.9.

| Suite | Passed | Failed | Skipped |
| --- | ---: | ---: | ---: |
| Python unittest | 372 | 0 | 0 |
| Node.js test runner | 189 | 0 | 0 |
| Total | 561 | 0 | 0 |

## Runtime and upgrade checks

- Built the macOS arm64 accounting core from [Sing-box v1.14.11](https://github.com/SagerNet/sing-box/tree/dd41fd809165ededc39f55d8017713cc7a223b30) with Go 1.27.1, upstream platform tags and `with_v2ray_api`. Go module verification passed. The configuration schema and English field help were regenerated from the matching official binary and source.
- Tests used local accounts and loopback listeners for real connection, quota, accounting, presence, configuration and HTTPS checks. The full Python run took 176.519 seconds.
- A separate launch check used isolated databases and both HTTP listeners. The installer accepted a healthy running core and an intentionally stopped core. It rejected a missing executable when the database required autostart.
- Regression tests cover loss of readiness, an incorrect panel version, failed restore after final traffic collection, SQLite transaction failure, preservation of both message queues, disabled legacy CCM and OCM records, and numeric route delays.
- Calendar tests cover Tehran, Kathmandu, St. John's and UTC across a shared week and month boundary. New data in fractional-offset zones uses 15-minute long-term buckets. For older data, a boundary can be reconstructed while five-minute samples remain. An older UTC hourly total alone cannot reveal the exact split.
- Both Linux builds were cross-compiled with accounting, QUIC and the matching Cronet library. Each local archive passed the installer checks for SHA-256, ELF architecture, upstream revision and payload hashes. Extracted binaries and libraries matched their respective build outputs.
- Shell syntax, `git diff --check` and GitHub Actions syntax checks with actionlint 1.7.12 passed.

## Reproduction

Use a Python virtual environment with `requirements.txt`, a matching platform build of the accounting core, Caddy, OpenSSL and the Node dependencies. Set both executable paths to local files before running the commands.

```sh
export SING_BOX_TEST_BINARY=/absolute/path/to/sing-box
export NARA_TEST_CADDY_BINARIES=/absolute/path/to/caddy
export NARA_TEST_PYTHON="$PWD/.venv/bin/python"
export PYTHONDONTWRITEBYTECODE=1
.venv/bin/python -m unittest discover -s tests -t . -v
npm ci --ignore-scripts
npm test
```

## Scope

The Linux binaries were inspected on macOS. Native Linux execution, a live systemd upgrade, SSH migration and a Docker image build remain unverified for this revision. Push and pull request CI runs the Python and Node suites on Linux amd64 and arm64. Publishing is a separate manual action. This report covers local testing only.
