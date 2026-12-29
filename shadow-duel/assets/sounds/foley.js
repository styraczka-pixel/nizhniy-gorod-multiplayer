/* RELAY / original procedural sound design for SHADOW DUEL.
   No recordings, external samples, imitated commercial game assets, speech or music.
   This is also the decoder-free fallback for the bundled, pre-rendered atlas. */
export const SAMPLE_RATE = 24000;
// [clip length in seconds, number of independently generated performances]
export const CUES = Object.freeze({
  'arc': [.26,4], 'ram': [.98,4], 'slate': [.20,4], 'reload': [.69,2],
  'switch': [.25,2], 'mechanical': [.15,3], 'magazine': [.24,2], 'empty': [.085,2],
  'casing': [.47,3], 'passby': [.25,3], 'impact-stone': [.25,3],
  'impact-metal': [.38,3], 'impact-earth': [.24,3], 'impact-water': [.35,2],
  'impact-glass': [.45,3], 'impact-wood': [.29,2],
  'step-concrete': [.27,5], 'step-metal': [.30,5], 'step-grass': [.31,4],
  'step-soil': [.27,4], 'step-mud': [.34,4], 'step-water': [.38,4],
  'step-glass': [.35,4], 'step-wood': [.30,4], 'crawl': [.48,3], 'fabric': [.24,3],
  'gear': [.21,3], 'breath': [1.32,3], 'jump': [.26,3], 'land': [.47,3],
  'hurt': [.30,2], 'hit': [.14,2], 'glass': [.67,3], 'creak': [1.12,3],
  'debris': [.74,3], 'rustle': [1.28,3], 'bird': [.72,3], 'drip': [.56,2],
  'air-in': [5.4,2], 'air-out': [7.2,2],
  'ui': [.073,2], 'select': [.13,2], 'back': [.13,1], 'error': [.22,1],
  'countdown': [.17,1], 'start': [.38,1], 'round': [.42,1], 'win': [.52,1], 'lose': [.62,1],
  'flip': [.32,4], 'twirl': [.44,3], 'release': [.23,3], 'pebble': [.19,3], 'veil': [1.50,4],
  'focus': [.14,2], 'dismiss': [.17,2], 'ornament': [.63,3]
});
const TAU = Math.PI*2;
// Lossy codecs can overshoot transients; leave headroom in the asset as well as the mix.
const CODEC_HEADROOM=.84;
const bounded = (x,l,h)=>Math.max(l,Math.min(h,x));
function seedOf(s){let n=2166136261; for(const c of s){n^=c.charCodeAt(0);n=Math.imul(n,16777619);}return n>>>0;}
export function seeded(seed){let n=seed>>>0||1;return ()=>{n^=n<<13;n^=n>>>17;n^=n<<5;return (n>>>0)/4294967296;};}
export const SLICES = Object.create(null);
let atlasCursor=Math.floor(SAMPLE_RATE*.08);
for(const [id,[seconds,n]] of Object.entries(CUES)){
  const frames=Math.round(seconds*SAMPLE_RATE);
  SLICES[id]=Object.freeze(Array.from({length:n},()=>{
    const offset=atlasCursor;atlasCursor+=frames+Math.round(.035*SAMPLE_RATE);
    return Object.freeze({offset:offset/SAMPLE_RATE,duration:frames/SAMPLE_RATE,frame:offset,frames});
  }));
}
export const ATLAS_FRAMES=atlasCursor+Math.round(.08*SAMPLE_RATE);
// A small source-filter toolbox: all randomness is local and reproducible.
export function renderCue(id, variant=0, rate=SAMPLE_RATE) {
  const info=CUES[id];if(!info)throw new RangeError(`Unknown RELAY cue: ${id}`);
  const v=((variant%info[1])+info[1])%info[1], r=seeded(seedOf(`relay-7:${id}:${v}`));
  const a=new Float32Array(Math.round(info[0]*rate)), N=a.length;
  const rand=(lo,hi)=>lo+(hi-lo)*r(), at=(t)=>Math.max(0,Math.round(t*rate));
  const clampHz=(hz)=>bounded(hz,10,rate*.44);
  // Trim DC by highpassing against a second one-pole. Attack and release are in seconds.
  function air(t,len,amp,lo,hi,shape=2,attack=.006){
    const i0=at(t),n=Math.min(N-i0,at(len));if(n<2)return;
    const c1=1-Math.exp(-TAU*clampHz(hi)/rate), c0=1-Math.exp(-TAU*clampHz(lo)/rate), atk=Math.max(2,attack*rate),end=Math.max(2,Math.min(n*.16,rate*.016));
    let h=0,l=0,env=1;const decay=Math.exp(-shape/n);
    for(let i=0;i<n;i++){
      const x=r()*2-1;h+=c1*(x-h);l+=c0*(h-l);
      a[i0+i]+=amp*(h-l)*env*Math.min(1,i/atk,(n-1-i)/end);env*=decay;
    }
  }
  function mode(t,len,amp,hz,endHz=hz,damping=4,transient=.24){
    const i0=at(t),n=Math.min(N-i0,at(len));if(n<2)return;
    let phase=rand(-.7,.7),g=1,slide=1;const damp=Math.exp(-damping/n),bend=Math.exp(-1/(n*transient)),attack=rate*.0015,release=Math.max(2,Math.min(rate*.014,n*.15));
    for(let i=0;i<n;i++){
      phase+=TAU*(endHz+(hz-endHz)*slide)/rate;
      a[i0+i]+=amp*g*Math.sin(phase)*Math.min(1,i/attack,(n-1-i)/release);g*=damp;slide*=bend;
    }
  }
  function tick(t,amp,soft=1){air(t,.017*soft,amp*.94,580/soft,7100/soft,5,.0007);mode(t+.001,.036*soft,amp*.20,1060/soft,360/soft,5);}
  function grit(t,span,count,amp,soft=1){
    for(let j=0;j<count;j++){let q=r();let begin=t+q*q*span;air(begin,rand(.003,.018)*soft,amp*rand(.32,1)*(1-.55*q),200/soft,rand(1900,6500)/soft,rand(2,5),.001);}
  }
  function drops(t,span,count,amp){
    for(let j=0;j<count;j++){const q=r(),f=rand(530,1700);mode(t+q*span,rand(.014,.047),amp*rand(.24,1)*(1-q*.45),f*.67,f*1.22,5);}
  }
  function shiver(t,span,count,amp,scale=1){
    for(let j=0;j<count;j++){const q=r(),f=rand(1250,4400)*scale;mode(t+q*q*span,rand(.014,.095),amp*rand(.2,1)*(1-q*.6),f,f*rand(.964,1.006),rand(3,8));}
  }
  const w=rand(.91,1.1), shift=rand(0,.007);
  if(id.startsWith('air-')){
    // Wind and room tone: filtered stochastic pressure; no periodic pitched drone.
    const interior=id==='air-in',edge=at(.56), n=N+edge, temp=new Float32Array(n);
    const high=1-Math.exp(-TAU*(interior?1250:3100)/rate),low=1-Math.exp(-TAU*(interior?68:110)/rate);
    let h=0,l=0,body=0,flow=0,target=.55,interval=0;
    for(let i=0;i<n;i++){
      if(--interval<=0){target=rand(.26, .96);interval=at(rand(.24,1.32));}
      flow+=(target-flow)*.00021;const x=r()*2-1;h+=(x-h)*high;l+=(h-l)*low;body+=(l-body)*.045;
      temp[i]=((h-l)*(.43+flow*.47)+(l-body)*(interior?2.45:1.75))*(.62+flow*.44);
    }
    for(let i=0;i<N;i++){if(i<edge){let q=i/edge;a[i]=temp[N+i]*(1-q)+temp[i]*q;}else a[i]=temp[i];}
    // Continuity is kept around the original N sample boundary, not a dip to silence.
    for(let i=0;i<N;i++)a[i]*=CODEC_HEADROOM;
    return a;
  }
  if(id==='arc'||id==='ram'||id==='slate'){
    // Three deliberately synthetic action identities: a torn pulse, a deep rubber/metal
    // ram and a short bright slate snap. Not recordings or real device signatures.
    if(id==='arc'){
      air(0,.119,.96,160,6750*w,4.2,.0014);mode(0,.142,.54,171*w,66*w,5.4);
      air(.022,.137,.53,280,2180*w,4.6,.002);tick(.062+shift,.26,1.28);mode(.008,.137,.15,546*w,275*w,6);
    }else if(id==='ram'){
      // Cinematic oversized synthetic thump, designed as a dramatic audiovisual
      // punctuation mark rather than a recording or a real device signature.
      air(0,.135,.99,170,6900*w,4.7,.0010);tick(0,.51,1.15);
      mode(.003,.58,.67,135*w,51*w,3.1,.23);mode(.012,.39,.45,282*w,108*w,3.5,.20);
      air(.012,.58,1.04,65,1360*w,2.7,.011);air(.029,.56,.47,210,4320*w,2.1,.018);
      mode(.070,.57,.27,88*w,46*w,2.9,.37);air(.105,.74,.34,110,1970,2.3,.049);
      air(.212,.60,.20,310,4130,2.8,.040);mode(.21,.60,.14,151*w,106*w,3.9,.26);
    }else{
      tick(0,.93,.84);mode(.0005,.108,.45,304*w,103*w,5.1,.19);air(.002,.087,.83,480,8100*w,4.5,.001);
      mode(.016,.09,.18,1120*w,446*w,5);air(.032,.119,.34,220,2450,4,.003);
    }
  }else if(id==='flip'||id==='twirl'||id==='release'||id==='pebble'||id==='veil'||id==='ornament'||id==='focus'||id==='dismiss'){
    // Invented prop interactions and an abstract visual-effect accent. No real
    // equipment recordings, mechanisms, materials modeling, or operating sequence.
    if(id==='flip'){air(.003,.24,.68,740,7260,1.55,.058);air(.077,.19,.39,260,3210,2.0,.025);mode(.057,.145,.16,980*w,2240*w,4.7,.26);shiver(.093,.17,6,.12,.83);grit(.085,.075,6,.23,.69);}
    if(id==='twirl'){air(0,.29,.66,390,5620,1.4,.023);shiver(.039,.25,9,.21,.73);air(.13,.25,.32,860,5900,2.0,.041);tick(.30+shift,.26,.88);}
    if(id==='ornament'){air(0,.32,.55,570,5710,1.25,.042);shiver(.025,.43,13,.18,.77);air(.19,.36,.48,220,3300,1.5,.065);tick(.42+shift,.26,.96);shiver(.37,.21,5,.10,.65);}
    if(id==='focus'){air(.001,.10,.48,620,4620,1.8,.010);mode(.006,.112,.29,410*w,635*w,3.8,.39);grit(.022,.048,4,.22,.74);}
    if(id==='dismiss'){air(.005,.135,.49,390,2800,2.2,.025);mode(.002,.128,.26,620*w,300*w,4.3,.28);grit(.025,.065,4,.16,.99);}
    if(id==='release'){air(0,.18,.77,360,4700,1.5,.048);mode(.047,.105,.23,580*w,310*w,4,.24);grit(.040,.10,6,.22,1.15);}
    if(id==='pebble'){tick(.002,.78,1.24);mode(.001,.12,.36,640*w,240*w,3.9);shiver(.025,.11,4,.13,.68);}
    if(id==='veil'){
      // Cinematic fantasy flash: one stylized low accent, a broad noise blossom,
      // and an invented airy shimmer that dissolves into the room. Not an
      // acoustic reconstruction of an explosion or any physical process.
      mode(.006,.57,.60,184*w,74*w,3.5,.25);mode(.033,.62,.29,302*w,166*w,3.0,.31);
      air(.001,.48,.96,260,4520,1.9,.012);air(.029,.94,.87,94,1890,2.6,.058);
      air(.088,1.25,.60,360,5600,2.8,.095);mode(.13,.71,.18,480*w,247*w,3.6,.38);
      shiver(.19,.89,21,.14,.63);air(.41,1.02,.34,630,6340,2.1,.145);
    }
  }else if(id==='switch'||id==='reload'||id==='magazine'||id==='mechanical'||id==='empty'){
    if(id==='empty'){tick(0,.6,.77);mode(.004,.045,.16,1740*w,800*w,5);}
    if(id==='switch'){air(.004,.165,.49,340,5400,1.2,.018);grit(.055,.1,9,.27);tick(.119,.60,1.3);mode(.123,.08,.28,400*w,165*w,5);}
    if(id==='reload'){air(.006,.22,.46,210,3100,1.8,.023);tick(.025+shift,.46,1.25);grit(.115,.19,15,.34);air(.22,.19,.54,480,5400,2.1,.027);tick(.345,.5,.82);mode(.34,.08,.20,430*w,220*w,4.5);air(.411,.18,.46,240,2900,2,.014);tick(.528,.67,1.23);mode(.53,.113,.39,270*w,128*w,4.5);}
    if(id==='magazine'){air(0,.153,.65,390,4900,1.3,.018);tick(.102+shift,.63,1.05);mode(.107,.1,.26,410*w,210*w,5);}
    if(id==='mechanical'){tick(.002,.59,.79);air(.013,.08,.50,330,4100,2.7,.006);mode(.036,.105,.23,730*w,320*w,5.4);}
  }else if(id==='casing'){
    const start=rand(.001,.008),pitch=rand(1540,2570);for(const [t,g] of [[start,1],[rand(.108,.151),.56],[rand(.204,.242),.31],[rand(.268,.333),.14]]){
      tick(t,g*.40,.63);mode(t,.089,g*.27,pitch,pitch*.995,4);mode(t,.061,g*.12,pitch*1.67,pitch*1.65,4.4);
    }
  }else if(id==='passby'){
    air(0,.095,.64,1200,8200,.8,.050);air(.045,.147,.43,350,3800,3,.035);mode(.022,.14,.12,1960*w,325*w,3.7,.30);
  }else if(id.startsWith('impact-')){
    const mat=id.slice(7);tick(0,.51,1.05);mode(.002,.12,.32,250*w,80*w,5);
    if(mat==='metal'){air(0,.08,.67,400,6300,4,.002);[520,1420,2250].forEach((f,j)=>mode(.003,.25/(1+j*.2),.34/(j+1),f*w,f*w*.98,3.8));shiver(.03,.13,4,.10);}
    else if(mat==='water'){air(0,.18,.56,230,2900,2,.005);drops(.015,.26,20,.17);}
    else if(mat==='glass'){shiver(.004,.35,22,.20);grit(.036,.22,10,.29,.7);}
    else if(mat==='earth'){air(.001,.13,.8,55,1100,3,.002);grit(.01,.136,13,.29,1.4);}
    else if(mat==='wood'){mode(.002,.13,.55,390*w,169*w,5);air(0,.12,.56,260,2800,4,.002);grit(.035,.14,9,.3);}
    else{air(0,.106,.76,140,4700,4,.002);grit(.01,.22,17,.30);}
  }else if(id.startsWith('step-')){
    const mat=id.slice(5),soft=['grass','soil','mud'].includes(mat)?1:0;const landing=rand(.001,.008),toe=rand(.066,.099);
    mode(landing,.135,(soft?.39:.49),rand(128,165),rand(61,76),4.4,.13);
    air(landing,soft?.13:.10,soft?.52:.7,48,soft?920:1980,rand(3,4),.0035);
    mode(toe,.096,.20,rand(120,148),67,5);air(toe,.111,.37,90,soft?740:1650,4,.004);
    if(mat==='concrete'){grit(landing,.086,8,.27);air(toe+.02,.11,.26,520,4300,2.5,.012);}
    if(mat==='metal'){mode(landing,.235,.29,rand(350,460),360*w,3.5);mode(landing+.002,.18,.17,1275*w,1265*w,5);mode(toe,.152,.15,660*w,649*w,5);grit(landing,.048,5,.37,.82);}
    if(mat==='grass'){air(.002,.225,.84,930,7000,2,.014);grit(.015,.22,21,.45,.82);air(toe,.15,.4,400,4040,1.7,.02);}
    if(mat==='soil'){air(.004,.147,.68,150,2210,3.0,.008);grit(.015,.18,16,.39,1.35);}
    if(mat==='mud'){air(0,.14,.55,78,950,2.5,.009);mode(.043,.12,.22,222*w,113*w,4);air(toe+.035,.15,.43,270,1690,1.1,.019);drops(.117,.115,7,.14);}
    if(mat==='water'){air(.002,.19,.68,190,4200,2.1,.01);drops(.005,.2,28,.15);air(.111,.16,.35,800,5400,2.5,.01);drops(.173,.15,10,.12);}
    if(mat==='glass'){grit(.006,.127,18,.48,.84);shiver(.011,.248,23,.19);}
    if(mat==='wood'){mode(.004,.164,.36,238*w,223*w,4.3);mode(.005,.138,.17,668*w,583*w,5);tick(toe+.016,.27,1.34);grit(toe,.113,5,.25);}
  }else if(id==='fabric'||id==='gear'||id==='crawl'){
    const long=id==='crawl';air(.002,long?.35:.17,long?.78:.8,320,long?2920:4890,1.2,.031);grit(long?.04:.018,long?.32:.13,long?24:12,.30,1.3);
    if(long)air(.161,.22,.58,130,2320,1.5,.041);
    if(id==='gear'){tick(.018,.58,1.18);tick(.088+shift,.37,.95);mode(.048,.096,.18,734*w,635*w,5);}
  }else if(id==='breath'){
    // Unvoiced air only, two uneven pressure envelopes; no vocal/formant samples.
    air(.006,.443,.78,390,3000,1.2,.14);air(.039,.35,.31,980,5450,1.5,.071);
    air(.53,rand(.57,.72),.96,160,1910,1.7,.128);air(.6,.44,.28,690,3110,2.3,.056);
  }else if(id==='jump'||id==='land'){
    const heavy=id==='land';mode(.001,heavy?.258:.13,heavy?.68:.39,164*w,57*w,4.7,.18);
    air(.003,heavy?.247:.122,.72,55,heavy?1950:3180,3,.005);grit(.014,heavy?.22:.12,heavy?19:10,.35,1.13);
    air(heavy?.063:.043,heavy?.21:.136,.55,435,3880,2.2,.015);if(heavy)tick(.089,.29,1.35);
  }else if(id==='hurt'||id==='hit'){
    if(id==='hurt'){mode(0,.21,.50,184,61,4);air(0,.194,.77,170,2900,3.1,.008);air(.037,.11,.32,660,4900,4,.006);}
    else{tick(0,.65,.76);mode(.002,.076,.35,1730,1180,5);air(.018,.06,.36,830,4800,3,.002);}
  }else if(id==='glass'){
    air(.003,.202,.77,580,7600,4,.003);shiver(.005,.57,49,.24);grit(.025,.43,23,.32,.79);
  }else if(id==='rustle'){
    air(.01,.86,.54,420,3600,1,.12);air(.19,.62,.49,1120,7000,1.2,.14);grit(.09,.94,45,.29,1.19);
  }else if(id==='creak'){
    air(.02,.82,.59,200,1700,1.4,.17);mode(.047,.67,.26,rand(160,226),rand(240,360),1.8,.5);
    for(let j=0;j<20;j++){const q=r();air(.08+q*.76,rand(.014,.063),.31,380,rand(1800,3900),2,.008);}
    mode(.195,.51,.092,rand(551,605),rand(720,650),1.8,.48);tick(.76+shift,.20,1.5);
  }else if(id==='debris'){
    for(let j=0;j<12;j++){const q=r();let t=.01+q*q*.55;tick(t,(1-.70*q)*rand(.3,.75),rand(1,1.9)); mode(t,.11,rand(.08,.26)*(1-q*.5),rand(171,580),rand(84,166),5);}
  }else if(id==='bird'){
    // Original isolated chirr, with aspiration; no song or motif.
    const p=rand(1350,2020);mode(.012,rand(.105,.18),.33,p*.76,p*1.38,1.8,.52);air(.01,.15,.56,1360,6600,1.8,.018);
    if(v!==1){const t=rand(.24,.43);mode(t,.134,.21,p,p*.70,2,.38);air(t,.16,.35,1400,5400,2,.025);}
  }else if(id==='drip'){
    const p=rand(600,930);mode(.001,.155,.48,p*.66,p,5,.091);mode(.019,.09,.15,p*1.64,p*1.83,6);drops(.03,.21,4,.14);
  }else{
    // Interface feedback is short non-musical mechanical signage, not a soundtrack.
    if(id==='ui'){tick(.001,.49,.79);mode(.001,.043,.19,1030,660,5);}
    if(id==='select'){tick(.002,.53,.94);mode(.001,.087,.34,414,562,4,.23);}
    if(id==='back'){tick(.002,.47,1.3);mode(.002,.086,.34,514,300,4,.24);}
    if(id==='error'){air(.001,.125,.54,140,1300,2.5,.004);mode(.001,.123,.36,198,115,3.8);tick(.1,.30,1.22);}
    if(id==='countdown'){mode(.001,.106,.44,875,874,5.5);tick(.001,.38,.73);}
    if(id==='start'||id==='round'||id==='win'||id==='lose'){
      const dark=id==='lose',hi=id==='win'||id==='start';air(0,dark?.36:.19,.61,hi?550:180,hi?5700:2180,2.1,.016);
      mode(.008,hi?.24:.319,.48,hi?246:174,hi?135:68,4.5,.21);tick(.056,.41,hi?.81:1.28);
      if(hi){shiver(.062,.161,6,.105,.61);air(.071,.23,.27,1250,4400,2.2,.052);}
      if(dark){air(.095,.36,.33,180,1180,1.5,.064);mode(.122,.28,.16,112,54,4);}
    }
  }
  // A finite floor and peak per asset, with quiet texture details left intact.
  let peak=0;for(let i=0;i<N;i++){const abs=Math.abs(a[i]);if(abs>peak)peak=abs;}
  const gain=CODEC_HEADROOM*(peak?Math.min(4,.80/peak):1), fade=Math.max(2,at(.006));
  for(let i=0;i<N;i++)a[i]*=gain*Math.min(1,i/Math.max(2,at(.0006)),(N-1-i)/fade);
  return a;
}
