// Offline A4 output. Standard PDF fonts for Latin text, high-resolution
// canvas strips for lines that need browser shaping or fallback fonts.
const encode = s => new TextEncoder().encode(s);
const escapePDF = s => s.replace(/[\\()]/g,'\\$&');
const ink='0.09 0.15 0.26', blue='0.14 0.33 0.77', gray='0.32 0.41 0.52';
const left=46, width=503, bottom=778;

export async function makePDF(sections) {
  const objects=[null,null,null];
  const add=obj=>objects.push(obj)-1;
  for(const face of ['Helvetica','Helvetica-Bold','Courier']) {
    add('<< /Type /Font /Subtype /Type1 /BaseFont /'+face+' /Encoding /WinAnsiEncoding >>');
  }
  const pages=[];
  const canvas=document.createElement('canvas');
  const ctx=canvas.getContext('2d');
  const graphemes=new Intl.Segmenter(undefined,{granularity:'grapheme'});
  let ops=[],images=[],y=0;
  const font=(size,f)=> (f===2?'bold ':'')+size+'px '+(f===3?'"Courier New","Noto Sans Arabic",monospace':'Arial,"Noto Sans Arabic","DejaVu Sans",sans-serif');
  function rect(x,y,w,h,color) {ops.push(color+' rg '+x+' '+(842-y-h)+' '+w+' '+h+' re f\n');}
  function line(text,x,top,size,f=1,color=ink) {
    if (!text) return;
    if (/^[\x20-\x7e\xa0-\xff]*$/.test(text)) {
      // A Latin-1 byte is represented by three octal digits, keeping streams ASCII.
      const safe=escapePDF(text).replace(/[\xa0-\xff]/g,c=>'\\'+c.charCodeAt(0).toString(8));
      ops.push('BT /F'+f+' '+size+' Tf '+color+' rg 1 0 0 1 '+x+' '+(842-top-size)+' Tm ('+safe+') Tj ET\n');
      return;
    }
    const w=width, h=Math.ceil(size*1.6),scale=3;
    canvas.width=w*scale; canvas.height=h*scale;
    ctx.scale(scale,scale);
    ctx.fillStyle='white'; ctx.fillRect(0,0,w,h);
    ctx.fillStyle=color===blue?'#2454c5':'#172842';
    ctx.font=font(size,f);
    const rtl=/^[^\p{L}]*[\u0590-\u08ff]/u.test(text);
    ctx.direction=rtl?'rtl':'ltr'; ctx.textAlign=rtl?'right':'left';
    ctx.fillText(text,rtl?w-1:0,size+1,w-1);
    const raw=atob(canvas.toDataURL('image/jpeg',0.96).split(',')[1]);
    const bytes=Uint8Array.from(raw,c=>c.charCodeAt(0));
    const ref=add(['<< /Type /XObject /Subtype /Image /Width '+canvas.width+' /Height '+canvas.height+
      ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+bytes.length+' >>\nstream\n',bytes,'\nendstream']);
    const name='/Im'+images.length;
    images.push(name+' '+ref+' 0 R');
    ops.push('q '+w+' 0 0 '+h+' '+x+' '+(842-top-h)+' cm '+name+' Do Q\n');
  }
  function finish() {
    const stream=ops.join('');
    const ref=add('<< /Length '+stream.length+' >>\nstream\n'+stream+'endstream');
    pages.push(add('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R >> /XObject << '+images.join(' ')+' >> >> /Contents '+ref+' 0 R >>'));
  }
  function page() {
    if (ops.length) finish();
    ops=[];images=[];
    rect(left,33,4,13,blue);
    line('MARGIN',left+10,33,10,2,blue);
    line('STUDY NOTES',478,33,9,2,gray);
    rect(left,56,width,0.75,'0.82 0.86 0.92');
    rect(left,794,width,0.75,'0.82 0.86 0.92');
    line('Margin',left,805,9,1,gray);
    line('Page '+(pages.length+1),492,805,9,1,gray);
    y=73;
  }
  function space(h) {if (y+h>bottom) page();}
  function paragraph(text,size,f) {
    const step=Math.ceil(size*1.72);
    ctx.setTransform(1,0,0,1,0,0);
    ctx.font=font(size,f);
    const limit=width-14;
    const draw=s=>{
      space(step);
      line(s,left,y,size,f);
      y+=step;
      ctx.setTransform(1,0,0,1,0,0);
      ctx.font=font(size,f);
    };
    for(const raw of text.replace(/\r\n?/g,'\n').replace(/\t/g,'    ').replace(/[\x00-\x08\x0b-\x1f\x7f]/g,'').split('\n')) {
      let buffer='';
      for(const token of raw.match(/\S+| +/g)||[]) {
        if(ctx.measureText(buffer+token).width<=limit) {buffer+=token;continue;}
        if(buffer){draw(buffer);buffer='';}
        if(ctx.measureText(token).width<=limit){buffer=token;continue;}
        for(const {segment} of graphemes.segment(token)) {
          if(buffer && ctx.measureText(buffer+segment).width>limit){draw(buffer);buffer='';}
          buffer+=segment;
        }
      }
      draw(buffer);
    }
  }
  function label(s) {
    space(46);
    line(s,left,y,10,2,blue);
    y+=20;
  }
  for(const section of sections) {
    page();
    paragraph(section.title,19,2);
    y+=6;
    if(section.text.trim()){
      label('LONG NOTE');
      paragraph(section.text.trimEnd(),11,1);
      y+=18;
    }
    for(const [i,card] of section.cards.entries()) {
      space(56);
      rect(left,y,width,0.65,'0.85 0.88 0.93');
      y+=10;
      label('CARD '+(i+1)+'   /   '+(card.kind || 'Passage').toUpperCase());
      const mono=['Code','Table'].includes(card.kind);
      paragraph(card.text.trimEnd(),mono?10:11,mono?3:1);
      y+=14;
    }
    if(pages.length>8) await new Promise(r=>setTimeout(r,0));
  }
  if(!ops.length) throw new Error('Empty PDF');
  finish();
  objects[1]='<< /Type /Catalog /Pages 2 0 R >>';
  objects[2]='<< /Type /Pages /Count '+pages.length+' /Kids ['+pages.map(n=>n+' 0 R').join(' ')+'] >>';
  const chunks=[];
  let length=0;
  const push=chunk=>{const buf=typeof chunk==='string'?encode(chunk):chunk;chunks.push(buf);length+=buf.length;};
  push('%PDF-1.4\n%âãÏÓ\n');
  let xref='xref\n0 '+objects.length+'\n0000000000 65535 f \n';
  for(let i=1;i<objects.length;i++){
    xref+=String(length).padStart(10,'0')+' 00000 n \n';
    push(i+' 0 obj\n');
    for(const part of [objects[i]].flat()) push(part);
    push('\nendobj\n');
  }
  push(xref+'trailer\n<< /Size '+objects.length+' /Root 1 0 R >>\nstartxref\n'+length+'\n%%EOF\n');
  return new Blob(chunks,{type:'application/pdf'});
}
