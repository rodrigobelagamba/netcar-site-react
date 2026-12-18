#!/usr/bin/env bash
# Same mkdir/token protocol as site-publish-lock.mjs. Source from a Bash caller.
# Adds owner.json (pid, /proc start time, pgrp, session, pid ns, boot id, hostname)
# and retires a lock only when owner.json proves the owner and every member of its
# process group/session are gone on this same host/boot/pid namespace.

netcar_site_lock_stat_fields() {
  # prints: state ppid pgrp session starttime
  local pid="$1" text rest
  [ -r "/proc/$pid/stat" ] || return 1
  text="$(cat "/proc/$pid/stat" 2>/dev/null)" || return 1
  rest="${text##*) }"
  set -- $rest
  printf '%s %s %s %s %s\n' "$1" "$2" "$3" "$4" "${20}"
}

netcar_site_lock_write_owner() {
  local dir="$1" fields pidns boot
  fields="$(netcar_site_lock_stat_fields self)" || return 0
  pidns="$(readlink /proc/self/ns/pid 2>/dev/null)" || return 0
  boot="$(cat /proc/sys/kernel/random/boot_id 2>/dev/null)" || return 0
  [ -n "$pidns" ] && [ -n "$boot" ] || return 0
  set -- $fields
  (umask 077; printf '{"version":1,"pid":%s,"procStartTime":"%s","pgrp":%s,"session":%s,"pidns":"%s","bootId":"%s","hostname":"%s","acquiredAt":"%s","label":"bash"}\n' \
    "$$" "$5" "$3" "$4" "$pidns" "$boot" "$(hostname)" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" > "$dir/owner.json.tmp") || return 0
  mv -f "$dir/owner.json.tmp" "$dir/owner.json" 2>/dev/null || rm -f "$dir/owner.json.tmp"
  return 0
}

netcar_site_lock_json_field() {
  # minimal extractor for flat owner.json written by mjs/sh
  local file="$1" key="$2"
  sed -n 's/.*"'"$key"'":[[:space:]]*"\{0,1\}\([^",}]*\)"\{0,1\}.*/\1/p' "$file" | head -n 1
}

# returns 0 only if proven orphan
netcar_site_lock_is_orphan() {
  local dir="$1" f="$1/owner.json" fields
  local pid start pgrp sess pidns boot host version
  [ -f "$f" ] || return 1
  version="$(netcar_site_lock_json_field "$f" version)"
  [ "$version" = 1 ] || return 1
  pid="$(netcar_site_lock_json_field "$f" pid)"
  start="$(netcar_site_lock_json_field "$f" procStartTime)"
  pgrp="$(netcar_site_lock_json_field "$f" pgrp)"
  sess="$(netcar_site_lock_json_field "$f" session)"
  pidns="$(netcar_site_lock_json_field "$f" pidns)"
  boot="$(netcar_site_lock_json_field "$f" bootId)"
  host="$(netcar_site_lock_json_field "$f" hostname)"
  case "$pid$pgrp$sess" in ''|*[!0-9]*) return 1 ;; esac
  case "$start" in ''|*[!0-9]*) return 1 ;; esac
  [ "$pid" -gt 0 ] && [ "$pgrp" -gt 0 ] && [ "$sess" -gt 0 ] || return 1
  [ -n "$pidns" ] && [ -n "$boot" ] && [ -n "$host" ] || return 1
  [ "$host" = "$(hostname)" ] || return 1
  [ "$boot" = "$(cat /proc/sys/kernel/random/boot_id 2>/dev/null)" ] || return 1
  [ "$pidns" = "$(readlink /proc/self/ns/pid 2>/dev/null)" ] || return 1

  netcar_site_lock_owner_alive() {
    local s
    s="$(netcar_site_lock_stat_fields "$pid")" || return 1
    set -- $s
    [ "$5" = "$start" ] && [ "$1" != Z ]
  }
  netcar_site_lock_owner_alive && return 1

  local p s n=0
  for p in /proc/[0-9]*; do
    s="$(netcar_site_lock_stat_fields "${p#/proc/}")" || continue
    n=$((n + 1))
    set -- $s
    [ "$1" = Z ] && continue
    if [ "$3" = "$pgrp" ] || [ "$4" = "$sess" ]; then return 1; fi
  done
  [ "$n" -gt 0 ] || return 1
  netcar_site_lock_owner_alive && return 1
  return 0
}

