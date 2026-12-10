import { build } from 'esbuild';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const frontendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const examples = {
  light: {
    title: 'Reflection of light',
    steps: [
      ['Start', 'A light ray travels toward a mirror.'],
      ['Incident ray', 'The incoming ray reaches the mirror.'],
      ['Normal', 'A line at 90° to the mirror marks the normal.'],
      ['Reflected ray', 'The ray leaves the mirror.'],
      ['Result', 'The angle of incidence equals the angle of reflection.'],
    ],
  },
  force: {
    title: 'Force and motion',
    steps: [
      ['At rest', 'The cart is still.'],
      ['Push', 'A force acts on the cart.'],
      ['Motion', 'The cart starts moving.'],
    ],
  },
  circuit: {
    title: 'Simple electric circuit',
    steps: [
      ['Open switch', 'The circuit has a gap.'],
      ['Close switch', 'The switch connects the circuit.'],
      ['Current flows', 'Charge moves through the wire.'],
      ['Bulb lights', 'The bulb converts electrical energy into light.'],
    ],
  },
};
const exampleName = process.argv[2] || 'light';
const example = examples[exampleName];
if (!example) throw new Error(`Unknown example: ${exampleName}`);
const output = path.resolve(frontendRoot, `../test-assets/studio-simulation-navigation-${exampleName === 'light' ? 'demo' : exampleName}.html`);
const sdk = await build({
  entryPoints: [path.join(frontendRoot, 'src/features/teaching-studio/components/studioSimulationRuntimeSdk.ts')],
  bundle: true,
  format: 'iife',
  globalName: 'SpectropySimulationRuntime',
  platform: 'browser',
  write: false,
  minify: true,
});
const sdkSource = sdk.outputFiles[0].text.replaceAll('</script', '<\\/script');
const manifest = {
  schema: 'spectropy.simulation-package.v1', version: 1, entry_point: 'index.html',
  runtime: { protocol: 'spectropy.simulation', version: 1 },
  navigation: { mode: 'step', capabilities: ['next', 'previous', 'end', 'state', 'acknowledged-commands'], state_persistence: 'in-memory' },
};
const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Spectropy navigation test: ${example.title}</title>
<script id="spectropy-simulation-manifest" type="application/json">${JSON.stringify(manifest)}</script>
<style>
*{box-sizing:border-box}html,body{height:100%;margin:0}body{display:grid;place-items:center;background:#081528;color:#f8fafc;font-family:system-ui,sans-serif}.card{width:min(92vw,820px);padding:36px;border:1px solid #3b82f6;border-radius:24px;background:#10233e;box-shadow:0 20px 60px #0008}h1{margin:0 0 8px;font-size:clamp(28px,4vw,48px)}p{font-size:clamp(18px,2vw,26px);line-height:1.45}.stage{display:flex;align-items:center;justify-content:center;min-height:180px;border:1px solid #46648b;border-radius:16px;background:#071321;font-size:clamp(24px,4vw,44px)}.controls{display:flex;justify-content:space-between;gap:16px;margin-top:24px}button{min-width:140px;padding:14px;border:0;border-radius:12px;background:#2563eb;color:white;font-size:18px;font-weight:700;cursor:pointer}button:disabled{opacity:.4;cursor:default}.count{color:#93c5fd}
</style></head><body><main class="card"><div class="count" id="count"></div><h1>${example.title}</h1><p id="message"></p><div class="stage" id="stage"></div><div class="controls"><button id="previous" type="button">Previous step</button><button id="next" type="button">Next step</button></div></main>
<script>${sdkSource}</script><script>
const steps=${JSON.stringify(example.steps)};
let step=0;
const state=()=>({currentStep:step,totalSteps:steps.length-1,canNext:step<steps.length-1,canPrevious:step>0,completed:step===steps.length-1});
function render(){document.querySelector('#count').textContent='Step '+(step+1)+' of '+steps.length;document.querySelector('#stage').textContent=steps[step][0];document.querySelector('#message').textContent=steps[step][1];document.querySelector('#previous').disabled=step===0;document.querySelector('#next').disabled=step===steps.length-1;}
const runtime=SpectropySimulationRuntime.installStudioSimulationRuntime({getState:state,next:()=>{step=Math.min(steps.length-1,step+1);render()},previous:()=>{step=Math.max(0,step-1);render()},goToStart:()=>{step=0;render()},goToEnd:()=>{step=steps.length-1;render()}});
document.querySelector('#previous').onclick=()=>{step=Math.max(0,step-1);render();runtime.reportState()};
document.querySelector('#next').onclick=()=>{step=Math.min(steps.length-1,step+1);render();runtime.reportState()};
render();
</script></body></html>`;
writeFileSync(output, html);
console.log(output);
