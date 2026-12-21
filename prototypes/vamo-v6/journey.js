let section='daily', dayMemos={}, progressKeys=new Set(),originalTasks=[],personalTasks=[],activeGroup='',pendingOnly=false
const storageKey=()=> 'vamo:journal:v6:'+(location.search==='?qa'?'qa':guest?.id||'demo')+':'+bookKey
function persistTrip(){
 if(!currentBook)return
 try{localStorage.setItem(storageKey(),JSON.stringify({expenses,limitCents,arrival,day,mine,personal,personalTasks,memo,dayMemos,completed:[...progressKeys],steps:originalPlan.map(d=>d.items.map(a=>!!a.done))}))}
 catch{flash('Storage unavailable. Keep this tab open.')}
}
function refreshTasks(){
 tasks=mine?personalTasks:originalTasks
 marks=new Set(tasks.flatMap((t,i)=>progressKeys.has(t)?[i]:[]))
}
function resumeTrip(){
 expenses=[];limitCents=0;placeFilter='all';arrival='';section='daily';pendingOnly=false;activeGroup='';originalTasks=tasks.slice();personalTasks=tasks.slice()
 dayMemos={};progressKeys=new Set()
 try{
 const state=JSON.parse(localStorage.getItem(storageKey()))
 if(state){
  expenses=state.expenses||[];limitCents=state.limitCents||0;arrival=state.arrival||"";personal=state.personal;personalTasks=state.personalTasks;mine=state.mine;day=Math.min(state.day,plan().length-1)
  memo=state.memo;dayMemos=state.dayMemos;progressKeys=new Set(state.completed)
  originalPlan.forEach((d,i)=>d.items.forEach((a,j)=>a.done=!!state.steps[i]?.[j]))
 }
 }catch{}
 refreshTasks()
}
function viewSection(id,group=''){
 if(section===id&&!group){alignReading();return}
 section=id;activeGroup=group
 paint(false)
 if($('.postcard').getBoundingClientRect().bottom<=0)alignReading()
 if(group)jumpGuide(group)
}
function alignReading(){window.scrollBy({top:$('.postcard').getBoundingClientRect().bottom,behavior:'instant'})}
function chooseDay(i){
 modal.close();day=i;section='daily';persistTrip()
 const position=$('.switcher').getBoundingClientRect().top
 paint(false)
 if(position<=0)alignReading()
 if($('#dayName').getBoundingClientRect().top>innerHeight*.6)alignReading();$('#dayName').focus({preventScroll:true})
}
function listDays(){
 openPanel(h('Find a day')+'<label>Search your itinerary<input type="search" placeholder="Activity, address, time or note" oninput="filterDays(this.value)"></label><div id="matches">'+dayRows()+'</div>')
}
function filterDays(q){$('#matches').innerHTML=dayRows(q)}
function complete(d){let items=d.items.filter(a=>!a.hide);return items.length&&items.every(a=>a.done)}
function finish(i,control){
 let a=plan()[day].items[i];a.done=control.checked
 if(!mine&&personal[day]?.items[i])personal[day].items[i].done=a.done
 persistTrip();control.closest('.event').classList.toggle('finished',a.done)
 $('#doneCount').textContent=countDone();$('.daylist').innerHTML=dayRows('',true);$('.daylist .chosen').disabled=true
}
function countDone(){let items=plan()[day].items.filter(a=>!a.hide);return complete(plan()[day])?'✓ Day complete':items.length===1?'1 stop':items.filter(a=>a.done).length+' of '+items.length+' stops complete'}
function noteDay(el){dayMemos[day]=el.value;persistTrip()}
function activityCard(a,i){
 let address=clean(a.location)
 return `<article class="event ${a.done?'finished':''}">
 <div class="hour">${icons.Clock}${esc(a.time||'Flexible')}<small>${esc(a.duration)}</small></div>
 <div class="eventText"><strong>${esc(a.label)}</strong>
 ${address?'<a target="_blank" rel="noopener noreferrer" href="https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(a.location.split(' — ')[0])+'">'+icons.MapPin+address+icons.ArrowUpRight+'</a>':''}
 ${clean(a.description)?p(clean(a.description)):''}
 ${clean(a.tips)?'<div class="fieldNote"><b>'+esc(trips[active].by.split(" ")[0])+'’s tip</b>'+clean(a.tips)+'</div>':''}
 ${mine?actions(btn('Edit','editStop('+i+')',true),btn('Hide','hideStop('+i+',true)',true))+(a.cost?'<small>Estimated cost · '+money(a.cost)+'</small>':''):''}</div>
 <label class="stopcheck"><input type="checkbox" aria-label="Complete stop ${i+1}" title="Mark this stop complete" ${a.done?'checked':''} onchange="finish(${i},this)"></label></article>`
}
function dayPanel(t,photo){
 const d=plan()[day],step=(i,icon)=>'<button class="step" aria-label="'+(i>day?'Next':'Previous')+' day" '+(plan()[i]?'onclick="chooseDay('+i+')"':'disabled')+'>'+icons[icon]+'</button>'
 return `<div class="reading" id="daily"><section>
 <div class="daybar">${step(day-1,'ChevronLeft')}<button class="openDays" onclick="listDays()">${icons.CalendarDays} Day ${day+1}${arrival?' · '+dateAt(day):' of '+plan().length} <span>All days ${icons.Search}</span></button>${step(day+1,'ChevronRight')}</div>
 <h3 id="dayName" tabindex="-1">${esc(d.name)}</h3>
 ${clean(d.desc)?(window.innerWidth<=760&&d.items.some(a=>!a.hide)?'<details class="overview"><summary>Day overview</summary>'+p(esc(d.desc))+'</details>':p(esc(d.desc))):p('No schedule supplied for this day.')+btn('Browse the travel guide',"viewSection('guide')")}
 ${d.items.some(a=>!a.hide)?'<small id="doneCount">'+countDone()+'</small>':''}
 ${d.items.map((a,i)=>a.hide?'':activityCard(a,i)).join('')}
 ${mine?actions(btn('+ Activity','editStop(-1)'),btn('Edit day','editDay(false)',true),btn('+ Day','editDay(true)',true))+d.items.map((a,i)=>a.hide?btn('Restore '+esc(a.label),'hideStop('+i+',false)',true):'').join(''):''}
 <details class="jot"><summary>My notes for day ${day+1}${dayMemos[day]?' · Saved':''}</summary><textarea aria-label="Day notes" placeholder="Add a reminder…" oninput="noteDay(this)">${esc(dayMemos[day])}</textarea><small>Saved automatically on this device</small></details>
 ${plan()[day+1]?'<button class="nextStop" onclick="chooseDay(day+1)"><span><small>Next · Day '+(day+2)+'</small>'+esc(plan()[day+1].name)+'</span>'+icons.ArrowRight+'</button>':actions(link('write-review','Rate this itinerary'))}</section>
 <aside><button class="dateSet" onclick="dates()">${icons.CalendarDays}${arrival?dateAt(0)+' – '+dateAt(plan().length-1):'Set travel dates'}${icons.ChevronRight}</button>
 <div class="daylist">${dayRows('',true)}</div>
 </aside></div>`
}
function changeVersion(){mine=!mine;refreshTasks();day=Math.min(day,plan().length-1);persistTrip();paint(false)}
function itineraryView(t,photo,hero){
 let links=[['daily','Map','Day by day'],['guide','BookOpen','Guide'],['check','Check','Checklist'],['kit','Backpack','Trip kit'],['photos','Camera','Photos']]
 return `<div class="switcher">${links.map(([id,ic,label])=>'<button aria-pressed="'+(id===section)+'" onclick="viewSection(\''+id+'\')">'+icons[ic]+label+(id==='check'?' <span>'+marks.size+'/'+tasks.length+'</span>':'')+'</button>').join('')}<button onclick="toolsPanel()">${icons.SlidersHorizontal}${mine?'My copy':'Options'}</button></div>
 ${section==='daily'?dayPanel(t,photo):section==='guide'?guidePanel(t):section==='check'?checkPanel():section==='kit'?kit():photoPanel(t,hero)}`
}
function changeCheck(i,el){
 const val=tasks[i];if(el.checked)progressKeys.add(val);else progressKeys.delete(val)
 refreshTasks();persistTrip();el.closest('label').classList.toggle('finished',el.checked)
 if(pendingOnly)return paint(false)
 $('#checkedCount').textContent=marks.size+' of '+tasks.length
 $('#check progress').value=marks.size
 $('.switcher button span').textContent=marks.size+'/'+tasks.length
}
function checkPanel(){
 return '<section id="check">'+h('Trip checklist')+'<div class="row"><b id="checkedCount">'+marks.size+' of '+tasks.length+'</b>'+btn(pendingOnly?'Show all':'Show remaining','pendingOnly=!pendingOnly;paint(false)',true)+'</div><progress max="'+(tasks.length||1)+'" value="'+marks.size+'"></progress>'+tasks.map((t,i)=>pendingOnly&&marks.has(i)?'':'<div class="task"><label class="'+(marks.has(i)?'finished':'')+'"><input type="checkbox" '+(marks.has(i)?'checked':'')+' onchange="changeCheck('+i+',this)">'+esc(t)+'</label>'+(mine?btn('Edit','taskEdit('+i+')',true):'')+'</div>').join('')+(marks.size===tasks.length?p('All packed. Enjoy your trip!'):'')+(mine?actions(btn('+ Add item','taskEdit(-1)')):'')+'</section>'
}
