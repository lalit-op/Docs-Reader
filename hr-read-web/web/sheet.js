'use strict';

window.hrSheet = (() => {
 const column = index => {
  let name='';
  for (let n=index+1;n>0;n=Math.floor((n-1)/26)) name=String.fromCharCode(65+(n-1)%26)+name;
  return name;
 };
 const coordinate = address => {
  const match=/^([A-Z]{1,2})([1-9]\d{0,2})$/.exec(address);
  if (!match) throw Error('#REF!');
  const col=[...match[1]].reduce((n,char)=>n*26+char.charCodeAt(0)-64,0)-1;
  return [col,Number(match[2])-1];
 };
 const error = symbol => {throw Error(symbol);};
 function evaluator(cells) {
  const cache=new Map(), stack=new Set();
  function value(address) {
   if (cache.has(address)) return cache.get(address);
   if (stack.has(address)) return error('#CYCLE!');
   const raw=String(cells[address]??'');
   if (!raw.startsWith('=')) return raw.trim()!==''&&Number.isFinite(Number(raw))?Number(raw):raw;
   if (stack.size>=64) return error('#LIMIT!');
   stack.add(address);
   try {
    const result=formula(raw.slice(1));
    cache.set(address,result);
    return result;
   } finally {stack.delete(address);}
  }
  function formula(source) {
   const input=source.toUpperCase().replace(/\s/g,'');
   const tokens=input.match(/\d+(?:\.\d*)?|\.\d+|[A-Z]+[0-9]*|[()+*/,:-]/g)||[];
   if (!tokens.length||tokens.length>160||tokens.join('')!==input) return error('#FORMULA!');
   let cursor=0;
   const accept=token=>tokens[cursor]===token?(cursor++,true):false;
   const expect=token=>{if(!accept(token)) error('#FORMULA!');};
   const number=n=>{
    if (n==='') return 0;
    if (typeof n==='number'&&Number.isFinite(n)) return n;
    return error('#VALUE!');
   };
   function atom() {
    if (accept('-')) return -number(atom());
    if (accept('+')) return number(atom());
    if (accept('(')) {const n=add();expect(')');return n;}
    const token=tokens[cursor++];
    if (!token) return error('#FORMULA!');
    if (/^[\d.]/.test(token)) return Number(token);
    if (/^[A-Z]{1,2}\d+$/.test(token)) {coordinate(token);return value(token);}
    if (!['SUM','AVERAGE','MIN','MAX','COUNT'].includes(token)) return error('#NAME?');
    expect('(');
    const args=[];
    do {
     if (/^[A-Z]{1,2}\d+$/.test(tokens[cursor]||'')&&tokens[cursor+1]===':') {
      const [x,y]=coordinate(tokens[cursor]);const [x2,y2]=coordinate(tokens[cursor+2]||'');cursor+=3;
      if ((Math.abs(x2-x)+1)*(Math.abs(y2-y)+1)>12000) return error('#LIMIT!');
      for (let r=Math.min(y,y2);r<=Math.max(y,y2);r++) {
       for (let c=Math.min(x,x2);c<=Math.max(x,x2);c++) args.push(value(column(c)+(r+1)));
      }
     } else {args.push(add());}
    } while (accept(','));
    expect(')');
    const nums=args.filter(n=>typeof n==='number');
    const total=nums.reduce((a,b)=>a+b,0);
    if (token==='SUM') return total;
    if (token==='COUNT') return nums.length;
    if (token==='AVERAGE') return nums.length?total/nums.length:error('#DIV/0!');
    if (token==='MIN') return nums.length?Math.min(...nums):0;
    return nums.length?Math.max(...nums):0;
   }
   function product() {
    let a=atom();
    while (['*','/'].includes(tokens[cursor])) {
     const op=tokens[cursor++],b=number(atom());
     if (op==='/'&&b===0) return error('#DIV/0!');
     a=op==='*'?number(a)*b:number(a)/b;
    }
    return a;
   }
   function add() {
    let a=product();
    while (['+','-'].includes(tokens[cursor])) {
     const op=tokens[cursor++],b=number(product());a=op==='+'?number(a)+b:number(a)-b;
    }
    return a;
   }
   const n=add();
   if (cursor!==tokens.length) return error('#FORMULA!');
   if (typeof n==='number'&&!Number.isFinite(n)) return error('#NUM!');
   return n;
  }
  return address=>{try {return value(address);}catch(e){return e.message;}};
 }
 async function xlsx(book) {
  const zip=new JSZip();
  const ns='http://schemas.openxmlformats.org';
  const rel=ns+'/officeDocument/2006/relationships';
  const pkg=ns+'/package/2006/relationships';
  const type='application/vnd.openxmlformats-officedocument.spreadsheetml.';
  const esc=value=>String(value).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g,'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
  zip.file('[Content_Types].xml','<Types xmlns="'+ns+'/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="'+type+'sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="'+type+'worksheet+xml"/></Types>');
  zip.file('_rels/.rels','<Relationships xmlns="'+pkg+'"><Relationship Id="rId1" Type="'+rel+'/officeDocument" Target="xl/workbook.xml"/></Relationships>');
  zip.file('xl/_rels/workbook.xml.rels','<Relationships xmlns="'+pkg+'"><Relationship Id="rId1" Type="'+rel+'/worksheet" Target="worksheets/sheet1.xml"/></Relationships>');
  zip.file('xl/workbook.xml','<workbook xmlns="'+ns+'/spreadsheetml/2006/main" xmlns:r="'+rel+'"><sheets><sheet name="Sheet 1" sheetId="1" r:id="rId1"/></sheets><calcPr calcMode="auto"/></workbook>');
  const calculate=evaluator(book.cells);
  const entries=Array.from({length:book.rows},(_,row)=>{
   const cells=Array.from({length:book.cols},(_,col)=>{
    const address=column(col)+(row+1),raw=book.cells[address];
    if (!raw) return '';
    const result=calculate(address);
    if (raw.startsWith('=') && typeof result==='number') return '<c r="'+address+'"><f>'+esc(raw.slice(1))+'</f><v>'+result+'</v></c>';
    if (typeof result==='number') return '<c r="'+address+'"><v>'+result+'</v></c>';
    return '<c r="'+address+'" t="inlineStr"><is><t xml:space="preserve">'+esc(raw)+'</t></is></c>';
   }).join('');
   return cells?'<row r="'+(row+1)+'">'+cells+'</row>':'';
  }).join('');
  zip.file('xl/worksheets/sheet1.xml','<worksheet xmlns="'+ns+'/spreadsheetml/2006/main"><sheetData>'+entries+'</sheetData></worksheet>');
  return zip.generateAsync({type:'blob',compression:'DEFLATE',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
 }
 return {column,coordinate,evaluator,xlsx};
})();
