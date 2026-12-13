export const uiCSS=`
:root{--gold:#ffda75;--mint:#80f4d1;--ink:#201b3e;--edge:clamp(12px,2.3vmin,30px);--light:#c6b5ff;--deck:linear-gradient(#403669f5,#211d3ef5);--rim:1.5px solid #d8ceff69;--shadow:inset 0 1px #fff2,0 3px 0 #130e2d9c,0 6px 18px #120b294d}
body[data-realm=block]{--light:#ffc081;--deck:linear-gradient(#3e4c59f5,#151926f5)}
body[data-realm=block] #vista svg{transform:rotate(180deg)}
body[data-realm=lodge]{--light:#ffe7a2;--deck:linear-gradient(#634236f5,#322333f5)}
#gate-sign{translate:-50% -50%;font-size:clamp(13px,1.7vmin,17px);letter-spacing:.08em;color:#fff2c6;background:#352132e8;padding:5px 14px;border:1px solid #ffdb88;border-radius:8px;box-shadow:0 3px 12px #30162b50}
#gate-sign:after{content:'';position:absolute;top:100%;left:50%;margin-left:-5px;border:5px solid transparent;border-top-color:#ffdb88}
body[data-realm=hell]{--light:#ffb18c;--deck:linear-gradient(#623550f5,#321d35f5)}
body[data-realm=heaven]{--light:#8cf6ef;--deck:linear-gradient(#245581f5,#182c57f5)}
button,kbd{font:inherit;color:inherit}button{cursor:pointer;touch-action:manipulation;transition:filter .15s,translate .15s}button:hover:not(:disabled){filter:brightness(1.12);translate:0 -2px}button:active:not(:disabled){translate:0 2px;filter:brightness(.95)}button:focus-visible{outline:3px solid var(--mint);outline-offset:3px}button:disabled{cursor:default}
#play-ui{position:fixed;inset:0;pointer-events:none;z-index:3;font-size:clamp(15px,1.85vmin,20px);font-weight:750;user-select:none;white-space:nowrap}
#play-ui button,#stick{pointer-events:auto}#play-ui>*{position:absolute}#play-ui svg{display:block}
.glass,#tools button,#play-ui #return{background:var(--deck);border:var(--rim);box-shadow:var(--shadow);border-radius:25px}
#me{top:var(--edge);left:var(--edge);display:flex;align-items:center;padding:5px 18px 5px 5px;gap:.7em;border-radius:40px}
#me>div{background:linear-gradient(150deg,#ffdfa1,#ff9f81);border:2px solid #fff2c3;border-radius:50%;width:3.4em;height:3.4em}
#me svg{width:100%;height:100%;scale:1.07;rotate:-8deg}#me b{font-weight:900;font-size:1.15em}
#net{color:#e0ddfb;font-size:.88em}#net:before{content:'';display:inline-block;width:.58em;height:.58em;border-radius:50%;background:var(--gold);margin-right:.45em;vertical-align:.08em}#net.online:before{background:var(--mint);box-shadow:0 0 6px #83ffd4}
#trail{top:var(--edge);left:50%;translate:-50% 0;text-align:center}
#realm{display:flex;align-items:center;padding:5px 13px;gap:.55em;border-radius:40px}
#realm span{display:flex;gap:.28em;align-items:center;color:#dfdcfa;padding-right:.25em}#realm svg{width:2em}
#realm i{width:1.1em;border-top:3px dotted #ccc3efaa}
#realm [aria-current=step]{font-size:1.17em;background:var(--light);border:2px solid #ffffffe0;border-radius:28px;color:var(--ink);padding:2px .7em 2px .32em;margin:0 -.35em;box-shadow:0 2px 0 #16112b}
#realm [aria-current=step] svg{animation:bob .6s ease-in-out alternate 2}
#goal{display:inline-block;background:#14102dd9;font-size:.94em;padding:6px 16px;border-radius:20px;margin-top:9px;color:#ffebad}
#vista:not([hidden]){display:flex;gap:.45em;align-items:center;justify-content:center;margin:7px auto 0;padding:6px 14px;font-size:.92em;font-weight:850;color:#fff;border-color:var(--light)}
#vista svg{color:var(--light);width:1.24em}#play-ui.view #vista{display:none}
@media(max-width:760px),(max-height:470px){#vista:not([hidden]){font-size:13px;padding:7px 10px}#vista kbd{display:none}}
@media(max-height:470px){body:not([data-realm=exile]) #goal{display:none}}
#tools,#camera{display:flex;right:var(--edge)}#tools{top:var(--edge);gap:10px}#tools button,#camera button{width:3.05em;height:3.05em;padding:0;display:grid;place-items:center}#tools button{border-radius:50%}#tools svg,#camera svg{width:52%}#tools #hint{color:var(--gold)}
#camera{bottom:var(--edge);padding:2px}#camera button{border:none;background:none;border-radius:50%;width:2.85em;height:2.85em}#camera button:hover{background:#fff2}
#keys{bottom:var(--edge);left:var(--edge);display:flex;gap:12px;padding:12px 15px;font-size:.88em}
#play-ui kbd,#context b{font-weight:850;font-size:.9em;display:inline-block;line-height:1.6;padding:0 6px;background:#17132fc9;border:1px solid #ffffff6b;box-shadow:0 2px #10092380;border-radius:7px;color:white}
#actions,#play-ui #return{bottom:var(--edge);left:50%;translate:-50% 0}
#dock,#context{display:flex;align-items:center;justify-content:center;gap:10px}#context{margin-bottom:13px}
#play-ui #ex-dock:not([hidden]){display:contents}
#dock button,#play-ui #context button,#jump{display:flex;align-items:center;justify-content:center;gap:.42em;font:inherit;font-weight:900;color:#282041;background:linear-gradient(180deg,#ffed9f,#ffc653);border:2px solid #fff0bf;border-radius:1.35em;padding:.47em .8em;box-shadow:inset 0 3px #fff5,0 4px #bb6733,0 6px 0 2px #211533aa,0 10px 16px #12092140}
#dock button{font-size:1.12em;position:static}#dock button svg{width:2.45em;height:2.45em;transition:rotate .2s,scale .2s}#dock button:hover svg{rotate:-10deg;scale:1.16}
#dock button[data-mode="0"]{background:linear-gradient(#e7e3ff,#bca7ff);border-color:#f9eaff;box-shadow:inset 0 3px #fff6,0 4px #7e5dbc,0 6px 0 2px #211533aa,0 10px 16px #12092140}
#dock button[data-mode="1"]{background:linear-gradient(#c1ffef,#66e6c5);border-color:#ddfff3;box-shadow:inset 0 3px #fff6,0 4px #319c98,0 6px 0 2px #211533aa,0 10px 16px #12092140}
#play-ui #context button{font-size:1.1em;background:var(--deck);border-color:var(--gold);color:#fff1b7;box-shadow:var(--shadow);animation:pop .24s ease-out}
#play-ui #return{padding:10px 24px;display:none}#play-ui.view #return{display:block}#play-ui.view :is(#keys,#actions,#camera,#jump,#stick,#goal){display:none}
#stick,#jump{display:none;touch-action:none}#stick{width:clamp(84px,15vmin,128px);aspect-ratio:1;background:#211c4159;border:2px solid #fff7;border-radius:50%;left:var(--edge);bottom:var(--edge);place-items:center}#stick i{width:48%;height:48%;border-radius:50%;background:#fff9;box-shadow:0 3px 7px #24133566}
#jump{right:var(--edge);bottom:var(--edge);flex-direction:column;gap:0;padding:5px 11px}#jump svg{width:3em}
#ex-menu section{animation:pop .2s ease-out}#ex-menu #ex-ring .ex-pick{font-weight:800}#ex-menu header button{font-size:16px}
body .nm.me{background:#211a3cf0;font-size:14px;border:1px solid #ffdf8499;font-weight:800;color:#ffe891;padding:3px 11px}
:is(#gg,#ms,#ok,#out),#help::backdrop{background:radial-gradient(ellipse at center,#20143382,#0e0d24dc)}
:is(#gg,#ms,#ok,#out){display:none;position:fixed;inset:0;z-index:8;overflow:auto;place-items:safe center;overscroll-behavior:contain;text-align:center;font-variant-numeric:tabular-nums}
#ok{z-index:9}#out{z-index:20}
:is(#gg,#ms,#ok,#out,#help) *{box-sizing:border-box}
:is(#gg,#ms,#ok,#out) .card,#help{box-sizing:border-box;width:min(680px,96vw);padding:clamp(14px,3vmin,36px);border-radius:clamp(22px,4vmin,40px);border:2px solid #c3b5ff;background:radial-gradient(ellipse at 50% -18%,#6c54b0,transparent 64%),linear-gradient(145deg,#393164,#211c42 75%);color:#fff9ed;box-shadow:inset 0 3px #fff3,inset 0 -6px #1c173677,0 8px 0 #18132b,0 24px 58px #0a062875;font-size:18px;text-align:center;word-break:keep-all;animation:pop .24s ease-out}
:is(#gg,#ms,#ok,#out,#help) button{background:linear-gradient(#574f85,#403967);border:1.5px solid #ada4df;border-radius:18px;padding:.62em 1.15em;font-weight:800;box-shadow:inset 0 2px #fff2,0 4px #15112e}
:is(#gg,#ms,#ok,#out,#help) button.y{background:linear-gradient(#ffea92,#ffc452);border-color:#ffefb6;color:#30213a;box-shadow:inset 0 2px #fff8,0 4px #ad5c33}
#help{padding:0;max-height:94dvh;max-width:96vw}#help form{padding:clamp(14px,3vmin,32px)}#help h2,#out h2{color:var(--gold);margin:0;font-size:clamp(24px,4vmin,38px)}#help p{margin:.6em 0;font-size:.9em}#help dl{display:grid;grid-template-columns:1fr 1fr;gap:6px;font-size:16px}#help dl div{background:#150f3359;display:flex;align-items:center;justify-content:space-between;border-radius:12px;padding:10px}#help dt{color:var(--mint);font-weight:800}#help dd{margin:0}
@media(min-width:800px) and (min-height:630px){#ex-menu section{font-size:17px}#ex-menu #ex-ring .ex-pick{font-size:17px}}
@media(max-width:1240px){#keys{flex-direction:column;gap:4px;border-radius:18px}}
@media(max-width:930px),(max-height:550px){#play-ui{font-size:14px}#keys{display:none}#realm{font-size:13px}#camera{flex-direction:column;bottom:32%}#me{font-size:13px}#goal{font-size:12px}#dock button{font-size:14px}}
@media(max-width:760px){#me>div{width:2.8em;height:2.8em}#me{padding:3px 10px 3px 3px;gap:6px}#me b{font-size:14px}#tools{gap:6px}#tools button{width:40px;height:40px}#realm span:not([aria-current=step]),#realm i,#goal{display:none}#realm{border:0;padding:0;background:none;box-shadow:none}#trail{left:58%;top:calc(var(--edge) + 2px)}#camera button{width:36px;height:36px}}
@media(max-width:600px){#help dl{grid-template-columns:1fr;font-size:14px;gap:3px}#help dl div{padding:6px 10px}#help p{font-size:14px}}
@media(max-width:540px),(max-height:470px){#dock{gap:7px}#dock button{padding:5px 10px;gap:4px}#dock button svg{width:29px;height:29px}#dock kbd{display:none}#context{margin-bottom:10px;gap:5px}#play-ui #context button{font-size:13px;padding:6px 9px}#camera{bottom:40%}#camera button{width:34px;height:34px}}
@media(max-width:470px){#trail{left:var(--edge);translate:none;top:68px}#realm [aria-current=step]{margin:0;font-size:13px}#dock button{flex-direction:column;min-width:clamp(85px,28vw,112px);gap:0}#goal{display:none}}
#help .touch-guide{display:none;color:var(--mint)}
@media(max-height:465px){#play-ui{--edge:8px}#camera{bottom:32%}#goal{display:none}#camera button{height:32px}#me{font-size:12px}}
#tools [hidden]{display:none}
@media(any-pointer:coarse){
 :root{--top:env(safe-area-inset-top,0px);--bottom:env(safe-area-inset-bottom,0px);--left:env(safe-area-inset-left,0px);--right:env(safe-area-inset-right,0px)}
 #play-ui{inset:var(--top) var(--right) var(--bottom) var(--left);--edge:clamp(10px,3vmin,18px)}
 body :is(#gg,#ms,#ok,#out,#ex-menu){padding:var(--top) var(--right) var(--bottom) var(--left);box-sizing:border-box;place-items:safe center}
 body :is(#gg,#ms,#ok,#out) .card,body #ms .tablet{max-width:calc(97vw - var(--left) - var(--right))}
 #help{max-height:calc(94dvh - var(--top) - var(--bottom));overflow:auto}
 #help .touch-guide{display:block;line-height:1.7}#help dl,#keys,#play-ui kbd,#ex-menu kbd{display:none}
 #play-ui button:hover{translate:none}#play-ui button:active{translate:0 2px}
 #tools button,#camera button{width:44px;height:44px}
 #camera{flex-direction:column;bottom:auto;top:calc(var(--edge) + 58px)}
 #vista:not([hidden]){min-height:44px}
 #stick{display:grid;box-sizing:border-box;width:clamp(104px,27vmin,138px);background:radial-gradient(#8276ac75,#171434a3);box-shadow:inset 0 0 0 5px #fff1,0 3px 8px #160a294d;color:#fffd}
 #stick svg{position:absolute;width:93%;stroke-width:1.1;pointer-events:none}
 #stick i{width:44%;height:44%;background:linear-gradient(#fffef9,#dfd9ff);box-shadow:inset 0 -4px #b2a8d9,0 3px 6px #1d173980}
 #stick.run{border-color:var(--mint)}#stick.run i{background:linear-gradient(#f0fff8,#66edcc);box-shadow:inset 0 -4px #43bcab,0 0 15px #51ffda77}
 #jump{display:flex;min-width:78px;min-height:78px;border-radius:50%;padding:6px}
 #jump svg{width:38px}#dock button{min-height:46px}
 #context{gap:6px}#play-ui #context button{font-size:13px;min-height:44px;padding:6px 10px;white-space:normal}
 body #ex-center button{font-size:14px;min-height:40px}
 body #ex-menu header button{min-height:42px}
 body .nm.me{font-size:12px;padding:2px 8px}
}
@media(any-pointer:coarse) and (max-width:760px){
 #dock button{font-size:14px;padding:5px 8px;gap:3px}#dock button svg{width:26px;height:26px}
 #trail{left:55%}#realm{justify-content:center}
}
@media(any-pointer:coarse) and (max-width:560px){
 #trail{display:flex;align-items:center;gap:7px;left:var(--edge);translate:none;top:calc(var(--edge) + 54px)}#vista:not([hidden]){margin:0}
 #stick,#jump{bottom:calc(78px + var(--edge))}#jump{margin-bottom:8px}
 #actions{width:100%}#dock{gap:8px}#dock button{flex-direction:column;min-width:0;width:28%;max-width:116px;gap:0;min-height:58px}
 #context{position:absolute;bottom:calc(100% + 136px);width:100%;margin:0}
}
@media(any-pointer:coarse) and (max-height:470px){
 #stick{width:clamp(88px,28vmin,114px)}#jump{min-width:72px;min-height:72px}#jump svg{width:32px}
 #dock{gap:7px}#dock button{font-size:13px;padding:5px 7px;gap:4px}#dock button svg{width:26px;height:26px}
 #camera{top:60px}#camera button{width:42px;height:42px}
 #realm span:not([aria-current=step]),#realm i{display:none}#realm{padding:0;border:0}
 #trail{display:flex;gap:8px;align-items:center;left:53%}#vista:not([hidden]){margin:0}
 #play-ui #context button{font-size:12px}#context{margin-bottom:9px}
 body #ex-ring .ex-pick{aspect-ratio:auto;height:clamp(50px,20dvh,82px)}body #ex-ring svg{height:clamp(26px,10dvh,42px)}
}
@media(any-pointer:coarse) and (max-height:350px){#camera{flex-direction:row}#camera :is(#closer,#farther){display:none}}
@media(any-pointer:coarse) and (max-width:560px) and (max-height:470px){
 #trail{left:var(--edge);top:60px}#dock button{flex-direction:row;min-height:44px;width:auto}#dock button svg{display:none}
 #stick,#jump{bottom:var(--edge);margin:0}#stick{width:76px}#jump{min-width:64px;min-height:64px}
 #context{bottom:calc(100% + 8px)}#camera{flex-direction:row}#camera :is(#closer,#farther){display:none}
}
@media(any-pointer:coarse) and (max-width:395px) and (max-height:470px){#stick,#jump{bottom:66px}#context{bottom:148px}}
`;
