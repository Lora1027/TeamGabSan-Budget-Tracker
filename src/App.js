
import React, {useEffect, useMemo, useState} from 'react';

const uid = () => Math.random().toString(36).slice(2,10);
const todayISO = () => new Date().toISOString().slice(0,10);
const fmtMoney = n => (isNaN(n) ? "$0.00" : Number(n).toLocaleString("en-CA",{style:"currency", currency:"CAD"}));
const DEFAULT_EXPENSE_CATS = ["Rent/Mortgage","Groceries","Gas","Utilities","Internet/Phone","Kids/School","Health","Debt","Gifts","Fun"];
const DEFAULT_SAVINGS_GOALS = ["Emergency","Vacation","Gifts","Tuition","Car","Christmas","Home"];

function parseISO(s){ const d=new Date(s); return isNaN(d.getTime()) ? new Date() : d; }
function getPeriodForDate(date, anchor){
  const d=new Date(date.getFullYear(),date.getMonth(),date.getDate());
  const a=new Date(anchor.getFullYear(),anchor.getMonth(),anchor.getDate());
  const diff=Math.floor((d-a)/(1000*60*60*24));
  const offset=((diff%14)+14)%14;
  const start=new Date(d); start.setDate(d.getDate()-offset);
  const end=new Date(start); end.setDate(start.getDate()+13);
  return {start,end};
}
const addDays=(d,n)=>{ const x=new Date(d); x.setDate(x.getDate()+n); return x; };
const toISO=d=>d.toISOString().slice(0,10);

const LS={users:'fb_users_v1', trackers:'fb_trackers_v1', session:'fb_session_v1'};
const load=(k,f)=>{ try{const r=localStorage.getItem(k); return r? JSON.parse(r):f;}catch{return f;} };
const save=(k,v)=>localStorage.setItem(k, JSON.stringify(v));

export default function App(){
  const [users,setUsers]=useState(()=>load(LS.users,{}));
  const [trackers,setTrackers]=useState(()=>load(LS.trackers,{}));
  const [session,setSession]=useState(()=>load(LS.session,null));
  useEffect(()=>save(LS.users,users),[users]);
  useEffect(()=>save(LS.trackers,trackers),[trackers]);
  useEffect(()=>save(LS.session,session),[session]);

  const user = session?.email ? users[session.email] : null;
  const tracker = session?.familyId ? trackers[session.familyId] : null;

  return (
    <div>
      <header style={{position:'sticky',top:0,background:'#ffffffcc',backdropFilter:'blur(6px)',borderBottom:'1px solid #e5e7eb'}}>
        <div className='container hstack' style={{justifyContent:'space-between'}}>
          <div className='hstack' style={{gap:12}}>
            <div style={{fontSize:24}}>💸</div>
            <div>
              <div style={{fontWeight:700}}>Family Budget (Bi‑Weekly)</div>
              <div style={{fontSize:12,color:'#64748b'}}>Simple. Shared. Kid‑friendly.</div>
            </div>
          </div>
          {tracker && <div style={{textAlign:'right'}}><div style={{fontWeight:600}}>{tracker.name}</div><div className='badge'>Family Code: {tracker.id}</div></div>}
        </div>
      </header>

      <main className='container vstack'>
        {(!user || !tracker) ? (
          <Auth users={users} setUsers={setUsers} trackers={trackers} setTrackers={setTrackers} setSession={setSession}/>
        ) : (
          <Dashboard session={session} setSession={setSession} users={users} trackers={trackers} setTrackers={setTrackers}/>
        )}
      </main>
      <footer className='container' style={{paddingBottom:32,fontSize:12,color:'#64748b'}}>Data stays on this device. Use Backup/Restore to move.</footer>
    </div>
  );
}

function Card({children}){ return <div className='card'>{children}</div>; }
function Label({children}){ return <span className='label'>{children}</span>; }
function TextInput({label,type='text',value,onChange,placeholder,required}){
  return (<label className='vstack'><Label>{label}</Label><input className='input' type={type} value={value} onChange={e=>onChange(e.target.value)} placeholder={placeholder} required={required}/></label>);
}

