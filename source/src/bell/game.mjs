import {deal,pairs,timeoutIndex} from './deck.mjs';
export const goal=15, duration=6000;
export class Match {
  constructor(random=Math.random,bots=true){
    this.bots=bots;
    this.random=random;
    this.scores=[0,0,0,0];this.unlock=[0,0,0,0];this.opening=true;
    this.cards=[{a:8,op:'+',b:4,value:12},{a:27,op:'−',b:8,value:19},{a:6,op:'×',b:2,value:12},{a:45,op:'÷',b:5,value:9}];
    this.version=0;this.until=Infinity;this.botAt=Infinity;this.answer=null;
  }
  ready(player,now){return !this.answer && now>=this.unlock[player] && now<this.until}
  ring(player,pair,now,version){
    if(version!==this.version||!this.ready(player,now)||pair.length!==2||pair[0]===pair[1]||!pair.every(i=>Number.isInteger(i)&&this.cards[i]))return;
    const [a,b]=pair.map(i=>this.cards[i]);
    if(a.value!==b.value){
      this.unlock[player]=now+2000;this.scores[player]=Math.max(0,this.scores[player]-1);
      return {type:'miss',player,pair};
    }
    const final=++this.scores[player]===goal;
    this.answer={type:'hit',player,pair:[...pair],final};this.until=now+1050;
    return this.answer;
  }
  tick(now){
    if(this.answer?.final)return now>=this.until?{type:'finish',player:this.answer.player}:null;
    if(now>=this.until){
      const replace=this.answer?.pair??[timeoutIndex(this.cards,this.random)];
      this.cards=deal(this.cards,replace,this.random);
      this.version++;this.answer=null;this.opening=false;
      this.until=now+duration;
      this.botAt=this.bots?now+3500+this.random()*3100:Infinity;
      return {type:'deal',replace};
    }
    if(!this.answer&&now>=this.botAt){
      this.botAt=Infinity;
      const matches=pairs(this.cards);
      if(matches.length)return this.ring(1+Math.floor(this.random()*3),matches[Math.floor(this.random()*matches.length)],now,this.version);
    }
  }
}
