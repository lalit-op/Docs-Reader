"""Private loopback-only HR Read rendering host. No external viewer or document upload."""
import argparse, atexit, json, mimetypes, os, re, secrets, shutil, signal, subprocess, tempfile, threading, time, webbrowser
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit
from urllib.request import Request, build_opener, HTTPRedirectHandler
from urllib.error import HTTPError
import pypdfium2 as pdfium

WEB = Path(__file__).resolve().parents[1] / 'web'
MAX = 48 * 1024 * 1024
FORMATS = {'pdf','doc','docx','docm','odt','rtf','ppt','pptx','pptm','ppsx','odp','xls','xlsx','xlsm','ods'}
TEMP = tempfile.TemporaryDirectory(prefix='hr-read-')
atexit.register(TEMP.cleanup)
ROOT = Path(TEMP.name)
LOCK = threading.RLock()  # PDFium must not be called concurrently
DOCS = {}
CSP = "default-src 'self'; script-src 'self'; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; font-src 'self' data:; connect-src 'self'; object-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"
GATEWAY = os.environ.get('HR_CLOUD_GATEWAY','').rstrip('/')
if GATEWAY:
    u=urlsplit(GATEWAY)
    if u.scheme!='https' or not u.hostname or u.username or u.password or u.path or u.query or u.fragment: raise ValueError('HR_CLOUD_GATEWAY must be an HTTPS origin')
class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self,*args,**kwargs): return None
OPENER=build_opener(NoRedirect())

def remove(id):
    item=DOCS.pop(id,None)
    if item:
        item['pdf'].close()
        shutil.rmtree(item['folder'],ignore_errors=True)

def prune():
    for id,item in list(DOCS.items()):
        if time.monotonic()-item['last']>900: remove(id)

