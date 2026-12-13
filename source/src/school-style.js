export const schoolCSS = `
#play-ui #me{gap:6px;padding-right:6px}
#me #school-btn{min-width:0;min-height:44px;text-align:left;border:0;background:none;border-radius:15px;padding:0 4px}
#me #school-btn:hover{background:#ffffff12}
#me #me-n,#me #net{display:block;overflow:hidden;text-overflow:ellipsis}
#me #me-n::after{content:attr(data-school);box-sizing:border-box;display:inline-block;vertical-align:middle;margin-left:6px;padding:2px 7px;border-radius:10px;background:#0d193f99;color:var(--mint);font-size:.76em;max-width:7em;overflow:hidden;text-overflow:ellipsis}
#me #ranking-btn{display:grid;place-items:center;flex:none;min-width:48px;min-height:46px;border-radius:17px;background:linear-gradient(#6961a4,#39386c);border:1.5px solid #ffdf88;padding:3px 6px 4px;color:#ffe699;font-size:12px;line-height:1.15;font-weight:850;box-shadow:var(--shadow)}
#me #ranking-btn svg{width:24px;height:24px;rotate:0deg;scale:1}
#play-ui.view #me #ranking-btn{display:none}
#play-ui.view #me #school-btn{pointer-events:none}
#play-ui #me{max-width:calc(50% - 12em - var(--edge));box-sizing:border-box}
@media(max-width:1040px),(max-width:1410px) and (min-height:830px){
 #me #me-n{font-size:14px;line-height:1.28}#me #me-n::after{display:block;padding:0 4px;margin:2px 0;font-size:12px;width:fit-content;max-width:100%}
 #me #net{font-size:11px}#play-ui #me{padding-block:3px;border-radius:26px}
}
@media(max-width:880px){
 #realm span:not([aria-current=step]),#realm i,#goal{display:none}#realm{border:none;padding:0;background:none;box-shadow:none}
 #play-ui #me{max-width:calc(52% - 72px - var(--edge))}
}
@media(max-width:600px){
 #play-ui #me{max-width:calc(100% - 104px - 2 * var(--edge));gap:3px}
 #play-ui #trail{display:flex;align-items:center;gap:7px;left:var(--edge);top:calc(var(--edge) + 72px);translate:none}
 #trail #vista:not([hidden]){margin:0}
}
@media(max-width:355px){#play-ui #me>div{display:none}#play-ui #me{border-radius:18px}#play-ui #trail{gap:3px}#trail #vista:not([hidden]){padding-inline:6px}}
@media(max-height:470px) and (min-width:601px){#play-ui #trail{left:56%}}

#school-dialog,#school-dialog *{box-sizing:border-box}
#school-dialog{width:min(490px,95vw);max-width:calc(100vw - env(safe-area-inset-left) - env(safe-area-inset-right) - 14px);max-height:calc(95dvh - env(safe-area-inset-top) - env(safe-area-inset-bottom));padding:clamp(14px,3vmin,26px);border:2px solid #d7ccff;border-radius:28px;overflow:auto;overscroll-behavior:contain;background:radial-gradient(ellipse at 10% 0,#6a54aa,transparent 62%),linear-gradient(140deg,#40346b,#211b42 84%);box-shadow:inset 0 3px #fff3,0 6px #181331,0 20px 54px #09052099;color:#fffaf0;font-size:clamp(15px,2.1vmin,17px);font-weight:700;word-break:keep-all;overflow-wrap:anywhere;animation:pop .23s ease-out}
#school-dialog::backdrop{background:radial-gradient(#20143e7a,#0d0c29cc)}
#school-dialog :is(header,h2,footer,label,.picked):not([hidden]){display:flex;align-items:center;gap:10px}
#school-dialog :is(header,footer,.picked,.finder label){justify-content:space-between}
#school-dialog h2{margin:0;font-size:1.6em;outline:none}#school-dialog h2 svg{width:48px}
#school-dialog p{margin:10px 0 16px;color:#ece7ff;font-size:.93em}
#school-dialog small{display:block;font-size:13px;color:#d9d4f5;font-weight:600}
#school-dialog button{border:1.5px solid #aea4de;background:linear-gradient(#5a508a,#403868);border-radius:15px;box-shadow:inset 0 2px #fff2,0 3px #171332;font-weight:850;padding:8px 12px;min-height:44px}
#school-dialog header button{flex:none;padding:6px 10px;font-size:14px;line-height:1.2}
#school-dialog .preview:not([hidden]){display:flex;align-items:center;gap:5px;margin-left:auto;color:#ffe699;border-color:#ffdf8880}
#school-dialog .preview svg{width:24px}
#school-dialog .dismiss:not(.back){width:44px;border-radius:50%;padding:0;font-size:26px}
@media(max-width:385px){#school-dialog header,#school-dialog h2{gap:5px}#school-dialog h2{font-size:1.3em}#school-dialog h2 svg{width:32px}#school-dialog header button{padding-inline:7px}}
#school-dialog label{min-height:44px;cursor:pointer}
#school-dialog .finder label{min-height:32px}
#school-search{width:100%;display:block;margin:5px 0 0;padding:12px;border:2px solid #cbbefa;background:#fffcf4;border-radius:15px;color:#211b3c;font:inherit;font-size:16px;box-shadow:inset 0 2px #25184120}
#school-search::placeholder{font-size:14px;color:#6a6380;font-weight:600}
#school-dialog :is(input,.leaders):focus-visible{outline:3px solid var(--mint);outline-offset:2px}
#school-dialog .matches:not(:empty){font-size:13px;margin:10px 0 5px;color:var(--gold)}
#school-results,#school-dialog .leaders{max-height:clamp(120px,24dvh,210px);overflow:auto;border-radius:14px;background:#19133099;scroll-padding:4px}
#school-results button b{flex:none;background:#80f4d11a;color:var(--mint);border-radius:12px;padding:4px 10px;font-size:13px}
#school-results button{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;text-align:left;background:none;box-shadow:none;border:0;border-bottom:1px solid #c6b9fa33;border-radius:0;translate:none;outline-offset:-3px}
#school-results button:is(:focus-visible,:hover){background:#5c508c}
#school-dialog .picked{width:100%;border-color:var(--mint);background:#1c203dcc;padding:13px;text-align:left;color:var(--mint)}
#school-dialog .picked b{flex:none;color:#fff;font-size:.85em;text-decoration:underline;text-underline-offset:4px}
#school-dialog .privacy{padding:2px 14px 12px;background:#17123185;border-radius:16px;margin:16px 0 4px}
#school-dialog input[type=checkbox]{width:21px;height:21px;accent-color:var(--mint);margin:0;flex:none;cursor:pointer}
#school-dialog .privacy:has(:checked){box-shadow:inset 0 0 0 1.5px var(--gold);color:var(--gold)}
#school-dialog footer{margin:13px 0 5px}
#school-dialog footer button{flex:1;min-height:50px;padding:7px 4px}
#school-dialog .join{background:linear-gradient(#ffec9a,#ffc352);color:#30203d;border-color:#fff1c2;box-shadow:inset 0 2px #fff9,0 4px #ad5a32}
#school-dialog .join:disabled{filter:grayscale(.7);opacity:.6}
#school-dialog h3{margin:14px 0 6px;font-size:.95em}
#school-dialog .leaders{max-height:clamp(150px,47dvh,440px)}
#school-dialog .score{display:grid;grid-template-columns:4.4em 1fr auto;align-items:center;gap:7px;padding:10px 11px;border-bottom:1px solid #c6b9fa33;font-variant-numeric:tabular-nums}
#school-dialog .score b{font-size:.88em;color:#d0c7ff;text-align:center}
#school-dialog .score>strong,#school-dialog .stale{color:var(--gold)}
#school-dialog .score[data-rank="1"] b{color:#ffdf79}#school-dialog .score[data-rank="2"] b{color:#e4f4ff}#school-dialog .score[data-rank="3"] b{color:#ffb28c}
#school-dialog .mine{color:var(--mint);border-radius:14px;background:#47dabc14;box-shadow:inset 0 0 0 1.5px #80f4d199}
@media(max-width:385px){#school-dialog .score{grid-template-columns:3.9em 1fr auto;padding:9px 6px;font-size:14px}#school-dialog .finder small{font-size:12px}}
@media(max-height:550px){#school-dialog{padding:12px 16px}#school-dialog h2 svg{width:37px}#school-dialog p,#school-dialog .privacy,#school-dialog footer{margin:6px 0}}
`;
