from pathlib import Path
import hashlib,zipfile,os,time,tempfile,subprocess,json
root=Path(__file__).resolve().parents[1]
out=root/'dist/RICO-独立Bot与训练工程.zip'
files={p.relative_to(root).as_posix():p for p in root.iterdir() if p.name in ['README.md','使用说明.txt','build.js','example-bot.cjs','CHANGELOG.md','.gitattributes','.gitignore']}
for sub,pats in {'docs':['*.html','.nojekyll','assets/*.png'],'dist':['*.html','*.cjs','*.json'],'ui':['*.html','*.js','*.css'],'engine':['*.js'],'reports':['**/*.json','*.csv'],'training':['*.js','*.py'],'qa':['*.js','*.py']}.items():
 for pat in pats:
  for p in (root/sub).glob(pat):
   if p.is_file() and not p.is_symlink():files[p.relative_to(root).as_posix()]=p
assert len(files)>50
manifest={n:hashlib.sha256(p.read_bytes()).hexdigest() for n,p in files.items()}
with zipfile.ZipFile(out,'w',zipfile.ZIP_DEFLATED,compresslevel=8) as z:
 for n,p in sorted(files.items()):z.write(p,'RICO/'+n)
 z.writestr('RICO/SHA256SUMS.txt','\n'.join(value+'  '+k for k,value in sorted(manifest.items()))+'\n')
trial=Path(tempfile.mkdtemp(prefix='rico-local-test-'))
with zipfile.ZipFile(out) as z:
 assert not z.testzip()
 assert all((trial/n).resolve().is_relative_to(trial) for n in z.namelist())
 z.extractall(trial)
proj=trial/'RICO'
assert all(hashlib.sha256((proj/n).read_bytes()).hexdigest()==h for n,h in manifest.items())
def run(*a):
 return subprocess.check_output(['node',*a],cwd=proj,encoding='utf8')
print(run('qa/verify.js'))
print(run('qa/parity.js'))
x=json.loads(run('dist/rico.cjs','--vs','./example-bot.cjs','--maps','8','--seed','990'))
assert x['games']==16
print('Example adapter in unpacked folder',x['wins'],x['draws'],x['losses'])
print(run('build.js'))
for name in ['dist/rico.cjs','dist/RICO-坦克对练.html','dist/rico-policy.json']:
 assert hashlib.sha256((proj/name).read_bytes()).hexdigest()==manifest[name],name
print(len(files),'files','ZIP',out.stat().st_size,'bytes. Rebuild identical.')
