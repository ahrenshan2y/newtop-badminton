// Coordinates are fixed to the red viewpoint. Uppercase pieces are red.
// Only serializable positions cross the network. Every move is replayed here.
const start=[
 'rnbakabnr','.........','.c.....c.','p.p.p.p.p','.........',
 '.........','P.P.P.P.P','.C.....C.','.........','RNBAKABNR'
].join('');
export const glyphs={K:'帅',A:'仕',B:'相',N:'马',R:'车',C:'炮',P:'兵',
 k:'将',a:'士',b:'象',n:'马',r:'车',c:'炮',p:'卒'};
const owner={'.':-1};
for(const c of Object.keys(glyphs))owner[c]=c===c.toUpperCase()?0:1;
const forward=[-1,1],generals=['K','k'];
const digits=['一二三四五六七八九','１２３４５６７８９'];
const row=i=>Math.floor(i/9),file=i=>i%9;
const inside=(x,y)=>x>=0&&x<9&&y>=0&&y<10;
const palace=(s,x,y)=>x>=3&&x<=5&&(s?y>=0&&y<=2:y>=7&&y<=9);
const crossed=(s,y)=>s?y>=5:y<=4;
const orthogonal=[[0,-1],[0,1],[-1,0],[1,0]];
const diagonal=[[-1,-1],[1,-1],[-1,1],[1,1]];
const jumps=[[-1,-2],[1,-2],[-1,2],[1,2],[-2,-1],[-2,1],[2,-1],[2,1]];
function ray(at,dx,dy){
 const cells=[];
 for(let x=file(at)+dx,y=row(at)+dy;inside(x,y);x+=dx,y+=dy)cells.push(y*9+x);
 return cells;
}
const rays=Array.from({length:90},(_,i)=>orthogonal.map(([dx,dy])=>ray(i,dx,dy)));
const horseSteps=Array.from({length:90},(_,i)=>jumps.flatMap(([dx,dy])=>{
 const x=file(i)+dx,y=row(i)+dy;
 if(!inside(x,y))return [];
 const leg=Math.trunc(dx/2)+9*Math.trunc(dy/2),to=y*9+x;
 return [[to,i+leg,to-leg]];
}));

// Test from the general outwards. An elephant or guard on its legal half
// cannot attack the other palace. Horse legs are measured from the attacker.
function threatened(b,s,king){
 if(king<0)return true;
 const rook=s?'R':'r',cannon=s?'C':'c',soldier=s?'P':'p',horse=s?'N':'n';
 for(let i=0;i<4;i++){
  const path=rays[king][i];
  let screen=false;
  for(let n=0;n<path.length;n++){
   const c=b[path[n]];
   if(c==='.')continue;
   if(screen){if(c===cannon)return true;break}
   if(c===rook||i<2&&c===generals[1-s])return true;
   if(n===0&&c===soldier&&(i>=2||i===s))return true;
   screen=true;
  }
 }
 for(const [at,,leg] of horseSteps[king])if(b[at]===horse&&b[leg]==='.')return true;
 return false;
}
export function inCheck(board,side){
 return threatened(board,side,board.indexOf(generals[side]));
}

function targets(b,s,from){
 const result=[],x=file(from),y=row(from);
 function step(u,v){
  if(inside(u,v))result.push(v*9+u);
 }
 const type=b[from].toUpperCase();
 switch(type){
  case 'K':
   for(const [dx,dy] of orthogonal)if(palace(s,x+dx,y+dy))step(x+dx,y+dy);
   break;
  case 'A':
   for(const [dx,dy] of diagonal)if(palace(s,x+dx,y+dy))step(x+dx,y+dy);
   break;
  case 'B':
   for(const [dx,dy] of diagonal){
    if(!crossed(s,y+2*dy)&&b[from+9*dy+dx]==='.')step(x+2*dx,y+2*dy);
   }
   break;
  case 'N':
   for(const [to,leg] of horseSteps[from])if(b[leg]==='.')result.push(to);
   break;
  case 'R':
  case 'C':
   for(const path of rays[from]){
    let screen=false;
    for(const to of path){
     if(b[to]==='.'){if(!screen)result.push(to);continue}
     if(type==='R'||screen){result.push(to);break}
     screen=true;
    }
   }
   break;
  case 'P':
   step(x,y+forward[s]);
   if(crossed(s,y)){step(x+1,y);step(x-1,y)}
 }
 return result;
}

