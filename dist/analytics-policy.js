// No financial values or free-form user input are accepted by the event API.
export const ANALYTICS_EVENTS=Object.freeze(['calculator_used','export_image','share_tool','view_milestones','view_matrix_state','change_rate_mode']);
export function eventPayload(name, origin, pathname){
  if(!ANALYTICS_EVENTS.includes(name))return null;
  const page=new URL(pathname,origin);
  return {name,parameters:{page_location:page.origin+page.pathname,page_path:page.pathname}};
}
export function isTrackingBlocked(browser){
  return browser.globalPrivacyControl===true||browser.doNotTrack==='1'||browser.doNotTrack==='yes';
}