function Auth({users,setUsers,trackers,setTrackers,setSession}){
  return (
    <div className='vstack'>
      <Card>
        <div style={{fontWeight:600,fontSize:18,marginBottom:8}}>How it works</div>
        <ol style={{paddingLeft:18,display:'grid',gap:6,fontSize:14,color:'#334155'}}>
          <li>Create a family or join with a code.</li>
          <li>Name the tracker (you can rename later).</li>
          <li>Pick your Payday Start (beginning of 2‑week window).</li>
          <li>Add Income / Expenses / Savings / Emergency.</li>
        </ol>
      </Card>
      <div className='grid cols-2'>
        <Card><div style={{fontWeight:600,marginBottom:8}}>Sign In</div><Login users={users} trackers={trackers} setSession={setSession}/></Card>
        <Card><div style={{fontWeight:600,marginBottom:8}}>Create New Family</div><CreateFamily users={users} setUsers={setUsers} trackers={trackers} setTrackers={setTrackers} setSession={setSession}/></Card>
      </div>
      <Card><div style={{fontWeight:600,marginBottom:8}}>Join Existing Family</div><Join users={users} setUsers={setUsers} trackers={trackers} setTrackers={setTrackers} setSession={setSession}/></Card>
    </div>
  );
}

function Login({users,trackers,setSession}){
  const [email,setEmail]=useState(''); const [pass,setPass]=useState('');
  function onSubmit(e){
    e.preventDefault();
    const u=users[email];
    if(!u || u.pass!==pass){ alert('Wrong email or password'); return; }
    if(!u.familyId || !trackers[u.familyId]){ alert('No family tracker found'); return; }
    setSession({email, familyId:u.familyId});
    const tr=trackers[u.familyId];
    if(!tr.name || tr.name==='My Family Budget'){
      const name=window.prompt('Name your tracker:', tr.name || 'My Family Budget')||tr.name||'My Family Budget';
      const next={...tr,name}; const all={...trackers,[tr.id]:next}; localStorage.setItem(LS.trackers, JSON.stringify(all));
    }
  }
  return (<form onSubmit={onSubmit} className='grid' style={{gap:8}}>
    <TextInput label='Email' value={email} onChange={setEmail} required/>
    <TextInput label='Password' type='password' value={pass} onChange={setPass} required/>
    <button className='btn primary'>Sign In</button>
  </form>);
}

function CreateFamily({users,setUsers,trackers,setTrackers,setSession}){
  const [name,setName]=useState(''); const [email,setEmail]=useState(''); const [pass,setPass]=useState('');
  const [trackerName,setTrackerName]=useState(''); const [anchorISO,setAnchorISO]=useState(todayISO());
  function onSubmit(e){
    e.preventDefault();
    if(users[email]){ alert('Email exists. Sign in.'); return; }
    const familyId=uid();
    const newUsers={...users,[email]:{name,email,pass,familyId}};
    const newTracker={id:familyId,name:trackerName||'My Family Budget',anchorISO,members:[email],data:{income:[],expenses:[],savings:[],emergency:[]}};
    setUsers(newUsers); setTrackers({...trackers,[familyId]:newTracker}); setSession({email,familyId});
  }
  return (<form onSubmit={onSubmit} className='grid' style={{gap:8}}>
    <TextInput label='Your Name' value={name} onChange={setName} required/>
    <TextInput label='Email' value={email} onChange={setEmail} required/>
    <TextInput label='Password' type='password' value={pass} onChange={setPass} required/>
    <TextInput label='Tracker Name' value={trackerName} onChange={setTrackerName} required/>
    <TextInput label='Payday Start (anchor)' type='date' value={anchorISO} onChange={setAnchorISO} required/>
    <button className='btn primary'>Create Family</button>
  </form>);
}

function Join({users,setUsers,trackers,setTrackers,setSession}){
  const [name,setName]=useState(''); const [email,setEmail]=useState(''); const [pass,setPass]=useState('');
  const [familyId,setFamilyId]=useState('');
  function onSubmit(e){
    e.preventDefault();
    if(users[email]){ alert('Email exists. Sign in.'); return; }
    const tr=trackers[familyId]; if(!tr){ alert('Family Code not found'); return; }
    const newUsers={...users,[email]:{name,email,pass,familyId}};
    const newTracker={...tr, members:[...new Set([...(tr.members||[]), email])]};
    setUsers(newUsers); setTrackers({...trackers,[familyId]:newTracker}); setSession({email,familyId});
  }
  return (<form onSubmit={onSubmit} className='grid' style={{gap:8}}>
    <TextInput label='Your Name' value={name} onChange={setName} required/>
    <TextInput label='Email' value={email} onChange={setEmail} required/>
    <TextInput label='Password' type='password' value={pass} onChange={setPass} required/>
    <TextInput label='Family Code' value={familyId} onChange={setFamilyId} required/>
    <button className='btn'>Join Family</button>
  </form>);
}

