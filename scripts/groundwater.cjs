// Extract publicly rendered district averages. Do not log network payloads or credentials.
const {chromium}=require("../frontend/node_modules/playwright");
const fs=require('node:fs');
const winExe=process.env.LOCALAPPDATA+"/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-win64/chrome-headless-shell.exe";
(async()=>{
 const b=await chromium.launch({headless:true, executablePath:fs.existsSync(winExe)?winExe:undefined});
 try{
  const p=await b.newPage();
  await p.route("**/*",r=>{
   const u=new URL(r.request().url());
   if (["image","media","font"].includes(r.request().resourceType()) ||
       /google-analytics|googletagmanager|maps\.google|facebook/.test(u.hostname)) return r.abort();
   return r.continue();
  });
  await p.goto("https://apwrims.ap.gov.in/mis/groundwater",{waitUntil:"commit",timeout:65000});
  await p.waitForFunction(()=>document.body?.innerText.includes("Guntur"),null,{timeout:105000}).catch(()=>{});
  const rows=await p.locator("table tr").evaluateAll(rs=>rs.map(r=>Array.from(r.cells,c=>c.innerText.trim())));
  console.log(JSON.stringify({rows,text:(await p.locator("body").innerText()).slice(0,4200)}));
 }finally{await b.close()}
})().catch(e=>{console.error(e.message.slice(0,170));process.exitCode=1})
