import {
  createRuntimeLaunch,
  getRuntimeDownload,
  getObjectPreviewDescriptor,
  getRuntimePreview,
  getRuntimeThumbnail,
  loadRuntimeAsset,
} from '../services/studioResourceRuntime.service.js';
import { handleServiceError } from '../utils/errors.js';
import { studioCdnOrigins } from '../utils/studioCdnOrigins.js';
import { createHash } from 'node:crypto';

const respond = (action) => async (req, res) => {
  try {
    // Signed URLs are short-lived credentials and must never be reused from a
    // browser, proxy or service-worker cache after their expiry.
    res.setHeader('Cache-Control', 'private, no-store, max-age=0');
    res.setHeader('Pragma', 'no-cache');
    return res.json({ data: await action(req) });
  } catch (error) {
    return handleServiceError(res, error, 'Studio runtime request failed');
  }
};

export const launchResourceVersion = respond((req) => createRuntimeLaunch({
  versionId: req.params.versionId,
  user: req.user,
}));

export const downloadResourceVersion = respond((req) => getRuntimeDownload({
  versionId: req.params.versionId,
  user: req.user,
}));

export const previewResourceVersion = respond((req) => getRuntimePreview({
  versionId: req.params.versionId,
  user: req.user,
}));

export const thumbnailResourceVersion = respond((req) => getRuntimeThumbnail({
  versionId: req.params.versionId,
  user: req.user,
}));

export const previewObjectResourceVersion = respond((req) => getObjectPreviewDescriptor({
  versionId: req.params.versionId,
  user: req.user,
}));

