import test from "node:test";
import assert from "node:assert/strict";
import { ago, groupCounts, isStale, visibleSpaces } from "./sidebar.js";

const S=1000,M=60*S,H=60*M,now=1_000_000_000_000;

test("ago boundaries",()=>{
  assert.equal(ago(null,now),"");
  assert.equal(ago(undefined,now),"");
  assert.equal(ago(now+5*S,now),"now");
  assert.equal(ago(now-9*S,now),"now");
  assert.equal(ago(now-10*S,now),"10s ago");
  assert.equal(ago(now-59*S,now),"59s ago");
  assert.equal(ago(now-60*S,now),"1m ago");
  assert.equal(ago(now-59*M,now),"59m ago");
  assert.equal(ago(now-60*M,now),"1h ago");
  assert.equal(ago(now-23*H,now),"23h ago");
  assert.equal(ago(now-24*H,now),"1d ago");
  assert.equal(ago(now-37*H,now),"1d ago");
});

test("groupCounts tallies known statuses and ignores others",()=>{
  assert.deepEqual(groupCounts([]),{working:0,blocked:0,done:0,idle:0});
  const a=s=>({status:s});
  assert.deepEqual(groupCounts([a("working"),a("working"),a("blocked"),a("done"),a("idle"),a("idle"),a("idle"),a("weird"),a(undefined)]),{working:2,blocked:1,done:1,idle:3});
});

test("isStale",()=>{
  const ag=(status,since)=>({status,since});
  assert.equal(isStale(ag("idle",now-24*H-1),now),true);
  assert.equal(isStale(ag("done",now-25*H),now),true);
  assert.equal(isStale(ag("idle",now-24*H),now),false);
  assert.equal(isStale(ag("idle",now-H),now),false);
  assert.equal(isStale(ag("working",now-48*H),now),false);
  assert.equal(isStale(ag("blocked",now-48*H),now),false);
  assert.equal(isStale(ag("idle",null),now),false);
});

test("visibleSpaces",()=>{
  const ss=[{id:"a"},{id:"b",active:true},{id:"c"}];
  assert.deepEqual(visibleSpaces(ss,["a","c"],false),ss);
  assert.deepEqual(visibleSpaces(ss,["a","c"],true),[ss[1]]);
  assert.deepEqual(visibleSpaces(ss,["b","c"],true),[ss[0],ss[1]]);
  assert.deepEqual(visibleSpaces(ss,[],true),ss);
});
