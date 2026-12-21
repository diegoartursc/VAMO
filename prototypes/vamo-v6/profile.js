function startGuest(){
 const n=$('#display').value.trim()
 if(!n)return flash('Enter a display name')
 sessionStorage.setItem('demo-profile',JSON.stringify({name:n,id:crypto.randomUUID(),owned:[],saved:[],cart:[]}))
 window.removeEventListener('pagehide',remember);location.replace(location.pathname+'?guest='+Date.now()+'#profile')
}
function remember(){
 if(!guest)return
 sessionStorage.setItem('demo-profile',JSON.stringify({name:userName,id:guest.id,owned,saved:[...saved],cart:[...cart],creator:data.creator,order:data.order}))
}
function restoreGuest(){
 if(!guest)return
 owned=guest.owned;userName=guest.name;data.creator=guest.creator;data.order=guest.order
 saved.clear();cart.clear()
 guest.saved.forEach(i=>saved.add(i));guest.cart.forEach(i=>cart.add(i))
}
const guest=location.search==='?qa'?null:JSON.parse(sessionStorage.getItem('demo-profile')||'null')
window.addEventListener('pagehide',remember)