const frameAncestors = () => {
  const configured = String(process.env.STUDIO_RUNTIME_FRAME_ANCESTORS || process.env.CORS_ORIGIN || '')
    .split(',')
    .map((value) => value.trim())
    .filter((value) => /^https?:\/\//i.test(value));
  const development = process.env.NODE_ENV === 'production'
    ? []
    : ['http://localhost:5100', 'http://localhost:5173'];
  return ["'self'", ...new Set([...configured, ...development])].join(' ');
};

// Runtime packages intentionally keep an opaque sandbox origin so uploaded HTML
// cannot read LMS cookies or authentication tokens. Some educational simulations
// still probe localStorage during startup, which throws in an opaque origin. This
// small in-memory Storage implementation preserves that common browser contract
// without weakening the iframe with allow-same-origin.
const runtimeStorageBootstrap = `<script data-spectropy-runtime-storage>(function(){
  function memoryStorage(){
    var values=Object.create(null);
    return {
      get length(){return Object.keys(values).length},
      key:function(index){var keys=Object.keys(values);return index>=0&&index<keys.length?keys[index]:null},
      getItem:function(key){key=String(key);return Object.prototype.hasOwnProperty.call(values,key)?values[key]:null},
      setItem:function(key,value){values[String(key)]=String(value)},
      removeItem:function(key){delete values[String(key)]},
      clear:function(){values=Object.create(null)}
    };
  }
  ['localStorage','sessionStorage'].forEach(function(name){
    try{
      var nativeStorage=window[name],probe='__spectropy_storage_probe__';
      nativeStorage.setItem(probe,'1');nativeStorage.removeItem(probe);return;
    }catch(error){}
    try{Object.defineProperty(window,name,{configurable:true,enumerable:true,value:memoryStorage()})}catch(error){}
  });
})();</script>`;

const scormApiBootstrap = (runtime) => {
  if (!runtime || !['1.2', '2004'].includes(runtime.edition)) return '';
  const config = JSON.stringify(runtime).replaceAll('<', '\\u003c');
  return `<script data-spectropy-scorm-api>(function(){
    var config=${config},values=Object.assign({},config.initialData||{}),initialized=false,lastError='0';
    function fail(code,value){lastError=code;return value===undefined?'false':value}
    function initialize(){if(initialized)return fail('103');initialized=true;lastError='0';return 'true'}
    function getValue(name){if(!initialized)return fail('123','');lastError='0';return values[name]||''}
    function setValue(name,value){if(!initialized)return fail('132');values[String(name)]=String(value);lastError='0';return 'true'}
    function commit(event){if(!initialized)return fail('142');parent.postMessage({source:'spectropy-scorm',type:'STUDIO_SCORM_COMMIT',attemptId:config.attemptId,scoIdentifier:config.scoIdentifier,data:Object.assign({},values),event:event||'commit'},'*');lastError='0';return 'true'}
    function finish(event){if(!initialized)return fail('301');commit(event);initialized=false;return 'true'}
    function errorString(code){return code==='0'?'No error':'SCORM runtime error'}
    if(config.edition==='1.2')window.API={LMSInitialize:function(){return initialize()},LMSGetValue:getValue,LMSSetValue:setValue,LMSCommit:function(){return commit('commit')},LMSFinish:function(){return finish(values['cmi.core.exit']==='suspend'?'suspend':'terminate')},LMSGetLastError:function(){return lastError},LMSGetErrorString:errorString,LMSGetDiagnostic:errorString};
    else window.API_1484_11={Initialize:function(){return initialize()},GetValue:getValue,SetValue:setValue,Commit:function(){return commit('commit')},Terminate:function(){return finish(values['cmi.exit']==='suspend'?'suspend':'terminate')},GetLastError:function(){return lastError},GetErrorString:errorString,GetDiagnostic:errorString};
  })();</script>`;
};

const prependRuntimeBootstrap = (html, scormRuntime) => {
  const bootstrap = `${runtimeStorageBootstrap}${scormApiBootstrap(scormRuntime)}`;
  if (/<head(?:\s[^>]*)?>/i.test(html)) {
    return html.replace(/<head(?:\s[^>]*)?>/i, (head) => `${head}${bootstrap}`);
  }
  if (/<html(?:\s[^>]*)?>/i.test(html)) {
    return html.replace(/<html(?:\s[^>]*)?>/i, (root) => `${root}<head>${bootstrap}</head>`);
  }
  return `${bootstrap}${html}`;
};

const injectBeforeFinalClosingTag = (html, tagName, content) => {
  const closingTag = `</${tagName}>`;
  const index = html.toLowerCase().lastIndexOf(closingTag);
  if (index < 0) return null;
  return `${html.slice(0, index)}${content}${html.slice(index)}`;
};

export const serveRuntimeAsset = async (req, res) => {
  // A sandboxed iframe has an opaque origin. Apply these headers before token
  // validation so error responses are visible instead of being replaced by
  // ERR_BLOCKED_BY_RESPONSE.NotSameOrigin in browser developer tools.
  res.removeHeader('X-Frame-Options');
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  // These tokenized URLs address immutable versioned files. Cache privately
  // for less than the token lifetime so repeated navigation does not fetch the
  // same package assets from storage again.
  const configuredTokenSeconds = Number(process.env.STUDIO_RUNTIME_TOKEN_SECONDS || 300);
  const runtimeCacheSeconds = Math.max(0, Math.min(
    240,
    (Number.isFinite(configuredTokenSeconds) ? configuredTokenSeconds : 300) - 30,
  ));
  res.setHeader('Cache-Control', `private, max-age=${runtimeCacheSeconds}, immutable`);
  res.setHeader('Referrer-Policy', 'no-referrer');
  if (req.headers?.origin === 'null') res.setHeader('Access-Control-Allow-Origin', 'null');
  try {
    const asset = await loadRuntimeAsset({
      launchToken: req.params.launchToken,
      requestedPath: req.params[0],
    });
    const cdnSources = studioCdnOrigins().join(' ');
    // Protect the signed launch document from arbitrary framing. Internal
    // package documents may be framed by the sandboxed launch document, whose
    // browser origin is intentionally opaque and therefore cannot match a
    // frame-ancestors source expression.
    const frameAncestorsDirective = asset.isEntryPoint
      ? `; frame-ancestors ${frameAncestors()}`
      : '';
    res.setHeader(
      'Content-Security-Policy',
      `sandbox allow-scripts allow-popups allow-top-navigation-by-user-activation allow-pointer-lock allow-forms allow-modals allow-downloads allow-presentation; ` +
      `default-src 'none'; script-src 'self' 'unsafe-inline' 'unsafe-eval' ${cdnSources}; ` +
      `style-src 'self' 'unsafe-inline' ${cdnSources}; img-src 'self' data: blob: ${cdnSources}; ` +
      `media-src 'self' data: blob: ${cdnSources}; font-src 'self' data: ${cdnSources}; ` +
      `connect-src 'self' ${cdnSources}; frame-src 'self' ${cdnSources}; ` +
      `worker-src 'self' blob: ${cdnSources}; object-src 'none'; ` +
      `base-uri 'none'; form-action 'none'${frameAncestorsDirective}`
    );
    const bridge = `<script data-spectropy-runtime-bridge>(function(){
      var parentWindow=window.parent,dispatching=false;
      function send(type,payload){try{parentWindow.postMessage(Object.assign({source:'spectropy-runtime',type:type},payload||{}),'*')}catch(e){}}
      function unavailable(node){
        if(!node)return true;
        var style;
        try{style=window.getComputedStyle(node)}catch(e){}
        return !!(node.disabled||node.getAttribute('aria-disabled')==='true'||node.hidden||(style&&(style.display==='none'||style.visibility==='hidden')));
      }
      function controls(direction){
        var selector=direction==='next'
          ? '[data-action="next"],[data-spectropy-action="next"],#nextBtn,#next,#bnx,.next-btn,.btn-next,button[aria-label*="Next" i],button[title*="Next" i]'
          : '[data-action="previous"],[data-action="prev"],[data-spectropy-action="previous"],#previousBtn,#prevBtn,#previous,#prev,#bpr,.previous-btn,.prev-btn,.btn-prev,button[aria-label*="Previous" i],button[aria-label*="Back" i],button[title*="Previous" i]';
        return Array.prototype.slice.call(document.querySelectorAll(selector));
      }
      function globalNumber(name){
        try{var value=(0,eval)(name);return typeof value==='number'&&isFinite(value)?value:null}catch(e){return null}
      }
      function navigationPosition(){
        var pairs=[['step','MAX',false],['step','maxs',false],['currentStep','maxStep',false],['stepIndex','maxStep',false],['currentIndex','lastIndex',false],['step','totalSteps',true],['currentStep','totalSteps',true],['stepIndex','totalSteps',true]];
        for(var i=0;i<pairs.length;i++){
          var current=globalNumber(pairs[i][0]),maximum=globalNumber(pairs[i][1]);
          if(current!==null&&maximum!==null)return {current:current,maximum:pairs[i][2]?maximum-1:maximum};
        }
        return null;
      }
      function runtimeState(){
        var next=controls('next'),previous=controls('previous');
        var position=navigationPosition();
        return {
          canNext:position?position.current<position.maximum:next.length?next.some(function(node){return !unavailable(node)}):null,
          canPrevious:position?position.current>0:previous.length?previous.some(function(node){return !unavailable(node)}):null
        };
      }
      function runtimeSignature(){
        var value='';
        try{value=document.body?document.body.innerHTML:''}catch(e){}
        try{value+=Array.prototype.map.call(document.querySelectorAll('input,textarea,select'),function(node){return String(node.value)+'|'+String(node.checked)+'|'+String(node.selectedIndex)}).join(';')}catch(e){}
        try{value+=Array.prototype.map.call(document.querySelectorAll('video,audio'),function(node){return String(node.currentTime)+'|'+String(node.paused)}).join(';')}catch(e){}
        try{value+=Array.prototype.map.call(document.querySelectorAll('canvas'),function(node){try{return node.toDataURL()}catch(e){return node.width+'x'+node.height}}).join(';')}catch(e){}
        var hash=2166136261;
        for(var i=0;i<value.length;i++){hash^=value.charCodeAt(i);hash=Math.imul(hash,16777619)}
        return String(hash>>>0)+':'+value.length;
      }
      function sendState(type){var state=runtimeState();send(type||'STUDIO_RUNTIME_STATE',state);return state;}
      var stateTimer=0;
      function scheduleState(){clearTimeout(stateTimer);stateTimer=setTimeout(function(){sendState()},40);}
      function clickControl(direction){
        var candidate=controls(direction).find(function(node){return !unavailable(node)});
        if(!candidate)return false;
        candidate.click();
        return true;
      }
      function seek(position){
        var selector=position==='end'
          ? '[data-action="last"],[data-spectropy-action="last"],#lastBtn,.last-btn,button[aria-label*="Last" i]'
          : '[data-action="first"],[data-spectropy-action="first"],#firstBtn,.first-btn,button[aria-label*="First" i]';
        var direct=document.querySelector(selector);
        window.dispatchEvent(new CustomEvent('spectropy:seek',{detail:{position:position}}));
        window.dispatchEvent(new CustomEvent(position==='end'?'spectropy:seek-end':'spectropy:seek-start'));
        if(direct&&!unavailable(direct)){direct.click();scheduleState();setTimeout(function(){send('STUDIO_RUNTIME_SEEKED',{position:position})},50);return;}
        var direction=position==='end'?'next':'previous',attempts=0;
        function pump(){
          var state=runtimeState(),canMove=direction==='next'?state.canNext:state.canPrevious;
          if(canMove===false||attempts++>=250){sendState();send('STUDIO_RUNTIME_SEEKED',{position:position});return;}
          var beforeSignature=runtimeSignature();
          if(!clickControl(direction)){
            dispatching=true;
            document.dispatchEvent(new KeyboardEvent('keydown',{key:position==='end'?'End':'Home',code:position==='end'?'End':'Home',bubbles:true,cancelable:true}));
            dispatching=false;
            sendState();send('STUDIO_RUNTIME_SEEKED',{position:position});return;
          }
          setTimeout(function(){
            if(runtimeSignature()===beforeSignature){sendState();send('STUDIO_RUNTIME_SEEKED',{position:position});return;}
            pump();
          },40);
        }
        pump();
      }
      window.addEventListener('pointerdown',function(){send('STUDIO_RUNTIME_FOCUS')},true);
      window.addEventListener('focusin',function(){send('STUDIO_RUNTIME_FOCUS')},true);
      window.addEventListener('mousedown',function(event){
        if(event.button!==3&&event.button!==4)return;
        event.preventDefault();event.stopImmediatePropagation();
        send('STUDIO_CLICKER_INPUT',{key:event.button===4?'BrowserForward':'BrowserBack',code:''});
      },true);
      window.addEventListener('keydown',function(event){
        if(dispatching)return;
        var key=event.key;
        if(key==='Escape'){event.preventDefault();event.stopImmediatePropagation();send('STUDIO_RUNTIME_BLUR');return;}
        if(['ArrowRight','ArrowDown','ArrowLeft','ArrowUp','PageDown','PageUp',' ','Enter','Backspace','BrowserForward','BrowserBack','MediaTrackNext','MediaTrackPrevious'].indexOf(key)<0&&event.code!=='NumpadEnter')return;
        event.preventDefault();event.stopImmediatePropagation();
        send('STUDIO_CLICKER_INPUT',{key:key,code:event.code,shiftKey:event.shiftKey});
      },true);
      var pointerFrame=0,lastPointer=null;
      window.addEventListener('pointermove',function(event){
        lastPointer={x:Math.max(0,Math.min(1,event.clientX/Math.max(1,window.innerWidth))),y:Math.max(0,Math.min(1,event.clientY/Math.max(1,window.innerHeight)))};
        if(pointerFrame)return;
        pointerFrame=requestAnimationFrame(function(){pointerFrame=0;send('STUDIO_RUNTIME_POINTER',{point:lastPointer})});
      },true);
      window.addEventListener('pointerleave',function(){send('STUDIO_RUNTIME_POINTER',{point:null})},true);
      document.addEventListener('click',scheduleState,true);
      window.addEventListener('animationend',scheduleState,true);
      window.addEventListener('transitionend',scheduleState,true);
      try{new MutationObserver(scheduleState).observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['disabled','aria-disabled','hidden','class','style']})}catch(e){}
      window.addEventListener('message',function(event){
        var data=event.data||{};
        if(data.source!=='spectropy-player')return;
        if(data.type==='STUDIO_RUNTIME_PROBE'){
          send('STUDIO_RUNTIME_READY',Object.assign({capabilities:['clicker-forwarding','runtime-command','runtime-state','runtime-seek','sandbox-storage-fallback']},runtimeState()));
          return;
        }
        if(data.type==='STUDIO_RUNTIME_VISIBILITY'){
          var active=data.active!==false;
          document.documentElement.style.animationPlayState=active?'running':'paused';
          Array.prototype.forEach.call(document.getAnimations?document.getAnimations():[],function(animation){try{active?animation.play():animation.pause()}catch(e){}});
          Array.prototype.forEach.call(document.querySelectorAll('video,audio'),function(media){try{if(!active)media.pause()}catch(e){}});
          window.dispatchEvent(new CustomEvent(active?'spectropy:activate':'spectropy:deactivate'));
          return;
        }
        if(data.type==='STUDIO_RUNTIME_SEEK'){seek(data.position==='end'?'end':'start');return;}
        if(data.type!=='STUDIO_RUNTIME_COMMAND')return;
        var direction=data.direction==='previous'?'previous':'next';
        var before=runtimeState(),canMove=direction==='next'?before.canNext:before.canPrevious;
        if(canMove===false){send('STUDIO_RUNTIME_BOUNDARY',{direction:direction});return;}
        var beforeSignature=runtimeSignature();
        dispatching=true;
        window.dispatchEvent(new CustomEvent('spectropy:'+direction,{detail:data}));
        document.dispatchEvent(new KeyboardEvent('keydown',{key:direction==='next'?'ArrowRight':'ArrowLeft',code:direction==='next'?'ArrowRight':'ArrowLeft',bubbles:true,cancelable:true}));
        dispatching=false;
        setTimeout(function(){
          if(runtimeSignature()===beforeSignature){send('STUDIO_RUNTIME_BOUNDARY',{direction:direction});return;}
          var after=sendState();
          if(direction==='next'&&after.canNext===false)send('STUDIO_RUNTIME_COMPLETE',after);
        },120);
      });
      window.addEventListener('spectropy:statechange',scheduleState);
      window.addEventListener('spectropy:complete',function(){var state=runtimeState();state.canNext=false;send('STUDIO_RUNTIME_COMPLETE',state)});
      window.addEventListener('spectropy:boundary',function(event){send('STUDIO_RUNTIME_BOUNDARY',{direction:event.detail&&event.detail.direction==='previous'?'previous':'next'})});
      var readyState=runtimeState();
      send('STUDIO_RUNTIME_READY',Object.assign({capabilities:['clicker-forwarding','runtime-command','runtime-state','runtime-seek','sandbox-storage-fallback']},readyState));
    })();</script>`;
    const html = /^text\/html\b/i.test(asset.mimeType);
    const htmlText = html ? asset.buffer.toString('utf8') : '';
    const bootstrappedHtml = html ? prependRuntimeBootstrap(
      htmlText,
      asset.scormRuntime,
    ) : '';
    // Search from the end of the document. Export-capable simulations commonly
    // contain strings such as "</body></html>" inside their JavaScript source;
    // replacing the first match would inject a real script tag into that string
    // and prematurely terminate the surrounding script element.
    const bridgedHtml = !html ? ''
      : injectBeforeFinalClosingTag(bootstrappedHtml, 'body', bridge)
        ?? injectBeforeFinalClosingTag(bootstrappedHtml, 'html', bridge)
        ?? `${bootstrappedHtml}${bridge}`;
    const responseBuffer = html ? Buffer.from(bridgedHtml) : asset.buffer;
    res.setHeader('Content-Type', asset.mimeType);
    res.setHeader('Content-Length', String(responseBuffer.length));
    res.setHeader('Content-Disposition', 'inline');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('ETag', `"${createHash('sha256').update(responseBuffer).digest('hex')}"`);
    return res.status(200).send(responseBuffer);
  } catch (error) {
    return handleServiceError(res, error, 'Unable to serve Studio runtime asset');
  }
};
