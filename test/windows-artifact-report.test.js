import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';
import reporter from '../scripts/windows-artifact-report.cjs';
const file=path.resolve('artifacts/internal-2026-10-23-r2/windows/Bedrock-UI-Studio-0.7.14-beta.3-windows-x64.exe');let available=false;try{await fs.access(file);available=true;}catch{}
test('actual unsigned internal EXE reports its hash and publisher status without asserting malware safety or SmartScreen reputation',{skip:process.platform!=='win32'||!available},async()=>{
 const before=await fs.stat(file),report=await reporter.inspectWindowsArtifact(file);assert.equal(report.sha256,'06503932798c518a6a98a8c1e24f26818c01ea0beb192cc52752fd919990bd1d');assert.equal(report.size,116927219);assert.equal(report.peArchitecture,'x86');assert.equal(report.authenticode.status,'NotSigned');assert.equal(report.verifiedPublisher,null);assert.equal(report.malwareScan.performed,false);assert.match(report.smartScreenReputation,/Não avaliada/);const after=await fs.stat(file);assert.equal(after.mtimeMs,before.mtimeMs);assert.equal(after.size,before.size);
 const payload=await reporter.inspectWindowsArtifact(path.join(path.dirname(file),'win-unpacked/Bedrock UI Studio.exe'));assert.equal(payload.peArchitecture,'x64');assert.equal(payload.authenticode.status,'NotSigned');assert.equal(payload.verifiedPublisher,null);
});
test('rejects non-PE input before signature inspection and preserves paths containing shell metacharacters',{skip:process.platform!=='win32'},async()=>{
 const temp=await fs.mkdtemp(path.join(os.tmpdir(),'studio-artifact-report-'));try{const file=path.join(temp,"literal '$name;test.exe");await fs.writeFile(file,'not a PE file');await assert.rejects(reporter.inspectWindowsArtifact(file),/PE valide|PE válido|out of range/i);assert.equal(await fs.readFile(file,'utf8'),'not a PE file');}finally{await fs.rm(temp,{recursive:true,force:true});}
});
