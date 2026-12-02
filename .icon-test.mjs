import puppeteer from 'puppeteer-core';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:'/home/runner/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome',headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'],defaultViewport:{width:1024,height:768}});
const p=await b.newPage();
await p.goto('http://localhost:3002/',{waitUntil:'networkidle0'});
await p.waitForSelector('#play-btn',{visible:true}); await sleep(800); await p.click('#play-btn'); await sleep(1000);
console.log(await p.evaluate(()=>{
  const btn=document.querySelector('#pause-btn'); const br=btn.getBoundingClientRect(); const cs=getComputedStyle(btn);
  const is=[...btn.querySelectorAll('i')].map(i=>{const r=i.getBoundingClientRect();const c=getComputedStyle(i);return {x:r.x,y:r.y,w:r.width,h:r.height,display:c.display,margin:c.margin};});
  return {br:{x:br.x,y:br.y,w:br.width,h:br.height},display:cs.display,grid:cs.gridTemplateColumns,gap:cs.gap,is};
}));
const el=await p.$('#hud .hud-right'); await el.screenshot({path:'/home/runner/work/PlayGround/PlayGround/screenshots/dbg-hudright.png'});
await b.close();
