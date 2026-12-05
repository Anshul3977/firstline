"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { ArrowDownRight, ArrowLeft, ArrowRight, ArrowUpRight, Check, CircleHelp, FileText, FlaskConical, Layers3, MapPin, MoveUpRight, ScanLine, Send, Sparkles, Upload, Users } from "lucide-react";
import { emptyFacts, extract, sample, split, weights } from "../lib/core";
import { statuses, type Draft, type Facts, type Match, type Record as Outreach } from "../lib/types";

const steps = [{ label: "Background", icon: FileText }, { label: "People", icon: Users }, { label: "Emails", icon: Send }, { label: "Tracker", icon: Layers3 }];
const fields = [["name", "Name"], ["city", "City / hometown"], ["college", "Education"], ["companies", "Past companies"], ["skills", "Skills"], ["interests", "Interests"], ["roles", "Roles wanted"]] as const;
const storageKey = "firstline.workspace.v1";
const isoDate = (date = new Date()) => [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
function defaultFollow() { const date = new Date(); date.setDate(date.getDate() + 7); return isoDate(date); }
const initials = (name: string) => name.split(" ").slice(0, 2).map(word => word[0]).join("");
const blank = { name: "", city: "", college: "", interests: "", roles: "" };
type Mx = { domain: string; candidates: string[]; detail: string; status: string };
type Saved = { facts: Facts; reviewed?: boolean; confirmed: boolean; outreach: Outreach[] };
const initial: Saved = { facts: emptyFacts, confirmed: false, outreach: [] };

async function api<T>(path: string, input: FormData | object): Promise<T> {
  const res = await fetch("/api/" + path, {
    method: "POST",
    ...(input instanceof FormData ? { body: input } : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(input) }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Something went wrong.");
  return data;
}

function Label({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <span className={"label " + className}>{children}</span>;
}

export default function Workspace({ startupCount, founderCount, smtp }: { startupCount: number; founderCount: number; smtp: boolean }) {
  const [saved, setSaved] = useState(initial);
  const [ready, setReady] = useState(false);
  const [step, setStep] = useState(0);
  const [text, setText] = useState("");
  const [answers, setAnswers] = useState(blank);
  const [file, setFile] = useState<File>();
  const [factInputs, setFactInputs] = useState<Partial<{ [Key in keyof Facts]: string }>>({});
  const [matches, setMatches] = useState<Match[]>([]);
  const [selected, setSelected] = useState("");
  const [profile, setProfile] = useState<Match>();
  const [mx, setMx] = useState<Mx>();
  const [filters, setFilters] = useState({ sector: "", city: "", fundingStage: "", stage: "" });
  const [limit, setLimit] = useState(12);
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");
  const [failure, setFailure] = useState("");
  const [token, setToken] = useState("");
  const upload = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const lock = useRef(false);

  useEffect(() => {
    let previous: Saved | undefined;
    try { const raw = localStorage.getItem(storageKey); if (raw) previous = JSON.parse(raw); } catch {}
    if (previous?.facts && Array.isArray(previous.outreach)) {
      setSaved(previous);
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(storageKey, JSON.stringify(saved)); } catch { setFailure("Browser storage is unavailable. Your changes may be lost on refresh."); }
  }, [ready, saved]);

  useEffect(() => {
    if (profile && !dialog.current?.open) dialog.current?.showModal();
    if (!profile && dialog.current?.open) dialog.current.close();
  }, [profile]);

  const active = saved.outreach.find(item => item.id === selected) ?? saved.outreach[0];
  const filtered = matches.filter(({ company }) => Object.entries(filters).every(([key, val]) => !val || (company[key as keyof typeof filters] ?? "Undisclosed") === val));
  const showFacts = saved.reviewed ?? (saved.confirmed || Object.values(saved.facts).some(value => value.length > 0));
  const activeMatch = matches.find(match => match.id === active?.id);

  async function task(label: string, action: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(label);
    setFailure("");
    setNotice("");
    try { await action(); }
    catch (cause) { setFailure(cause instanceof Error ? cause.message : "Something went wrong."); }
    finally { lock.current = false; setBusy(""); }
  }

  function go(to: number) { setStep(to); setNotice(""); setFailure(""); window.scrollTo({ top: 0, behavior: "instant" }); }

  function findPeople() {
    void task("Finding people", async () => {
      const { matches } = await api<{ matches: Match[] }>("rank", { facts: saved.facts });
      setSaved(current => ({ ...current, confirmed: true }));
      setMatches(matches); setLimit(12); go(1);
    });
  }

  function parse(event: FormEvent) {
    event.preventDefault();
    void task("Reading background", async () => {
      const form = new FormData();
      for (const [key, value] of Object.entries(answers)) form.set(key, value);
      form.set("text", text);
      if (file) form.set("file", file);
      const { facts } = await api<{ facts: Facts }>("parse", form);
      setSaved(current => ({ ...current, facts, reviewed: true, confirmed: false }));
      setMatches([]); setFactInputs({});
      setNotice("Background read. Review the fields before finding people.");
    });
  }

  function sampleCV() {
    const { text, ...answers } = sample;
    setText(text); setAnswers(answers); setFile(undefined);
    if (upload.current) upload.current.value = "";
    setSaved(current => ({ ...current, facts: extract(text, answers), reviewed: true, confirmed: false }));
    setMatches([]); setFactInputs({}); setFailure(""); setNotice("Fictional sample loaded. Review the facts, then find people.");
  }

  function openDraft(match: Match) {
    const existing = saved.outreach.find(item => item.id === match.id);
    if (existing) { setProfile(undefined); setSelected(match.id); go(2); return; }
    void task("Writing draft", async () => {
      const { draft } = await api<{ draft: Draft }>("generate", { id: match.id, facts: saved.facts });
      setSaved(current => ({ ...current, outreach: [...current.outreach, {
        id: match.id, person: match.person.name, company: match.company.name, status: "Drafted", follow: "", draft,
      }] }));
      setProfile(undefined); setSelected(match.id); go(2);
    });
  }

  function update(id: string, changes: Partial<Outreach>) {
    setSaved(current => ({ ...current, outreach: current.outreach.map(item => item.id === id ? { ...item, ...changes } : item) }));
  }

  function regenerate(item: Outreach) {
    if (!window.confirm("Replace the subject and message with a new draft from your reviewed background?")) return;
    void task("Writing draft", async () => {
      const { draft } = await api<{ draft: Draft }>("generate", { id: item.id, facts: saved.facts });
      update(item.id, { draft });
      setNotice("Draft updated from your current background.");
    });
  }

  function send(item: Outreach) {
    void task(smtp ? "Sending to test inbox" : "Logging dry run", async () => {
      const result = await api<{ at: string; mode: string }>("test-send", { subject: item.draft.subject, body: item.draft.body, token });
      update(item.id, { status: "Sent-test", sentAt: result.at, mode: result.mode, follow: item.follow || defaultFollow() });
      setToken("");
      setNotice(result.mode === "dry-run" ? "Sent (test) logged. No email left this app." : "Sent to the configured test inbox.");
    });
  }

  function checkMx(match: Match) {
    void task("Checking DNS", async () => {
      setMx(await api<Mx>("mx", { id: match.id }));
    });
  }

  function nav(index: number) {
    if (index === 1 && !matches.length && (saved.confirmed || showFacts)) { findPeople(); return; }
    go(index);
  }

  return <div className="shell">
    <header className="top">
      <div className="top-inner">
        <button className="brand" onClick={() => go(0)} aria-label="Firstline home"><span className="brand-icon"><ArrowUpRight size={22} strokeWidth={2.6}/></span>Firstline<span className="brand-dot">.</span></button>
        <span className="top-caption">Startup outreach workspace</span>
        <span className="test-badge"><span/> {smtp ? "SMTP test mode" : "Dry-run mode"}</span>
      </div>
    </header>
    <main className="main">
      <nav aria-label="Outreach steps" className="stepper">
        {steps.map(({ label, icon: Icon }, index) => <button key={label} disabled={!!busy} onClick={() => nav(index)} aria-current={index === step ? "step" : undefined} className={index === step ? "step current" : "step"}>
          <span className="step-icon"><Icon size={16}/></span><span>{label}</span><span className="step-num">0{index + 1}</span>
        </button>)}
      </nav>
      {step === 0 && <>
        <section className="hero">
          <div>
            <Label className="hero-label"><span className="little-dot"/> OUTREACH FOR INDIAN STARTUPS</Label>
            <h1>A better first <em>hello.</em></h1>
            <p>Find founders you have something in common with.<br className="desktop"/> Start with your background and see where it leads.</p>
          </div>
          <div className="hero-art" aria-hidden="true">
            <div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="orbit orbit-three"/>
            <div className="art-line"/><div className="art-icon"><MoveUpRight size={76} strokeWidth={1.15}/></div><div className="art-dot"/><div className="art-star"><Sparkles size={24}/></div>
          </div>
        </section>
        <div className="background-grid">
          <form className="card background-card" onSubmit={parse}>
            <div className="card-head"><div><Label>YOUR INPUT</Label><h2>Add your background</h2></div><button type="button" className="secondary sample" onClick={sampleCV} disabled={!!busy}><Sparkles size={16}/> Try with sample CV</button></div>
            <label className="drop" onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); setFile(event.dataTransfer.files[0]); }}>
              <Upload size={21}/><span><strong>{file ? file.name : "Click to upload or drop a PDF"}</strong><small>Selectable text · up to 3.8 MB</small></span>
              <input ref={upload} type="file" accept=".pdf,application/pdf" onChange={event => setFile(event.target.files?.[0])}/>
            </label>
            {file && <button className="link remove" type="button" onClick={() => { setFile(undefined); if (upload.current) upload.current.value = ""; }}>Remove PDF</button>}
            <label className="control">Or paste CV text<textarea rows={4} value={text} maxLength={30000} placeholder="Paste your education, experience and skills…" onChange={event => setText(event.target.value)}/></label>
            <div className="form-grid">
              {([["name", "Full name", "e.g. Mira Deshmukh"], ["city", "Where are you based or from?", "e.g. Bengaluru"], ["college", "Which college did you attend?", "e.g. BITS Pilani"], ["interests", "What do you spend time on?", "e.g. Voice AI, open source"], ["roles", "Roles you’re looking for", "e.g. Backend engineering"]] as const).map(([key, label, placeholder]) =>
                <label key={key} className={"control " + (key === "roles" ? "wide" : "")}>{label}<input value={answers[key]} placeholder={placeholder} maxLength={350} onChange={event => setAnswers({ ...answers, [key]: event.target.value })}/></label>
              )}
            </div>
            <button className="primary" disabled={!!busy}><ScanLine size={17}/>{busy === "Reading background" ? busy + "…" : "Read my background"}</button>
          </form>
          <aside className="side">
            <section className="card read-card">
              <div className="card-head"><div><Label>REVIEW YOUR FACTS</Label><h2>What we read</h2></div><span className="square"><ScanLine size={20}/></span></div>
              {showFacts ? <>
                <p className="muted">Check these details before ranking founders. Use commas for lists.</p>
                <div className="fact-fields">{fields.map(([key, label]) => <label className="control" key={key}>{label}<input disabled={!!busy} value={factInputs[key] ?? [saved.facts[key]].flat().join(", ")} maxLength={1500} onChange={event => {
                  const value = event.target.value;
                  setFactInputs(current => ({ ...current, [key]: value }));
                  setMatches([]);
                  setSaved(current => ({ ...current, confirmed: false, facts: { ...current.facts, [key]: Array.isArray(current.facts[key]) ? split(value) : value } }));
                  setMatches([]);
                }}/></label>)}</div>
                <button className="primary full" disabled={!!busy} onClick={findPeople}>{busy === "Finding people" ? busy + "…" : "Find people"}<ArrowRight size={17}/></button>
              </> : <div className="empty-read"><div className="empty-icon"><FileText size={26} strokeWidth={1.4}/></div><strong>Your facts will appear here</strong><p>Add your CV or use the sample to see the education, skills and other details we’ll use for matching.</p></div>}
            </section>
            <section className="directory"><div><Label>THE DIRECTORY</Label><div className="directory-count">{startupCount} <span>startups</span><span className="directory-sep"/> {founderCount} <span>founders</span></div></div><ArrowDownRight size={23}/></section>
          </aside>
        </div>
      </>}
      {step === 1 && <>
        <section className="section-intro"><Label>FOUNDER DIRECTORY</Label><h1>Find your people.</h1><p>Ranked using your reviewed background and public startup profiles.</p></section>
        {!matches.length ? <div className="card empty"><Users/><h2>Add your background to see matches</h2><button className="primary" onClick={() => go(0)}><ArrowLeft size={17}/> Background</button></div> : <>
          <details className="card weights"><summary><CircleHelp size={17}/> How matches are scored</summary><div>{Object.entries(weights).map(([key, value]) => <span className="chip" key={key}>{({ college: "Shared college", company: "Shared employer", skills: "Skill overlap", city: "Same city", interests: "Shared topic", hiring: "Public jobs" })[key as keyof typeof weights]} <strong>+{value}</strong></span>)}</div><p>Each signal counts once. Scores range from 0–100. YC cohort and disclosed funding stage are shown separately.</p></details>
          <div className="filter-bar">
            {(["sector", "city", "fundingStage", "stage"] as const).map(key => <label className="control" key={key}>{key === "stage" ? "YC cohort" : key === "fundingStage" ? "Funding stage" : key.charAt(0).toUpperCase() + key.slice(1)}<select value={filters[key]} onChange={event => { setFilters({ ...filters, [key]: event.target.value }); setLimit(12); }}><option value="">All {key === "city" ? "cities" : key === "stage" ? "cohorts" : key === "fundingStage" ? "stages" : "sectors"}</option>{[...new Set(matches.map(match => match.company[key] ?? "Undisclosed"))].sort().map(value => <option key={value}>{value}</option>)}</select></label>)}
            <span className="muted count">{filtered.length} founders</span>
          </div>
          <div className="people-grid">
            {filtered.slice(0, limit).map(match => <article className="card person-card" key={match.id}>
              <div className="person-top"><span className="avatar">{initials(match.person.name)}</span><span className="score">{match.score} pts</span></div>
              <h2>{match.person.name}</h2><p className="person-role">{match.person.role} · {match.company.name}</p>
              <p className="place"><MapPin size={14}/>{match.company.city} · {match.company.sector}</p>
              <div className="connection"><Label>CONNECTION</Label><p>{match.signals.length ? match.signals.slice(0, 2).map(signal => signal.label + " · " + signal.values[0]).join(" / ") : "No overlap in the available facts."}</p></div>
              <div className="card-actions"><button className="secondary" disabled={!!busy} onClick={() => { setMx(undefined); setProfile(match); }}>View profile <ArrowUpRight size={15}/></button><button className="primary compact" disabled={!!busy} onClick={() => openDraft(match)}>Draft <ArrowRight size={15}/></button></div>
            </article>)}
          </div>
          {!filtered.length && <div className="card empty"><p>No founders match these filters.</p><button className="secondary" onClick={() => setFilters({ sector: "", city: "", fundingStage: "", stage: "" })}>Clear filters</button></div>}
          {limit < filtered.length && <button className="secondary more" onClick={() => setLimit(limit + 12)}>Show more founders</button>}
        </>}
      </>}
      {step === 2 && <>
        <section className="section-intro"><Label>OUTREACH DRAFTS</Label><h1>Make it sound like you.</h1><p>Review what the draft draws on, then edit it before a test send.</p></section>
        {!active ? <div className="card empty"><Send/><h2>No drafts yet</h2><button className="primary" onClick={() => nav(1)}>Find people <ArrowRight size={17}/></button></div> : <div className="email-grid">
          <aside className="card draft-list"><Label>DRAFTS</Label>{saved.outreach.map(item => <button className={item.id === active.id ? "draft-choice chosen" : "draft-choice"} key={item.id} onClick={() => { setSelected(item.id); setToken(""); setNotice(""); }} disabled={!!busy}><span className="avatar">{initials(item.person)}</span><span><strong>{item.person}</strong><small>{item.company} · {item.status}</small></span></button>)}</aside>
          <section className="card compose">
            <div className="card-head"><div><Label>COMPOSE</Label><h2>{active.person}</h2><p className="muted">{active.company}</p></div><span className="square"><Send size={18}/></span></div>
            <div className="delivery"><FlaskConical size={17}/>{smtp ? "Delivering to the server’s configured test inbox only" : "Dry run · logs a test send without delivering an email"}</div>
            <label className="control">Subject<input disabled={!!busy} value={active.draft.subject} maxLength={250} onChange={event => update(active.id, { draft: { ...active.draft, subject: event.target.value } })}/></label>
            <label className="control">Message<textarea disabled={!!busy} aria-label="Message" rows={12} value={active.draft.body} maxLength={10000} onChange={event => update(active.id, { draft: { ...active.draft, body: event.target.value } })}/></label>
            <details className="evidence" open><summary>Sources used in the generated draft</summary>{active.draft.evidence.length ? <ul>{active.draft.evidence.map(signal => <li key={signal.label}><a href={signal.source} target="_blank" rel="noreferrer">{signal.label}: {signal.values.join(", ")} <ArrowUpRight size={13}/></a></li>)}</ul> : <p>No overlaps found. The draft uses a general introduction.</p>}<p className="muted">Your edits are saved as written. Check any claims you add.</p></details>
            {smtp && <label className="control">SMTP test token<input autoComplete="off" type="password" value={token} onChange={event => setToken(event.target.value)}/></label>}
            <div className="card-actions">
              <button className="secondary" disabled={!!busy} onClick={() => go(3)}>Open tracker <ArrowRight size={16}/></button>
              {showFacts && <button className="link" disabled={!!busy} onClick={() => regenerate(active)}>Regenerate draft</button>}
              {activeMatch && <button className="link" disabled={!!busy} onClick={() => { setProfile(activeMatch); setMx(undefined); }}>View profile</button>}
              <button className="primary" disabled={!!busy || !active.draft.subject.trim() || !active.draft.body.trim() || smtp && !token} onClick={() => send(active)}><Send size={17}/>{busy || "Send test"}</button>
            </div>
          </section>
        </div>}
      </>}
      {step === 3 && <>
        <section className="section-intro"><Label>OUTREACH TRACKER</Label><h1>Keep the conversation going.</h1><p>Track your drafts, test sends and follow-up dates. Update statuses as things change.</p></section>
        {!saved.outreach.length ? <div className="card empty"><Layers3/><h2>No outreach yet</h2><p>Draft a message to add someone to your tracker.</p><button className="primary" onClick={() => nav(1)}>Find people <ArrowRight size={17}/></button></div> : <div className="card table-wrap">
          <table><thead><tr><th>Founder</th><th>Status</th><th>Follow-up reminder</th><th>Last test send</th><th>Draft</th></tr></thead>
          <tbody>{saved.outreach.map(item => {
            const due = item.status !== "Closed" && item.follow && item.follow <= isoDate();
            return <tr key={item.id}><td><strong>{item.person}</strong><small>{item.company}</small></td><td><select aria-label={"Status for " + item.person} value={item.status} onChange={event => update(item.id, { status: event.target.value as Outreach["status"] })}>{statuses.map(status => <option key={status}>{status}</option>)}</select></td><td><input aria-label={"Follow-up date for " + item.person} type="date" value={item.follow} onChange={event => update(item.id, { follow: event.target.value })}/>{due && <small className="due">Follow-up due</small>}</td><td>{item.sentAt ? <>{new Date(item.sentAt).toLocaleDateString()}<small>{item.mode === "smtp" ? "SMTP test" : "Dry run"}</small></> : "—"}</td><td><button className="link" onClick={() => { setSelected(item.id); go(2); }}>Open <ArrowUpRight size={14}/></button></td></tr>;
          })}</tbody></table>
        </div>}
      </>}
      <div className="feedback" aria-live="polite">{failure && <p className="toast error" role="alert">{failure}<button aria-label="Dismiss error" onClick={() => setFailure("")}>×</button></p>}{notice && <p className="toast"><Check size={16}/>{notice}<button aria-label="Dismiss message" onClick={() => setNotice("")}>×</button></p>}</div>
      <footer><span>Firstline</span><span>Profile and outreach saved in this browser</span><span>Built for Proofr</span></footer>
    </main>
    <dialog ref={dialog} onClose={() => setProfile(undefined)} className="profile-dialog">
      {profile && <>
        <div className="card-head"><Label>FOUNDER PROFILE</Label><button className="secondary compact" aria-label="Close profile" onClick={() => setProfile(undefined)}>Close</button></div>
        <div className="profile-name"><span className="avatar">{initials(profile.person.name)}</span><div><h2>{profile.person.name}</h2><p className="muted">{profile.person.role} · {profile.company.name}</p></div></div>
        <h3>Background</h3><p><strong>Education</strong> · {profile.person.college.join(", ") || "Unlisted in the source"}</p><p><strong>Past companies</strong> · {profile.person.companies.join(", ") || "Unlisted in the source"}</p>
        <h3>{profile.company.name}</h3><p className="muted">{profile.company.city} · {profile.company.sector} · {profile.company.stage}</p><p>{profile.company.description}</p>{profile.company.fundingSource && <p><a href={profile.company.fundingSource} target="_blank" rel="noreferrer">{profile.company.funding} <ArrowUpRight size={13} className="inline"/></a></p>}<p><strong>Why work here</strong> · {profile.company.why}</p>
        <h3>Match score · {profile.score}</h3>{profile.signals.length ? <ul>{profile.signals.map(signal => <li key={signal.label}><a target="_blank" rel="noreferrer" href={signal.source}>+{signal.points} {signal.label} · {signal.values.join(", ")}</a></li>)}</ul> : <p className="muted">No overlap in the available facts.</p>}
        <div className="source-links"><a href={profile.company.website} target="_blank" rel="noreferrer">Company website <ArrowUpRight size={14}/></a><a href={profile.person.source} target="_blank" rel="noreferrer">YC company and founder profile <ArrowUpRight size={14}/></a>{profile.company.locationSource && <a href={profile.company.locationSource} target="_blank" rel="noreferrer">India location source <ArrowUpRight size={14}/></a>}</div>
        <div className="mx-box"><h3>Email pattern candidates</h3><p className="muted">The DNS check looks for MX records on the company domain. Every mailbox guess is unverified.</p>{mx && <><p><strong>{mx.status}</strong> · {mx.detail}</p><ul>{mx.candidates.map(candidate => <li key={candidate}><code>{candidate}</code></li>)}</ul></>}<button className="secondary" disabled={!!busy} onClick={() => checkMx(profile)}>{busy === "Checking DNS" ? "Checking DNS…" : "Generate patterns and check MX"}</button></div>
        {failure && <p className="inline-error" role="alert">{failure}</p>}
        <button className="primary full" disabled={!!busy} onClick={() => openDraft(profile)}>{busy === "Writing draft" ? "Writing draft…" : "Open email draft"}<ArrowRight size={17}/></button>
      </>}
    </dialog>
  </div>;
}
