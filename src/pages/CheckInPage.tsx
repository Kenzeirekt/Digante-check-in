import {useCallback, useEffect, useRef, useState} from 'react';
import {fetchActiveRooms, submitGuestCheckIn} from '../lib/supabase';
import {
  getTodayDateString,
  validateStep1,
  validateStep2,
  validatePhoneNumber,
} from '../lib/validation';
import type {
  CheckInSubmissionSuccess,
  DocumentsState,
  FriendGuestDetails,
  GuestApplicant,
  FieldErrorKey,
  FieldErrors,
  FormStep,
  GuestDetailsFormData,
  Room,
} from '../types/checkin';
import {DocumentUpload} from '../components/DocumentUpload';
import {GuestDetailsForm} from '../components/GuestDetailsForm';
import {Header} from '../components/Header';
import {AdminPanel} from '../components/AdminPanel';
import {supabase} from '../lib/supabase';
import {ProgressIndicator} from '../components/ProgressIndicator';
import {SuccessScreen} from '../components/SuccessScreen';

function createInitialFormData(): GuestDetailsFormData {
  return {
    roomId: '',
    roomNumber: '',
    guestName: '',
    phoneNumber: '',
    email: '',
    facebook: '',
    adults: 1,
    children: 0,
    guestType: '',
    checkinDate: getTodayDateString(),
    checkoutDate: '',
  };
}

function createEmptyDocuments(): DocumentsState {
  return {
    identityProof: {file: null, previewUrl: null},
    addressProof: {file: null, previewUrl: null},
  };
}

