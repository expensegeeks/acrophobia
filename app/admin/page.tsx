import Desk from "./desk";
import Reports from "./reports";
import {env} from 'cloudflare:workers';
import './admin.css';
import { requireChatGPTUser } from '../chatgpt-auth';
import { isRoomAdmin } from '../../lib/room-admin';
import RoomList from './room-list';
export const metadata = {
  title: 'Room administration | Acrophobia',
  description: 'Owner controls for multiplayer rooms.',
  robots: {index:false,follow:false,nocache:true},
  openGraph:null,twitter:null
};
export const dynamic = 'force-dynamic';
export default async function Admin(){
  const user=await requireChatGPTUser('/admin');
  const allowed=await isRoomAdmin(user);
  const day=Math.floor(Date.now()/86400000);
  const stats=allowed?await env.DB.prepare('SELECT count(*) AS total,count(CASE WHEN first_day<last_day THEN 1 END) AS returning_count FROM arcade_visitors WHERE last_day>=?').bind(day-6).first():null;
  return <main className="admin" style={{maxWidth:760,margin:'40px auto',padding:20,fontFamily:'system-ui'}}><a href="/arcade/">Back to arcade</a><h1>Arcade administration</h1>{allowed?<>{stats&&<p>Active in the last 7 UTC days · {String(stats.total)} multiplayer visitors · {String(stats.returning_count)} have visited on a prior day</p>}<Desk/><h2>Room management</h2><RoomList/><Reports/></>:<p>This page is available to the site owner.</p>}</main>;
}
