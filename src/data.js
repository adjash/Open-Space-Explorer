// All tuning lives here: planets, ores, tools, gear, rocket parts, launch pads, goals.
// A new planet is a new entry in PLANETS with its own ores and layers.

export const PLANETS = {
  home: {
    name: 'Pebble', seed: 7, radius: 6000, gravity: 10, spaceAt: 5000, airScale: 1300,
    // Ground layers from the surface down. `power` is the tool strength needed to dig them.
    layers: [
      { name: 'Dirt', to: 5, power: 1, color: 0xc07a45 },
      { name: 'Stone', to: 18, power: 2, color: 0x8f94b8 },
      { name: 'Hardrock', to: 32, power: 3, color: 0x6d5aa0 },
      { name: 'Glowcore', to: 999, power: 4, color: 0x3d2f6b },
    ],
    ores: ['coal', 'copper', 'iron', 'gold', 'titanium', 'crystal'],
  },
  // Shown on the star map. Fill in the same fields as `home` to make one playable.
  moon: { name: 'Crumb', soon: true, blurb: 'A cheesy little moon with bouncy gravity.', color: 0xe8dfc4 },
  red: { name: 'Rusthollow', soon: true, blurb: 'Red canyons, dust storms and odd magnets.', color: 0xe2694a },
  ice: { name: 'Slush', soon: true, blurb: 'Frozen seas with something warm underneath.', color: 0x8fdcf0 },
};

export const ITEMS = {
  stone: { name: 'Stone', price: 1, color: 0x9aa0c0 },
  coal: { name: 'Coal', price: 4, color: 0x3b3a4a, hp: 2, depth: [0, 12], veins: 190, surface: 0.22 },
  copper: { name: 'Copper', price: 9, color: 0xf08a4b, hp: 3, depth: [0, 14], veins: 230, surface: 0.2 },
  iron: { name: 'Iron', price: 20, color: 0xd9dfe8, hp: 4, depth: [7, 22], veins: 230 },
  gold: { name: 'Gold', price: 55, color: 0xffd23e, hp: 6, depth: [18, 33], veins: 210 },
  titanium: { name: 'Titanium', price: 120, color: 0x63e0d0, hp: 9, depth: [29, 45], veins: 190 },
  crystal: { name: 'Star crystal', price: 260, color: 0xff6fd0, hp: 12, depth: [37, 54], veins: 160 },
};

export const TOOLS = [
  { id: 'shovel', name: 'Bent Shovel', price: 0, power: 1, radius: 0.95, rate: 0.4, dmg: 1, desc: 'Digs dirt. Bends if you look at stone.' },
  { id: 'pick', name: 'Proper Pickaxe', price: 90, power: 2, radius: 1.05, rate: 0.35, dmg: 1.6, desc: 'Digs stone, so you can reach iron.' },
  { id: 'drill', name: 'Power Drill', price: 800, power: 3, radius: 1.25, rate: 0.2, dmg: 2, desc: 'Digs hardrock, where the gold is.' },
  { id: 'laser', name: 'Laser Digger', price: 3500, power: 4, radius: 1.7, rate: 0.14, dmg: 3, desc: 'Melts glowcore for titanium and star crystals.' },
];
export const BAGS = [
  { name: 'Lunch Bag', price: 0, size: 15, desc: 'Holds 15 items.' },
  { name: 'Hiking Pack', price: 120, size: 35, desc: 'Holds 35 items.' },
  { name: 'Mining Crate', price: 900, size: 80, desc: 'Holds 80 items.' },
  { name: 'Pocket Warehouse', price: 4500, size: 180, desc: 'Holds 180 items. Nobody knows how.' },
];
export const JETS = [
  { name: 'No jetpack', price: 0, fuel: 0 },
  { name: 'Soda Jetpack', price: 300, fuel: 1.6, desc: 'Hold {jump} in the air for a fizzy boost out of holes.' },
  { name: 'Turbo Jetpack', price: 2400, fuel: 5, desc: 'Fly straight out of the deepest shaft.' },
];
export const LAMPS = [
  { name: 'Pocket Torch', price: 0, power: 4.2, range: 13 },
  { name: 'Miner Headlamp', price: 70, power: 7.5, range: 28, desc: 'Lights up tunnels properly.' },
];
export const SCANNERS = [
  { name: 'Good eyes', price: 0, range: 7 },
  { name: 'Ore Sniffer', price: 180, range: 17, desc: 'Ore glints through the ground from 17 m away.' },
];
export const GEAR = { tool: TOOLS, bag: BAGS, jet: JETS, lamp: LAMPS, scanner: SCANNERS };

