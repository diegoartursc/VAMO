let originalPlan=[]
let personal=structuredClone(originalPlan),mine=false,day=0,people=1,marks=new Set(),tasks=['Check passport validity','Confirm accommodation','Download offline maps','Pack water shoes'],files=[],memo='',stars=0
const plan=()=>mine?personal:originalPlan
const quick=(iconName,label,id)=>'<button onclick="jump(\''+id+'\')">'+icons[iconName]+label+'</button>'
function jump(id){let el=document.getElementById(id);if(el.tagName==='DETAILS')el.open=true;el.scrollIntoView({block:'start'})}
function redraw(id){refreshTasks();persistTrip();paint(false);if(id)jump(id)}
function tripDay(i){chooseDay(i)}
function hideStop(i,val){personal[day].items[i].hide=val;redraw()}
function editStop(i){let a=personal[day].items[i]||{label:'',time:'10:00',cost:0};openPanel(h('Activity')+inputBox('Stop','stopName',a.label)+inputBox('Time','stopTime',a.time,'time')+inputBox('Cost in USD','stopCost',a.cost,'number')+btn('Save','saveStop('+i+')'))}
function saveStop(i){let a=personal[day].items;if(!$('#stopName').value.trim())return flash('Name this activity');a[i<0?a.length:i]={...a[i],label:$('#stopName').value,time:$('#stopTime').value,cost:Math.max(0,Math.round(+$('#stopCost').value*100)/100)};modal.close();redraw()}
function editDay(add){openPanel(h('Day plan')+inputBox('Title','dtitle',add?'':personal[day].name)+inputBox('Description','ddesc',add?'':personal[day].desc,'area')+btn('Save','saveDay('+add+')'))}
function saveDay(add){if(!$('#dtitle').value.trim())return flash('Enter a title for this day');if(add)day=personal.push({items:[]})-1;Object.assign(personal[day],{name:$('#dtitle').value,desc:$('#ddesc').value});modal.close();tripDay(day)}
function markTask(i){marks.has(i)?marks.delete(i):marks.add(i);redraw()}
function taskEdit(i){openPanel(h('Checklist')+inputBox('Task','taskName',tasks[i]||'')+btn('Save','saveTask('+i+')')+(i>=0?btn('Remove','progressKeys.delete(tasks['+i+']);tasks.splice('+i+',1);marks=new Set([...marks].filter(x=>x!=='+i+').map(x=>x>'+i+'?x-1:x));modal.close();redraw()',true):''))}
function saveTask(i){if(!$('#taskName').value.trim())return flash('Enter a checklist item');let v=$('#taskName').value.trim();if(tasks.some((t,j)=>t===v&&i!==j))return flash('Already on your list');if(i>=0&&progressKeys.delete(tasks[i]))progressKeys.add(v);tasks[i<0?tasks.length:i]=v;modal.close();redraw()}
function attach(el){let f=el.files[0];if(f){files.push({name:f.name,url:URL.createObjectURL(f)});redraw()}}
function printGuide(){if(!currentBook.allowPdf)return flash('PDF unavailable for this guide');openPanel(h('Save as PDF')+p('Choose Save as PDF in the print window.')+btn('Original','printDays(false)')+btn('My version','printDays(true)',true))}
function printDays(v){modal.close();let doc=document.createElement('section');doc.id='printout';doc.innerHTML=head(esc(currentBook.title))+(v?personal:originalPlan).map((d,i)=>'<article>'+h('Day '+(i+1)+' · '+dateAt(i)+' '+esc(d.name))+p(esc(d.desc))+d.items.filter(x=>!x.hide).map(x=>p(esc(x.time)+' — '+esc(x.label)+' · '+esc(x.duration||''))+p(esc(x.location))+p(esc(x.tips))).join('')+'</article>').join('')+(v?p(esc(memo)):'');document.body.append(doc);window.print();doc.remove()}
const oldReader=pages['purchased-itinerary']
