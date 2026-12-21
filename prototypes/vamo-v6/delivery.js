let currentBook,bookKey
const clean=v=>typeof v==='string'&&v.trim().length>1?esc(v.trim()):''
const bookInfo=(label,items)=>items.length?'<details><summary>'+label+' · '+items.length+'</summary>'+items.map(x=>'<article>'+h(clean(x.name)||clean(x.description))+(x.name&&clean(x.description)?p(clean(x.description)):'')+['location','neighborhood','duration','hours','cuisine','tips','notes','price'].map(k=>clean(x[k])?p(clean(x[k])):'').join('')+(x.nights?'<small>'+x.nights+' nights</small>':'')+'</article>').join('')+'</details>':''
function delivery(t){
if(bookKey!==active){
bookKey=active;currentBook=t;day=!guest&&active===2&&location.search.includes('tromso')?1:0;mine=false;marks=new Set();memo='';files=[]
originalPlan=t.days.map(d=>({name:clean(d.title)?d.title:'Day '+d.dayNumber,desc:clean(d.description)?d.description:d.summary||'',items:d.activities.filter(a=>clean(a.title)).map(a=>({...a,label:a.title,cost:0}))}))
personal=structuredClone(originalPlan);tasks=t.checklists.map(c=>c.item);resumeTrip()
if(plan().every(d=>!clean(d.desc)&&!d.items.length))section='guide'
}
const hero=dayPhoto(day),trip=trips[active]
return `<div class="book real"><div class="postcard"><img src="${hero}.webp" alt=""><div><span>${esc(trip.country)}　 /　 ${plan().length} DAYS ${t.sample?' · SAMPLE':''}</span><h2>${active===2?'Tromsø <i>Arctic Adventure</i>':active===1?'Cancún <i>& Tulum</i>':esc(t.destination)}</h2><div>By ${esc(trip.by)}</div></div>
<button class="expandPic" aria-label="Open travel photo" onclick="light(${photoSets[active].indexOf(hero)})">${icons.Camera}</button></div>
${itineraryView(t,hero,hero)}</div>`}
function guidePanel(t){
 const sparse=originalPlan.every(d=>!clean(d.desc)&&!d.items.length)
 const intro=sparse?'<div class="guideIntro"><div class="eyebrow">'+t.attractions.length+' places · '+t.restaurants.length+' restaurants</div>'+h('Explore '+esc(t.destination))+p('The creator grouped these places by category. Choose what to visit and build your own daily plan.')+actions(btn('Browse places',"jumpGuide('Tours')"),btn(mine?'Plan my days':'Create my plan',"if(!mine)changeVersion();viewSection('daily')",true))+'</div>':h('Your travel guide')
 return `<section id="guide">${intro+fold(esc(t.title),esc(t.description))+bookInfo('Tours',t.attractions)+bookInfo('Stays',t.accommodations)+bookInfo('Transportation',t.transports)+bookInfo('Restaurants',t.restaurants)}<details><summary>Travel tips · ${t.generalTips.length}</summary>${t.generalTips.map(x=>p(esc(x))).join('')}</details></section>
${mine?box(h('My Trip Center')+inputBox('My notes','myMemo',memo,'area')+btn('Save notes',"memo=$('#myMemo').value;persistTrip();flash('Notes saved locally')")+h('My files')+'<input type="file" accept="image/*,application/pdf" onchange="attach(this)">'+files.map((f,i)=>'<div class="task"><a download href="'+f.url+'">'+esc(f.name)+'</a>'+btn('Remove','files.splice('+i+',1);redraw()',true)+'</div>').join('')):''}
`}
function photoPanel(t,hero){return `<section id="photos">${h('Travel photos')+gallery(active)+row('creator',esc(trips[active].by),'Creator profile',hero)+row('write-review','Rate this itinerary')+row('my-trips','My itineraries')}</section>`}
function jumpGuide(label){const el=[...document.querySelectorAll('#guide details')].find(e=>e.querySelector('summary').textContent.startsWith(label));if(el){el.open=true;el.scrollIntoView()}}
pages['purchased-itinerary']=()=>delivery(published.find(t=>t.destination===trips[active].destination)||sampleBook(active))
