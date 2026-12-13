'use client';
import {useState,useEffect} from 'react';
type Room={code:string,title:string,seat:string,players:number,listed:number,round:number,rounds:number,phase:string};
export default function RoomList(){
  const [rooms,setRooms]=useState<Room[]>([]),[message,setMessage]=useState('Loading rooms…'),[busy,setBusy]=useState(false),[next,setNext]=useState('');
  const [search,setSearch]=useState(''),[visibility,setVisibility]=useState('all');
  const [applied,setApplied]=useState({q:'',visibility:'all'});
  function stage(r:Room){
    if(r.phase==='lobby')return 'Waiting for players';
    if(r.phase==='done')return 'Match finished';
    const name=({write:'Writing',vote:'Voting',reveal:'Showing results'} as Record<string,string>)[r.phase]||'Playing';
    return name+' · '+(r.round===(r.rounds??3)?'Face-off':'Round '+(r.round+1));
  }
  async function list(after='',filters=applied){
    setBusy(true);
    try{const res=await fetch('/api/admin/rooms?'+new URLSearchParams({after,...filters}),{cache:'no-store'});
      if(!res.ok)throw Error('Could not load rooms. Check your sign-in and retry.');
      const data=await res.json() as {rooms:Room[],next:string|null};
      setRooms(old=>after?[...old,...data.rooms]:data.rooms);setApplied(filters);setNext(data.next||'');setMessage('');
    }catch(e){setMessage(String(e))}finally{setBusy(false)}
  }
  useEffect(()=>{void list()},[]);
  async function remove(r:Room){
    if(!window.confirm('Delete '+r.title+' ('+r.code+')? '+stage(r)+'. This closes the room for '+r.players+' players.'))return;
    setBusy(true);
    try{const res=await fetch('/api/admin/rooms',{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({code:r.code,seat:r.seat})});
      if(!res.ok&&res.status!==404)throw Error('Deletion failed. Please retry.');
      setRooms(old=>old.filter(room=>room.code!==r.code));setMessage(res.ok?'Room deleted.':'This room is already closed.');
    }catch(e){setMessage(String(e))}finally{setBusy(false)}
  }
  return <><form className="filters" onSubmit={e=>{e.preventDefault();void list('',{q:search.trim(),visibility})}}>
    <label>Room name or code<input type="search" value={search} maxLength={80} onChange={e=>setSearch(e.target.value)}/></label>
    <label>Visibility<select value={visibility} onChange={e=>setVisibility(e.target.value)}><option value="all">All rooms</option><option value="public">Public</option><option value="unlisted">Unlisted</option></select></label>
    <button disabled={busy}>Search</button><button type="button" disabled={busy} onClick={()=>{setSearch('');setVisibility('all');void list('',{q:'',visibility:'all'})}}>Show all</button></form><p role="status">{message}</p>{!busy&&!rooms.length&&!next&&<p>No rooms to display.</p>}{rooms.map(r=><article key={r.code} style={{padding:'12px 0'}}><strong>{r.title}</strong><p>{r.code} · {r.listed?'Public':'Unlisted'} · {r.players}/8 · {stage(r)}</p><button disabled={busy} onClick={()=>remove(r)}>Delete room</button></article>)}{next&&<button disabled={busy} onClick={()=>list(next)}>More rooms</button>}</>;
}
