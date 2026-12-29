# Signkit 0.1.0

Diagnose and configure real Git commit signing with OpenPGP or SSH. Run Doctor in a trusted repository to check signing settings and key availability. Setup changes real Git configuration after confirmation.

## Run

Use Bun 1.3.0 and Git with support for configuration scopes. Install GnuPG for OpenPGP or OpenSSH with a running agent for SSH. No package installation is needed.

```sh
git clone https://github.com/phukon/signkit.git
cd signkit
bun start
bun run build
./signkit doctor --repo /path/to/repository
./signkit
```

### Interactive mode

Run `./signkit` or `bun start` to keep the menu open. Use `--repo PATH` to work in another repository.

- Use ↑ and ↓ or 1–9 to highlight an action. Press Enter to open it.
- Scroll results with ↑ and ↓. Enter or Esc returns to the menu.
- Press Esc to cancel a prompt, ? for help, or q to quit from the menu or results.

**Configuration** shows your Git email, key selector, program and scope locally.
Hide this screen before sharing your terminal. The `config` command and its JSON
output keep identity values redacted.

**OpenPGP keys** groups subkeys beneath each primary key. Git can select a
primary whose private part is offline while GPG signs with an available
subkey. Verify preserves that choice. A trailing `!` forces the exact key.

Explicit commands run once and exit. Examples below assume `signkit` is on PATH.
You can also use `./signkit` directly. Optional Linux installation:

```sh
install -Dm755 ./signkit ~/.local/bin/signkit
```

Bash and Fish users can source the matching script in completions/.

## Investigate first

```sh
signkit config --origins
signkit keys list
signkit keys list --format ssh
signkit doctor --json
signkit report > my-signkit-report.json
```

Git resolves includes and scope precedence. Doctor checks metadata, including OpenPGP primary and signing subkey expiry. It never invokes a repository's custom signing command. Start your normal GPG agent first. SSH inspection supports public identities loaded in the agent. File selectors and dynamic key selection get warnings. Inspect full fingerprints with `signkit keys inspect ID` and the matching format flag.

Report emits versioned JSON containing format, scope and findings. Inspect it before sharing. Config origins, key listings, previews and history are for local use. Exit codes are 0 for completed checks including warnings, 1 for error findings, 2 for invalid usage and 3 for incomplete inspection or operational failures.

## Make a change

```sh
signkit setup --format ssh --dry-run
signkit setup --format ssh
signkit doctor
signkit verify
signkit history
signkit undo --dry-run
signkit undo
```

Select a key by number or pass its full fingerprint after setup. Omit the format flag for OpenPGP. Setup pins a signing-capable OpenPGP fingerprint or an inline SSH public identity and enables commit signing. It defaults to the repository config shared by its worktrees. Type apply to approve a write. Use --global explicitly on setup, history or undo for an existing ~/.gitconfig or GIT_CONFIG_GLOBAL file. Overrides can still take precedence. Run Doctor afterward.

Verify requests permission to sign an empty test commit in a temporary repository. It uses native signing tools, an explicit fingerprint or inline SSH key and a temporary SSH allowed signers file. This tests local signing and verification independently of hosting provider trust, hooks and repository policy.

## Profiles and native key management

```sh
signkit profile create work --format ssh
signkit profile list
signkit profile use work --dry-run
signkit profile use work
signkit keys generate
signkit keys import /path/to/trusted-key
```

Profiles store format and fingerprint only. Generation and import delegate to GnuPG. With --format ssh these commands launch ssh-keygen and ssh-add respectively. Follow the native prompts. Key operations are separate from Git configuration and cannot be undone by Signkit.

## Development

See the [contribution walkthrough](TUTORIAL.md) to add a diagnostic using an isolated Git fixture.

Run `bun test`, then `bun run build`. On Linux, run `bash tests/ssh.sh` and `bash tests/gpg.sh` with local agent sockets available. Both use disposable homes and keys. Run `bun run bench` for first-run, median and p95 CLI timings on an empty repository. CI builds native binaries with SHA-256 manifests. Check a downloaded artifact with `sha256sum -c SHA256SUMS` in its directory.

To uninstall, first undo any unwanted config changes. Remove the installed binary and any completion sourcing lines. Review ~/.signkit before deleting it, as it holds recovery data. See [security and recovery](SECURITY.md).
