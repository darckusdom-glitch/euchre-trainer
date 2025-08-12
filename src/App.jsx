import React, { useEffect, useRef, useState } from "react";

const SUITS = ["S", "H", "D", "C"];
const RANKS = ["9", "10", "J", "Q", "K", "A"];

function makeCard(suit, rank) { return { suit, rank, id: `${rank}${suit}` }; }
function fullDeck() { const deck=[]; for (const s of SUITS) for (const r of RANKS) deck.push(makeCard(s,r)); return deck; }
function sameColor(a,b){const red=new Set(["H","D"]); const black=new Set(["S","C"]); return (red.has(a)&&red.has(b))||(black.has(a)&&black.has(b));}
function trumpRankValue(card,trump){ if(card.rank==="J"&&card.suit===trump)return 200; if(card.rank==="J"&&sameColor(card.suit,trump)&&card.suit!==trump)return 190; const o={A:180,K:170,Q:160,J:150,"10":140,"9":130}; if(card.suit===trump)return o[card.rank]; return 0;}
function leftBower(card,trump){return card.rank==="J"&&sameColor(card.suit,trump)&&card.suit!==trump;}
function sameSuitAsLed(card,led,trump){ if(leftBower(card,trump)) return led===trump; return card.suit===led; }
function nonTrumpRankValue(card){const o={A:80,K:70,Q:60,J:50,"10":40,"9":30}; return o[card.rank];}
function compareForTrick(a,b,led,trump){const at=trumpRankValue(a,trump), bt=trumpRankValue(b,trump); if(at||bt) return at-bt; const al=sameSuitAsLed(a,led,trump)?nonTrumpRankValue(a):0; const bl=sameSuitAsLed(b,led,trump)?nonTrumpRankValue(b):0; return al-bl;}
function shuffle(arr,rng){const a=arr.slice(); for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1)); [a[i],a[j]]=[a[j],a[i]];} return a;}
function mulberry32(seed){ return function(){ let t=(seed+=0x6d2b79f5); t=Math.imul(t^(t>>>15),t|1); t^=t+Math.imul(t^(t>>>7),t|61); return ((t^(t>>>14))>>>0)/4294967296; };}

function lowest(cards,trump){return cards.slice().sort((a,b)=>trumpRankValue(a,trump)-trumpRankValue(b,trump)||nonTrumpRankValue(a)-nonTrumpRankValue(b))[0];}
function lowestOfSuit(cards,led,trump){const suiters=cards.filter(c=>sameSuitAsLed(c,led,trump)); if(!suiters.length)return null; return suiters.slice().sort((a,b)=>compareForTrick(a,b,led,trump))[0];}
function pickBotCard(hand,led,trump,currentBest){ if(!led){ const tr=hand.filter(c=>trumpRankValue(c,trump)>0).sort((a,b)=>trumpRankValue(a,trump)-trumpRankValue(b,trump)); if(tr.length>=2) return tr[0]; const off=hand.filter(c=>trumpRankValue(c,trump)===0); if(off.length) return off.slice().sort((a,b)=>nonTrumpRankValue(b)-nonTrumpRankValue(a))[0]; return tr[0]||hand[0]; } const sLow=lowestOfSuit(hand,led,trump); if(sLow){ if(currentBest){ const follows=hand.filter(c=>sameSuitAsLed(c,led,trump)).sort((a,b)=>compareForTrick(a,b,led,trump)); const winners=follows.filter(c=>compareForTrick(c,currentBest,led,trump)>0); return winners[0]??follows[0]; } return sLow; } const tr=hand.filter(c=>trumpRankValue(c,trump)>0).sort((a,b)=>trumpRankValue(a,trump)-trumpRankValue(b,trump)); return tr[0]??lowest(hand,trump);}

function dealHands(rng){const deck=shuffle(fullDeck(),rng); const hands=[[],[],[],[]]; let i=0; for(let r=0;r<5;r++)for(let p=0;p<4;p++)hands[p].push(deck[i++]); return {hands: hands, kitty: []};}
function legalPlays(hand,led,trump){ if(!led) return hand.slice(); const follow=hand.filter(c=>sameSuitAsLed(c,led,trump)); return follow.length?follow:hand.slice(); }
function trickWinner(trick,led,trump){ let best=trick[0]; for(let i=1;i<trick.length;i++){ if(compareForTrick(trick[i].card,best.card,led,trump)>0) best=trick[i]; } return best.seat; }
function scoreHand(taken,makerTeam,loneSeat){ const t0=taken[0]+taken[2], t1=taken[1]+taken[3]; const makerTricks=makerTeam===0?t0:t1; const oppTeam=makerTeam===0?1:0; let s0=0,s1=0; const loner=loneSeat!==null; if(makerTricks>=3){ if(makerTricks===5){ if(loner){ if(makerTeam===0)s0+=4; else s1+=4; } else { if(makerTeam===0)s0+=2; else s1+=2; } } else { if(makerTeam===0)s0+=1; else s1+=1; } } else { if(oppTeam===0)s0+=2; else s1+=2; } return {team0:s0, team1:s1}; }

