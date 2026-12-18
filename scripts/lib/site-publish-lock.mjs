import {
  mkdirSync, readFileSync, readdirSync, readlinkSync, renameSync, rmdirSync, statSync, unlinkSync, writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { hostname } from 'node:os';

/**
 * One lock shared by the host cron, CI synchronization and container deploys.
 *
 * Protocol (unchanged): atomic mkdir of .devops/site-publish.lock, then a random
 * token file. site-publish-lock.sh and the inline bootstrap in
 * .github/workflows/devops-deploy.yml keep using the same mkdir + token protocol.
 *
 * Addition: the owner also writes owner.json (pid, /proc start time, process
 * group, session, pid namespace, boot id, hostname). An existing lock is only
 * retired to .devops/retired-publish-locks/ when owner.json proves that the owner
 * process AND every process of its process group and session are gone, on this
 * same host, boot and pid namespace. Legacy locks (no owner.json), other hosts,
 * other pid namespaces (containers) or any doubt => the lock is kept and the
 * caller gets NETCAR_SITE_PUBLISH_BUSY as before.
 */

const OWNER_FILE = 'owner.json';

function readText(path) {
  try { return readFileSync(path, 'utf8'); } catch { return null; }
}

/** Parse /proc/<pid>/stat (comm may contain spaces and parentheses). */
function parseStat(text) {
  if (!text) return null;
  const close = text.lastIndexOf(')');
  if (close < 0) return null;
  const rest = text.slice(close + 2).trim().split(/\s+/);
  // rest[0] is field 3 (state), rest[1] field 4 (ppid)
  return {
    state: rest[0],
    ppid: Number(rest[1]),
    pgrp: Number(rest[2]),
    session: Number(rest[3]),
    starttime: rest[19],
  };
}

function procInfo(pid) {
  return parseStat(readText('/proc/' + pid + '/stat'));
}

function selfIdentity() {
  const stat = procInfo('self');
  let pidns = null;
  try { pidns = readlinkSync('/proc/self/ns/pid'); } catch {}
  const bootId = (readText('/proc/sys/kernel/random/boot_id') || '').trim() || null;
  if (!stat || !pidns || !bootId) return null;
  return {
    pid: process.pid,
    procStartTime: stat.starttime,
    pgrp: stat.pgrp,
    session: stat.session,
    pidns,
    bootId,
    hostname: hostname(),
  };
}

function listProcesses() {
  let names;
  try { names = readdirSync('/proc'); } catch { return null; }
  const out = [];
  for (const name of names) {
    if (!/^\d+$/.test(name)) continue;
    const st = procInfo(name);
    if (st) out.push({ pid: Number(name), ...st });
  }
  return out;
}

const isPositiveInt = (v) => Number.isInteger(v) && v > 0;

function ownerAlive(owner) {
  const cur = procInfo(owner.pid);
  return Boolean(cur && cur.starttime === owner.procStartTime && cur.state !== 'Z');
}

/** True only when the recorded owner and all members of its group/session are proven gone. */
export function isOrphanOwner(owner, self = selfIdentity()) {
  if (!owner || typeof owner !== 'object' || !self) return false;
  if (owner.version !== 1) return false;
  if (!isPositiveInt(owner.pid) || !isPositiveInt(owner.pgrp) || !isPositiveInt(owner.session)) return false;
  if (typeof owner.procStartTime !== 'string' || !/^\d+$/.test(owner.procStartTime)) return false;
  if (typeof owner.hostname !== 'string' || owner.hostname !== self.hostname) return false;
  if (typeof owner.bootId !== 'string' || owner.bootId !== self.bootId) return false;
  if (typeof owner.pidns !== 'string' || owner.pidns !== self.pidns) return false;
  if (ownerAlive(owner)) return false;
  const procs = listProcesses();
  if (!procs || procs.length === 0) return false;
  for (const p of procs) {
    if (p.state === 'Z') continue;
    if (p.pgrp === owner.pgrp || p.session === owner.session) return false;
  }
  if (ownerAlive(owner)) return false;
  return true;
}

function readToken(lockDir) {
  const t = readText(join(lockDir, 'token'));
  return t === null ? null : t.trim();
}

function readOwner(lockDir) {
  try { return JSON.parse(readFileSync(join(lockDir, OWNER_FILE), 'utf8')); } catch { return null; }
}

function writeOwner(lockDir, label) {
  const id = selfIdentity();
  if (!id) return; // no /proc: lock stays legacy-style and is never auto-retired
  const owner = {
    version: 1,
    ...id,
    acquiredAt: new Date().toISOString(),
    label: String(label || '').slice(0, 200),
  };
  const tmp = join(lockDir, OWNER_FILE + '.tmp');
  writeFileSync(tmp, JSON.stringify(owner) + '\n', { flag: 'wx', mode: 0o600 });
  renameSync(tmp, join(lockDir, OWNER_FILE));
}

/**
 * Archive a provably orphan lock. The destination name is derived from the old
 * token, so the rename target is unique to that lock: a competitor that already
 * retired it (and maybe re-acquired a new lock) can never have its new lock
 * moved, because renaming onto the existing non-empty retired dir fails.
 * Returns true when the stale lock is gone (retired by us or by a competitor).
 */
function retireOrphanLock(stateDir, lockDir) {
  const token = readToken(lockDir);
  if (!token || !/^[A-Za-z0-9-]{1,80}$/.test(token)) return false;
  if (!isOrphanOwner(readOwner(lockDir))) return false;
  if (readToken(lockDir) !== token) return false;
  const retiredRoot = join(stateDir, 'retired-publish-locks');
  try { mkdirSync(retiredRoot, { recursive: true, mode: 0o700 }); } catch { return false; }
  const dest = join(retiredRoot, 'orphan-' + token);
  try {
    renameSync(lockDir, dest);
  } catch {
    // Already retired by a competitor (source gone) => caller may retry mkdir.
    try { statSync(lockDir); return false; } catch { return true; }
  }
  if (readToken(dest) !== token) {
    // Moved something that is not the orphan we inspected: put it back if possible.
    try { renameSync(dest, lockDir); } catch {}
    return false;
  }
  return true;
}

export function acquireSitePublishLock(rootDir, env = process.env) {
  const stateDir = join(rootDir, '.devops');
  const lockDir = join(stateDir, 'site-publish.lock');
  const tokenFile = join(lockDir, 'token');
  const inherited = env.NETCAR_SITE_LOCK_TOKEN;
  const busy = () => Object.assign(new Error('NETCAR_SITE_PUBLISH_BUSY'), { code: 'NETCAR_SITE_PUBLISH_BUSY', exitCode: 75 });
  if (inherited) {
    let existing;
    try { existing = readFileSync(tokenFile, 'utf8').trim(); } catch { throw busy(); }
    if (existing !== inherited) throw busy();
    return () => {};
  }
  mkdirSync(stateDir, { recursive: true, mode: 0o700 });
  for (let attempt = 0; ; attempt += 1) {
    try { mkdirSync(lockDir, { mode: 0o700 }); break; } catch (error) {
      if (error.code !== 'EEXIST') throw error;
      if (attempt === 0 && retireOrphanLock(stateDir, lockDir)) continue;
      throw busy();
    }
  }
  const token = randomUUID();
  try {
    writeFileSync(tokenFile, token + '\n', { flag: 'wx', mode: 0o600 });
    try { writeOwner(lockDir, env.NETCAR_SITE_LOCK_LABEL || process.argv[1] || 'node'); } catch {}
  } catch (error) {
    try { removeAll(lockDir); rmdirSync(lockDir); } catch {}
    throw error;
  }
  env.NETCAR_SITE_LOCK_TOKEN = token;
  let released = false;
  let keepOnExit = false;
  const release = () => {
    if (released) return;
    released = true;
    cleanupSignals();
    // Never remove another owner's lock; stale locks require proof or operator inspection.
    try {
      if (keepOnExit) return;
      let current;
      try { current = readFileSync(tokenFile, 'utf8').trim(); } catch { return; }
      if (current !== token) return;
      removeAll(lockDir);
      rmdirSync(lockDir);
    } catch {} finally {
      if (env.NETCAR_SITE_LOCK_TOKEN === token) delete env.NETCAR_SITE_LOCK_TOKEN;
    }
  };

  // Signal cleanup: release only our own lock, and only when no child process is
  // still running (an upload/build child could otherwise keep publishing).
  const handlers = [];
  function cleanupSignals() {
    for (const [sig, fn] of handlers) process.removeListener(sig, fn);
    handlers.length = 0;
  }
  for (const [sig, code] of [['SIGTERM', 143], ['SIGINT', 130], ['SIGHUP', 129]]) {
    const fn = () => {
      if (hasLiveChild(process.pid)) keepOnExit = true;
      release();
      process.exit(code);
    };
    handlers.push([sig, fn]);
    process.on(sig, fn);
  }
  return release;
}

function removeAll(dir) {
  for (const name of readdirSync(dir)) {
    try { unlinkSync(join(dir, name)); } catch {}
  }
}

/** True if any live descendant of pid exists (or /proc cannot be inspected). */
function hasLiveChild(pid) {
  const procs = listProcesses();
  if (!procs) return true;
  const children = new Map();
  for (const p of procs) {
    if (!children.has(p.ppid)) children.set(p.ppid, []);
    children.get(p.ppid).push(p);
  }
  const stack = [pid];
  while (stack.length) {
    const cur = stack.pop();
    for (const c of children.get(cur) || []) {
      if (c.state !== 'Z') return true;
      stack.push(c.pid);
    }
  }
  return false;
}
