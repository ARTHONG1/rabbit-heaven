import test from 'node:test';
import assert from 'node:assert/strict';
import {Table} from '../src/bell/online.mjs';

test('bell seats retain names, looks and transformations across lobby updates and play',()=>{
  const make=(id,lamb)=>new Table({id,lamb,nick:id+20,look:id+64,channel:'h1',ticket:{order:id,nonce:id}},
    (to,m)=>packet=structuredClone({...m,from:id}),()=>{});
  let packet;
  const host=make(1,true),guest=make(2,false);
  const remote=c=>({...c.local,alive:true,wait:c.wait,seen:0,ticket:{...c.local.ticket,seen:0}});
  host.status(true,0);guest.status(true,0);
  guest.tick(1000,[remote(host)]);
  host.receive(packet,1000,[remote(guest)]);
  assert.equal(host.roster()[0].lamb,false);
  guest.tick(1040,[remote(host)],true);
  host.receive(packet,1040,[remote(guest)]);
  host.tick(1040,[remote(guest)],false);
  guest.receive(packet,1040,[]);
  assert.equal(guest.standby[0].lamb,true);
  host.begin(2000);guest.receive(packet,2000,[]);
  assert.deepEqual(guest.state.players.map(p=>[p.nick,p.look,p.lamb]),[[21,65,false],[22,66,true]]);
  assert.deepEqual(guest.state.players,host.state.players);
  host.publish(2100);
  const state=packet.data;
  state.players[1].lamb='false';guest.receive(packet,2100,[]);
  assert.notEqual(guest.state.serial,state.serial);
  delete state.players[1].lamb;guest.receive(packet,2100,[]);
  assert.equal(guest.state.serial,state.serial);
});
