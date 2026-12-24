from pathlib import Path
for name in ['.gitignore','index.html','src/app.js','test/ui-smoke.js']:
 p=Path(name);s=p.read_text(encoding='utf-8-sig');p.write_text(s.rstrip()+'\n',encoding='utf8')
