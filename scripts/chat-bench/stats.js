const fs=require("fs");
const load=f=>fs.readFileSync(f,"utf8").trim().split("\n").map(JSON.parse);
const sets={Neon:load("runs/neon-full-baseline/results.jsonl"),Hydrogen:load("runs/sweep-hydrogen-confirm/results.jsonl")};
const q=(a,p)=>{a=[...a].sort((x,y)=>x-y);return a[Math.min(a.length-1,Math.floor(p*a.length))]};
const mean=a=>a.reduce((s,x)=>s+x,0)/a.length;
const turn=r=>{const s=r.steps,f=s[0],last=s[s.length-1];const sum=k=>s.reduce((t,x)=>t+(x[k]||0),0);
 const gen=s.reduce((t,x)=>t+(x.endMs-x.firstChunkMs),0);
 return {scenario:r.scenario,total:r.totalMs,ttft:f.firstChunkMs,firstVisible:f.firstOutputMs,bubble:r.firstBubbleMs,calls:s.length,
  prompt:sum("promptTokens"),cached:sum("cachedTokens"),out:sum("completionTokens"),reason:sum("reasoningTokens"),cost:sum("cost"),tps:sum("completionTokens")/(gen/1000),tools:r.tools.length}};
const T={};for(const[k,v]of Object.entries(sets))T[k]=v.map(turn);
const rows=[["Turn time (send → full reply)","total",1000,"s"],["Time to first token","ttft",1000,"s"],["Time to first bubble text","bubble",1000,"s"],["Output speed (tok/s)","tps",1,""],["Output tokens / turn","out",1,""],["  of which reasoning","reason",1,""],["Prompt tokens / turn","prompt",1,""],["  of which cached","cached",1,""],["Model calls / turn","calls",1,""],["Cost / turn ($)","cost",1,""]];
console.log("| metric | Neon mean | Neon p50 | Neon p90 | Hydrogen mean | Hydrogen p50 | Hydrogen p90 |\n|---|---:|---:|---:|---:|---:|---:|");
for(const[l,k,d]of rows){const f=v=>k==="cost"?v.toFixed(4):d===1000?(v/1000).toFixed(2):Math.round(v);
 const c=n=>{const a=T[n].map(t=>t[k]).filter(x=>x!=null&&!isNaN(x));return [mean(a),q(a,.5),q(a,.9)].map(f)};
 console.log(`| ${l} | ${c("Neon").join(" | ")} | ${c("Hydrogen").join(" | ")} |`)}
console.log("\nturns: Neon",T.Neon.length,"Hydrogen",T.Hydrogen.length);
console.log("total spent: Neon $"+T.Neon.reduce((s,t)=>s+t.cost,0).toFixed(2),"Hydrogen $"+T.Hydrogen.reduce((s,t)=>s+t.cost,0).toFixed(2));
// no-tool vs tool turns
for(const n of ["Neon","Hydrogen"]){const a=T[n].filter(t=>t.calls===1),b=T[n].filter(t=>t.calls>1);
 console.log(n,"single-call turns",a.length,"p50",(q(a.map(t=>t.total),.5)/1000).toFixed(2),"s; tool turns",b.length,"p50",b.length?(q(b.map(t=>t.total),.5)/1000).toFixed(2):"-","s");}
console.log("\n| scenario | Neon turn | Neon TTFT | Neon $ | Hydrogen turn | Hydrogen TTFT | Hydrogen $ |\n|---|---:|---:|---:|---:|---:|---:|");
for(const h of T.Hydrogen){const ns=T.Neon.filter(t=>t.scenario===h.scenario);const m=k=>mean(ns.map(t=>t[k]));
 console.log(`| ${h.scenario} | ${(m("total")/1000).toFixed(1)}s | ${(m("ttft")/1000).toFixed(1)}s | ${m("cost").toFixed(3)} | ${(h.total/1000).toFixed(1)}s | ${(h.ttft/1000).toFixed(1)}s | ${h.cost.toFixed(3)} |`)}
