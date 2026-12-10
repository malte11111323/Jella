const http=require('http'),fs=require('fs'),path=require('path');
const {WebSocketServer}=require('ws');
const srv=http.createServer((req,res)=>{res.writeHead(200,{'Content-Type':'text/html'});res.end(fs.readFileSync(path.join(__dirname,'index.html')))});
const wss=new WebSocketServer({server:srv,maxPayload:2048});
const MAX=10;let next=1;const players=new Map(),rooms={};
wss.on('connection',ws=>{
  const p={id:next++,room:'PUBLIC',n:'Player',c:'#e0884a',d:null,inf:false,tt:0};players.set(ws,p);
  ws.on('message',raw=>{
    let m;try{m=JSON.parse(raw)}catch{return}
    if(m.t==='u'&&Array.isArray(m.d)&&m.d.length===13&&m.d.every(Number.isFinite)){
      const r=(['school','lobby'].includes(m.m)?m.m:'forest')+'-'+(String(m.r||'PUBLIC').replace(/[^A-Z0-9]/g,'').slice(0,8)||'PUBLIC');
      if(r!==p.room){let c=0;for(const q of players.values())if(q.room===r)c++;if(c>=MAX)return;p.room=r;p.inf=false}
      p.d=m.d;p.n=String(m.n||'').slice(0,16)||'Player';p.c=/^#[0-9a-f]{6}$/i.test(m.c)?m.c:'#e0884a';
    }else if(m.t==='tag'&&p.inf&&Date.now()-p.tt>300){
      p.tt=Date.now();
      for(const q of players.values())if(q.id===Number(m.id)){
        if(q.room===p.room&&!q.inf&&q.d&&p.d&&Math.hypot(q.d[0]-p.d[0],q.d[1]-p.d[1],q.d[2]-p.d[2])<3){q.inf=true;const g=JSON.stringify({t:'gore',k:Math.random()*3|0,id:q.id,p:[q.d[0],q.d[1],q.d[2]]});for(const [w,x] of players)if(x.room===p.room&&w.readyState===1)w.send(g)}
      }
    }
  });
  ws.on('close',()=>players.delete(ws));ws.on('error',()=>{});
});
setInterval(()=>{
  const by={};for(const p of players.values())if(p.d)(by[p.room]=by[p.room]||[]).push(p);
  const status={};
  for(const r in by){
    const ps=by[r],st=rooms[r]=rooms[r]||{s:'wait',t:0};
    if(r.startsWith('lobby')){ps.forEach(p=>p.inf=false);status[r]='Lobby: walk into a portal to play';continue}
    if(ps.length<2){ps.forEach(p=>p.inf=false);st.s='wait';status[r]='Waiting for players ('+ps.length+'/2)';continue}
    if(st.s==='wait'){ps.forEach(p=>p.inf=false);ps[Math.random()*ps.length|0].inf=true;st.s='play'}
    if(st.s==='play'){
      if(!ps.some(p=>p.inf))ps[Math.random()*ps.length|0].inf=true;
      if(ps.every(p=>p.inf)){st.s='end';st.t=Date.now()+5000}
      status[r]='Survivors: '+ps.filter(p=>!p.inf).length+'/'+ps.length;
    }
    if(st.s==='end'){status[r]='Everyone infected! New round soon';if(Date.now()>st.t)st.s='wait'}
  }
  for(const r in rooms)if(!by[r])delete rooms[r];
  for(const [ws,me] of players){
    if(ws.readyState!==1||!me.d)continue;
    const o={};
    for(const p of by[me.room])if(p!==me)o[p.id]={n:p.n,c:p.c,i:p.inf,d:p.d};
    ws.send(JSON.stringify({t:'st',id:me.id,p:o,you:me.inf,room:me.room,s:status[me.room]||''}));
  }
},66);
srv.listen(process.env.PORT||3000,()=>console.log('listening '+(process.env.PORT||3000)));
