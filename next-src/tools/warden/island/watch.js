// THE WATCH ON THE ISLAND: 1,200 people as data, 300 of them above. Places are in the game's own tiles (explore/land.js), so this list can go straight into the game.
const $=i=>document.getElementById(i),el=(t,x,p)=>Object.assign(document.createElement(t),x!=null?{textContent:x}:{},p||{}),still=matchMedia('(prefers-reduced-motion:reduce)').matches;
const px=t=>(60+(t+64)/256*1280)/1.4,M150=150/2.7/256*1280/1.4;            // tile -> canvas, and 150 m on the canvas
const SIGNALS=[['Relay Hill',40.5,27.5],['Twisted Grove',29.5,86.5],['City Plaza',148.5,50.5],['River Bridge',74.5,47.5],['Solar Field',132.5,107.5],['Turbine Ridge',158.5,150.5],['Farmstead',44.5,150.5],['River Bend',96.5,128.5],['The Crown',-13.5,-11.5]];
const KEEP=[34,92],EMBER=[60,38];
const POSTS=[[80,51],[57,57],[34,46],[113,52],[147,86],[142,118],[61,98],[46,134]],MASTS=[[-20,48],[10,118],[62,78],[104,92],[100,8],[172,16],[120,150],[16,166],[150,176]];
const ROADS=[[[120,50],[96,52],[74,50],[52,58],[30,62]],[[148,78],[146,100],[140,126],[150,160]],[[74,50],[64,90],[52,120],[40,150]],[[30,62],[34,44],[40,34]],[[96,52],[100,90],[98,122]],[[44,150],[90,158],[140,166]]];
const TABLE=[['The nine Signals',81,'9 at each lock'],['The city',60,'8 on the gate, 14 patrols of 3, 10 on the roofs'],["The Warden's Keep",40,'and his own guard'],['The Ember Wall',32,'the road camp'],['Road posts',32,'8 posts of 4'],['Road patrols',18,'6 patrols of 3'],['The rim walk',16,'8 pairs on the edge'],['Patrol boats',12,'4 boats of 3'],['Masts',9,'1 lookout each']];
TABLE.forEach(r=>{const t=el('tr');t.append(el('td',r[0]),el('td',r[1]),el('td',r[2],{className:'hide'}));$('tb').append(t)});$('sum').textContent=TABLE.reduce((a,r)=>a+r[1],0);

// ---- the people
let sd=7;const R=()=>(sd=sd*16807%2147483647)/2147483647,folk=[],add=(x,y,o={})=>folk.push({hx:px(x),hy:px(y),x:px(x),y:px(y),s:0,...o});
const round=(c,n,r,o)=>{for(let i=0;i<n;i++){const a=i/n*6.283+R()*.3;add(c[0]+Math.cos(a)*r*(.75+R()*.35),c[1]+Math.sin(a)*r*(.75+R()*.35),o)}};
for(const s of SIGNALS)round([s[1],s[2]],9,3.4,{k:0});round(KEEP,40,6,{k:0});round(EMBER,32,5,{k:0});for(const p of POSTS)round(p,4,1.5,{k:0});for(const m of MASTS)add(m[0],m[1],{k:0});
const walk=(path,n,v,w=.9)=>{const P=path.map(q=>[px(q[0]),px(q[1])]),L=[0];for(let i=1;i<P.length;i++)L.push(L[i-1]+Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]));const u=R()*2;for(let i=0;i<n;i++)folk.push({k:1,P,L,u,v:v/L.at(-1),ox:(i%2-.5)*5*w,oy:(i-(n-1)/2)*4*w,s:0,x:0,y:0})};
for(const r of ROADS)walk(r,3,7);
round([118.5,50],8,1.6,{k:0});for(let i=0;i<14;i++){const a=120.2+7.2*(1+i%7),b=22.6+7.2*(1+(i*3)%7),c=a+(i%2?-1:1)*7.2*2,lim=v=>Math.max(120.4,Math.min(177.6,v)),d=b>58?b-14.4:b+14.4;walk([[a,b],[lim(c),b],[lim(c),d],[a,d],[a,b]],3,6,.7)}for(let i=0;i<10;i++)add(123+R()*52,25+R()*50,{k:0});
const rim=[[-54,-54],[64,-57],[184,-52],[186,60],[185,182],[80,186],[-52,184],[-56,70],[-54,-54]];for(let i=0;i<8;i++){walk(rim,2,5)}
for(let i=0;i<4;i++)walk([[[-62,-20],[70,-62],[190,10]],[[190,20],[190,120],[150,190]],[[140,191],[20,190],[-62,150]],[[-61,140],[-60,20],[20,-61]]][i],3,16);
const LIFTS=[KEEP,EMBER,...POSTS];                                            // where the ground opens
// ---- the ones below: 300 ready by the lifts, 300 at work, 300 asleep
const low=[],C=500,ringR=(k,a)=>(590-(70+k*82+15))/1.4*.93+4*Math.sin(a*3+1);for(let i=0;i<900;i++){const kind=i%3,k=(i*7)%5;let a=R()*6.283,r=ringR(k,a)+(R()-.5)*14,o={kind,a,r,v:(R()<.5?-1:1)*(8+R()*10)/r};if(kind===0){const q=i%12;o.a=q*Math.PI/6+(R()-.5)*.10;o.r=90+R()*260;o.v=0}if(kind===2)o.v=0;low.push(o)}

