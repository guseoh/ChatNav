const ChatNavTravel=(()=>{
 function logical(el,reverse){
   const max=Math.max(0,el.scrollHeight-el.clientHeight);
   return {max,y:Math.max(0,Math.min(max,reverse?max+el.scrollTop:el.scrollTop))};
 }
 function combine(rows,newRows,direction){
   return ChatNavAdapter.merge(rows,newRows,direction);
 }
 async function walk({el,reverse,read,stop,wait,dir,hit,edge=false,limit=800}){
   let stable=0;
   for(let i=0;i<limit&&!stop();i++){
     read(dir);
     if(hit())return 'found';
     const {max,y}=logical(el,reverse);
     const target=dir<0?0:max;
     if(Math.abs(y-target)<2){
       if(++stable>=6)return 'edge';
       await wait(180);continue;
     }
     stable=0;
     const next=edge?target:y+dir*Math.min(Math.abs(target-y),Math.max(100,el.clientHeight*.76));
     el.scrollTo({top:reverse?next-max:next,behavior:'instant'});
     await wait(edge?180:80);
   }
   return 'stopped';
 }
 return {logical,combine,walk};
})();
if(typeof module!=='undefined')module.exports=ChatNavTravel;
