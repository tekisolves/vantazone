// MOTION: what is happening to a flying (or standing) beast right now, as plain numbers. One object, written by whoever moves him (FlightPath), read by his body,
// his mind, his rider and the camera. Nobody needs to know anything else about anybody. All signs: left and up are positive.
export class Motion {
  constructor() { this.air = 0;      // 0 on the ground, 1 flying
    this.speed = 0;                  // metres a second
    this.turn = 0;                   // -1 hard right .. 1 hard left, as it is felt now
    this.ahead = 0;                  // the same, about a third of a second from now: what the rider is asking for
    this.climb = 0;                  // -1 straight down .. 1 straight up
    this.rollRate = 0;               // how fast he is leaning over (radians a second)
    this.load = 1;                   // how heavy everyone feels: 1 = normal, 3 = pulling out of a dive, 0 = floating
    this.surge = 0;                  // speeding up (+) or braking (-), in g
    this.stride = 0; this.gallop = 0; this.effort = 0;
    this.coil = 0; this.slip = 0; }  // winding up for a burst; wings shut tight, 0..1   // written by the body: where the stride is, how strongly it runs, how hard he works
}