const im=new Image,iu=new Image;im.src='map.jpg';iu.src='under.jpg';const g=$('cv').getContext('2d');let below=false,me=[px(112),px(51)],alarm=null,change=-1,t=0,last=0,vis=true;
const near=(x,y,l)=>l.reduce((b,q)=>{const d=Math.hypot(px(q[0])-x,px(q[1])-y);return d<b.d?{d,x:px(q[0]),y:px(q[1])}:b},{d:1e9});
const at=(f,u)=>{u%=2;if(u<0)u+=2;const q=(u>1?2-u:u)*f.L.at(-1);let i=1;while(i<f.L.length-1&&f.L[i]<q)i++;const k=(q-f.L[i-1])/(f.L[i]-f.L[i-1]);return[f.P[i-1][0]+(f.P[i][0]-f.P[i-1][0])*k+f.ox,f.P[i-1][1]+(f.P[i][1]-f.P[i-1][1])*k+f.oy]};
const say=x=>{$('log').append(el('li',x));while($('log').children.length>7)$('log').firstChild.remove()};
function here(){const r=M150/10;const d=folk.filter(f=>!f.gone).map(f=>Math.hypot(f.x-me[0],f.y-me[1])).filter(d=>d<M150),c=$('here');c.replaceChildren();if(below){c.append(el('b','900 under the rock'),el('p','Bright: 300 dressed, waiting by the walkways to the lifts. Moving: 300 at work. Dim: 300 asleep. The round hall in the middle is the Well.'));return}
 const n=d.length,w=n?`${Math.min(60,n)} of the Watch in sight`:'Nobody in sight. They can still see you.';c.append(el('b',w),el('p',n>60?`There are ${n} within 150 m. The game draws the nearest 60.`:n?`Everyone within 150 m of you${n<6?'. A quiet spot, and that matters too':''}.`:'The masts and the boats cover the gaps.'))}
function step(dt){t+=dt;
 for(const f of folk){let g_=f.k?at(f,f.u+=f.v*dt*(f.to?0:1)):[f.hx+Math.sin(t*.6+f.hx)*1.6,f.hy+Math.cos(t*.5+f.hy)*1.6],sp=f.to?34:60;if(f.to)g_=f.to;
  if(change>=0){if(!f.L0)f.L0=near(f.x||g_[0],f.y||g_[1],LIFTS);if(change<5){g_=[f.L0.x,f.L0.y];sp=110}else sp=110;f.gone=change>3.2&&change<5.6&&Math.hypot(f.x-f.L0.x,f.y-f.L0.y)<9}else{f.L0=null;f.gone=false}
  if(!f.x){f.x=g_[0];f.y=g_[1]}const dx=g_[0]-f.x,dy=g_[1]-f.y,d=Math.hypot(dx,dy),m=Math.min(d,sp*dt*(change>=0?1.5:1));if(d>.01){f.x+=dx/d*m;f.y+=dy/d*m}}
 if(change>=0){change+=dt;if(change>5&&!step.b){step.b=1;say('The next 300 come up. You have never seen these faces before.')}if(change>11){change=-1;step.b=0}}
 for(const q of low)q.a+=q.v*dt;
 if(alarm){const A=alarm;A.t+=dt;while(A.q.length&&A.t>A.q[0][0])A.q.shift()[1]();for(const s of A.up){const d=Math.hypot(A.x-s.x,A.y-s.y),m=Math.min(Math.max(0,d-s.r),40*dt);if(d>.1){s.x+=(A.x-s.x)/d*m;s.y+=(A.y-s.y)/d*m}}if(A.t>24){folk.forEach(f=>f.to=null);alarm=null;say('Out of sight. They go back to their rounds.')}}}
