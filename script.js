const $=id=>document.getElementById(id);
const key=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const ago=n=>{const d=new Date();d.setHours(12,0,0,0);d.setDate(d.getDate()-n);return d};
let habits=[],db=null,base='',ready=false,confirming='',queue=Promise.resolve();

function streak(days){
  const has=new Set(days);let i=has.has(key(ago(0)))?0:1,n=0;
  while(has.has(key(ago(i++))))n++;
  return n;
}
function el(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e}
function render(){
  const focus=document.activeElement&&document.activeElement.dataset.f;
  const items=[...habits].sort((a,b)=>a.created-b.created).map(h=>{
    const li=el('li'),top=el('div','top'),week=el('div','week'),n=streak(h.days);
    top.append(el('h2','',h.name),el('span','streak',n+(n===1?' day':' days')+' in a row'));
    for(let i=6;i>=0;i--){
      const d=ago(i),k=key(d),on=h.days.includes(k),b=el('button','day'+(i?'':' today'));
      b.type='button';b.dataset.f=h.id+k;b.setAttribute('aria-pressed',on);
      b.setAttribute('aria-label',h.name+', '+d.toDateString());
      b.append(d.toLocaleDateString('en',{weekday:'narrow'}),el('b','',d.getDate()));
      b.onclick=()=>{h.days=on?h.days.filter(x=>x!==k):[...h.days,k];put(h);render()};
      week.append(b);
    }
    const r=el('button','remove',confirming===h.id?'Tap again to delete this habit':'Delete');
    r.type='button';r.dataset.f=h.id+'x';
    r.onclick=()=>{
      if(confirming!==h.id){confirming=h.id;render();return}
      habits=habits.filter(x=>x!==h);write(()=>db.doc(base+'/'+h.id).delete());render();
    };
    li.append(top,week,r);return li;
  });
  $('list').replaceChildren(...items);
  if(focus){const f=document.querySelector('[data-f="'+focus+'"]');if(f)f.focus()}
  if(ready&&db)$('status').textContent=habits.length?'Tap a day to tick it off. Today has the dark outline.':'No habits yet. Add your first one below.';
}
function write(job){
  if(!db)return;
  queue=queue.then(job).catch(()=>{$('status').textContent='That change was not saved. Check your connection and reload the page.'});
}
function put(h){const copy={name:h.name,created:h.created,days:[...h.days]};write(()=>db.doc(base+'/'+h.id).set(copy))}
$('form').onsubmit=e=>{
  e.preventDefault();const name=$('name').value.trim();if(!name||!ready)return;
  const h={id:'h'+Date.now().toString(36),name,created:Date.now(),days:[]};
  habits.push(h);put(h);$('name').value='';render();
};
// Without claude.ai, keep habits in this browser.
function unsaved(){
  ready=true;$('add').disabled=false;
  try{habits=JSON.parse(localStorage.getItem('habits'))||[]}catch(e){}
  const store=()=>{try{localStorage.setItem('habits',JSON.stringify(habits))}catch(e){$('status').textContent='This browser is blocking saves.'}};
  base='local';db={doc:()=>({set:async()=>store(),delete:async()=>store()})};
  render();
}
(async()=>{
  try{
    const use=window.claude&&window.claude.use;
    const [d,user]=use?await Promise.all([window.claude.use('db'),window.claude.use('user')]):[null,null];
    const id=user&&await user.id();
    if(!d||!id)return unsaved();
    db=d;base='data/users/'+id;
    db.collection(base).onSnapshot(snap=>{
      habits=snap.docs.map(x=>{const v=x.data();return{id:x.id,name:String(v.name),created:v.created,days:[...(v.days||[])]}});
      ready=true;$('add').disabled=false;render();
    },()=>{$('status').textContent='Your habits could not be loaded. Reload the page to try again.'});
  }catch(e){unsaved()}
})();
