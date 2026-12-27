const CONFIG = {
  MASTER: "Product Master",
  INVENTORY: "Cut Goods Inventory",
  MASTER_HEADERS: ["autonumber","jonumber","style","bundle number","quantity","size","color","unit","conumber"],
  INVENTORY_HEADERS: ["timestamp","sessionID","scannedBy","auditor","autonumber","jonumber","style","bundle number","master quantity","actual quantity","size","color","unit","conumber","category","line","remarks"]
};

function setupInventorySystem() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  ensureSheet_(ss, CONFIG.MASTER, CONFIG.MASTER_HEADERS);
  ensureSheet_(ss, CONFIG.INVENTORY, CONFIG.INVENTORY_HEADERS);
  SpreadsheetApp.getUi().alert("Setup complete. Product Master and Cut Goods Inventory are ready.");
}

function ensureSheet_(ss, name, headers) {
  let sh = ss.getSheetByName(name) || ss.insertSheet(name);
  if (sh.getLastRow() === 0) sh.getRange(1,1,1,headers.length).setValues([headers]);
  else {
    const current = sh.getRange(1,1,1,Math.max(1,sh.getLastColumn())).getDisplayValues()[0].map(x=>String(x).trim().toLowerCase());
    headers.forEach(h=>{ if (!current.includes(h.toLowerCase())) sh.getRange(1,sh.getLastColumn()+1).setValue(h); });
  }
  sh.setFrozenRows(1);
  sh.getRange(1,1,1,sh.getLastColumn()).setFontWeight("bold").setBackground("#dbeafe");
  sh.autoResizeColumns(1,sh.getLastColumn());
}

function doGet() { return json_({success:true,message:"Cut Goods Inventory API connected."}); }

function doPost(e) {
  try {
    const p = JSON.parse(e?.postData?.contents || "{}");
    let result;
    if (p.action === "lookup") result = lookup_(p);
    else if (p.action === "save") result = save_(p);
    else if (p.action === "records") result = records_(p);
    else throw new Error("Unknown action.");
    return json_({success:true,...result});
  } catch(err) { return json_({success:false,message:err.message || String(err)}); }
}

function lookup_(p) {
  const value = String(p.value || "").trim();
  if (!value) throw new Error("Enter an autonumber.");
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(CONFIG.MASTER);
  if (!sh || sh.getLastRow()<2) throw new Error("Product Master is empty. Add product records first.");
  const rows = sh.getDataRange().getDisplayValues();
  const headers = rows[0].map(h=>String(h).trim().toLowerCase());
  const key = headers.indexOf("autonumber");
  if (key<0) throw new Error("Product Master is missing autonumber column.");
  for (let i=1;i<rows.length;i++) if (String(rows[i][key]).trim()===value) {
    const product={}; headers.forEach((h,j)=>product[h]=rows[i][j]||"");
    return {product};
  }
  throw new Error("No product found for autonumber: "+value);
}

function save_(p) {
  ["sessionID","scannedBy","auditor","autonumber","actualQuantity","category"].forEach(k=>{
    if (p[k]===undefined || String(p[k]).trim()==="") throw new Error("Missing required field: "+k);
  });
  const actualQty=Number(p.actualQuantity);
  if (!Number.isFinite(actualQty)||actualQty<0) throw new Error("Actual quantity must be a valid non-negative number.");

  const sh=SpreadsheetApp.getActiveSpreadsheet().getSheetByName(CONFIG.INVENTORY);
  if (!sh) throw new Error("Cut Goods Inventory sheet is missing. Run setupInventorySystem().");

  // Ensure every required transaction column exists, without changing the user's existing column order.
  ensureSheet_(SpreadsheetApp.getActiveSpreadsheet(), CONFIG.INVENTORY, CONFIG.INVENTORY_HEADERS);
  const lastCol=sh.getLastColumn();
  const headers=sh.getRange(1,1,1,lastCol).getDisplayValues()[0];
  const normalized=headers.map(normalizeHeader_);
  const col=(name)=>normalized.indexOf(normalizeHeader_(name));

  // Duplicate check uses header names, not fixed column positions.
  const sessionCol=col("sessionID"), autoCol=col("autonumber");
  if (sh.getLastRow()>1 && sessionCol>=0 && autoCol>=0) {
    const existing=sh.getRange(2,1,sh.getLastRow()-1,lastCol).getDisplayValues();
    for(let i=0;i<existing.length;i++) {
      if(String(existing[i][sessionCol]).trim()===String(p.sessionID).trim() &&
         String(existing[i][autoCol]).trim()===String(p.autonumber).trim()) {
        return {duplicate:true,message:"This autonumber has already been saved in this session."};
      }
    }
  }

  // Build the row by header name so values remain correct even if columns were rearranged.
  const values={
    "timestamp":new Date(), "sessionID":p.sessionID, "scannedBy":p.scannedBy,
    "auditor":p.auditor, "autonumber":p.autonumber, "jonumber":p.jonumber||"",
    "style":p.style||"", "bundle number":p.bundleNumber||"",
    "master quantity":p.masterQuantity===undefined?"":p.masterQuantity,
    "actual quantity":actualQty, "size":p.size||"", "color":p.color||"",
    "unit":p.unit||"", "conumber":p.conumber||"", "category":p.category,
    "line":p.line||"", "remarks":p.remarks||""
  };
  const row=new Array(lastCol).fill("");
  Object.keys(values).forEach(name=>{
    const index=col(name);
    if(index>=0) row[index]=values[name];
  });
  sh.getRange(sh.getLastRow()+1,1,1,lastCol).setValues([row]);
  return {saved:true,message:"Inventory count saved successfully. All product and count fields were written to their matching columns."};
}

function normalizeHeader_(value) {
  return String(value||"").toLowerCase().replace(/[^a-z0-9]/g,"");
}

function records_(p) {
  const auditor=String(p.auditor||"").trim();
  if(!auditor) throw new Error("Auditor name is required.");
  const sh=SpreadsheetApp.getActiveSpreadsheet().getSheetByName(CONFIG.INVENTORY);
  if(!sh||sh.getLastRow()<2) return {records:[]};
  const data=sh.getDataRange().getValues(), headers=data[0].map(x=>String(x).trim().toLowerCase()), col=headers.indexOf("auditor"), out=[];
  for(let i=1;i<data.length;i++) if(String(data[i][col]).trim().toLowerCase()===auditor.toLowerCase()) {
    const obj={}; headers.forEach((h,j)=>{const v=data[i][j];obj[h]=v instanceof Date?Utilities.formatDate(v,Session.getScriptTimeZone(),"yyyy-MM-dd HH:mm:ss"):v;}); out.push(obj);
  }
  return {records:out.reverse()};
}
function json_(o){return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);}
