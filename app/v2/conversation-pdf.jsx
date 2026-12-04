"use client";
import {useEffect,useRef,useState} from 'react';
import {Button,IconButton,VisuallyHidden} from '@content-ventures/design-system/v3';
import {ChevronLeft,ChevronRight} from 'lucide-react';
import styles from './conversation-media.module.css';

// The authenticated original is already a private object URL. No remote viewer receives it.
export function ConversationPdf({url}) {
  const container=useRef(null),canvas=useRef(null);
  const [document,setDocument]=useState(null),[page,setPage]=useState(1),[width,setWidth]=useState(0);
  const [error,setError]=useState(null),[busy,setBusy]=useState(true),[text,setText]=useState(''),[attempt,setAttempt]=useState(0);
  useEffect(()=>{
    const observer=new ResizeObserver(entries=>setWidth(Math.floor(entries[0].contentRect.width)));
    observer.observe(container.current);return ()=>observer.disconnect();
  },[]);
  useEffect(()=>{
    let closed=false,task;
    setDocument(null);setError(null);setBusy(true);setPage(1);
    import('pdfjs-dist/build/pdf.mjs').then(pdfjs=>{
      if(closed)return;
      pdfjs.GlobalWorkerOptions.workerSrc=new URL('pdfjs-dist/build/pdf.worker.min.mjs',import.meta.url).toString();
      task=pdfjs.getDocument({url,enableXfa:false,useSystemFonts:true,cMapUrl:'/assets/pdf/cmaps/',cMapPacked:true,standardFontDataUrl:'/assets/pdf/standard_fonts/',wasmUrl:'/assets/pdf/wasm/',iccUrl:'/assets/pdf/iccs/'});
      task.onPassword=()=>{setError('Este PDF precisa de senha. Baixe o arquivo para abri-lo no seu dispositivo.');setBusy(false);void task.destroy();};
      return task.promise.then(pdf=>{if(!closed)setDocument(pdf);});
    }).catch(()=>{if(!closed){setError(previous=>previous || 'Não foi possível ler o PDF. Tente novamente ou baixe o arquivo.');setBusy(false);}});
    return ()=>{closed=true;void task?.destroy();};
  },[url,attempt]);
  useEffect(()=>{
    if(!document || !width)return;
    let closed=false,render;
    setBusy(true);setError(null);setText('');
    document.getPage(page).then(async pdfPage=>{
      if(closed)return;
      const natural=pdfPage.getViewport({scale:1});
      const scale=Math.min(width/natural.width,4096/natural.height);
      const viewport=pdfPage.getViewport({scale});
      const density=Math.min(window.devicePixelRatio || 1,2);
      const target=canvas.current;
      target.width=Math.floor(viewport.width*density);target.height=Math.floor(viewport.height*density);
      render=pdfPage.render({canvas:target,viewport,transform:[density,0,0,density,0,0]});
      await render.promise;
      if(closed)return;
      setBusy(false);
      const content=await pdfPage.getTextContent();
      if(!closed)setText(content.items.map(item=>item.str || '').join(' '));
    }).catch(()=>{if(!closed){setError('Não foi possível exibir esta página. Tente novamente ou baixe o arquivo.');setBusy(false);}});
    return ()=>{closed=true;render?.cancel();};
  },[document,page,width]);
  return <div className={styles.pdf} ref={container}>
    {error && <div className={styles.pdfStatus} role="status">{error}<br/><Button variant="ghost" size="sm" onClick={()=>setAttempt(n=>n+1)}>Tentar novamente</Button></div>}
    <div className={styles.pdfPage} hidden={Boolean(error)} aria-busy={busy}><canvas ref={canvas} role="img" aria-label={'Página '+page+' do PDF'}/><VisuallyHidden>{text}</VisuallyHidden>{busy && <div className={styles.pdfLoading} role="status">Abrindo PDF…</div>}</div>
    {document && <nav className={styles.pdfPages} aria-label="Páginas do PDF"><IconButton label="Página anterior" icon={ChevronLeft} variant="ghost" size="sm" disabled={page===1} onClick={()=>setPage(n=>n-1)}/><span aria-live="polite">Página {page} de {document.numPages}</span><IconButton label="Próxima página" icon={ChevronRight} variant="ghost" size="sm" disabled={page===document.numPages} onClick={()=>setPage(n=>n+1)}/></nav>}
  </div>;
}
