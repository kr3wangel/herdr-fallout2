export function ago(since,now){if(since==null)return "";const d=Math.floor((now-since)/1000);if(d<10)return "now";if(d<60)return d+"s ago";const m=Math.floor(d/60);if(m<60)return m+"m ago";const h=Math.floor(m/60);if(h<24)return h+"h ago";return Math.floor(h/24)+"d ago";}
export function groupCounts(agents){const n={working:0,blocked:0,done:0,idle:0};for(const a of agents)if(Object.hasOwn(n,a.status))n[a.status]++;return n;}
export function isStale(agent,now){return(agent.status==="idle"||agent.status==="done")&&agent.since!=null&&now-agent.since>86400000;}
export function visibleSpaces(spaces,vaultIds,hidden){return hidden?spaces.filter(s=>s.active||!vaultIds.includes(s.id)):spaces;}
