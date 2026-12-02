export function validateNotification(data){
  if(!data||typeof data.host!=='string'||typeof data.key!=='string'||!/[a-z0-9]/i.test(data.host)||!/^[A-Za-z0-9-]{8,128}$/.test(data.key))throw new Error('Invalid IndexNow host or verification key.');
  const keyUrl=new URL(data.keyLocation);
  if(keyUrl.protocol!=='https:'||keyUrl.hostname!==data.host||keyUrl.username||keyUrl.password||keyUrl.search||keyUrl.hash||!keyUrl.pathname.endsWith('/'+data.key+'.txt'))throw new Error('Invalid IndexNow verification URL.');
  const scope=new URL('./',keyUrl);
  if(!Array.isArray(data.urlList)||!data.urlList.length||data.urlList.length>10000)throw new Error('Invalid IndexNow URL list.');
  for(const value of data.urlList){
    const url=new URL(value);
    if(url.origin!==scope.origin||!url.pathname.startsWith(scope.pathname)||url.username||url.password||url.search||url.hash)throw new Error('Only canonical URLs within the verified application may be submitted.');
  }
  return {host:data.host,key:data.key,keyLocation:keyUrl.href,urlList:[...new Set(data.urlList)]};
}