function CardView({ c, disabled, onClick, highlight }){
  const suitMap={S:"♠",H:"♥",D:"♦",C:"♣"};
  const color=(c.suit==="H"||c.suit==="D")?"text-red-600":"text-gray-900";
  return (<button disabled={disabled} onClick={onClick} className={`inline-flex items-center justify-center rounded-xl border px-3 py-2 text-base font-semibold shadow-sm m-1 ${highlight?"ring-2 ring-indigo-500":""} ${disabled?"opacity-40":"hover:shadow"}`} title={c.id}><span className={color}>{c.rank}{suitMap[c.suit]}</span></button>);
}

function HandRow({ label, cards, faceUp, onPlay, led, trump, active }){
  const hidden=(c)=>({...c,id:"??"});
  const legals=legalPlays(cards,led,trump);
  const isLegal=(c)=>legals.some(x=>x.id===c.id);
  return (<div className={`p-2 border rounded-2xl ${active?"ring-2 ring-indigo-500":""}`}>
    <div className="text-xs opacity-70 mb-1">{label}</div>
    <div className="flex flex-wrap">
      {cards.map(c=>(<CardView key={c.id+(faceUp?"":"-hidden")} c={faceUp?c:hidden(c)} disabled={!onPlay||!isLegal(c)} onClick={onPlay?(()=>onPlay(c)):undefined} />))}
    </div>
  </div>);
}

function Metric({ name, value }){
  return (<div className="p-3 rounded-xl border text-center"><div className="text-xs opacity-70">{name}</div><div className="text-xl font-bold">{value}</div></div>);
}

