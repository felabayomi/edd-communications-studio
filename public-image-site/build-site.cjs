'use strict';
const fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto');
const {PUBLIC_SITE_ID}=require('../server/image-target');
const API='https://api.netlify.com/api/v1';
function safePath(value){
 const name=String(value||'').replace(/^\/+/, '');
 if(!name||name.includes('\\')||name.split('/').some(part=>!part||part==='.'||part==='..')||name.startsWith('.netlify/'))throw new Error('Unsafe legacy file path.');
 return name;
}
async function preserve({token,siteID,fetcher=fetch,writeFile}){
 if(siteID!==PUBLIC_SITE_ID)throw new Error('Wrong Netlify project. Refusing to replace another site.');
 if(!token)throw new Error('Set NETLIFY_IMAGE_TOKEN for Builds before deploying this image site.');
 async function json(url){
  const r=await fetcher(url,{headers:{Authorization:'Bearer '+token},redirect:'error',signal:AbortSignal.timeout(30000)});
  if(!r.ok)throw new Error('Could not read the existing Netlify deployment (HTTP '+r.status+'). Deployment stopped to protect old images.');
  return r.json();
 }
 const site=await json(API+'/sites/'+siteID);
 const deploy=site.published_deploy;
 // deploy_ssl_url can be a mutable branch alias (main--...), not a deploy permalink.
 // Construct the immutable address from the verified project name and deploy ID.
 if(site.id!==PUBLIC_SITE_ID||site.name!=='gorgeous-starburst-efcdd3'||! /^[a-f0-9]{24}$/i.test(deploy?.id||''))throw new Error('Unexpected published deployment identity. Deployment stopped.');
 const origin='https://'+deploy.id+'--'+site.name+'.netlify.app';
 const files=await json(API+'/sites/'+siteID+'/files');
 if(!Array.isArray(files)||!files.length)throw new Error('Empty legacy file inventory. Deployment stopped.');
 const snapshot=[];
 for(const file of files){
  const name=safePath(file.path);
  // Netlify inventories its config file but deliberately does not serve it publicly.
  if(name==='netlify.toml')continue;
  if(!/^[a-f0-9]{40}$/i.test(file.sha))throw new Error('Missing legacy file digest.');
  const url=new URL('/'+name.split('/').map(encodeURIComponent).join('/'),origin);
  const r=await fetcher(url.href,{redirect:'error',signal:AbortSignal.timeout(30000)});
  if(!r.ok)throw new Error('Could not preserve '+name+' (HTTP '+r.status+'). Deployment stopped.');
  const bytes=Buffer.from(await r.arrayBuffer());
  if(crypto.createHash('sha1').update(bytes).digest('hex')!==file.sha.toLowerCase())throw new Error('Legacy file digest changed. Deployment stopped.');
  await writeFile(name,bytes);snapshot.push({path:name,sha:file.sha});
 }
 // The inventory API targets the live site. Refuse a concurrent deployment rather than mix versions.
 const after=await json(API+'/sites/'+siteID);
 if(after.published_deploy?.id!==deploy.id)throw new Error('Published deployment changed during backup. Retry the build.');
 return snapshot;
}
async function build(){
 const target=path.resolve(__dirname,'dist'),expected=path.join(__dirname,'dist');
 if(target!==expected)throw new Error('Invalid build destination.');
 // Stage without deleting the current result. A failed preservation never produces a publishable build.
 const stage=await fs.mkdtemp(path.join(__dirname,'.preserve-'));
 try{
  const inventory=await preserve({token:process.env.NETLIFY_IMAGE_TOKEN,siteID:process.env.SITE_ID,writeFile:async(name,bytes)=>{
   const dest=path.resolve(stage,name);if(!dest.startsWith(stage+path.sep))throw new Error('Invalid output path.');
   await fs.mkdir(path.dirname(dest),{recursive:true});await fs.writeFile(dest,bytes);
  }});
  await fs.rm(target,{recursive:true,force:true});await fs.rename(stage,target);
  console.log('Preserved '+inventory.length+' existing published files with verified SHA-1 digests.');
 }catch(error){await fs.rm(stage,{recursive:true,force:true});throw error;}
}
if(require.main===module)build().catch(error=>{console.error(error.message);process.exitCode=1;});
module.exports={preserve,safePath};
