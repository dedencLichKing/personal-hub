'use strict';
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const zlib=require('node:zlib');
const os=require('node:os');
const {execFileSync}=require('node:child_process');
// The restricted identity list is represented numerically, never echoed in reports.
const blocked=[[120,104,115],[120,105,97,111,104,111,110,103,115,104,117],[119,101,105,122,104,101,110,103,121,105],[39759,27491,20041]].map(a=>String.fromCodePoint(...a));
const forbidden=new RegExp(blocked.join('|'),'iu');
const ignored=new Set(['.git','node_modules','.DS_Store']);
const binary=/\.(?:png|webp|jpe?g|mp4|wav|pdf|zip|gz)$/i;
function problems(text){
  const result=[];
  if(forbidden.test(text.normalize('NFKC')))result.push('restricted identity');
  if(/\/(?:Users|home|private)\/[\w.-]+|[A-Z]:\\Users\\|\b(?:10\.(?:\d+\.){2}\d+|192\.168\.\d+\.\d+)\b/i.test(text))result.push('local environment');
  if(/\bgh[pousr]_[a-zA-Z0-9]{20,}|\bgithub_pat_[a-zA-Z0-9_]{20,}|-----BEGIN [\w ]*PRIVATE KEY-----|\bAKIA[A-Z0-9]{16}\b|https?:\/\/[^\s/]+:[^\s/@]+@/.test(text))result.push('credential');
  const emails=text.match(/\b[\w.+-]+@[\w.-]+\.[a-z]{2,}\b/gi)||[];
  if(emails.some(e=>e!=='28124734+dedencLichKing@users.noreply.github.com'))result.push('unapproved email');
  return result;
}
function metadata(data,name){
  const ext=path.extname(name).toLowerCase();
  const out=[];
  if(ext==='.png'){
    for(let i=8;i+12<=data.length;){
      const n=data.readUInt32BE(i),type=data.toString('ascii',i+4,i+8);if(i+n+12>data.length)throw Error('invalid PNG');
      const body=data.subarray(i+8,i+8+n);
      if(['tEXt','iTXt','eXIf','iCCP','zTXt'].includes(type)){
        out.push(body.toString('utf8'),body.toString('utf16le'));
        if(type==='zTXt'||type==='iCCP'){const k=body.indexOf(0);out.push(zlib.inflateSync(body.subarray(k+2)).toString('utf8'));}
      }
      i+=n+12;
    }
  }else if(ext==='.webp'){
    for(let i=12;i+8<=data.length;){
      const n=data.readUInt32LE(i+4),type=data.toString('ascii',i,i+4);
      if(n>data.length-i-8)throw Error('invalid WebP');
      if(['EXIF','XMP ','ICCP'].includes(type)){const b=data.subarray(i+8,i+8+n);out.push(b.toString('utf8'),b.toString('utf16le'));}
      i+=8+n+(n%2);
    }
  }else if(ext==='.jpg'||ext==='.jpeg'){
    for(let i=2;i+4<data.length;){
      if(data[i]!==255)break;const tag=data[i+1];if(tag===218||tag===217)break;
      const n=data.readUInt16BE(i+2);if(n<2||i+n+2>data.length)throw Error('invalid JPEG');
      if(tag>=225&&tag<=239||tag===254){const b=data.subarray(i+4,i+2+n);out.push(b.toString('utf8'),b.toString('utf16le'));}
      i+=2+n;
    }
  }else if(ext==='.mp4'||ext==='.wav'){
    const r=JSON.parse(execFileSync('ffprobe',['-v','error','-show_entries','format_tags:stream_tags','-of','json',name],{encoding:'utf8',stdio:['ignore','pipe','pipe']}));
    out.push(JSON.stringify(r));
  }else throw Error('unsupported binary metadata');
  return out.join('\n');
}
function inspect(data,name,mediaPath=name){
  return [...problems(name),...problems(binary.test(name)?metadata(data,mediaPath):data.toString('utf8'))];
}
function scan(root,{source=false}={}){
  const result=[];
  function walk(dir){
    for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
      if(source&&ignored.has(entry.name))continue;
      const file=path.join(dir,entry.name),name=path.relative(root,file);
      if(entry.isSymbolicLink()){result.push(name+' [symbolic link]');continue;}
      if(entry.isDirectory()){walk(file);continue;}
      if(source&&(name==='promo/soundtrack.wav'||name==='promo/contact-sheet.jpg'||name==='promo/render-result.json'))continue;
      try{for(const kind of new Set(inspect(fs.readFileSync(file),name,file)))result.push(name+' ['+kind+']');}
      catch{result.push(name+' [metadata inspection failed]');}
    }
  }
  walk(root);
  return result;
}
function history(root){
  const git=args=>execFileSync('git',args,{cwd:root,maxBuffer:160*1024*1024});
  const result=[];
  const log=git(['log','--all','--format=%an <%ae> %cn <%ce>%n%B']).toString();
  if(problems(log).length)result.push('Git commit identity or message failed');
  const seen=new Set();
  for(const line of git(['rev-list','--objects','--all']).toString().trim().split('\n')){
    const space=line.indexOf(' ');if(space<0)continue;const oid=line.slice(0,space),name=line.slice(space+1);
    if(seen.has(oid))continue;seen.add(oid);
    if(git(['cat-file','-t',oid]).toString().trim()!=='blob')continue;
    try{
      const data=git(['cat-file','blob',oid]);
      if(binary.test(name)){
        const folder=fs.mkdtempSync(path.join(os.tmpdir(),'hub-media-audit-'));
        try{
          const file=path.join(folder,'media'+path.extname(name));fs.writeFileSync(file,data);
          for(const p of new Set(inspect(data,name,file)))result.push('Git media '+name+' ['+p+']');
        }finally{fs.rmSync(folder,{recursive:true,force:true});}
      }else for(const p of new Set(inspect(data,name)))result.push('Git blob '+name+' ['+p+']');
    }catch{result.push('Git object inspection failed');}
  }
  return result;
}
if(require.main===module){
  const root=path.resolve(process.argv.find(a=>a!==process.argv[0]&&a!==process.argv[1]&&!a.startsWith('--'))||'.');
  const result=scan(root,{source:true});
  if(process.argv.includes('--history'))result.push(...history(root));
  if(result.length){for(const row of [...new Set(result)])console.error(row);process.exitCode=1;}
  else console.log('Privacy scan passed'+(process.argv.includes('--history')?' including Git history':''));
}
module.exports={scan,history,problems,metadata};
