import { initializeApp } from 'https://gstatic.com';
import { getFirestore, doc, getDoc, setDoc, updateDoc, onSnapshot, runTransaction, serverTimestamp } from 'https://gstatic.com';
import { getAuth, signInAnonymously } from 'https://gstatic.com';

// Firebase Console > Project settings > Your apps から設定を貼り付けてください。
const firebaseConfig = {
  apiKey: 'AIzaSyC1nXx6Sm5rK96ajCsa8I-26vBpoGQCsbE',
  authDomain: 'https://firebaseapp.com',
  projectId: 'blokus-online-fb7a8',
  storageBucket: 'blokus-online-fb7a8.firebasestorage.app',
  messagingSenderId: '436271851804',
  appId: '1:436271851804:web:295168d1a9e9b29764f2d9',
  measurementId: 'G-QX57PR6NQF'
};
const COLORS=['#ef5964','#48a8f4','#f2c94c','#4bc58a'];
const COLOR_NAMES=['赤','青','黄','緑'];
// 21 standard Blokus pieces: 1 monomino, 1 domino, 2 triominoes, 5 tetrominoes, 12 pentominoes.
const PIECES=[
 [[0,0]], [[0,0],[1,0]],
 [[0,0],[1,0],[2,0]], [[0,0],[1,0],[0,1]],
 [[0,0],[1,0],[2,0],[3,0]], [[0,0],[1,0],[0,1],[1,1]], [[0,0],[1,0],[2,0],[1,1]], [[0,0],[0,1],[0,2],[1,2]], [[0,0],[1,0],[2,0],[2,1]],
 [[0,0],[1,0],[2,0],[3,0],[4,0]], [[0,0],[1,0],[2,0],[3,0],[1,1]], [[0,0],[1,0],[2,0],[0,1],[1,1]], [[0,0],[1,0],[2,0],[1,1],[1,2]], [[0,0],[1,0],[2,0],[2,1],[3,1]], [[0,0],[1,0],[1,1],[2,1],[2,2]], [[0,0],[0,1],[1,1],[2,1],[2,2]], [[0,0],[1,0],[2,0],[3,0],[0,1]], [[0,0],[1,0],[2,0],[3,0],[3,1]], [[0,0],[1,0],[1,1],[1,2],[2,2]], [[0,0],[0,1],[1,1],[1,2],[2,2]], [[0,0],[1,0],[2,0],[1,1],[1,2]]
];
const STARTS=[[0,0],[19,0],[19,19],[0,19]];
const $=id=>document.getElementById(id);
let db,auth,roomId=null,playerId=null,state=null,unsubscribe=null,selected=null,orientation=null,previewCells=[];
function say(el,msg){$(el).textContent=msg;}
function roomRef(id){return doc(db,'blokusRooms',id);}
function norm(cells){let minX=Math.min(...cells.map(c=>c[0])),minY=Math.min(...cells.map(c=>c[1]));return cells.map(([x,y])=>[x-minX,y-minY]).sort((a,b)=>a[1]-b[1]||a[0]-b[0]);}
function transform(cells,rot=0,flip=false){let out=cells.map(([x,y])=>[flip?-x:x,y]);for(let i=0;i<rot;i++)out=out.map(([x,y])=>[-y,x]);return norm(out);}
function dims(cells){return [Math.max(...cells.map(c=>c[0]))+1,Math.max(...cells.map(c=>c[1]))+1];}
function newGame(){return {players:[],board:Array(400).fill(-1),used:{0:[],1:[],2:[],3:[]},turn:0,passCount:0,status:'waiting',lastMove:null,createdAt:Date.now()};}
function makeCode(){return String(Math.floor(100000+Math.random()*900000));}
async function connect(){try{if(firebaseConfig.apiKey.startsWith('YOUR_')||firebaseConfig.projectId==='YOUR_PROJECT_ID')throw Error('Firebase未設定');const app=initializeApp(firebaseConfig);db=getFirestore(app);auth=getAuth(app);const credential=await signInAnonymously(auth);playerId=credential.user.uid;$('connection').textContent='接続済み';$('connection').style.color='#69d7a0';}catch(e){console.error(e);$('connection').textContent='設定が必要';say('lobbyMsg','Firebaseの設定がまだです。READMEの手順に沿って設定してください。');$('createBtn').disabled=true;$('joinBtn').disabled=true;}}
async function createRoom(){try{const name=$('playerName').value.trim()||'プレイヤー1';say('lobbyMsg','ルームを作成しています…');for(let i=0;i<5;i++){const code=makeCode(),ref=roomRef(code),snap=await getDoc(ref);if(!snap.exists()){const s=newGame();s.players=[{id:playerId,name,joinedAt:Date.now()}];s.playerIds=[playerId];s.status='waiting';await setDoc(ref,s);enterRoom(code);return;}}say('lobbyMsg','ルームを作成できませんでした。もう一度お試しください。');}catch(e){console.error(e);say('lobbyMsg','エラー: '+(e.code||e.message));}}
async function joinRoom(){const code=$('roomInput').value.trim(),name=$('playerName').value.trim()||'プレイヤー';if(!/^\d{6}$/.test(code)){say('lobbyMsg','6桁のルーム番号を入力してください。');return;}try{await runTransaction(db,async tx=>{const ref=roomRef(code),snap=await tx.get(ref);if(!snap.exists())throw Error('ルームが見つかりません。');const s=snap.data();if(s.players.some(p=>p.id===playerId))return;if(s.players.length>=4)throw Error('このルームは満員です。');if(s.status==='finished')throw Error('この対戦は終了しています。');s.players.push({id:playerId,name,joinedAt:Date.now()});s.playerIds=[...(s.playerIds||s.players.slice(0,-1).map(p=>p.id)),playerId];if(s.players.length===4)s.status='playing';tx.update(ref,{players:s.players,playerIds:s.playerIds,status:s.status});});enterRoom(code);}catch(e){say('lobbyMsg',e.message||'参加できませんでした。');}}
function enterRoom(code){roomId=code;$('lobby').hidden=true;$('game').hidden=false;$('roomCode').textContent=code;selected=null;orientation=null;if(unsubscribe)unsubscribe();unsubscribe=onSnapshot(roomRef(code),snap=>{if(!snap.exists()){say('gameMsg','ルームが見つかりません。');return;}state=snap.data();render();},err=>say('gameMsg','通信エラー：'+err.message));}
function me(){return state?.players.findIndex(p=>p.id===playerId)??-1;}
function render(){if(!state)return;const idx=me();$('players').innerHTML='';for(let i=0;i<4;i++){const p=state.players[i],el=document.createElement('div');el.className='player'+(state.status==='playing'&&state.turn===i?' active':'');el.innerHTML=`<div class="player-name"><span class="dot" style="background:${COLORS[i]}"></span>${p?escapeHtml(p.name):'参加待ち'}</div><div class="player-meta">${p?(state.used[i].length+'/21 個使用'):'待機中'}</div>`;$('players').append(el);}
$('turnText').textContent=state.status==='waiting'?`参加者 ${state.players.length}/4 人 · 4人揃うと開始`:state.status==='finished'?'対戦終了':`${state.players[state.turn]?.name||'プレイヤー'} の番`;
$('roundText').textContent=state.status==='playing'?`パス ${state.passCount}/4`:'';
$('gameMsg').textContent=idx<0?'この端末は参加者ではありません。':state.status==='waiting'?'友達にルーム番号を伝えてください。':state.turn===idx?'あなたの番です。ピースを選んで盤面をタップ！':'相手の手番です。';
renderBoard();renderTray();if(state.status==='finished')showScores();}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function renderBoard(){const board=$('board');board.innerHTML='';const idx=me();for(let y=0;y<20;y++)for(let x=0;x<20;x++){const n=y*20+x,v=state.board[n],cell=document.createElement('div');cell.className='cell';cell.dataset.x=x;cell.dataset.y=y;if(v>=0)cell.style.background=COLORS[v];if(v<0&&idx>=0&&x===STARTS[idx][0]&&y===STARTS[idx][1])cell.classList.add('start');cell.addEventListener('click',()=>placeAt(x,y));board.append(cell);}updatePreview();}
function renderTray(){const idx=me(),tray=$('tray');tray.innerHTML='';if(idx<0)return;const used=state.used[idx]||[];$('remaining').textContent=`残り ${21-used.length} 個`;
PIECES.forEach((shape,i)=>{const el=document.createElement('button');el.className='piece'+(used.includes(i)?' used':'')+(selected===i?' selected':'');el.disabled=used.includes(i)||state.status!=='playing'||state.turn!==idx;el.title=`ピース ${i+1}`;const cells=transform(shape,0,false),[w,h]=dims(cells),mini=document.createElement('div');mini.className='mini';mini.style.gridTemplateColumns=`repeat(${w},9px)`;mini.style.gridTemplateRows=`repeat(${h},9px)`;mini.style.setProperty('--piece-color',COLORS[idx]);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const d=document.createElement('i');d.className='mini-cell';if(cells.some(c=>c[0]===x&&c[1]===y))d.style.background=COLORS[idx];else d.style.visibility='hidden';mini.append(d);}el.append(mini);el.addEventListener('click',()=>{selected=i;orientation={rot:0,flip:false};$('pieceName').textContent=`ピース ${i+1}`;$('pieceCells').textContent=`${shape.length} マス · 回転・反転できます`;renderTray();updatePreview();});tray.append(el);});}
function currentShape(){return selected===null?[]:transform(PIECES[selected],orientation?.rot||0,orientation?.flip||false);}
function updatePreview(){document.querySelectorAll('.cell.preview,.cell.invalid').forEach(c=>c.classList.remove('preview','invalid'));previewCells=[];if(selected===null||me()<0)return;const cells=currentShape(),idx=me(),last=state.lastMove;if(!last||last.player!==idx)return;const anchor=last.anchor;for(const [dx,dy] of cells){const x=anchor[0]+dx,y=anchor[1]+dy;if(x>=0&&x<20&&y>=0&&y<20){const el=$('board').children[y*20+x];if(el){el.classList.add('preview');previewCells.push([x,y]);}}}}
function legal(board,used,idx,pieceId,ax,ay){const cells=transform(PIECES[pieceId],orientation?.rot||0,orientation?.flip||false);let hasDiagonal=false,hasEdge=false,containsStart=false;for(const [dx,dy] of cells){const x=ax+dx,y=ay+dy;if(x<0||x>=20||y<0||y>=20||board[y*20+x]!==-1)return false;if(x===STARTS[idx][0]&&y===STARTS[idx][1])containsStart=true;for(const [ox,oy] of [[0,-1],[1,0],[0,1],[-1,0]]){const nx=x+ox,ny=y+oy;if(nx>=0&&nx<20&&ny>=0&&ny<20&&board[ny*20+nx]===idx)hasEdge=true;}for(const [ox,oy] of [[-1,-1],[1,-1],[-1,1],[1,1]]){const nx=x+ox,ny=y+oy;if(nx>=0&&nx<20&&ny>=0&&ny<20&&board[ny*20+nx]===idx)hasDiagonal=true;}}
const hasAny=board.includes(idx);return !hasEdge&&(hasAny?hasDiagonal:containsStart);}
||'配置に失敗しました。');}}
function nextActive(s,start){for(let k=0;k<4;k++){const i=(start+k)%4;if(s.players[i]&&s.used[i].length<21)return i;}return start;}
async function pass(){const idx=me();if(idx<0||state.status!=='playing'||state.turn!==idx)return;try{await runTransaction(db,async tx=>{const ref=roomRef(roomId),snap=await tx.get(ref),s=snap.data();if(s.turn!==idx)throw Error('手番が変わりました。');s.passCount++;s.turn=nextActive(s,(idx+1)%4);if(s.passCount>=4)s.status='finished';tx.update(ref,{passCount:s.passCount,turn:s.turn,status:s.status});});}catch(e){say('gameMsg',e.message);}}
function showScores(){const scores=state.used.map((u,i)=>{const left=PIECES.reduce((n,p,j)=>n+(u.includes(j)?0:p.length),0);const bonus=u.length===21?15+(u[u.length-1]===0?5:0):0;return {i,name:state.players[i]?.name||'不参加',score:u.length===21?bonus:-left,left};});scores.sort((a,b)=>b.score-a.score);$('finalScores').innerHTML=scores.map((s,n)=>`<div class="score-row"><span>${n+1}位 · <span style="color:${COLORS[s.i]}">●</span> ${escapeHtml(s.name)}</span><strong>${s.score} 点</strong></div>`).join('');$('result').hidden=false;$('result').innerHTML='<strong>最終結果</strong>'+scores.map((s,n)=>`<div class="score-row"><span>${n+1}位 · ${escapeHtml(s.name)}</span><strong>${s.score} 点</strong></div>`).join('');$('modal').hidden=false;}
$('createBtn').addEventListener('click',createRoom);$('joinBtn').addEventListener('click',joinRoom);$('rotateBtn').addEventListener('click',()=>{if(selected!==null){orientation.rot=((orientation?.rot||0)+1)%4;updatePreview();}});$('flipBtn').addEventListener('click',()=>{if(selected!==null){orientation.flip=!orientation.flip;updatePreview();}});$('passBtn').addEventListener('click',pass);$('copyBtn').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(roomId);say('gameMsg','ルーム番号をコピーしました。');}catch{say('gameMsg','ルーム番号：'+roomId);}});$('leaveBtn').addEventListener('click',()=>{if(unsubscribe)unsubscribe();unsubscribe=null;roomId=null;state=null;selected=null;$('game').hidden=true;$('lobby').hidden=false;});$('modalClose').addEventListener('click',()=>$('modal').hidden=true);
connect();
