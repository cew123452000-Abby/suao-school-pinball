'use strict'
const $=s=>document.querySelector(s), canvas=$('canvas'), c=canvas.getContext('2d'), modal=$('dialog'), entry=$('#entry'), nickname=$('#nickname')
c.scale(2,2)
c.lineCap=c.lineJoin='round'
const pi=Math.PI, {sin,cos,hypot}=Math, dt=1/240
const lamps=[[75,272],[325,272],[119,397],[281,397]]
const posts=[101,167,233,299], lanes=[134,200,266]
const walls=[[12,220,12,550],[388,220,388,550],[12,550,91,635],[388,550,309,635],
 ...posts.map(x=>[x,139,x,186])]
const pegs=[[200,302,22],[200,468,18],[50,452,10],[350,452,10]]
let b,mode,score,level,lives,lit,passed,age,charge,travel,speed,time=0,saved,muted=false,ctx,fx=[],trail=[],best=0
try{best=Number(localStorage.jiufenBest)||0}catch{}
const keys=new Map(), held=k=>[...keys.values()].includes(k)
const flips=[{x:91,d:1,key:'left'},{x:309,d:-1,key:'right'}]
const rankDialog=$('#rankDialog'),roomInput=$('#room')
const api='https://suao-pinball-ranks-8ebd36.abby114.chatgpt.site/ranks'
const onlineGame=location.protocol==='https:'
const validRoom=room=>/^[1-6](0[1-9]|[1-9][0-9])$/.test(room)
let scope='school',boards={school:[],group:[]},notice='',serial=0,round=0
const currentRoom=()=>validRoom(roomInput.value)?roomInput.value:''
const playerName=()=>nickname.value.trim().normalize('NFKC')
const validName=()=>/^[\p{Script=Han}a-zA-Z0-9]{1,12}$/u.test(playerName())
const panels=document.querySelectorAll('.ranks')
for(const panel of panels){
 panel.innerHTML='<h3>前十名排行榜</h3><div class="switch"><button data-board="school">全校</button><button data-board="group">班級</button></div><small></small><ol></ol><small></small>'
 for(const tab of panel.querySelectorAll('[data-board]'))tab.onclick=()=>{scope=tab.dataset.board;displayRanks();loadRanks()}
}
function displayRanks(){
 const active=$('#player').dataset.name,room=currentRoom()
 for(const panel of panels){
  for(const tab of panel.querySelectorAll('[data-board]'))tab.setAttribute('aria-pressed',tab.dataset.board===scope)
  panel.querySelector('small').textContent=scope==='school'?'全校 ‧ 班級與暱稱':room?room+' 班 ‧ 同暱稱取最高分':'請先在開始畫面填入班級代號'
  const list=panel.querySelector('ol')
  list.replaceChildren()
  for(let i=0;i<10;i++){
   const r=boards[scope][i], row=document.createElement('li')
   row.innerHTML='<b></b><span></span><em></em>'
   row.firstChild.textContent=i+1
   row.children[1].textContent=r?(scope==='school'?r.room+' ':'')+r.name:'—'
   row.lastChild.textContent=r?r.score.toLocaleString('zh-TW'):''
   row.className=!r?'empty':r.name===active&&r.room===room?'mine':''
   list.append(row)
  }
  panel.lastChild.textContent=notice
 }
}
function deviceRanks(room,submission){
 const key='suao-school-pinball.classes.v1'
 let all=JSON.parse(localStorage.getItem(key)||'[]')
 if(submission){
  const previous=all.find(r=>r.room===room&&r.name===submission.name)
  if(!previous||previous.score<submission.score){
   all=all.filter(r=>r!==previous)
   all.push({...submission,room})
   all.sort((a,b)=>b.score-a.score)
   const top=all.filter(r=>r.room===room).slice(0,10)
   all=all.filter(r=>r.room!==room||top.includes(r))
   localStorage.setItem(key,JSON.stringify(all))
  }
 }
 return {school:all.slice(0,10),group:all.filter(r=>r.room===room)}
}
async function loadRanks(submission){
 const request=++serial, room=currentRoom()
 try{
  let data
  if(onlineGame){
   const response=await fetch(api+'?room='+room,{method:submission?'POST':'GET',credentials:'omit',
    headers:submission?{'Content-Type':'application/json'}:{},body:submission?JSON.stringify(submission):undefined,signal:AbortSignal.timeout(10000)})
   if(!response.ok)throw Error()
   data=await response.json()
   if(!Array.isArray(data.school)||!Array.isArray(data.group))throw Error()
  }else data=deviceRanks(room,submission)
  if(request===serial){
   boards=data;notice=onlineGame?'已同步 ‧ 同分先達成者優先':'離線版 ‧ 只顯示本機成績'
   displayRanks()
  }else if(submission&&room===currentRoom())loadRanks()
  return data
 }catch{
  if(request===serial){notice=onlineGame?'連線失敗，未同步':'無法讀取本機紀錄';displayRanks()}
  return null
 }
}
async function recordResult(){
 const id=round,name=$('#player').dataset.name,room=currentRoom()
 $('#sync').textContent=onlineGame?'正在同步成績…':'正在儲存…'
 $('#retry').hidden=true
 const result=await loadRanks({name,score})
 if(id!==round)return
 if(!result){
  $('#sync').textContent='成績尚未儲存，請重試。'
  $('#retry').hidden=false;return
 }
 const rank=key=>{
  const i=result[key].findIndex(r=>r.name===name&&r.room===room)
  return i<0?'未入榜':'第 '+(i+1)+' 名'
 }
 $('#sync').textContent=(onlineGame?'已同步':'僅本機')+' ‧ 個人最高排名\n全校'+rank('school')+'　班級'+rank('group')
}
$('#retry').onclick=recordResult
setInterval(()=>{
 if(onlineGame&&!document.hidden&&(rankDialog.open||(!modal.open&&!entry.open&&!quiz.open&&$('#standings').offsetWidth)))loadRanks()
},20000)
for(const id of ['#viewRanks','#preview','#results']){
 $(id).onclick=()=>{
  keys.clear();charge=0;displayRanks();loadRanks()
  rankDialog.showModal();rankDialog.scrollTop=0
 }
}
$('#back').onclick=()=>rankDialog.close()
function beep(f,d=.09,end=f){
 if(muted||!ctx)return
 let o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime
 o.frequency.value=f;o.frequency.exponentialRampToValueAtTime(end,t+d)
 g.gain.value=.09;g.gain.exponentialRampToValueAtTime(.0001,t+d)
 o.connect(g).connect(ctx.destination);o.start();o.stop(t+d)
}
function show(title,body,over=false){
 keys.clear();charge=0
 $('h2').textContent=title;$('p').textContent=(over?$('#player').textContent+'\n':'')+body
 $('#resume').hidden=over;$('#restart').textContent=over?'再玩一次':'重新開始'
 modal.showModal()
}
function pause(){if(!modal.open)show('遊戲暫停','第 '+level+' 關　得分 '+score+'\n本機最高　'+Math.max(best,score))}
$('#pause').onclick=pause
$('#resume').onclick=()=>modal.close()
function enterPlayer(){
 modal.close()
 keys.clear()
 nickname.value=''
 roomInput.value='';scope='school';boards.group=[]
 $('#entry button').disabled=true
 $('#player').textContent='得分'
 delete $('#player').dataset.name
 loadRanks();displayRanks()
 $('p').textContent=''
 start();step();draw()
 entry.showModal()
}
entry.oncancel=e=>e.preventDefault()
function checkPlayer(){
 $('#entry button').disabled=!currentRoom()||!validName()
 $('#formHint').textContent=roomInput.value&&!currentRoom()?'請填三位數班級代號，例如 301':nickname.value&&!validName()?'暱稱請使用中文、英文字母或數字':''
}
roomInput.oninput=()=>{serial++;boards.group=[];checkPlayer()}
nickname.oninput=checkPlayer
if(!onlineGame)$('#note').textContent='離線版只保存在這台裝置，請使用暱稱。'
$('#entry form').onsubmit=e=>{
 e.preventDefault()
 const name=playerName()
 if(!validName()||!currentRoom())return
 $('#player').textContent=currentRoom()+' '+name
 $('#player').dataset.name=name
 displayRanks();loadRanks()
 nickname.value=''
 entry.close()
}
$('#change').onclick=enterPlayer
$('#restart').onclick=()=>{modal.close();start()}
modal.oncancel=e=>{if(mode==='end')e.preventDefault()}
$('#help').onclick=()=>show('怎麼玩？','按住球台或空白鍵蓄力，放開發射。\n點球台左右側，或按 ← → 操作擋板。\n\n先撞亮四盞燈籠，再穿過上方三條通道。進入中央光圈可直達未完成的通道。\n金星能彈球加分，開球後 5 秒內落球可救回一次。每關完成後，選字填對五題成語，答錯可再試，不扣分。下一關補滿三球。\n\n共四關，按 P 暫停。')
$('#sound').onclick=()=>{
 muted=!muted;$('#waves').setAttribute('d',muted?'M16 9L22 15M22 9L16 15':'M16 9Q19 12 16 15M19 5Q25 12 19 19')
 $('#sound').setAttribute('aria-pressed',String(muted));beep(650)
}
function hud(){
 $('#score').textContent=String(score).padStart(7,'0')
 $('#level').innerHTML='第 '+level+' / 4 關<div id="task">'+(lit.size<4?'點亮燈籠 '+lit.size+'/4':'穿越通道 '+passed.size+'/3')+'</div>'
 $('#balls').innerHTML='<i></i>'.repeat(lives)
 if(score>best){best=score;try{localStorage.jiufenBest=score}catch{}}
}
function ready(msg){
 mode='ready';b={x:412,y:658,vx:0,vy:0};age=charge=0;trail=[];fx=[]
 flips.forEach(f=>f.a=.42);$('#hint').textContent=msg||'按住畫面或空白鍵，放開發射';hud()
}
function next(){
 lit=new Set();passed=new Set();saved=false
 ready(level===1?'':'第 '+level+' 關・按住蓄力，放開發射')
}
const quiz=$('#quiz')
// 每組對應一關，依序為成語、缺字位置（從 0 起算）、其他選項、例句、釋義。
const idioms=[
 [
  ['七上八下',2,'九十六','明天要上臺演講，我的心裡＿，怎麼也睡不著。','形容心情忐忑不安。'],
  ['大吃一驚',1,'吹喝跳','打開盒子，竟然跳出一隻青蛙，讓我＿。','形容感到非常驚訝。'],
  ['手忙腳亂',2,'步頭眼','早上睡過頭，我＿地收拾書包，差點忘了帶作業。','形容慌張得不知如何是好。'],
  ['一心一意',3,'力義億','他＿想當獸醫，天天閱讀照顧動物的書。','心思專一，沒有別的念頭。'],
  ['五顏六色',1,'言岩形','走廊掛滿了＿的紙花，有紅的、黃的，也有藍的。','形容色彩豐富多樣。']
 ],[
  ['畫蛇添足',2,'天甜填','這幅畫已經很完整，再加上一排大字，反而是＿。','比喻多做了不必要的事，反而壞事。'],
  ['守株待兔',1,'朱珠竹','想贏得比賽就要努力練習，不能＿，只靠運氣。','比喻不肯努力，只想靠運氣得到好處。'],
  ['井底之蛙',3,'娃蝸魚','走訪各地後，我才知道自己以前像＿，見識太少了。','比喻見識狹窄的人。'],
  ['亡羊補牢',2,'捕撲布','第一次忘記交作業後，我立刻做了提醒卡。現在＿，還來得及。','比喻出了差錯後及時補救，以免再犯。'],
  ['對牛彈琴',2,'談探唱','我跟還不會說話的小弟弟解釋分數乘法，簡直是＿。','比喻對不懂的人講高深的道理，白費力氣。']
 ],[
  ['全神貫注',2,'灌慣冠','她＿地觀察葉脈，連下課鐘響了都沒發現。','把全部的精神集中在一件事上。'],
  ['半途而廢',1,'圖塗徒','拼圖只剩下幾片了，我們再試試看，別＿。','事情做到一半就放棄。'],
  ['持之以恆',3,'衡橫很','每天練習跳繩十分鐘，只要＿，就能慢慢進步。','長久堅持做一件事，不輕易中斷。'],
  ['自告奮勇',2,'份憤分','老師問誰願意帶隊，小安立刻舉手，＿地接下任務。','主動提出要承擔任務。'],
  ['齊心協力',2,'鞋脅斜','大家＿，一起把沉重的書櫃搬到教室後方。','大家團結一心，共同出力。']
 ],[
  ['豁然開朗',0,'活闊霍','走出幽暗的山洞，眼前＿，一大片草原映入眼簾。','形容眼前突然變得開闊明亮。'],
  ['目不轉睛',3,'晴精晶','魔術師一拿起帽子，觀眾就＿地盯著他的手。','眼睛一直看著同一處，形容看得很專心。'],
  ['恍然大悟',0,'晃慌光','聽完同學的解說，我才＿，原來題目問的是周長！','一下子明白了原先不懂的事。'],
  ['迫不及待',2,'急即極','新書一到，我就＿地翻開第一頁。','心情急切，等不下去。'],
  ['名副其實',1,'富付幅','這座花園四季都有花開，真是＿的花卉樂園。','名聲或稱號與實際情況相符。']
 ]
]
function shuffle(items){
 const a=[...items]
 for(let i=a.length-1;i>0;i--){
  const j=Math.floor(Math.random()*(i+1))
  ;[a[i],a[j]]=[a[j],a[i]]
 }
 return a
}
let questions,questionIndex,solved,firstTry,missed
function beginQuiz(){
 mode='quiz';keys.clear();charge=0;hud()
 questionIndex=0;firstTry=0
 questions=shuffle(idioms[level-1])
 quiz.showModal()
 renderQuestion()
}
function renderQuestion(){
 solved=false;missed=false
 const [word,index,others,sentence,meaning]=questions[questionIndex]
 const answer=word[index]
 $('#progress').textContent='第 '+level+' 關完成！　成語填空 '+(questionIndex+1)+' / 5'
 const [before,after]=sentence.split('＿')
 const blank=document.createElement('mark')
 blank.textContent='？'
 $('#idiom').replaceChildren(word.slice(0,index),blank,word.slice(index+1))
 $('#sentence').replaceChildren(before,$('#idiom'),after)
 $('#feedback').textContent='選一個字，完成句子中的成語。'
 $('#advance').hidden=true
 const options=$('#options')
 options.replaceChildren()
 for(const letter of shuffle(answer+others)){
  const button=document.createElement('button')
  button.textContent=letter
  button.onclick=()=>{
   if(solved||button.disabled)return
   if(letter!==answer){
    missed=true;button.disabled=true
    $('#feedback').textContent='再試一次！提示：'+meaning
    beep(240,.12,140)
    options.querySelector('button:enabled').focus({preventScroll:true})
    return
   }
   solved=true
   if(!missed)firstTry++
   blank.textContent=letter;button.className='correct'
   for(const item of options.children)item.disabled=true
   beep(550,.2,990)
   const last=questionIndex===4
   $('#feedback').textContent='答對了！'+meaning+(last?'\n本關首次答對 '+firstTry+' / 5 題':'')
   $('#advance').textContent=!last?'下一題':level===4?'查看總成績':'前往第 '+(level+1)+' 關'
   $('#advance').hidden=false
   $('#advance').focus({preventScroll:true})
  }
  options.append(button)
 }
 options.firstChild.focus({preventScroll:true})
 quiz.scrollTop=0
}
quiz.oncancel=e=>e.preventDefault()
$('#advance').onclick=()=>{
 if(!solved)return
 solved=false
 if(++questionIndex<5){renderQuestion();return}
 quiz.close()
 if(level===4)end(true)
 else{level++;lives=3;next()}
}

