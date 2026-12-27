const API="/.netlify/functions/api",KEY="cutGoodsInventorySession";
let session=null,productReady=false,busy=false,manualMode=false;
const $=id=>document.getElementById(id);
const productFields={
  autonumber:"pAutonumber",jonumber:"pJonumber",style:"pStyle",
  bundleNumber:"pBundleNumber",quantity:"pQuantity",size:"pSize",
  color:"pColor",unit:"pUnit",conumber:"pConumber"
};
function message(t,type=""){$("message").textContent=t;$("message").className=type}
async function request(data){
  const r=await fetch(API,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)});
  const raw=await r.text();let j;
  try{j=JSON.parse(raw)}catch(e){throw Error("Invalid server response. Check Netlify and Apps Script deployment.")}
  if(!r.ok||!j.success)throw Error(j.message||"Request failed");
  return j;
}
function renderSession(){
  const active=!!(session&&session.sessionID);
  $("sessionSetup").classList.toggle("hidden",active);
  $("sessionActive").classList.toggle("hidden",!active);
  $("sessionStatus").textContent=active?"Active":"Not started";
  if(active){
    $("activeScanner").textContent=session.scannedBy;
    $("activeAuditor").textContent=session.auditor;
    $("activeSession").textContent=session.sessionID;
  }
  saveState();
}
function startSession(){
  const scannedBy=$("scannedByInput").value.trim(),auditor=$("auditorInput").value.trim();
  if(!scannedBy||!auditor)return message("Enter both names.","error");
  session={scannedBy,auditor,sessionID:"CG-"+Date.now()+"-"+Math.random().toString(36).slice(2,7).toUpperCase()};
  sessionStorage.setItem(KEY,JSON.stringify(session));renderSession();
  message("Inventory session started.","success");
}
function closeSession(){
  sessionStorage.removeItem(KEY);session=null;clearProduct();$("recordsArea").textContent="";
  renderSession();message("Inventory session closed.");
}
function saveState(){$("saveBtn").disabled=!(session&&productReady)}
function getProductFromInputs(){
  return {
    autonumber:$("pAutonumber").value.trim(),
    jonumber:$("pJonumber").value.trim(),
    style:$("pStyle").value.trim(),
    bundleNumber:$("pBundleNumber").value.trim(),
    quantity:$("pQuantity").value.trim(),
    size:$("pSize").value.trim(),
    color:$("pColor").value.trim(),
    unit:$("pUnit").value.trim(),
    conumber:$("pConumber").value.trim()
  };
}
function clearProduct(){
  productReady=false;manualMode=false;
  Object.values(productFields).forEach(id=>$(id).value="");
  $("productDetails").classList.add("hidden");
  $("emptyProduct").classList.remove("hidden");
  $("manualEntryBtn").textContent="Enter Product Information Manually";
  ["actualQuantity","category","line","remarks"].forEach(id=>$(id).value="");
  saveState();
}
function showProductForm(p={},isManual=false){
  Object.entries(productFields).forEach(([key,id])=>{
    const value=key==="bundleNumber"?p["bundle number"]:p[key];
    $(id).value=value??"";
  });
  productReady=true;manualMode=isManual;
  $("emptyProduct").classList.add("hidden");
  $("productDetails").classList.remove("hidden");
  $("manualEntryBtn").textContent=isManual?"Manual Entry Active":"Switch to Manual Entry";
  saveState();
}
async function lookup(){
  if(!session)return message("Start an inventory session first.","error");
  const value=$("autonumberInput").value.trim();
  if(!value)return message("Enter an autonumber.","error");
  if(busy)return;busy=true;message("Searching Product Master...");
  try{
    const r=await request({action:"lookup",value});
    showProductForm(r.product,false);
    message("Product found. You can edit any product information before saving the count.","success");
  }catch(e){
    clearProduct();
    // Keep the requested autonumber ready in the editable form when lookup misses.
    showProductForm({autonumber:value},true);
    message(e.message+" You can complete the product information manually and save it.", "error");
  }finally{busy=false}
}
function manualEntry(){
  if(!session)return message("Start an inventory session first.","error");
  const current=productReady?getProductFromInputs():{};
  if(productReady&&manualMode){
    showProductForm(current,true);
    return;
  }
  showProductForm(current,true);
  if(!$("pAutonumber").value.trim())$("pAutonumber").value=$("autonumberInput").value.trim();
  message("Manual entry enabled. Complete the product information, then enter the inventory count.","success");
}
async function save(){
  if(!session)return message("Start an inventory session first.","error");
  if(!productReady)return message("Find a product or choose manual product entry first.","error");
  const p=getProductFromInputs();
  if(!p.autonumber)return message("Autonumber is required, including for manual entry.","error");
  const actualQuantity=$("actualQuantity").value.trim(),category=$("category").value;
  if(actualQuantity===""||!Number.isFinite(Number(actualQuantity))||Number(actualQuantity)<0)
    return message("Enter a valid actual quantity in pieces.","error");
  if(!category)return message("Select a category.","error");
  $("saveBtn").disabled=true;message("Saving inventory count...");
  try{
    const r=await request({
      action:"save",sessionID:session.sessionID,scannedBy:session.scannedBy,auditor:session.auditor,
      autonumber:p.autonumber,jonumber:p.jonumber,style:p.style,bundleNumber:p.bundleNumber,
      masterQuantity:p.quantity,actualQuantity,size:p.size,color:p.color,unit:p.unit,
      conumber:p.conumber,category,line:$("line").value.trim(),remarks:$("remarks").value.trim()
    });
    if(r.duplicate){message(r.message,"error");return}
    message(r.message+(manualMode?" (Manual product details saved.)":""),"success");
    clearProduct();$("autonumberInput").value="";
  }catch(e){message(e.message,"error")}
  finally{saveState()}
}
async function records(){
  if(!session)return message("Start an inventory session first.","error");
  $("recordsArea").textContent="Loading...";
  try{
    const r=await request({action:"records",auditor:session.auditor}),area=$("recordsArea");
    area.innerHTML="";
    if(!r.records.length){area.textContent="No records found.";return}
    r.records.forEach(x=>{
      const card=document.createElement("div");card.className="record";
      const title=document.createElement("b");title.textContent=(x.autonumber||"")+" · "+(x.style||"");
      const detail=document.createElement("div");
      detail.textContent=`JO: ${x.jonumber||"—"} | Bundle No.: ${x["bundle number"]||"—"} | Size: ${x.size||"—"} | Color: ${x.color||"—"} | CO No.: ${x.conumber||"—"} | Actual: ${x["actual quantity"]||"0"} ${x.unit||"pcs"}`;
      const meta=document.createElement("small");meta.textContent=`${x.timestamp||""} · ${x.category||""} · Scanner: ${x.scannedby||""}`;
      card.append(title,detail,meta);area.append(card);
    });
  }catch(e){$("recordsArea").textContent=e.message}
}
$("startSessionBtn").onclick=startSession;
$("closeSessionBtn").onclick=closeSession;
$("lookupBtn").onclick=lookup;
$("autonumberInput").addEventListener("keydown",e=>{if(e.key==="Enter")lookup()});
$("manualEntryBtn").onclick=manualEntry;
$("saveBtn").onclick=save;
$("recordsBtn").onclick=records;
try{session=JSON.parse(sessionStorage.getItem(KEY)||"null")}catch(e){session=null}
renderSession();