function Dashboard({session,setSession,users,trackers,setTrackers}){
  const tracker=trackers[session.familyId];
  const [tab,setTab]=useState('overview');
  const anchor = useMemo(()=>parseISO(tracker.anchorISO || todayISO()),[tracker.anchorISO]);
  const [viewDate,setViewDate]=useState(new Date());
  const period=useMemo(()=>getPeriodForDate(viewDate,anchor),[viewDate,anchor]);
  const periodEntries=useMemo(()=>filterByPeriod(tracker.data,period),[tracker.data,period]);
  const totals=useMemo(()=>totalsOf(periodEntries),[periodEntries]);

  function patch(p){ const next={...trackers[tracker.id], ...p}; setTrackers({...trackers,[tracker.id]:next}); }
  function add(kind,entry){ const n={...tracker}; n.data={...n.data,[kind]:[...n.data[kind], entry]}; setTrackers({...trackers,[tracker.id]:n}); }
  function del(kind,id){ const n={...tracker}; n.data={...n.data,[kind]: n.data[kind].filter(x=>x.id!==id)}; setTrackers({...trackers,[tracker.id]:n}); }

  return (<div className='vstack'>
    <Card>
      <div className='hstack' style={{justifyContent:'space-between',flexWrap:'wrap',gap:12}}>
        <div><div style={{fontWeight:600,fontSize:18}}>Hello, {users[session.email]?.name}!</div><div className='badge'>Family Code: {tracker.id}</div></div>
        <div className='hstack'>
          <button className='btn' onClick={()=>{ const n=prompt('Rename your tracker:', tracker.name)||tracker.name; patch({name:n}); }}>Rename Tracker</button>
          <button className='btn' onClick={()=>{ const iso=prompt('Set Payday Start (YYYY-MM-DD):', tracker.anchorISO)||tracker.anchorISO; if(/^\d{4}-\d{2}-\d{2}$/.test(iso)) patch({anchorISO:iso}); }}>Set Payday Start</button>
          <button className='btn' onClick={()=>setSession(null)}>Log Out</button>
        </div>
      </div>
    </Card>

    <div className='grid cols-4'>
      <Stat title='Income (this period)' value={fmtMoney(totals.income)} />
      <Stat title='Expenses (this period)' value={fmtMoney(totals.expenses)} />
      <Stat title='Saved (goals)' value={fmtMoney(totals.savings)} />
      <Stat title='Emergency Put Aside' value={fmtMoney(totals.emergency)} />
    </div>

    <Card>
      <div className='hstack' style={{gap:8,flexWrap:'wrap'}}>
        <button className='btn' onClick={()=>setViewDate(addDays(period.start,-1))}>◀ Previous</button>
        <div className='badge'>{toISO(period.start)} → {toISO(period.end)}</div>
        <button className='btn' onClick={()=>setViewDate(addDays(period.end,1))}>Next ▶</button>
        <button className='btn' style={{marginLeft:'auto'}} onClick={()=>setViewDate(new Date())}>Jump to Today</button>
      </div>
    </Card>

    <nav className='hstack' style={{flexWrap:'wrap',gap:8}}>
      {['overview','income','expenses','savings','emergency','history','backup','report'].map(k=> (
        <button key={k} className={'btn'+(tab===k?' primary':'')} onClick={()=>setTab(k)}>
          {k==='overview'?'Overview':k==='income'?'Add Income':k==='expenses'?'Add Expense':k==='savings'?'Add Savings':k==='emergency'?'Add Emergency':k==='history'?'All Entries':k==='backup'?'Backup / Restore':'Bi-Weekly Report'}
        </button>
      ))}
    </nav>

    {tab==='overview' && (<Overview periodEntries={periodEntries} deleteEntry={del} users={users} />)}
    {tab==='income' && (<Entry kind='income' onAdd={add} users={users} session={session} />)}
    {tab==='expenses' && (<Entry kind='expenses' onAdd={add} users={users} session={session} />)}
    {tab==='savings' && (<Entry kind='savings' onAdd={add} users={users} session={session} />)}
    {tab==='emergency' && (<Entry kind='emergency' onAdd={add} users={users} session={session} />)}
    {tab==='history' && (<History data={tracker.data} deleteEntry={del} users={users} />)}
    {tab==='backup' && (<Backup tracker={tracker} trackers={trackers} setTrackers={setTrackers} />)}
    {tab==='report' && (<Report periodEntries={periodEntries} totals={totals} period={period} tracker={tracker} />)}

    <Card>
      <div style={{fontWeight:600, marginBottom:6}}>Spending Money (this period)</div>
      <div style={{fontSize:22, fontWeight:700}}>{fmtMoney(totals.income - totals.expenses - totals.savings - totals.emergency)}</div>
      <div style={{fontSize:12, color:'#64748b'}}>Money in minus all the jars.</div>
    </Card>
  </div>);
}

