import {siteConfig} from './runtime-config.js';
import {eventPayload,isTrackingBlocked} from './analytics-policy.js';

const CHOICE_KEY='freedom-analytics-choice-v1';
let activated=false;
export const trackingConfigured=Boolean(siteConfig.analytics.cloudflareToken||siteConfig.analytics.ga4MeasurementId);
export const trackingBlocked=isTrackingBlocked(navigator);
export function analyticsChoice(){try{return localStorage.getItem(CHOICE_KEY);}catch{return null;}}
function gtag(){window.dataLayer=window.dataLayer||[];window.dataLayer.push(arguments);}

function activate(){
  if(activated||trackingBlocked||!trackingConfigured||analyticsChoice()!=='yes')return;
  activated=true;
  const {cloudflareToken,ga4MeasurementId}=siteConfig.analytics;
  if(cloudflareToken){
    const script=document.createElement('script');script.type='module';script.src='https://static.cloudflareinsights.com/beacon.min.js';script.defer=true;
    script.dataset.cfBeacon=JSON.stringify({token:cloudflareToken,spa:false});document.head.append(script);
  }
  if(ga4MeasurementId){
    window[`ga-disable-${ga4MeasurementId}`]=false;
    gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'granted'});
    gtag('js',new Date());
    gtag('config',ga4MeasurementId,{send_page_view:false,allow_google_signals:false,allow_ad_personalization_signals:false,page_location:location.origin+location.pathname,page_referrer:safeReferrer()});
    const script=document.createElement('script');script.async=true;script.src=`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ga4MeasurementId)}`;document.head.append(script);
    gtag('event','page_view',{page_location:location.origin+location.pathname,page_referrer:safeReferrer(),page_title:document.title});
  }
}
function safeReferrer(){try{return document.referrer?new URL(document.referrer).origin:'';}catch{return '';}}

export function setAnalyticsChoice(allowed){
  let stored=true;
  try{localStorage.setItem(CHOICE_KEY,allowed?'yes':'no');}catch{stored=false;}
  if(allowed&&!stored)return false;
  if(allowed)activate();
  else if(activated){
    if(siteConfig.analytics.ga4MeasurementId){
      window[`ga-disable-${siteConfig.analytics.ga4MeasurementId}`]=true;
      gtag('consent','update',{analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
    }
    // A reload stops periodic beacons that are already loaded. Financial data
    // remains in its separate localStorage entry.
    location.reload();
  }
  return stored;
}

export function track(name){
  if(!activated||trackingBlocked||analyticsChoice()!=='yes'||!siteConfig.analytics.ga4MeasurementId)return false;
  const payload=eventPayload(name,location.origin,location.pathname);
  if(!payload)return false;
  gtag('event',payload.name,payload.parameters);return true;
}

export function initAnalytics(){activate();}
