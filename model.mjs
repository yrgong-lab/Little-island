export const PLANTS=[
 {id:'daisy',name:'데이지',en:'Daisy',island:'meadow',color:'#fff2d0',leaf:'#709b54',desc:'햇빛을 좋아하는 작고 환한 꽃.'},
 {id:'clover',name:'클로버',en:'Clover',island:'meadow',color:'#80b95c',leaf:'#508746',desc:'초록빛 잎에 소소한 행운을 담아요.'},
 {id:'dandelion',name:'민들레',en:'Dandelion',island:'meadow',color:'#f6c54e',leaf:'#76934b',desc:'봄 햇살처럼 노랗게 피어나는 꽃.'},
 {id:'aloe',name:'알로에',en:'Aloe',island:'beach',color:'#74b9a2',leaf:'#4d987d',desc:'두툼한 잎에 물을 간직한 식물.'},
 {id:'cactus',name:'선인장',en:'Cactus',island:'beach',color:'#e6a5b4',leaf:'#78a968',desc:'햇살 아래 천천히 자라는 다육식물.'},
 {id:'palm',name:'야자나무',en:'Palm',island:'beach',color:'#8db76e',leaf:'#468c65',desc:'바람에 넓은 잎을 흔드는 나무.'},
 {id:'fern',name:'고사리',en:'Fern',island:'forest',color:'#7dba72',leaf:'#43865e',desc:'촉촉한 숲에서 잎을 펼치는 식물.'},
 {id:'lily',name:'은방울꽃',en:'Lily of the valley',island:'forest',color:'#fff3df',leaf:'#659d6d',desc:'작은 종처럼 고개를 숙인 꽃.'},
 {id:'lavender',name:'라벤더',en:'Lavender',island:'forest',color:'#b4a2dd',leaf:'#789a76',desc:'은은한 보라빛이 매력적인 허브.'}
];
export const ISLANDS=[
 {id:'home',name:'나의 작은 섬',en:'My little island',desc:'내 손으로 가꾸는 작은 정원',grass:'#9bcf72',sand:'#f1d9a5',water:'#68b9c6'},
 {id:'meadow',name:'초록빛 초원섬',en:'Green meadow',desc:'햇살 가득한 들판',grass:'#b1d77c',sand:'#f4dca9',water:'#75c2cd'},
 {id:'beach',name:'햇살 해변섬',en:'Sunny shore',desc:'따뜻한 모래와 바닷바람',grass:'#c0d997',sand:'#f3d7a1',water:'#5dbbc9'},
 {id:'forest',name:'안개 숲섬',en:'Misty woodland',desc:'조용하고 향긋한 숲',grass:'#81b88a',sand:'#d9c7a3',water:'#75aeb8'}
];
export const PLOTS=[[-3.5,1.6],[-1.7,1.6],[.1,1.6],[1.9,1.6],[3.7,1.6],[-3.5,3.5],[-1.7,3.5],[.1,3.5],[1.9,3.5],[3.7,3.5],[-2.2,-1.9],[2.7,-2.0]];
export const WILD=[[-2.7,2.2],[1.6,0],[3.6,-2.8]];
export const GROWTH_MS=60000, WATER_COOLDOWN=10000, WATER_STEP=20;
export const key='little-island-v1';
export const plantById=id=>PLANTS.find(p=>p.id===id);
export const CHARACTERS=[
 {id:'a',name:'잎새 고양이',desc:'차분한 회색과 작은 잎 장식',letter:'A'},
 {id:'b',name:'정원사 고양이',desc:'포근한 크림색과 올리브 멜빵',letter:'B'},
 {id:'c',name:'호기심 고양이',desc:'보랏빛 회색과 테라코타 앞치마',letter:'C'},
 {id:'d',name:'삼색 고양이',desc:'따뜻한 삼색 무늬와 작은 가방',letter:'D'},
 {id:'e',name:'탐험가 고양이',desc:'세이지빛 털과 정원 모자',letter:'E'},
 {id:'f',name:'씨앗 수집가',desc:'초콜릿색 털과 씨앗 가방',letter:'F'}
];
export const DEFAULT_CHARACTER='b';
export const characterById=id=>CHARACTERS.find(c=>c.id===id);
export const defaultState=()=>({version:1,seeds:{daisy:1},discovered:['daisy'],plants:[],mature:[],character:DEFAULT_CHARACTER});
export function selectCharacter(state,id){if(!characterById(id))return false;state.character=id;return true;}
export function normalize(raw){
 let base=defaultState();
 if(!raw||raw.version!==1||!raw.seeds||!Array.isArray(raw.plants))return base;
 const valid=id=>!!plantById(id), uniq=arr=>[...new Set((Array.isArray(arr)?arr:[]).filter(valid))];
 if(characterById(raw.character))base.character=raw.character;
 base.seeds={};for(let p of PLANTS){let n=raw.seeds[p.id];if(Number.isSafeInteger(n)&&n>0)base.seeds[p.id]=n;}
 base.discovered=uniq(raw.discovered);base.mature=uniq(raw.mature);
 const occupied=new Set();
 base.plants=raw.plants.filter(p=>p&&valid(p.id)&&Number.isInteger(p.slot)&&p.slot>=0&&p.slot<PLOTS.length&&Number.isFinite(p.plantedAt)&&!occupied.has(p.slot)&&occupied.add(p.slot)).map(p=>({id:p.id,slot:p.slot,plantedAt:p.plantedAt,boost:Number.isFinite(p.boost)?Math.max(0,Math.min(100,p.boost)):0,lastWater:Number.isFinite(p.lastWater)?p.lastWater:null}));
 base.discovered=uniq([...base.discovered,...Object.keys(base.seeds),...base.plants.map(p=>p.id),...base.mature]);
 return base;
}
export function load(storage){try{return {state:normalize(JSON.parse(storage.getItem(key))),error:null}}catch(e){return {state:defaultState(),error:'저장 데이터를 읽지 못했어요.'}}}
export function save(state,storage){try{storage.setItem(key,JSON.stringify(state));return true}catch{return false}}
export function growth(p,now=Date.now()){return Math.max(0,Math.min(100,Math.max(0,now-p.plantedAt)/GROWTH_MS*100+p.boost));}
export function stage(g){return g>=100?'성숙':g>=60?'성장':g>=30?'새싹':'씨앗';}
export function waterWait(p,now=Date.now()){return p.lastWater===null?0:Math.max(0,WATER_COOLDOWN-(now-p.lastWater));}
export function syncMature(s,now=Date.now()){const newly=[];for(const p of s.plants){if(growth(p,now)>=100&&!s.mature.includes(p.id)){s.mature.push(p.id);newly.push(p.id)}}return newly;}
export function collect(s,visit,id){if(!plantById(id)||plantById(id).island!==visit.island||visit.taken.includes(id))return false;visit.taken.push(id);s.seeds[id]=(s.seeds[id]||0)+1;if(!s.discovered.includes(id))s.discovered.push(id);return true;}
export function plant(s,id,slot,now=Date.now()){if(!plantById(id)||!Number.isInteger(slot)||slot<0||slot>=PLOTS.length||!(s.seeds[id]>0)||s.plants.some(p=>p.slot===slot))return false;s.seeds[id]--;s.plants.push({id,slot,plantedAt:now,boost:0,lastWater:null});if(!s.discovered.includes(id))s.discovered.push(id);return true;}
export function water(s,slot,now=Date.now()){const p=s.plants.find(p=>p.slot===slot);if(!p||growth(p,now)>=100||waterWait(p,now)>0)return false;p.boost=Math.min(100,p.boost+WATER_STEP);p.lastWater=now;syncMature(s,now);return true;}
export function clampPosition(x,z){const limit=6.65;const q=Math.hypot(x,z);return q>limit?[x*limit/q,z*limit/q]:[x,z];}
export function moveVector(keys,yaw,dt,speed=3.4){const x=(keys.has('d')||keys.has('arrowright')?1:0)-(keys.has('a')||keys.has('arrowleft')?1:0),z=(keys.has('s')||keys.has('arrowdown')?1:0)-(keys.has('w')||keys.has('arrowup')?1:0);const q=Math.hypot(x,z)||1;return [(x*Math.cos(yaw)+z*Math.sin(yaw))*dt*speed/q,(-x*Math.sin(yaw)+z*Math.cos(yaw))*dt*speed/q];}
