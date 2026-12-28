export const equationCSS = `
#eq{--mint:#7ff5d7;--gold:#ffda80;--dim:#b7c8e8;--ink:#101d38;--edge:#b0dbff38;
  --g:clamp(8px,1.45dvh,17px);--p:clamp(12px,2dvh,24px);--r:23px;--tap:clamp(34px,4.8dvh,44px);
  position:fixed;inset:0;z-index:5000;height:100vh;height:100dvh;box-sizing:border-box;overflow:auto;overscroll-behavior:contain;
  padding:calc(env(safe-area-inset-top) + var(--g)) calc(env(safe-area-inset-right) + var(--g)) calc(env(safe-area-inset-bottom) + var(--g)) calc(env(safe-area-inset-left) + var(--g));
  color:#f8fbff;outline:0;font:700 clamp(14px,1.8dvh,17px)/1.32 -apple-system,'Apple SD Gothic Neo',system-ui,sans-serif;
  font-variant-numeric:tabular-nums;letter-spacing:-.025em;word-break:keep-all;user-select:none;-webkit-user-select:none;
  background:radial-gradient(ellipse at 8% 24%,#19577c66,transparent 52%),radial-gradient(ellipse at 90% 80%,#523e995c,transparent 54%),linear-gradient(156deg,#101d3b,#080f23 70%)}
#eq *,#eq *:before,#eq *:after{box-sizing:border-box;min-width:0}
#eq [hidden],#eq.guess .intro,#eq:not(.guess) :is(.log-head,.notes .legend,#eq-history){display:none!important}
#eq .shell{width:min(100%,max(835px,137dvh),1180px);height:100%;max-height:1060px;margin:auto;display:grid;
  grid-template:'head head' auto 'arena arena' 37% 'notes editor' minmax(316px,1fr)/minmax(0,.93fr) minmax(0,1.07fr);gap:var(--g)}
#eq .glass{border-radius:var(--r);border:1px solid var(--edge);background:linear-gradient(145deg,#243c60ed,#152744eb 68%);
  box-shadow:0 10px 24px #02081238,inset 0 1px #ffffff12;min-height:0}
#eq h1,#eq h2,#eq h3,#eq p{margin:0}
#eq h1,#eq h2,#eq button,#eq .score,#eq nav,#eq .score strong,#eq .toolbar,#eq .tools,#eq .actions,#eq .legend,#eq .legend span{display:flex;align-items:center;gap:.4em}
#eq h1{font-size:clamp(19px,2.8dvh,27px);font-weight:950;letter-spacing:-.055em}
#eq h2{font-size:1.14em;font-weight:900;letter-spacing:-.045em}
#eq svg{width:1.22em;height:1.22em;flex:none;pointer-events:none}
#eq button{justify-content:center;min-height:var(--tap);border:1px solid var(--edge);border-radius:12px;padding:0 .77em;
  font:800 .92em/1.05 -apple-system,'Apple SD Gothic Neo',system-ui,sans-serif;color:inherit;letter-spacing:-.025em;white-space:nowrap;
  background:linear-gradient(#304a70,#253b5e);box-shadow:inset 0 1px #fff1,0 2px 2px #08162b88;cursor:pointer;touch-action:manipulation;transition:filter .13s,transform .1s}
#eq button:focus-visible,#eq #eq-history:focus-visible{outline:3px solid #ffde83;outline-offset:1px}
#eq button:disabled{opacity:.55;cursor:default}
@media(hover:hover){#eq button:enabled:hover{filter:brightness(1.17)}}
#eq button:enabled:active{transform:translateY(2px);box-shadow:inset 0 2px 3px #050c292e;filter:brightness(.94)}
#eq header{grid-area:head;display:flex;justify-content:space-between;align-items:center;gap:.5em;white-space:nowrap;padding:0 .3em}
#eq .lamps{display:flex;gap:4px;padding:6px;background:#061329;border:1px solid var(--edge);border-radius:30px;box-shadow:0 2px 0 #ffffff12}
#eq .lamps i{width:.56em;height:.56em;border-radius:50%;background:currentColor;box-shadow:0 0 9px currentColor,inset 0 2px 2px #fffc;color:var(--mint)}
#eq .lamps i:nth-child(2){color:var(--gold)}#eq .lamps i:last-child{color:#ff8999}
#eq .score{border-radius:30px;background:#091731b3;border:1px solid var(--edge);padding:.25em 1em;gap:.85em;font-size:.97em}
#eq .score strong{font-size:1.42em;font-weight:900;letter-spacing:.015em;color:var(--gold);gap:.25em}
#eq .score svg{width:.97em;height:.97em}
#eq.urgent .score strong,#eq #eq-hint.error{color:#ffadb5}
#eq #eq-turn{color:var(--mint)}#eq #eq-peer{border-left:1px solid var(--edge);padding-left:.85em;color:var(--dim)}
#eq #eq-peer.ready{color:var(--mint)}#eq #eq-peer.ready:before{content:'✓ '}
#eq nav button{border-radius:24px;background:#233863}
#eq #eq-exit{background:#482b49;color:#ffc5c9;border-color:#f98eaa61}
#eq #eq-agree.request,#eq .toolbar [aria-pressed=true]{background:var(--gold);color:#402704}
#eq .arena{grid-area:arena;display:grid;grid-template-rows:minmax(0,1fr) auto;overflow:hidden;background:linear-gradient(#19254c,#2c4179)}
#eq .scene{position:relative}
#eq canvas{position:absolute;inset:0;display:block;width:100%;height:100%;pointer-events:none}
#eq .players{display:grid;align-items:center;grid-template-columns:1fr auto 1fr;padding:.44em 0;background:#0d1934d9;border-top:1px solid var(--edge)}
#eq .players b{display:flex;align-items:center;justify-content:center;gap:.55em;padding:0 .25em;font-weight:900}
#eq .players span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#eq .players small{background:#2b5d65;color:var(--mint);border-radius:9px;padding:.1em .58em;flex:none;font-weight:900}
#eq .players b:last-child small{background:#5d493d;color:var(--gold)}
#eq .players i{font-size:.88em;color:#9eb4df;font-weight:950;letter-spacing:.04em}

#eq .notes{grid-area:notes;padding:var(--p);display:flex;flex-direction:column;justify-content:center;align-items:center;gap:var(--g);
  background:radial-gradient(ellipse at top left,#21767e55,transparent 72%),linear-gradient(150deg,#1d3557,#101e39)}
#eq .intro{text-align:center;display:grid;justify-items:center;gap:calc(var(--g)*1.4)}
#eq .intro h2{font-size:1.52em;color:var(--mint)}
#eq .intro h2 svg{border:1px solid #85ffda44;border-radius:30%;padding:.3em;width:1.8em;height:1.8em;background:#7ff5d714}
#eq .intro p{color:#d9e7fe;line-height:1.65;max-width:21em;text-wrap:balance;font-size:1.09em}
#eq .tools{gap:.7em}
#eq .tools button,#eq .actions button{min-height:calc(var(--tap) + 7px);font-size:1em}
#eq #eq-help{background:linear-gradient(#ffedb1,#ffd076);color:#493006;border-color:#fff1bb;box-shadow:inset 0 1px #fff8,0 3px #a76a30,0 8px 23px #ffcb5a1a;padding-inline:1.2em}
#eq.urgent #eq-help{outline:2px solid var(--gold);outline-offset:3px;animation:eqLight 1.3s infinite alternate}
@keyframes eqLight{to{box-shadow:0 0 22px #ffd47599}}
#eq #eq-peek{color:var(--mint);background:#11253e;border-color:#6debc378;touch-action:none;-webkit-touch-callout:none}
#eq #eq-peek.revealed{letter-spacing:.1em;color:var(--gold)}
#eq.guess .notes{display:grid;align-items:center;grid-template-columns:minmax(0,1fr) auto;grid-template-rows:auto auto minmax(0,1fr);gap:var(--g)}
#eq .legend{justify-content:space-evenly;grid-column:1/-1;flex-wrap:wrap;font-size:.9em;color:#e0e9fd}
#eq .legend i,#eq .entry b{display:grid;place-content:center;justify-items:center;color:#121d33;border:1px solid #fff4;box-shadow:inset 0 -2px #10153520;border-radius:7px;font-weight:950}
#eq .legend i{width:1.6em;height:1.6em}
#eq i{font-style:normal}
#eq .G{background:#79f0be}#eq .Y{background:#ffda73}#eq .R{background:#ff929a}
#eq #eq-history{grid-column:1/-1;align-self:stretch;min-height:0;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:#75abbc80 transparent;
  border-block:1px solid var(--edge);padding-block:.3em;color:var(--dim);text-align:center;display:flex;flex-direction:column;gap:.4em}
#eq #eq-history:not(:has(.entry)){justify-content:center;font-size:.95em}
#eq .entry{display:grid;align-items:center;grid-template-columns:1.4em repeat(9,minmax(0,1fr)) 3em;gap:clamp(2px,.45dvh,6px);flex-shrink:0}
#eq .entry small{letter-spacing:-.06em;font-weight:850;font-size:.8em}
#eq .entry b{font-size:1.25em;line-height:1.06;min-height:2.25em}
#eq .entry i{font-size:.7em}
#eq .entry span{grid-column:2/-1;font-size:.9em;line-height:3}
#eq .entry button{padding:0;min-height:100%;border-radius:9px;color:var(--mint)}
#eq .editor{grid-area:editor;display:grid;grid-template-rows:auto minmax(38px,1.08fr) auto minmax(106px,3.28fr) minmax(37px,1fr);gap:var(--g);padding:var(--p)}
#eq .toolbar h2{margin-right:auto}
#eq .toolbar button{padding:0 .65em}
#eq .cells{display:grid;grid-template-columns:repeat(9,minmax(0,1fr));gap:clamp(3px,.65dvh,8px)}
#eq .cells button{position:relative;min-height:0;padding:0;background:#0c1933;border:1.5px solid #52688d;border-radius:11px;
  color:white;box-shadow:inset 0 4px 6px #0003,0 1px #ffffff25;font:900 clamp(19px,3.6dvh,35px)/1 system-ui,sans-serif}
#eq .cells .current{background:#143b50;border-color:var(--mint);box-shadow:0 0 0 1px var(--mint),0 0 15px #5dffca42}
#eq .cells .current:after{content:'';position:absolute;left:27%;bottom:2px;width:46%;height:3px;background:var(--mint);border-radius:9px}
#eq .cells svg{display:none}
#eq .cells .pinned svg{display:block;position:absolute;top:-.35em;right:-.15em;width:1.1em;height:1.1em;padding:.1em;border-radius:35%;font-size:.5em;color:#1a2b41;background:var(--gold)}
#eq .cells .pinned,#eq .cells .source{color:var(--gold);border-color:var(--gold);background:#413448}
#eq .cells .source{box-shadow:0 0 14px #ffca49a1}
#eq #eq-hint{text-align:center;font-size:.94em;color:#cadcf8;align-self:center;line-height:1.24;text-wrap:balance}
#eq .pad{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));grid-template-rows:repeat(3,minmax(0,1fr));gap:var(--g);padding-bottom:3px}
#eq .pad button{min-height:0;padding:0;font:900 clamp(19px,3.35dvh,34px)/1 system-ui,sans-serif;border-radius:14px;
  color:#152648;border-color:#fff;background:linear-gradient(#fbfdff,#d5e4ff);box-shadow:inset 0 1px white,0 3px #819bc4,0 5px 5px #0004}
#eq .pad .operator{color:#a9fff0;background:linear-gradient(#356073,#20425c);border-color:#6194a9;box-shadow:inset 0 1px #fff1,0 3px #0b2838,0 5px 5px #0003}
#eq .pad .equals{background:linear-gradient(#ffecac,#ffd075);color:#58360e;border-color:#fff1ba;box-shadow:0 3px #a5682e,0 5px 5px #0003}
#eq .pad #eq-erase{background:linear-gradient(#5a415f,#483051);color:#ffb8c5;border-color:#966680;box-shadow:0 3px #271833}
#eq .primary{background:linear-gradient(#9fffe6,#5be4bf);color:#073841;border-color:#bbffee;box-shadow:0 3px #219884,0 5px 12px #02152b66;font-size:1.2em;font-weight:950}
#eq #eq-send{min-height:0;border-radius:15px}
#eq.waiting #eq-send,#eq.waiting .cells button{opacity:1}
#eq dialog{width:min(92vw,480px);max-height:90dvh;overscroll-behavior:contain;overflow:auto;padding:clamp(14px,4vmin,28px);background:linear-gradient(145deg,#233e62,#142643);
  box-shadow:0 20px 60px #0008;color:#fff;border:1px solid #99c6ff70;border-radius:23px;font:inherit;text-align:center}
#eq dialog::backdrop{background:#030a1cba;backdrop-filter:blur(4px)}
#eq dialog h2{font-size:1.36em;justify-content:center;color:var(--mint)}
#eq dialog h3{color:var(--gold);margin-top:1.3em;text-align:left}
#eq dialog p{line-height:1.58;margin:.75em auto;color:#dfebff}
#eq dialog h3 ~ p{text-align:left}
#eq dialog b{color:var(--mint)}
#eq .actions{margin-top:1.25em;justify-content:center;gap:.6em}
#eq .actions button{flex:1 1 auto;padding:0 .45em}
#eq #eq-example{display:block;background:#0b1c38;padding:.5em 0;margin:.65em 0;border:1px solid var(--edge);border-radius:13px;color:var(--gold);font-size:clamp(21px,6vw,36px);letter-spacing:.1em}

/* Stacked portrait: the log scrolls in its own track; the keypad never scrolls away. */
@media(max-width:849px),(orientation:portrait){
  #eq{--g:clamp(5px,1dvh,12px);--p:clamp(8px,1.4dvh,16px);--r:17px;--tap:clamp(30px,4.4dvh,42px);font-size:clamp(12px,3.45vw,16px)}
  #eq .shell{width:min(100%,670px,72dvh);grid-template:'head' auto 'arena' minmax(108px,22%) 'notes' minmax(112px,1fr) 'editor' minmax(275px,46%)/minmax(0,1fr)}
  #eq header{display:grid;grid-template-columns:1fr auto;gap:4px;padding:0}
  #eq h1{font-size:1.24em}#eq .lamps{padding:4px;gap:3px}
  #eq nav{gap:4px}#eq nav button{padding:0 .63em}
  #eq .score{grid-area:2/1/3/-1;justify-content:space-between;padding:.16em .9em}
  #eq .score strong{font-size:1.24em}
  #eq .players{padding:.3em 0}
  #eq .intro{gap:var(--g)}#eq .intro h2{font-size:1.18em}
  #eq .intro h2 svg{width:1.2em;height:1.2em;padding:0;border:0;background:none}
  #eq .intro p{line-height:1.35;font-size:1em;max-width:29em}
  #eq .tools button{min-height:var(--tap)}
  #eq.guess .notes{row-gap:calc(var(--g)*.65);padding-block:calc(var(--p)*.7)}
  #eq .editor{padding-block:var(--g) var(--p)}
  #eq .toolbar{gap:4px}#eq .toolbar button{padding-inline:.5em}
  #eq .toolbar h2{font-size:1.07em}
  #eq .cells{gap:4px}#eq .cells button{border-radius:9px;font-size:clamp(18px,5.4vw,29px)}
  #eq .entry{gap:3px}#eq .entry b{border-radius:6px}
}
@media(max-height:705px){
  #eq{--g:5px;--p:8px;--tap:30px;--r:14px;font-size:13px}
  #eq .players{padding:.21em 0;font-size:.94em}
  #eq .editor{grid-template-rows:auto minmax(33px,1.07fr) auto minmax(96px,3.4fr) minmax(33px,1fr)}
  #eq.guess .notes{gap:4px;padding-block:5px}
  #eq .entry b{min-height:2.12em}#eq .entry{gap:2px}
  #eq .toolbar button{padding:0 .5em}
  #eq .pad button,#eq #eq-send{border-radius:10px}
  #eq .intro p{line-height:1.32}
  #eq .intro{gap:5px}
  #eq .cells button{border-radius:8px}
}
@media(max-width:359px),(max-height:610px){
  #eq{--g:4px;--p:6px;--tap:27px;font-size:12px}
  #eq .toolbar svg{display:none}
  #eq .toolbar button{padding-inline:.55em}
  #eq .cells{gap:3px}
  #eq .entry b{font-size:1.18em;border-radius:5px}
  #eq .lamps{display:none}
}
@media(max-width:529px) and (max-height:610px){
  #eq .shell{grid-template-rows:auto minmax(95px,20%) minmax(105px,1fr) minmax(243px,46%)}
}
/* Short landscape: arena and notes stack to the left of the nine-cell console. */
@media(min-width:530px) and (max-height:599px) and (orientation:landscape),
       (min-width:530px) and (max-width:849px) and (orientation:landscape){
  #eq{--tap:clamp(26px,8dvh,36px);--g:clamp(4px,1.3dvh,8px);--p:clamp(6px,2dvh,11px);font-size:clamp(11px,1.6vw,14px)}
  #eq .shell{width:min(100%,240dvh,1020px);grid-template:'head head' auto 'arena editor' minmax(99px,1.64fr) 'notes editor' minmax(108px,1fr)/minmax(0,.86fr) minmax(0,1.14fr)}
  #eq header{display:flex;gap:3px}#eq h1{font-size:1.19em}
  #eq .score{gap:.52em;padding:.14em .66em}#eq .score strong{font-size:1.25em}
  #eq nav{gap:4px}#eq nav button{padding-inline:.55em}
  #eq .intro{gap:var(--g)}#eq .intro h2{font-size:1.14em}#eq .intro h2 svg{width:1.2em;height:1.2em;padding:0;border:0}
  #eq .intro p{font-size:.97em;line-height:1.28;max-width:29em}#eq .tools button{min-height:var(--tap)}
  #eq .legend{font-size:.88em;gap:3px}
  #eq .pad button{font-size:clamp(18px,5.8dvh,29px)}
  #eq .cells button{font-size:clamp(17px,2.8vw,26px)}
  #eq .entry b{font-size:1.15em}#eq .entry button{border-radius:6px}
  #eq .editor{min-height:238px}
}
@media(min-width:530px) and (max-width:710px) and (orientation:landscape){
  #eq .shell{grid-template-columns:minmax(0,.94fr) minmax(0,1.06fr)}
  #eq .toolbar svg,#eq .lamps{display:none}
  #eq .toolbar h2{font-size:1em}#eq .score{letter-spacing:-.05em}
  #eq .log-head h2{font-size:1em}#eq .legend{font-size:10px}
  #eq #eq-peek{padding-inline:.35em}
  #eq .editor{gap:4px}
  #eq .entry{grid-template-columns:1.25em repeat(9,minmax(0,1fr)) 2.5em}
}
`;