function Stat({title,value}){ return (<div className='card'><div className='label'>{title}</div><div style={{fontWeight:700,fontSize:18,marginTop:4}}>{value}</div></div>); }

function filterByPeriod(data, p){
  const ok=iso=>{ const d=parseISO(iso); return d>=p.start && d<=p.end; };
  return { income:data.income.filter(ok), expenses:data.expenses.filter(ok), savings:data.savings.filter(ok), emergency:data.emergency.filter(ok) };
}
function totalsOf(pe){
  const sum=arr=>arr.reduce((a,b)=>a+(Number(b.amount)||0),0);
  return { income:sum(pe.income), expenses:sum(pe.expenses), savings:sum(pe.savings), emergency:sum(pe.emergency) };
}

function Overview({periodEntries, deleteEntry, users}){
  return (
    <div className='grid cols-2'>
      <Card><h3 style={{fontWeight:600, marginBottom:8}}>Income</h3><List kind='income' rows={periodEntries.income} deleteEntry={deleteEntry} users={users} empty='No income yet.'/></Card>
      <Card><h3 style={{fontWeight:600, marginBottom:8}}>Expenses</h3><List kind='expenses' rows={periodEntries.expenses} deleteEntry={deleteEntry} users={users} empty='No expenses yet.'/></Card>
      <Card><h3 style={{fontWeight:600, marginBottom:8}}>Savings (goals)</h3><List kind='savings' rows={periodEntries.savings} deleteEntry={deleteEntry} users={users} empty='No savings yet.'/></Card>
      <Card><h3 style={{fontWeight:600, marginBottom:8}}>Emergency Fund</h3><List kind='emergency' rows={periodEntries.emergency} deleteEntry={deleteEntry} users={users} empty='No emergency deposits yet.'/></Card>
    </div>
  );
}

function List({kind, rows, deleteEntry, users, empty}){
  if(!rows.length) return <p style={{fontSize:14,color:'#64748b'}}>{empty}</p>;
  const head = kind==='expenses' ? 'Category' : kind==='savings' ? 'Goal' : kind==='income' ? 'Source' : 'Note';
  return (
    <div style={{overflow:'auto'}}>
      <table className='table'><thead><tr><th>Date</th><th>Who</th><th>{head}</th><th>Amount</th><th></th></tr></thead>
      <tbody>{rows.map(r=> (<tr key={r.id}>
        <td>{r.date}</td><td>{r.whoName || r.who || '—'}</td><td>{r.category || r.goal || r.source || r.note || '—'}</td>
        <td style={{fontWeight:600}}>{fmtMoney(Number(r.amount)||0)}</td>
        <td style={{textAlign:'right'}}><button className='btn' onClick={()=>deleteEntry(kind,r.id)}>Delete</button></td>
      </tr>))}</tbody></table>
    </div>
  );
}

function Entry({kind,onAdd,users,session}){
  const me=users[session.email];
  const [date,setDate]=useState(todayISO()), [amount,setAmount]=useState(''), [who,setWho]=useState(session.email);
  const [source,setSource]=useState(''), [category,setCategory]=useState(''), [goal,setGoal]=useState(''), [note,setNote]=useState('');
  const members = Object.values(users).filter(u=>u.familyId===me.familyId);
  function submit(e){
    e.preventDefault();
    const entry={ id:uid(), date, amount:Number(amount||0), who, whoName: users[who]?.name || me.name };
    if(kind==='income') entry.source=source||'Pay';
    if(kind==='expenses') entry.category=category||'Other';
    if(kind==='savings') entry.goal=goal||'General';
    if(kind==='emergency') entry.note=note||'Deposit';
    onAdd(kind, entry); setAmount('');
  }
  return (<Card>
    <h3 style={{fontWeight:600, marginBottom:8}}>{kind==='income'?'Add Income':kind==='expenses'?'Add Expense':kind==='savings'?'Add Savings':'Add Emergency'}</h3>
    <form onSubmit={submit} className='grid' style={{gap:12, gridTemplateColumns:'repeat(5,1fr)'}}>
      <TextInput label='Date' type='date' value={date} onChange={setDate}/>
      <label className='vstack'><Label>Who</Label>
        <select className='input' value={who} onChange={e=>setWho(e.target.value)}>{members.map(u=>(<option key={u.email} value={u.email}>{u.name} ({u.email})</option>))}</select>
      </label>
      {kind==='income' && <TextInput label='Source' value={source} onChange={setSource} placeholder='Pay / Tips / Other'/>}
      {kind==='expenses' && (<label className='vstack'><Label>Category</Label><input list='expense-cats' className='input' value={category} onChange={e=>setCategory(e.target.value)} placeholder='Groceries / Gas / Rent / etc'/><datalist id='expense-cats'>{DEFAULT_EXPENSE_CATS.map(c=>(<option key={c} value={c}/>))}</datalist></label>)}
      {kind==='savings' && (<label className='vstack'><Label>Goal</Label><input list='savings-goals' className='input' value={goal} onChange={e=>setGoal(e.target.value)} placeholder='Vacation / Tuition / Gifts'/><datalist id='savings-goals'>{DEFAULT_SAVINGS_GOALS.map(g=>(<option key={g} value={g}/>))}</datalist></label>)}
      {kind==='emergency' && <TextInput label='Note' value={note} onChange={setNote} placeholder='Deposit / Car Fix / etc'/>}
      <TextInput label='Amount' type='number' value={amount} onChange={setAmount} placeholder='0.00'/>
      <div style={{gridColumn:'1 / -1'}}><button className='btn primary'>Add</button></div>
    </form>
  </Card>);
}

