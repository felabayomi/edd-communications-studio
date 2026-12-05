const {test}=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {imageTarget,PUBLIC_SITE_ID,PUBLIC_ORIGIN}=require('../server/image-target');
const {preserve,safePath}=require('../public-image-site/build-site.cjs');
const images=require('../server/email-images'),client=require('../image-hosting');
test('public image storage is opt-in, server-only and fails closed when not configured',()=>{
 assert.equal(imageTarget({}).origin,'');
 assert.throws(()=>imageTarget({PUBLIC_IMAGE_UPLOADS:'true'}),/not configured/);
 const target=imageTarget({PUBLIC_IMAGE_UPLOADS:'true',NETLIFY_IMAGE_TOKEN:'test-only'});
 assert.equal(target.store.siteID,PUBLIC_SITE_ID);assert.equal(target.store.token,'test-only');assert.equal(target.origin,PUBLIC_ORIGIN);
 assert.equal(client.hostedKey(PUBLIC_ORIGIN+'/email-images/2026/12/photo.png','https://eddcomstudio.com'),'2026/12/photo.png');
 assert.equal(client.hostedKey('https://evil.example/email-images/photo.png','https://eddcomstudio.com'),'');
});
test('upload returns public-site URL while preserving role checks and owner metadata',async()=>{
 const bytes=new Uint8Array([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]);let saved;
 const getStore=()=>({set:async(key,data,options)=>{saved={key,data,options};}});
 const req=()=>new Request('https://eddcomstudio.com/api/email-images',{method:'POST',headers:{'Content-Type':'image/png'},body:bytes});
 const api=images.createApiHandler({getStore,getUser:async()=>({id:'editor-1',roles:['editor']}),getPublicOrigin:()=>PUBLIC_ORIGIN,isProduction:()=>true});
 const response=await api(req());assert.equal(response.status,201);const {image}=await response.json();
 assert.equal(new URL(image.url).origin,PUBLIC_ORIGIN);assert.equal(image.preview,false);assert.equal(saved.options.metadata.ownerId,'editor-1');
 const denied=images.createApiHandler({getStore,getUser:async()=>null,getPublicOrigin:()=>PUBLIC_ORIGIN});
 assert.equal((await denied(req())).status,401);
 const file=images.createFileHandler({getStore:()=>({get:async()=>bytes.buffer})});
 const publicResponse=await file(new Request(image.url));assert.equal(publicResponse.status,200);assert.equal(publicResponse.headers.get('content-type'),'image/png');
 await client.verify(image.url,{fetcher:async()=>publicResponse});
});
function fixture({badDigest=false,changedDeploy=false,failedDownload=false}={}){
 const bytes=Buffer.from('legacy image bytes'),sha=crypto.createHash('sha1').update(bytes).digest('hex'),id='abcdefabcdefabcdefabcdef',origin='https://'+id+'--gorgeous-starburst-efcdd3.netlify.app';
 const calls=[],written=[];let siteCalls=0;
 const fetcher=async(url,options)=>{
  calls.push({url:String(url),options});
  if(String(url).endsWith('/files'))return new Response(JSON.stringify([{path:'/Old Photo.jpg',sha:badDigest?'0'.repeat(40):sha},{path:'/netlify.toml',sha}]));
  if(String(url).startsWith('https://api.netlify.com/'))return new Response(JSON.stringify({id:PUBLIC_SITE_ID,name:'gorgeous-starburst-efcdd3',published_deploy:{id:changedDeploy&&++siteCalls>1?'different':id,deploy_ssl_url:'https://main--gorgeous-starburst-efcdd3.netlify.app'}}));
  return new Response(bytes,{status:failedDownload?404:200});
 };
 return {calls,written,fetcher,writeFile:async(name,data)=>written.push({name,data})};
}
test('legacy files keep exact filenames and bytes; tokens are never sent to public URLs',async()=>{
 const t=fixture(),result=await preserve({token:'test-only',siteID:PUBLIC_SITE_ID,fetcher:t.fetcher,writeFile:t.writeFile});
 assert.equal(result.length,1);assert(!t.calls.some(c=>c.url.endsWith('/netlify.toml')));assert.equal(t.written[0].name,'Old Photo.jpg');assert.equal(t.written[0].data.toString(),'legacy image bytes');
 assert(t.calls.some(c=>c.url.startsWith('https://abcdefabcdefabcdefabcdef--gorgeous-starburst-efcdd3.netlify.app/')));
 const download=t.calls.find(c=>c.url.includes('--gorgeous-starburst'));assert(download.url.endsWith('/Old%20Photo.jpg'));assert.equal(download.options.headers,undefined);
 assert(t.calls.filter(c=>c.url.startsWith('https://api.netlify.com/')).every(c=>c.options.headers.Authorization==='Bearer test-only'));
});
test('wrong project, missing token, missing files, digest errors and concurrent deploys stop publication',async()=>{
 await assert.rejects(preserve({token:'x',siteID:'wrong',fetcher:()=>{throw Error('Should not fetch');}}),/Wrong Netlify/);
 await assert.rejects(preserve({siteID:PUBLIC_SITE_ID}),/NETLIFY_IMAGE_TOKEN/);
 for(const config of [{badDigest:true},{failedDownload:true},{changedDeploy:true}]){
  const t=fixture(config);await assert.rejects(preserve({token:'test-only',siteID:PUBLIC_SITE_ID,fetcher:t.fetcher,writeFile:t.writeFile}),/stopped|changed/);
 }
 for(const name of ['../escape','x/../escape','x\\\\escape','/.netlify/secret'])assert.throws(()=>safePath(name),/Unsafe/);
});
