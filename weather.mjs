import {existsSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
const url='https://api.open-meteo.com/v1/forecast?latitude=-34.9033&longitude=-56.1882&current=temperature_2m,weather_code,is_day,apparent_temperature,relative_humidity_2m,wind_speed_10m&daily=sunset&forecast_days=1&timezone=America%2FMontevideo';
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
const sunset = forecast.daily?.sunset?.[0];
const dusk = day && sunset && minutes(time) >= minutes(sunset)-55;
const group = c>=95 ? 'storm' : [71,73,75,77,85,86].includes(c) ? 'snow' :
  c>=51 ? 'rain' : [45,48].includes(c) ? 'fog' : !day ? 'night' :
  c===3 ? 'clouds' : dusk ? 'dusk' : c===2 ? 'clouds' : 'sun';
const sets = {
  sun:[1,2,3,4,5], clouds:[6,7,8,9], dusk:[10,11,12,13], night:[14,15,16,17],
  fog:[18,19,20], rain:[21,22,23,24], storm:[25,26,27], snow:[28,29,30]
};
// Read the recent scene numbers from the last committed PNG, no extra state file.
let history=[];
try {
 const saved=execFileSync('identify',['-quiet','-format','%c','montevideo.png'],{encoding:'utf8',stdio:['ignore','pipe','ignore']});
 if(/^scenes=\d+(,\d+)*$/.test(saved)) history=saved.slice(7).split(',').map(Number);
} catch {}
// Elegir primero por fenómeno, luego por luz, viento y sensación térmica.
function suitableScenes() {
  switch (group) {
    case 'sun':
      if (f < 18) return [1,4,5];
      if (f >= 27) return [1,2,3];
      break;
    case 'clouds':
      if (c === 3) return [8,9];
      return f >= 24 ? [6,7] : [6,7,9];
    case 'dusk':
      if (f < 18 || w >= 30) return [10,12];
      break;
    case 'night':
      if (w >= 30) return [14,16];
      if (f < 15) return [14,15];
      if (w < 18) return [14,15,17];
      break;
    case 'fog':
      if (!day || f < 12) return [18,19];
      if (f >= 20) return [18,20];
      break;
    case 'rain':
      if ([55,57,63,65,67,81,82].includes(c)) return [23,24];
      if (w >= 30) return [21,22];
      break;
    case 'storm':
      if (w >= 35) return [26,27];
      break;
  }
  return sets[group];
}
const pool=suitableScenes();
let choices=pool.filter(n=>!history.includes(n));
if (!choices.length) choices=[...history].reverse().filter(n=>pool.includes(n) && n!==history[0]).slice(0,1);
const scene=choices[Math.floor(Math.random()*choices.length)];
history=[scene,...history].slice(0,sets[group].length-1);
const photo=String(scene).padStart(2,'0')+'.jpg';
const background=existsSync(photo)?photo:'fondos/'+photo;
const nightGrade=!day && group!=='night' && scene!==25 && scene!==19 ?
  ['-modulate','64,83','-fill','#122755','-colorize','25%'] : [];
// Granizo sobre la foto, antes de añadir el degradado y las letras.
const hail=[96,99].includes(c) ? [
  '(', '-size','1000x460','xc:black','-seed',String(scene),'+noise','Random',
  '-channel','R','-separate','+channel','-threshold',c===99?'99.91%':'99.96%',
  '-morphology','Dilate','Disk:1','-motion-blur','0x1.5+108',
  '-evaluate','multiply','0.8',')','-compose','Screen','-composite','-compose','Over'
] : [];
const cmd=[background,...nightGrade,...hail,'-resize','1000x460^','-gravity','Center','-extent','1000x460','-gravity','NorthWest','(','-size','460x800','gradient:#051425fb-#05142500','-rotate','-90','-channel','A','-gamma','1.5','+channel',')','-composite'];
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
lines.forEach((line,i)=>text(line,44,lines.length>1 ? 228+38*i : 235,line.length>20 ? 35 : 38));
text('Sensación térmica '+Math.round(f)+'°C',46,lines.length>1 ? 317 : 303,28,'#e6faff',false);
text('Humedad '+h+'%  •  Viento '+Math.round(w)+' km/h',46,lines.length>1 ? 361 : 348,27,'#e6faff',false);
cmd.push('-strip','-set','comment','scenes='+history.join(','),'-define','png:include-chunk=tEXt','PNG24:montevideo.png');
execFileSync('convert',cmd);