function moves(b,s,single=null,first=false){
 const result=[],king=b.indexOf(generals[s]);
 if(king<0)return result;
 for(let from=single??0;from<=(single??89);from++){
  const c=b[from];
  if(owner[c]!==s)continue;
  for(const to of targets(b,s,from)){
   const capture=b[to];
   if(owner[capture]===s||capture===generals[1-s])continue;
   b[from]='.';b[to]=c;
   const safe=!threatened(b,s,from===king?to:king);
   b[from]=c;b[to]=capture;
   if(safe){
    result.push({from,to});
    if(first)return result;
   }
  }
 }
 return result;
}
const validCell=i=>Number.isInteger(i)&&i>=0&&i<90;
export function legalMoves(state,from=null){
 if(state.winner!=null||from!==null&&!validCell(from))return [];
 return moves(state.board.split(''),state.turn,from);
}
function notation(b,s,from,to){
 const number=n=>digits[s][n-1],line=i=>number(s?file(i)+1:9-file(i));
 const piece=b[from],kind=piece.toUpperCase(),dy=row(to)-row(from);
 let id=glyphs[piece]+line(from);
 if('RNCP'.includes(kind)){
  const same=[];
  for(let i=file(from);i<90;i+=9)if(b[i]===piece)same.push(i);
  if(same.length>1){
   if(s)same.reverse();
   const k=same.indexOf(from);
   id=(k===0?'前':k===same.length-1?'后':same.length===3?'中':number(k+1))+glyphs[piece];
  }
 }
 return id+(dy===0?'平':dy*forward[s]>0?'进':'退')+
  (dy===0||'NAB'.includes(kind)?line(to):number(Math.abs(dy)));
}

export function initial(){
 return {board:start,turn:0,winner:null,message:'红方先行',last:null,ply:0,quiet:0,
  history:[],seen:['0-'+start],check:false};
}

// Threefold repetition in this casual game is a draw, except when only
// one player has given check on every move throughout the repeated cycle.
function repetition(seen){
 const key=seen.at(-1),last=seen.lastIndexOf(key,seen.length-2);
 if(last<=0)return null;
 const first=seen.lastIndexOf(key,last-1);
 if(first<0)return null;
 const all=[true,true];
 for(let i=first+1;i<seen.length;i++)if(seen[i][1]!=='!')all[1-Number(seen[i][0])]=false;
 return all[0]===all[1]?'draw':all[0]?1:0;
}
export function play(state,action){
 if(state.winner!=null)throw Error('本局已结束');
 const from=action?.from,to=action?.to,s=state.turn,b=state.board.split('');
 if(!validCell(from)||!validCell(to)||owner[b[from]]!==s||
    !moves(b,s,from).some(move=>move.to===to))throw Error('这步棋不能走');
 const captured=b[to]!=='.',irreversible=captured||b[from].toUpperCase()==='P'&&row(from)!==row(to);
 const text=notation(b,s,from,to);
 b[to]=b[from];b[from]='.';
 const board=b.join(''),turn=1-s,check=inCheck(b,turn),quiet=captured?0:state.quiet+1;
 const seen=irreversible?[]:state.seen.slice();
 seen.push(turn+(check?'!':'-')+board);
 const history=state.history.slice(-119);
 history.push(text+(check?' ＋':''));
 let winner=null,message=text+(check?' · 将军':'');
 if(!moves(b,turn,null,true).length){
  winner=s;message=text+(check?' · 将死':' · 困毙');
 }else if(!/[rncp]/i.test(board)){
  winner='draw';message='双方无进攻子力 · 和棋';
 }else if((winner=repetition(seen))!==null){
  message=winner==='draw'?'三次重复 · 和棋':(winner?'红':'黑')+'方长将判负';
 }else if(quiet>=120){
  winner='draw';message='连续 60 回合未吃子 · 和棋';
 }
 return {board,turn,winner,message,check,seen,quiet,history,ply:state.ply+1,last:{from,to}};
}

