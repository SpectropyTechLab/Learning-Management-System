const bridge = `<script data-spectropy-local-navigation>(function(){
  var dispatching=false,unknownDirection='',unknownCount=0,unknownAt=0;
  function send(type,payload){try{parent.postMessage(Object.assign({source:'spectropy-runtime',type:type},payload||{}),'*')}catch(error){}}
  function disabled(node){return !!(node&&(node.disabled||node.getAttribute('aria-disabled')==='true'||node.hidden));}
  function controls(direction){
    var selector=direction==='next'
      ? '[data-action="next"],[data-spectropy-action="next"],#nextBtn,.next-btn,button[aria-label*="Next" i]'
      : '[data-action="previous"],[data-action="prev"],[data-spectropy-action="previous"],#previousBtn,#prevBtn,.previous-btn,.prev-btn,button[aria-label*="Previous" i],button[aria-label*="Back" i]';
    return Array.prototype.slice.call(document.querySelectorAll(selector));
  }
  function stepState(){
    var explicit=document.querySelector('[data-step-current][data-step-total],[data-current-step][data-total-steps]');
    var current=explicit?Number(explicit.getAttribute('data-step-current')||explicit.getAttribute('data-current-step')):NaN,total=explicit?Number(explicit.getAttribute('data-step-total')||explicit.getAttribute('data-total-steps')):NaN;
    if(!(current>=1&&total>=current)){
      var labels=Array.prototype.slice.call(document.querySelectorAll('#stepLbl,#stepLabel,#step-label,[data-step-label],[aria-label*="step" i],[aria-label*="phase" i],[role="progressbar"]'));
      if(document.body)labels.push(document.body);
      for(var index=0;index<labels.length;index+=1){var node=labels[index];if(!node)continue;var now=Number(node.getAttribute&&node.getAttribute('aria-valuenow')),max=Number(node.getAttribute&&node.getAttribute('aria-valuemax'));if(now>=1&&max>=now){current=now;total=max;break;}var match=String(node.textContent||node.getAttribute&&node.getAttribute('aria-label')||'').match(/(?:step|phase)\s*(\d+)\s*(?:of|\/)\s*(\d+)/i);if(match){current=Number(match[1]);total=Number(match[2]);break;}}
    }
    return current>=1&&total>=current?{canNext:current<total,canPrevious:current>1}:null;
  }
  function state(){
    var steps=stepState();if(steps)return steps;
    var next=controls('next'),previous=controls('previous');
    return {canNext:next.length?next.some(function(node){return !disabled(node)}):null,canPrevious:previous.length?previous.some(function(node){return !disabled(node)}):null};
  }
  function publish(type,extra){send(type,Object.assign(state(),extra||{}));}
  window.addEventListener('keydown',function(event){
    if(dispatching)return;
    if(['ArrowRight','ArrowDown','ArrowLeft','ArrowUp','PageDown','PageUp',' ','Enter','Backspace','BrowserForward','BrowserBack','MediaTrackNext','MediaTrackPrevious'].indexOf(event.key)<0&&event.code!=='NumpadEnter')return;
    event.preventDefault();event.stopImmediatePropagation();
    send('STUDIO_CLICKER_INPUT',{key:event.key,code:event.code});
  },true);
  window.addEventListener('message',function(event){
    var data=event.data||{};
    if(data.source==='spectropy-player'&&data.type==='STUDIO_RUNTIME_SEEK'){
      var position=data.position==='start'?'start':'end';
      window.dispatchEvent(new CustomEvent('spectropy:seek-'+position,{detail:data}));
      var explicit=document.querySelector('[data-action="'+(position==='start'?'first':'last')+'"],[data-spectropy-action="'+(position==='start'?'first':'last')+'"]');
      if(explicit&&!disabled(explicit))explicit.click();
      setTimeout(function(){publish('STUDIO_RUNTIME_STATE');},80);
      return;
    }
    if(data.source!=='spectropy-player'||data.type!=='STUDIO_RUNTIME_COMMAND')return;
    var direction=data.direction==='previous'?'previous':'next',before=state(),canMove=direction==='next'?before.canNext:before.canPrevious;
    if(canMove===false){send('STUDIO_RUNTIME_BOUNDARY',{direction:direction});return;}
    var candidates=controls(direction).filter(function(node){return !disabled(node)});
    dispatching=true;
    window.dispatchEvent(new CustomEvent('spectropy:'+direction,{detail:data}));
    if(candidates[0])candidates[0].click();
    else document.dispatchEvent(new KeyboardEvent('keydown',{key:direction==='next'?'ArrowRight':'ArrowLeft',code:direction==='next'?'ArrowRight':'ArrowLeft',bubbles:true,cancelable:true}));
    dispatching=false;
    setTimeout(function(){
      var after=state();publish('STUDIO_RUNTIME_STATE');
      var capability=direction==='next'?after.canNext:after.canPrevious;
      if(capability===null){var now=Date.now();unknownCount=unknownDirection===direction&&now-unknownAt<=900?unknownCount+1:1;unknownDirection=direction;unknownAt=now;if(unknownCount>=3){unknownCount=0;send('STUDIO_RUNTIME_BOUNDARY',{direction:direction,fallback:true});}}
      else{unknownCount=0;unknownDirection='';}
    },80);
  });
  window.addEventListener('spectropy:navigation-state',function(event){send('STUDIO_RUNTIME_STATE',event.detail||{});});
  window.addEventListener('spectropy:boundary',function(event){send('STUDIO_RUNTIME_BOUNDARY',{direction:event.detail&&event.detail.direction==='previous'?'previous':'next'});});
  window.addEventListener('spectropy:complete',function(){send('STUDIO_RUNTIME_COMPLETE');});
  window.addEventListener('load',function(){publish('STUDIO_RUNTIME_READY');});
})();</script>`;

export const injectStudioSimulationNavigationBridge = (html: string) => {
  if (!html || html.includes('data-spectropy-local-navigation') || html.includes('data-spectropy-runtime-bridge')) return html;
  const bodyClose = html.toLowerCase().lastIndexOf('</body>');
  if (bodyClose >= 0) return `${html.slice(0, bodyClose)}${bridge}${html.slice(bodyClose)}`;
  return `${html}${bridge}`;
};
