const $=s=>document.querySelector(s), icon=s=>s.replace(/#([A-Z]\w*)/g,(_,n)=>icons[n]||_), saved=new Set(), cart=new Set()
document.body.innerHTML=icon(document.body.innerHTML)
const modal=$('dialog'), input=$('input'), pics=[3,8,15,21], covers=[0,7,18,22], shortcuts=[['Star','Most popular'],['Utensils','Food & Drink'],['Backpack','Backpacking'],['Heart','Romantic']]
let slide=0, list=[0,1,2,3], heading='New itineraries'
$('nav').innerHTML=['Search','Favorites','My Itineraries','Cart','Profile'].map((n,i)=>'<button onclick="nav('+i+')">'+icons[['Search','Heart','BookOpen','ShoppingCart','UserRound'][i]]+n+'</button>').join('')
$('.tags').innerHTML=shortcuts.map(([i,n],k)=>'<button onclick="filterBy('+k+')">'+icons[i]+n+'</button>').join('')
function change(step){slide=(slide+step+4)%4;document.querySelectorAll('.photo img').forEach(i=>i.src=covers[slide]+'.webp');$('#where').innerHTML=icons.MapPin+trips[slide].destination+', '+trips[slide].country}
function render(){
 const atAll=route==='itineraries'&&heading==='All itineraries'
 const button=$('#all')
 button.innerHTML=atAll?icons.ArrowLeft+' Back to search':(route==='itineraries'?'Clear filters':'Explore all')+' '+icons.ArrowRight
 button.onclick=atAll?()=>nav(0):showAll

$('h2').textContent=heading
$('#cards').innerHTML=list.map(i=>{const t=trips[i];return '<article><button class="card" onclick="detail('+i+')"><span class="cover"><img src="'+pics[i]+'.webp" alt=""><span class="duration">'+(owned.includes(i)?'✓ In library':t.duration+' days')+'</span></span><span class="line"><span class="city">'+t.destination+'</span><span class="price">$'+t.price.toFixed(2)+'</span></span><small>'+t.country+'</small></button><button class="save '+(saved.has(i)?'on':'')+'" aria-label="Favorite '+t.destination+'" aria-pressed="'+saved.has(i)+'" onclick="favorite('+i+')">'+icons.Heart+'</button></article>'}).join('')||emptyList()
}
function favorite(i){saved.has(i)?saved.delete(i):saved.add(i);remember();if(route==='saved')paint(false);else render()}
function results(title,ids){modal.close();heading=title;list=ids;go('itineraries')}
function showAll(){input.value='';results('All itineraries',[0,1,2,3])}
function filterBy(k){input.value='';results(shortcuts[k][1],k?[0,1,2,3].filter(i=>trips[i].categories.includes(['','gastronomia','mochilao','romantico'][k])):[3,0,1,2])}
function norm(v){return v.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replaceAll('ø','o')}
$('form').onsubmit=e=>{e.preventDefault();let q=norm(input.value.trim());results(q?'Results for “'+input.value.trim()+'”':'All itineraries',[0,1,2,3].filter(i=>norm([trips[i].country,trips[i].title,trips[i].destination,trips[i].description].join(' ')).includes(q)))}
function openPanel(html){$('#panel').innerHTML=html;modal.showModal();modal.scrollTop=0}
function filters(){openPanel('<h3>Trip length</h3><p>How much time do you have?</p><button onclick="results(\'Up to 7 days\',[0])">Up to 7 days</button><button onclick="results(\'8–14 days\',[1,2])">8–14 days</button><button onclick="results(\'15+ days\',[3])">15+ days</button>')}
let scores=[]
function quiz(step,choice){if(!step)scores=[0,0,0,0];else choice.forEach(i=>scores[i]++);if(step===3)return results('Your matches',[0,1,2,3].filter(i=>scores[i]===Math.max(...scores)))
let [q,...answers]=[['Which scenery?',['Mountains',[0,2]],['Coast',[1,3]]],['What pace?',['Slow days',[1,0]],['On the move',[2,3]]],['How long?',['Up to 10 days',[0,2]],['Longer',[1,3]]]][step];openPanel('<small>Step '+(step+1)+' of 3</small><h3>'+q+'</h3>'+answers.map(([a,b])=>'<button onclick="quiz('+(step+1)+',['+b+'])">'+a+'</button>').join(''))}

saved.add(1)
function nav(i){if(!i&&route==='index'){input.focus();input.scrollIntoView({block:'center'});return}go(['index','saved','my-trips','cart','profile'][i]);if(!i)requestAnimationFrame(()=>input.focus())}
function detail(i){pick(i,owned.includes(i)?'purchased-itinerary':'itinerary')}
pages.index=()=>'';pages.saved=()=>'';pages.itineraries=()=>''
const mobile=window.self!==window.top&&location.search!=="?desktop"
$('#bar').innerHTML='<span>VAMO　 /　 LOCAL PREVIEW</span><a href="index.html#index" target="_top">Website</a><a href="mobile.html" target="_top">App</a><a href="#studio">Studio</a><a href="#catalog">All screens</a>'
function paint(reset=true){
const home=route==='index', browse=route==='saved'||route==='itineraries'
document.body.classList.toggle('inner',!home)
$('#results').hidden=!home&&!browse
$('#page').innerHTML=pages[route]()
if(home){list=all;heading='New itineraries';input.value=''}
if(route==='saved'){list=[...saved];heading='Favorites'}
if(route==='itineraries'&&(heading==='New itineraries'||heading==='Favorites')){list=all;heading='All itineraries'}
if(home||browse){render();$('.guide').hidden=!home}
if(home&&!mobile)$('#page').innerHTML='<div class="story"><img src="22.webp"><div>'+head('Tell your travel story','For creators')+p('Build a guide from your own photos, stops and travel notes.')+link('creators','Explore the creator program')+'</div></div>'+rows(['how-it-works','about-vamo','help','legal'])
if(!home&&!browse)$('#page').insertAdjacentHTML('afterbegin','<div class="crumb"><button onclick="back()">'+icons.ArrowLeft+' Back</button><span>Local demo</span></div>')
document.querySelectorAll('nav button').forEach((e,i)=>{e.classList.toggle('current',i===(['index','saved','my-trips','cart','profile'].includes(route)?['index','saved','my-trips','cart','profile'].indexOf(route):route==='itinerary'||route==='itineraries'?0:route.startsWith('checkout')?3:route==='purchased-itinerary'?2:4))})
polish();remember();document.title='VAMO · '+title(route)
if(reset)window.scrollTo(0,0)
}
function sync(){let r=location.hash.slice(1)||'index';if(r==='purchased-itinerary'&&!owned.includes(active))r='itinerary';route=Object.hasOwn(pages,r)?r:'catalog';modal.close();paint()}
window.onhashchange=e=>{let previous=e.oldURL.split('#')[1]||'index';if(trail.at(-1)===(location.hash.slice(1)||'index'))trail.pop();else trail.push(previous);sync()}
if(new URLSearchParams(location.search).has('cancun')){active=1;owned=[1,2];cart.clear()}
if(new URLSearchParams(location.search).has('tromso')){active=2;owned=[2,1];cart.clear()}
if(location.search==='?california')active=3
try{
 const purchases=JSON.parse(sessionStorage.getItem('demo-orders')||'[]')
 owned=[...new Set([...owned,...purchases])]
}catch{}
restoreGuest()
change(0);sync()

function auditRoutes(){return [...new Set([...Object.keys(pages),...Object.keys(routes)])].map(k=>[k,k]).concat(Object.entries(aliases))}
function auditScreen(k,width){route=k;paint();return document.title}
function tripLength(i){return trips[i].duration}
function previewDay(i,j){
 active=i;route='purchased-itinerary';if(bookKey!==active)paint()
 mine=false;day=j;section='daily';paint()
}
function testCases(){return [...Object.keys(pages),...['guide','check','photos','kit','mine','options','list','dates','expense','limit','note','photo','stop','day','task','ask','privateGuide','privateChecklist','newTask','newStop','newDay','emptyGuide','budget','dated'].map(x=>'purchased-itinerary:'+x),'index:quiz','index:quiz2','index:quiz3','index:filters','itineraries:food','itineraries:empty','saved:empty','cart:empty','my-trips:empty','new-itinerary:covers']}
function setupTest(key){
 const [k,mode]=key.split(':')
 modal.close();trail=[];route=k;active=k==='purchased-itinerary'?2:0;owned=[2];saved.clear();saved.add(1);cart.clear();cart.add(0)
 if($('#toast'))$('#toast').remove()
 if(mode==='empty'){saved.clear();cart.clear();owned=[]}
 bookKey=null;data.order=[2];heading=mode==='food'?'Food & Drink':'All itineraries';list=mode==='food'?[0]:mode==='empty'?[]:all
 paint()
 if(k==='purchased-itinerary'){
 day=1;mine=['mine','privateChecklist','privateGuide'].includes(mode);section=['guide','check','photos','kit'].includes(mode)?mode:({privateGuide:'guide',privateChecklist:'check',budget:'kit',emptyGuide:'guide'})[mode]||'daily'
 if(mode==='emptyGuide'){active=3;paint()}
 if(mode==='budget'){expenses=[{label:'Coffee',n:0,cents:150}];limitCents=200}
 if(mode==='dated')arrival='2027-01-31'
 refreshTasks();paint()
 }
 const open={covers:()=>document.querySelectorAll('#page details').forEach(el=>el.open=true),dated:dates,quiz2:()=>quiz(1,[1]),quiz3:()=>quiz(2,[1]),newTask:()=>taskEdit(-1),newStop:()=>editStop(-1),newDay:()=>editDay(true),quiz:()=>quiz(0),filters,options:toolsPanel,list:listDays,dates,expense:()=>expenseForm(),limit:setLimit,pdf:printGuide,note:()=>$('.jot').open=true,photo:()=>light(0),stop:()=>editStop(0),day:()=>editDay(false),task:()=>taskEdit(0),ask}
 if(open[mode])open[mode]()
}
