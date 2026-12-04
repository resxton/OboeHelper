'use strict';
const $=id=>document.getElementById(id);
const LETTERS=['C','D','E','F','G','A','B'], RU=['До','Ре','Ми','Фа','Соль','Ля','Си'], PCS=[0,2,4,5,7,9,11];
const SHARP=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
const FLAT=['C','Db','D','Eb','E','F','Gb','G','Ab','A','Bb','B'];
const OCTAVES={3:'малая октава',4:'первая октава',5:'вторая октава',6:'третья октава'};
const mod=(n,m=12)=>(n%m+m)%m;
function pc(s){return mod(PCS[LETTERS.indexOf(s[0])]+[...s.slice(1)].reduce((n,c)=>n+(c==='#'?1:-1),0));}
function ru(s){return RU[LETTERS.indexOf(s[0])]+s.slice(1).replace(/#/g,'♯').replace(/b/g,'♭');}
function octave(midi,s){const offset=[...s.slice(1)].reduce((n,c)=>n+(c==='#'?1:-1),0);return Math.round((midi-PCS[LETTERS.indexOf(s[0])]-offset)/12)-1;}
function name(midi,s=FLAT[mod(midi)]){return ru(s)+' · '+OCTAVES[octave(midi,s)];}
const MAJOR=['Cb','Gb','Db','Ab','Eb','Bb','F','C','G','D','A','E','B','F#','C#'];
const MINOR=['Ab','Eb','Bb','F','C','G','D','A','E','B','F#','C#','G#','D#','A#'];
const KEYS=[...MAJOR.map((s,i)=>({tonic:s,mode:'major',fifths:i-7})),...MINOR.map((s,i)=>({tonic:s,mode:'minor',fifths:i-7}))];
function signature(k){const n=Math.abs(k.fifths);return n===0?'без знаков':k.fifths>0?n+' '+(n===1?'диез':n<5?'диеза':'диезов'):n+' '+(n===1?'бемоль':n<5?'бемоля':'бемолей');}
function spellScale(key,kind='natural'){
 const steps=key.mode==='major'?[0,2,4,5,7,9,11]:kind==='harmonic'?[0,2,3,5,7,8,11]:kind==='melodic'?[0,2,3,5,7,9,11]:[0,2,3,5,7,8,10];
 const root=pc(key.tonic),li=LETTERS.indexOf(key.tonic[0]);
 return steps.map((step,i)=>{const index=(li+i)%7;let diff=mod(root+step-PCS[index]);if(diff>6)diff-=12;return LETTERS[index]+(diff>=0?'#'.repeat(diff):'b'.repeat(-diff));});
}
for(const el of [$('from'),$('to')])for(const n of NOTES){const opt=document.createElement('option');opt.value=n.midi;opt.textContent=ru(FLAT[mod(n.midi)])+' · '+({3:'малая',4:'1-я октава',5:'2-я октава',6:'3-я октава'})[octave(n.midi,FLAT[mod(n.midi)])];el.append(opt);}
$('key').add(new Option('Все звуки · хроматический ряд','all'));
for(const [mode,label] of [['major','Мажор'],['minor','Минор']]){const group=document.createElement('optgroup');group.label=label;KEYS.forEach((k,i)=>{if(k.mode===mode)group.append(new Option(ru(k.tonic)+' '+(mode==='major'?'мажор':'минор')+' ('+signature(k)+')',String(i)));});$('key').append(group);}
let initial={from:58,to:89,key:'all',minor:'natural',all:false};
try{const saved=JSON.parse(localStorage.getItem('oboe-guide-v1'));if(saved&&typeof saved==='object')initial={...initial,...saved};}catch{}
$('from').value=NOTES.some(n=>n.midi===Number(initial.from))?initial.from:58;
$('to').value=NOTES.some(n=>n.midi===Number(initial.to))?initial.to:89;
if(Number($('from').value)>Number($('to').value))$('to').value=$('from').value;
$('key').value=initial.key==='all'||KEYS[initial.key]?initial.key:'all';
$('minor').value=['natural','harmonic','melodic'].includes(initial.minor)?initial.minor:'natural';$('all-variants').checked=!!initial.all;
function fingering(v){return `<div class="fingering"><div class="diagram" role="img" aria-label="Схема закрытия отверстий и клапанов">${v.diagram.replace(/<img /g,'<img alt="" ')}</div><div class="formula" aria-label="Формула аппликатуры">${v.formula}</div></div>`;}
function annotation(v,id){
 if(v.description==='Основная аппликатура.')return '<span class="annotation-placeholder"></span>';
 return `<span class="annotation"><button type="button" class="info-button" aria-label="Примечание к аппликатуре" aria-describedby="${id}" aria-expanded="false">ⓘ</button><span class="note-tooltip" role="tooltip" id="${id}">${v.description}</span></span>`;
}
function noteCard(n,scale){const spelling=scale?.find(s=>pc(s)===mod(n.midi))||FLAT[mod(n.midi)];const alt=!scale&&SHARP[mod(n.midi)]!==spelling?`<span class="enharmonic">или ${ru(SHARP[mod(n.midi)])}</span>`:'';
 const more=n.variants.length-1;
 return `<article class="note" aria-label="${name(n.midi,spelling)}" data-midi="${n.midi}"><div class="note-main"><div><h3 class="note-name">${ru(spelling)}</h3><span class="octave">${OCTAVES[octave(n.midi,spelling)]}</span>${alt}</div><div class="staff">${n.staff.replace(/alt="[^"]*"/,'alt="Нотная запись из исходной таблицы"')}</div>${fingering(n.variants[0])}${annotation(n.variants[0],`hint-${n.midi}-0`)}</div>${more?`<details ${$('all-variants').checked?'open':''}><summary>Ещё варианты · ${more}</summary>${n.variants.slice(1).map((v,i)=>`<div class="variant"><div><div class="variant-number">Вариант ${i+2}</div>${fingering(v)}</div>${annotation(v,`hint-${n.midi}-${i+1}`)}</div>`).join('')}</details>`:''}</article>`;
}
// The staff uses written pitch for vertical placement and semitones for horizontal selection.
let rangeScale=null,rangeDrag=null;
const RANGE_MIN=58,RANGE_MAX=89;
function rangeGeometry(){const width=$('range-staff').getBoundingClientRect().width;return {width,left:Math.min(62,width*.13),right:width-25};}
function rangeX(midi,geometry=rangeGeometry()){return geometry.left+(midi-RANGE_MIN)/(RANGE_MAX-RANGE_MIN)*(geometry.right-geometry.left);}
function staffPitch(midi){const spelling=FLAT[mod(midi)],writtenOctave=octave(midi,spelling);return {spelling,y:180-((writtenOctave-4)*7+LETTERS.indexOf(spelling[0]))*7};}
function ledgerLines(x,y){let lines='';for(let line=180;line<=y;line+=14)lines+=`<line x1="${x-10}" x2="${x+10}" y1="${line}" y2="${line}"/>`;for(let line=96;line>=y;line-=14)lines+=`<line x1="${x-10}" x2="${x+10}" y1="${line}" y2="${line}"/>`;return lines;}
function updateRange(bound,midi){const other=Number($(bound==='from'?'to':'from').value);const value=bound==='from'?Math.min(other,Math.max(RANGE_MIN,midi)):Math.max(other,Math.min(RANGE_MAX,midi));if(Number($(bound).value)!==value){$(bound).value=value;render();}}
function drawRangeStaff(scale=rangeScale){
 rangeScale=scale;
 const svg=$('range-staff'),geometry=rangeGeometry(),{width}=geometry;
 if(!width)return;
 const from=Number($('from').value),to=Number($('to').value),x1=rangeX(from,geometry),x2=rangeX(to,geometry),compact=width<620;
 svg.setAttribute('viewBox',`0 0 ${width} 236`);
 $('range-backdrop').innerHTML=`<rect class="range-window" x="${x1-10}" y="40" width="${Math.max(20,x2-x1+20)}" height="165" rx="9"/>`+[110,124,138,152,166].map(y=>`<line class="range-staff-line" x1="12" x2="${width-12}" y1="${y}" y2="${y}"/>`).join('')+`<text class="range-clef" x="9" y="169">𝄞</text>`;
 $('range-noteheads').innerHTML=NOTES.map(n=>{
  const {spelling,y}=staffPitch(n.midi),x=rangeX(n.midi,geometry),inRange=n.midi>=from&&n.midi<=to,inScale=!scale||scale.some(s=>pc(s)===mod(n.midi)),accidental=spelling.slice(1);
  const visible=!compact||!accidental||n.midi===from||n.midi===to;
  return `<g class="range-note ${inRange&&inScale?'in-range':''} ${!visible?'compact-accidental':''}" data-midi="${n.midi}"><title>${name(n.midi)}</title><rect class="range-note-hit" x="${x-(geometry.right-geometry.left)/62}" y="44" width="${(geometry.right-geometry.left)/31}" height="158"/>${ledgerLines(x,y)}${!compact&&accidental?`<text class="range-accidental" x="${x-14}" y="${y+5}">♭</text>`:''}<ellipse cx="${x}" cy="${y}" rx="${compact?3.3:4.5}" ry="3" transform="rotate(-20 ${x} ${y})"/></g>`;
 }).join('');
 for(const bound of ['from','to']){
  const midi=Number($(bound).value),handle=$('range-'+bound),{y,spelling}=staffPitch(midi),x=rangeX(midi,geometry),gripX=x+(from===to?(bound==='from'?-12:12):0),stemDown=y<138,stemX=x+(stemDown?-6:6);
  handle.setAttribute('aria-valuemin',bound==='from'?RANGE_MIN:from);handle.setAttribute('aria-valuemax',bound==='from'?to:RANGE_MAX);handle.setAttribute('aria-valuenow',midi);handle.setAttribute('aria-valuetext',name(midi));
  handle.innerHTML=`<title>${bound==='from'?'От':'До'}: ${name(midi)}. Используйте стрелки для точного выбора.</title><line class="range-boundary" x1="${x}" x2="${x}" y1="40" y2="200"/><g class="selected-note">${ledgerLines(x,y)}<circle class="range-note-halo" cx="${x}" cy="${y}" r="13"/><ellipse cx="${x}" cy="${y}" rx="7" ry="4.7" transform="rotate(-20 ${x} ${y})"/><line class="range-stem" x1="${stemX}" x2="${stemX}" y1="${y}" y2="${y+(stemDown?30:-30)}"/>${spelling.length>1?`<text class="range-accidental selected-accidental" x="${x-19}" y="${y+6}">♭</text>`:''}</g><rect class="range-grip-hit" x="${gripX-20}" y="194" width="40" height="40" rx="20"/><circle class="range-grip" cx="${gripX}" cy="214" r="11"/><text class="range-grip-label" x="${gripX}" y="218">${bound==='from'?'от':'до'}</text>`;
 }
}
function setupRangeStaff(){
 const svg=$('range-staff');
 const midiAt=(event,offset=0)=>{const point=svg.createSVGPoint();point.x=event.clientX-offset;point.y=event.clientY;const local=point.matrixTransform(svg.getScreenCTM().inverse()),g=rangeGeometry();return Math.max(RANGE_MIN,Math.min(RANGE_MAX,Math.round(RANGE_MIN+(local.x-g.left)/(g.right-g.left)*(RANGE_MAX-RANGE_MIN))));};
 svg.addEventListener('pointerdown',event=>{
  if(event.button!==0)return;
  const midi=midiAt(event),from=Number($('from').value),to=Number($('to').value),bound=event.target.closest('[data-bound]')?.dataset.bound||(Math.abs(midi-from)<=Math.abs(midi-to)?'from':'to');
  const handle=!!event.target.closest('[data-bound]');
  rangeDrag={bound,pointerId:event.pointerId,startX:event.clientX,startY:event.clientY,isTouch:event.pointerType==='touch',handle,moved:false,offset:handle?event.clientX-svg.getBoundingClientRect().left-rangeX(Number($(bound).value)):0};
  if(!rangeDrag.isTouch||rangeDrag.handle){svg.setPointerCapture(event.pointerId);event.preventDefault();$('range-'+bound).focus({preventScroll:true});if(!handle)updateRange(bound,midi);}
 });
 svg.addEventListener('pointermove',event=>{if(!rangeDrag||event.pointerId!==rangeDrag.pointerId)return;const dx=Math.abs(event.clientX-rangeDrag.startX),dy=Math.abs(event.clientY-rangeDrag.startY);if(rangeDrag.isTouch&&!rangeDrag.handle){if(dy>8&&dy>dx){rangeDrag=null;return;}if(dx>6){rangeDrag.moved=true;svg.setPointerCapture(event.pointerId);}}if(!rangeDrag.isTouch||rangeDrag.handle||rangeDrag.moved)updateRange(rangeDrag.bound,midiAt(event,rangeDrag.offset));});
 svg.addEventListener('pointerup',event=>{if(!rangeDrag||event.pointerId!==rangeDrag.pointerId)return;if(rangeDrag.isTouch&&!rangeDrag.handle&&!rangeDrag.moved)updateRange(rangeDrag.bound,midiAt(event));if(svg.hasPointerCapture(event.pointerId))svg.releasePointerCapture(event.pointerId);rangeDrag=null;});
 svg.addEventListener('pointercancel',()=>{rangeDrag=null;});
 svg.addEventListener('lostpointercapture',()=>{rangeDrag=null;});
 for(const bound of ['from','to'])$('range-'+bound).addEventListener('keydown',event=>{let next=Number($(bound).value);if(['ArrowRight','ArrowUp'].includes(event.key))next++;else if(['ArrowLeft','ArrowDown'].includes(event.key))next--;else if(event.key==='PageUp')next+=12;else if(event.key==='PageDown')next-=12;else if(event.key==='Home')next=RANGE_MIN;else if(event.key==='End')next=RANGE_MAX;else return;event.preventDefault();updateRange(bound,next);});
 new ResizeObserver(()=>drawRangeStaff()).observe(svg);
}

function render(){const from=Number($('from').value),to=Number($('to').value),key=$('key').value==='all'?null:KEYS[Number($('key').value)],kind=$('minor').value;
 const scale=key?spellScale(key,kind):null;
 const result=NOTES.filter(n=>n.midi>=from&&n.midi<=to&&(!scale||scale.some(s=>pc(s)===mod(n.midi))));
 $('minor-field').hidden=key?.mode!=='minor';$('scale-info').hidden=!key;
 $('scale-info').innerHTML=scale?'<b>Звуки гаммы</b>'+scale.map(s=>`<span class="scale-note">${ru(s)}</span>`).join(''):'';
 $('count').textContent=result.length+' из 32';
 drawRangeStaff(scale);
 const keyLabel=key?ru(key.tonic)+' '+(key.mode==='major'?'мажор':{natural:'натуральный минор',harmonic:'гармонический минор',melodic:'мелодический минор (вверх)'}[kind])+' ('+signature(key)+')':'Все звуки';
 $('summary').textContent=name(from)+' — '+name(to)+' · '+keyLabel;
 $('notes').innerHTML=result.map(n=>noteCard(n,scale)).join('');$('empty').hidden=result.length!==0;
 document.querySelectorAll('[data-range]').forEach(b=>b.classList.toggle('active',b.dataset.range===`${from},${to}`));
 try{localStorage.setItem('oboe-guide-v1',JSON.stringify({from,to,key:$('key').value,minor:kind,all:$('all-variants').checked}));}catch{}
}
$('from').addEventListener('change',()=>{if(Number($('from').value)>Number($('to').value))$('to').value=$('from').value;render();});
$('to').addEventListener('change',()=>{if(Number($('to').value)<Number($('from').value))$('from').value=$('to').value;render();});
for(const id of ['key','minor'])$(id).addEventListener('change',render);
$('all-variants').addEventListener('change',()=>{document.querySelectorAll('details').forEach(d=>d.open=$('all-variants').checked);try{const state=JSON.parse(localStorage.getItem('oboe-guide-v1'));state.all=$('all-variants').checked;localStorage.setItem('oboe-guide-v1',JSON.stringify(state));}catch{}});
for(const button of document.querySelectorAll('[data-range]'))button.addEventListener('click',()=>{const [from,to]=button.dataset.range.split(',');$('from').value=from;$('to').value=to;render();});
$('reset').addEventListener('click',()=>{$('from').value=58;$('to').value=89;$('key').value='all';$('minor').value='natural';$('all-variants').checked=false;render();});
$('empty-reset').addEventListener('click',()=>{$('key').value='all';render();});
let layout='grid';
try{if(localStorage.getItem('oboe-guide-layout')==='list')layout='list';}catch{}
function setLayout(value){layout=value;document.querySelector('.results').classList.toggle('grid-view',value==='grid');for(const mode of ['list','grid'])$('view-'+mode).setAttribute('aria-pressed',String(value===mode));try{localStorage.setItem('oboe-guide-layout',value);}catch{}}
$('view-list').addEventListener('click',()=>setLayout('list'));
$('view-grid').addEventListener('click',()=>setLayout('grid'));
document.addEventListener('click',event=>{const button=event.target.closest('.info-button');document.querySelectorAll('.info-button[aria-expanded="true"]').forEach(el=>{if(el!==button)el.setAttribute('aria-expanded','false');});if(button)button.setAttribute('aria-expanded',String(button.getAttribute('aria-expanded')!=='true'));});
document.addEventListener('keydown',event=>{if(event.key==='Escape'){document.querySelectorAll('.info-button').forEach(el=>{el.setAttribute('aria-expanded','false');el.blur();});}});
setLayout(layout);
$('print').addEventListener('click',()=>window.print());
setupRangeStaff();
render();