const dot=(x,y,r,c,o)=>{g.beginPath();g.arc(x,y,r,0,7);g.fillStyle=c;g.fill();if(o){g.lineWidth=1.3;g.strokeStyle=o;g.stroke()}};
function draw(){g.drawImage(below?iu:im,0,0,1000,1000);
 if(below){for(const q of low){const x=C+Math.cos(q.a)*q.r,y=C*.98+Math.sin(q.a)*q.r;dot(x,y,q.kind===2?1.9:2.6,q.kind===0?'#ffd9a0':q.kind===1?'#ff8a4a':'#8d7a86')}return}
 for(const l of LIFTS){const x=px(l[0]),y=px(l[1]),op=change>=0||alarm&&Math.hypot(x-alarm.lx,y-alarm.ly)<2&&alarm.t>5;g.lineWidth=op?5:3;g.strokeStyle=op?'#ffb04a':'#1c1a22';g.beginPath();g.arc(x,y,op?11:8,-1.2,4.4);g.stroke()}
 for(const m of MASTS.concat(SIGNALS.map(s=>[s[1],s[2]]))){const x=px(m[0]),y=px(m[1]);g.fillStyle='#1c1a22';g.fillRect(x-1.5,y-13,3,13);const on=alarm&&alarm.lit.some(q=>q[0]===m[0]&&q[1]===m[1]);dot(x,y-14,on?8:3.4,on?'#ffb04a':'#e2552c','#1c1a22')}
 if(alarm){g.strokeStyle='#ffb04a';g.lineWidth=3;g.beginPath();alarm.lit.forEach((q,i)=>i?g.lineTo(px(q[0]),px(q[1])-14):g.moveTo(px(q[0]),px(q[1])-14));g.stroke();for(const s of alarm.up)dot(s.x,s.y,3.6,'#ffb04a','#1c1a22')}
 for(const f of folk)if(!f.gone)dot(f.x,f.y,3.3,f.to?'#ffb04a':'#c2202c','#1c1a22');
 g.lineWidth=2.5;g.setLineDash([9,7]);g.strokeStyle='#1c1a22';g.beginPath();g.arc(...me,M150,0,7);g.stroke();g.setLineDash([]);dot(...me,8,'#6ff2de','#1c1a22')}
let hc=0;function loop(n){const dt=Math.min(.05,(n-last)/1e3);last=n;if(vis){step(dt);draw();if((hc+=dt)>.5){hc=0;if(!below)hereSoft()}}requestAnimationFrame(loop)}
let lastN=-1;function hereSoft(){const n=folk.filter(f=>!f.gone&&Math.hypot(f.x-me[0],f.y-me[1])<M150).length;if(Math.abs(n-lastN)>2){lastN=n;here()}}
new IntersectionObserver(e=>vis=e[0].isIntersecting).observe($('cv'));
$('cv').onclick=e=>{const b=$('cv').getBoundingClientRect();me=[(e.clientX-b.left)/b.width*1000,(e.clientY-b.top)/b.height*1000];if(alarm){alarm.x=me[0];alarm.y=me[1]}here()};
$('cv').onkeydown=e=>{const d={ArrowLeft:[-20,0],ArrowRight:[20,0],ArrowUp:[0,-20],ArrowDown:[0,20]}[e.key];if(d){e.preventDefault();me=[me[0]+d[0],me[1]+d[1]];here()}};
const view=b=>{below=b;$('up').ariaPressed=!b;$('dn').ariaPressed=b;here()};$('up').onclick=()=>view(false);$('dn').onclick=()=>view(true);
$('ch').onclick=()=>{if(change>=0||alarm)return;view(false);change=0;say('A bell. 300 walk to the lifts.');setTimeout(()=>{},0)};
$('al').onclick=()=>{if(alarm||change>=0)return;view(false);const[x,y]=me,all=MASTS.concat(SIGNALS.map(s=>[s[1],s[2]])),rest=all.slice(),lit=[],L=near(x,y,LIFTS);let p=[x,y];
 const A=alarm={t:0,x,y,lx:L.x,ly:L.y,lit,up:[],q:[]},next=()=>{rest.sort((a,b)=>Math.hypot(px(a[0])-p[0],px(a[1])-p[1])-Math.hypot(px(b[0])-p[0],px(b[1])-p[1]));const m=rest.shift();lit.push(m);p=[px(m[0]),px(m[1])]};
 A.q.push([.3,()=>{next();say('The nearest mast lights.')}]);for(let i=1;i<6;i++)A.q.push([.3+i*.7,next]);
 A.q.push([2.2,()=>{const w=folk.filter(f=>f.k).sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y)).slice(0,9);w.forEach((f,i)=>{const a=i*.7;f.to=[x+Math.cos(a)*26,y+Math.sin(a)*26]});say('The three closest patrols turn round. Nine people.')}]);
 const squad=n=>()=>{for(let i=0;i<12;i++)A.up.push({x:L.x+(i%4-1.5)*6,y:L.y+((i/4|0)-1)*6,r:36+n*13+(i%4)*3});say(n?'Twelve more. They keep coming.':'The ground opens at the nearest lift. Twelve come up.')};A.q.push([6,squad(0)],[10,squad(1)],[14,squad(2)]);A.q.push([18,()=>say('Jam the lift, or get out of sight.')])};
