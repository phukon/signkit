#!/usr/bin/env bash
set -eu
tmp=$(mktemp -d)
export HOME="$tmp" GNUPGHOME="$tmp/gpg" GIT_CONFIG_NOSYSTEM=1 GIT_CONFIG_GLOBAL="$tmp/.gitconfig"
unset GIT_DIR GIT_WORK_TREE GIT_CONFIG GIT_CONFIG_COUNT GIT_CONFIG_PARAMETERS
mkdir -m 700 "$GNUPGHOME"
trap 'gpgconf --kill gpg-agent; rm -rf "$tmp"' EXIT
gpg --batch --passphrase '' --quick-generate-key 'Test <test@example.invalid>' ed25519 cert 1y
primary=$(gpg --batch --with-colons --list-secret-keys | awk -F: '$1=="fpr" {print $10; exit}')
gpg --batch --passphrase '' --quick-add-key "$primary" ed25519 sign 1y
git init -q "$tmp/repo"
git -C "$tmp/repo" config user.signingkey "$primary"
export REPO="$tmp/repo"
bun -e '
import {change,selectKey} from "./src/manage";
import {inventory} from "./src/keys";
import {verify} from "./src/verify";
import assert from "node:assert/strict";
const dir=process.env.REPO;
const [k,sub]=await inventory("openpgp");
assert.deepEqual(k.emails,["test@example.invalid"]);
assert.equal(k.signing,false);
assert.equal(sub.primary,k.fingerprint);
assert.deepEqual(await verify(dir,async()=>"sign"),{signed:true,verified:true});
const key=await selectKey("openpgp",sub.fingerprint,async()=>"");
await change(dir,false,"setup",key,false,async()=>"apply");
assert.deepEqual(await verify(dir,async()=>"sign"),{signed:true,verified:true});
'
./signkit doctor --repo "$tmp/repo"
