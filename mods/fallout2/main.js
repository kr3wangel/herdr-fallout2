// Fallout 2: a fork of herdr-fallout by Avihu Turzion (https://github.com/avihut/herdr-fallout, MIT).
// The original console, games, art and writing are his. This fork adds map.js, maplayout.js and
// context.js: context-token telemetry and the map of Ljubljana. See the repository README and LICENSE.
import { View } from "gpui-kit";
import { props,spaces,agents,panes,machines,focused,theme,settings,shared,setShared,run,layouts,setAgentOrder,window as appWindow,exec } from "herdr";
import { div,svg,h_flex,v_flex,pal,txt,root,btn,rule,signal,open,menu,close,shell,award } from "./kit.js";
import { Hacking,Salvage } from "./games.js";
import { parseNetwork,parseBattery } from "./telemetry.js";
import { ago,groupCounts,isStale,visibleSpaces } from "./sidebar.js";
import { mapScreen,watchContext,WorldMap,zoomOf,peerName,withPeer } from "./map.js";

const REPLACED={main:"my-herdr",terminals:"my-terminals",win98:"win98-dark"};
const TITLES={fallout:"Fallout",fallout2:"Fallout 2",main:"Herdr",terminals:"Terminals",win98:"Windows 98",winxp:"Windows XP","herdr-t3":"Herdr T3","main-folders":"Space Folders","herdr-sim":"Herdr Sim",cockpit:"Cockpit",traveler:"Traveler",lcars:"LCARS"};
function title(n){const b=Object.keys(REPLACED).find(b=>REPLACED[b]===n),base=n.replace(/^my-/,"");return TITLES[b]??TITLES[n]??TITLES[base]??base.split(/[-_ ]+/).map(s=>s[0]?.toUpperCase()+s.slice(1)).join(" ");}
function agentName(a){return a.pane_name||a.title||a.program?.name||a.app||a.address;}
function goAgent(a){run("agent.focus",{terminal:a.address});}
function emblem(name,size=50){return svg("mods/fallout2/assets/"+name+".svg").size(size).text_color(pal().ink);}
function card(id,label,sub,action,on=false){const c=pal();return v_flex().id(id).w_full().flex_none().p(8).gap(4).border_l(3).border_color(on?c.ink:c.edge).bg(on?theme().selected:c.well).cursor_pointer().hover(s=>s.bg(theme().hover)).on_click((e,cx)=>{action?.();cx.notify();}).child(txt(label,12).truncate()).child(txt(sub,10,c.faint).truncate());}
const STATUS={working:["WORKING",0],blocked:["NEEDS YOU",1],done:["FINISHED",0],idle:["IDLE",2]};
function agentCard(a){const c=pal(),now=Date.now(),[label,tone]=STATUS[a.status]??[String(a.status).toUpperCase(),2],tint=[c.ink,c.danger,c.faint][tone],peer=peerName(a.address),when=ago(a.since,now);
  return v_flex().id("agent-"+a.address).w_full().flex_none().p(8).gap(4).border_l(3).border_color(a.focused?c.ink:a.status==="blocked"?c.danger:c.edge).bg(a.focused?theme().selected:c.well).cursor_pointer().hover(s=>s.bg(theme().hover)).when(!a.focused&&isStale(a,now),e=>e.opacity(0.55))
    .on_click((_e,cx)=>{goAgent(a);cx.notify();}).on_mouse_down("right",(_e,cx)=>{cx.stop_propagation();menu("agent",{terminal:a.address,pane:a.pane,pinned:a.pinned});})
    .child(h_flex().w_full().gap(6).items_center().child(signal(a.status)).child(txt(agentName(a),12).truncate().flex_1().min_w(0)).child(txt(label,10,tint).flex_none()))
    .child(h_flex().w_full().gap(6).items_center().child(txt(a.address+(peer?" · "+peer:""),10,c.faint).truncate().flex_1().min_w(0)).when(!!when,e=>e.child(txt(when,10,c.faint).flex_none())));}