export default function App(){
  const [seed,setSeed]=useState(42);
  const rngRef=useRef(()=>Math.random());
  useEffect(()=>{rngRef.current=mulberry32(seed);},[seed]);

  const [trump,setTrump]=useState("H");
  const [dealer,setDealer]=useState(3);
  const [mySeat,setMySeat]=useState(0);
  const [showAll,setShowAll]=useState(true);
  const [botDelay,setBotDelay]=useState(300);

  const [score,setScore]=useState({team0:0, team1:0});
  const [makerTeam,setMakerTeam]=useState(0);
  const [loneSeat,setLoneSeat]=useState(null);

  const [state,setState]=useState(()=>({hands:[[],[],[],[]], trump, leader:(dealer+1)%4, trick:[], taken:[0,0,0,0], makerTeam, loneSeat, finished:false}));

  const newHand=()=>{
    const {hands}=dealHands(rngRef.current);
    setState({hands, trump, leader:(dealer+1)%4, trick:[], taken:[0,0,0,0], makerTeam, loneSeat, finished:false});
  };

  useEffect(()=>{
    if(state.finished) return;
    const turnSeat=(state.leader+state.trick.length)%4;
    const isHumanTurn=turnSeat===mySeat && (loneSeat===mySeat || loneSeat===null);
    if(!isHumanTurn){
      const t=setTimeout(()=>{
        setState(prev=>{
          if(prev.finished) return prev;
          const seat=(prev.leader+prev.trick.length)%4;
          const hand=prev.hands[seat];
          const ledSuit=prev.trick.length===0?null:(leftBower(prev.trick[0].card,prev.trump)?prev.trump:prev.trick[0].card.suit);
          const play=pickBotCard(hand,ledSuit,prev.trump,prev.trick.length?prev.trick[prev.trick.length-1].card:null);
          const idx=hand.findIndex(x=>x.id===play.id);
          const newHands=prev.hands.map((h,i)=>(i===seat?h.filter((_,j)=>j!==idx):h.slice()));
          const newTrick=prev.trick.concat([{seat,card:play}]);
          const newLed=ledSuit ?? (leftBower(play,prev.trump)?prev.trump:play.suit);
          return advanceIfTrickDone({...prev, hands:newHands, trick:newTrick}, newLed);
        });
      }, botDelay);
      return ()=>clearTimeout(t);
    }
  }, [state, mySeat, botDelay, loneSeat]);

  function advanceIfTrickDone(st, ledSuit){
    if(st.trick.length<4) return st;
    const winner=trickWinner(st.trick, ledSuit, st.trump);
    const taken=st.taken.slice(); taken[winner]+=1;
    const leader=winner;
    const finished=st.hands.every(h=>h.length===0);
    return {...st, trick:[], taken, leader, finished};
  }

  function playHuman(c){
    setState(prev=>{
      if(prev.finished) return prev;
      const seat=(prev.leader+prev.trick.length)%4;
      if(seat!==mySeat) return prev;
      const ledSuit=prev.trick.length===0?null:(leftBower(prev.trick[0].card,prev.trump)?prev.trump:prev.trick[0].card.suit);
      const legals=legalPlays(prev.hands[mySeat], ledSuit, prev.trump);
      if(!legals.some(x=>x.id===c.id)) return prev;
      const idx=prev.hands[mySeat].findIndex(x=>x.id===c.id);
      const newHands=prev.hands.map((h,i)=>(i===mySeat?h.filter((_,j)=>j!==idx):h.slice()));
      const newTrick=prev.trick.concat([{seat:mySeat, card:c}]);
      const newLed=ledSuit ?? (leftBower(c,prev.trump)?prev.trump:c.suit);
      return advanceIfTrickDone({...prev, hands:newHands, trick:newTrick}, newLed);
    });
  }

  useEffect(()=>{
    if(!state.finished) return;
    const delta=scoreHand(state.taken, state.makerTeam, state.loneSeat);
    if(delta.team0 || delta.team1){
      setScore(s=>({team0:s.team0+delta.team0, team1:s.team1+delta.team1}));
    }
  }, [state.finished]);

  const turnSeat=(state.leader+state.trick.length)%4;
  const ledSuitDisplay=state.trick.length ? (leftBower(state.trick[0].card, state.trump)?state.trump:state.trick[0].card.suit) : null;

  return (<div className="max-w-6xl mx-auto p-6 space-y-6">
    <h1 className="text-2xl font-bold">Euchre Trainer – Playable Game</h1>
    <p className="opacity-80">Click your cards to play each trick. Bots play the others. Toggle "Show All Hands" for study mode. Choose trump, dealer, who made it, and whether it’s a loner, then start a new hand.</p>
    <div className="grid lg:grid-cols-3 gap-4">
      <div className="lg:col-span-2 space-y-3">
        <div className="p-3 border rounded-2xl">
          <div className="flex items-center justify-between">
            <div className="text-sm">Trump: <b>{state.trump}</b> · Dealer: <b>Seat {dealer}</b> · Maker Team: <b>{state.makerTeam===0?"0 (Seats 0 & 2)":"1 (Seats 1 & 3)"}</b>{state.loneSeat!==null?` · Loner: Seat ${state.loneSeat}`:""}</div>
            <div className="flex items-center gap-2 text-sm">
              <label className="flex items-center gap-2"><input type="checkbox" checked={showAll} onChange={(e)=>setShowAll(e.target.checked)} /> Show All Hands</label>
              <label className="flex items-center gap-2"><span>Bot delay</span><input type="range" min={0} max={1000} step={50} value={botDelay} onChange={(e)=>setBotDelay(parseInt(e.target.value))} /></label>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <HandRow label={`Seat 1 ${mySeat===1?"(You)":""}`} cards={state.hands[1]} faceUp={showAll||mySeat===1} led={ledSuitDisplay} trump={state.trump} active={turnSeat===1} />
            <HandRow label={`Seat 0 ${mySeat===0?"(You)":""}`} cards={state.hands[0]} faceUp={showAll||mySeat===0} led={ledSuitDisplay} trump={state.trump} active={turnSeat===0} onPlay={mySeat===0?playHuman:undefined} />
            <HandRow label={`Seat 2 ${mySeat===2?"(You)":""}`} cards={state.hands[2]} faceUp={showAll||mySeat===2} led={ledSuitDisplay} trump={state.trump} active={turnSeat===2} onPlay={mySeat===2?playHuman:undefined} />
            <HandRow label={`Seat 3 ${mySeat===3?"(You)":""}`} cards={state.hands[3]} faceUp={showAll||mySeat===3} led={ledSuitDisplay} trump={state.trump} active={turnSeat===3} />
          </div>
          <div className="mt-3 p-3 rounded-xl bg-gray-50 border">
            <div className="font-semibold mb-2">Current Trick</div>
            {state.trick.length===0 ? <div className="text-sm opacity-70">Waiting for Seat {state.leader} to lead…</div> :
              <div className="flex flex-wrap items-center gap-2 text-sm">
                {state.trick.map(({seat,card})=>(<div key={seat+card.id} className="flex items-center gap-2 bg-white border rounded-xl px-2 py-1"><span className="opacity-70">Seat {seat}</span><CardView c={card} /></div>))}
              </div>}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Metric name="Tricks Team 0 (0&2)" value={String(state.taken[0]+state.taken[2])} />
            <Metric name="Tricks Team 1 (1&3)" value={String(state.taken[1]+state.taken[3])} />
          </div>
          {state.finished && <div className="mt-3 p-3 border rounded-2xl"><div className="font-semibold mb-1">Hand Over</div><div className="text-sm">Scored this hand into running total below. Deal another to keep playing.</div></div>}
        </div>
      </div>
      <div className="space-y-3">
        <div className="p-3 border rounded-2xl grid gap-2">
          <label className="block text-sm"><span className="opacity-70">Trump Suit</span>
            <select className="mt-1 w-full border rounded-lg px-3 py-2" value={trump} onChange={(e)=>setTrump(e.target.value)}>
              {SUITS.map(s=><option key={s} value={s}>{s}</option>)}
            </select>
          </label>
          <label className="block text-sm"><span className="opacity-70">Dealer Seat</span>
            <select className="mt-1 w-full border rounded-lg px-3 py-2" value={dealer} onChange={(e)=>setDealer(parseInt(e.target.value))}>
              {[0,1,2,3].map(n=><option key={n} value={n}>Seat {n}</option>)}
            </select>
          </label>
          <label className="block text-sm"><span className="opacity-70">Your Seat</span>
            <select className="mt-1 w-full border rounded-lg px-3 py-2" value={mySeat} onChange={(e)=>setMySeat(parseInt(e.target.value))}>
              {[0,1,2,3].map(n=><option key={n} value={n}>Seat {n}</option>)}
            </select>
          </label>
          <label className="block text-sm"><span className="opacity-70">Maker Team</span>
            <select className="mt-1 w-full border rounded-lg px-3 py-2" value={makerTeam} onChange={(e)=>setMakerTeam(parseInt(e.target.value))}>
              <option value={0}>Team 0 (Seats 0 & 2)</option>
              <option value={1}>Team 1 (Seats 1 & 3)</option>
            </select>
          </label>
          <label className="block text-sm"><span className="opacity-70">Loner (optional)</span>
            <select className="mt-1 w-full border rounded-lg px-3 py-2" value={loneSeat===null?"none":String(loneSeat)} onChange={(e)=>setLoneSeat(e.target.value==="none"?null:parseInt(e.target.value))}>
              <option value="none">No loner</option>
              {[0,1,2,3].map(n=><option key={n} value={n}>Seat {n}</option>)}
            </select>
          </label>
          <label className="block text-sm"><span className="opacity-70">Random Seed</span>
            <input type="number" className="mt-1 w-full border rounded-lg px-3 py-2" value={seed} onChange={(e)=>setSeed(parseInt(e.target.value||"0"))} />
          </label>
          <button className="px-3 py-2 rounded-lg border font-semibold" onClick={newHand}>New Hand</button>
        </div>
        <div className="p-3 border rounded-2xl">
          <h3 className="font-bold mb-2">Running Score (to 10)</h3>
          <div className="grid grid-cols-2 gap-2">
            <Metric name="Team 0 (0&2)" value={String(score.team0)} />
            <Metric name="Team 1 (1&3)" value={String(score.team1)} />
          </div>
          <div className="mt-2 flex gap-2">
            <button className="px-3 py-2 rounded-lg border" onClick={()=>setScore({team0:0, team1:0})}>Reset Score</button>
          </div>
        </div>
        <div className="p-3 border rounded-2xl text-xs leading-relaxed opacity-80">
          <div className="font-semibold mb-1">Notes</div>
          <ul className="list-disc ml-4 space-y-1">
            <li>Follow-suit is enforced, including the Left Bower counting as trump.</li>
            <li>Loner: partner sits out conceptually; this simple model keeps play smooth.</li>
            <li>Bots use simple heuristics—great for practice, not perfect play.</li>
          </ul>
        </div>
      </div>
    </div>
  </div>);
}
