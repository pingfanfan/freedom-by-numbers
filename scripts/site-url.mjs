export function normalizeSiteUrl(value){
  const url=new URL(value);
  if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash)throw new Error('siteUrl must use HTTPS without credentials, query or fragment.');
  if(!url.pathname.endsWith('/'))url.pathname+='/';
  return url;
}