class Handler(BaseHTTPRequestHandler):
    server_version='HRRead/2.0'
    def log_message(self,*args): pass
    def send(self,status,body=b'',mime='application/json'):
        self.send_response(status);self.send_header('Content-Type',mime);self.send_header('Content-Length',str(len(body)));self.send_header('Cache-Control','no-store');self.send_header('Content-Security-Policy',CSP);self.send_header('X-Content-Type-Options','nosniff');self.send_header('Referrer-Policy','no-referrer');self.send_header('X-Frame-Options','DENY');self.end_headers()
        if self.command!='HEAD': self.wfile.write(body)
    def js(self,data,status=200): self.send(status,json.dumps(data).encode())
    def body(self,limit):
        n=int(self.headers.get('Content-Length','0'))
        if n<0 or n>limit: raise ValueError('File exceeds allowed size')
        b=self.rfile.read(n)
        if len(b)!=n: raise ValueError('Incomplete request')
        return b
    def dispatch(self):
        port=self.server.server_port
        allowed={f'127.0.0.1:{port}',f'localhost:{port}'}
        if self.headers.get('Host') not in allowed or (self.headers.get('Origin') and self.headers['Origin'] not in {f'http://{a}' for a in allowed}): return self.js({'error':'Local origin required'},403)
        u=urlsplit(self.path); p=u.path
        if p.startswith('/render/'):
            if self.headers.get('X-HR-Local')!='1': return self.js({'error':'Local application request required'},403)
            if p=='/render/status' and self.command=='GET': return self.js({'ok':True,'office':bool(shutil.which('soffice') or shutil.which('libreoffice')),'cloud':bool(GATEWAY)})
            if p=='/render/open' and self.command=='POST':
                ext=self.headers.get('X-HR-Format','').lower()
                if ext not in FORMATS: return self.js({'error':'Unsupported rendering format'},400)
                data=self.body(MAX)
                if not data: return self.js({'error':'Empty file'},400)
                with LOCK:
                    prune()
                    if len(DOCS)>=8: remove(min(DOCS,key=lambda k:DOCS[k]['last']))
                    id=secrets.token_hex(24);folder=ROOT/id;folder.mkdir();src=folder/('document.'+ext);src.write_bytes(data)
                    try:
                        if ext!='pdf':
                            engine=shutil.which('soffice') or shutil.which('libreoffice')
                            if not engine: raise ValueError('Install LibreOffice for formatted Office pages')
                            # Isolated profile; macro security level 3 and no automatic external link updates.
                            profile=folder/'profile';user=profile/'user';user.mkdir(parents=True)
                            (user/'registrymodifications.xcu').write_text('<?xml version="1.0" encoding="UTF-8"?><oor:items xmlns:oor="http://openoffice.org/2001/registry"><item oor:path="/org.openoffice.Office.Common/Security/Scripting"><prop oor:name="MacroSecurityLevel" oor:op="fuse"><value>3</value></prop></item><item oor:path="/org.openoffice.Office.Writer/Content/Update"><prop oor:name="Link" oor:op="fuse"><value>0</value></prop></item></oor:items>')
                            subprocess.run([engine,'-env:UserInstallation='+profile.as_uri(),'--headless','--nologo','--nodefault','--norestore','--convert-to','pdf','--outdir',str(folder),str(src)],stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=90,check=True)
                            src=folder/'document.pdf'
                            if not src.is_file(): raise ValueError('Office conversion failed or document is protected')
                        pdf=pdfium.PdfDocument(src)
                        if len(pdf)<1: pdf.close();raise ValueError('No pages found')
                        DOCS[id]={'pdf':pdf,'folder':folder,'last':time.monotonic()}
                        return self.js({'id':id,'pages':len(pdf)})
                    except Exception:
                        shutil.rmtree(folder,ignore_errors=True);raise
            m=re.fullmatch(r'/render/([0-9a-f]{48})(?:/(\d+)(?:/(\d+))?)?',p)
            if not m: return self.js({'error':'Unknown render route'},404)
            id,number,scale=m.groups()
            with LOCK:
                prune();item=DOCS.get(id)
                if not item: return self.js({'error':'Document session expired. Reopen the file.'},404)
                if self.command=='DELETE' and number is None: remove(id);return self.js({'ok':True})
                if self.command!='GET' or number is None or scale is None: return self.js({'error':'Invalid render request'},400)
                index=int(number)-1;scale=max(50,min(250,int(scale)))/100
                if not 0<=index<len(item['pdf']): return self.js({'error':'Invalid page'},400)
                item['last']=time.monotonic();page=item['pdf'][index]
                try:
                    w,h=page.get_size();scale=min(scale,4000/max(w,h), (12_000_000/(w*h))**.5)
                    bitmap=page.render(scale=scale)
                    try:
                        import io
                        out=io.BytesIO();bitmap.to_pil().save(out,format='PNG');return self.send(200,out.getvalue(),'image/png')
                    finally: bitmap.close()
                finally: page.close()
        if p.startswith('/api/'):
            if not GATEWAY: return self.js({'error':'Cloud gateway not configured. Set HR_CLOUD_GATEWAY when starting the local app.'},503)
            if not re.fullmatch(r'/api/(status|health|files(?:/[a-f0-9]{64})?|chunks/[a-f0-9]{64})',p): return self.js({'error':'Unknown cloud route'},404)
            data=self.body(8*1024*1024) if self.command in ('POST','PUT','PATCH') else None
            req=Request(GATEWAY+self.path,data=data,method=self.command,headers={'Authorization':self.headers.get('Authorization',''),'Content-Type':self.headers.get('Content-Type','application/octet-stream')})
            try: res=OPENER.open(req,timeout=90)
            except HTTPError as e: res=e
            with res:
                b=res.read(9*1024*1024+1)
                if len(b)>9*1024*1024: return self.js({'error':'Cloud response too large'},502)
                return self.send(res.status,b,res.headers.get_content_type())
        if self.command not in ('GET','HEAD'): return self.js({'error':'Not found'},404)
        file=(WEB/(p.lstrip('/') or 'index.html')).resolve()
        if WEB not in file.parents or not file.is_file(): return self.js({'error':'Not found'},404)
        return self.send(200,file.read_bytes(),{'.mjs':'text/javascript','.js':'text/javascript','.wasm':'application/wasm'}.get(file.suffix,mimetypes.guess_type(file)[0] or 'application/octet-stream'))
    def handle_request(self):
        try: self.dispatch()
        except (BrokenPipeError,ConnectionResetError): pass
        except ValueError as e: self.js({'error':str(e)},400)
        except Exception as e: self.js({'error':'Rendering failed: '+type(e).__name__},500)
    do_GET=do_POST=do_PUT=do_PATCH=do_DELETE=do_HEAD=handle_request

def main():
    parser=argparse.ArgumentParser();parser.add_argument('--port',type=int,default=0);parser.add_argument('--no-browser',action='store_true');args=parser.parse_args()
    server=ThreadingHTTPServer(('127.0.0.1',args.port),Handler);url=f'http://127.0.0.1:{server.server_port}/';print(url,flush=True)
    if not args.no_browser:
        candidates=[shutil.which(x) for x in ('msedge','google-chrome','chromium','chromium-browser')]
        if os.name=='nt':
            for key in ('PROGRAMFILES(X86)','PROGRAMFILES','LOCALAPPDATA'):
                base=os.environ.get(key)
                if base:
                    candidates.extend(str(Path(base)/p) for p in ('Microsoft/Edge/Application/msedge.exe','Google/Chrome/Application/chrome.exe'))
        browser=next((x for x in candidates if x and Path(x).is_file()),None)
        if browser:
            try: subprocess.Popen([browser,'--app='+url])
            except OSError: webbrowser.open(url)
        else: webbrowser.open(url)
    def stop(signum,frame): raise KeyboardInterrupt
    signal.signal(signal.SIGTERM,stop)
    try: server.serve_forever()
    except KeyboardInterrupt: pass
    finally:
        with LOCK:
            for id in list(DOCS): remove(id)
        server.server_close()
if __name__=='__main__': main()
