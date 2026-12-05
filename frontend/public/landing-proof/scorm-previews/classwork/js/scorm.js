(function(w){
  let api=null, initialized=false;
  function find(win){
    let tries=0;
    while(win && tries<500){
      try{ if(win.API) return win.API; }catch(e){}
      try{ if(win.parent===win) break; win=win.parent; }catch(e){ break; }
      tries++;
    }
    return null;
  }
  function init(){
    api=find(w) || find(w.opener);
    if(api){
      try{
        initialized=api.LMSInitialize("")==="true";
        if(initialized){
          const status=api.LMSGetValue("cmi.core.lesson_status");
          if(!status || status==="not attempted") api.LMSSetValue("cmi.core.lesson_status","incomplete");
          api.LMSCommit("");
        }
      }catch(e){ initialized=false; }
    }
    return initialized;
  }
  function get(k){ if(!initialized) return ""; try{return api.LMSGetValue(k)||"";}catch(e){return "";} }
  function set(k,v){ if(!initialized) return false; try{return api.LMSSetValue(k,String(v))==="true";}catch(e){return false;} }
  function commit(){ if(!initialized) return false; try{return api.LMSCommit("")==="true";}catch(e){return false;} }
  function finish(){ if(!initialized) return; try{commit();api.LMSFinish("");initialized=false;}catch(e){} }
  w.SCORM={init,get,set,commit,finish,isActive:()=>initialized};
})(window);
