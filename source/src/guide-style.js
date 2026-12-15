export const guideCSS = `
#dock #book-btn{background:linear-gradient(#fff9dc,#ffdb91);border-color:#fff8df;box-shadow:inset 0 3px #fff6,0 4px #c7825a,0 6px 0 2px #211533aa}
#ok .card:not(.board) #ok-b:has(.games) button:not(.tile){padding:7px 12px;min-width:0;font-size:clamp(14px,2.4vmin,20px)}
#gg header [data-guide]{margin-left:auto;margin-right:8px;flex:none}
#gg header #gg-x{flex:none}
@media(max-width:1100px){#dock button{font-size:14px;padding:5px 8px}#dock kbd{display:none}#dock button svg{width:27px;height:27px}}
@media(max-width:560px){#dock{gap:5px}#dock button{font-size:clamp(12px,3.6vw,14px);flex-direction:column;min-width:0;padding:5px 4px;width:22%}#actions{width:100%}#ms .top .goal{display:none}#gg header button{padding:6px 9px}}
@media(max-width:385px){#ok .card:not(.board) #ok-b:has(.games){gap:7px}#ok .card:not(.board) #ok-b:has(.games) button:not(.tile){font-size:13px;padding:6px 8px}}
@media(any-pointer:coarse) and (min-width:561px) and (max-width:860px){#dock button{flex-direction:column;min-width:68px;padding:4px 6px;font-size:13px;gap:0}}
@media(any-pointer:coarse) and (max-height:470px) and (max-width:560px){#dock button{width:auto;padding:5px 4px;font-size:12px}#dock button svg{display:none}}

#guide{box-sizing:border-box;width:min(730px,96vw);max-width:calc(100vw - env(safe-area-inset-left) - env(safe-area-inset-right) - 12px);max-height:calc(96dvh - env(safe-area-inset-top) - env(safe-area-inset-bottom));padding:clamp(12px,3vmin,25px);overflow:auto;overscroll-behavior:contain;color:#fffaef;text-align:center;font-weight:700;font-size:clamp(16px,2.1vmin,19px);word-break:keep-all;border-radius:28px;border:2px solid #d8ceff;background:radial-gradient(ellipse at 50% 0,#6950a9,transparent 64%),linear-gradient(140deg,#443574,#211c42);box-shadow:inset 0 3px #fff3,0 7px #15112e,0 24px 56px #09062090}
#guide::backdrop{background:#100b29ba}
#guide header,#guide nav,#guide .pager,#guide footer{display:flex;align-items:center;justify-content:center;gap:8px}
#guide header{justify-content:space-between}#guide header svg{width:48px}
#guide h2,#guide h3,#guide p{margin:0}#guide h2{font-size:1.65em;line-height:1.2;outline:none}
#guide button,#guide a{box-sizing:border-box;min-height:44px;padding:7px 14px;font-weight:850;border-radius:16px;box-shadow:inset 0 2px #fff2,0 3px #191335;background:#494075;border:1.5px solid #b5aaed}
#guide header [aria-label]{font-size:26px;width:44px;line-height:1;border-radius:50%;padding:0}
#guide button:disabled{opacity:.42}#guide :is(a,button):focus-visible{outline:3px solid #fff;outline-offset:3px}
#guide .gold,#guide [aria-pressed=true]{background:linear-gradient(#ffe99c,#ffc451);border-color:#fff2aa;color:var(--ink);box-shadow:0 3px #a85938}
#guide .intro{margin:8px 0;color:var(--mint)}#guide .level{color:var(--gold);white-space:nowrap}
#guide summary{cursor:pointer;line-height:44px}#guide details article{text-align:left}
#guide .shelf{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin:16px 0 4px}
#guide .entry{display:flex;align-items:center;gap:10px;padding:14px 10px;text-align:left;color:var(--ink);background:linear-gradient(145deg,#ffffff88,transparent),var(--card,#d4c6ff);border:2px solid white;box-shadow:0 4px #8171aa,0 7px #211938}
#guide .entry:nth-child(1){--card:#ffbb9c}#guide .entry:nth-child(2){--card:#80f4d1}#guide .entry:nth-child(3){--card:#ffda75}
#guide .entry svg{flex:none;width:29%;filter:drop-shadow(0 3px #35234530)}#guide .entry strong{font-size:1.2em;font-weight:950;letter-spacing:-.04em}
#guide .entry small,#guide .summary{display:block;font-size:.83em;margin-top:3px}#guide .summary{font-weight:700}
#guide .entry i{background:#443375;border-radius:12px;padding:2px 6px;font-size:12px;font-style:normal;color:white;white-space:nowrap}
#guide .entry .level{color:#643d68}#guide [data-go=memory]{--card:#ffcfac}#guide [data-go=carrot]{--card:#c1eb92}#guide .secret{display:grid;place-items:center}
#guide [data-go=chess]{--card:#9bdaf4}#guide [data-go=baduk]{--card:#a5eadb}
#guide .baduk-diagram{display:block;width:min(100%,310px,49dvh);margin:8px auto}
#guide .chess-diagram{display:block;width:min(100%,210px,34dvh);margin:10px auto;border-radius:8px;box-shadow:0 0 0 3px #f6c675,0 5px 0 3px #925239}
#guide .chess-pair{display:flex;gap:6%;justify-content:center;margin:auto;max-width:355px}
#guide .chess-pair>div{width:44%}
#guide .sample-card{display:grid;justify-items:center;width:min(28%,80px);padding:4px;border-radius:12px;background:#ffefc6}
#guide .sample-card svg{display:block;width:100%;color:#715aa9}#guide .sample-card small{color:#392942;font-size:13px}
#guide .secret{padding:12px 6px;background:#17113366;border:1px dashed #afa7e2;border-radius:15px;font-size:.9em;color:#ede5ff}
#guide nav{margin:14px 0}#guide nav button{font-size:.92em}
#guide article{background:#17133399;padding:clamp(12px,2.5vmin,22px);border-radius:18px;line-height:1.6}
#guide article small,#guide article b{color:var(--mint)}#guide h3{color:var(--gold);font-size:1.18em}
#guide article p{margin:7px auto 0;max-width:30em}#guide article p+h3{margin-top:14px}
#guide .pager,#guide footer{margin:14px 0 4px}#guide footer button{min-width:55%}
#guide a{display:inline-block;color:white;background:#a5304a;text-decoration:none;margin:14px 0 6px;border-color:#ffbac5}#guide a small{color:white}
#guide .sum{display:flex;gap:10px;align-items:center;justify-content:center;color:var(--mint);font-size:1.55em;font-weight:900}
#guide .hand svg{width:72px;display:block}#guide .demo-board{width:min(100%,325px);display:block;margin:6px auto}
#guide .bids-example{display:flex;justify-content:center;gap:5px;font-size:.9em}#guide .bids-example span{padding:4px 7px;border-radius:12px;background:#534585;white-space:nowrap}#guide .bids-example .active{background:var(--mint);color:var(--ink)}
@media(prefers-reduced-motion:no-preference){#guide .picture{animation:lesson-in .32s ease-out}@keyframes lesson-in{from{opacity:.5;transform:translateY(-6px)}}}
@media(max-width:620px){#guide .entry{flex-direction:column;text-align:center;padding:8px 3px;gap:2px}#guide .entry svg{width:clamp(48px,10dvh,78px)}#guide .shelf{gap:12px 9px}#guide .entry i{display:block;width:max-content;margin:auto}#guide .entry strong{font-size:1.13em}
 #guide nav,#guide .pager{gap:5px}#guide nav button,#guide .pager button{font-size:14px;padding:5px 8px}#guide h2{font-size:1.35em}#guide .intro{font-size:14px}#guide article{padding:12px 8px}#guide .bids-example{font-size:13px}}
@media(max-width:360px){#guide nav button,#guide .pager button{padding:5px;font-size:13px}#guide .bids-example span{padding:4px}#guide .entry svg{width:46px}}
@media(max-height:500px){#guide header{position:sticky;top:-12px;background:#493976;z-index:1;border-radius:18px;padding:2px 4px}#guide h2{font-size:1.25em}#guide nav,#guide .intro,#guide .pager,#guide footer{margin:6px 0}#guide .entry{flex-direction:row;padding:5px}#guide .entry svg{width:46px}}
`;
