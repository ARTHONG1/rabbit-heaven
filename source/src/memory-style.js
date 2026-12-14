export const memoryCSS = `
#memory,#memory *{box-sizing:border-box}
#memory{--gap:clamp(7px,1.45vmin,13px);--side:min(540px,89vw,97dvh - 212px);
  width:max-content;max-width:calc(98vw - env(safe-area-inset-left) - env(safe-area-inset-right));max-height:calc(97dvh - env(safe-area-inset-top) - env(safe-area-inset-bottom));
  padding:clamp(10px,2.2vmin,22px);border:2px solid #c7bdff;border-radius:clamp(20px,4vmin,34px);color:#fff9ed;
  background:radial-gradient(ellipse at 50% 0,#5d4b99,transparent 68%),linear-gradient(145deg,#393164,#211c42 75%);
  box-shadow:inset 0 3px #fff3,0 6px #18132b,0 20px 60px #0a062880;overflow:auto;overscroll-behavior:contain;
  font-weight:800;font-size:clamp(14px,2.1vmin,18px);font-variant-numeric:tabular-nums;text-align:center;word-break:keep-all}
#memory[open]{display:grid;gap:var(--gap);grid-template-columns:max(260px,var(--side))}
#memory::backdrop{background:#100e2bb5}
#memory header,#memory footer,#memory .stats{display:flex;align-items:center;gap:8px}
#memory h2,#memory p{margin:0}#memory h2{margin-right:auto;font-size:1.48em;letter-spacing:-.04em}
#memory button{border:1.5px solid #c0b6f9;border-radius:14px;background:#4d427e;padding:6px 13px;min-height:42px;box-shadow:0 3px #191335}
#memory .exit{padding:0;width:42px;font-size:26px;line-height:1;border-radius:50%}
#memory .stats{padding:9px 0;border-radius:14px;background:#18103180;justify-content:space-evenly;color:#e1daff;font-size:.95em}
#memory .stats b{color:#ffda75;font-size:1.1em;white-space:nowrap}#memory .stats span:first-child b{color:#80f4d1}
#memory .stats .clock{font-weight:900;color:#affce2;white-space:nowrap}
#memory .stats .clock.urgent{color:#ffaeaa;text-decoration:underline}
#memory section{display:grid;grid-template-columns:repeat(4,1fr);gap:var(--gap);padding:2px 0 5px}
#memory section button{position:relative;aspect-ratio:1;min-width:0;min-height:0;padding:0;border:0;background:none;box-shadow:none;perspective:560px;translate:none;filter:none}
#memory section span{position:absolute;inset:0;border-radius:16%;border:2px solid #dcd7ff;display:grid;place-items:center;backface-visibility:hidden;-webkit-backface-visibility:hidden;pointer-events:none}
#memory .back{color:#ffe8a5;background:linear-gradient(145deg,#967de2,#6553b3);box-shadow:inset 0 -4px #47308d44,0 4px #40316d,0 6px #181231}
#memory .back::before{content:'';position:absolute;inset:6%;border:1px dashed #e7ddff88;border-radius:14%}
#memory .back svg{width:54%;transform:rotate(-12deg);filter:drop-shadow(0 2px #41277977)}
#memory .back b{position:absolute;left:10%;top:5%;font-size:clamp(11px,1.85vmin,16px);color:#fff;text-shadow:0 1px 2px #362554}
#memory .face{background:#ffefc6;border-color:#fff9e8;box-shadow:0 4px #d79059,0 6px #181231;transform:rotateY(180deg)}
#memory .face svg{width:94%}#memory .up .back{transform:rotateY(-180deg)}#memory .up .face{transform:rotateY(0)}
#memory [aria-disabled=true]{cursor:default}#memory .found .face{background:#bcf5de;border-color:#78ebc8;box-shadow:0 4px #469b9a,0 6px #181231}
#memory .found .face::after{content:'✓';position:absolute;right:2%;bottom:2%;border-radius:50%;width:1.4em;line-height:1.4;background:#136958;color:white;font-size:.83em}
#memory footer{min-height:44px;justify-content:center;color:#affce2;line-height:1.3}
#memory .again{background:#ffda75;border-color:#fff1ad;color:#281d45;flex:none;box-shadow:0 3px #c27b46}
@media(prefers-reduced-motion:no-preference){#memory section span{transition:transform .25s ease}}
@media(hover:hover){#memory section button[aria-disabled=false]:hover .back{border-color:#ffda75;background:#8870db}}
@media(max-height:550px) and (min-aspect-ratio:6/5){
 #memory[open]{--side:min(100dvh - 48px,51vw);grid-template-columns:minmax(175px,min(35vw,265px)) var(--side);grid-template-rows:auto 1fr auto;column-gap:16px}
 #memory section{grid-area:1/2/4/3;align-self:center}#memory header{flex-wrap:wrap;justify-content:center}#memory h2{width:100%}
 #memory .stats{flex-direction:column;gap:3px;justify-content:center;padding:4px}#memory footer{flex-wrap:wrap}}
@media(max-width:440px) and (orientation:portrait){#memory .stats{display:grid;grid-template-columns:1fr 1fr;gap:3px;padding:5px}}
@media(max-width:360px){#memory .stats{font-size:12px}#memory footer{font-size:13px}}
`;
