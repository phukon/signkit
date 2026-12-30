#!/usr/bin/env bash
set -eu
tmp=$(mktemp -d)
export HOME="$tmp" GIT_CONFIG_NOSYSTEM=1 GIT_CONFIG_GLOBAL="$tmp/.gitconfig"
unset GIT_DIR GIT_WORK_TREE GIT_CONFIG GIT_CONFIG_COUNT GIT_CONFIG_PARAMETERS SSH_AUTH_SOCK SSH_AGENT_PID
trap 'if [ -n "${SSH_AGENT_PID:-}" ]; then ssh-agent -k >/dev/null; fi; rm -rf "$tmp"' EXIT
eval "$(ssh-agent -s -a "$tmp/socket")"
test -n "${SSH_AGENT_PID:-}"
ssh-keygen -C demo -q -t ed25519 -N '' -f "$tmp/key"
ssh-add "$tmp/key"
git init -q "$tmp/repo"
git -C "$tmp/repo" config user.email demo@example.invalid
export REPO="$tmp/repo"
bun -e '
import {change,selectKey,saveProfile,loadProfile} from "./src/manage";
import {inventory} from "./src/keys";
import {verify} from "./src/verify";
import {config} from "./src/tools";
import {doctor} from "./src/doctor";
import assert from "node:assert/strict";
import {readFileSync,appendFileSync,writeFileSync} from "node:fs";
const dir=process.env.REPO;
const path=dir+"/.git/config";
const read=()=>readFileSync(path,"utf8");
const original=read();
const keys=await inventory("ssh");
const id=keys[0].fingerprint;
const key=await selectKey("ssh",id,async()=>"");
saveProfile("demo",{format:"ssh",id});
assert.equal(loadProfile("demo").id,id);
const apply=async()=>"apply";
await change(dir,false,"setup",key,true,apply);
await change(dir,false,"setup",key,false,async()=>"no");
assert.equal(read(),original);
await change(dir,false,"setup",key,false,apply);
assert.deepEqual(doctor(await config(dir),keys),[]);
assert.deepEqual(await verify(dir,async()=>"sign"),{signed:true,verified:true});
const global=process.env.GIT_CONFIG_GLOBAL;
writeFileSync(global,"[user]\n  name = Example\n");
const originalGlobal=readFileSync(global,"utf8");
await change(dir,true,"setup",key,false,apply);
assert.match(readFileSync(global,"utf8"),/signingkey/i);
await change(dir,true,"undo",undefined,false,apply);
assert.equal(readFileSync(global,"utf8"),originalGlobal);
const changed=read();
appendFileSync(path,"\n# unrelated edit\n");
await assert.rejects(change(dir,false,"undo",undefined,false,apply));
writeFileSync(path,changed);
await change(dir,false,"undo",undefined,false,apply);
assert.equal(read(),original);
console.log("SSH setup, signing, verification, conflict detection and rollback passed.");
'
