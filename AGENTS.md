# Repository Guidelines

## Project structure

Signkit is a Bun and TypeScript CLI. Start with `src/index.ts` for command
dispatch and `src/menu.ts` for terminal input. Git settings come through
`src/tools.ts`. Doctor evaluates findings in `src/doctor.ts`. Configuration
writes and recovery share `src/manage.ts`. Terminal views live in `src/views.ts`.

## Development commands

- `bun run demo` runs Doctor twice with disposable Git settings.
- `bun test` runs the Bun tests. No dependency installation is needed.
- `bun run build` compiles the local `signkit` executable.
- `bun start` opens the real menu. Use an isolated checkout and home for testing.
- `bun run bench` measures startup on an empty repository.

## Style and conventions

Follow nearby TypeScript. Use two spaces, double quotes, semicolons and
camelCase function names. Use uppercase snake case for stable diagnostic
codes such as `IMPLICIT_KEY`. Keep output formatting separate from checks.
There is no configured lint or formatting command.

## Testing and privacy

Put focused regressions in `tests/*.test.ts`. Use `fixture()` from
`tests/fixture.ts` for CLI checks and call `cleanup()` in a `finally` block.
Check finding codes, exit status and privacy. Use fictional addresses under
`example.invalid`. Keep personal Git configuration, keys and recovery files
out of tests and reports.

On Linux, build before running `python3 tests/menu.py`. For signing changes,
`bash tests/ssh.sh` and `bash tests/gpg.sh` use disposable keys and require
local agent sockets. Record any skipped checks.

## Commits and pull requests

Recent commits use short imperative summaries, sometimes prefixed with
`feat:`. Describe one change per commit. In a pull request, link the ticket,
explain the observed behavior and include commands and results. Use synthetic
data for terminal screenshots. Call out any change to configuration writes,
recovery or JSON fields.