// Rocket parts. mass in kg-ish, thrust in newtons-ish, ve is exhaust speed (higher is thriftier).
export const SLOTS = [
  { id: 'nose', name: 'Nose' }, { id: 'body', name: 'Tank' }, { id: 'engine', name: 'Engine' },
  { id: 'fins', name: 'Fins' }, { id: 'boost', name: 'Boosters' },
];
export const PARTS = {
  nose: [
    { name: 'Party Hat', price: 8, mass: 0.1, drag: 0.0012, desc: 'Pointy. Festive.' },
    { name: 'Kitchen Funnel', price: 45, mass: 0.5, drag: 0.0009, desc: 'Cuts the air better than a hat.' },
    { name: 'Traffic Cone', price: 220, mass: 4, drag: 0.0006, desc: 'Borrowed, not stolen.' },
    { name: 'Crew Capsule', price: 900, mass: 22, drag: 0.0004, guide: true, desc: 'Has a window and shows you where to steer.' },
    { name: 'Star Cockpit', price: 3500, mass: 34, drag: 0.00025, guide: true, desc: 'Sleek glass cockpit with cup holders.' },
  ],
  body: [
    { name: 'Plastic Bottle', price: 10, mass: 0.4, fuel: 1.5, pad: 1, desc: 'Two litres of pure ambition.' },
    { name: 'Giant Soup Can', price: 70, mass: 2.4, fuel: 7, pad: 1, desc: 'Tomato. Mostly rinsed out.' },
    { name: 'Oil Drum Stack', price: 350, mass: 17, fuel: 62, pad: 2, desc: 'Three drums and a lot of tape.' },
    { name: 'Steel Tank', price: 1500, mass: 70, fuel: 380, pad: 3, desc: 'A real fuel tank with real rivets.' },
    { name: 'Titanium Hull', price: 5500, mass: 110, fuel: 900, pad: 3, desc: 'Light, strong and very shiny.' },
  ],
  engine: [
    { name: 'Bike Pump', price: 12, mass: 0.3, thrust: 75, ve: 66, flame: 0, desc: 'Water goes down, bottle goes up.' },
    { name: 'Firework Bundle', price: 90, mass: 1.2, thrust: 300, ve: 145, flame: 1, desc: 'Do not hold in hand.' },
    { name: 'Kerosene Burner', price: 450, mass: 9, thrust: 2300, ve: 190, flame: 1, desc: 'Came off an old boiler.' },
    { name: 'Bell Rocket Engine', price: 1900, mass: 45, thrust: 11500, ve: 222, flame: 2, desc: 'An actual rocket engine at last.' },
    { name: 'Triple Jet Engine', price: 7000, mass: 80, thrust: 30000, ve: 370, flame: 3, desc: 'Three jets. Reaches orbit.' },
  ],
  fins: [
    { name: 'Cardboard Fins', price: 6, mass: 0.1, stab: 0.5, desc: 'Wobbly, but it tries.' },
    { name: 'Ruler Fins', price: 35, mass: 0.4, stab: 0.66, desc: 'Measured for straight flight.' },
    { name: 'Road Sign Fins', price: 160, mass: 4, stab: 0.8, desc: 'Give way to nobody.' },
    { name: 'Steel Fins', price: 700, mass: 16, stab: 0.92, desc: 'Welded on properly.' },
    { name: 'Swept Wings', price: 2500, mass: 24, stab: 1, desc: 'Rock steady at any speed.' },
  ],
  boost: [
    null, null,
    { name: 'Extinguisher Pair', price: 300, mass: 8, fuel: 22, thrust: 1300, ve: 150, desc: 'Two fire extinguishers, both angry.' },
    { name: 'Solid Boosters', price: 1200, mass: 40, fuel: 170, thrust: 8500, ve: 170, desc: 'Burn hard, then drop off.' },
    { name: 'Jet Boosters', price: 4500, mass: 50, fuel: 380, thrust: 19000, ve: 300, desc: 'Two strap-on jets.' },
  ],
};
export const TIER_NAMES = ['Junk', 'Kitchen', 'Scrapyard', 'Steel', 'Star-class'];

export const PADS = [
  { name: 'Empty launch site', price: 0 },
  { name: 'Pallet Pad', price: 30, desc: 'Launches bottle and can rockets.' },
  { name: 'Concrete Pad', price: 600, desc: 'Strong enough for the Oil Drum Stack.' },
  { name: 'Launch Tower', price: 4500, desc: 'Handles steel and titanium rockets.' },
];
export const AUTOPILOT = { name: 'Autopilot', price: 1200, desc: 'Press {auto} in flight and it steers for you, even to orbit.' };

