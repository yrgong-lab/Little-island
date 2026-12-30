import {PLANTS,ISLANDS,PLOTS,WILD,plantById,load,save,growth,stage,waterWait,syncMature,collect,plant,water,CHARACTERS,DEFAULT_CHARACTER,characterById,selectCharacter} from './model.mjs';
import {World} from './world.mjs';
import {CHARACTER_ART} from './character-art.mjs';
const $=s=>document.querySelector(s), app=$('#app'),canvas=$('#world'), panel=$('#side-panel'),modal=$('#modal'),modalBody=$('#modal-body'),labelBox=$('#labels');
const iconPaths={
 cat:'<path d="M4 11c0-2 0-4 1-8l5 4h4l5-4c1 4 1 6 1 8a8 8 0 0 1-16 0Zm4 3h.01m8 0h.01M10 17l2-1 2 1"/>',
 logo:'<path d="M2 14c3.5-5 5.5-6 10-6s7 1 10 6c-2.5 4-6 5-10 5s-7.5-1-10-5Z" fill="#a2c384" stroke="#547b61"/><path d="M12 12V4m0 5C6 9 5 4 6 3c4 0 6 2 6 6Zm0-2c1-4 3-5 7-5 0 4-3 7-7 7" fill="#8db678" stroke="#527b60"/><path d="M3 21c3-1 4 1 7 0s5-1 8 0 4 0 5-1" stroke="#78aba4"/>',
 home:'<path d="m3 11 9-8 9 8v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><path d="M9 21v-7h6v7"/>',compass:'<circle cx="12" cy="12" r="9"/><path d="m16 8-3 5-5 3 3-5Z"/>',bag:'<path d="M6 8h12l2 13H4L6 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',book:'<path d="M12 5c-3-2-6-2-9-1v15c3-1 6-1 9 1 3-2 6-2 9-1V4c-3-1-6-1-9 1Zm0 0v15"/><path d="M6 8h3m6 0h3m-12 4h3m6 0h3"/>',pin:'<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',sprout:'<path d="M12 21v-9M12 12C6 12 3 9 3 4c6 0 9 3 9 8Zm0 0c0-5 3-8 9-8 0 5-3 8-9 8Z"/>',leaf:'<path d="M20 4c-10-2-17 4-16 11 1 6 8 6 12 2 4-4 4-13 4-13Z"/><path d="m4 21 11-11"/>',water:'<path d="M12 2c2 4 7 8 7 13a7 7 0 0 1-14 0c0-5 5-9 7-13Z"/><path d="M9 17a3 3 0 0 0 3 2"/>',plus:'<path d="M12 5v14M5 12h14"/>',minus:'<path d="M5 12h14"/>',rotateLeft:'<path d="M4 10a8 8 0 1 1 1 7M4 4v6h6"/>',rotateRight:'<path d="M20 10a8 8 0 1 0-1 7m1-13v6h-6"/>',walk:'<circle cx="13" cy="4" r="2"/><path d="m8 12 3-5 4 4 5 1m-9-5-1 7 5 4 1 4m-6-8-4 8"/>',close:'<path d="m6 6 12 12M18 6 6 18"/>',check:'<path d="m5 12 4 4 10-10"/>',help:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 4 2c-1.5 1-1.5 1.5-1.5 3m0 3h.01"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/>',seed:'<path d="M19 4c-8-2-15 3-15 10a6 6 0 0 0 6 6c7 0 12-8 9-16Z"/><path d="M6 18 15 8"/>',eye:'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>'
};
const ico=n=>'<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">'+(iconPaths[n]||iconPaths.leaf)+'</svg>';
document.querySelectorAll('[data-icon]').forEach(e=>e.innerHTML=ico(e.dataset.icon));
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const storage=(()=>{try{return window.localStorage}catch{return {getItem(){throw Error("storage unavailable")},setItem(){throw Error("storage unavailable")}}}})();
const loaded=load(storage);let state=loaded.state, islandId='home',mode='overview',visit={island:'home',taken:[]},selectedSlot=null,selectedWild=null,selectedSeed=null,panelType=null,modalType=null,bookSelection=null,pendingCharacter=null,world=null,labels=[],lastStageSnapshot='',lastUi=0,toastTimer,previousFocus=null;const thumbs={};
const island=()=>ISLANDS.find(i=>i.id===islandId);
const seedCount=()=>Object.values(state.seeds).reduce((a,b)=>a+b,0);
const countDiscovered=id=>PLANTS.filter(p=>p.island===id&&state.discovered.includes(p.id)).length;
const stat=(label,value,icon,suffix='')=>'<div class="stat"><small>'+ico(icon)+label+'</small><strong>'+value+'</strong> '+(suffix?'<em>'+suffix+'</em>':'')+'</div>';
const btn=(kind,action,label,icon,attr='')=>'<button class="'+kind+'" data-action="'+action+'" '+attr+'>'+ (icon?ico(icon):'')+label+'</button>';
function toast(msg){const e=$('#toast');e.textContent=msg;e.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>e.hidden=true,2800);}
function updateCharacterButton(){const current=characterById(state.character);$('#character-switch').setAttribute('aria-label','캐릭터 선택 · 현재 '+current.name);}
function persist(){const ok=save(state,storage);$('#save-text').textContent=ok?'자동 저장':'저장 실패';$('.save-dot').style.background=ok?'#688e54':'#d28c59';return ok;}
function plantArt(p,unknown=false){
 const color=p.color,leaf=p.leaf;let form='',stem='';
 const ell=(x,y,rx,ry,rot,fill)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+rx+'" ry="'+ry+'" transform="rotate('+rot+' '+x+' '+y+')" fill="'+fill+'"/>';
 const flower=(x,y,r,fill,n=7)=>Array.from({length:n},(_,i)=>ell(x+Math.sin(i*2*Math.PI/n)*r*.65,y+Math.cos(i*2*Math.PI/n)*r*.65,r*.44,r*.72,-i*360/n,fill)).join('')+'<circle cx="'+x+'" cy="'+y+'" r="'+r*.36+'" fill="#e4b855"/>';
 if(p.id==='cactus'){form='<rect x="44" y="24" width="25" height="57" rx="14" fill="'+leaf+'"/><rect x="29" y="43" width="19" height="30" rx="10" fill="'+leaf+'"/><rect x="65" y="36" width="16" height="31" rx="8" fill="'+leaf+'"/>'+flower(57,23,10,color,5);}
 else if(p.id==='aloe'||p.id==='fern'){form=[-50,-30,-12,10,30,48].map((a,i)=>ell(56+Math.sin(a*Math.PI/180)*13,55,8,28,a,i%2?leaf:color)).join('');}
 else if(p.id==='palm'){stem='<path d="M56 83Q48 56 56 31" fill="none" stroke="#a77a53" stroke-width="9" stroke-linecap="round"/>';form=[-60,-35,-10,25,55,80].map((a,i)=>ell(56+Math.sin(a*Math.PI/180)*17,34+Math.cos(a*Math.PI/180)*4,9,23,a,i%2?leaf:color)).join('');}
 else if(p.id==='clover'){stem='<path d="M56 82V40M56 60L37 44M56 60L77 42" stroke="'+leaf+'" stroke-width="4" fill="none" stroke-linecap="round"/>';form=[[37,42],[56,31],[77,42]].map(([x,y])=>Array.from({length:3},(_,i)=>ell(x+Math.sin(i*2*Math.PI/3)*7,y+Math.cos(i*2*Math.PI/3)*7,8,9,i*120,color)).join('')).join('');}
 else if(p.id==='lavender'){stem=[42,56,70].map((x,i)=>'<path d="M56 83Q'+x+' 60 '+x+' '+(27+i%2*8)+'" stroke="'+leaf+'" stroke-width="3" fill="none"/>').join('');form=[42,56,70].map((x,i)=>Array.from({length:5},(_,j)=>ell(x+(j%2?3:-3),23+j*6+i%2*6,6,7,0,color)).join('')).join('');}
 else if(p.id==='lily'){stem='<path d="M56 82V27M56 36L38 43M56 49L73 54M56 59L43 64" stroke="'+leaf+'" stroke-width="3" fill="none"/>';form=[[38,45],[73,56],[43,66]].map(([x,y])=>ell(x,y,9,10,0,color)).join('');}
 else{stem='<path d="M56 83Q54 60 53 34M56 67L75 51" stroke="'+leaf+'" stroke-width="4" fill="none"/>';form=flower(52,34,18,color,p.id==='daisy'?8:10)+flower(76,48,12,color,7);}
 return '<div class="plant-art '+(unknown?'unknown':'')+'"><svg viewBox="0 0 112 104" aria-hidden="true"><ellipse cx="56" cy="88" rx="30" ry="9" fill="#b8c9a4" opacity=".7"/><ellipse cx="56" cy="83" rx="23" ry="8" fill="#c9ac7d"/>'+stem+ell(45,69,13,5,30,leaf)+ell(67,70,13,5,-30,leaf)+form+'</svg></div>';
}
function openModal(type){if(type==='character')pendingCharacter=state.character;previousFocus=document.activeElement;modalType=type;modal.hidden=false;world?.clearMovement();renderModal();modal.querySelector('button')?.focus();}
function closeModal(){modal.hidden=true;modalType=null;pendingCharacter=null;if(previousFocus&&document.contains(previousFocus))previousFocus.focus();else canvas.focus({preventScroll:true});}
function modalHeader(title){return '<div class="panel-head"><h2 id="modal-title">'+title+'</h2><button class="icon-btn close-btn" data-action="close-modal" aria-label="닫기">'+ico('close')+'</button></div>'}
function renderModal(){
 modal.querySelector('.modal').classList.toggle('narrow',modalType==='help');
 modal.querySelector('.modal').classList.toggle('character-modal',modalType==='character');
 if(modalType==='explore'){
  modalBody.innerHTML=modalHeader('어떤 섬으로 떠나볼까요?')+'<p>새로운 섬을 산책하고 식물의 씨앗을 발견해 보세요.</p><div class="island-grid">'+ISLANDS.slice(1).map((i)=>'<article class="island-card"><div class="island-thumb" style="--water:'+i.water+'"><img alt="'+i.name+' 미니어처" src="' +(thumbs[i.id]||'data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=')+'"></div><div class="island-card-body"><h3>'+i.name+'</h3><p>'+i.desc+'</p><div class="small-row"><span>발견한 식물</span><span>'+countDiscovered(i.id)+' / 3</span></div><div class="progress"><i style="width:'+countDiscovered(i.id)/3*100+'%"></i></div>'+btn('primary','visit','섬 방문하기','compass','data-island="'+i.id+'"')+'</div></article>').join('')+'</div>';
 }else if(modalType==='character'){
  const chosen=characterById(pendingCharacter)||characterById(state.character);
  // Center each portrait on its actual position in the original 1152 × 768 sprite sheet.
  const portraitCenters=[246,571,900,246,578,905];
  const art=(i)=>'background-position:'+((portraitCenters[i]-192)/768*100).toFixed(4)+'% '+(i<3?0:100)+'%';
  modalBody.innerHTML=modalHeader('나의 캐릭터')+'<p class="character-intro">나와 함께 섬을 산책할 고양이를 선택해 보세요.</p><div class="character-grid" role="group" aria-label="기본 캐릭터 6종" style="--character-art:url('+CHARACTER_ART+')">'+CHARACTERS.map((c,i)=>'<button type="button" class="character-card '+(chosen.id===c.id?'chosen':'')+'" data-action="character-select" data-id="'+c.id+'" aria-pressed="'+(chosen.id===c.id)+'"><span class="character-portrait" style="'+art(i)+'" aria-hidden="true"></span><span class="character-card-info"><b>'+c.name+'</b><small>'+c.desc+'</small></span>'+(state.character===c.id?'<span class="character-current">사용 중</span>':'')+'<span class="character-check">'+(chosen.id===c.id?ico('check'):'')+'</span></button>').join('')+'</div><div class="character-footer"><div><small>선택한 캐릭터</small><strong>'+chosen.name+'</strong></div>'+btn('primary','character-apply','이 캐릭터로 적용','check')+'</div>';
 }else if(modalType==='book'){
  const selected=bookSelection?plantById(bookSelection):null,discovered=state.discovered.length,mature=state.mature.length;
  modalBody.innerHTML=modalHeader('나의 식물 도감')+'<p>발견한 식물과 직접 키워낸 식물을 모아 보세요.</p><div class="small-row"><span>발견 '+discovered+' / '+PLANTS.length+'</span><span>육성 완료 '+mature+' / '+PLANTS.length+'</span></div><div class="progress"><i style="width:'+mature/PLANTS.length*100+'%"></i></div><div class="book-grid">'+PLANTS.map(p=>{let known=state.discovered.includes(p.id),done=state.mature.includes(p.id);return '<button class="book-card '+(!known?'unknown ':'')+(bookSelection===p.id?'selected':'')+'" data-action="book-select" data-id="'+p.id+'">'+plantArt(p,!known)+'<b>'+(known?p.name:'미발견')+'</b><small>'+(done?'✓ 육성 완료':known?'발견 완료':'아직 발견하지 않음')+'</small></button>'}).join('')+'</div>'+(selected?'<div class="book-detail">'+plantArt(selected,!state.discovered.includes(selected.id))+'<div><h3>'+(state.discovered.includes(selected.id)?selected.name:'아직 만나지 않은 식물')+'</h3><p>'+(state.discovered.includes(selected.id)?selected.desc:ISLANDS.find(i=>i.id===selected.island).name+'에서 발견할 수 있어요.')+'</p></div>'+btn('soft','visit','섬 방문하기','compass','data-island="'+selected.island+'"')+'</div>':'');
 }else if(modalType==='help'){
  modalBody.innerHTML=modalHeader('Little Island 시작하기')+'<p>탐험하고, 발견하고, 키우는 작은 자연.</p><ul class="help-list"><li><b>섬 조망</b>마우스로 드래그해 회전하거나 스크롤로 확대해요. 섬을 클릭하거나 산책 버튼을 누르면 탐험 모드로 전환돼요.</li><li><b>탐험 모드</b>WASD 또는 방향키로 이동하고, 식물에 가까이 다가가 E 또는 식물 버튼을 누르세요.</li><li><b>식물 육성</b>보관함에서 씨앗을 선택한 뒤 빈 화단을 클릭해 심어요. 식물은 60초 동안 자연 성장하고 10초마다 물을 주면 20%p 빨리 자라요.</li><li><b>캐릭터 선택</b>우측 상단 캐릭터 메뉴에서 6종 중 원하는 고양이로 바꿀 수 있어요.</li><li><b>수집과 저장</b>성숙한 식물은 도감에 자동 등록돼요. 보유 씨앗과 식물은 이 브라우저에 저장돼요.</li></ul>'+btn('primary','close-modal','시작하기','check');
 }
}
function panelHeader(title){return '<div class="panel-head"><h2>'+title+'</h2><button class="icon-btn" data-action="close-panel" aria-label="패널 닫기">'+ico('close')+'</button></div>'}
function renderPanel(){
 panel.hidden=!panelType;if(!panelType){panel.innerHTML='';return;}
 if(panelType==='bag'){
  const ids=PLANTS.filter(p=>state.seeds[p.id]>0);
  panel.innerHTML=panelHeader('씨앗 보관함')+'<p>씨앗을 선택하고 섬에 심어 보세요.</p>'+
  (ids.length?'<div class="item-list">'+ids.map(p=>'<button class="seed-row '+(selectedSeed===p.id?'selected':'')+'" data-action="seed-select" data-id="'+p.id+'">'+plantArt(p)+'<div><b>'+p.name+'</b><small>'+p.en+'</small></div><span class="qty">× '+state.seeds[p.id]+'</span></button>').join('')+'</div>':'<div class="empty-state">아직 씨앗이 없어요.<br>다른 섬에서 씨앗을 발견해 보세요.</div>')+
  (islandId!=='home'?btn('primary','home-bag','내 섬에 심으러 가기','home'):selectedSeed?'<p>선택한 '+plantById(selectedSeed).name+' 씨앗을 심을 빈 화단을 클릭하세요.</p>'+btn('soft','cancel-seed','선택 취소','close'):ids.length?'':btn('primary','explore','섬 탐험하기','compass'));
 }else if(panelType==='plant'){
  const p=state.plants.find(x=>x.slot===selectedSlot);if(!p){panelType=null;renderPanel();return}
  let data=plantById(p.id),g=growth(p),wait=waterWait(p);
  panel.innerHTML=panelHeader('식물 정보')+plantArt(data).replace('plant-art ','plant-art large ')+ '<div class="plant-title">'+data.name+'</div><div class="plant-en">'+data.en+'</div><p>'+data.desc+'</p><div class="stage-row"><span id="growth-stage" class="growth-label">'+stage(g)+'</span><span id="growth-value">'+Math.floor(g)+'%</span></div><div class="progress"><i id="growth-bar" style="width:'+g+'%"></i></div>'+btn('primary','water',g>=100?'육성 완료':wait>0?Math.ceil(wait/1000)+'초 후 물 주기':'물 주기 +20%','water',(g>=100||wait>0?'disabled ':'')+'id="water-btn"')+'<p class="plant-detail-note" id="plant-note">'+(g>=100?'도감에 자동으로 등록되었어요.':'물을 주지 않아도 시간이 지나면 자라요.')+'</p>';
 }else if(panelType==='wild'){
  const p=plantById(selectedWild),taken=visit.taken.includes(selectedWild);
  panel.innerHTML=panelHeader('발견한 식물')+plantArt(p).replace('plant-art ','plant-art large ')+'<div class="plant-title">'+p.name+'</div><div class="plant-en">'+p.en+'</div><p>'+p.desc+'</p>'+btn('primary','collect',taken?'씨앗 획득 완료':'씨앗 획득','seed',taken?'disabled':'')+'<p class="plant-detail-note">한 번의 방문에서 같은 식물의 씨앗을 하나 얻을 수 있어요.</p>';
 }else if(panelType==='welcome'){
  panel.innerHTML=panelHeader('첫 번째 씨앗')+plantArt(PLANTS[0]).replace('plant-art ','plant-art large ')+'<div class="plant-title">데이지를 심어 보세요</div><p>보관함에 있는 데이지 씨앗을 심거나 새로운 섬으로 떠나보세요.</p>'+btn('primary','bag','씨앗 보관함','bag')+btn('soft','explore','다른 섬 탐험','compass');
 }
}
function refreshStats(){
 const i=island(),isHome=islandId==='home';$('#island-label').innerHTML=ico('pin')+' '+(isHome?'나의 섬':'방문 중인 섬');$('#island-name').textContent=i.name;$('#island-desc').textContent=isHome?'오늘도 조금씩 자라는 나만의 자연':i.desc;
 $('#island-stats').innerHTML=isHome?stat('육성 중',state.plants.filter(p=>growth(p)<100).length,'sprout','개')+stat('육성 완료',state.mature.length,'book','/ 9'):stat('발견',countDiscovered(islandId),'leaf','/ 3')+stat('이번 방문',visit.taken.length,'seed','/ 3');
 $('#bag-count').textContent=seedCount();$('#starter').hidden=!isHome||state.plants.length>0||seedCount()===0||mode!=='overview'||!!panelType;
}
function refreshActions(){if($('#starter'))$('#starter').hidden=islandId!=='home'||state.plants.length>0||seedCount()===0||mode!=='overview'||!!panelType;
 app.classList.toggle('exploring',mode==='walk');$('#explore-controls').hidden=mode!=='walk';$('#view-mode').innerHTML='<span class="view-dot"></span>'+(mode==='walk'?'섬 탐험 모드':'섬 조망 모드');
 $('#actions').innerHTML=mode==='walk'?btn('secondary','overview','조망 모드로','eye')+(islandId!=='home'?btn('primary','home','나의 섬으로','home'):''):islandId==='home'?btn('primary','walk','내 섬 산책하기','walk')+btn('secondary','explore','다른 섬 탐험','compass'):btn('primary','walk','탐험 시작','walk')+btn('secondary','home','나의 섬으로','home');
 document.querySelectorAll('[data-nav]').forEach(e=>e.classList.toggle('active',e.dataset.nav===(modalType==='book'?'book':modalType==='explore'?'explore':panelType==='bag'?'bag':islandId==='home'?'home':'explore')));
}
function refresh(){refreshStats();refreshActions();renderPanel();if(modalType)renderModal();rebuildLabels();if(world){world.setGarden(state);lastStageSnapshot=snapshot();}}
function snapshot(){return state.plants.map(p=>p.slot+':'+stage(growth(p))).join('|')}
function setPanel(type){panelType=type;if(type!=='bag')selectedSeed=null;renderPanel();refreshActions();rebuildLabels()}
function navigateIsland(id,bag=false){if(!ISLANDS.some(i=>i.id===id))return;closeModal();islandId=id;visit={island:id,taken:[]};mode='overview';selectedSlot=null;selectedWild=null;selectedSeed=null;panelType=bag?'bag':null;world?.setIsland(id,state);world?.setMode(mode);refresh();canvas.focus({preventScroll:true});}
function setMode(next){if(mode===next)return;mode=next;world?.setMode(mode);selectedSlot=null;selectedWild=null;selectedSeed=null;panelType=null;refresh();canvas.focus({preventScroll:true});if(next==='walk')toast('WASD 또는 방향키로 섬을 산책해 보세요.');}
function onPlant(slot){if(islandId!=='home')return;let p=state.plants.find(p=>p.slot===slot);if(mode==='walk'&&world&&Math.hypot(world.x-PLOTS[slot][0],world.z-PLOTS[slot][1])>2.4){toast('화단에 조금 더 가까이 다가가세요.');return;}
 if(selectedSeed&&!p){if(plant(state,selectedSeed,slot)){let name=plantById(selectedSeed).name;selectedSeed=null;selectedSlot=slot;panelType='plant';persist();refresh();toast(name+' 씨앗을 심었어요!');}else toast('씨앗이나 화단을 다시 확인해 주세요.');return;}
 if(p){selectedSlot=slot;setPanel('plant')}else{selectedSlot=null;setPanel('bag');if(!seedCount())toast('먼저 탐험에서 씨앗을 획득해 보세요.');else toast('심을 씨앗을 선택해 주세요.');}}
