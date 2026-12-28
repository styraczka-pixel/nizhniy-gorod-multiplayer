/* Actual renderer sampling helpers; no fabricated measurements. */
export const BENCHMARK_LEVELS=['potato','low','medium','high','ultra'];
export function summarizeFrames(ms){
  const values=ms.filter(x=>Number.isFinite(x)&&x>0).sort((a,b)=>a-b);
  if(values.length<4)return null;
  const mean=values.reduce((a,b)=>a+b,0)/values.length;
  return {frames:values.length,fps:1000/mean,p95:values[Math.ceil(.95*values.length)-1]};
}
export function recommendProfile(results,{fpsTarget=45,p95Limit=42}={}){
  const valid=BENCHMARK_LEVELS.filter(k=>results[k]&&Number.isFinite(results[k].fps)&&Number.isFinite(results[k].p95));
  if(!valid.length)return null;
  const good=valid.filter(k=>results[k].fps>=fpsTarget&&results[k].p95<=p95Limit);
  const preset=good.length?good.at(-1):valid[0];
  return {preset,...results[preset]};
}