netcar_site_lock_retire_orphan() {
  local root="$1" dir="$root/.devops/site-publish.lock" token retired
  [ -r "$dir/token" ] || return 1
  token="$(cat "$dir/token" 2>/dev/null)"
  case "$token" in ''|*[!A-Za-z0-9-]*) return 1 ;; esac
  [ "${#token}" -le 80 ] || return 1
  netcar_site_lock_is_orphan "$dir" || return 1
  [ "$(cat "$dir/token" 2>/dev/null)" = "$token" ] || return 1
  retired="$root/.devops/retired-publish-locks/orphan-$token"
  mkdir -p "$root/.devops/retired-publish-locks" 2>/dev/null || return 1
  if mv -T "$dir" "$retired" 2>/dev/null; then
    if [ "$(cat "$retired/token" 2>/dev/null)" = "$token" ]; then return 0; fi
    mv -T "$retired" "$dir" 2>/dev/null || true
    return 1
  fi
  [ -d "$dir" ] && return 1
  return 0
}

netcar_site_lock_acquire() {
  local root="$1" wait_seconds="${2:-0}" started="$SECONDS" tried_retire=0
  NETCAR_SITE_LOCK_DIR="$root/.devops/site-publish.lock"
  mkdir -p "$root/.devops"
  if [ -n "${NETCAR_SITE_LOCK_TOKEN:-}" ]; then
    [ -r "$NETCAR_SITE_LOCK_DIR/token" ] &&
      [ "$(cat "$NETCAR_SITE_LOCK_DIR/token")" = "$NETCAR_SITE_LOCK_TOKEN" ] || return 75
    NETCAR_SITE_LOCK_OWNED=0
    return 0
  fi
  while ! (umask 077; mkdir "$NETCAR_SITE_LOCK_DIR") 2>/dev/null; do
    if [ "$tried_retire" = 0 ]; then
      tried_retire=1
      if netcar_site_lock_retire_orphan "$root"; then
        continue
      fi
    fi
    if [ "$((SECONDS - started))" -ge "$wait_seconds" ]; then
      echo "NETCAR_SITE_PUBLISH_BUSY" >&2
      return 75
    fi
    sleep 2
  done
  NETCAR_SITE_LOCK_TOKEN="$(cat /proc/sys/kernel/random/uuid)"
  (umask 077; printf '%s\n' "$NETCAR_SITE_LOCK_TOKEN" > "$NETCAR_SITE_LOCK_DIR/token")
  netcar_site_lock_write_owner "$NETCAR_SITE_LOCK_DIR"
  export NETCAR_SITE_LOCK_TOKEN
  NETCAR_SITE_LOCK_OWNED=1
}

netcar_site_lock_release() {
  if [ "${NETCAR_SITE_LOCK_OWNED:-0}" = 1 ] &&
    [ -r "$NETCAR_SITE_LOCK_DIR/token" ] &&
    [ "$(cat "$NETCAR_SITE_LOCK_DIR/token")" = "${NETCAR_SITE_LOCK_TOKEN:-}" ]; then
    rm -f "$NETCAR_SITE_LOCK_DIR/owner.json" "$NETCAR_SITE_LOCK_DIR/owner.json.tmp" "$NETCAR_SITE_LOCK_DIR/token"
    rmdir "$NETCAR_SITE_LOCK_DIR"
    unset NETCAR_SITE_LOCK_TOKEN
  fi
  NETCAR_SITE_LOCK_OWNED=0
}