// A small time-bounded negamax player with iterative deepening. Piece-square
// values reward active horses, central guns and soldiers over the river.
const worth={R:920,N:425,C:455,B:215,A:210,K:0,P:96};
const weights={'.':Array(90).fill(0)};
for(const c of Object.keys(glyphs)){
 const kind=c.toUpperCase(),s=owner[c];
 weights[c]=Array.from({length:90},(_,i)=>{
  const progress=s?row(i):9-row(i),center=4-Math.abs(4-file(i));
  let bonus=0;
  if(kind==='P')bonus=progress<5?center*2:84+center*10+12*(progress-5)-(progress===9?58:0);
  if(kind==='N')bonus=center*8+Math.min(progress,5)*6-(progress===0?24:0);
  if(kind==='R')bonus=center*3+Math.min(progress,6)*4;
  if(kind==='C')bonus=center*4+(center===4?8:0);
  if(kind==='K')bonus=(center===4?16:0)-progress*10;
  return worth[kind]+bonus;
 });
}
function score(b,s){
 let v=0;
 for(let i=0;i<90;i++)if(b[i]!=='.')v+=weights[b[i]][i]*(owner[b[i]]===s?1:-1);
 return v;
}
const MAX_SCORE=100000;
export function computer(state){
 if(state.winner!=null)return null;
 const b=state.board.split(''),s=state.turn,root=moves(b,s);
 if(!root.length)return null;
 const stop=Date.now()+92;
 let nodes=0,expired=false,best=root[0];
 function search(side,depth,alpha,beta,ply,value){
  if((++nodes&31)===0&&Date.now()>=stop){expired=true;return 0}
  const tactical=depth<=0,check=tactical&&inCheck(b,side);
  if(tactical&&!check){
   if(value>=beta||depth<=-2)return value;
   alpha=Math.max(value,alpha);
  }
  const options=ply===0?root:moves(b,side);
  if(!options.length)return ply-MAX_SCORE;
  if(depth<=-3)return value;
  const list=tactical&&!check?options.filter(move=>b[move.to]!=='.'):options;
  for(const a of list){
   const piece=weights[b[a.from]],victim=weights[b[a.to]][a.to];
   a.delta=piece[a.to]-piece[a.from]+victim;
   a.key=ply===0&&a===best?MAX_SCORE:a.delta+(victim?1200-piece[a.from]/6:0);
  }
  list.sort((a,b)=>b.key-a.key);
  let candidate=null;
  for(const a of list){
   const {from,to,delta}=a,c=b[from],victim=b[to];
   b[from]='.';b[to]=c;
   let v=-search(1-side,depth-1,-beta,-alpha,ply+1,-value-delta);
   if(ply===0&&victim==='.'){
    const key=(1-side)+(inCheck(b,1-side)?'!':'-')+b.join('');
    if(state.seen.includes(key))v-=55;
   }
   b[from]=c;b[to]=victim;
   if(expired)return 0;
   if(v>alpha){alpha=v;candidate=a}
   if(alpha>=beta)break;
  }
  if(ply===0&&candidate)best=candidate;
  return alpha;
 }
 for(let depth=1;depth<=4&&!expired;depth++){
  const result=search(s,depth,-MAX_SCORE,MAX_SCORE,0,score(b,s));
  if(result>MAX_SCORE-100||Date.now()>=stop)break;
 }
 return {from:best.from,to:best.to};
}
