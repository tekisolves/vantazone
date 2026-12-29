// THE SPELLS AS PLAIN DATA (0.122): used by the game (magic.js, spellbook.js) and by the menu's workshop (front/). The language is in spell.js
export const SPELLS = {
  ember: { name: 'EMBER', word: 'yari', about: 'A fire that leaps to the next trooper.', code: `yari(size=1.2, speed=48)
on hit:
  yari(size=.5)` },
  thread: { name: 'THREAD', word: 'situ', about: 'Drags a trooper to you, or you to a wall.', code: `situ(reach=32, pull=1)` },
  stillness: { name: 'STILLNESS', word: 'tave', about: 'Time stops. Your blows wait, then all land at once.', code: `tave(size=7, time=3, slow=.95)` },
};
// ready-made changes to start from: [name, what it does, the code]
export const IDEAS = [
  ['WILDFIRE', 'every hit throws four more', 'yari(size=1, speed=50)\non hit:\n  yari(size=.4, count=4)'],
  ['COME HERE', 'pull him in, then blow him away', 'situ(reach=30)\non hit:\n  wait(.3)\n  en(power=1.4, size=4)'],
  ['TIME BOMB', 'stop them, fill them with fire, let go', 'tave(size=9, time=2, slow=1)\nrepeat 3:\n  yari(size=.6, speed=70)\n  wait(.25)'],
  ['CLIMBING FIRE', 'each one bigger than the last', 'repeat 4:\n  yari(size=i * .4, speed=55)\n  wait(.15)'],
  ['READ THE ROOM', 'close: push them off. Far: burn them', 'if near < 5:\n  en(power=1.5, size=6)\nelse:\n  yari(size=1.5, count=3, spread=12)'],
];