function start(){round++;$('#sync').textContent='';$('#retry').hidden=true;$('#formHint').textContent='';score=0;level=1;lives=3;next()}
function end(win){
 mode='end';hud();show(win?'蘇澳國小全校點燈成功！':'本局結束','第 '+level+' 關　得分 '+score+'\n本機最高　'+best,true);recordResult()
}
function press(id,k){
 if(quiz.open||rankDialog.open||entry.open||modal.open||keys.has(id))return
 if(!ctx&&window.AudioContext)ctx=new AudioContext()
 if(ctx?.state==='suspended')ctx.resume()
 keys.set(id,k)
 if(k!=='fire'&&mode==='play'){
  beep(180,.055,70)

 }
}
function release(id,cancel=false){
 let k=keys.get(id);keys.delete(id)
 if(k==='fire'&&!held(k)&&mode==='ready'&&!modal.open){
  if(!cancel){mode='launch';travel=0;speed=charge;beep(120,.25,900)}
  charge=0
 }
}
for(const el of [canvas,$('#fire'),$('#left'),$('#right')]){
 el.oncontextmenu=e=>e.preventDefault()
 el.onpointerdown=e=>{
  e.preventDefault();el.setPointerCapture(e.pointerId)
  let rect=el.getBoundingClientRect()
  if(el.id==="fire"&&mode!=="ready"){pause();return}
  press(e.pointerId,el.id||(mode==='ready'?'fire':e.clientX<rect.left+rect.width/2?'left':'right'))
 }
 el.onpointerup=e=>release(e.pointerId)
 el.onpointercancel=el.onlostpointercapture=e=>release(e.pointerId,true)
}
const bindings={Space:'fire',ArrowLeft:'left',ArrowRight:'right',KeyA:'left',KeyD:'right'}
window.onkeydown=e=>{
 if(quiz.open||rankDialog.open||entry.open||e.isComposing)return
 if(e.code==='KeyP'&&!e.repeat){if(!modal.open)pause();else if(mode!=='end')modal.close()}
 if(modal.open||!bindings[e.code])return
 e.preventDefault();if(!e.repeat)press(e.code,bindings[e.code])
}
window.onkeyup=e=>release(e.code)
window.onblur=()=>{keys.clear();charge=0;if(!rankDialog.open&&(mode==='play'||mode==='launch'))pause()}
function award(x,y,n){
 score+=n;hud();beep(n>=500?900:530,.15,1200)
 fx.push({x,y,n,t:time})
}
function collide(x,y,X,Y,r,restitution=.75,kick=0,f=null){
 const dx=X-x,dy=Y-y,t=Math.max(0,Math.min(1,((b.x-x)*dx+(b.y-y)*dy)/(dx*dx+dy*dy||1)))
 let nx=b.x-x-t*dx,ny=b.y-y-t*dy,d=hypot(nx,ny)||.01
 if(d>=r+11)return false
 nx/=d;ny/=d;b.x+=nx*(r+11-d);b.y+=ny*(r+11-d)
 let vn=b.vx*nx+b.vy*ny
 let paddle=f?f.w*t*91*(-f.d*sin(f.a)*nx+cos(f.a)*ny):0
 if(vn>=paddle)return false
 let impulse=(paddle-vn)*(1+restitution)
 if(kick&&vn<-12)impulse=Math.max(impulse,kick-vn)
 if(kick&&vn<-12)b.vx+=(Math.random()-.5)*82; b.vx+=impulse*nx;b.vy+=impulse*ny
 if(f&&f.w<0&&ny<0){b.vy=Math.min(b.vy,-750-230*t);b.vx+=f.d*95}
 return vn<-12
}
function step(){
 time+=dt
 for(let f of flips){
  let target=held(f.key)?-.53:.42
  f.w=Math.max(-15,Math.min(9,(target-f.a)/dt));f.a+=dt*f.w
  f.X=f.x+91*f.d*cos(f.a);f.Y=635+91*sin(f.a)
 }
 if(mode==='ready'){
  if(held('fire'))charge=Math.min(1,charge+dt*.85)
  b.y=658+charge*39;return
 }
 if(mode==='launch'){
  travel+=dt*(870+speed*530)
  let dist=travel-438-speed*39
  if(dist<0)b.y=220-dist
  else{
   let a=dist/192
   b.x=220+192*cos(a);b.y=220-192*sin(a)
   if(a>=pi/2){mode='play';b.vx=240-640*speed+(Math.random()-.5)*34;b.vy=120}
  }
  return
 }
 if(mode!=='play')return
 age+=dt
 let oldY=b.y
 b.vy+=dt*(815+65*level);b.vx*=.9997;b.vy*=.9997
 let cap=Math.max(1,hypot(b.vx,b.vy)/1180)
 b.x+=dt*(b.vx/=cap);b.y+=dt*(b.vy/=cap)
 if(b.y<220){
  let dx=b.x-200,dy=(b.y-220)*.91,d=hypot(dx,dy)
  if(d>177){
   let nx=dx/d,ny=dy/d,v=Math.max(0,b.vx*nx+b.vy*ny)
   b.x-=nx*(d-177);b.y-=ny*(d-177)/.91
   b.vx-=1.8*v*nx;b.vy-=1.8*v*ny
  }
 }
 for(let wall of walls)collide(...wall,5)
 for(let f of flips)collide(f.x,635,f.X,f.Y,10,.36,0,f)
 for(let [x,y,r] of pegs)if(collide(x,y,x,y,r,.92,520))award(x,y,100)
 for(let [i,[x,y]] of lamps.entries()){
  if(collide(x,y,x,y,29,.92,560)){
   award(x,y,lit.has(i)?150:500);lit.add(i);hud()
  }
 }
 if(lit.size===4&&hypot(b.x-200,b.y-533)<33){
  b.x=lanes.find((x,i)=>!passed.has(i));b.y=110;b.vx=35;b.vy=340;trail=[]
  beep(250,.24,1350);return
 }
 if((oldY-163)*(b.y-163)<=0&&oldY!==b.y){
  let i=lanes.findIndex(x=>Math.abs(x-b.x)<31)
  if(i>=0){
   if(lit.size===4&&!passed.has(i)){passed.add(i);award(b.x,150,1000)}
   else award(b.x,150,50)
   if(passed.size===3){
    score+=2000;beep(420,.7,1700)
    beginQuiz()
    return
   }
  }
 }
 if(b.y>755){
  beep(330,.36,66)
  if(age<5&&!saved){saved=true;ready('救球成功！按住再發射')}
  else if(--lives===0)end(false)
  else{saved=false;ready('還有 '+lives+' 球・按住再發射')}
 }
}
function path(points,color,w){
 c.beginPath();for(let [x,y] of points)c.lineTo(x,y)
 c.strokeStyle=color;c.lineWidth=w;c.stroke()
}
function oval(x,y,r,fill,edge,w=1,h=r){
 c.beginPath();c.ellipse(x,y,r,h,0,0,2*pi);c.fillStyle=fill;c.fill()
 if(edge){c.lineWidth=w;c.strokeStyle=edge;c.stroke()}
}
function shade(x,y,r,...colors){
 let g=c.createRadialGradient(x-r*.3,y-r*.38,1,x,y,r)
 colors.forEach((s,i)=>g.addColorStop(i/(colors.length-1),s));return g
}
function star(x,y,r,color){
 c.beginPath()
 for(let i=0;i<10;i++){
  let a=i*pi/5,R=i%2?r*.5:r
  c.lineTo(x+sin(a)*R,y-cos(a)*R)
 }
 c.closePath();c.fillStyle=color;c.fill();c.strokeStyle='#ffedac';c.lineWidth=1.6;c.stroke()
}
function rail(p,w=12){
 for(let [a,s] of [[w+5,'#210e26'],[w,'#bd6236'],[w-3,'#ffdf85'],[w-7,'#fff7cb']])path(p,s,a) 
}
function bulb(x,y,on=true,r=3){
 c.shadowColor='#ff8522';c.shadowBlur=on?16:0
 oval(x,y,r,on?'#fff4ac':'#a64024','#ffbc53',1);c.shadowBlur=0
}
function textAt(s,x,y,size,color='#ffec9e'){
 c.font='900 '+size+'px sans-serif';c.textAlign='center';c.textBaseline='middle'
 c.strokeStyle='#431324';c.lineWidth=4;c.strokeText(s,x,y);c.fillStyle=color;c.fillText(s,x,y)
}
function lantern(x,y,on){
 c.save();c.translate(x,y)
 path([[0,-28],[0,-39]],'#ffcf73',3)
 oval(0,-39,4,'#f28c27','#ffe196',2)
 for(let d of [-1,0,1])path([[d*4,29],[d*6,40-Math.abs(d)*3]],'#fca737',4)
 path([[-11,-27],[11,-27]],'#ffcf69',7);path([[-11,27],[11,27]],'#ffcf69',7)
 c.shadowColor=on?'#ffea40':'#230525';c.shadowBlur=on?45:12
 oval(0,0,31,on?shade(0,0,32,'#fff7ae','#ffbd1c','#fd5312'):shade(0,0,32,'#ff926e','#ed3434','#850626'),'#ffb947',2,26)
 c.shadowBlur=0
 for(let r of [13,23])oval(0,0,r,'transparent','#ffe18388',1.3,26)
 oval(0,0,17,on?'#fff5a4':'#980e28','#ffd37d',2)
 star(0,0,13,on?'#ff5e14':'#ffdc80');c.restore()
}
const arch=Array.from({length:81},(_,i)=>[220-208*cos(pi*i/80),220-208*sin(pi*i/80)])
function draw(){
 c.clearRect(0,0,440,740)
 c.fillStyle='#1d002833';c.fillRect(0,0,440,740)
 c.fillStyle='#1d1029bb';c.fillRect(388,220,44,514)
 rail([[12,550],...arch,[428,724]],15)
 rail([[388,550],[388,220]])
 for(let i=1;i<80;i+=2)bulb(...arch[i],(i+Math.floor(time*6))%6!==0,3.5)
 for(let i=0;i<12;i++)for(let x of [12,388])bulb(x,226+i*28,i!==Math.floor(time*8)%12)
 for(let y=290;y<620;y+=42)path([[403,y],[408,y-7],[415,y]],'#ffcb64',3)
 for(let i=0;i<3;i++){
  let x=lanes[i],on=passed.has(i)
  oval(x,163,20,on?'#0b978d':'#33152be6',lit.size===4?'#78ffed':'#efae59',2)
  textAt(on?'✓':String(i+1),x,164,22,on?'white':'#ffe586')
  if(lit.size===4&&!on)bulb(x,199,true,5+2*sin(time*6))
 }
 for(let x of posts)rail([[x,139],[x,186]],11)
 for(let d of [-1,1]){
  c.save();c.translate(200,0);c.scale(d,1)
  let wedge=[[148,492],[148,564],[85,598],[148,492]]
  path(wedge,'#341329',10);c.fillStyle='#df4925';c.fill();path(wedge,'#ffcb71',4)
  for(let i=0;i<3;i++)path([[117+8*i,568-13*i],[134,557-13*i]],'#ffeca0',4)
  for(let i=0;i<5;i++)bulb(49+i*19,333+3*i*i/2,true,4)
  for(let y of [247,222])path([[65,y],[77,y-10],[89,y]],'#ffd06b',4)
  c.restore()
 }
 for(let [x,y,r] of pegs){
  oval(x,y+3,r+2,'#280f28')
  oval(x,y,r,shade(x,y,r,'#48dfd0','#087081','#0a2341'),'#ffca62',3)
  star(x,y,r*.73,'#ffbd39')
 }
 lamps.forEach(([x,y],i)=>lantern(x,y,lit.has(i)))
 const active=lit.size===4
 c.shadowBlur=active?35:0;c.shadowColor='#32fff1'
 oval(200,533,24,shade(200,533,24,'#030211','#09051a','#291939'),active?'#80fff5':'#c69878',3)
 c.shadowBlur=0
 if(active){
  for(let i=0;i<6;i++)bulb(200+24*cos(time*4+i*pi/3),533+24*sin(time*4+i*pi/3),true)
  textAt('↑',200,533,26,'#76ffef')
 }
 for(let wall of walls.slice(2,4))rail([[wall[0],wall[1]],[wall[2],wall[3]]],14)
 for(let f of flips){
  let p=[[f.x,635],[f.X,f.Y]]
  path(p,'#280b24',26);path(p,'#ffed9d',22);path(p,'#c8262a',17);path(p.map(([x,y])=>[x,y-4]),'#ff8659',5)
  oval(f.x,635,9,'#4b2034','#ffcd58',3);bulb(f.x,635)
 }
 if(mode==="play"&&!saved&&age<5)textAt('救球 '+Math.ceil(5-age)+'s',200,714,16)
 let y=mode==='ready'?b.y+15:673
 for(let i=0;i<6;i++)path([[399,y+(729-y)*i/6],[416,y+(729-y)*(i+1)/6]],'#c5d4ed',4)
 path([[397,y],[419,y]],'#ff5f30',10)
 fx=fx.filter(o=>time-o.t<.6)
 for(let o of fx){
  let t=time-o.t;c.globalAlpha=1-t/.6
  textAt('+'+o.n,o.x,o.y-30-t*70,21)
  for(let i=0;i<8;i++)oval(o.x+sin(i*pi/4)*(30+t*65),o.y+cos(i*pi/4)*(30+t*65),3,'#ffe36a')
 }
 c.globalAlpha=1
 if(mode==='play'||mode==='launch'){
  trail.push([b.x,b.y]);if(trail.length>6)trail.shift()
  trail.forEach(([x,y],i)=>oval(x,y,3+i,'#8fefff42'))
 }
 c.shadowColor='#6cffff';c.shadowBlur=18
 oval(b.x,b.y,11,shade(b.x,b.y,11,'white','#f7ffff','#95d9ff','#203450','#bccbf5'),'white',1.6)
 c.shadowBlur=0
 $('#hint').hidden=mode!=='ready'||held('fire')
 $('#bar').style.width=charge*100+'%'
 let label=mode==='ready'?(held('fire')?'放開發射':'蓄力發射'):'暫停'
 if($('#fire span').textContent!==label)$('#fire span').textContent=label
 for(let k of ['left','right','fire'])$('#'+k).classList.toggle('down',held(k))
}
let last=0,acc=0
function frame(now){
 if(!quiz.open&&!rankDialog.open&&!entry.open&&!modal.open){
  acc+=Math.min(.05,(now-last)/1000)
  while(acc>=dt){step();acc-=dt}
  draw()
 }
 last=now;requestAnimationFrame(frame)
}
enterPlayer();requestAnimationFrame(frame)
