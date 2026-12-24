const fs=require('node:fs/promises');
const {createReadStream}=require('node:fs');
const {createHash}=require('node:crypto');
const {execFile}=require('node:child_process');
const {promisify}=require('node:util');
const path=require('node:path');
const run=promisify(execFile);
async function inspectWindowsArtifact(filename){
 if(process.platform!=='win32')throw Error('A verificação Authenticode exige Windows.');
 const file=path.resolve(filename),before=await fs.stat(file),handle=await fs.open(file,'r');let machine;
 try{
  const dos=Buffer.alloc(64);await handle.read(dos,0,64,0);const offset=dos.readUInt32LE(60);
  if(dos.toString('ascii',0,2)!=='MZ'||offset>before.size-6)throw Error('Artefato não é um executável PE válido.');
  const pe=Buffer.alloc(6);await handle.read(pe,0,6,offset);if(pe.readUInt32LE(0)!==0x4550)throw Error('Cabeçalho PE não encontrado.');machine=pe.readUInt16LE(4);
 }finally{await handle.close();}
 const hash=createHash('sha256');for await(const chunk of createReadStream(file))hash.update(chunk);
 // Fixed command text; the literal path is transported through the environment,
 // never interpolated into PowerShell code. No signing or security policy changes.
 const command="[Console]::OutputEncoding=[System.Text.UTF8Encoding]::new($false); $ErrorActionPreference='Stop'; $signature=Get-AuthenticodeSignature -LiteralPath $env:STUDIO_ARTIFACT_CHECK_PATH; [PSCustomObject]@{status=[string]$signature.Status;message=$signature.StatusMessage;subject=$signature.SignerCertificate.Subject;thumbprint=$signature.SignerCertificate.Thumbprint;timestampSubject=$signature.TimeStamperCertificate.Subject} | ConvertTo-Json -Compress";
 const env={...process.env,STUDIO_ARTIFACT_CHECK_PATH:file};
 // Node may inherit PowerShell 7's module locations. Windows PowerShell 5 must
 // discover its own built-in security module, without a policy bypass or import
 // from a foreign edition's module directory.
 for(const key of Object.keys(env))if(key.toLowerCase()==='psmodulepath')delete env[key];
 const powershell=path.join(process.env.SystemRoot||'C:/Windows','System32/WindowsPowerShell/v1.0/powershell.exe');
 const result=await run(powershell,['-NoLogo','-NoProfile','-NonInteractive','-Command',command],{env,windowsHide:true,timeout:60000,maxBuffer:65536});
 const signature=JSON.parse(result.stdout.replace(/^\uFEFF/,'').trim()),after=await fs.stat(file);
 if(before.size!==after.size||before.mtimeMs!==after.mtimeMs)throw Error('O executável mudou durante a verificação; gere o relatório novamente.');
 return{schemaVersion:1,generatedAt:new Date().toISOString(),file,size:after.size,sha256:hash.digest('hex'),peArchitecture:machine===0x8664?'x64':machine===0x14c?'x86':machine===0xaa64?'arm64':'0x'+machine.toString(16),architectureScope:'Cabeçalho PE deste arquivo; launcher portátil e aplicativo embutido podem ter arquiteturas diferentes.',authenticode:signature,verifiedPublisher:signature.status==='Valid'?signature.subject:null,smartScreenReputation:'Não avaliada; assinatura válida não garante reputação ou ausência de aviso.',malwareScan:{performed:false,reason:'Verificação de integridade e assinatura; não executa antivírus nem envia arquivos a terceiros.'},distributionStatus:signature.status==='Valid'?'Assinatura válida; reputação não avaliada.':'Sem assinatura válida de editor; não anunciar como executável confiável ou livre de alertas.'};
}
async function writeWindowsArtifactReport(filename){
 const report=await inspectWindowsArtifact(filename);
 await fs.writeFile(report.file+'.security.json',JSON.stringify(report,null,2)+'\n');
 await fs.writeFile(report.file+'.sha256',report.sha256+'  '+path.basename(report.file)+'\n');
 return report;
}
module.exports={inspectWindowsArtifact,writeWindowsArtifactReport};
if(require.main===module)writeWindowsArtifactReport(process.argv[2]||'').then(report=>console.log(JSON.stringify(report))).catch(error=>{console.error(error.message);process.exitCode=1;});
