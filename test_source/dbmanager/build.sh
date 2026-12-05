#!/usr/bin/env bash

cleanup() {
    # Bu kabuğun alt süreçlerini bul ve sonlandır
    local pids
    pids=$(pgrep -P $$ 2>/dev/null)
    if [[ -n "$pids" ]]; then
        kill -TERM $pids 2>/dev/null
        sleep 0.5
        kill -KILL $pids 2>/dev/null
    fi
}

trap cleanup EXIT INT TERM

{ sudo /complie/build run pass=123 2>&1 | sed 's/^/[BUILD] /'; } &
{ sudo /complie/merger path=/complie/test_source/dbmanager/public goal=index.js head="//@ 0 @//" up=1 2>&1 | sed 's/^/[MERGER] /'; } &

wait