export function CheckInPage() {
  const [step, setStep] = useState<FormStep>(1);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminEmail, setAdminEmail] = useState('');
  const [showAdminPanel, setShowAdminPanel] = useState(false);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [roomsLoading, setRoomsLoading] = useState<boolean>(true);
  const [roomsError, setRoomsError] = useState<string | null>(null);

  const [formData, setFormData] = useState<GuestDetailsFormData>(
    createInitialFormData,
  );
  const [friendGuests, setFriendGuests] = useState<FriendGuestDetails[]>([]);
  const [documents, setDocuments] = useState<DocumentsState[]>([createEmptyDocuments()]);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedRecord, setSubmittedRecord] =
    useState<CheckInSubmissionSuccess | null>(null);

  const submitLockRef = useRef<boolean>(false);
  const documentsRef = useRef<DocumentsState[]>(documents);
  documentsRef.current = documents;

  const loadRooms = useCallback(async () => {
    setRoomsLoading(true);
    setRoomsError(null);
    try {
      const loaded = await fetchActiveRooms();
      setRooms(loaded);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Unable to load room list from Supabase.';
      setRoomsError(message);
      setRooms([]);
    } finally {
      setRoomsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRooms();
  }, [loadRooms]);

  useEffect(() => {
    if (!supabase) return;
    let alive = true;
    void supabase.auth.getSession().then(async ({data}) => {
      const user = data.session?.user;
      if (!alive) return;
      if (user?.app_metadata?.role === 'admin') {
        setIsAdmin(true);
        setAdminEmail(user.email ?? 'Admin');
      } else if (user) {
        await supabase.auth.signOut();
      }
    });
    const {data: listener} = supabase.auth.onAuthStateChange((_event, session) => {
      const user = session?.user;
      if (user?.app_metadata?.role === 'admin') {
        setIsAdmin(true);
        setAdminEmail(user.email ?? 'Admin');
      } else {
        setIsAdmin(false);
        setAdminEmail('');
        setShowAdminPanel(false);
      }
    });
    return () => { alive = false; listener.subscription.unsubscribe(); };
  }, []);

  async function handleAdminLogin(username: string, password: string) {
    if (!supabase) throw new Error('Authentication is not configured.');
    // The public login name is mapped to the dedicated Supabase admin account.
    // Supabase verifies the password; no password is stored in frontend code.
    if (username.trim().toLowerCase() !== 'admin') {
      throw new Error('Incorrect username or password.');
    }
    const {data, error} = await supabase.auth.signInWithPassword({email: 'rajumukherjee@gmail.com', password});
    if (error || !data.user) throw new Error('Incorrect username or password.');
    if (data.user.app_metadata?.role !== 'admin') {
      await supabase.auth.signOut();
      throw new Error('Incorrect username or password.');
    }
    setIsAdmin(true);
    setAdminEmail(data.user.email ?? username);
    setShowAdminPanel(true);
  }

  async function handleAdminLogout() {
    if (supabase) await supabase.auth.signOut();
    setIsAdmin(false); setAdminEmail(''); setShowAdminPanel(false);
  }


  // Revoke any active object URLs on unmount to avoid mobile memory leaks
  useEffect(() => {
    return () => {
      const current = documentsRef.current;
      current.forEach(doc => { if (doc.identityProof.previewUrl) URL.revokeObjectURL(doc.identityProof.previewUrl); if (doc.addressProof.previewUrl) URL.revokeObjectURL(doc.addressProof.previewUrl); });
    };
  }, []);

  function handleSelectRoom(room: Room) {
    setFormData((prev) => ({
      ...prev,
      roomId: room.id,
      roomNumber: room.room_number,
      adults: Math.max(0, room.default_adults),
      children: Math.max(0, room.default_children),
    }));
  }

  function handleFieldChange<K extends keyof GuestDetailsFormData>(
    field: K,
    value: GuestDetailsFormData[K],
  ) {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
  }

  function handleClearError(...keys: FieldErrorKey[]) {
    setErrors((prev) => {
      const next = {...prev};
      let changed = false;
      for (const key of keys) {
        if (next[key]) {
          delete next[key];
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }

  function handleSelectDocument(index:number, docKey: 'identityProof' | 'addressProof', file: File) {
    const previewUrl = URL.createObjectURL(file);
    setDocuments(prev => { const next=[...prev]; while(next.length<=index) next.push(createEmptyDocuments()); const old=next[index][docKey].previewUrl; if(old) URL.revokeObjectURL(old); next[index]={...next[index],[docKey]:{file,previewUrl}}; return next; });
    setSubmitError(null);
  }

  function handleRemoveDocument(index:number, docKey: 'identityProof' | 'addressProof') { setDocuments(prev=>prev.map((item,i)=>{if(i!==index)return item; const old=item[docKey].previewUrl;if(old)URL.revokeObjectURL(old);return {...item,[docKey]:{file:null,previewUrl:null}};})); }

  function handleSetDocumentError(
    _index:number,
    docKey: 'identityProof' | 'addressProof',
    message: string | undefined,
  ) {
    setErrors((prev) => ({
      ...prev,
      [docKey]: message,
    }));
  }

  function handleNext() {
    const step1Errors = validateStep1(formData);
    if(formData.guestType==='Friend') { const needed=Math.max(0,formData.adults+formData.children-1); for(let i=0;i<needed;i++){const member=friendGuests[i]; if(!member?.guestName.trim()) step1Errors.guestName=`Name is required for Friend ${i+2}.`; else if(member.guestName.trim().length<2) step1Errors.guestName=`Friend ${i+2} name must be at least 2 characters.`; const phoneErr=validatePhoneNumber(member?.phoneNumber??''); if(phoneErr) step1Errors.phoneNumber=`Friend ${i+2}: ${phoneErr}`; }}
    if (Object.keys(step1Errors).length > 0) {
      setErrors(step1Errors);
      window.scrollTo({top: 0, behavior: 'smooth'});
      return;
    }

    setErrors({});
    const applicantCount=formData.guestType==='Friend'?formData.adults+formData.children:1;
    setDocuments(prev=>Array.from({length:applicantCount},(_,i)=>prev[i]??createEmptyDocuments()));
    setStep(2);
    window.scrollTo({top: 0, behavior: 'smooth'});
  }

  function handleBack() {
    setSubmitError(null);
    setErrors({});
    setStep(1);
    window.scrollTo({top: 0, behavior: 'smooth'});
  }

  const applicants:GuestApplicant[] = formData.guestType==='Friend' ? Array.from({length:formData.adults+formData.children},(_,i)=>({guestName:i===0?formData.guestName:friendGuests[i-1]?.guestName??'',phoneNumber:i===0?formData.phoneNumber:friendGuests[i-1]?.phoneNumber??'',email:i===0?formData.email:'',facebook:i===0?formData.facebook:'',adults:i<formData.adults?1:0,children:i<formData.adults?0:1})) : [{guestName:formData.guestName,phoneNumber:formData.phoneNumber,email:formData.email,facebook:formData.facebook,adults:formData.adults,children:formData.children}];

  async function handleSubmit() {
    if (submitLockRef.current || isSubmitting) {
      return;
    }

    const step1Errors = validateStep1(formData);
    if (Object.keys(step1Errors).length > 0) {
      setErrors(step1Errors);
      setStep(1);
      window.scrollTo({top: 0, behavior: 'smooth'});
      return;
    }

    const missingIndex=applicants.findIndex((_,i)=>!documents[i]?.identityProof.file||!documents[i]?.addressProof.file);
    if(missingIndex>=0){setSubmitError(`Please upload both identity and address proof for Guest ${missingIndex+1}.`);return;}

    submitLockRef.current = true;
    setIsSubmitting(true);
    setSubmitError(null);
    setErrors({});

    try {
      const result = await submitGuestCheckIn(formData, applicants, documents.slice(0,applicants.length));
      documents.forEach(doc=>{if(doc.identityProof.previewUrl)URL.revokeObjectURL(doc.identityProof.previewUrl);if(doc.addressProof.previewUrl)URL.revokeObjectURL(doc.addressProof.previewUrl);});

      setSubmittedRecord(result);
      setStep('success');
      window.scrollTo({top: 0, behavior: 'smooth'});
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'An unexpected error occurred while submitting check-in.';
      setSubmitError(message);
    } finally {
      submitLockRef.current = false;
      setIsSubmitting(false);
    }
  }

  function handleNewCheckIn() {
    documents.forEach(doc=>{if(doc.identityProof.previewUrl)URL.revokeObjectURL(doc.identityProof.previewUrl);if(doc.addressProof.previewUrl)URL.revokeObjectURL(doc.addressProof.previewUrl);});
    setFormData(createInitialFormData());
    setDocuments([createEmptyDocuments()]);
    setFriendGuests([]);
    setErrors({});
    setSubmitError(null);
    setSubmittedRecord(null);
    setStep(1);
    void loadRooms();
    window.scrollTo({top: 0, behavior: 'smooth'});
  }

  return (
    <div className="flex min-h-dvh flex-col bg-sand-50 text-ink-900">
      <Header isAdmin={isAdmin} adminEmail={adminEmail} onLogin={handleAdminLogin} onOpenAdmin={() => setShowAdminPanel(true)} onLogout={handleAdminLogout} />
      {showAdminPanel && isAdmin ? <AdminPanel email={adminEmail} onLogout={() => void handleAdminLogout()} /> : <>
      <ProgressIndicator currentStep={step} />

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6 sm:px-8 sm:py-10">
        <div className="rounded-2xl border border-sand-200 bg-white p-5 shadow-xs sm:p-8">
          {step === 1 && (
            <GuestDetailsForm
              formData={formData}
              rooms={rooms}
              roomsLoading={roomsLoading}
              roomsError={roomsError}
              errors={errors}
              onRetryRooms={() => {
                void loadRooms();
              }}
              onSelectRoom={handleSelectRoom}
              onFieldChange={handleFieldChange}
              onClearError={handleClearError}
              friendGuests={friendGuests}
              onFriendGuestChange={(index,field,value)=>setFriendGuests(prev=>{const next=[...prev];while(next.length<=index)next.push({guestName:'',phoneNumber:''});next[index]={...next[index],[field]:value};return next;})}
              onNext={handleNext}
            />
          )}

          {step === 2 && (
            <DocumentUpload
              applicants={applicants}
              documents={documents}
              errors={errors}
              isSubmitting={isSubmitting}
              submitError={submitError}
              onSelectDocument={handleSelectDocument}
              onRemoveDocument={handleRemoveDocument}
              onSetDocumentError={handleSetDocumentError}
              onClearError={handleClearError}
              onBack={handleBack}
              onSubmit={() => {
                void handleSubmit();
              }}
            />
          )}

          {step === 'success' && submittedRecord && (
            <SuccessScreen
              submission={submittedRecord}
              onNewCheckIn={handleNewCheckIn}
            />
          )}
        </div>
      </main>

      <footer className="py-5 text-center text-xs text-ink-400">
        Digante Resorts · Mandarmoni, West Bengal
      </footer>
      </>}
    </div>
  );
}
