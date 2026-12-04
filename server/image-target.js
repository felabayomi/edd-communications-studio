'use strict';
const PUBLIC_SITE_ID='81f10d31-ac38-41ca-8605-443e63d025a6';
const PUBLIC_ORIGIN='https://gorgeous-starburst-efcdd3.netlify.app';
function imageTarget(env=process.env){
 const local={store:{name:'email-images',consistency:'strong'},origin:''};
 if(env.PUBLIC_IMAGE_UPLOADS!=='true')return local;
 if(!env.NETLIFY_IMAGE_TOKEN)throw new Error('Public image hosting is not configured.');
 return {store:{...local.store,siteID:PUBLIC_SITE_ID,token:env.NETLIFY_IMAGE_TOKEN},origin:PUBLIC_ORIGIN};
}
module.exports={PUBLIC_SITE_ID,PUBLIC_ORIGIN,imageTarget};
