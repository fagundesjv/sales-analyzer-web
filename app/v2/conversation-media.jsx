"use client";
import {useEffect,useRef,useState} from 'react';
import {AttachmentRow,Button,ButtonLink,Disclosure,FileGlyph,IconButton,VideoPlayer,formatBytes} from '@content-ventures/design-system/v3';
import {Download,FileQuestion,Mic,Video} from 'lucide-react';
import {ResponsiveDialog} from '../../src/ui/os/responsive-dialog';
import {ConversationPdf} from './conversation-pdf';
import {supportTab} from '../../lib/support-mode';
import {conversationDocumentPreview,conversationFilePath,readConversationFile} from '../../lib/conversation-file.mjs';
import styles from './conversation-media.module.css';

const labels={image:'Imagem',audio:'Áudio',video:'Vídeo',document:'Documento'};
const placeholders=/^\[(?:Áudio|Audio|Imagem|Foto|Vídeo|Video|Documento|Arquivo|Figurinha)\]$/i;
const extensions={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/gif':'gif','audio/ogg':'ogg','audio/mpeg':'mp3','audio/mp4':'m4a','audio/wav':'wav','video/mp4':'mp4','application/pdf':'pdf'};

export function ConversationMedia({msg,conversationId,context}) {
  const root=useRef(null);
  const [visible,setVisible]=useState(false),[attempt,setAttempt]=useState(0),[opened,setOpened]=useState(false),[seconds,setSeconds]=useState(msg.media.seconds || 0);
  const [state,setState]=useState({});
  const kind=msg.media.kind;
  const identity=JSON.stringify([conversationId,msg.externalId,context,supportTab(),attempt]);
  const current=state.identity===identity?state:{};
  const extension=extensions[current.mime || msg.media.file?.mime];
  const name=msg.media.file?.name || (labels[kind] || 'Arquivo') + (extension?'.'+extension:'');
  useEffect(()=>{
    if (!root.current) return;
    const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){setVisible(true);observer.disconnect();}},{rootMargin:'160px'});
    observer.observe(root.current);return ()=>observer.disconnect();
  },[]);
  useEffect(()=>{
    if (!visible) return;
    const controller=new AbortController();let objectUrl;
    readConversationFile(conversationFilePath(conversationId,msg.externalId),{context,support:supportTab(),signal:controller.signal})
      .then(async blob=>{
        const preview=kind==='document'?await conversationDocumentPreview(blob,msg.media.file?.name):null;
        if(controller.signal.aborted)return;
        objectUrl=URL.createObjectURL(blob);setState({identity,url:objectUrl,mime:blob.type,size:blob.size,preview});
      }).catch(error=>{if(!controller.signal.aborted)setState({identity,error:error.message});});
    return ()=>{controller.abort();if(objectUrl)URL.revokeObjectURL(objectUrl);};
  },[identity,visible,conversationId,msg.externalId,context,kind,msg.media.file?.name]);
  const reading=msg.media.state==='completed'?(msg.media.text ?? (kind==='audio'?msg.text:null)):null;
  const caption=msg.text && !placeholders.test(msg.text.trim()) && msg.text!==reading?msg.text:null;
  const url=current.url;
  const download=()=>{
    const link=document.createElement('a');link.href=url;link.download=name;
    document.body.append(link);link.click();link.remove();
  };
  const failPreview=()=>setState(previous=>previous.identity===identity?{...previous,error:'Não foi possível exibir este formato. Baixe o arquivo para abrir no seu dispositivo.'}:previous);
  const footer=<div className={styles.mediaMeta}><span>{kind==='audio'?<Mic size={14} aria-hidden="true"/>:kind==='video'?<Video size={14} aria-hidden="true"/>:null}{labels[kind]} · {formatBytes(current.size)}</span><IconButton label={'Baixar '+name} icon={Download} variant="ghost" size="sm" onClick={download}/></div>;
  return <div ref={root} className={styles.file} data-out={msg.direction==='outbound'} data-kind={kind} aria-label={labels[kind] || 'Arquivo'}>
    {current.error && <div className={styles.status} role="status"><FileQuestion size={22} aria-hidden="true"/><span>{current.error}</span><div className={styles.statusActions}><Button variant="ghost" size="sm" onClick={()=>setAttempt(n=>n+1)}>Tentar novamente</Button>{url && <Button variant="ghost" size="sm" icon={Download} onClick={download}>Baixar arquivo</Button>}</div></div>}
    {!url && !current.error && <div className={styles.status} role="status"><FileGlyph name={name} type={msg.media.file?.mime}/><span>Carregando {labels[kind]?.toLowerCase() || 'arquivo'}…</span></div>}
    {url && !current.error && <>
      {kind==='image' && current.mime.startsWith('image/') && <><Button variant="ghost" className={styles.picture} aria-label="Ampliar imagem" onClick={()=>setOpened(true)}><img src={url} alt={caption || name} onError={failPreview}/></Button>{footer}</>}
      {kind==='audio' && current.mime.startsWith('audio/') && <div className={styles.voice}>{footer}<audio controls preload="metadata" src={url} aria-label="Ouvir áudio da conversa" onError={failPreview}/></div>}
      {kind==='video' && current.mime.startsWith('video/') && <><div className={styles.video} onLoadedMetadataCapture={event=>setSeconds(event.target.duration || 0)} onErrorCapture={failPreview}><VideoPlayer title="Vídeo da conversa" src={url} duration={seconds}/></div>{footer}</>}
      {(kind==='document' || !current.mime.startsWith(kind+'/')) && <AttachmentRow name={name} size={current.size} type={current.mime} onPreview={()=>setOpened(true)} onDownload={download}/>}
    </>}
    {caption && <div className={styles.caption}>{caption}</div>}
    {reading && !placeholders.test(reading.trim()) && <Disclosure className={styles.reading} summary={kind==='audio'?'Ver transcrição':'Ver leitura da Zoe'}><div className={styles.transcript}>{reading}</div></Disclosure>}
    {url && opened && <ResponsiveDialog open title={name} size="lg" onClose={()=>setOpened(false)} footer={<><ButtonLink href={url} download={name} icon={Download}>Baixar arquivo</ButtonLink>{current.preview?.kind==='pdf' && <ButtonLink href={url} target="_blank" rel="noopener noreferrer" variant="ghost">Abrir em outra aba</ButtonLink>}</>}>
      {kind==='image'?<img className={styles.expanded} src={url} alt={caption || name}/>:current.preview?.kind==='pdf'?<ConversationPdf url={url}/>:current.preview?.kind==='text'?<pre className={styles.textPreview}>{current.preview.text}</pre>:<div className={styles.documentFallback}><FileGlyph name={name} type={current.mime}/><strong>{name}</strong><span>Baixe este arquivo para abrir no seu dispositivo.</span></div>}
    </ResponsiveDialog>}
  </div>;
}
