const {chromium}=require("../frontend/node_modules/playwright");
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.LOCALAPPDATA+"/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-win64/chrome-headless-shell.exe"});
 try{
 for(const [n,url] of Object.entries({gw:"https://apwrims.ap.gov.in/mis/groundwater",enam:"https://enam.gov.in/web/dashboard/live_price",ag:"https://agmarknet.gov.in/"})){
  const p=await b.newPage();
  try {
   const r=await p.goto(url,{waitUntil:"domcontentloaded",timeout:45000});
   console.log(n,r.status());
   await p.waitForTimeout(9500);
   console.log((await p.locator("body").innerText()).slice(-2300));
   console.log(await p.locator("table").count(),(await p.locator("table tr").allTextContents()).slice(0,4).map(x=>x.slice(0,350)));
  }catch(e){console.log(e.message.slice(0,200))}
  await p.close()
 }
 }finally{await b.close()}
})()
