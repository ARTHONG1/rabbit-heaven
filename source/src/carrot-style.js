export const carrotCSS = `
#ok .card[data-mode=carrot]{width:min(96vw,800px);padding:clamp(12px,2.6vmin,24px);gap:0;
 background:radial-gradient(ellipse at top,#6f54ae,transparent 62%),linear-gradient(155deg,#3c316a,#261f48 80%)}
#ok .cg{--space:clamp(9px,1.8vmin,16px);display:grid;gap:var(--space);grid-template-columns:minmax(0,1fr);font-size:clamp(14px,2vmin,18px);line-height:1.25}
#ok .card .cg button{position:relative;padding:5px 12px;min-width:0;min-height:42px;font:inherit;font-weight:900;line-height:1.15;touch-action:manipulation;translate:none}
#ok .card .cg button:disabled{cursor:default;opacity:1}
#ok .card .cg button:focus-visible{outline:3px solid #fff;outline-offset:3px;z-index:1}
#ok .cg-head,#ok .cg-clock{display:flex;align-items:center;gap:.55em}
#ok .cg-head h2{margin:0;font-size:clamp(20px,4vmin,32px);line-height:1.1;font-weight:950;letter-spacing:-.05em;text-shadow:0 3px 0 #251837}
#ok .cg-head b,#ok .cg-clock{color:var(--gold)}
#ok .cg-round{margin-right:auto;padding:.32em .65em;border-radius:2em;color:var(--mint);background:#20193b91;font-weight:900;white-space:nowrap}
#ok .cg-clock{font-weight:850;gap:.7em;font-size:.95em}
#ok .cg-clock [role=timer]{min-width:2.6em}
#ok .cg-count{color:#fff9ed}
#ok .cg-clock div,#ok .cg-fill{display:block;flex:1;height:9px;border-radius:8px;overflow:hidden;background:#1c123f88;box-shadow:0 1px #ffffff38}
#ok .cg-clock i,#ok .cg-fill i{display:block;height:100%;border-radius:inherit;background:linear-gradient(90deg,#55d6b2,#b0fbb4);transition:width .35s}
#ok .cg-low{color:#ffc1ac}
#ok .cg-low [role=timer]{font-weight:950;text-decoration:underline;text-underline-offset:.2em}
#ok .cg-low i{background:#ff907f}
#ok .cg-tip{font-size:clamp(14px,2.35vmin,20px);font-weight:850;outline:none}
#ok .cg-bins,#ok .cg-turn,#ok .cg-hand,#ok .cg-team{display:grid;gap:var(--space);grid-template-columns:repeat(3,minmax(0,1fr))}
#ok .cg-bins,#ok .cg-turn{margin-bottom:5px}
#ok .cg-bins button[data-basket]{--ribbon:#ff8297;--sky:#ffb4b3;--base:#be6581;padding:8px 2px 11px;display:grid;grid-template-columns:minmax(0,1fr);justify-items:center;align-content:center;
 border:2px solid #fff5e7;border-radius:clamp(14px,3vmin,24px);color:#312041;background:radial-gradient(ellipse at 50% 34%,#fffde4 0%,transparent 73%),linear-gradient(#fff5,transparent),var(--sky);
 box-shadow:inset 0 -4px #36225114,0 5px var(--base),0 8px #19122e;transition:transform .16s,box-shadow .16s}
#ok .cg-bins button[data-basket="1"]{--ribbon:#51d7be;--sky:#94edd5;--base:#3b9194}
#ok .cg-bins button[data-basket="2"]{--ribbon:#ac8aff;--sky:#cebcff;--base:#8460bf}
#ok .cg-bins .cg-label{position:absolute;left:5%;top:5%;width:1.55em;line-height:1.55;border-radius:50%;color:#fff9eb;background:#352548;font-size:clamp(14px,2.5vmin,22px)}
#ok .cg-bins .cg-art{width:min(98%,24dvh,210px);filter:drop-shadow(0 3px #41193c19);overflow:visible}
#ok .cg-sum{font-size:clamp(21px,4vmin,34px);letter-spacing:-.035em;white-space:nowrap}
#ok .cg-sum small,#ok .cg-sum em{font-size:.58em;font-style:normal}
#ok .cg-show .cg-sum em{display:none}
#ok .cg-fill{margin-top:5px;width:78%;height:7px;background:#321b472b}
#ok .cg-fill i{background:#422d61}
#ok .cg-turn{grid-template-columns:minmax(0,1fr) 24%}
#ok .cg-hand{grid-template-columns:repeat(6,minmax(0,1fr));gap:clamp(5px,1.25vmin,10px)}
#ok .cg-hand button[data-card]{padding:4px 1px;display:grid;grid-template-columns:minmax(0,1fr);align-content:center;justify-items:center;border:2px solid #fff5d8;border-radius:clamp(9px,2vmin,15px);
 background:linear-gradient(155deg,#fffeef,#ffe8bb);box-shadow:inset 0 -3px #edb77973,0 4px #bf7d5a,0 6px #201731;color:#432744;transition:transform .16s,box-shadow .16s}
#ok .cg-hand b{font-size:clamp(18px,3.3vmin,28px);line-height:1}
#ok .cg-hand svg{width:min(88%,8dvh,64px);filter:none}
#ok .cg-hand button.cg-used:disabled{opacity:.42;background:#8d80aa;border-color:#baafe1;box-shadow:inset 0 2px 6px #12062f;color:white}
#ok .cg-used::after{content:'';position:absolute;inset:50% 8% auto;height:3px;background:#fff;transform:rotate(-38deg);border-radius:3px}
#ok .cg button[data-confirm]{border-radius:16px;background:linear-gradient(#ffec96,#ffba42);color:#3d223d;box-shadow:inset 0 2px #fff7,0 5px #b85b38,0 7px #160e29;border:2px solid #fff5b0;font-size:clamp(16px,2.4vmin,22px)}
#ok .cg button[data-confirm]:disabled{background:#493e70;color:#e0d8fc;box-shadow:0 3px #19132d;border-color:#8377ad}
#ok .cg button[aria-pressed=true]{transform:translateY(-3px);box-shadow:0 0 0 3px #ffd955,0 6px #ce7333,0 8px #23133e}
#ok .cg button[aria-pressed=true]::after{content:'✓';position:absolute;top:-.45em;right:-.35em;background:#ffdb5e;color:#362347;border:2px solid #fff8d0;
 width:1.4em;line-height:1.4;border-radius:50%;z-index:1;box-shadow:0 2px #864028}
@media(hover:hover){#ok .cg button[aria-pressed=false]:enabled:hover{transform:translateY(-3px);filter:brightness(1.04)}}
#ok .cg-team{grid-template-columns:repeat(var(--cols),minmax(0,1fr));gap:6px}
#ok .cg-player{padding:6px 2px;display:grid;grid-template-columns:minmax(0,1fr);justify-items:center;align-content:center;border-radius:13px;background:#160f34a1;font-size:clamp(12px,1.85vmin,16px);border:1px solid #a998e03b;font-weight:800}
#ok .cg-player strong{line-height:1.1;letter-spacing:.08em;color:#ff98a7;font-size:1.2em}
#ok .cg-player small{font-size:.95em;color:var(--gold);white-space:nowrap}
#ok .cg-me{color:var(--mint);border-color:var(--mint);background:#22334c}
#ok .cg-out,#ok .cg-out strong{color:#c2b9dc}
#ok .cg-out strong{font-size:1em}
#ok .cg-hurt{background:#772847;border-color:#ffa2ac;animation:cg-shake .4s .62s}
#ok .cg-pop{display:none}
#ok .cg-bins button.cg-burst{background:radial-gradient(#ffef9c,#ff9268);border-color:#ff6269;box-shadow:0 5px #a93453}
#ok .cg-burst .cg-pop{display:block;position:absolute;right:3%;top:8%;padding:.36em;background:#bf1f43;border:2px solid #fff2a3;color:#fff;border-radius:50%;transform:rotate(12deg);font-size:1.5em;animation:cg-pop .4s .58s backwards}
#ok .cg-added .cg-harvest{animation:cg-drop .45s ease-out backwards}
#ok .cg-added .cg-sum{animation:cg-pop .32s .28s backwards}
#ok .cg-burst .cg-art{animation:cg-shake .4s .55s}
@keyframes cg-drop{from{transform:translateY(-35px);opacity:0}70%{transform:translateY(4px)}}
@keyframes cg-shake{25%,75%{transform:translateX(-4px) rotate(-4deg)}50%{transform:translateX(4px) rotate(4deg)}}
@keyframes cg-pop{from{scale:.55;opacity:0}70%{scale:1.12}}
#ok .cg dialog{width:min(90vw,350px);padding:22px 12px;color:#fff9ec;border:2px solid #cabaff;border-radius:22px;background:#332955;font:inherit}
#ok .cg dialog::backdrop{background:#130d30bd}
#ok .cg dialog h3{margin:0}
#ok .cg dialog button:first-of-type{background:var(--mint);color:var(--ink)}
@media(max-width:590px){
 #ok .card[data-mode=carrot]{padding:12px 10px 15px}
 #ok .cg{--space:clamp(8px,2.4vw,12px)}
 #ok .cg-head{gap:5px}
 #ok .cg-head h2{font-size:clamp(17px,5.2vw,23px)}
 #ok .cg-round{font-size:12px;padding:.35em .5em}
 #ok .cg-head button[type]{font-size:13px;padding:4px 8px;min-height:40px}
 #ok .cg-bins .cg-label{top:2%;left:2%;font-size:13px}
 #ok .cg-bins button[data-basket]{padding:10px 1px 8px}
 #ok .cg-turn{grid-template-columns:minmax(0,1fr);gap:12px}
 #ok .cg-team{grid-template-columns:repeat(2,minmax(0,1fr))}
 #ok .cg-player{grid-template-columns:1fr auto;padding:5px 6px;align-items:center;gap:1px 3px;font-size:12px}
 #ok .cg-player strong{font-size:14px}
 #ok .cg-player small{grid-column:1/-1;font-size:12px}
 #ok .cg-player small:empty{display:none}
 #ok .cg-tip{font-size:clamp(12px,3.65vw,16px)}
 #ok .cg-show .cg-turn{display:none}
}
@media(max-height:560px){
 #ok .card[data-mode=carrot]{padding:7px 12px 10px;border-radius:18px}
 #ok .cg{--space:7px;font-size:13px}
 #ok .cg-head button[type]{min-height:32px;padding:3px 9px}
 #ok .cg-bins button[data-basket]{padding:3px 0 6px;border-radius:13px}
 #ok .cg-bins .cg-art{width:min(80%,22dvh)}
 #ok .cg-fill{margin-top:1px;height:4px}
 #ok .cg-player{padding:2px 3px}
 #ok .cg-hand button[data-card]{padding:2px 0}
 #ok .cg-team{gap:3px}
 #ok .cg-turn,#ok .cg-bins{margin-bottom:2px}
 #ok .cg-show .cg-turn{display:none}
}
@media(max-height:430px) and (min-width:591px){
 #ok .cg{grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-items:center}
 #ok .cg-head,#ok .cg-clock{grid-column:span 1}
 #ok .cg-bins,#ok .cg-tip,#ok .cg-turn,#ok .cg-team{grid-column:1/-1}
 #ok .cg-player{display:flex;align-items:center;justify-content:space-evenly;flex-wrap:wrap;min-height:24px}
 #ok .cg-player small:not(:empty){width:100%}
 #ok .cg-player small:empty{display:none}
 #ok .cg-hand button[data-card]{display:flex;align-items:center;gap:3px}
 #ok .cg-hand svg{width:min(60%,10dvh)}
}
@media(prefers-reduced-motion:reduce){#ok .card[data-mode=carrot],#ok .card[data-mode=carrot] *{animation:none;transition:none}}
`;
