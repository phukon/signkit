# Security and recovery

Use a trusted checkout, PATH, Git configuration, native signing tools and home directory. Signkit reads Git includes. GnuPG may maintain its own local metadata. Never paste passphrases into Signkit or share private key files.

**Treat ~/.signkit as sensitive.** Before applying changes Signkit saves a complete copy of the original Git config in a private recovery file. Base64 provides no encryption. Embedded remote credentials and other private settings may be present. Keep this directory out of sync services and version control. Unix permissions are 0700 for the directory and 0600 for new records. Windows ACL behavior has not been verified.

Signkit uses a Git config lock and compares the current file with the preview before replacement. Undo refuses any intervening content change. If a process crashes, the history and config may disagree. Preserve both files. Inspect outstanding locks and confirm no writer is active. Compare the intended settings manually before recovering. Never replace unrelated edits blindly.

Report security issues privately to the maintainer using the repository's private reporting channel when available. Include the version, operating system, command and synthetic reproduction. Exclude config backups, personal paths, key material and agent logs.
