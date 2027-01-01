(function(){
 const list=document.querySelector('.tools-list');
 if(!list)return;
 for(const [path,label] of [["/workspace/","Research Workspace"],["/statistics/","Statistical Analysis Studio"],["/gaps/","Research Gap Finder"],["/questionnaire/","Questionnaire Designer"],["/journals/","Journal Finder"]]){
  if(list.querySelector('a[href="'+path+'"]'))continue;
  const a=document.createElement('a');a.href=path;a.textContent=label;
  if(location.pathname===path)a.setAttribute('aria-current','page');
  list.append(a);
 }
})();
(function(){
 const menu=document.querySelector('.tools-menu');
 if(!menu)return;
 document.addEventListener('click',event=>{
  if(!menu.contains(event.target))menu.open=false;
 });
 document.addEventListener('focusin',event=>{
  if(!menu.contains(event.target))menu.open=false;
 });
 document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&menu.open){
   menu.open=false;
   menu.querySelector('summary').focus();
  }
 });
 menu.addEventListener('wheel',event=>event.stopPropagation());
})();
