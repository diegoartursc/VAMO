let expenses=[],limitCents=0,placeFilter='all',offlineState='checking'
const amount=cents=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(cents/100)
const lineCost=a=>Math.round(Number(a.cost||0)*100)
function ledger(){
 const rows=expenses.map((item,i)=>({...item,i}))
 personal.forEach((d,n)=>d.items.forEach((a,j)=>{
 if(!a.hide&&lineCost(a))rows.push({label:a.label,cents:lineCost(a),n,j})
 }))
 return rows.sort((a,b)=>a.n-b.n)
}
function budget(){
 const rows=ledger(),total=rows.reduce((v,a)=>v+a.cents,0)
 return `<section class="budget"><div class="eyebrow">My estimate · USD</div><div class="balance"><strong>${amount(total)}</strong>${btn(limitCents?'Edit limit':'Set limit','setLimit()',true)}</div>
 ${limitCents?'<progress value="'+Math.min(total,limitCents)+'" max="'+limitCents+'"></progress><small>'+amount(Math.abs(limitCents-total))+(total>limitCents?' over budget':' left')+' of '+amount(limitCents)+'</small>':''}
 ${p('Only amounts you enter are included. Activity estimates come from your personal copy.')}
 ${btn('+ Add expense','expenseForm()')}
 ${rows.map(a=>'<button class="linkrow" onclick="'+(a.i==null?'editEstimate('+a.n+','+a.j+')':'expenseForm('+a.i+')')+'"><span>'+esc(a.label)+'<small>Day '+(a.n+1)+' · '+(a.i==null?'Activity':'Expense')+'</small></span>'+amount(a.cents)+icons.ChevronRight+'</button>').join('')}
 </section>`
}
function currencyInput(id,v){
 return '<label>Amount in USD<input id="'+id+'" inputmode="decimal" placeholder="0.00" value="'+(v?(v/100).toFixed(2):'')+'"></label>'
}
function centsFrom(id){
 const s=$(id).value.trim().replace(',','.')
 if(!/^\d{1,9}(\.\d{1,2})?$/.test(s)||Number(s)<=0){flash('Enter an amount above zero with up to two decimals.');$(id).focus();return null}
 return Math.round(Number(s)*100)
}
function finishBudget(){modal.close();persistTrip();paint(false)}
function setLimit(){openPanel(h('Trip budget')+currencyInput('limit',limitCents)+actions(btn('Save limit','saveLimit()'),limitCents?btn('Clear limit','limitCents=0;finishBudget()',true):''))}
function saveLimit(){let c=centsFrom('#limit');if(c){limitCents=c;finishBudget()}}
function expenseForm(i=-1){
 const item=expenses[i]||{label:'',n:day}
 openPanel(h(i<0?'New expense':'Edit expense')+inputBox('Description','what',item.label)+currencyInput('value',item.cents)+'<label>Day<select id="when">'+personal.map((d,n)=>'<option value="'+n+'" '+(item.n===n?'selected':'')+'>Day '+(n+1)+' · '+esc(d.name)+'</option>').join('')+'</select></label>'+actions(btn('Save expense','saveExpense('+i+')'),i<0?'':btn('Remove','expenses.splice('+i+',1);finishBudget()',true)))
}
function saveExpense(i){
 const label=$('#what').value.trim()
 if(!label)return flash('Add a description')
 const cents=centsFrom('#value')
 if(cents){expenses[i<0?expenses.length:i]={label,cents,n:Number($('#when').value)};finishBudget()}
}
function editEstimate(n,j){
 const a=personal[n].items[j]
 openPanel(h(esc(a.label))+currencyInput('estimate',lineCost(a))+actions(btn('Save estimate','updateEstimate('+n+','+j+')'),btn('Remove estimate','personal['+n+'].items['+j+'].cost=0;finishBudget()',true)))
}
function updateEstimate(n,j){
 const cents=centsFrom('#estimate')
 if(cents){personal[n].items[j].cost=cents/100;finishBudget()}
}
function placeList(){
 const days=plan().flatMap((d,n)=>d.items.filter(a=>!a.hide&&clean(a.location)).map(a=>({...a,n})))
 const places=[...days,...currentBook.attractions.filter(a=>!days.some(b=>b.label===a.name)),...currentBook.restaurants].filter(a=>clean(a.location))
 const visible=places.filter(a=>placeFilter==='all'||a.n===day)
 return `<section class="places"><div class="row">${h('Places')}${btn(placeFilter==='all'?'Day '+(day+1)+' only':'All places',"placeFilter=placeFilter==='all'?'day':'all';paint(false)",true)}</div>
 <small>Google Maps opens online. Check the meeting instructions before leaving.</small>
 ${visible.map(a=>'<article><small>'+(a.n==null?'Guide':'Day '+(a.n+1)+' · '+esc(a.time||'Flexible'))+'</small><b>'+esc(a.label||a.name)+'</b>'+p(esc(a.location))+mapLinks(a.location)+'</article>').join('')||p('No address listed for this selection.')}
 </section>`
}
function mapLinks(address){
 const q=encodeURIComponent(address.split(' — ')[0])
 return '<div class="routes"><a target="_blank" rel="noopener noreferrer" href="https://www.google.com/maps/search/?api=1&query='+q+'">'+icons.MapPin+'View map</a><a target="_blank" rel="noopener noreferrer" href="https://www.google.com/maps/dir/?api=1&destination='+q+'">'+icons.ArrowUpRight+'Directions</a></div>'
}
function kit(){
 return '<div class="kit"><div>'+placeList()+'</div><div>'+offlineBox()+budget()+'</div></div>'
}
function offlineBox(){
 return '<section class="offline"><div>'+icons.Backpack+'<b>Offline guide</b></div><span id="offlineStatus" role="status">'+offlineMessage()+'</span>'+btn(offlineState==='ready'?'Remove download':offlineState==='saving'?'Saving…':'Save offline','toggleOffline()',true)+'</section>'
}
function offlineMessage(){
 return ({ready:'Saved in this browser, including photos. Maps require internet.',saving:'Saving the guide and photos…',failed:'Could not save. Keep this tab open and retry online.',checking:'Checking storage…'})[offlineState]||'Keep the demo library on this device. Maps and attachments stay online.'
}
function updateOffline(state){
 offlineState=state
 if($('.offline'))$('.offline').outerHTML=offlineBox()
}
const cacheId='vamo-local-6-1'
async function checkOffline(){
 try{updateOffline(await caches.has(cacheId)&&await caches.match('./index.html')?'ready':'idle')}catch(err){console.error(String(err));updateOffline('failed')}
}
async function toggleOffline(){
 if(offlineState==='saving')return
 try{
 if(offlineState==='ready'){await caches.delete(cacheId);updateOffline('idle');return}
 updateOffline('saving')
 await navigator.serviceWorker.register('./worker.js')
 await navigator.serviceWorker.ready
 const c=await caches.open(cacheId)
 await c.addAll(['index.html','icon.png','manifest.webmanifest','mobile.html','style.css','journey.css','edition.css','travel.css','logo.png','display.ttf','sans.ttf',...['assets','routes','screens','reader','published','delivery','journey','edition','travel','profile','app'].map(x=>x+'.js'),...Array.from({length:30},(_,i)=>i+'.webp')])
 updateOffline('ready')
 }catch(err){console.error(String(err));updateOffline('failed')}
}
window.addEventListener('load',checkOffline)
