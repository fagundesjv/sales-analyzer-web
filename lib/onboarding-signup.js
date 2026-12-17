"use client";
import {useEffect, useRef, useState} from "react";
import {flushSync} from "react-dom";
import {focusField} from "@content-ventures/design-system/v3";
import {limits} from "./company-profile.mjs";
import {v2Request} from "./v2-client";
import {emailPattern, rememberEntry, rememberSignup, rememberedSignup} from "./onboarding";
import {standAt, track, visitorId} from "./onboarding-events";
import {tooLong} from "./onboarding-names.mjs";

// The sign-up without any look: what is asked, what is wrong, what is sent and what is kept.
export const signupSteps = [{id:"email",label:"Seus dados"},{id:"account",label:"Acesso"}];
export const passwordRules = [
  {label:"8 caracteres ou mais",test:value => value.length >= 8},
  {label:"Uma letra e um número",test:value => /\p{L}/u.test(value) && /\d/.test(value)},
];
export const documents = {termos:"Termos de uso",privacidade:"Política de privacidade"};
export const documentText = "O texto deste documento entra aqui antes da abertura do cadastro.";
export const closedText = "Cadastro fechado no momento.";
const resendAfter = 60, attempts = 5;
const seconds = value => Number.isSafeInteger(value) && value > 0 && value <= 86_400 ? value : null;
const bytes = value => new TextEncoder().encode(value).length;
// Asked together with the session, so the page does not wait twice.
let early = null;
export function askSignupStatus() {early ??= v2Request("signup/status");early.catch(() => {});}
const pause = ms => new Promise(ok => setTimeout(ok,ms));
/** The same words for an e-mail with and without an account. */
function limited(failure) {
  const minutes = Math.max(1,Math.ceil((seconds(failure.retryAfterSeconds) ?? 60) / 60));
  return "Muitos pedidos. Tente de novo em " + minutes + (minutes === 1 ? " minuto." : " minutos.");
}
// No answer is not a no: the account may exist.
const busy = failure => ["auth_busy","auth_unavailable"].includes(failure.code);
const noAnswer = failure => !busy(failure) && (failure.code === "network_error" || failure.code === "upstream_timeout" || !failure.status || failure.status >= 500);
/** Repeating with the same proof and password gives the same company, so one repetition is always safe. */
async function complete(body, again = true) {
  try {return await v2Request("signup/complete",{method:"POST",body});}
  catch (failure) {
    if (!again || !(busy(failure) || noAnswer(failure))) throw failure;
    await pause(busy(failure) ? 1500 : 500);
    try {return await complete(body,false);}
    // The first answer was lost after the account was made and the proof spent. Asking to confirm the e-mail again would be wrong.
    catch (second) {throw noAnswer(failure) && second.code === "signup_invalid_proof" ? failure : second;}
  }
}
const ids = {name:"nome",email:"email",accepted:"aceite",company:"empresa",password:"senha"};
const labels = {name:"Nome",email:"E-mail",accepted:"Termos",company:"Nome da empresa",password:"Senha"};
const inputs = {
  name:{name:"name",autoComplete:"name"},
  email:{name:"email",type:"email",inputMode:"email",autoComplete:"email",autoCapitalize:"none",spellCheck:false,maxLength:254},
  company:{name:"organization",autoComplete:"organization"},
  password:{name:"password"},
};
const blank = {name:"",email:"",accepted:false,company:"",password:""};
// Said while it is typed: a limit that cuts in silence loses what the person wrote.
const over = (key, value) => key === "name" ? tooLong(value,100) : key === "company" ? tooLong(value,limits.name) : key === "password" && bytes(value) > 72 ? "Use uma senha mais curta." : "";
function problem(key, value) {
  if (key === "name") return value.trim().length < 2 ? "Informe seu nome." : over(key,value);
  if (key === "email") return emailPattern.test(value.trim()) ? "" : "Confira o e-mail.";
  if (key === "accepted") return value ? "" : "Aceite os termos para continuar.";
  if (key === "company") return value.trim().length < 2 ? "Informe o nome da empresa." : over(key,value);
  return passwordRules.some(rule => !rule.test(value)) ? "A senha precisa atender aos dois itens." : over(key,value);
}
function clock(ms) {
  const seconds = Math.ceil(ms / 1000);
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2,"0");
}