im.onload=()=>{if(still)draw()};step(.01);here();requestAnimationFrame(loop);
for(const[c,x]of[['#c2202c','One of the Watch'],['#e2552c','Mast'],['#1c1a22','Lift in the ground'],['#6ff2de','You, and 150 m around you']]){const s=el('span');s.append(el('i',null,{style:`background:${c};outline:1px solid #857d8c`}),x);$('key').append(s)}

// ---- the bases
const BASES=[['hall.jpg','Ranks of the Watch on the floor of a huge round hall, with five floors of lit doors around them and a lift going up','','The Well','The middle of the Low Keep. Every floor is a street of doors, and every door sleeps four. The big lift goes straight up to the Warden.',['Who','900: a third asleep, a third at work, a third dressed and ready.'],['Three ways in','Ride a lift up with a squad. Glide under the rim to a boat dock. Follow the soup down.'],['The clue','The lowest floor has no windows. They bricked them up, from the inside.']],
['keep.jpg','Four broken towers around a stone floor at dusk. The floor is open and lit floors go down into the ground, with a full lift coming up','',"The Warden's Keep",'Four towers, his seat, and a floor that is really a door. At every bell it opens and the next watch comes up.',['Who','40, with Halla and Miro by the seat. The En Dasu are here too. You won\'t find them.'],['Three ways in','Run the chains between the towers. Climb the broken one. Stand on the floor when it opens.'],['The clue','The stone ring is worn smooth. It has opened four times a day for years.']],
['ember.jpg','A round camp with black plate walls, a tall tower with a lamp, tents, and squads at drill','','The Ember Wall','The camp on the road below Relay Hill, already in the game. Now it has walls you can walk, a drill square and a lift.',['Who','32. They check everything on the west road.'],['Three ways in','Under a cart through the gate. Over the wall behind the tents. Off the tower, if you glide.'],['The clue','Ten beds in the tents. Thirty-two people at breakfast.']],
['signal.jpg','A tall old stone with light in its cracks, held inside three leaning metal rings, with guards around it','','A lock','Nine like this, one round each Signal. Three rings that never quite close, leaning on something much older than the Watch.',['Who','8 and a sergeant. Two walk, two watch, four stand, and they swap.'],['Three ways in','Run the rings like a road, they lean for a reason. Cut the chains. Wait for the swap.'],['The clue','The stone is worn smooth low down, where many hands have touched it. No soldier would reach that low.']],
['post.jpg','A small black hut by a road with a barrier, three of the Watch checking a traveller, and a squad coming up out of the ground beside them','','A road post','Eight of these. A hut, a rail, a mast and a round door in the ground. The mast talks to the next mast, and that one to the next.',['Who','4. The fourth is asleep in the hut.'],['Three ways past','Show your papers. Go round through the grass. Ride in on a cart.'],['The clue','Four people work here. The door in the ground is big enough for nine at a time.']]];
BASES.forEach(([f,alt,,n,d,...c])=>{const s=el('section',null,{className:'base'}),i=el('div',null,{className:'in'}),k=el('div',null,{className:'cols'});s.append(el('img',null,{src:f,alt,loading:'lazy',width:1920,height:1200}));i.append(el('h2',n),el('p',d,{className:'lead'}));c.forEach(([a,b])=>{const q=el('div');q.append(el('h3',a),el('p',b));k.append(q)});i.append(k);s.append(i);$('bases').append(s)});

// ---- the cost
const bar=(name,val,parts,line)=>{const b=el('div',null,{className:'bar'}),s=el('span'),d=el('div');s.append(el('b',name),el('span',val));parts.forEach(([w,c])=>d.append(el('i',null,{style:`width:${w}%;background:${c};flex:none`})));if(line)d.append(el('u'));b.append(s,d);return b};
$('cost').append(el('h3','What the same triangles buy'),bar('One trooper, today','41,581',[[100,'#7d1620']]),bar('Sixty of the new Watch','41,000',[[20/41.6*100,'#1c1a22'],[12/41.6*100,'#57505f'],[9/41.6*100,'#948a92']]),el('p','Dark to light: 5 close, 10 in the middle, 45 far off.',{className:'sm',style:'margin-top:8px'}));
[['The road west',163],['City, from the gate',148],['The river',199],['The Ember Wall',233],['City Plaza',291],['Deep woods',302]].forEach(([n,u])=>{const free=320-u,w=Math.min(41,free),o=Math.max(0,Math.min(36,free-41)),full=free<77;$('room').append(bar(n,full?`only ${free},000 free`:`${free},000 free`,[[u/3.2,'#8d8474'],[w/3.2,'#7d1620'],[o/3.2,'#3e6f74']],full))});
$('room').append(el('p','Grey: the land and the Runner. Red: the Watch. Blue: everyone else.',{className:'sm',style:'margin-top:10px'}));
