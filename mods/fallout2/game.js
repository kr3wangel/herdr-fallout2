// Pure game rules, separated so lockout, likeness, rewards and movement can be tested.
export function likeness(a,b) { return [...a].filter((v,i)=>v===b[i]).length; }
export const POOLS={
  4:["COLD","CORD","CARD","WARD","WARM","FARM","FORM","FOAM","ROAM","ROAD","LOAD","LEAD","BOLD","BOND","BAND","HAND","HARD","HARM","HERD","HEAD","BEAD","BEAN","LEAN","LOAN","MOAN","MOON","MOOD","FOOD","FOLD","GOLD"],
  5:["STONE","STORE","STARE","SHARE","SHAPE","SHADE","SPADE","SPARE","SPORE","SCORE","SCARE","SNARE","STALE","SLATE","PLATE","PLANE","CRANE","CRATE","GRATE","GRADE","TRADE","TRACE","BRACE","BRAVE","GRAVE","GRAPE","DRAPE","DRONE","PRONE","PROSE"],
  6:["MASTER","MATTER","BATTER","BETTER","LETTER","LITTER","BITTER","BUTTER","BARTER","BANTER","CANTER","CENTER","RENTER","RENDER","TENDER","FENDER","LENDER","BENDER","BINDER","FINDER","WINDER","WANDER","PONDER","SENDER","SILVER","SINNER","WINNER","WINTER","DINNER","MINTER"],
  7:["CONTROL","CONSOLE","CONSULT","CONTENT","CONTEST","CONTEXT","CONVERT","CONCERT","CONCEPT","CONDUCT","PRODUCT","PROTECT","PROJECT","PRESENT","PREVENT","PROCESS","PROMISE","PREMISE","PRIVATE","PRIMATE","CLIMATE","CURRENT","TORRENT","TORMENT","COMMENT","COMMAND","COMPACT","COMPANY","COMPARE","COMPASS"]};
export const LEVELS=[{name:"NOVICE",len:4},{name:"ADVANCED",len:5},{name:"EXPERT",len:6},{name:"MASTER",len:7}];
export const WINS_TO_LEVEL=3;
export const WORDS=POOLS[4];
export function newHack(random=Math.random,level=0) { const lv=LEVELS[Math.max(0,Math.min(level,LEVELS.length-1))],pool=POOLS[lv.len],secret=pool[Math.floor(random()*pool.length)];
  const rest=pool.filter(w=>w!==secret).map(w=>({w,n:likeness(w,secret),r:random()})),close=[...rest].sort((a,b)=>b.n-a.n||a.r-b.r).slice(0,6),far=rest.filter(x=>!close.includes(x)).sort((a,b)=>a.r-b.r).slice(0,5);
  const words=[secret,...close.map(x=>x.w),...far.map(x=>x.w)].map(w=>({w,r:random()})).sort((a,b)=>a.r-b.r).map(x=>x.w);
  return {words,secret,len:lv.len,level:lv.name,tries:4,guesses:[],removed:[],used:[],log:["CLEARANCE "+lv.name+" / "+lv.len+"-LETTER PASSWORD","Select a word. Likeness = exact-position matches."],state:"play"}; }
export function progress(level,streak,won) { if(!won) return {level,streak:0,promoted:false}; const s=streak+1; if(s>=WINS_TO_LEVEL&&level<LEVELS.length-1) return {level:level+1,streak:0,promoted:true}; return {level,streak:Math.min(s,WINS_TO_LEVEL),promoted:false}; }
export function guess(g,word) { if(g.state!=="play"||g.guesses.includes(word)||g.removed.includes(word)||!g.words.includes(word)) return false; g.guesses.push(word); const n=likeness(word,g.secret); g.log.push("> "+word+" · LIKENESS "+n+"/"+g.secret.length); if(n===g.secret.length){g.state="won";g.log.push("ACCESS GRANTED / TRAINING COMPLETE");}else if(--g.tries===0){g.state="lost";g.log.push("TRAINING LOCKED / PASSWORD: "+g.secret);} return true; }
export function bracket(g,id) { if(g.state!=="play"||g.used.includes(id))return; g.used.push(id); if(id===1){g.tries=4;g.log.push("ALLOWANCE REPLENISHED");}else{const dud=g.words.find(w=>w!==g.secret&&!g.guesses.includes(w)&&!g.removed.includes(w));if(dud){g.removed.push(dud);g.log.push("DUD REMOVED");}else g.log.push("NO DUDS REMAIN");} }
export const MAP=[".......",".##.#..","..C.#C.",".#..#..",".C#....","...##..","......V"];
export function newSalvage(){return {x:0,y:0,fuel:22,caps:[],state:"play",steps:0};}
export function move(g,dx,dy){if(g.state!=="play"||Math.abs(dx)+Math.abs(dy)!==1)return false;const x=g.x+dx,y=g.y+dy;if(x<0||y<0||x>6||y>6||MAP[y][x]==="#")return false;g.x=x;g.y=y;g.fuel--;g.steps++;if(MAP[y][x]==="C"&&!g.caps.includes(x+","+y))g.caps.push(x+","+y);if(MAP[y][x]==="V"&&g.caps.length===3)g.state="won";else if(g.fuel<=0)g.state="lost";return true;}
