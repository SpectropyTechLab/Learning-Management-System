import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtempSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const input = process.argv[2];
if (!input) { console.error('Usage: node scripts/check-simulation-conformance.mjs <simulation.html>'); process.exit(2); }
const html = readFileSync(input);
const browserPath = process.env.SPECTROPY_TEST_BROWSER || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const temp = mkdtempSync(path.join(tmpdir(), 'spectropy-browser-check-'));
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const server = createServer((req, res) => {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.end(req.url?.startsWith('/simulation.html') ? html : '<!doctype html><title>Spectropy conformance check</title><iframe id="simulation" src="/simulation.html" sandbox="allow-scripts" width="1000" height="700"></iframe>');
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;
const browser = spawn(browserPath, ['--headless', '--no-sandbox', '--disable-gpu', '--no-first-run', '--disable-background-networking', `--user-data-dir=${temp}`, '--remote-debugging-port=0', `http://127.0.0.1:${port}/`], { stdio: 'ignore', windowsHide: true });

async function openCdp() {
  const portFile = path.join(temp, 'DevToolsActivePort');
  for (let i = 0; i < 100 && !existsSync(portFile); i++) await sleep(100);
  if (!existsSync(portFile)) throw Error('Browser debugging endpoint did not start');
  const debugPort = Number(readFileSync(portFile, 'utf8').split(/\r?\n/)[0]);
  for (let i = 0; i < 50; i++) {
    try {
      const targets = await (await fetch(`http://127.0.0.1:${debugPort}/json`)).json();
      const page = targets.find((target) => target.type === 'page' && target.url?.startsWith(`http://127.0.0.1:${port}/`));
      if (page) return new WebSocket(page.webSocketDebuggerUrl);
    } catch { /* Page target is still starting. */ }
    await sleep(100);
  }
  throw Error('Browser page target did not start');
}

const expression = `new Promise((resolve) => {
  const frame=document.querySelector('#simulation'), pending=new Map(), trace=[];
  let ready=null, sequence=0, done=false;
  const finish=(ok,reason)=>{if(!done){done=true;resolve({ok,reason,trace})}};
  const valid=s=>s && Number.isInteger(s.currentStep) && Number.isInteger(s.totalSteps) && s.currentStep>=0 && s.currentStep<=s.totalSteps && typeof s.canNext==='boolean' && typeof s.canPrevious==='boolean' && typeof s.completed==='boolean';
  window.addEventListener('message',event=>{
    if(event.source!==frame.contentWindow)return;
    const m=event.data;
    if(m?.protocol!=='spectropy.simulation'||m.version!==1)return;
    if(m.type==='READY'){ready=m;return}
    const callback=pending.get(m.commandId);
    if(callback&&(m.type==='ACK'||m.type==='ERROR')){pending.delete(m.commandId);callback(m)}
  });
  frame.src='/simulation.html?conformance='+Date.now();
  const delay=ms=>new Promise(r=>setTimeout(r,ms));
  async function command(direction){
    const commandId='conformance-'+(++sequence);
    const result=new Promise(r=>{pending.set(commandId,r);setTimeout(()=>{if(pending.delete(commandId))r({type:'TIMEOUT'})},2000)});
    frame.contentWindow.postMessage({source:'spectropy-player',protocol:'spectropy.simulation',version:1,type:'COMMAND',commandId,direction},'*');
    const m=await result;trace.push({direction,type:m.type,state:m.state});
    if(m.type!=='ACK'||!valid(m.state))throw Error(direction+' lacked a valid ACK and state');
    return m.state;
  }
  (async()=>{
    for(let i=0;i<50&&!ready;i++)await delay(100);
    if(!ready||!valid(ready.state))throw Error('No valid READY state');
    if(!['next','previous','end','state','acknowledged-commands'].every(c=>ready.capabilities?.includes(c)))throw Error('Missing capabilities');
    let s=ready.state;trace.push({direction:'ready',state:s});
    if(s.currentStep!==0||s.canPrevious)throw Error('Start boundary invalid');
    const limit=s.totalSteps;if(limit<1||limit>100)throw Error('Invalid step count');
    for(let i=0;i<limit;i++){s=await command('next');if(s.currentStep!==i+1)throw Error('Next skipped or stalled')}
    if(s.canNext||!s.completed)throw Error('End boundary invalid');
    s=await command('previous');if(s.currentStep!==limit-1)throw Error('Previous skipped or stalled');
    s=await command('end');if(s.currentStep!==limit||s.canNext)throw Error('End restoration failed');
    for(let i=limit;i>0;i--){s=await command('previous');if(s.currentStep!==i-1)throw Error('Previous skipped or stalled')}
    if(s.canPrevious)throw Error('Start boundary invalid after reversal');
    finish(true,'Step commands, both boundaries, and end restoration passed');
  })().catch(e=>finish(false,e.message));
})`;

let socket;
try {
  socket = await openCdp();
  await new Promise((resolve, reject) => { socket.addEventListener('open', resolve, { once: true }); socket.addEventListener('error', reject, { once: true }); });
  await sleep(500);
  const response = new Promise((resolve, reject) => {
    socket.addEventListener('message', (event) => {
      const message = JSON.parse(event.data);
      if (message.id !== 1) return;
      if (message.error) reject(Error(message.error.message));
      else resolve(message.result);
    });
    setTimeout(() => reject(Error('Conformance run exceeded 30 seconds')), 30000);
  });
  socket.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } }));
  const result = await response;
  if (result.exceptionDetails) throw Error(result.exceptionDetails.text);
  console.log(JSON.stringify(result.result.value, null, 2));
  if (!result.result.value?.ok) process.exitCode = 1;
} finally {
  socket?.close(); browser.kill(); server.close();
  rmSync(temp, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}
