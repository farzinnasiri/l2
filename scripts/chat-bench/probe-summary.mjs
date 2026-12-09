import fs from "node:fs";
const l=fs.readFileSync(process.argv[2],"utf8").trim().split("\n").map(JSON.parse);
const by={};for(const r of l)(by[r.model]??=[]).push(r);let tot=0;
for(const[m,rs]of Object.entries(by)){const cells=rs.map(r=>{const s=r.steps||[];const c=s.reduce((t,x)=>t+(x.cost||0),0);tot+=c;
 const out=s.reduce((t,x)=>t+(x.completionTokens||0),0),gen=s.reduce((t,x)=>t+(x.endMs-x.firstChunkMs),0);
 return `${r.scenario.slice(0,9)} ${r.ok?"ok":"BAD"} ${(r.totalMs/1000).toFixed(1)}s ttft ${s[0]?((s[0].firstChunkMs)/1000).toFixed(1):"-"} ${gen?Math.round(out/(gen/1000)):"-"}tok/s r${s.map(x=>x.reasoningTokens).join("/")} $${c.toFixed(3)}${r.error?" ERR "+String(r.error).slice(0,70):""}`});
 console.log(m.split("#")[1]?.padEnd(22)??m," | ",cells.join(" | "))}
console.log("probe cost $"+tot.toFixed(3));
