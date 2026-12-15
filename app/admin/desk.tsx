'use client';
import {useEffect,useState} from 'react';
type Item={id:string,kind:string,email:string,body:string,status:string,details:string,created:number};
type Summary={
 matches:{starts:number,finishes:number,unfinished:number},
 totals:{event:string,mode:string,n:number,amount:number}[],
 daily:{date:string,players:number,returning_count:number}[],
 devices:{device:string,n:number}[],packs:{pack:string,n:number}[],duration:{seconds:number|null},
 inbox:Item[],more:boolean
};
const labels:Record<string,string>={bug:'Bug reports',contact:'Contact',category:'Category suggestions'};
export default function Desk(){
 const [data,set]=useState<Summary|null>(null);
 const [days,period]=useState(7),[filter,choose]=useState(''),[offset,page]=useState(0);
 const [busy,loading]=useState(false),[error,warn]=useState('');
 async function load(id?:string,status?:string){
   loading(true);warn('');
   try{
     const r=await fetch('/api/desk',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:id?'update':'dashboard',id,status,filter,days,offset}),signal:AbortSignal.timeout(15000)});
     if(!r.ok)throw Error();
     set(await r.json() as Summary);
   }catch{warn('Could not refresh the dashboard. Try again.')}
   finally{loading(false)}
 }
 useEffect(()=>{void load()},[filter,offset,days]);
 const n=(event:string,mode?:string)=>data?.totals.filter(x=>x.event===event&&(!mode||x.mode===mode)).reduce((a,b)=>a+b.n,0)||0;
 const wait=data?.totals.find(t=>t.event==='wait');
 return <section className="desk">
 <div className="filters"><label>Activity in UTC<select disabled={busy} value={days} onChange={e=>period(+e.target.value)}><option value="1">Today</option><option value="7">Last 7 days</option><option value="30">Last 30 days</option></select></label><button disabled={busy} onClick={()=>load()}>Refresh</button></div>
 <p role="status">{busy?'Loading…':error}</p>
 {data&&<>
 <h2>Gameplay</h2>
 <p><strong>Online matches</strong> · {data.matches.starts} started · {data.matches.finishes} completed · {data.matches.unfinished} unfinished after two hours</p>
 <table><thead><tr><th>Player sessions</th><th>Starts</th><th>Finishes</th><th>Exits</th></tr></thead>
 <tbody>{[['solo','Solo'],['local','Pass & play'],['online','Online']].map(([key,name])=><tr key={key}><th>{name}</th><td>{n('start',key)}</td><td>{n('finish',key)}</td><td>{n('leave',key)}</td></tr>)}</tbody></table>
 <p>{n('create')} rooms created · {n('disconnect')} connection losses · {n('join')} joins from {n('invite')} invite opens</p>
 <p>Average lobby wait {wait?Math.round(wait.amount/wait.n)+'s':'unavailable'} · Average active session {data.duration.seconds===null?'unavailable':Math.round(data.duration.seconds)+'s'}</p>
 <p>Selected categories · {data.packs.map(x=>x.pack+' ('+x.n+')').join(', ')||'No starts yet'}</p>
 <p>Browsers · {data.devices.map(x=>x.device+' ('+x.n+')').join(', ')||'No visits yet'}</p>
 <details><summary>Daily and returning browsers</summary>
 <table><thead><tr><th>UTC date</th><th>Active</th><th>Returning</th></tr></thead><tbody>{data.daily.map(d=><tr key={d.date}><td>{d.date}</td><td>{d.players}</td><td>{d.returning_count}</td></tr>)}</tbody></table>
 <p>Returning browsers visited on an earlier UTC day within the retained 31 days. Counts are estimates from participating devices. Online match counts use anonymous server records. Player counts can include reconnects. Exits count observed departures, so a closed tab may be missed. Wait times cover players who reached a round.</p></details>
 </>}
 <h2>Inbox</h2>
 <div className="filters"><label>Show<select disabled={busy} value={filter} onChange={e=>{choose(e.target.value);page(0)}}><option value="">All messages</option>{Object.entries(labels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label></div>
 {data&&!busy&&!error&&<>
 {!data.inbox.length&&<p>No messages in the last 90 days.</p>}
 {data.inbox.map(t=><article key={t.id}>
 <p><strong>{labels[t.kind]} · {t.status}</strong> · {new Date(t.created).toLocaleString()}</p>
 <p style={{whiteSpace:'pre-wrap'}}>{t.body}</p>
 {t.details&&<p>Player diagnostics · {t.details}</p>}
 {t.email&&<p><a href={'mailto:'+encodeURIComponent(t.email).replace('%40','@')}>Reply to {t.email}</a></p>}
 {t.status!=='open'?<button onClick={()=>load(t.id,'open')}>Reopen</button>:t.kind==='category'?<><button onClick={()=>load(t.id,'approved')}>Approve for development</button> <button onClick={()=>load(t.id,'declined')}>Decline</button></>:<button onClick={()=>load(t.id,'resolved')}>Mark resolved</button>}
 </article>)}
 {offset>0&&<button onClick={()=>page(offset-20)}>Previous</button>} {data.more&&<button onClick={()=>page(offset+20)}>Next</button>}
 </>}
 </section>
}