function History({data, deleteEntry, users}){
  const all=[...data.income.map(x=>({...x,kind:'income'})), ...data.expenses.map(x=>({...x,kind:'expenses'})), ...data.savings.map(x=>({...x,kind:'savings'})), ...data.emergency.map(x=>({...x,kind:'emergency'}))].sort((a,b)=>(a.date<b.date?1:-1));
  if(!all.length) return <Card><p style={{fontSize:14,color:'#64748b'}}>No entries yet.</p></Card>;
  return (<Card>
    <h3 style={{fontWeight:600, marginBottom:8}}>All Entries</h3>
    <div style={{overflow:'auto'}}>
      <table className='table'><thead><tr><th>Date</th><th>Type</th><th>Who</th><th>Details</th><th>Amount</th><th></th></tr></thead>
      <tbody>{all.map(r=> (<tr key={r.id}>
        <td>{r.date}</td><td style={{textTransform:'capitalize'}}>{r.kind}</td><td>{r.whoName || r.who}</td><td>{r.category || r.goal || r.source || r.note || '—'}</td>
        <td style={{fontWeight:600}}>{fmtMoney(Number(r.amount)||0)}</td><td style={{textAlign:'right'}}><button className='btn' onClick={()=>deleteEntry(r.kind,r.id)}>Delete</button></td>
      </tr>))}</tbody></table>
    </div>
  </Card>);
}

function Backup({tracker,trackers,setTrackers}){
  function exp(){
    const blob=new Blob([JSON.stringify(tracker,null,2)],{type:'application/json'});
    const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download=`${(tracker.name||'budget').replace(/\s+/g,'_')}_backup.json`; a.click(); URL.revokeObjectURL(url);
  }
  function imp(e){
    const f=e.target.files?.[0]; if(!f) return;
    const r=new FileReader(); r.onload=()=>{try{ const j=JSON.parse(r.result); if(!j?.id) throw new Error(); setTrackers(p=>({...p,[j.id]:j})); alert('Imported!'); }catch{ alert('Bad backup file'); }}; r.readAsText(f);
  }
  return (<Card>
    <h3 style={{fontWeight:600, marginBottom:8}}>Backup / Restore</h3>
    <div className='hstack' style={{gap:8,flexWrap:'wrap'}}>
      <button className='btn' onClick={exp}>Download Backup</button>
      <label className='btn' style={{cursor:'pointer'}}>Upload Backup<input type='file' accept='application/json' style={{display:'none'}} onChange={imp}/></label>
    </div>
  </Card>);
}

function Report({periodEntries, totals, period, tracker}){
  return (<Card>
    <div className='hstack' style={{justifyContent:'space-between', marginBottom:8}}>
      <div><div style={{fontWeight:600, fontSize:18}}>Bi‑Weekly Report</div><div className='label'>{toISO(period.start)} → {toISO(period.end)} • {tracker.name}</div></div>
      <button className='btn' onClick={()=>window.print()}>Print Report</button>
    </div>
    <div className='grid cols-4'>
      <Stat title='Income' value={fmtMoney(totals.income)} />
      <Stat title='Expenses' value={fmtMoney(totals.expenses)} />
      <Stat title='Saved' value={fmtMoney(totals.savings)} />
      <Stat title='Emergency' value={fmtMoney(totals.emergency)} />
    </div>
  </Card>);
}
