// 오목과 포인트 오목은 같은 무대를 쓴다. 대국 외 화면에서는 무대 전체를 숨긴다.
export const omokCSS = `
#ok:not(.table-open) .ok-stage{display:none}
#ok.table-open{box-sizing:border-box;height:100dvh;grid-template:minmax(0,1fr)/minmax(0,1fr);place-items:stretch center;
  padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);
  background:radial-gradient(ellipse at 40% 40%,#154e49,#092e30 64%,#051d22)}
#ok.table-open .card.board{--gold:#ffd465;--mint:#76efd0;--ink:#08292a;--coral:#ff9886;
  --pad:clamp(6px,2.5vmin,18px);--gap:clamp(5px,1.3vmin,12px);--text:clamp(13px,2.2vmin,17px);--tap:clamp(44px,6vmin,54px);
  width:100%;max-width:none;min-height:0;grid-template-rows:auto minmax(0,1fr) auto auto;gap:0;
  padding:0;border:0;border-radius:0;box-shadow:none;animation:none;background:none;line-height:1.32}
#ok .board .ok-stage{position:relative;isolation:isolate;align-self:stretch;min-width:0;min-height:0;grid-area:2/1}
#ok .ok-stage canvas{position:absolute;inset:0;width:100%;height:100%;border:0;padding:0;margin:0;display:block;pointer-events:none}
#ok .ok-stage #ok-c{pointer-events:auto;touch-action:none;user-select:none;-webkit-touch-callout:none;outline-offset:-3px}
#ok #ok-c[data-active=true]{cursor:crosshair}
#ok .board header{grid-area:1/1;padding:var(--gap) var(--pad);gap:calc(var(--gap)*.5);background:#02191f70;border-bottom:1px solid #ffdf9633}
#ok .board .tag{font-size:var(--text);letter-spacing:0}
#ok .board .players{font-size:var(--text);color:#a0bdb9;gap:.5em;margin-top:.25em}
#ok .board .players span{min-width:0;color:#f2fffa}
#ok .board .players i{border-color:#ffe2a794;box-shadow:0 1px 3px #0008}
#ok .board #ok-h{font-size:clamp(20px,3.6vmin,34px);text-shadow:0 2px 3px #00151588;text-wrap:balance}
#ok .board #ok-p,#ok .board #ok-extra{font-size:var(--text);color:#d4e7e3;text-wrap:pretty}
#ok .board .duel-time,#ok .board .clock{color:var(--gold);font-weight:900;font-size:calc(var(--text) + 1px);font-variant-numeric:tabular-nums}
#ok .board .clock{display:block;margin-top:.18em}
#ok .board .urgent,#ok .board .warning{color:#ffad9c;font-weight:950}
#ok .board #ok-extra{grid-area:3/1;padding:var(--gap) var(--pad) 0;gap:var(--gap);background:#02191f70;border-top:1px solid #ffdf9633}
#ok .board #ok-b{grid-area:4/1;gap:var(--gap);padding:var(--gap) var(--pad) calc(var(--gap) + 3px);flex-wrap:nowrap;background:#02191f70}
#ok .card.board button{min-width:0;min-height:var(--tap);padding:5px .55em;font-size:calc(var(--text) + 1px);border-radius:14px;
  background:linear-gradient(#24504f,#143b3e);border:1px solid #86bcaf7d;color:#f1fff9;box-shadow:inset 0 1px #ffffff18,0 2px #001417;
  translate:none;outline-offset:1px;touch-action:manipulation}
#ok .board #ok-b button{flex:1 1 auto;max-width:240px}
#ok .board #ok-b .y{flex-grow:3;color:var(--ink);background:linear-gradient(#ffe595,#ffca57);border-color:#ffedb9;box-shadow:inset 0 1px #fff7,0 3px #9a6128}
#ok .board #ok-b .mint,#ok .board #ok-b .quick[aria-pressed=true]{background:var(--mint);border-color:#bdffe8;color:var(--ink);box-shadow:0 3px #25827a}
#ok .board .quick[aria-pressed=true]::before{content:'✓ '}
#ok .card.board button:enabled:active{transform:translateY(1px);box-shadow:none}
#ok .card.board button[hidden]{display:none}
#ok .card.board button:disabled{opacity:.55;cursor:default}
#ok .card.board .ok-angle{position:absolute;left:2%;bottom:1%;width:90px;height:min(32px,9%);min-height:0;
  padding:0 2px;border-radius:20px;font-size:12px;letter-spacing:-.025em;color:#ffdf98;border-color:#edcc8166;background:#062424de;box-shadow:none}
#ok .card.board.point .ok-angle{max-width:32%;text-wrap:balance}
#ok .board.finished #ok-h{color:var(--gold)}
@media(max-width:420px),(max-height:540px){
  #ok.table-open .card.board{--gap:5px;--pad:7px;--text:13px;--tap:42px}
  #ok .board #ok-b button{padding-inline:5px}
  #ok .board header{gap:2px}
  #ok .board .clock.urgent{font-size:12px}
}
@media(max-width:355px),(max-height:400px){
  #ok.table-open .card.board{--gap:4px;--text:12px;--tap:40px}
  #ok .board #ok-h{font-size:18px}
  #ok .board .clock.urgent{font-size:11px}
}
/* 가로 화면은 가운데 세 행을 한 장의 조작 패널로 묶고 무대에는 전체 높이를 준다. */
@media(min-width:540px) and (orientation:landscape){
  #ok.table-open .card.board{--panel:clamp(288px,36vw,424px);--pad:clamp(10px,1.6vmin,22px);
    --text:clamp(12px,min(2.2vmin,1.75vw),17px);--tap:clamp(40px,5.4vmin,54px);
    max-width:calc(132dvh + var(--panel));padding-right:var(--pad);grid-template-columns:minmax(0,1fr) var(--panel);
    grid-template-rows:minmax(0,1fr) auto auto auto minmax(0,1fr)}
  #ok .card.board::before{content:'';grid-area:2/2/5/3;align-self:stretch;border:1px solid #f5da9566;border-radius:clamp(16px,3vmin,28px);
    background:linear-gradient(160deg,#174843,#07292de8 70%);box-shadow:inset 0 2px #fff1,0 10px 26px #00171655}
  #ok .board .ok-stage{grid-area:1/1/6/2;margin-right:var(--pad)}
  #ok .board header{grid-area:2/2;background:none;border:0;gap:var(--gap);padding:var(--pad) var(--pad) var(--gap)}
  #ok .board #ok-extra{grid-area:3/2;background:none;border:0}
  #ok .board #ok-b{grid-area:4/2;background:none;flex-wrap:wrap;padding-block:var(--pad)}
  #ok .board #ok-b .y{flex-basis:100%;max-width:none}
  #ok .board .players{flex-direction:column;gap:.25em;margin:.65em 0}
  #ok .board .players span{font-size:1.12em}
  #ok .card.board .ok-angle{width:110px;height:min(38px,9%);font-size:14px}
}
@media(min-width:540px) and (orientation:landscape) and (max-height:620px){
  #ok .board header{gap:2px;padding-block:8px 0}
  #ok .board #ok-b{padding-block:calc(var(--gap) + 3px) 10px}
  #ok .board.point #ok-b{flex-wrap:nowrap}
  #ok .board.point #ok-b .y{flex-basis:auto}
  #ok .card.board .ok-angle{width:90px;height:min(32px,9%);font-size:12px}
}
@media(min-width:540px) and (orientation:landscape) and (max-height:400px){
  #ok.table-open .card.board{--panel:296px;--pad:8px}
  #ok .board .players{flex-direction:row;margin:.25em 0;gap:.5em}
  #ok .board .players span{font-size:var(--text)}
}
`;
