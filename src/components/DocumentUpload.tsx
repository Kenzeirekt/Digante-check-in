import {useRef} from 'react';
import {AlertCircle, ArrowLeft, Camera, CheckCircle2, ImagePlus, Loader2, Lock, RefreshCw, Trash2} from 'lucide-react';
import {formatFileSize, validateDocumentFile} from '../lib/validation';
import type {DocumentsState, FieldErrorKey, FieldErrors, GuestApplicant} from '../types/checkin';

interface DocumentUploadProps {
  applicants: GuestApplicant[];
  documents: DocumentsState[];
  errors: FieldErrors;
  isSubmitting: boolean;
  submitError: string | null;
  onSelectDocument: (index:number, docKey:'identityProof'|'addressProof', file:File) => void;
  onRemoveDocument: (index:number, docKey:'identityProof'|'addressProof') => void;
  onSetDocumentError: (index:number, docKey:'identityProof'|'addressProof', message:string|undefined) => void;
  onClearError: (...keys:FieldErrorKey[]) => void;
  onBack: () => void;
  onSubmit: () => void;
}

const cards = [
  {key:'identityProof' as const,title:'Identity Proof',description:'Aadhaar Card, Driving Licence, Voter ID, or other government-issued identity card'},
  {key:'addressProof' as const,title:'Address Proof',description:'Aadhaar Card, Driving Licence, Voter ID, or other valid address proof'},
];

export function DocumentUpload({applicants,documents,errors,isSubmitting,submitError,onSelectDocument,onRemoveDocument,onSetDocumentError,onClearError,onBack,onSubmit}:DocumentUploadProps) {
  const inputs=useRef<Record<string,HTMLInputElement|null>>({});
  function choose(index:number,key:'identityProof'|'addressProof',file:File|null) {
    if(!file)return;
    const label=key==='identityProof'?'Identity Proof':'Address Proof';
    const validation=validateDocumentFile(file,label);
    if(validation){onSetDocumentError(index,key,validation);return;}
    onClearError(key);
    onSelectDocument(index,key,file);
  }
  function submit(e:React.FormEvent){e.preventDefault();onSubmit();}
  return <form onSubmit={submit} noValidate className="space-y-6">
    <div className="border-b border-sand-200 pb-4"><h2 className="font-display text-2xl font-semibold text-ink-900 sm:text-[28px]">Guest Verification</h2><p className="mt-1 text-sm text-ink-600">Upload identity and address proof separately for every guest listed below.</p></div>
    <div className="flex items-start gap-3 rounded-xl border border-sand-200 bg-sand-50 px-4 py-3 text-xs leading-relaxed text-ink-600"><Lock className="mt-0.5 h-4 w-4 shrink-0 text-teal-700"/><p>Documents are stored privately for Digante Resorts registration. Accepted formats: JPG, PNG, or WebP, up to 5 MB each.</p></div>
    {applicants.map((applicant,index)=><section key={index} className="space-y-4 rounded-2xl border border-sand-200 bg-white p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2"><h3 className="text-lg font-semibold text-ink-900">Guest {index+1}: {applicant.guestName}</h3><span className="text-xs text-ink-500">{applicant.phoneNumber}</span></div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {cards.map(card=>{
          const selected=documents[index]?.[card.key];
          const hasFile=Boolean(selected?.file&&selected.previewUrl);
          const errorKey=card.key;
          return <div key={card.key} className="rounded-xl border border-sand-200 p-4">
            <div className="mb-3 flex items-center justify-between gap-2"><h4 className="font-semibold">{card.title} <span className="text-danger-700">*</span></h4>{hasFile&&<span className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700"><CheckCircle2 className="h-3.5 w-3.5"/>Ready</span>}</div>
            <p className="mb-3 text-xs leading-relaxed text-ink-600">{card.description}</p>
            <input ref={el=>{inputs.current[`${index}-${card.key}`]=el;}} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" disabled={isSubmitting} className="sr-only" onChange={e=>{choose(index,card.key,e.target.files?.[0]??null);e.target.value='';}}/>
            {hasFile&&selected?.file&&selected.previewUrl?<div className="space-y-3"><div className="flex h-40 items-center justify-center overflow-hidden rounded-lg bg-sand-50 p-2"><img src={selected.previewUrl} alt={card.title} className="max-h-full max-w-full object-contain"/></div><div className="flex items-center justify-between gap-2 text-xs"><span className="truncate">{selected.file.name}</span><span className="shrink-0">{formatFileSize(selected.file.size)}</span></div><div className="grid grid-cols-2 gap-2"><button type="button" disabled={isSubmitting} onClick={()=>inputs.current[`${index}-${card.key}`]?.click()} className="flex min-h-10 items-center justify-center gap-2 rounded-lg border border-sand-300 text-xs font-semibold"><RefreshCw className="h-4 w-4"/>Replace</button><button type="button" disabled={isSubmitting} onClick={()=>onRemoveDocument(index,card.key)} className="flex min-h-10 items-center justify-center gap-2 rounded-lg border border-danger-200 text-xs font-semibold text-danger-700"><Trash2 className="h-4 w-4"/>Remove</button></div></div>:<button type="button" disabled={isSubmitting} onClick={()=>inputs.current[`${index}-${card.key}`]?.click()} className="flex min-h-24 w-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-sand-300 bg-sand-50 text-sm font-semibold text-teal-800"><span className="flex items-center gap-2"><Camera className="h-4 w-4"/><ImagePlus className="h-4 w-4"/>Take photo / Choose file</span><span className="text-xs font-normal text-ink-500">Tap to select an image</span></button>}
            {errors[errorKey]&&<p role="alert" className="mt-2 flex items-center gap-1 text-xs text-danger-700"><AlertCircle className="h-3.5 w-3.5"/>{errors[errorKey]}</p>}
          </div>;
        })}
      </div>
    </section>)}
    {submitError&&<div role="alert" className="rounded-xl border border-danger-200 bg-danger-50 p-4 text-sm text-danger-700"><p className="font-semibold">Unable to complete check-in</p><p className="mt-1 text-xs">{submitError}</p></div>}
    <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-between"><button type="button" disabled={isSubmitting} onClick={onBack} className="min-h-12 rounded-xl border border-sand-300 px-6 font-semibold"> <ArrowLeft className="mr-2 inline h-4 w-4"/>Back</button><button type="submit" disabled={isSubmitting||documents.length!==applicants.length||documents.some(d=>!d.identityProof.file||!d.addressProof.file)} className="min-h-12 rounded-xl bg-teal-700 px-6 font-semibold text-white disabled:opacity-60">{isSubmitting?<><Loader2 className="mr-2 inline h-4 w-4 animate-spin"/>Submitting…</>:'Submit Check-In'}</button></div>
  </form>;
}
