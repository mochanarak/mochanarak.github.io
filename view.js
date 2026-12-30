// See mirror.js. It is there twice: once with the info card, behind Mocha's picture, and once with everything that is in front of him. This page is as big as the stream and the menu makes it smaller, so every size and place is the same as there.
import './lang.js';
import { patch } from './mirror.js';

const options = new URLSearchParams(location.search), fake = ['localhost', '127.0.0.1'].includes(location.hostname) && options.has('fake'), only = options.get('only');
new BroadcastChannel(fake ? 'mocha.practice' : 'mocha').onmessage = ({ data }) => { if (data.hud) patch(document.getElementById('play'), data.hud.filter((k, i) => i < 5 || k[1] === only)); };
