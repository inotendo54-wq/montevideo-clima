import {Buffer} from 'node:buffer'
import {deflateSync} from 'node:zlib'
import assets from './assets.json' with {type:'json'}
const decode=s=>Buffer.from(s,'base64')
const base=decode(assets.bg)
const table=Array.from({length:256},(_,v)=>{for(let i=0;i<8;i++)v=(v>>>1)^((v&1)?0xedb88320:0);return v})
function chunk(type,data){
 const buf=Buffer.alloc(data.length+12)
 buf.writeUInt32BE(data.length,0);buf.write(type,4);data.copy(buf,8)
 let crc=-1
 for(let i=4;i<buf.length-4;i++)crc=table[(crc^buf[i])&255]^(crc>>>8)
 buf.writeUInt32BE((~crc)>>>0,buf.length-4);return buf
}
export function draw(counts){
 const img=Buffer.from(base)
 const ranked=Object.entries(counts).filter(([,n])=>n>0).sort((a,b)=>b[1]-a[1])
 const write=(s,x,y,step=9,col=[255,255,255])=>{
  for(let ch of String(s)){
   const alpha=decode(assets.letters[ch])
   for(let i=0;i<240;i++)if(alpha[i]){
    let k=((y+Math.floor(i/12))*400+x+i%12)*3
    for(let j=0;j<3;j++)img[k+j]=Math.round(img[k+j]+(col[j]-img[k+j])*alpha[i]/255)
   }
   x+=step
  }
 }
 let total=ranked.reduce((n,row)=>n+row[1],0)
 write(total,87,124);write(ranked.length,300,124)
 ranked.slice(0,44).forEach(([code,n],i)=>{
  const x=16+(i%4)*96,y=163+Math.floor(i/4)*29
  const flag=decode(assets.flags[code]||assets.flags.XX)
  for(let r=0;r<15;r++)flag.copy(img,((y+3+r)*400+x)*3,r*60,r*60+60)
  write(code,x+23,y,11,[179,214,236])
  const value=n<10000?String(n):n<1000000?Math.floor(n/1000)+'k':Math.floor(n/1000000)+'M'
  write(value,x+77-value.length*9,y)
 })
 const rows=Buffer.alloc(1201*490)
 for(let y=0;y<490;y++)img.copy(rows,y*1201+1,y*1200,(y+1)*1200)
 return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',Buffer.from('00000190000001ea0802000000','hex')),chunk('IDAT',deflateSync(rows,{level:1})),chunk('IEND',Buffer.alloc(0))])
}
