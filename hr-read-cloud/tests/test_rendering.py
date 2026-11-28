"""Actual renderer integration test with generated, non-sensitive documents."""
import io, json, os, subprocess, sys, tempfile, unittest
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.error import HTTPError
from PIL import Image
from reportlab.pdfgen import canvas
from docx import Document
from openpyxl import Workbook
from pptx import Presentation
from pptx.util import Inches

ROOT=Path(__file__).resolve().parents[1]
class RendererTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.proc=subprocess.Popen([sys.executable,str(ROOT/'desktop/server.py'),'--no-browser'],stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
        cls.url=cls.proc.stdout.readline().strip().rstrip('/')
        if not cls.url.startswith('http://127.0.0.1:'): raise RuntimeError('Local renderer startup failed')
        cls.tmp=tempfile.TemporaryDirectory();cls.dir=Path(cls.tmp.name)
        pdf=canvas.Canvas(str(cls.dir/'sample.pdf'));pdf.drawString(72,720,'HR Read PDF, first page');pdf.showPage();pdf.drawString(72,720,'Second page');pdf.save()
        doc=Document();doc.add_heading('HR Read Word',0);doc.add_paragraph('An integrated local Office renderer.');table=doc.add_table(rows=2,cols=2);table.cell(0,0).text='Heading';table.cell(1,1).text='Table content';doc.save(cls.dir/'sample.docx')
        book=Workbook();sheet=book.active;sheet['A1']='HR Read Excel';sheet['B2']=123;sheet['C2']='=B2*2';book.save(cls.dir/'sample.xlsx')
        ppt=Presentation();slide=ppt.slides.add_slide(ppt.slide_layouts[5]);slide.shapes.title.text='HR Read PowerPoint';box=slide.shapes.add_textbox(Inches(1),Inches(2),Inches(6),Inches(1));box.text_frame.text='Text in original slide coordinates';ppt.save(cls.dir/'sample.pptx')
    @classmethod
    def tearDownClass(cls):
        cls.proc.terminate();cls.proc.wait(timeout=10);cls.tmp.cleanup();cls.proc.stdout.close();cls.proc.stderr.close()
    def fetch(self,path,method='GET',data=None,ext=None):
        headers={'X-HR-Local':'1'}
        if ext: headers['X-HR-Format']=ext
        with urlopen(Request(self.url+path,data=data,method=method,headers=headers),timeout=110) as r:return r.read(),r.headers.get_content_type()
    def test_status_and_origin(self):
        result=json.loads(self.fetch('/render/status')[0]);self.assertTrue(result['ok']);self.assertTrue(result['office'])
        with self.assertRaises(HTTPError) as ctx:urlopen(self.url+'/render/status')
        self.assertEqual(ctx.exception.code,403)
    def test_real_documents(self):
        for ext in ('pdf','docx','xlsx','pptx'):
            with self.subTest(ext=ext):
                result=json.loads(self.fetch('/render/open','POST',(self.dir/f'sample.{ext}').read_bytes(),ext)[0]);self.assertGreaterEqual(result['pages'],1)
                if ext=='pdf': self.assertEqual(result['pages'],2)
                data,mime=self.fetch(f'/render/{result["id"]}/1/125');self.assertEqual(mime,'image/png');image=Image.open(io.BytesIO(data)).convert('RGB');self.assertGreater(image.width,200);self.assertGreater(image.height,200);self.assertLess(image.getextrema()[0][0],230) # nonblank raster
                if ext=='pdf':self.assertNotEqual(data,self.fetch(f'/render/{result["id"]}/2/125')[0])
                self.fetch('/render/'+result['id'],'DELETE');print(f'{ext}: {result["pages"]} page(s), {image.size[0]} × {image.size[1]} rendered',flush=True)
    def test_invalid_document(self):
        with self.assertRaises(HTTPError):self.fetch('/render/open','POST',b'not a PDF','pdf')
if __name__=='__main__': unittest.main(verbosity=2)