export function useSignUp({experience, onCreated, summary = true}) {
  const [status,setStatus] = useState({open:true,termsVersion:null});
  const [ready,setReady] = useState(false);
  const [step,setStep] = useState("email");
  const [values,setValues] = useState(blank);
  const [sent,setSent] = useState({});
  const [pending,setPending] = useState(false);
  const [error,setError] = useState("");
  const [entry,setEntry] = useState(false);
  const [terms,setTerms] = useState(false);
  // The API said it asks for no code: no screen says one was sent or confirmed.
  const [noCode,setNoCode] = useState(false);
  const [rejected,setRejected] = useState("");
  const [sentAt,setSentAt] = useState({at:0,again:resendAfter,lasts:null});
  const [limit,setLimit] = useState("");
  const [code,setCode] = useState("");
  const [codeState,setCodeState] = useState("idle");
  const [failure,setFailure] = useState(null);
  const [wrong,setWrong] = useState(0);
  const [notice,setNotice] = useState("");
  const [resending,setResending] = useState(false);
  const [now,setNow] = useState(() => Date.now());
  const started = useRef(false), kept = useRef(null), known = useRef(false);
  // The version the person accepted, which may not be the one in force when the account is made.
  const agreed = useRef(null);
  const keep = part => {kept.current = {...kept.current,...part};rememberSignup(kept.current);};
  useEffect(() => {
    // Nothing is asked of who cannot sign up. No answer does not hold the page.
    const slow = setTimeout(() => setReady(true),800);
    readStatus().catch(() => {}).then(() => setReady(true));
    const saved = rememberedSignup();
    if (!saved) return () => clearTimeout(slow);
    kept.current = saved;
    agreed.current = saved.terms ?? null;
    started.current = true;
    const proven = Date.parse(saved.until || "") > Date.now();
    track("resumed",proven ? "account" : "code");
    setValues(old => ({...old,name:saved.name,email:saved.email,company:typeof saved.company === "string" ? saved.company : "",accepted:true}));
    setSentAt({at:saved.sentAt,again:seconds(saved.again) ?? resendAfter,lasts:seconds(saved.lasts)});setStep(proven ? "account" : "code");
    return () => clearTimeout(slow);
  },[]);
  useEffect(() => {
    track("step_viewed",step);
    standAt(step);
    return () => standAt(null);
  },[step]);
  useEffect(() => {
    if (step !== "code") return;
    const timer = setInterval(() => setNow(Date.now()),1000);
    return () => clearInterval(timer);
  },[step]);

  // The terms are asked only where the API names a version (its key is on). With the key off there is no phrase, no link and no box: nothing is accepted, and nothing says so.
  const accept = status.termsVersion !== null;
  const asked = step === "email" ? ["name","email",...(accept ? ["accepted"] : [])] : step === "account" ? ["company","password",...(terms ? ["accepted"] : [])] : [];
  const wrongIn = key => key === "password" && rejected && values.password === rejected ? "Esta senha não foi aceita. Escolha outra." : problem(key,values[key]);
  const invalid = asked.map(key => ({key,id:ids[key],label:labels[key],message:wrongIn(key)})).filter(item => item.message);
  const tried = sent[step] || 0;
  function set(key, value) {
    if (!started.current) {started.current = true;track("signup_started");}
    setValues(old => ({...old,[key]:value}));setError("");setEntry(false);
    if (key === "company" && step === "account") keep({company:value});
  }
  function field(key) {
    const message = tried > 0 ? wrongIn(key) : over(key,values[key]) || (key === "password" && rejected && values.password === rejected ? wrongIn(key) : "");
    const size = key === "company" ? [...values.company.trim()].length : 0;
    return {id:ids[key],label:labels[key],error:message || undefined,hint:!message && size > limits.name - 10 ? size + " de " + limits.name : undefined,value:values[key],set:value => set(key,value),input:{id:ids[key],...inputs[key]}};
  }
  // One wrong field takes the focus. More than one opens the summary, which takes it, in the looks that have one.
  function stops() {
    setSent(old => ({...old,[step]:(old[step] || 0) + 1}));setError("");setEntry(false);
    if (!invalid.length) return false;
    track("step_error",step);
    if (invalid.length === 1 || !summary) focusField(invalid[0].id);
    return true;
  }
  async function readStatus() {
    const asking = early ?? v2Request("signup/status");
    early = null;
    // Where the sign-up is turned off its routes do not exist, and for who arrives that is the same as closed.
    const value = await asking.catch(error => {
      if (error.status === 404) return {open:false};
      throw error;
    }), next = {open:value.open !== false,termsVersion:value.termsVersion ?? null};
    setStatus(next);known.current = true;
    return next;
  }
  const shut = failed => {if (failed.code === "signup_closed" || failed.status === 404) setStatus(old => ({...old,open:false}));};
  async function start(account) {
    const answer = await v2Request("signup/start",{method:"POST",body:{email:account.email}});
    const at = Date.now(), again = seconds(answer?.resendAfterSeconds) ?? resendAfter, lasts = seconds(answer?.expiresInSeconds);
    keep({name:account.name,email:account.email,sentAt:at,again,lasts,terms:agreed.current,until:undefined});
    setSentAt({at,again,lasts});setNow(at);setLimit("");setCode("");setCodeState("idle");setFailure(null);setWrong(0);
    return answer;
  }
  async function submitIdentity(event) {
    event?.preventDefault();
    if (pending) return;
    // A box that is not on the screen yet is not a box that is not needed: where the answer about the terms has not come, it is waited for first, and if it brings a version the box shows and the person ticks it.
    let now = status;
    if (!known.current) {setPending(true);now = await readStatus().catch(() => status);setPending(false);if (now.termsVersion !== null) return;}
    if (stops()) return;
    const account = {name:values.name.trim(),email:values.email.trim().toLowerCase()};
    agreed.current = now.termsVersion;
    setPending(true);
    try {
      const answer = await start(account);
      track("step_completed","email");
      setValues(old => ({...old,...account}));setNotice("");
      // Where the API asks for no code, the next step comes at once.
      if (answer?.codeRequired === false) {
        setNoCode(true);
        const {expiresAt} = await v2Request("signup/verify",{method:"POST",body:{email:account.email,code:"000000"}});
        keep({until:expiresAt});setStep("account");
      } else setStep("code");
    } catch (failed) {track("step_error","email");shut(failed);if (failed.code === "signup_account_exists") toEntry();setError(failed.code === "signup_rate_limit" ? limited(failed) : failed.message);}
    finally {setPending(false);}
  }
  const expired = sentAt.lasts !== null && sentAt.at > 0 && now >= sentAt.at + sentAt.lasts * 1000;
  const closed = expired || wrong >= attempts;
  async function verify(value = code) {
    if (codeState === "verifying" || closed || value.length !== 6) return;
    setCodeState("verifying");setFailure(null);setNotice("");
    const visitor = visitorId();
    try {
      const {expiresAt} = await v2Request("signup/verify",{method:"POST",body:{email:values.email,code:value,...(visitor ? {visitor} : {})}});
      keep({until:expiresAt});
      setCodeState("valid");
      track("step_completed","code");
      setStep("account");
    } catch (failed) {
      const bad = failed.code === "signup_invalid_code";
      track("step_error","code");
      shut(failed);
      // The words and the first box arrive in the same step. A frame apart, what is typed as soon as the error shows went to the wrong box and was lost.
      flushSync(() => {
        if (bad) setWrong(n => n + 1);
        setCodeState(bad ? "invalid" : "idle");
        setFailure(bad ? null : failed.code === "signup_rate_limit" ? limited(failed) : "Sem conexão. Confira a internet e digite o código de novo.");
        // A wrong code leaves the boxes empty. Kept there, the same first digit typed again would be taken as no change and get lost.
        setCode("");
      });
    }
  }
  const wait = expired ? 0 : Math.max(0,sentAt.at + sentAt.again * 1000 - now);
  async function resend() {
    if (resending || wait) return;
    setResending(true);setNotice("");setLimit("");
    try {await start(values);setNotice("Enviamos um novo código.");}
    catch (failed) {
      shut(failed);
      if (failed.code === "signup_rate_limit") setLimit(limited(failed));
      else setFailure("Sem conexão. Confira a internet e tente de novo.");
    }
    finally {setResending(false);}
  }
  function backToEmail() {setNoCode(false);setCode("");setCodeState("idle");setFailure(null);setNotice("");setLimit("");keep({until:undefined});rememberSignup(null);setStep("email");}
  const toEntry = () => {rememberEntry(values.email);setEntry(true);};
  async function submitAccount(event) {
    event?.preventDefault();
    if (pending || stops()) return;
    setPending(true);
    const visitor = visitorId();
    try {
      if (terms) {agreed.current = status.termsVersion;keep({terms:agreed.current});}
      // No version is made up here: it is the one the person accepted (kept from the first step), and with none the account goes without one. If the terms came on meanwhile, the API says so and the box is asked.
      const refs = new URLSearchParams(window.location.search).getAll("ref");
      const signupRef = refs.length === 1 && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(refs[0]) ? refs[0] : null;
      const created = await complete({...(signupRef ? {signupRef} : {}),email:values.email,password:values.password,name:values.name,companyName:values.company.trim(),...(agreed.current ? {termsVersion:agreed.current} : {}),experience,...(visitor ? {visitor} : {})});
      track("step_completed","account");
      standAt(null);
      rememberSignup(null);
      onCreated(created);
    } catch (failed) {
      track("step_error","account");
      setPending(false);
      shut(failed);
      if (failed.code === "signup_invalid_proof") {backToEmail();setError("A confirmação do e\u2011mail venceu. Confirme de novo. O que você preencheu está aqui.");}
      else if (failed.code === "signup_password_rejected") {setRejected(values.password);focusField(ids.password);}
      else if (failed.code === "signup_terms_changed") {
        setTerms(true);setValues(old => ({...old,accepted:false}));setSent(old => ({...old,account:0}));
        setError("Os termos mudaram. Leia e aceite de novo para criar a conta.");
        readStatus().catch(() => {});
      } else if (failed.code === "signup_completed") {toEntry();setError("Sua conta já foi criada. Entre com o e\u2011mail e a senha que você escolheu.");}
      else if (failed.code === "signup_account_exists") {toEntry();setError("Você já tem conta.");}
      else if (failed.code === "signup_rate_limit") setError(limited(failed));
      else if (busy(failed)) setError("O serviço está ocupado. Tente de novo em instantes.");
      else if (noAnswer(failed)) {toEntry();setError("Não recebemos a confirmação. Se a conta já foi criada, entre com seu e\u2011mail e sua senha.");}
      else setError(failed.message);
    }
  }
  return {step,ready,closed:!status.open,entry,terms,accept,noCode,index:signupSteps.findIndex(item => item.id === (step === "code" ? "email" : step)),values,field,set,tried,pending,error,
    // The summary lists every wrong field and only appears when there is more than one.
    summary:summary && tried > 0 && invalid.length > 1 ? invalid : null,
    submitIdentity,submitAccount,backToEmail,
    code:{value:code,set:value => {setCode(value);if (codeState === "invalid") setCodeState("idle");},verify,state:closed ? "idle" : codeState,closed,resend,resending,
      wait:wait > 0 ? clock(wait) : null,notice:failure || closed ? "" : notice,
      message:codeState === "invalid" && !closed ? "Código incorreto ou vencido. Confira ou peça outro." : undefined,
      lasts:sentAt.lasts >= 60 ? "Este código vale por " + Math.round(sentAt.lasts / 60) + (Math.round(sentAt.lasts / 60) === 1 ? " minuto." : " minutos.") : "",
      problem:limit || (expired ? "Este código expirou." : closed ? "Muitas tentativas com este código." : failure || "")}};
}
