exports.handler=async function(event){
 if(event.httpMethod==="OPTIONS")return{statusCode:200,headers:cors(),body:""};
 if(event.httpMethod!=="POST")return{statusCode:405,headers:cors(),body:JSON.stringify({success:false,message:"Method not allowed"})};
 const url=process.env.GAS_WEB_APP_URL;
 if(!url)return{statusCode:500,headers:cors(),body:JSON.stringify({success:false,message:"GAS_WEB_APP_URL is not configured"})};
 try{const r=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:event.body||"{}",redirect:"follow"});return{statusCode:r.ok?200:r.status,headers:{...cors(),"Content-Type":"application/json"},body:await r.text()}}
 catch(e){return{statusCode:502,headers:{...cors(),"Content-Type":"application/json"},body:JSON.stringify({success:false,message:"Could not reach Apps Script: "+e.message})}}
};
function cors(){return{"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"Content-Type","Access-Control-Allow-Methods":"POST, OPTIONS"}}
