// Only the existing tab heartbeat is permitted alongside login in the
// read-only report. Unknown fields, URLs and non-POST mutations still fail.
export function commercialReadOnlyRequest(request,origin){
 const method=request.method(),url=request.url();
 if(method==='GET'||method==='HEAD')return true;
 if(method!=='POST')return false;
 if(url===origin+'/api/v2/auth/session')return true;
 if(url!==origin+'/api/v2/usage/pulse')return false;
 let body;
 try{body=JSON.parse(request.postData());}catch{return false;}
 const uuid=id=>typeof id==='string'&&/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id);
 return body!==null&&typeof body==='object'&&Object.keys(body).sort().join(',')==='active,clientId,roundId'&&
  typeof body.active==='boolean'&&uuid(body.clientId)&&(body.roundId===null||uuid(body.roundId));
}
