import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {GameHUD,Lobby} from '../src/components/Interface';

test('lobby renders both preserved Learning World and Combat Operations launch choices',()=>{
 const html=renderToStaticMarkup(createElement(Lobby));assert.match(html,/LEARNING WORLD/);assert.match(html,/COMBAT OPERATIONS/);assert.match(html,/START GAME/);assert.match(html,/Settings/);
});
test('combat HUD renders accessible desktop weapon actions and independent mobile controls',()=>{
 const html=renderToStaticMarkup(createElement(GameHUD));
 for(const name of ['Hold to attack','Hold to run','Jump','Interact with nearest object','Use EMP ability','Use shield ability','Open inventory','Reload plasma rifle','Equip Energy Blaster','Equip Plasma Rifle','Equip Logic Pulse'])assert.ok(html.includes(name),`missing ${name}`);
 assert.match(html,/combat-reticle/);assert.match(html,/ABILITY ENERGY/);
});