function onWild(id){if(mode!=='walk'){setMode('walk');return;}let i=PLANTS.filter(p=>p.island===islandId).findIndex(p=>p.id===id);if(i<0)return;let [x,z]=WILD[i];if(world&&Math.hypot(world.x-x,world.z-z)>2.4){toast('식물 가까이 다가가세요.');return;}selectedWild=id;setPanel('wild');}
function acquire(){if(!selectedWild||islandId==='home'||mode!=='walk')return;let i=PLANTS.filter(p=>p.island===islandId).findIndex(p=>p.id===selectedWild);if(i<0)return;let [x,z]=WILD[i];if(world&&Math.hypot(world.x-x,world.z-z)>2.4){toast('식물 가까이 다가가세요.');return;}if(collect(state,visit,selectedWild)){persist();refresh();toast(plantById(selectedWild).name+' 씨앗을 획득했어요! 보관함에 저장되었어요.');}else toast('이미 이번 방문에서 획득했어요.');}
function waterPlant(){let p=state.plants.find(p=>p.slot===selectedSlot);if(!p)return;let [x,z]=PLOTS[p.slot];if(mode==='walk'&&world&&Math.hypot(world.x-x,world.z-z)>2.4){toast('식물 가까이 다가가세요.');return;}let before=state.mature.includes(p.id);if(water(state,p.slot)){persist();refresh();toast(!before&&state.mature.includes(p.id)?plantById(p.id).name+' 육성 완료! 도감에 등록되었어요.':'물을 주었어요! 성장률 +20%p');}}
function nearest(){if(!world||mode!=='walk')return null;let list=islandId==='home'?PLOTS.map(([x,z],i)=>({x,z,slot:i,type:'plot'})):PLANTS.filter(p=>p.island===islandId).map((p,i)=>({x:WILD[i][0],z:WILD[i][1],id:p.id,type:'wild'}));return list.map(o=>({...o,d:Math.hypot(o.x-world.x,o.z-world.z)})).filter(o=>o.d<=2.4).sort((a,b)=>a.d-b.d)[0]||null}
function interact(){let n=nearest();if(!n){toast('상호작용할 식물이나 화단 가까이 이동하세요.');return;}if(n.type==='wild'){selectedWild=n.id;setPanel('wild');if(!visit.taken.includes(n.id))acquire();}else{if(selectedSeed||!state.plants.some(p=>p.slot===n.slot)){onPlant(n.slot);}else{selectedSlot=n.slot;setPanel('plant');}}}
function rebuildLabels(){
 labelBox.innerHTML='';labels=[];
 function addLabel(info,html,cls){let e=document.createElement('button');e.className='world-label '+cls;e.innerHTML=html;e.hidden=true;e.dataset.action=info.type==='plot'?'plot':'wild';if(info.type==='plot'){e.dataset.slot=info.slot;e.setAttribute('aria-label',info.name?info.name+' 식물 정보':'빈 화단 '+(info.slot+1));}else e.dataset.id=info.id;labelBox.append(e);labels.push({...info,e});}
 if(islandId==='home'){PLOTS.forEach(([x,z],slot)=>{let p=state.plants.find(p=>p.slot===slot);if(p)addLabel({x,z,y:1.35,slot,type:'plot',name:plantById(p.id).name},ico('sprout')+'<span>'+plantById(p.id).name+'</span>','');else if(selectedSeed||mode==='walk')addLabel({x,z,y:.65,slot,type:'plot'},ico('plus'),'empty'+(selectedSeed?' selected':''));});}
 else{PLANTS.filter(p=>p.island===islandId).forEach((p,i)=>{let[x,z]=WILD[i];addLabel({x,z,y:1.65,id:p.id,type:'wild'},visit.taken.includes(p.id)?ico('check')+' 획득 완료':ico('leaf')+' '+(state.discovered.includes(p.id)?p.name:'새로운 식물'),visit.taken.includes(p.id)?'taken':'');});}
}
function pick(x,y){if(!world||modalType)return;let candidate=labels.map(l=>({...l,q:world.project(l.x,l.y,l.z)})).filter(l=>l.q&&Math.hypot(x-l.q.x,y-l.q.y)<42).sort((a,b)=>Math.hypot(x-a.q.x,y-a.q.y)-Math.hypot(x-b.q.x,y-b.q.y))[0];if(candidate){if(candidate.type==='plot')onPlant(candidate.slot);else onWild(candidate.id);return;}if(mode==='overview'&&!selectedSeed){let center=world.project(0,.4,0),edge=world.project(7,0,0);if(center&&edge&&Math.hypot(x-center.x,y-center.y)<Math.hypot(edge.x-center.x,edge.y-center.y)*1.2)setMode('walk');}}
function updateFrame(w,t){
 for(let l of labels){let q=w.project(l.x,l.y,l.z),dist=Math.hypot(w.x-l.x,w.z-l.z);let show=q&&(!modalType)&& (mode==='overview'||dist<3.7);l.e.hidden=!show;if(show){const bounds=app.getBoundingClientRect();l.e.style.left=(q.x-bounds.left)+'px';l.e.style.top=(q.y-bounds.top)+'px';}}
 const n=nearest(),hint=$('#hint');let message='';
 if(!modalType){if(mode==='walk'){if(n)message=n.type==='wild'?(visit.taken.includes(n.id)?'이미 씨앗을 획득했어요':'<kbd>E</kbd> 씨앗 획득'):(state.plants.some(p=>p.slot===n.slot)?'<kbd>E</kbd> 식물 확인':selectedSeed?'<kbd>E</kbd> 씨앗 심기':'<kbd>E</kbd> 씨앗 보관함');else message='식물이나 화단 가까이 다가가세요.';}else if(selectedSeed)message=ico('sprout')+' 빈 화단을 선택해 씨앗을 심으세요.';else if(islandId!=='home')message='섬을 클릭하거나 탐험 시작 버튼을 눌러 보세요.';}
 if(hint.innerHTML!==message)hint.innerHTML=message;hint.hidden=!message;
 if(t-lastUi<250)return;lastUi=t;let newly=syncMature(state);if(newly.length){persist();toast(newly.map(id=>plantById(id).name).join(', ')+' 육성 완료! 도감에 등록되었어요.');if(modalType==='book')renderModal();}
 let snap=snapshot();if(lastStageSnapshot!==snap){lastStageSnapshot=snap;w.setGarden(state);refreshStats();}
 if(panelType==='plant'){let p=state.plants.find(p=>p.slot===selectedSlot);if(p){let g=growth(p),wait=waterWait(p),s=$('#growth-stage'),v=$('#growth-value'),b=$('#growth-bar'),waterBtn=$('#water-btn');if(s&&v&&b&&waterBtn){s.textContent=stage(g);v.textContent=Math.floor(g)+'%';b.style.width=g+'%';waterBtn.disabled=g>=100||wait>0;let text=g>=100?'육성 완료':wait>0?Math.ceil(wait/1000)+'초 후 물 주기':'물 주기 +20%';if(waterBtn.textContent!==text)waterBtn.innerHTML=ico('water')+text;$('#plant-note').textContent=g>=100?'도감에 자동으로 등록되었어요.':'물을 주지 않아도 시간이 지나면 자라요.';}}}
}
function action(a,el){
 switch(a){
 case 'home':navigateIsland('home');break;case 'home-bag':navigateIsland('home',true);break;
 case 'explore':openModal('explore');refreshActions();break;
 case 'bag':setPanel('bag');break;
 case 'book':openModal('book');refreshActions();break;
 case 'help':openModal('help');break;
 case 'character':openModal('character');break;
 case 'character-select':if(characterById(el.dataset.id)){pendingCharacter=el.dataset.id;renderModal();modal.querySelector('[data-action="character-select"][data-id="'+pendingCharacter+'"]')?.focus();}break;
 case 'character-apply':{
  const c=characterById(pendingCharacter);if(!c)break;
  try{world?.setCharacter(c.id);if(selectCharacter(state,c.id)){persist();updateCharacterButton();closeModal();refreshActions();toast(c.name+' 캐릭터를 적용했어요!');}}catch(e){console.error(e);toast('캐릭터를 적용하지 못했어요. 다시 시도해 주세요.');}break;
 }
 case 'close-modal':closeModal();refreshActions();break;
 case 'close-panel':setPanel(null);break;
 case 'visit':navigateIsland(el.dataset.island);break;
 case 'walk':setMode('walk');break;
 case 'overview':setMode('overview');break;
 case 'seed-select':selectedSeed=el.dataset.id;panelType='bag';renderPanel();rebuildLabels();if(islandId==='home')toast(plantById(selectedSeed).name+' 씨앗을 선택했어요. 빈 화단을 눌러 보세요.');break;
 case 'cancel-seed':selectedSeed=null;renderPanel();rebuildLabels();break;
 case 'plot':onPlant(Number(el.dataset.slot));break;
 case 'wild':onWild(el.dataset.id);break;
 case 'collect':acquire();break;
 case 'water':waterPlant();break;
 case 'book-select':bookSelection=el.dataset.id;renderModal();break;
 }
}
document.addEventListener('click',e=>{let el=e.target.closest('[data-action],[data-nav]');if(el){if(el.disabled)return;action(el.dataset.action||el.dataset.nav,el);}});
$('#brand').addEventListener('click',()=>navigateIsland('home'));$('#help').addEventListener('click',()=>openModal('help'));$('#rotate-left').addEventListener('click',()=>world?.rotate(-.42));$('#rotate-right').addEventListener('click',()=>world?.rotate(.42));$('#zoom-in').addEventListener('click',()=>world?.changeZoom(.13));$('#zoom-out').addEventListener('click',()=>world?.changeZoom(-.13));modal.addEventListener('click',e=>{if(e.target===modal){closeModal();refreshActions();}});
const movementKeys=new Set(['w','a','s','d','arrowup','arrowleft','arrowdown','arrowright']);
// Use the physical key position so Korean IME input also controls the island.
const physicalKeys={KeyW:'w',KeyA:'a',KeyS:'s',KeyD:'d',KeyE:'e'};
const inputKey=e=>physicalKeys[e.code]??e.key.toLowerCase();
window.addEventListener('keydown',e=>{let k=inputKey(e);if(k==='escape'){if(modalType){closeModal();refreshActions();}else if(panelType)setPanel(null);else if(mode==='walk')setMode('overview');return;}if(modalType){if(k==='tab'){const buttons=[...modal.querySelectorAll('button:not(:disabled),a[href]')];if(!buttons.length)return;if(e.shiftKey&&document.activeElement===buttons[0]){e.preventDefault();buttons.at(-1).focus();}else if(!e.shiftKey&&document.activeElement===buttons.at(-1)){e.preventDefault();buttons[0].focus();}}return;}if(mode==='walk'&&movementKeys.has(k)&&!e.metaKey&&!e.ctrlKey){e.preventDefault();world?.startMove(k);}if(mode==='walk'&&k==='e'&&!e.repeat&&!e.metaKey&&!e.ctrlKey){e.preventDefault();interact();}});
window.addEventListener('keyup',e=>world?.stopMove(inputKey(e)));window.addEventListener('blur',()=>world?.clearMovement());document.addEventListener('visibilitychange',()=>{if(document.hidden)world?.clearMovement();});
document.querySelectorAll('[data-key]').forEach(e=>{const k=e.dataset.key;e.addEventListener('pointerdown',ev=>{ev.preventDefault();e.setPointerCapture(ev.pointerId);world?.startMove(k)});for(let type of ['pointerup','pointercancel','lostpointercapture'])e.addEventListener(type,()=>world?.stopMove(k));});
try{world=new World(canvas,{onPick:pick,onUpdate:updateFrame});world.setIsland('home',state);world.setCharacter(state.character);world.setMode('overview');}catch(err){console.error(err);$('#world-error').hidden=false;}
syncMature(state);persist();updateCharacterButton();if(loaded.error)toast(loaded.error);refresh();
// Thumbnails are generated from the same interactive island geometry.
async function makeThumbs(){if(!world)return;let c=document.createElement('canvas');c.style.cssText='position:fixed;left:-1000px;top:0;width:440px;height:270px;pointer-events:none';document.body.append(c);let w;
 try{w=new World(c);for(let island of ISLANDS.slice(1)){w.setIsland(island.id,state);w.zoom=1.06;await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));thumbs[island.id]=c.toDataURL('image/png');}if(modalType==='explore')renderModal();}catch(e){console.warn('thumbnail',e)}finally{if(w){w.running=false;w.gl?.getExtension('WEBGL_lose_context')?.loseContext();}c.remove();}}
setTimeout(makeThumbs,100);
