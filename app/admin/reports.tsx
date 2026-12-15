'use client';
import {useState} from 'react';
type Item={id:string,kind:string,name:string,body:string};
export default function Reports(){
 const [rows,setRows]=useState<Item[]>([]);
 const [status,setStatus]=useState('');
 async function refresh(id?:string){
   if(id&&!confirm('Remove this item?'))return;
   try{
     const response=await fetch('/api/community',{method:'POST',headers:{'Content-Type':'application/json','x-room-seat':crypto.randomUUID()},body:JSON.stringify({action:id?'moderate':'reports',id})});
     if(!response.ok)throw Error();
     const result=await response.json() as {reports:Item[]};
     setRows(result.reports);setStatus(result.reports.length?'':'No recent activity.');
   }catch{setStatus('Unable to load moderation queue.')}
 }
 return <section><button onClick={()=>refresh()}>Review reports and public messages</button><p role="status">{status}</p>{rows.map(row=><p key={row.id}>{row.kind} · {row.name} · {row.body} <button onClick={()=>refresh(row.id)}>Remove</button></p>)}</section>
}