function neighbours(ss,id){const s=ss.find(x=>x.id===id);if(!s)return{};const m=ss.filter(x=>x.machine===s.machine),i=m.indexOf(s);return{up:m[i-1],down:m[i+1]};}
function moveSpace(id,dir){const n=neighbours(spaces(),id)[dir];if(!n)return;try{Promise.resolve(run("space.move",{id,index:n.index})).catch(()=>{});}catch{}}
function tap(id,label,color,f){return div().id(id).flex_none().px(3).cursor_pointer().hover(st=>st.bg(theme().hover)).on_mouse_down("left",(_e,cx)=>cx.stop_propagation()).on_click((_e,cx)=>{cx.stop_propagation();f();cx.notify();}).child(txt(label,11,color));}
function companions(all,ss,hov,setHov,shown){const c=pal(),folded=shared("fallout2.folded")??[],known=new Set(ss.map(s=>s.id));
  const groups=shown.map(s=>{const mine=all.filter(a=>a.space===s.id),empty=!mine.length,open=!empty&&(s.active||!folded.includes(s.id)),n=groupCounts(mine),{up,down}=neighbours(ss,s.id);
    const target={id:s.id,canUp:!!up,canDown:!!down,active:s.active};
    const head=h_flex().id("group-"+s.id).w_full().flex_none().gap(6).items_center().py(4).on_hover((h,cx)=>setHov(s.id,h,cx)).on_mouse_down("right",(_e,cx)=>{cx.stop_propagation();menu("space",target);})
      .child(empty||s.active?txt(s.active?"▣":"",11,c.faint).w(11).flex_none():tap("fold-"+s.id,open?"▾":"▸",c.faint,()=>setShared("fallout2.folded",open?[...folded,s.id]:folded.filter(x=>x!==s.id))))
      .child(div().id("name-"+s.id).min_w(0).cursor_pointer().on_mouse_down("left",(_e,cx)=>cx.stop_propagation()).on_click((_e,cx)=>{cx.stop_propagation();if(!s.active){run("space.select",{id:s.id});cx.notify();}}).child(txt(s.name.toUpperCase(),11).truncate()))
      .child(div().flex_1())
      .when(empty,e=>e.child(txt("no agents yet",10,c.faint)))
      .children([["working","●",c.ink],["blocked","◆",c.danger],["done","✓",c.ink],["idle","○",c.faint]].filter(([k])=>n[k]).map(([k,g,col])=>txt(g+" "+n[k],10,col).flex_none()))
      .when(hov===s.id,e=>e.when(!!up,x=>x.child(tap("up-"+s.id,"↑",c.faint,()=>moveSpace(s.id,"up")))).when(!!down,x=>x.child(tap("down-"+s.id,"↓",c.faint,()=>moveSpace(s.id,"down")))).child(tap("more-"+s.id,"⋯",c.faint,()=>menu("space",target))));
    return v_flex().w_full().flex_none().gap(4).child(head).when(open,e=>e.child(v_flex().w_full().pl(10).gap(4).children(mine.map(agentCard))));});
  return [...groups,...all.filter(a=>!known.has(a.space)).map(agentCard)];}

