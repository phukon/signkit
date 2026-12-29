# Signkit

Signkit is a terminal sandbox for Git commit signing. Try different signing
settings, switch between demo keys and use **Doctor** to diagnose a missing
key or disabled signing.

All settings and keys are fictional. Signkit runs offline, leaves your Git
configuration untouched and never signs a commit.

## Quick start

Install [Bun](https://bun.com/docs/installation), then run the following commands.

```sh
git clone https://github.com/phukon/signkit.git
cd signkit
bun start
```

No package installation is needed. Use **↑** and **↓** or a number to
highlight an action. Press **Enter** to select, **Esc** to go back or **q**
to quit.

## Diagnose a missing key

On the first launch, choose **Doctor**. The demo starts with signing disabled
and a configured key that’s missing from the keyring.

```text
GPG_SIGN_DISABLED
SIGNING_KEY_NOT_FOUND
```

1. Choose **Import Key** to add the spare demo key to the keyring.
2. Open **Start** and select `DEMO_KEY_SPARE`. This saves the selection and
   enables signing.
3. Run **Doctor** again. You should see `No issues detected.`

Importing a key makes it available. Selecting it in **Start** makes it active.

## What Doctor checks

Doctor checks whether signing is enabled and whether the selected key exists.
It currently accepts expired keys, so even the original key dated
`2024-06-01` can pass. See [the bug report](tickets/DEVX-101.md) or
[walk through the fix](TUTORIAL.md).

## Reset the sandbox

Signkit saves demo settings in `.sandbox/.gitconfig` and keys in
`.sandbox/keys.json` under the current working directory. Run it from the
project root to reuse the same settings across sessions.

Choose **Reset** and confirm to restore the original settings and remove
imported demo keys.

## Development

| Command | Purpose |
| --- | --- |
| `bun test` | Run the diagnostic tests. |
| `bun run build` | Compile a standalone executable for your platform. |
| `./signkit` | Run the compiled app on Linux or macOS. Use `.\signkit.exe` on Windows. |

The [terminal menu](src/tui.ts) reads and saves [sandbox data](src/sandbox.ts).
The [diagnostic rules](src/core/doctor.ts) and [tests](src/core/doctor.test.ts)
live together in `src/core/`.
