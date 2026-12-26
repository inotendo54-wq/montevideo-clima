import {existsSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
const url='https://api.open-meteo.com/v1/forecast?latitude=-34.9033&longitude=-56.1882&current=temperature_2m,weather_code,is_day,apparent_temperature,relative_humidity_2m,wind_speed_10m&daily=sunset&forecast_days=1&timezone=America%2FMontevideo';
const forecast=JSON.parse(execFileSync('curl',['--fail','--silent','--show-error','--max-time','25','--retry','3',url]));
const weather=forecast.current;
const {temperature_2m:t,weather_code:c,is_day:day,apparent_temperature:f,relative_humidity_2m:h,wind_speed_10m:w,time}=weather;
if (![t,c,day,f,h,w].every(Number.isFinite)||!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(time)) throw Error('Invalid weather data');
// Open-Meteo WMO codes. Each row maps to the description and the existing raster icon.
const conditions = {
   0: ['Clear sky', day ? 0 : 1],
   1: ['Mostly clear', day ? 2 : 1],
   2: ['Partly cloudy', day ? 3 : 4],
   3: ['Overcast', 4],
  45: ['Fog', 5],
  48: ['Rime fog', 5],
  51: ['Light drizzle', day ? 6 : 7],
  53: ['Moderate drizzle', day ? 6 : 7],
  55: ['Dense drizzle', day ? 6 : 7],
  56: ['Light freezing drizzle', 7],
  57: ['Dense freezing drizzle', 7],
  61: ['Light rain', 7],
  63: ['Moderate rain', 7],
  65: ['Heavy rain', 7],
  66: ['Light freezing rain', 7],
  67: ['Heavy freezing rain', 7],
  71: ['Light snowfall', 8],
  73: ['Moderate snowfall', 8],
  75: ['Heavy snowfall', 8],
  77: ['Snow grains', 8],
  80: ['Light rain showers', 7],
  81: ['Moderate rain showers', 7],
  82: ['Violent rain showers', 7],
  85: ['Light snow showers', 8],
  86: ['Heavy snow showers', 8],
  95: ['Thunderstorm', 9],
  96: ['Thunderstorm with light hail', 9],
  97: ['Heavy thunderstorm', 9],
  99: ['Thunderstorm with heavy hail', 9]
};
const [label,icon] = conditions[c] ?? ['Condition unavailable', null];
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
const pool=sets[group];
let choices=pool.filter(n=>!history.includes(n));
if (!choices.length) choices=pool.filter(n=>n!==history[0]);
const scene=choices[Math.floor(Math.random()*choices.length)];
history=[scene,...history].slice(0,pool.length-1);
const photo=String(scene).padStart(2,'0')+'.jpg';
const background=existsSync(photo)?photo:'fondos/'+photo;
const nightGrade=!day && group!=='night' && scene!==25 && scene!==19 ?
  ['-modulate','64,83','-fill','#122755','-colorize','25%'] : [];
const cmd=[background,...nightGrade,'-resize','1000x460^','-gravity','Center','-extent','1000x460','-gravity','NorthWest','(','-size','460x800','gradient:#051425fb-#05142500','-rotate','-90','-channel','A','-gamma','1.5','+channel',')','-composite'];
function text(str,x,y,size,color='white',bold=true){
 cmd.push('-font','/usr/share/fonts/truetype/dejavu/DejaVuSans'+(bold?'-Bold':'')+'.ttf','-pointsize',String(size),'-fill',color,'-annotate','+'+x+'+'+y,str);
}
function image(path,x,y,size){cmd.push('(',path,'-resize','x'+size,')','-geometry','+'+x+'+'+y,'-composite','+repage','-geometry','+0+0')}
if (icon !== null) image('art/'+icon+'.png',22,108,132);
text('Montevideo',43,44,47);
text('UY',380,61,24,'#91e5ff');
text(Math.round(t)+'°C',168,106,90);
text(label,44,235,label.length > 24 ? 34 : 38);
text('Feels like '+Math.round(f)+'°C',46,303,28,'#e6faff',false);
text('Humidity '+h+'%    •    Wind '+Math.round(w)+' km/h',46,348,27,'#e6faff',false);
cmd.push('-strip','-set','comment','scenes='+history.join(','),'-define','png:include-chunk=tEXt','PNG24:montevideo.png');
execFileSync('convert',cmd);
