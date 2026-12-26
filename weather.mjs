import {execFileSync} from 'node:child_process';
const url='https://api.open-meteo.com/v1/forecast?latitude=-34.9033&longitude=-56.1882&current=temperature_2m,weather_code,is_day,apparent_temperature,relative_humidity_2m,wind_speed_10m&timezone=America%2FMontevideo';
const weather=JSON.parse(execFileSync('curl',['--fail','--silent','--show-error','--max-time','25','--retry','3',url])).current;
const {temperature_2m:t,weather_code:c,is_day:day,apparent_temperature:f,relative_humidity_2m:h,wind_speed_10m:w,time}=weather;
if (![t,c,day,f,h,w].every(Number.isFinite)||!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(time)) throw Error('Invalid weather data');
const [label,icon]= c===0?['Clear sky',day?0:1]:c===1?['Mostly clear',day?2:1]:c===2?['Partly cloudy',day?3:4]:c===3?['Overcast',4]:c<=48?['Fog',5]:c<=55?['Drizzle',6]:c<=57?['Freezing drizzle',7]:c<=65?['Rain',7]:c<=67?['Freezing rain',7]:c<=77?['Snow',8]:c<=82?['Rain showers',7]:c<=86?['Snow showers',8]:['Thunderstorms',9];
const cmd=['art/montevideo.jpg','-resize','1000x460^','-gravity','Center','-extent','1000x460','-gravity','NorthWest','(','-size','460x800','gradient:#051425fb-#05142500','-rotate','-90','-channel','A','-gamma','1.5','+channel',')','-composite'];
function text(str,x,y,size,color='white',bold=true){
 cmd.push('-font','/usr/share/fonts/truetype/dejavu/DejaVuSans'+(bold?'-Bold':'')+'.ttf','-pointsize',String(size),'-fill',color,'-annotate','+'+x+'+'+y,str);
}
function image(path,x,y,size){cmd.push('(',path,'-resize','x'+size,')','-geometry','+'+x+'+'+y,'-composite','+repage','-geometry','+0+0')}
image('art/'+icon+'.png',22,108,132);
text('Montevideo',43,44,47);
text('UY',380,61,24,'#91e5ff');
text(Math.round(t)+'°C',168,106,90);
text(label,44,235,38);
text('Feels like '+Math.round(f)+'°C',46,303,28,'#e6faff',false);
text('Humidity '+h+'%    •    Wind '+Math.round(w)+' km/h',46,348,27,'#e6faff',false);
cmd.push('-strip','PNG24:montevideo.png');
execFileSync('convert',cmd);
