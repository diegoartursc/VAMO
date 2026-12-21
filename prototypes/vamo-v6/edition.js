function polish(){
 const space=Object.keys(groups).find(k=>groups[k].includes(route))
 const tab=space?4:/^checkout/.test(route)||route==='cart'?3:/^(my-|purchased-|booking-|quote-details|write-review)/.test(route)?2:route==='saved'?1:/^(index|itinerar|package|availability|creator$)/.test(route)?0:4
 document.querySelectorAll('nav button').forEach((b,i)=>{
 b.classList.toggle('current',tab===i)
 if(tab===i)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')
 })
 const selected=['index','saved','my-trips','cart','profile'].indexOf(route)
 document.querySelectorAll('nav button').forEach((b,i)=>b.disabled=i===selected&&i!==0)
 $('header button[aria-label="Notifications"]').disabled=route==='account/notifications'
 document.querySelectorAll('.desk aside [aria-current],.daylist .chosen').forEach(b=>b.disabled=true)
 const side=$('.desk aside')
 if(side){const on=side.querySelector('[aria-current]');if(on)side.scrollLeft=on.offsetLeft-side.offsetLeft-20}
 const crumb=$('.crumb span')
 if(crumb)crumb.textContent=space?title(space):['Explore','Favorites','My itineraries','Checkout','Account'][tab]
 if(route.startsWith('checkout/itinerary-')){
 const n=route.endsWith('confirm')?2:route.endsWith('payment')?1:0
 $('.crumb').insertAdjacentHTML('afterend','<ol class="steps">'+['Contact', 'Payment','Confirmation'].map((x,i)=>'<li '+(i===n?'aria-current="step"':'')+' class="'+(i<=n?'lit':'')+'">'+(i<n?'✓ ':i+1+' ')+x+'</li>').join('')+'</ol>')
 }
}
function startStudio(){
 if(!$('#author').value.trim())return flash('Add your creator name')
 data.creator=true;data['creator-settings']=$('#author').value.trim();go('studio')
}
function emptyList(){
 return '<div class="blank">'+(route==='saved'?icons.Heart+h('Keep your favorite trips here')+p('Tap the heart on any guide to save it.'):icons.Compass+h('No matching trips')+p('Try a country or a different destination.'))+btn('Explore all trips','showAll()')+'</div>'
}
function intro(t){
 const [lead,...rest]=t.description.split(/\n\n+/)
 return p(esc(lead))+(rest.length?fold('More about this trip',rest.map(esc).join('<br><br>')):'')
}
function highlights(t,a){
 if(active!==2)return [0,2,4].map(x=>fold(a[x],a[x+1])).join('')
 return ['Northern Lights minibus tour','Husky sledding','Reindeer farm & Sami culture','Snowmobiling in Lapland','Snowshoeing'].map(x=>'<div class="perk">'+icons.Check+x+'</div>').join('')
}
function shelf(ids){
 return ids.map(i=>{
 let state
 try{state=JSON.parse(localStorage.getItem('vamo:journal:v6:'+(location.search==='?qa'?'qa':guest?.id||'demo')+':'+i))}catch{}
 const t=trips[i],book=published.find(x=>x.destination===t.destination)
 const d=state?.day??(!guest&&i===2&&location.search.includes('tromso')?1:0)
 const name=state?.mine?state.personal[d]?.name:book?.days[d]?.title
 return '<button class="volume" onclick="pick('+i+',\'purchased-itinerary\')"><img src="'+(i===2?13:pics[i])+'.webp" alt=""><span><small>'+t.country+' · '+t.duration+' days</small><b>'+t.destination+'</b><em>'+(state||d?'Resume · Day '+(d+1):'Open itinerary')+'</em>'+(clean(name)?'<small>'+esc(name)+'</small>':'')+'</span>'+icons.ArrowRight+'</button>'
 }).join('')||emptyList()
}
let arrival=''
function dateAt(i){
 if(!arrival)return ''
 const when=new Date(arrival+'T12:00:00')
 when.setDate(when.getDate()+i)
 return when.toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'})
}
function dates(){
 openPanel(h('Your travel dates')+p('Choose your first day in '+esc(trips[active].destination)+'. Dates appear on your daily plan and PDF.')+inputBox('Arrival date','arrival',arrival,'date')+actions(btn('Apply dates','applyDates(false)'),arrival?btn('Clear dates','applyDates(true)',true):''))
}
function applyDates(clear){
 if(!clear&&!$('#arrival').value){$('#arrival').focus();return flash('Choose an arrival date first')}
 arrival=clear?'':$('#arrival').value
 persistTrip();modal.close();paint(false)
}
function toolsPanel(){
 const option=(ic,name,desc,fn)=>'<button onclick="modal.close();'+fn+'">'+icons[ic]+'<span>'+name+'<small>'+desc+'</small></span>'+icons.ChevronRight+'</button>'
 openPanel('<section class="sheet"><div class="sheetHead"><img src="'+dayPhoto(day)+'.webp" alt=""><div><small>'+trips[active].country+' · '+plan().length+' days</small>'+h(trips[active].destination)+'</div></div>'+
 option('SlidersHorizontal',mine?'Read original':'Customize my copy',mine?'Keep your edits for later':'Change activities without altering the original','changeVersion()')+
 option('CalendarDays',arrival?'Change dates':'Set travel dates',arrival?dateAt(0)+' – '+dateAt(plan().length-1):'Add dates to each day','dates()')+
 option('Backpack','Trip kit','Offline access, places and budget',"viewSection('kit')")+
 (currentBook.allowPdf?option('BookOpen','Export PDF','Print or save your guide','printGuide()'):'')+
 option('Star','Review this guide','Share your experience',"go('write-review')")+
 option('BookOpen','My itineraries','Return to your library',"go('my-trips')")+
 option('Compass','Get help','Questions about your purchase',"go('help')")+'</section>')
}
icons.Camera='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M3 6.5h4L9 4h6l2 2.5h4q1 0 1 1v11q0 1-1 1H3q-1 0-1-1v-11q0-1 1-1Z"/><circle cx="12" cy="13" r="4"/></svg>'
function dayPhoto(i){
 const set=photoSets[active]
 return active===2?([11,13,14,15,17,19,18,12,11,18][i]??13):set[i%set.length]
}
function dayRows(q='',compact=false){
 const result=plan().map((d,i)=>{
 const entries=d.items.filter(a=>!a.hide)
 const haystack=[i+1,d.name,dateAt(i),d.desc,dayMemos[i],...entries.flatMap(a=>[a.label,a.location,a.tips,a.description,a.time])]
 if(!norm(haystack.join(' ')).includes(norm(q.trim())))return ''
 return '<button class="dayoption '+(i===day?'chosen':'')+'" '+(i===day?'aria-current="step"':'')+' onclick="chooseDay('+i+')"><img src="'+dayPhoto(i)+'.webp" alt=""><span><small>Day '+(i+1)+(arrival?' · '+dateAt(i):entries[0]?.time?' · '+esc(entries[0].time):'')+'</small>'+esc(d.name)+'</span>'+(complete(d)?icons.Check:i===day||!compact?icons.ChevronRight:'')+'</button>'
 }).join('')
 return result||p('No days match this search. Try a place, activity or time.')
}
function sampleBook(i){
 const t=trips[i],a=dayPlans[i]
 return {...t,sample:true,attractions:[],restaurants:[],accommodations:[],transports:[],generalTips:advice,checklists:['Confirm accommodation','Check local transport','Save offline maps'].map(item=>({item})),days:Array.from({length:t.duration},(_,j)=>{
 if(i===2&&j===1)return {title:'Northern lights',description:'Leave the afternoon free before an evening under the Arctic sky.',activities:[{title:'Aurora photography walk',time:'18:00',duration:'2h',location:'Tromsø, Norway',tips:'Pack a tripod for long exposures. This is an example, not a booking.'}]}
 const title=a[j*2]||extra[i][j-3]||('Day '+(j+1))
 return {title,description:a[j*2+1]||advice[(j-3)%4],activities:[{title,time:'',duration:'',location:t.destination+', '+t.country,tips:'Check opening hours before leaving.'}]}
 })}
}
