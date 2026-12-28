# NARA Panel

An independent web panel with English and Persian controls for running **Sing-box on your own Linux server**. Inspired by the NARA OpenWrt project's orange skin, local configuration generation, and validation-before-activation workflow. This is a separate server application; it does not modify the OpenWrt project.

![NARA Panel desktop overview](screenshots/overview-0.11.0.png)

## NARA 1.14.11.7 · Automatic domain detection

When a client connects by IP, NARA can recover the hostname from HTTP Host, TLS SNI or QUIC. In Routing, create a domain, suffix, keyword or regex rule and select its destination. NARA inserts Sniff before the first matching rule in each scope and marks that rule in the panel. Existing manual Sniff rules remain in place. Logical conditions and inline domain sets are supported. NARA does not inspect external rule set files.

The default ports are 80 and 443 with a 500 ms timeout. Set explicit ports or ranges in the rule for other services. An encrypted or missing hostname can still prevent a match. Existing domain rules gain this behavior when the panel regenerates the core configuration.

## NARA 1.14.11.6 · Network tools, WireGuard and multiple servers

These pages are available to the panel owner. See the [Persian setup guide](INSTALL.fa.md) for enrollment and transfer instructions.

### Network tools

Select a tagged destination (including groups or endpoints) for ipinfo.io exit metadata, [Cloudflare DNS over HTTPS](https://developers.cloudflare.com/1.1.1.1/encryption/dns-over-https/make-api-requests/dns-json/), the gstatic.com HTTPS check or a [Cloudflare transfer sample](https://github.com/cloudflare/speedtest) of 1 MB down and 250 KB up. Providers see the exit address and DNS query if applicable. Samples include setup time. The private authenticated listener permits HTTPS only to the four test hosts.

The server path supports ping, one TCP port, HTTPS HEAD without following redirects, traceroute and an IPv4 MTU estimate up to 1500 bytes for public targets. The resolver observation uses Google's TXT service via the system resolver. Its answer cannot establish device-level DNS privacy. Allow 20 tool requests per minute. Existing Debian/Ubuntu installations need `iputils-ping traceroute dnsutils`. Containers may restrict ICMP.

### WireGuard & WARP

Import up to 20 .conf files as one reviewed batch (1 MiB request maximum). Duplicate private keys are rejected. The single-file editor remains available for individual changes. Check IP, country, latency, routes, groups, DNS references, peers, MTU and current core counters. Only traffic attributed to the endpoint tag appears. These are neither per-peer counters nor handshake data. Enable monitoring in Operations for periodic history. Export requires owner verification and includes private keys. WARP reserved bytes and other nonstandard options require a full panel backup.

### Servers

Register up to 16 trusted public HTTPS panel URLs, including their panel paths. Enrollment uses existing NARA v1 APIs. No agent or additional port is required. Enroll the controller's public panel URL as a node if it hosts accounts too. Use separate expiring keys with the narrowest permissions. Keys are held in the controller's private SQLite database and excluded from portable snapshots. Protect complete backups. Remove obsolete keys on the remote node as well.

| Operation | Required key permissions | Behavior |
| --- | --- | --- |
| Inventory and monitoring | read | Five-minute checks, 24 samples, CPU, aggregate traffic, version, client count, core status and existing resource alert/recovery notifications. |
| Move client | read, clients:write on both | Stage disabled, disable source, then activate destination with remaining bytes and applicable expiry. Issue a new link. A failed transfer can leave a disabled account. Check both sides before retrying. Recurring reset accounts require manual handling. |
| Multi-server JSON | read, secrets:read | Choose the same person's accounts on 2–8 trusted nodes. Each contributes its first eligible managed outbound and keeps its own quota. Only the link digest is stored. Revoke links separately from credentials already downloaded. |
| Rolling panel update | read, panel:manage | Requires managed Linux nodes. Back up first. Each node must report the requested version and running core before the next begins. A failed request or 15-minute deadline halts the queue. Cancelling stops future submissions. |

Use HTTPS for the subscription service. Treat a combined link as a credential. Manual, lowest observed CPU (client count breaks ties), randomized initial selection and client-side URLTest policies distribute default choices at profile refresh or select by latency. An application may retain its cached selection. Established streams stay on their current path. Unavailable profiles are skipped. When none are available the link returns an error.

## Sing-box 1.14.11 and earlier panel features

This revision targets [Sing-box v1.14.11](https://github.com/SagerNet/sing-box/releases/tag/v1.14.11).
### Batch editing and administrator access

- Use **Edit as a batch** on Clients, Inbounds, TLS, Destinations, Routing, DNS or Core features. Save individual record edits, deletions, rule order and core options into a tab-local draft. Add dependencies before references. Review the summary, undo the last edit, discard, or choose **Apply all**. Each preview replays the draft on the current private configuration. Applying a stale revision fails. Reloading or signing out removes the draft. Up to 50 edits per request fit within the 1 MiB body limit. Finish the draft before bulk client actions, generating certificates, sharing credentials or changing server settings.
- The panel validates the combined configuration and applies one revision. A successful batch needs at most one core restart. Unchanged effective configuration, including edits to unreferenced TLS profiles, preserves the live process. A failed launch can require a rollback restart. See [reload and multi-server assessment](FEATURE_REVIEW.md#architecture-review).
- **Administrator → Administrators** lets the owner create up to 32 local accounts, change roles or passwords, disable access and remove accounts. These actions require the current owner password and configured second factor. A viewer sees core status, version, aggregate usage and counts. An operator can also validate the configuration, start the stopped core and stop it. Both roles can change their own password. They have a separate console and password-only login. Use HTTPS and restrict administrative network access. Access changes revoke the affected sessions. Delegated accounts stay on the local server and are excluded from portable backups.

### Operations and interface from 1.14.11.4

- **Operations → Scheduled backups** creates private portable JSON snapshots daily or weekly in the panel time zone. Enablement starts with the next scheduled hour. A missed run is caught up once. Keep 1–90 local copies under `backups/scheduled` independently of the ten manual snapshots. Downloads, immediate runs and changes require administrator verification. Protect the files as credentials. Keep a full server backup before upgrades. Operations settings and history stay on the original server.
- **Destination health** optionally checks up to 24 enabled destinations through the running core every 5–1440 minutes. ipinfo.io sees each exit IP. Review 24 recent samples and select failure, recovery and backup alerts in Notifications. The monitor leaves routes unchanged. Both schedules and remote uploads start disabled.
- **Change history** records configuration edits by section and position. It shows numeric and boolean differences for selected fields and hides private values. The default is 30 days, capped at 500 entries. Zero clears and disables the log.
- Choose **فارسی** in the panel or service page for RTL controls. The browser remembers each origin separately. Technical fields and some messages remain in English. Switch Destinations between cards and a table, search and sort tables, and filter clients by presence, activation, upcoming expiry or exhausted quota.

### Optional encrypted off-site backup

On a systemd installation, install rclone and use `rclone config` to create an S3 or SFTP backend and a [crypt remote](https://rclone.org/crypt/) named `nara` pointing to a dedicated path on that backend. For [SFTP](https://rclone.org/sftp/) set `known_hosts_file` with a verified host key. Use absolute paths readable by the service outside home directories. Install the dedicated config as `/etc/nara-backup.conf` with owner `root:nara-panel` and mode `0640`. Keep recovery keys separately. Enable remote copy in Operations, run a backup, and verify a decrypted restore. NARA uses [copyto](https://rclone.org/commands/rclone_copyto/) and leaves remote retention to the storage operator. Check remote failures and rerun manually.

### Client services from 1.14.11.3

- **Clients → Plans** saves quota, validity, reset period, inbounds, groups and tags as editable defaults for individual or bulk creation. Existing clients keep their settings when plans change.
- **Validity from first traffic** starts on the first positive usage sample. Profile downloads do not start the clock. **Reset traffic every** renews the allowance in fixed 24-hour days, anchored to first traffic for delayed accounts or to configuration time otherwise. Missed periods are caught up when accounting resumes. Resets preserve usage history and expiry. Zero disables either option.
- **Connection format** and the private service page offer `?format=auto`, `mihomo`, `clash` and `happ`. Old URLs and `?format=json` remain Sing-box JSON. Automatic mode uses User-Agent with a JSON fallback. Classic Clash exports VMess and Trojan, Mihomo adds VLESS, AnyTLS, TUIC and Hysteria2. Happ exports Base64-encoded VLESS, VMess and Trojan links. Unsupported combinations can be omitted. An empty selection returns HTTP 406. Use Sing-box for full fidelity.
- **Managed Snell** generates a shared server PSK and uses the account credential as the individual user key. Server versions 5 and 6 export Sing-box clients 4 and 6 respectively. Protect all configuration downloads.
- **Core features → Endpoints** imports WireGuard `.conf` and OpenVPN TLS client `.ovpn` profiles locally (128 KiB maximum). Review inline material, skipped settings and credentials before saving. External files and hooks are never loaded.
- **Destinations → Test all** or the clock on a destination or endpoint opens an explicit HTTPS test through the active core. The fixed provider ipinfo.io sees the exit address. Response time includes TLS and HTTP headers. A provider rate limit or outage can prevent lookup. The panel adds a password-protected loopback listener restricted to that host and port, with a separate route per tag. No scheduled probes run.
- **Routing → Preview route** estimates basic matches for an inbound, destination, port and network without sending traffic. Advanced matches require live evaluation. Reorder traffic rules, DNS rules and shared sets by dragging or using arrows. Remote lists infer the format from the URL path until manually overridden. Clone opens an editable copy. Cloned endpoints can reuse secret keys, so review identities, ports and addresses.

The route editor accepts duration strings such as `300ms` and preserves the nanosecond value of older numeric delays.
Disable any CCM or OCM service on the old panel before upgrading. The new core removed both services. NARA retains disabled records and rejects enabled ones.

The installer checks the panel version, subscription listener and expected core state before completing the upgrade.
A failed portable restore leaves pending messages, usage and account settings intact.
Weekly and monthly traffic charts now respect local midnight in half-hour and quarter-hour time zones.
See [verification results](VERIFICATION.md) for details of the Linux builds, upgrade checks and test results.

### Install from the bundled Linux archive

Download the Linux archive and its matching checksum from [NARA Panel v1.14.11.7](https://github.com/kevinzakarian/Nara-Panel/releases/tag/v1.14.11.7). The one-line launcher follows the public branch and may install a later version.
On Debian 12+ or Ubuntu 22.04+ with systemd, run the following from the directory containing the archive and its checksum.
The included cores need no separate download. System packages and Python dependencies still require network access.

```sh
sha256sum -c nara-panel_1.14.11.7_linux.tar.gz.sha256
tar -xzf nara-panel_1.14.11.7_linux.tar.gz
cd nara-panel
sudo apt-get update
sudo apt-get install -y python3 python3-venv openssl ca-certificates curl iproute2 tzdata
```

For a new installation run `sudo sh scripts/install.sh`. For an existing managed installation, back up first and retain its entry settings.

```sh
sudo python3 -B -m nara.maintenance backup
sudo env NARA_KEEP_ENTRY=1 sh scripts/install.sh
```

## Included

The default language is English. Overview versions and update status share one horizontal strip; the client summary ranks the five largest consumers. Core features are visible by default on new installations; Settings can hide the advanced Core features menu while keeping its configured services active.

- **Overview:** Linux CPU, RAM, disk, load, uptime, hostname, assigned IPv4/IPv6 addresses, CPU model in its own labeled row, sampled network traffic, client traffic totals, core status, and recent events. Unavailable measurements are shown as unavailable.
- **Inbounds:** all 19 Sing-box 1.14.11 types, including Shadowsocks, ShadowTLS, Hysteria, Snell 5/6, Naive, HTTP/SOCKS, TUN, transparent listeners and Cloudflared. Complete versioned forms include nested protocol/TLS/transport/listen options. Managed accounts support VLESS, VMess, Trojan, Hysteria2, TUIC, AnyTLS and Snell. Standalone listeners manage their own credentials. See the [feature review](FEATURE_REVIEW.md).
- **TLS:** import PEM certificate/key pairs, validate their match and SAN hostname, generate ECDSA self-signed certificates with one action, show expiry, and download the public certificate. Each profile has explicit client **Allow insecure**, SNI suppression, ALPN, TLS versions and handshake timeout.
- **DNS:** all 15 typed resolvers, complete logical/default rules and actions, races/speculation, predefined replies, optimistic/cache controls and local/remote/inline rule sets.
- **Routing:** native sing-box `default` / `logical` rule forms, every supported 1.14.11 match field and all seven actions with their own fields, nested match-only rules, ordered cards, destination groups and shared lists. JSON editing round-trips the same native object.
- **Core features:** five endpoint types, ten service types, certificate providers, HTTP clients, namespaces, logging, NTP, certificate trust and experimental cache/Clash API settings.
- **Updates:** read-only checks for panel and stable upstream core releases when an authenticated browser enters the panel. Installed/latest versions, check status and update actions share one compact Overview card. Results persist across restarts; there is no daily timer or background polling schedule.
- **Clients:** random ten-letter mixed-case default names, groups/tags, search and filters, exact-name bulk previews, patterned creation of up to 500 accounts, selection across pages and atomic bulk quota/expiry/access/reset/link operations; multiple inbound assignments, generated UUID/password, enabled state, expiry, traffic allowance, durable upload/download totals, reset usage, rotate subscription links, JSON configuration download, private Sing-box JSON subscription URLs with usage headers, and locally generated QR codes in official Sing-box remote-profile and direct JSON URL formats, with PNG download.
- **Client access & delivery:** the eye icon groups official Sing-box imports, JSON subscriptions, individual proxy URIs and a private service page, each with QR. The service page shows used/remaining traffic and time without exposing administrator APIs. Clients have email/Telegram contact fields. SMTP supports verified STARTTLS/implicit TLS, safe templates, inline PNG QR, a bounded background queue and a connection-only test. Telegram service commands require one-use pairing from the private page; `/status`, `/links`, a linked account name and `/unlink` work only in the verified owner’s private chat. Configure the Bot Token in Notifications and enable client commands in Notifications.
- **Destination import:** preview individual VLESS/VMess/Trojan/Hysteria2/TUIC/AnyTLS/Shadowsocks/HTTP/SOCKS links, Sing-box JSON or bounded subscriptions, then review and save one destination. Private/local network fetches, redirects to private addresses, HTTPS downgrades and imported local resource references are blocked.
- **Access settings:** separate panel webPath/port and subscription subPath/port, prompted during installation and editable together in Settings on managed Linux installs. Subscription ports serve profiles, the scoped private service page and its four local assets; no login page or administrator API.
- **Administrator:** click your name/avatar for username/password changes, authenticator 2FA, ten single-use recovery codes, suggested avatars and photo upload. About includes versions, source/license and recovery help. The sidebar core dot pulses green when running and red when stopped.
- **Notifications:** opt-in Telegram delivery with all event categories selected initially, client/security/core/configuration alerts, sustained resource alerts and a daily summary in your chosen panel time zone. Private queued delivery includes bounded retries and visible status.
- **Automation API:** revocable expiring scoped Bearer keys, OpenAPI 3.1, secret-redacted reads, revision-checked resource CRUD, bulk operations, core controls and managed maintenance. See [API.md](API.md).
- **Operations:** SQLite persistence, admin sign-in, password change, logout, server-side sessions, CSRF checks, sign-in throttling, automatic validation/application on save, managed restarts, attempted rollback after startup failure, and systemd installation. Saved and active settings are committed together; invalid changes preserve the previous settings.

The interface defaults to **English and left-to-right**, with a 16 px body/input baseline and larger readable labels and captions. [راهنمای نصب فارسی](INSTALL.fa.md).

## Requirements

- Linux with systemd for direct installation; Python 3.10+, Python venv, OpenSSL 1.1.1+, CA certificates and iproute2 for interface discovery. Minimal older Linux installs can fall back to `hostname -I`.
- Sing-box **1.14.11** with upstream standard capabilities plus `with_v2ray_api`. The installer downloads a prebuilt NARA-compatible core for Linux amd64/arm64. **Go, Git and a compiler are not required on the server.** Default SagerNet binaries omit the accounting capability, so the NARA builds are published separately with upstream notices and source.
- Public server address and open inbound TCP/UDP ports. Panel and subscription URLs support HTTP and HTTPS. The server manager can set up a dedicated HTTPS reverse proxy, or you can use an existing one.

The panel owns its Sing-box child process and configuration. Give it separate ports from any existing installation. The installer leaves host firewall, routes, DNS and other Sing-box services untouched. Native TUN/transparent/network-namespace features can change networking when you explicitly configure them and provide the required capabilities; see [host requirements](FEATURE_REVIEW.md#builds-and-host-requirements).

## One-line Linux installation

From an interactive SSH session on **Debian 12+ or Ubuntu 22.04+**, on **amd64 or arm64**, run as root:

```sh
curl -fsSL https://raw.githubusercontent.com/kevinzakarian/Nara-Panel/main/install.sh | bash
```

For an account with sudo access, replace the last `bash` with `sudo bash`.

The launcher **first refreshes apt package lists and upgrades installed system packages**, keeping existing package configuration files when a decision is required. This can restart system services. It does not run a distribution release upgrade, remove packages automatically or reboot the server; a pending-reboot notice appears in the menu. It then opens the English **NARA server manager**. Package-update errors stop preparation with an error rather than being reported as success.

Choose **1 — New installation** for a new server or to reinstall retained data. For an existing installation, choose **2 — Upgrade panel only** (keep its current core) or **3 — Upgrade panel + download compatible core**. Option 3 retrieves the pinned compatible binary; it does not build on the server. The existing service keeps running until download, checksum, architecture and capability checks pass.

For an older installed `sudo nara` command, use the fresh one-line launcher above or upgrade the panel first; an old manager still contains its old build procedure.

The compatible core is built and tested on native **amd64 and arm64 GitHub Actions runners**, then published in [NARA core releases](https://github.com/kevinzakarian/Nara-Panel/releases). Each archive contains the core, matching Cronet library, upstream licenses and build provenance. `core-release.json` pins each archive's SHA-256 in the panel source, so verification does not rely solely on a checksum downloaded alongside the binary. The downloader checks the complete archive, ELF architecture, payload hashes and pinned build metadata before publishing staged files.

Downloads use HTTPS with retries and bounded timeouts. An unavailable artifact, incorrect checksum or unsupported architecture stops installation **without falling back to compilation**. The server never downloads Go or module dependencies. The source build script remains available for maintainers and CI only. Old caches from earlier releases are not needed by this installer.

Every question has a bold cyan **[INPUT]** marker, with the default in brackets. Password prompts explain that typing is hidden. `NO_COLOR` or a plain terminal disables ANSI colors while preserving the markers. A new installation asks for:

1. **webPath** — enter a single path segment such as `MyPanel`. Press **Enter** for a cryptographically random **8-letter path containing both uppercase and lowercase letters**, e.g. `/aBcDefGh/`.
2. **Panel port** — press **Enter** for **10000**, or enter another available port. Invalid, reserved, and occupied ports are rejected.
3. **subPath** — a different subscription path. Press **Enter** for another mixed-case random **8-letter path**.
4. **Subscription port** — press **Enter** for **10001** (10002 if the panel uses 10001). It must differ from panel and statistics ports and saved inbound listeners.
5. **Administrator username** — choose 1–64 letters, numbers, dots, underscores, `@` or hyphens. Press Enter for `admin`.
6. **Administrator password** — choose and confirm at least 12 characters.

The panel is then reachable at `http://YOUR_SERVER_IP:PANEL_PORT/webPath/`; profiles use `http://YOUR_SERVER_IP:SUB_PORT/subPath/TOKEN`. After readiness and subscription checks, the terminal displays the panel URL in cyan, username in green and newly chosen password in yellow, followed by the subscription address. The password is displayed only on the controlling terminal; its private temporary handoff is deleted. Upgrades preserve the existing username/password and display Unchanged rather than a password hash. `NO_COLOR` retains readable plain text. Allow both selected TCP ports in your firewall. No administrator password is bundled. The installer does not change firewall rules.

Entry settings are stored with mode 0600 in `/etc/nara-panel.env`. Menu upgrades preserve existing entry values, administrator, accounts and data. The first upgrade from 0.3.1 or earlier asks for the new subscription path/port; later upgrades keep them. Existing managed HTTPS also asks for its separate public subscription port when first migrated. Failed full upgrades attempt to restore the previous application, virtual environment, core, service and entry settings; a private data backup is created before menu upgrades. The panel webPath scopes the UI, assets, administration API and session cookies. Subscriptions use their own subPath and listener. Paths supplement administrator authentication.

For public HTTPS, use **4 — Panel HTTPS / Certificate** in the manager (see below). For your own reverse proxy, preserve the full webPath and subPath in **two separately exposed ports**, forward each to its matching backend, set `NARA_BIND=127.0.0.1` and `NARA_SECURE_COOKIE=1`, and restart the service. Public panel URL is optional and is used for panel reference/hostname detection. Public subscription URL is a separate optional override for an external proxy; include its actual port and subPath. Without it, links use the browser/public hostname, independent subscription port and subPath, including on HTTP. A local SSH tunnel requires a public hostname reachable by clients.

In **Settings → Panel & subscription access**, change all four entry values and click **Save access settings**. The installed root broker accepts only these validated fields, checks ports, restarts the service and attempts rollback if readiness fails. The browser reconnects to the new panel address; changing webPath can require signing in again. Under managed HTTPS, these port fields refer to **public HTTPS ports**; backend ports stay separate and on loopback. Open the new ports yourself. An external reverse proxy or Docker port mapping must be updated outside the panel; its listener/mapping is not managed by this broker.

**Subscription URLs change when subPath or its port changes, including the first 0.4.0 upgrade. Share the new link/QR and replace the remote-profile address in clients. Old `/webPath/sub/TOKEN` links stop working. Account credentials, quotas and usage remain intact.**

![Independent panel and subscription settings](screenshots/settings-0.4.jpg)

For a manual source installation on other systemd Linux distributions on amd64/arm64, install Python/venv, curl, OpenSSL, CA certificates and iproute2 first, then run:

```sh
sudo sh scripts/install.sh
```

The local installer asks the same entry questions and downloads the same verified prebuilt core. You may supply an already compatible binary with `sudo NARA_INSTALL_CORE=/path/to/sing-box sh scripts/install.sh`.

## Installed server manager

After installing or upgrading to 0.5.1, run:

```sh
sudo nara
```

It performs the same initial system-package update, then offers:

| Option | Action |
| --- | --- |
| 1 | New installation / reinstall retained data |
| 2 | Upgrade panel only, preserving the installed core |
| 3 | Upgrade panel and download the pinned compatible core |
| 4 | Panel HTTPS: automatic domain certificate, self-signed domain/IP certificate, PEM import, certificate status |
| 5 | Service status, versions and entry URL |
| 6 / 7 / 8 | Restart / stop / start panel service; stopping also stops its core |
| 9 | Recent panel and dedicated HTTPS service logs |
| 10 | Create a private account/settings/certificate backup |
| 11 | Change administrator password and invalidate admin sessions |
| 12 | Uninstall application while keeping data, or delete its data/settings/certificates |
| 13 | Reset administrator 2FA from the server terminal, with explicit typed confirmation |
| 0 | Exit |

Start/restart follows the core’s saved start/stop state. Reinstalling retained data also recreates the dedicated HTTPS service; if its saved certificate cannot be verified, the manager reports that it needs repair through option 4.

To remove NARA and its data directly from an interactive terminal, run:

```sh
sudo nara uninstall
```

Type `DELETE NARA DATA` at the prompt. The command skips the menu and package updates. Existing backup archives in `/var/backups/nara-panel` are retained.

Uninstall requires typing an exact confirmation. From 0.4.2, optional services absent on an older installation are skipped quietly; real inspection/disable/stop errors still abort removal before application files are deleted. Both removal modes retain pre-existing backup archives, system packages and service users. They do not remove other Sing-box installations or another web server's configuration. Backups are mode 0600 in `/var/backups/nara-panel` (directory 0700), contain credentials/private keys, and are never uploaded. SQLite's online backup includes committed WAL data; runtime generations and logs are regenerated instead of archived. To restore a NARA-created data backup manually, stop `nara-panel` and `nara-panel-https`, restore the archive's `etc/` and `var/` contents to their original paths with ownership preserved, then reinstall/upgrade through the menu and start the services. App binaries and Python packages are reinstalled, not stored in the data archive.

### Panel HTTPS certificates

The manager uses Caddy from the distribution's apt repositories and its own `nara-panel-https.service`, `/etc/nara-panel/https/` and `/var/lib/nara-panel-https/`. It does not overwrite `/etc/caddy/Caddyfile` or an existing Caddy/Nginx/Apache service. The manager asks for public panel/subscription HTTPS ports, defaulting to **443 / 8443**. These must be different, available, and separate from internal panel/subscription/statistics ports and TCP 80. **TCP 80 must also be free** for certificate challenges and redirects. If those ports are already in use, use your existing reverse proxy. UDP 443 remains available for QUIC proxy inbounds. Firewall rules are not changed automatically.

- **Automatic domain certificate:** first point every A/AAAA record to this server and allow inbound TCP 80 and both selected HTTPS ports. Caddy obtains a trusted certificate and renews it automatically while the dedicated service runs. The domain is shared with public certificate authorities/transparency logs, as expected for public certificates. See [Caddy's requirements and renewal behavior](https://caddyserver.com/docs/automatic-https).
- **Self-signed domain/IP:** creates an ECDSA certificate with the correct SAN, valid for one year. Devices must explicitly trust its public certificate. The manager does not disable verification or install a local CA into the server trust store. Regenerate before expiry.
- **Import PEM:** reads local absolute paths to a full-chain certificate and matching unencrypted private key, validates hostname/IP, key pairing and expiry, then copies them into the protected HTTPS generation. Re-import after renewal; external source files are not watched.

The proxy exposes two sites with their own public ports and preserves the complete webPath/subPath. Setup binds both internal listeners to `127.0.0.1`, enables Secure cookies and verifies both HTTPS endpoints with SNI/hostname validation. Only after verification does it update both public URLs. Failure restores the previous entry settings and managed proxy. Panel HTTPS is independent of the certificates attached to Sing-box inbounds.

## Docker alternative

```sh
docker compose build
docker compose run --rm nara python -m nara init
docker compose up -d
```

The container runs unprivileged with a persistent named volume. Set `NARA_WEB_PATH=/YourPanelPath`, `NARA_SUB_PATH=/YourSubscriptionPath`, and distinct `NARA_PORT`/`NARA_SUB_PORT` values in its environment; publish both ports through your proxy. GUI entry controls are disabled for container/manual services; container setup does not run the interactive Linux installer. Use inbound ports **1024 or above inside the container**. Update Compose port mappings for every inbound. For example, container port 8443 can be published as host port 443; set the inbound's **Public port** to 443 so exports use the correct endpoint. The example publishes TCP 8443 and UDP 8444 on the same numbered host ports; add other mappings as needed. HTTPS reverse proxy setup is separate; `NARA_SECURE_COOKIE=1` expects HTTPS. For initial HTTP tunnel access only, temporarily override it to `0`.

## Updating an installed panel

For application updates with unchanged Python dependencies, run as root:

```sh
curl -fsSL https://raw.githubusercontent.com/kevinzakarian/Nara-Panel/main/update.sh | bash
```

This updates the application and web interface using the installed Sing-box core, preserving the panel port/webPath, administrator, accounts, and saved configuration. It restarts the panel and core, verifies readiness, and attempts to restore the previous application code if startup fails. If dependencies have changed, it stops before applying code and asks you to use the full installer. Docker installations should rebuild the image instead.

Version **0.6.5** brings Resolver type into the provider box and Display name into the main DNS form. DNS Advanced sections and JSON view are removed; existing specialized settings are preserved while editing visible fields. A live resolver address shows the protocol-specific URL/endpoint, while Server, Port, Path and TLS names retain the separate fields required by the core.

Version **0.6.4** adds DNS provider templates with protocol choices for Google, Cloudflare, Quad9, AdGuard, OpenDNS and personal NextDNS profiles. Custom retains every resolver type. Version checks now run only on authenticated panel entry; the daily timer and 24-hour Overview line are removed.

Version **0.6.3** reorganizes DNS resolver forms around fixed essential fields. Tag, resolver type, Server and Server Port stay visible, with editable protocol defaults and validation. HTTPS path, hostname resolver and TLS settings appear where applicable. Advanced settings use explicit controls rather than Add option dropdowns; all 15 resolver types, stored TLS trust and custom settings remain supported.

Version **0.6.2** makes IP-address DNS resolvers independent. Unused Domain Resolver references from older forms are removed automatically, including on upgrade, so they do not block deleting an otherwise unused bootstrap resolver. Hostname-based DNS still needs a separate resolver. TLS SNI and certificate verification options are preserved.

Version **0.6.1** adds native app mode/System HTTP Proxy controls to exported profiles and connects client DNS to the panel’s current Default DNS and DNS rules. Refresh existing remote profiles once after upgrading, then reconnect. Future resolver changes use the same profile; server restarts may require a reconnect and cached answers follow their TTL.

Version **0.6.0** reorganizes Routing around traffic flow: defaults, ordered traffic rules, destinations and shared rule sets. Common rules use flat match/action/scope forms instead of nested option menus. Existing specialized rules open in a lossless advanced JSON editor. Moving rules in either direction and toggling them validates and applies immediately.

Version **0.5.2** removes surrounding whitespace/newlines from DNS addresses before validation, storage and generation. Core forms read current displayed values before saving or changing structure, including browser autofill without an input event. DNS errors identify the affected resolver. A hostname still requires a separate bootstrap; plain IP resolvers do not.

Version **0.5.1** supplies a visible bootstrap resolver for new DNS forms, checks hostname/URL/port input with actionable errors, asks for an administrator username and displays colored access details after successful installation. Password resets preserve the current username unless `--username` is provided.

Version **0.5.0** removes server-side Go/compiler requirements. Core releases are built and tested in GitHub Actions for amd64 and arm64, with checksums pinned in the source. Installation and full upgrades download the prepared core; Docker builds use it too.

Version **0.4.0** adds independent subscription entry points, four-field entry settings, automatic AnyTLS padding defaults, an unselected protocol chooser and a simpler sidebar. Upgrading from earlier versions asks for missing subscription settings. Existing compatible 1.14.3 cores can be retained with manager option 2.

Version **0.3.0** adds the complete 1.14.3 configuration workspace, routing, full DNS forms and daily release checks. Existing data is migrated without removing accounts or settings. The app-only updater keeps your current core binary. **For the complete compatible core, open the one-line manager above and choose option 3**, which downloads it and preserves your accounts and entry settings. Docker users should rebuild.

Version **0.3.1** adds the interactive server manager, highlighted terminal input, system-package preparation, protected backups/removal and panel HTTPS setup. The short app-only `update.sh` command remains available; it does not perform the system-package upgrade or open the menu.

Overview reports upstream core releases for reference. On managed Linux installations, **Update core** is enabled only if the installed panel pins a verified compatible build newer than the currently installed core. The installation manager remains available for repairing or reinstalling the compatible build.

## Server information

Overview → Service information lists **IPv4**, **IPv6** and **CPU model** in separate label/value rows. Addresses come from the server's active interfaces, refreshed every minute, with duplicates, loopback, link-local and unusable addresses removed. Globally routable addresses appear first; private addresses are also listed. This does not discover an external NAT address through a public lookup service. CPU identification uses `/proc/cpuinfo`, with `lscpu` model fallback for ARM hosts. A missing address family shows **Not assigned**; failed discovery shows **Unavailable**. The macOS development preview can show unavailable Linux interface data without inventing values.

![Overview server information in an isolated macOS preview](screenshots/server-info-0.4.1.jpg)

## Complete core configuration

In **Inbounds**, use **New inbound** for the existing panel-managed protocols. AnyTLS starts with the official nine-line padding scheme; keep it unless you need a custom scheme. Choosing another type opens its standalone editor; **Standalone inbound** exposes every type directly. Standalone listeners do not use panel client quotas, expiry, traffic totals or subscriptions. Their users/keys are configured in the listener itself.

Use **Add option** within any object to add a field, including nested TLS/QUIC settings, arrays and maps. Version/action selectors switch the appropriate schema. The JSON view can load and review an entire record. Private keys are hidden in general state responses and retained when omitted during editing. Save checks references, rejects outbound cycles, validates with the core and applies automatically.

**DNS** contains all resolver types, DNS rules, shared rule sets and global DNS settings. **Routing** contains Traffic rules, Destinations and Shared rule sets, with default destination/resolver controls visible above them. **Core features** contains endpoints, services, certificate providers, HTTP clients, namespaces and the remaining root settings. See the [coverage and requirements table](FEATURE_REVIEW.md) for details.

To load a WireGuard profile, go to **Core features → Endpoints → Import WireGuard .conf**. Choose the file and select **Review fields**. Review and edit the new endpoint before clicking **Save**. The file is read locally in the browser. DNS and system settings such as routing tables and shell hooks are listed if skipped. Configure DNS separately in the panel.

### Routing workflow

1. Check **Default destination**. Unmatched traffic leaves through this destination; **Edit defaults** also selects the domain resolver without replacing specialized route settings.
2. Under **Destinations**, add an upstream connection if needed. The built-in Direct destination connects from this server. Selector and URLTest groups use existing members; endpoints are managed in Core features.
3. Choose **Add rule**. Select native `type` (`default` or `logical`) and `action`. **Default fields** exposes the exact supported field names; **Logical fields** exposes `mode`, nested `rules` and `invert`. **Action fields** exposes only the selected action’s options. Enter list values one per line; native port ranges use `8000:9000`. `route` requires `outbound`; other actions follow their own core behavior.
4. Review the actual matches and action on each rule card. Use ↑ / ↓ to change priority, or On / Off to enable/disable. A final catch-all warns when later rules cannot run. Detection and resolution continue to subsequent rules. For domain matches on IP-only requests, place a `sniff` action earlier when a hostname can be sniffed.
5. **Managed client DNS** shows the panel resolver used by client profiles. Its authenticated DNS service runs before traffic rules. Review **Private network protection** above the list: its block rule runs before user rules while enabled in Settings. **Everything else** shows the final fallback below the list.

**Shared rule sets** accepts remote lists, local files or inline headless rules; DNS can reuse the same lists. Adding a list alone does not route traffic. Traffic and DNS logical groups and complete action fields are editable in the native forms. **Edit JSON** remains available for the same object; stored unknown fields are preserved. Transports, HTTP clients and other specialized destination options retain their existing editors. Invalid changes keep the previous saved and active configuration. These are server-side traffic rules, separate from client-app routing; managed client DNS requests use this server’s DNS policy.

![Routing workflow with demonstration rules](screenshots/routing-0.6.0.jpg)

![Native traffic rule form](screenshots/routing-rule-0.13.0.png)

The routing model follows the official [route options](https://sing-box.sagernet.org/configuration/route/), [matching logic](https://sing-box.sagernet.org/configuration/route/rule/) and [rule actions](https://sing-box.sagernet.org/configuration/route/rule_action/); validation uses the bundled 1.14.11 schema and installed core.

Each authenticated panel entry starts a one-shot version check using fixed public GitHub endpoints. Opening the panel with an existing session also checks again; concurrent entries share a check already in progress. Login does not wait for GitHub, dashboard refreshes only read cached results, and no scheduled check runs while the panel is closed. Results persist across restarts. Failed checks show “Update check unavailable”; they do not mean the installed version is current.


## First connection

1. In **Settings**, set the public server domain/IP. Public panel URL is optional and accepts HTTP or HTTPS.
2. In **TLS certificates**, import a trusted certificate or click **Generate self-signed**.
3. In **Inbounds**, create an inbound with a unique port and attach the certificate.
4. In **Clients**, create a client, assign inbounds, and choose allowance/expiry.
5. Every **Save** automatically validates and activates the configuration using the installed core. There is no separate Apply step. Failed validation preserves the working core and previous settings; a startup failure triggers a rollback attempt. Connection changes can briefly disconnect clients.
6. In **Clients**, click **Subscription QR code** to scan or download the subscription QR as a PNG. The QR is also shown in account details alongside **Copy link** and **Download config**. When the public subscription URL is blank, the detected public/browser hostname and independent subscription port/subPath are used automatically. Client JSON includes an IPv4/IPv6 TUN for VPN mode in the official Sing-box apps, a loopback mixed proxy on port 2080, and a selector of assigned outbounds. The app manages the VPN interface and requests any required operating-system permission.

**After updating from 0.2.2 or earlier, refresh the remote profile in the Sing-box app before reconnecting.** Previously downloaded/local JSON files must be downloaded and imported again. Changing the panel does not update an already imported local file.

Client DNS in Rule/Global mode is forwarded through the selected authenticated proxy to the panel’s Default DNS and DNS rules. A narrowly scoped built-in rule handles this service before private-network protection; it does not open a public DNS port. The client JSON uses the internal destination `198.18.0.1:53`, not a hardcoded public provider. Resolver credentials, local file paths and server-only options stay on the server. The device resolver bootstraps only proxy-server hostnames and serves ordinary DNS in Direct mode.

Native app profiles include **Rule / Global / Direct** modes, a selector of assigned servers, persistent mode/selection state and **System HTTP Proxy** pointing to the loopback mixed listener. Rule sends local private destinations directly and other traffic through the selected proxy; Global also sends private destinations through the server, subject to server routing policies; Direct bypasses the proxy and uses device DNS. DNS interception runs before mode routing. The export does not expose a Clash REST controller port. The official app may apply its own UI/override preferences.

Client logs use info level to expose startup and connection errors. Generated VPN profiles require a Sing-box graphical app or a core with TUN support and the necessary system privileges; command-line proxy-only use must remove the TUN inbound.

By default, self-signed client exports include the public certificate as a trusted certificate. Selecting **Allow insecure (client)** explicitly disables certificate verification in that profile’s client exports; it is disabled by default and never added to the server TLS configuration. Public panel HTTPS and inbound TLS are configured independently.

QR codes contain the private subscription URL, including the account token and subPath. If you access the panel through a local tunnel, set the optional Public subscription URL to its independent address reachable by your clients. Encoding and PNG export happen locally in the browser with a bundled encoder; no external QR service is contacted. **Sing-box app (recommended)** is the default and encodes the [official remote-profile import URI](https://sing-box.sagernet.org/clients/general/#remote), including the account name. Choose **JSON subscription URL** for clients that accept a direct full Sing-box JSON URL, or for manually adding a remote profile. Copy link and Download QR follow the selected format. This does not provide Clash YAML or protocol-link/Base64 subscriptions. Rotating the subscription link produces a new QR code when reopened.

![Subscription QR preview with a demonstration account](screenshots/subscription-qr-formats.png)

## Accounting and operational limits

- Usage is the sum of per-user uplink and downlink payload counters from the core. It is not NIC bandwidth or a billing-grade wire-byte counter. Host network graphs include unrelated host traffic.
- Usage and expiry are checked every **5 seconds**. Crossing a limit rebuilds the running configuration and restarts the whole core, disconnecting all active connections. Enforcement can overshoot within the polling/restart window. Sudden crashes/power loss can lose the most recent uncollected interval; graceful restarts collect first.
- Form edits take effect when **Save** succeeds. Account enable/disable, deletion, quota/expiry edits, usage resets, TLS changes and DNS changes apply automatically. Equivalent server configurations, client-only settings and token rotations avoid unnecessary core restarts. A successful usage reset reactivates an otherwise eligible exhausted account. Rotating a subscription URL does not invalidate already downloaded credentials.
- After **three consecutive failed accounting polls**, the panel stops the core. An unexpected exit is reported and requires **Start core** or a successful settings save; no automatic crash loop is started inside the panel. A normal panel restart restores the last applied configuration if the core had not been explicitly stopped.
- Panel-managed accounts have no per-device/IP/concurrency limit or per-client speed cap. Standalone protocol settings can have additional upstream controls, but they are not panel account limits. Account status means eligible, not currently connected. Protocol-link/Base64 subscriptions remain outside this release.
- Imported certificate profiles are stored and used locally. Renew them by editing their TLS profile, or configure an upstream certificate provider through the full core editor when appropriate. Rule-set downloads are performed by the core; failed core validation/download does not replace the active generation.
- There is one administrator identity. Private keys, client credentials, subscription tokens, and the database must stay private. Core diagnostics live in the private data directory as `core.log`; the UI does not display raw core errors that might contain credentials.
- For a consistent manual backup, stop the panel service and back up the entire `/var/lib/nara-panel` directory including the SQLite database. Restore only to a trusted host with the service stopped. Automatic encrypted backups and multi-server management are outside this release.

DNS resolvers using a hostname need a separate **Domain Resolver** (bootstrap), as described in the [upstream HTTPS DNS documentation](https://sing-box.sagernet.org/configuration/dns/server/https/). IP-address resolvers are independent and new forms do not preselect a Domain Resolver. Unused Domain Resolver fields on IP-address servers are removed automatically from saved/active models and core configuration; this includes references populated by older versions. Hostname-based servers retain their explicit dependencies and cycle protection. The TLS Server Name / SNI can remain a hostname when Server is an IP. Enter an IP/hostname in **Server**, put the port in **Server Port** and the DoH path in **Path**. Invalid input is rejected before changing saved or active settings.

## Core build and release maintenance

[The core workflow](.github/workflows/core-release.yml) is dispatched manually after reviewing `core-build.json`. It builds the exact pinned upstream commit on two native Linux runners, runs real traffic/accounting and auto-apply integrations, then publishes both archives together under a new core release tag. A published core tag is never overwritten. Review the workflow output, pin both archive digests in `core-release.json`, then publish the panel update. Run [the Go-free verification workflow](.github/workflows/verify-prebuilt.yml) against the pinned public assets before publishing the installer. It downloads and exercises the actual release in minimal Python containers with neither Go nor Git installed. Panel-only changes reuse the existing core release.

For local maintainer builds, `scripts/build-core.sh` needs a compatible Go toolchain, Git and Python. It preserves upstream tags/linker flags, adds accounting support, validates Go module checksums and packages the matching library. This script is not invoked by either server installation path. Source and original upstream notices accompany the binary release; these are NARA compatibility builds, not official SagerNet binary releases.

## Development and verification

Push and pull request checks build the pinned core, run the Python and Node suites on Linux amd64 and arm64, then check the source package. Only a manual release run can publish a core. When releasing a new build, use its generated `core-release.json` to pin the exact published archives before distributing the source-only panel. Rebuilding a binary archive can change its checksum.

For a bundled installer, place both matching archives in `core-bundles/` and run `python3 scripts/package.py --with-cores`. Run `python3 scripts/package.py` for the source-only release.

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python -m nara init
.venv/bin/python -m nara serve --binary "$PWD/dist/sing-box"
```

Open http://127.0.0.1:10000. Subscriptions use http://127.0.0.1:10001/subscriptions/TOKEN by default. Change them with `--sub-port` and `--sub-path`. To test a custom prefix, add `--web-path /AbCdEfGh` and visit http://127.0.0.1:10000/AbCdEfGh/. Linux `/proc` metrics remain unavailable on macOS; the panel does not fill them with demonstration values. Local previews use isolated data; the project ships without accounts or sample client credentials.

```sh
.venv/bin/python -m unittest discover -s tests -t . -v
SING_BOX_TEST_BINARY="$PWD/dist/sing-box" .venv/bin/python -m unittest discover -s tests -t . -v
node --check web/app.js
npm ci --ignore-scripts
npm test
```

Node.js/npm are only used for development QR verification; the installed panel needs neither. QR tests decode the rendered QR with an independent decoder and verify custom paths, IPv6/ports, long links, token rotation, missing public URL behavior, the official import URI with Unicode profile names, format switching, and matching copy/PNG payloads.

Integration tests exercise real loopback transfers for all seven managed protocols, Vision, VMess padding/multiplex, Salamander/Gecko, TUIC congestion settings, AnyTLS padding and every supported V2Ray transport. They also cover automatic HTTP saves, failed-save rollback, usage reset atomicity, inactive inbound checking, DNS options, self-signed TLS verification, accounting, persistence and quota enforcement. They do not change host routes, firewall, or DNS.

Reset administrator access on an installed server:

```sh
cd /opt/nara-panel
sudo -u nara-panel .venv/bin/python -m nara reset-password --data /var/lib/nara-panel
```

## Upstream references

- [Sing-box configuration](https://sing-box.sagernet.org/configuration/)
- [V2Ray API and required build capability](https://sing-box.sagernet.org/configuration/experimental/v2ray-api/)
- [DNS server configuration](https://sing-box.sagernet.org/configuration/dns/server/)
- [Official source used for the core build](https://github.com/SagerNet/sing-box/tree/v1.14.11)

NARA Panel is independent of SagerNet. Panel code is MIT licensed. Sing-box and third-party dependencies retain their respective licenses; the core is built separately from upstream GPL-licensed source.

## Bundled reference data

The versioned schema and configuration help are under `nara/schema`. Their source,
regeneration command and upstream documentation license are recorded there. The
panel's own code retains its project license; the bundled QR encoder retains its
MIT notice. The build script downloads the pinned upstream core and its separately
licensed runtime dependencies from their official sources.


Client controls follow the [official TUN HTTP proxy fields](https://sing-box.sagernet.org/configuration/inbound/tun/#platformhttp_proxy), [Clash mode behavior](https://sing-box.sagernet.org/configuration/experimental/clash-api/#default_mode), and the 1.14.11 core’s [mode-list calculation](https://github.com/SagerNet/sing-box/blob/v1.14.11/experimental/clashmode/mode_list.go). Native-app button visibility also depends on the app’s UI preferences. System HTTP Proxy is a separate control from starting/stopping the VPN.


Version **0.6.6** places DNS Display name beside Tag, removes the resolver enable checkbox and shows a compact automatic TLS summary for provider presets. Encrypted DNS still uses TLS; Custom resolvers keep editable server name and certificate verification. Existing hidden TLS trust settings and disabled resolver states are preserved. TLS certificates now use a table, and the footer groups NARA, its version and tagline.

**One-click panel updates:** Linux installations managed by NARA show **Update panel** in Overview and **Panel updates** in Settings when a newer stable GitHub release is found on entry (the main branch alone does not announce an update). No SSH username or password is stored. The existing root maintenance broker accepts only a stable version number, downloads the source asset and SHA256SUMS from this fixed public repository, verifies the checksum and version, creates a private backup, and runs the updater with readiness checks and rollback on failure. The panel briefly restarts; the installed Sing-box core is preserved. Private update logs are in `/var/log/nara-panel-update.log`. A checksum validates downloaded bytes; repository release access remains the trust boundary.

Existing installations must upgrade once with the command below (or installation manager option 2) to install the new maintenance helper. Later stable releases can use the button. Releases that change Python dependencies require the full installation manager; Docker/manual installations keep their own update process.

```sh
curl -fsSL https://raw.githubusercontent.com/kevinzakarian/Nara-Panel/main/update.sh | sudo bash
```


Version **0.6.7** adds Family Safe presets for AdGuard DNS, Cloudflare, CleanBrowsing and OpenDNS FamilyShield. Provider choices are alphabetical, with **Custom / Manual** last. New resolver forms default to Cloudflare over HTTPS and fill Display name from the provider. Automatic names follow provider changes; custom names and existing resolver configurations are preserved. CleanBrowsing uses its specific HTTPS path and a separate TLS hostname. OpenDNS FamilyShield offers UDP, TCP and HTTPS; no unsupported QUIC option is offered.

Family endpoint references: [Cloudflare Families](https://developers.cloudflare.com/1.1.1.1/setup/), [AdGuard Family Protection](https://adguard-dns.io/kb/general/dns-providers/#family-protection), [CleanBrowsing network requirements](https://cleanbrowsing.org/support/troubleshooting/firewall-dns-requirements), [OpenDNS FamilyShield](https://www.opendns.com/setupguide/) and [Cisco FamilyShield guide](https://www.cisco.com/c/en/us/support/docs/security/umbrella/225803-understand-opendns-familyshield.html). The dedicated FamilyShield HTTPS address was also verified through public DNS and an HTTPS resolver query.


Version **0.6.8** fixes panel-update backups on hosts where `runuser` cannot change user identity inside the maintenance service. The database snapshot uses the existing direct owner-worker mechanism, clears supplementary groups and drops to the database UID/GID before reading the live SQLite WAL. It does not invoke PAM or open the live database as root. Backup failures stop installation and write details to the private `/var/log/nara-panel-update.log` before returning a short message to the panel.

If an installed 0.6.6/0.6.7 updater is blocked by this error, use the command-line updater once to install the fix; the currently installed updater cannot complete its backup to install its own repair. Do not disable backups or change database permissions to work around it.

The service regression reproduced an effective/permitted capability set missing `CAP_SETUID`, even though it remained in the bounding set. The root maintenance unit now explicitly retains `CAP_SETUID` and `CAP_SETGID` through `AmbientCapabilities`, as described in [systemd's capability settings](https://www.freedesktop.org/software/systemd/man/latest/systemd.exec.html#AmbientCapabilities=). NoNewPrivileges and filesystem/kernel protections stay enabled. The regression also requires the database child to have the owner's UID/GID and zero permitted/effective/ambient capabilities after switching identity.

## DNS policies and Cloudflare WARP — 0.7.0

The DNS sidebar badge counts resolvers. **DNS → DNS rules** now shows ordered, readable match/action cards with on/off switches, movement in either direction, and an explicit default resolver. The native form exposes all pinned match fields and action-specific options, including logical nesting, response evaluation and custom DNS records. Empty default rules are valid catch-all rules. A catch-all terminal rule warns when it shadows later rules. Existing logical rules, response evaluation and specialized fields remain editable without losing their configuration. These semantics follow the [Sing-box DNS rule actions](https://sing-box.sagernet.org/configuration/dns/rule_action/).

To create a WARP destination, open **Routing → Destinations → Create WARP**, read and accept Cloudflare’s consumer terms, then create it. The server generates a WireGuard key pair using the installed core and registers the public key with Cloudflare. The private key stays in the private panel database and generated core configuration; state responses redact it. Registration tokens and license details are not retained. No Go, new Python package, Cloudflare CLI, system tunnel or additional privileges are required.

After creation, use the endpoint card’s **Use in a traffic rule** action, enter the desired domains/list/ports and save. You can also choose its `warp` destination tag (or `warp-2`, etc.) in an existing traffic rule or group. Creation does not change your default route or DNS resolver. For DNS queries through WARP, choose its tag in a resolver’s **Detour** field, then use that resolver in a DNS rule or as the default. Deleting a referenced destination fails validation and retains the working configuration.

WARP uses a [user-space Sing-box WireGuard endpoint](https://sing-box.sagernet.org/configuration/endpoint/wireguard/) with IPv4/IPv6 addresses, returned peer key and reserved client ID, MTU 1280 and keepalive. This is the free consumer WireGuard service, not WARP+ or a managed Zero Trust/MASQUE deployment. The registration contract is based on the [wgcf implementation](https://github.com/ViRb3/wgcf/blob/master/cloudflare/api.go); **Cloudflare does not document this consumer interface as a supported public registration API**. Registration may be denied or rate-limited on some servers. NARA reports the failure, keeps existing settings, makes no automatic repeated registrations and does not bypass Cloudflare challenges. Existing WireGuard credentials can instead be configured under **Core features → Endpoints**. A successful create means registered and applied, not that external connectivity has been measured. Removing the panel endpoint removes its local configuration; it does not close the remote Cloudflare account.

If registration succeeds but a concurrent edit or core validation prevents apply, its configuration is kept privately for retry. Refresh the panel and repeat creation to reuse that registration. The product requires explicit terms acceptance before registration; automated verification mocks Cloudflare and never accepts terms or creates public accounts.

For domain-based traffic rules, connections must carry a hostname. When an app sends only an IP address, put a **Detect protocol** traffic rule before domain rules to discover HTTP/TLS names when available. IP/port rules work without a hostname. Encrypted or unavailable names cannot be matched by domain alone.


## Administrator, groups and notifications (0.8.0)

Click your name or avatar to open **Administrator**. Sensitive changes require your current password and, when enabled, a fresh authenticator or recovery code. Username/password changes sign out all browser sessions; enabling/disabling 2FA and regenerating recovery codes sign out other sessions. Scan the locally generated setup QR with an authenticator and verify a code before activation. Save the ten recovery codes offline; each works once. Keep the server clock synchronized. If both authenticator and recovery codes are lost, use `sudo nara` option 13, or run the installed application’s `reset-2fa` command as its data owner with the correct `NARA_DATA`. This revokes browser sessions and preserves the administrator password. API keys are separate credentials and remain valid until revoked/expired. Suggested avatars are built in; uploaded images are cropped/resized in the browser and validated as bounded PNGs on the server.

In **Clients**, use Groups for account organization and tags for flexible categories. New client names contain ten random upper/lowercase letters. **Bulk create** supports `Team-{n:03}`, `{group}-{n}` and `VIP-{random}` with an exact-name preview before saving. Choose a group/filter, select individual rows, the current page or all filtered clients, then open **Bulk actions**. Changing filters clears the selection; pagination keeps it. Quota set/add/subtract, expiry set/extend/shorten, enable/disable, group/tag/inbound replacement, usage reset, subscription rotation and deletion use one validated apply. Unlimited quota and no-expiry accounts stay unlimited/no-expiry during relative adjustments. Deleting a group keeps its clients.

Open **Notifications**, create a bot through Telegram’s official BotFather, and enter its Bot Token. Send the bot a message first, or add it to your intended group/channel with the required permission. Use **Test bot** to validate a typed or saved token without sending a message or enabling notifications. Enter the destination Chat ID, or choose **Find recent bot chats** to read IDs of recent bot updates. Test/discovery/save each open an explicit current-NARA-password dialog, with a fresh 2FA code when enabled. This lookup does not change webhooks or consume updates; bots already using webhooks may need a manually supplied ID. A dedicated bot is simplest. Select events, choose a daily summary time (hour and minute) in the panel time zone, enable delivery and save with administrator reauthentication. **Send test message** queues a message to that saved destination. The page shows queued/sent/failed states and sanitized failures; refresh delivery status after testing. Tokens never appear in ordinary settings responses or messages.

All event choices start selected, including client changes and the daily summary; delivery starts disabled. Messages contain event type, client names/counts, usage or panel health where relevant, never client passwords, subscription links or private keys. Resource alerts require three high-usage samples; the worker samples about every 30 seconds. The worker runs inside the panel: it cannot report a total server/panel outage while that server is offline, and does not monitor external client connectivity. Failed temporary deliveries retry with backoff; old events expire after one day. Notifications are optional and do not control configuration apply. Transport follows the [official Telegram Bot API](https://core.telegram.org/bots/api#sendmessage).

The About page provides panel/core versions, project links, MIT license and recovery guidance. [API.md](API.md) explains automation, key permissions and examples without requiring SSH credentials.


## Security, resource and workflow review (0.8.1)

[SECURITY_REVIEW.md](SECURITY_REVIEW.md) records the cross-panel findings and fixes. Public listeners now bound simultaneous handlers and idle sockets, release downloads enforce HTTPS redirects, configuration publication uses private exclusive temporary files, and maintenance API polling accepts the broker’s actual job IDs. Concurrent Settings edits keep the revision rendered with the form.

Routine browser refresh downloads metrics/status rather than the entire account model; account-limit checks avoid rebuilding unchanged core JSON; API last-used metadata has minute precision; and the notification worker sleeps when idle and wakes for new events. Inbound rows distinguish running/waiting/stopped and recognize native TLS. Shared card/form/table layouts, focus indicators, mobile actions and notification setup have been reviewed. Protocol/network behavior and runtime Python dependencies are retained. Full Linux installs/Docker builds refresh pip installation tooling before dependencies; normal panel-only updates preserve the Python environment.


### Panel time zone

Choose **Settings → Panel time zone**, search for an IANA region/city such as `Asia/Tehran`, or use **Use my device time zone**, then save. Existing installations retain **UTC** until explicitly changed. Displayed dates/times and Telegram message timestamps use this preference; stored expiry instants remain unchanged. Client expiry input fields explicitly use the browser’s local time.

In **Notifications → Daily summary**, set the local hour and minute and select the **Daily summary** event. The worker queues one summary per local calendar day at or after that time, within its normal approximately 30-second check interval. If the panel is offline at the selected time, it catches up when running later that same day; it does not replay older missed days. Daylight saving gaps catch up at the first available later time; repeated hours do not create a second summary. Time zone changes and restarts retain the per-day deduplication record.

Time zones use Python’s [standard IANA zoneinfo support](https://docs.python.org/3/library/zoneinfo.html). The Linux bootstrap installer and Docker runtime install the OS `tzdata` package. Manual installations need system IANA time zone data; unavailable zones are rejected without saving. A time zone-only save keeps an already-running core process because the rendered core configuration is unchanged. Refreshing Telegram delivery activity preserves unsaved bot, destination, schedule and event fields.


### Notification confirmation and reconnects (0.9.1)

The Daily summary card has a **Send a daily summary** choice and separate **Hour / Minute** controls in 24-hour format. Its time remains editable and saves even when the summary event is off; Select all / Clear also include this choice. Existing saved hour/minute values are preserved.

Saving opens a compact confirmation with the signed-in account, delivery state, event count, destination and summary time. Password visibility, verification progress and inline errors are available. Failed attempts release the Save button and clear authentication inputs while preserving the preferences on the page. The same request cannot be submitted twice while pending.

The browser applies a deadline to requests and handles empty/truncated responses without showing a JSON parser exception. If a preference write loses its response, a read-only check can confirm that the requested non-secret settings were saved; it never automatically retries the write. Token replacements cannot be proved from public settings, so their outcome is left unconfirmed. An unresolved response offers **Load saved preferences** for explicit review. A busy listener returns a bounded JSON 503 response, and ordinary client/proxy disconnects do not produce misleading unhandled stack traces.

Preference saves and cancellation of deselected queued events commit together. Selecting all again does not replay canceled messages, and a failing in-flight delivery cannot put a canceled message back into the retry queue. A send already in progress may finish. Clearing all event choices skips unnecessary background health/client scans; a deliberately queued test message remains supported.

### Usage and moving servers

Settings includes a monthly host bandwidth allowance, billing direction/interface, reset day, resource alert policy and portable backup/restore. Inbound and client row actions open lightweight traffic charts or protocol share links. Client CSV export respects the selected clients, or the current filters when nothing is selected.

The two-step migration wizard uses OpenSSH with an explicitly approved SHA-256 host fingerprint. It targets a fresh Debian/Ubuntu systemd server, installs the matching verified public release and prebuilt core, restores accounts/limits/security/client history and optionally provisions separate panel/subscription HTTPS domains. Root SSH credentials require panel HTTPS and are kept only for the connection. Source services remain running; inspect the destination before changing DNS or stopping the old server. Source usage after the snapshot is not synchronized. Portable settings restore keeps the destination administrator and addresses; it intentionally excludes chart history. Full private update backups remain available in `/var/backups/nara-panel/`.

## Rules and client messaging

Routing and DNS match forms use the pinned 1.14.11 vocabulary. Panel accounts map to stable `auth_user` identities (`client-ID`), while the detected `client` field means an application fingerprint. Source/inbound, domains, IP networks, ports, detected protocols, process/device state and shared lists are grouped by purpose. Destination domains and destination address predicates share an OR group; port/source groups and other conditions are combined with AND, following the [official rule semantics](https://sing-box.sagernet.org/configuration/route/rule/). DNS response fields use an earlier Evaluate response rule and `match_response`, followed by Respond or another action. Source metadata is available on hijacked client queries; internal core lookups can lack it.

The private page is a bearer credential. Anyone who receives it can see that account’s links and usage. Use HTTPS for remotely shared service pages and panel administration. Rotate the subscription link to invalidate its service page and bot binding. The page has no administrator session access, no third-party assets, no-store/referrer/frame protections and bounded request handling. A username or manually entered Telegram contact never grants bot access.

Email templates use allowlisted placeholders and escaped HTML. Emails include up to 20 connection links and six QR images; the service page includes all formats. No new runtime Python dependency is needed. Portable backups include contacts and SMTP/templates; restore disables email and bot delivery for review. New destination servers require fresh chat pairing.


## 0.12.0 · Connected clients and consolidated preferences

Verified Telegram pairing records the numeric private-chat user ID on the client account without restarting proxy connections. Existing valid bindings are repaired on startup. The private page shows **Connected** after confirmation, refreshes while a pairing is pending and when the owner returns to the page, and uses **Configuration Link** for individual proxy URIs. Manually editing a contact still cannot authorize bot access.

Bot replies and the private page refresh the shared, serialized traffic counters before reading usage. Unit-aware byte formatting keeps small transfers visible. There is no change to quota resets or persisted usage.

**Notifications** now contains the private client bot and an independent **Telegram alert thresholds** card. **Email** focuses on SMTP/templates and provides previews with fictitious client values and local QR codes; previewing sends nothing. Settings use a single header **Save settings** button for general, time zone, server allowance, navigation and managed access preferences. Access changes run last because they can restart the panel. Failed access changes report that preferences were saved. Server allowance controls and panel display accounting share one card; alert-only saves preserve billing settings and vice versa. New installations name their default UDP `1.1.1.1:53` resolver **Cloudflare**; existing resolver choices are retained.

The 0.12.0 source-selection workflow was superseded in 0.13.0: Routing and DNS forms now expose native `inbound`, `auth_user` and action fields directly. Each selected list matches any member; selecting both lists requires an inbound AND an authenticated account match. Source-only rules need no domain condition. These semantics follow the [official traffic rule fields](https://sing-box.sagernet.org/configuration/route/rule/) and [DNS rule fields](https://sing-box.sagernet.org/configuration/dns/rule/) and are exercised with real proxy traffic through a second gateway and distinct DNS answers.

Updates report checked stages: published release, download, integrity/extraction, private backup, install/restart and health verification. The progress bar stays indeterminate until a stage is reported and does not invent an elapsed-time percentage. An older installed updater may show its previous update UI for the upgrade that first installs this feature.


## 0.13.0 · Native sing-box traffic and DNS rules

Both rule dialogs use the pinned **1.14.3** schema and the official [traffic rule](https://sing-box.sagernet.org/configuration/route/rule/), [traffic action](https://sing-box.sagernet.org/configuration/route/rule_action/), [DNS rule](https://sing-box.sagernet.org/configuration/dns/rule/) and [DNS action](https://sing-box.sagernet.org/configuration/dns/rule_action/) semantics. The previous domain/IP/ports/source match modes and panel-account picker are removed. The form does not invent fields or automatically choose an outbound or DNS server.

Use `default` for native match fields, or `logical` with `mode: and/or` and nested match-only `rules`. The action selector contains every action supported by the installed schema. Scalar/list, integer/string and boolean/string values retain their types; DNS `query_type` supports record names and numbers, and `match_response` supports booleans or evaluation tags. `client` is the sniffed application type; `auth_user` is the inbound’s actual authenticated username (`client-ID` for managed panel users, visible in the server configuration).

An empty default rule is a valid catch-all. Domain/address conditions share an OR group; destination-port, source-address and source-port groups are combined with the other match fields using AND. Logical children combine through their selected mode. Each child using DNS response fields needs its own `match_response`; a sibling does not supply that context. Tagged responses returned with `respond` use a default rule, since the 1.14.3 core rejects binding a logical response action to a child’s response tag. Complete configuration validity and DNS evaluation order are checked by the real core before changes are committed.

NARA record metadata (display label and enabled state) is separate from native configuration. Existing rules are preserved; editing and JSON conversion retain scalar/list values, explicit false/zero/empty values, logical nesting and unknown stored fields. Fields introduced in newer documentation, such as 1.15-only match fields, are not exposed to the 1.14.3 core. Existing managed-DNS and private-network policies are unchanged and remain visible in Routing.

![Native DNS action form](screenshots/dns-rule-0.13.0.png)


## 1.14.4.1 · Core-aligned panel versions and direct uninstall

The first three numbers identify the compatible Sing-box core. The fourth counts panel releases for that core. For example, panel `1.14.4.2` would still target Sing-box `1.14.4`.

To move from panel `0.14.5` or earlier to the four-part version format on managed Linux, run `sudo nara` and choose **2 — Upgrade panel only (keep current core)**. After this one-time upgrade, **Overview → Update panel** supports four-part versions.

Run `sudo nara uninstall` from an interactive terminal for direct removal. The command requires typing `DELETE NARA DATA` and retains existing backup archives.

## 0.14.3 · Sing-box 1.14.4 and clearer Inbounds

- This release targets the stable Sing-box 1.14.4 schema and compatible Linux builds for amd64 and arm64. The upstream patch fixes DNS caching and resolution, QUIC, outbound groups, and other runtime issues.
- Sing-box removed the unimplemented `direct` traffic-rule action. Existing records remain visible and inactive, as they were at runtime. To turn one into an active rule, edit it, choose `route` and select a Direct destination. Existing duplicate outbound group members are deduplicated in the generated configuration in their original order.
- Inbound forms separate basic setup, protocol settings, applicable transport controls, and advanced options. Standalone listeners also have a JSON tab.
- Destinations has its own sidebar entry. On wider screens, Overview places Server resources, Server information, Server traffic, and Server allowance on one row.

On managed Linux, update the panel first, then use **Overview → Update core** to install 1.14.4 after the configuration checks.

## 0.14.2 · Compatible core updates and compact Overview

- **Update core** is separate from **Update panel**. Sign in to a managed Linux installation, open **Overview**, and follow the backup and confirmation steps when a compatible upgrade is offered.
- The broker verifies the pinned core archive and checks both saved and active settings as the panel user before stopping anything. The core and its matching library are switched together. If startup fails, the previous bundle is restored and checked.
- This release keeps Sing-box **1.14.3** as its compatible target. Installations already on 1.14.3 or newer cannot use this button to downgrade or reinstall. A newer upstream release alone does not enable it.
- Server resources and Service information are now side by side above the traffic charts on wider screens and stack on narrow screens.

## 0.14.1 · Faster entry and clearer configuration errors

- Overview and sidebar refreshes preserve keyboard focus while updating live values.
- Panel entry checks for updates in the background without delaying sign-in.
- Known Sing-box validation failures identify what to fix. Raw diagnostics stay in the private core log, and rejected changes keep the previous working configuration.
- Selected text in Ember Light has better contrast. This panel-only update keeps the installed Sing-box core and Python dependencies.

On a managed Linux installation, sign in again to check for the release, then use **Overview → Update panel** and follow the backup and confirmation steps.

## 0.14.0 · Ember, Volt and Lagoon

Settings → Appearance offers **Ember**, **Volt** and **Lagoon**, each in Light, Dark or Follow device mode. Selection previews immediately; the single Save settings button saves it for the panel. A small local appearance cache avoids a light flash on reload. The skins share geometry and use local CSS/system fonts, with no external theme framework or remote assets. Settings has section shortcuts and a persistent save heading.

Traffic and DNS rule forms retain the native 1.14.3 model. Inbound tags, authenticated users, shared rule sets, networks and protocol choices use searchable multiple selection. Managed accounts display their names while saving the actual `auth_user` identity; `client` continues to mean the sniffed application. Existing scalar/list and unknown stored values remain intact. Common match fields appear first, additional fields stay available, and a live summary links directly to the selected action/destination.

Clients now separates **Active** (account eligibility) from **Online** (open authenticated traffic connections). The monitor reads the official 1.14.3 `daemon.StartedService/SubscribeConnections` initial snapshot, excludes closed connections and sends only aggregate client counts to administrators. It uses a separate loopback-only API service with a random secret and port, no dashboard download, and bounded polling. It does not alter a user-configured Clash API or API service. An idle VPN may have no open traffic flows; unavailable/stale monitoring is displayed explicitly rather than treated as proof of being offline. Counts update on the regular dashboard refresh without replacing client selections.

The Overview version strip no longer shrinks one component beneath the other when an update is available. Compact update text, responsive timestamps (full time remains in the tooltip) and horizontal overflow on narrow screens keep the strip on one line.

![Appearance settings](screenshots/settings-skins-0.14.0.png)
![Routing choices](screenshots/routing-combos-0.14.0.png)