export const MILESTONES = [
  [50, 25], [100, 60], [250, 150], [500, 300], [1000, 600], [2000, 1200], [3500, 2000], [5000, 5000], [8000, 7000],
];
export const ORBIT_REWARD = 20000;

// Goals shown in the top left, in order. `at` is where the world marker points.
export const GOALS = [
  { id: 'dig', title: 'Dig up some ore', tip: 'Follow the marker to a lump of ore. Aim at it and hold {dig}.', at: 'ore', done: s => s.stats.mined >= 6, prog: s => [Math.min(6, s.stats.mined), 6] },
  { id: 'sell', title: 'Sell it to Rusty', tip: 'Walk to the Forge and press {use}. Rusty pays cash for everything in your bag.', at: 'forge', done: s => s.stats.sold > 0 },
  { id: 'pad', title: 'Build a launch pad', tip: 'Save up $30, walk to the launch site and hold {build} to hammer it together.', at: 'pad', done: s => s.pad >= 1, cash: 30 },
  { id: 'parts', title: 'Buy a bottle rocket', tip: 'The Rocket Shop sells a nose, tank, engine and fins. You need one of each, $36 in total.', at: 'shop', done: s => ['nose', 'body', 'engine', 'fins'].every(k => s.fit[k] >= 0), cash: 36 },
  { id: 'launch', title: 'Launch it!', tip: 'Go to the launch pad, press {use}, then hit Launch.', at: 'pad', done: s => s.stats.launches > 0 },
  { id: 'pick', title: 'Buy the Proper Pickaxe', tip: 'Stone is too hard for a shovel. The Forge sells a pickaxe for $90 on its Gear tab.', at: 'forge', done: s => s.gear.tool >= 1, cash: 90 },
  { id: 'h100', title: 'Fly above 100 m', tip: 'Keep the bottle pointing up with {tilt} while it fizzes.', at: 'pad', done: s => s.best >= 100, prog: s => [Math.floor(Math.min(100, s.best)), 100, 'm'] },
  { id: 'bag', title: 'Get a bigger bag', tip: 'More room means fewer trips. The Hiking Pack is $120 at the Forge.', at: 'forge', done: s => s.gear.bag >= 1, cash: 120 },
  { id: 'iron', title: 'Find iron under the dirt', tip: 'Dig down past 7 m with your pickaxe. Pale silver glints are iron.', at: 'iron', done: s => (s.stats.by.iron || 0) >= 5, prog: s => [Math.min(5, s.stats.by.iron || 0), 5] },
  { id: 'can', title: 'Build a soup can rocket', tip: 'Fit a Kitchen tank and engine at the Rocket Shop.', at: 'shop', done: s => s.fit.body >= 1 && s.fit.engine >= 1, cash: 160 },
  { id: 'h500', title: 'Fly above 500 m', tip: 'Kitchen parts in every slot will get you there.', at: 'pad', done: s => s.best >= 500, prog: s => [Math.floor(Math.min(500, s.best)), 500, 'm'] },
  { id: 'drill', title: 'Buy the Power Drill', tip: 'Gold hides in purple hardrock, 18 m down. Only the drill can cut it.', at: 'forge', done: s => s.gear.tool >= 2, cash: 800 },
  { id: 'pad2', title: 'Upgrade to a Concrete Pad', tip: 'Oil drums are heavy. Hold {build} at the launch site to upgrade.', at: 'pad', done: s => s.pad >= 2, cash: 600 },
  { id: 'h2000', title: 'Fly above 2,000 m', tip: 'Scrapyard parts plus boosters will do it. Press {drop} to drop empty boosters.', at: 'pad', done: s => s.best >= 2000, prog: s => [Math.floor(Math.min(2000, s.best)), 2000, 'm'] },
  { id: 'pad3', title: 'Build the Launch Tower', tip: 'Proper metal rockets need a proper tower. Hold {build} at the launch site. It costs $4,500.', at: 'pad', done: s => s.pad >= 3, cash: 4500 },
  { id: 'space', title: 'Reach space', tip: 'Space starts at 5,000 m. A full Steel rocket can touch it.', at: 'pad', done: s => s.best >= 5000, prog: s => [Math.floor(Math.min(5000, s.best)), 5000, 'm'] },
  { id: 'laser', title: 'Buy the Laser Digger', tip: 'It melts glowcore, where titanium and star crystals grow.', at: 'forge', done: s => s.gear.tool >= 3, cash: 3500 },
  { id: 'orbit', title: 'Get into orbit', tip: 'Star-class parts, then follow the yellow star on the steering dial, or buy the Autopilot.', at: 'pad', done: s => s.orbits > 0 },
];
