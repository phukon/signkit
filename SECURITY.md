# Security and recovery

Use a trusted checkout, PATH, Git configuration, native signing tools and home directory. Signkit reads Git includes. GnuPG may maintain its own local metadata. Never paste passphrases into Signkit or share private key files.

**Treat ~/.signkit as sensitive.** Before applying changes Signkit saves a complete copy of the original Git config in a private recovery file. Base64 provides no encryption. Embedded remote credentials and other private settings may be present. Keep this directory out of sync services and version control. Unix permissions are 0700 for the directory and 0600 for new records. Windows ACL behavior has not been verified.

The Configuration editor and History can create temporary copies of the full
configuration for editing and comparison. The advanced editor may retain its
own backups. Hide configuration screens, diffs and key details when recording.
Use `bun run demo` to show Doctor with fictional data.

History restores the entire file to its state before the selected change.
Verify the scope and review all later changes that will be reversed. Signkit
checks that each saved change connects to the next and blocks a restore
across an outside edit.

Signkit uses a Git config lock and compares the current file with the preview before replacement. Undo refuses any intervening content change. If a process crashes, the history and config may disagree. Preserve both files. Inspect outstanding locks and confirm no writer is active. Compare the intended settings manually before recovering. Never replace unrelated edits blindly.

Report security issues privately to the maintainer using the repository's private reporting channel when available. Include the version, operating system, command and synthetic reproduction. Exclude config backups, personal paths, key material and agent logs.