class Top {
  init(){this.taps=0;}
  render(){const c=pal(),section=shared("fallout2.section")??"DATA";return root().bg(c.metal).px(12).child(h_flex().size_full().gap(14).items_center()
    .child(div().w(appWindow()?.platform==="macos"?70:0).flex_none())
    .child(div().id("vault-iris").cursor_pointer().tooltip("Service seal. A technician might tap it three times.").on_mouse_down("left",(_e,cx)=>cx.stop_propagation()).on_click(()=>{if(++this.taps%3===0){award("Overseer");open("dossier",{secret:"seal"});}}).child(emblem("iris",42)))
    .child(v_flex().w(175).flex_none().child(txt("PIP-BOY / HERDR",16)).child(txt("FIELD OPERATIONS • 3000",10,c.paper)))
    .child(h_flex().gap(5).children(["STAT","INV","DATA","MAP","RADIO"].map(s=>btn("section-"+s,s,()=>setShared("fallout2.section",s),s===section))))
    .child(div().flex_1())
    .child(btn("help","?",()=>open("help")).tooltip("Field manual, controls and secrets"))
    .child(btn("layout-switch","Fallout 2 ▾",()=>menu("layouts")))
    .when(appWindow()?.buttons,el=>el.child(btn("min","−",()=>run("window.minimize"))).child(btn("max","□",()=>run("window.maximize"))).child(btn("quit","×",()=>run("window.close")))));
  }
}
class Sidebar {
  init(_p,cx){this.w=280;this.hov=null;watchContext(cx,()=>true);cx.timer.every(30000,cx=>{if((shared("fallout2.section")??"DATA")==="DATA")cx.notify();});}
  setHov(id,hovered,cx){if(hovered){if(this.hov!==id){this.hov=id;cx.notify();}}else if(this.hov===id){this.hov=null;cx.notify();}}
  render(){const c=pal(),mode=shared("fallout2.section")??"DATA",every=agents(),ss=spaces(),vault=shared("fallout2.vaulttec")??[],hidden=!!shared("fallout2.vaulttecHidden"),shown=visibleSpaces(ss,vault,hidden),gone=new Set(ss.filter(s=>!shown.includes(s)).map(s=>s.id)),all=every.filter(a=>!gone.has(a.space)),tucked=every.filter(a=>gone.has(a.space)&&(a.status==="blocked"||a.status==="done")).length;setAgentOrder(all.map(a=>a.address));
    let content=v_flex().w_full().gap(5);
    if(mode==="DATA")content=content.children(companions(all,ss,this.hov,(id,h,cx)=>this.setHov(id,h,cx),shown)).when(!all.length,e=>e.child(txt("No agents reporting status.",11,c.faint))).child(btn("new-space","+ SETTLEMENT",()=>run("space.new",{argv:["claude"]})));
    if(mode==="STAT"){const all=every,needs=all.filter(a=>a.status==="blocked"||a.status==="done");content=content.child(rule("LIVE OPERATIONS")).child(h_flex().gap(12).items_center().child(div().id("service-bot").cursor_pointer().tooltip("Pet the field service robot.").on_click(()=>{award("Good Neighbor");open("dossier",{secret:"robot"});}).child(emblem("robot",104))).child(v_flex().gap(8).child(txt(ss.length+" SETTLEMENTS",12)).child(txt(all.length+" COMPANIONS",12)).child(txt(needs.length+" OBJECTIVES",12))))
      .child(txt("Counts above come from Herdr.",10,c.faint)).child(rule("STATUS / REAL AGENT REPORTS")).children(["working","blocked","done","idle"].map(s=>h_flex().h(25).gap(8).items_center().child(signal(s)).child(txt(s,12)).child(div().flex_1()).child(txt(all.filter(a=>a.status===s).length,15))))
      .child(rule("ATTENTION OBJECTIVES")).children(needs.map(a=>card("objective-"+a.address,agentName(a),a.status==="blocked"?"Needs your input · "+a.address:"Finished unseen · "+a.address,()=>goAgent(a))))
      .when(!needs.length,e=>e.child(txt("No pending attention objectives.",11,c.faint))).child(rule("FIELD NOTES")).child(txt("Working = active assignment. Blocked = needs input. Done = finished unseen. Idle = ready.",11,c.faint));}
    if(mode==="MAP")content=mapScreen(Math.max(180,Math.floor(this.w/zoomOf())-24-12));
    if(mode==="INV")content=content.child(rule("HOLOTAPE INVENTORY")).child(card("hack-tape","01 / PASSWORD TRAINER","RobCo likeness puzzle · PLAY",()=>open("hack"))).child(card("salvage-tape","02 / WASTELAND COURIER","Original route puzzle · PLAY",()=>open("salvage"))).child(rule("COLLECTED BADGES")).children((shared("fallout2.discoveries")??[]).map(s=>txt("[✓] "+s,12))).when(!(shared("fallout2.discoveries")??[]).length,e=>e.child(txt("Explore the console to collect badges.",11,c.faint))).child(rule("PERSONAL BESTS")).child(txt("Hacks solved: "+(shared("fallout2.hackWins")??0),12)).child(txt("Courier best: "+(shared("fallout2.salvageBest")??"—")+" moves",12)).child(card("nuka","BOTTLE CAP / INSPECT","One pre-war keepsake. Click to inspect.",()=>{award("Cap Collector");open("dossier",{secret:"cap"});}));
    if(mode==="RADIO")content=content.child(rule("RADIO / SIMULATOR")).child(emblem("relay",110)).child(txt("CIVIL DEFENSE TEST SIGNAL",13)).child(txt("Fictional station · visual signal only",10,c.faint)).child(h_flex().h(50).gap(4).items_center().children([12,28,42,20,36,48,25,15,35,22,44,18].map((h,i)=>div().w(7).h(h).bg(c.ink).when(!shared("fallout2.reduced"),e=>e.loop("height",{from:6,to:h,period:900+i*90}))))).child(card("frequency","FREQUENCY 101.1","Click the tuning dial to inspect the signal",()=>{award("Lone Wanderer");open("dossier",{secret:"radio"});})).child(txt("No music is streamed or bundled. Game rewards may use Herdr’s local attention chime when enabled below.",11,c.faint)).child(btn("sound",shared("fallout2.sound")?"REWARD CHIME: ON":"REWARD CHIME: MUTED",()=>setShared("fallout2.sound",!shared("fallout2.sound"))));
    return root().id("sidebar-root").on_size_change((sz,cx)=>{if(Math.abs(sz.width-this.w)>4){this.w=sz.width;cx.notify();}}).p(12).gap(7).child(h_flex().flex_none().justify_between().child(txt(mode+" / FIELD CONSOLE",13)).child(txt("●",12))).child(div().h(1).bg(c.ink)).child(div().id("sidebar-scroll").flex_1().min_h(0).overflow_y_scrollbar().child(content)).child(btn("vaulttec",(hidden?"VAULT-TEC: OFF":"VAULT-TEC: ON")+(hidden&&tucked?" ◆ "+tucked:""),()=>setShared("fallout2.vaulttecHidden",!hidden))).child(btn("motion",shared("fallout2.reduced")?"MOTION: REDUCED":"MOTION: ON",()=>setShared("fallout2.reduced",!shared("fallout2.reduced")))).child(btn("palette",shared("fallout2.amber")?"PHOSPHOR: AMBER":"PHOSPHOR: GREEN",()=>setShared("fallout2.amber",!shared("fallout2.amber"))));
  }
}
class Tabs {
  render(){const c=pal(),s=spaces().find(s=>s.active);return root().bg(c.metal).child(h_flex().size_full().gap(5).px(8).items_center().child(txt("QUESTS",10,c.paper)).child(h_flex().id("quest-scroll").flex_1().min_w(0).overflow_x_scrollbar().gap(5).children((s?.tabs??[]).map(t=>btn("tab-"+t.id,(t.active?"▣ ":"□ ")+t.name+(t.settled?" [parked]":""),()=>run("tab.select",{id:t.id}),t.active).tooltip(t.name+" · "+(t.status??"no agent status")).on_mouse_down("right",(_e,cx)=>{cx.stop_propagation();menu("tab",{id:t.id,settled:t.settled});})))).child(btn("new-tab","+",()=>run("tab.new",{argv:["claude"]})).tooltip("New quest / terminal tab")));}
}
class Pane {
  render(){const c=pal(),p=panes().find(p=>p.pane===props()?.pane);return root().bg(c.metal).child(h_flex().size_full().px(8).gap(7).items_center().child(signal(p?.status)).child(txt(p?.terminal??"MOD",10)).child(txt(p?.terminal?withPeer(p.title,p.terminal):(p?.title??"TERMINAL"),11,c.paper).flex_1().truncate()).child(btn("pane-more","···",()=>menu("pane",{pane:p?.pane,terminal:p?.terminal})).h(22)).child(btn("pane-zoom",p?.zoomed?"↙":"↗",()=>p&&run("pane.zoom",{pane:p.pane})).h(22)));}
}
class Footer {
  init(_p,cx){this.net="LINK ?";this.netInfo="Local network status not read yet";this.battery=null;this.last="Pending";this.refresh(cx);cx.timer.every(30000,cx=>this.refresh(cx));}
  refresh(cx){if(this.probing)return;if(appWindow()?.platform!=="macos"){this.net="LINK ?";this.netInfo="Host telemetry unavailable on this platform";return;}this.probing=true;cx.spawn(async cx=>{try{const results=await Promise.allSettled([exec("/usr/sbin/scutil",["--nwi"]),exec("/usr/bin/pmset",["-g","batt"])]);const n=parseNetwork(results[0].status==="fulfilled"?results[0].value:null);this.net=n.label;this.netInfo=n.detail;this.battery=parseBattery(results[1].status==="fulfilled"?results[1].value:null,this.battery);this.last=new Date().toLocaleTimeString();}finally{this.probing=false;cx.notify();}});}
  render(){const c=pal(),s=spaces().find(s=>s.active),all=agents(),needs=all.filter(a=>a.status==="blocked"||a.status==="done");return root().bg(c.metal).child(h_flex().size_full().px(10).gap(12).items_center().child(txt("ROBCO / LIVE",10,c.paper)).child(txt(s?.name??"NO SETTLEMENT",11).truncate().flex_1()).child(btn("attention",needs.length+" OBJECTIVES",()=>{const a=needs[0];if(a)goAgent(a);else setShared("fallout2.section","STAT");}).h(23)).child(h_flex().id("network").gap(5).items_center().tooltip(this.netInfo+" Updated "+this.last+"; refreshes every 30s.").child(emblem("relay",16)).child(txt(this.net,10))).when(!!this.battery,e=>e.child(h_flex().id("battery").gap(4).items_center().tooltip(this.battery.detail).child(div().w(20).h(10).border(1).border_color(c.ink).p(1).child(div().h_full().w(Math.max(1,16*(this.battery.pct||0)/100)).bg(c.ink))).child(txt(this.battery.label,10)))).child(btn("footer-manual","MANUAL",()=>open("help")).h(23)));}
}
class Menu {
  render(){const c=pal(),p=props()??{},t=p.target??{},entries=[];const action=(label,f)=>entries.push({label,f});
    if(p.kind==="layouts"){const all=layouts();for(const name of all.filter(n=>!(REPLACED[n]&&all.includes(REPLACED[n]))))action((shared("layout")===name?"▣ ":"□ ")+title(name),()=>run("layout.switch",{name}));}
    if(p.kind==="space"){if(!t.active)action("Switch here",()=>run("space.select",{id:t.id}));action("New quest",()=>run("tab.new",{space:t.id,argv:["claude"]}));action("Rename settlement…",()=>run("space.rename",{id:t.id}));if(t.canUp)action("Move up",()=>moveSpace(t.id,"up"));if(t.canDown)action("Move down",()=>moveSpace(t.id,"down"));{const vt=shared("fallout2.vaulttec")??[],on=vt.includes(t.id);action(on?"Unassign from Vault-Tec":"Assign to Vault-Tec",()=>setShared("fallout2.vaulttec",on?vt.filter(x=>x!==t.id):[...vt,t.id]));}action("Close settlement…",()=>run("space.close",{id:t.id}));}
    if(p.kind==="tab"){action("Rename quest…",()=>run("tab.rename",{id:t.id}));action(t.settled?"Resume quest":"Park quest (keep running)",()=>run(t.settled?"tab.unsettle":"tab.settle",{id:t.id}));action("Close quest…",()=>run("tab.close",{id:t.id}));}
    if(p.kind==="agent"){action("Focus companion",()=>run("agent.focus",{terminal:t.terminal}));if(t.pane)action("Rename companion…",()=>run("pane.rename",{pane:t.pane}));action("Peek at terminal",()=>run("terminal.peek",{terminal:t.terminal}));action(t.pinned?"Unpin companion":"Pin companion",()=>run("terminal.pin",{terminal:t.terminal,pinned:!t.pinned}));}
    if(p.kind==="pane"){if(t.pane){action("Split right",()=>run("pane.split",{pane:t.pane,direction:"right",argv:["claude"]}));action("Split down",()=>run("pane.split",{pane:t.pane,direction:"down",argv:["claude"]}));action("Zoom pane",()=>run("pane.zoom",{pane:t.pane}));action("Close pane…",()=>run("pane.close",{pane:t.pane}));}if(t.terminal)action("Peek terminal",()=>run("terminal.peek",{terminal:t.terminal}));}
    return v_flex().w_full().bg(c.well).border(2).border_color(c.edge).p(6).gap(2).font_family("Geist Mono").child(txt(p.kind==="layouts"?"DISPLAY MODULE / LAYOUTS":"FIELD ACTIONS",11,c.faint).px(7).py(6)).children(entries.map((it,i)=>btn("menu-"+i,it.label,()=>{close();it.f();}).justify_start().border(0).w_full().h(28)));
  }
}
class Help {
  render(){const c=pal();return shell("VAULT FIELD MANUAL",v_flex().id("manual-scroll").overflow_y_scrollbar().gap(9)
    .child(txt("WELCOME, FIELD OPERATOR.",20)).child(txt("The console is ready. Your existing work stays live.",12))
    .child(rule("YOUR WORK, THROUGH A PIP-BOY"))
    .children(["DATA • Settlements are workspaces; quests are tabs; companions are your actual agents.","STAT • Real working / blocked / done / idle reports. Click an objective to reach its agent.","MAP • Settlements, quests and where each companion is, with each Claude Code companion's context tokens used and left and its session name (what other Claude Code sessions call it), also shown in pane headers as t5 Title - name. OPEN MAP shows them pinned on Ljubljana in ASCII. A schematic, not a GPS map.","INV • Two playable holotapes and your discovery badges.","RADIO • A visual fictional station. Reward chimes are muted by default."].map(s=>txt(s,12)))
    .child(rule("CONTROLS"))
    .children(["Fallout ▾ opens the native layout switcher. Right-click a settlement, quest or companion for actions.","Pane ··· offers splits, zoom and close. Original terminal keys and selection stay available.","PHOSPHOR changes green / amber chrome. MOTION stops all decorative animation. Light/dark follows Herdr appearance.","Network and battery are local macOS readings every 30s. LINK UP is not proof of Internet access. No battery hardware: no battery badge."].map(s=>txt(s,11,c.faint)))
    .child(rule("SERVICE BULLETIN / DISCOVERIES"))
    .child(txt("Try three taps on the vault iris, pet the STAT robot, inspect the INV bottle cap, or tune 101.1. The paired brackets in the trainer can help. None touches your terminals.",11))
    .child(h_flex().gap(8).child(btn("play-hack","HACKING TRAINER",()=>{close();open("hack");})).child(btn("play-salvage","COURIER TAPE",()=>{close();open("salvage");})))
    .child(rule("CREDITS"))
    .child(txt("Fallout 2 is a fork of herdr-fallout by Avihu Turzion (github.com/avihut/herdr-fallout, MIT). The console, games, art and writing are his work and the main credit is his. This version adds context-token telemetry and the map of Ljubljana.",11))
    .child(txt("Independent fan interface. Original vectors; bundled Geist Mono. No game assets, music or fonts extracted.",10,c.faint)));
  }
}
class Dossier {
  render(){const secret=props()?.secret??"seal",c=pal();const data={seal:["OVERSEER MAINTENANCE ARCHIVE","Vault door service test: PASSED.","OVERSEER MEMO 101: The door is operational. The committee responsible for authorizing its opening is still in committee. Please enjoy another productive day underground.","Overseer badge recovered."],robot:["FIELD SERVICE UNIT / GREETING","The robot accepts your pat.","PAT RECEIVED. Your field service unit would wave all three arms, but two are holding a clipboard. It has promoted you to Honorary Keeper of the Spare Screws.","Good Neighbor badge recovered."],cap:["PRE-WAR BOTTLE CAP / INSPECTION","Estimated value: one pleasant distraction.","The faded label reads Nuka-Cola. A tiny engraving on the inside says: For emergency refreshment, apply bottle. Bottle not included.","Cap Collector badge recovered."],radio:["101.1 / LOST MAINTENANCE CHANNEL","Fictional transmission decoded.","An old procurement loop repeats: Vault 13 requests one water chip. The dispatch clerk has filed it under urgent, which is apparently a very large filing cabinet.","Lone Wanderer badge recovered."]}[secret];return shell("RESTRICTED / SERVICE RECORD",v_flex().gap(18).items_center().child(emblem(secret==="robot"?"robot":secret==="radio"?"relay":"iris",120)).child(txt(data[0],18)).child(txt(data[1],15)).child(txt(data[2],13,c.faint)).child(txt(data[3],12)).child(txt("SIMULATOR / COLLECTIBLE LORE",10,c.faint)));}
}
const ROLES={top:Top,sidebar:Sidebar,tabs:Tabs,pane:Pane,footer:Footer,menu:Menu,help:Help,hack:Hacking,salvage:Salvage,dossier:Dossier,worldmap:WorldMap};
export default class Fallout extends View {
  init(p,cx){const pr={...(p??{}),...(props()??{})};this.role=new (ROLES[pr.role]??Help)();this.role.init?.(pr,cx);}
  render(cx){return this.role.render(cx);}
}
