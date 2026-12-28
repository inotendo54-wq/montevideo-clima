import {existsSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
const url='https://api.open-meteo.com/v1/forecast?latitude=-34.9033&longitude=-56.1882&current=temperature_2m,weather_code,is_day,apparent_temperature,relative_humidity_2m,wind_speed_10m&daily=sunrise,sunset&forecast_days=1&timezone=America%2FMontevideo';
const forecast=JSON.parse(execFileSync('curl',['--fail','--silent','--show-error','--max-time','25','--retry','3',url]));
const weather=forecast.current;
const {temperature_2m:t,weather_code:c,is_day:day,apparent_temperature:f,relative_humidity_2m:h,wind_speed_10m:w,time}=weather;
if (![t,c,day,f,h,w].every(Number.isFinite)||!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(time)) throw Error('Invalid weather data');
// Open-Meteo WMO codes. Each row maps to the description and the existing raster icon.
const conditions = {
   0: ['Despejado', day ? 0 : 1],
   1: ['Mayormente despejado', day ? 2 : 1],
   2: ['Parcialmente nublado', day ? 3 : 4],
   3: ['Cubierto', 4],
  45: ['Niebla', 5],
  48: ['Niebla con escarcha', 5],
  51: ['Llovizna leve', day ? 6 : 7],
  53: ['Llovizna moderada', day ? 6 : 7],
  55: ['Llovizna intensa', day ? 6 : 7],
  56: ['Llovizna helada leve', 7],
  57: ['Llovizna helada intensa', 7],
  61: ['Lluvia leve', 7],
  63: ['Lluvia moderada', 7],
  65: ['Lluvia intensa', 7],
  66: ['Lluvia helada leve', 7],
  67: ['Lluvia helada intensa', 7],
  71: ['Nevada leve', 8],
  73: ['Nevada moderada', 8],
  75: ['Nevada intensa', 8],
  77: ['Nieve granulada', 8],
  80: ['Chaparrones leves', 7],
  81: ['Chaparrones moderados', 7],
  82: ['Chaparrones intensos', 7],
  85: ['Chaparrones de nieve leves', 8],
  86: ['Chaparrones de nieve intensos', 8],
  95: ['Tormenta eléctrica', 9],
  96: ['Tormenta con granizo leve', 9],
  97: ['Tormenta fuerte', 9],
  99: ['Tormenta con granizo intenso', 9]
};
const [label,icon] = conditions[c] ?? ['Sin datos', null];
const minutes = value => Number(value.slice(11,13))*60+Number(value.slice(14,16));
const sunrise=forecast.daily?.sunrise?.[0],sunset=forecast.daily?.sunset?.[0];
const am=sunrise?minutes(time)-minutes(sunrise):999;
const pm=sunset?minutes(sunset)-minutes(time):999;
const group=c>=95?'storm':[71,73,75,77,85,86].includes(c)?'snow':
 c>=61?'rain':c>=51?'drizzle':[45,48].includes(c)?'fog':
 !day?(c>=2?'over':'night'):w>=35?'wind':c===3?'cloud':
 am<=60?'dawn':pm<=60?'dusk':f>=28?'hot':f<=12?'cold':c===2?'part':'sun';
const sets={"sun":[1,2,3,4,5,31,32,33],"part":[6,7,34,35,36,37,38,39],"cloud":[8,9,40,41,42,43,44,45],"dusk":[10,11,12,13,54,55,56,57],"night":[14,15,58,59,60,61,62,63],"over":[16,17,64,65,66,67,68,69],"fog":[18,19,20,70,71,72,73,74],"drizzle":[21,22,75,76,77,78,79,80],"rain":[23,24,81,82,83,84,85,86],"storm":[25,26,27,87,88,89,90,91],"snow":[28,29,30,92,93,94,95,96],"dawn":[46,47,48,49,50,51,52,53],"hot":[97,98,99,100,101,102,103,104],"cold":[105,106,107,108,109,110,111,112],"wind":[113,114,115,116,117,118,119,120]};
// Read the recent scene numbers from the last committed PNG, no extra state file.
let history=[];
try {
 const saved=execFileSync('identify',['-quiet','-format','%c','montevideo.png'],{encoding:'utf8',stdio:['ignore','pipe','ignore']});
 if(/^scenes=\d+(,\d+)*$/.test(saved)) history=saved.slice(7).split(',').map(Number);
} catch {}

history=[...new Set(history)].filter(i=>i>0 && i<=120);
const pool=sets[group].filter(i=>!day||![25,26].includes(i));
const fresh=pool.filter(i=>!history.includes(i));
const scene=fresh.length?fresh[Math.floor(Math.random()*fresh.length)]:history.slice().reverse().find(id=>pool.includes(id));
history=[scene,...history.filter(i=>i!==scene)].slice(0,120);
// Cada JPG contiene dos vistas de 1000 × 460, una encima de la otra.
const file=String(Math.ceil(scene/2)).padStart(2,'0')+'.jpg';
const background=existsSync('paisajes/'+file)?'paisajes/'+file:file;
const offset=scene%2===1?0:460;
const grade=(levels,color,pct)=>['-modulate',levels,'-fill',color,'-colorize',pct+'%'];
const nightGrade=!day?(['night','over'].includes(group)||[25,26].includes(scene)?[]:grade('64,83','#122755',23)):
 Math.min(am,pm)<90?grade('97,99',am<pm?'#ffba97':'#ff974a',group==='dusk'||group==='dawn'?4:8):[];
// Granizo sobre la foto, antes de añadir el degradado y las letras.
const hail=[96,99].includes(c) ? [
  '(', '-size','1000x460','xc:black','-seed',String(scene),'+noise','Random',
  '-channel','R','-separate','+channel','-threshold',c===99?'99.91%':'99.96%',
  '-morphology','Dilate','Disk:1','-motion-blur','0x1.5+108',
  '-evaluate','multiply','0.8',')','-compose','Screen','-composite','-compose','Over'
] : [];
const cmd=[background,'-crop','1000x460+0+'+offset,'+repage',...nightGrade,...hail,'-resize','1000x460^','-gravity','Center','-extent','1000x460','-gravity','NorthWest','(','-size','460x800','gradient:#051425fb-#05142500','-rotate','-90','-channel','A','-gamma','1.5','+channel',')','-composite'];
function text(str,x,y,size,color='white',bold=true){
 cmd.push('-font','/usr/share/fonts/truetype/dejavu/DejaVuSans'+(bold?'-Bold':'')+'.ttf','-pointsize',String(size),'-fill',color,'-annotate','+'+x+'+'+y,str);
}
function image(path,x,y,size){cmd.push('(',path,'-resize','x'+size,')','-geometry','+'+x+'+'+y,'-composite','+repage','-geometry','+0+0')}
if (icon !== null) image('art/'+icon+'.png',22,108,132);
text('Montevideo',43,44,47);
text('UY',380,61,24,'#91e5ff');
text(Math.round(t)+'°C',168,106,90);
const lines = [85,86].includes(c) ? ['Chaparrones de',label.slice(15)] :
  [96,99].includes(c) ? ['Tormenta con',label.slice(13)] : [label];
lines.forEach((line,i)=>text(line,44,lines.length>1 ? 228+38*i : 235,line.length>20 ? 33 : 38));
text('Sensación térmica '+Math.round(f)+'°C',46,lines.length>1 ? 317 : 303,28,'#e6faff',false);
text('Humedad '+h+'%  •  Viento '+Math.round(w)+' km/h',46,lines.length>1 ? 361 : 348,27,'#e6faff',false);
cmd.push('-strip','-set','comment','scenes='+history.join(','),'-define','png:include-chunk=tEXt','PNG24:montevideo.png');
execFileSync('convert',cmd);
