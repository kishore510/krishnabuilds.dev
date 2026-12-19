// The clue bank: eight quarters of the town, each a theme with its own words
// and clues, all written for this game. One line per word: the answer (3-9
// capital letters) and its clue. Clues are for a family: plain, a picture,
// or a gap to fill (___). Answers avoid words spelt differently in British
// and American English. Every word can turn up as a street or, when it is
// not on the grid, as a neighbourhood's landmark (the circled letters).
const Q = (lines) => lines.trim().split('\n').map((l) => {
  const m = /^\s*([A-Z]{3,9})\s+(.+?)\s*$/.exec(l);
  if (!m) throw new Error('bank: bad line ' + l);
  return { w: m[1], clue: m[2] };
});

export const BANK = {
  harbour: Q(`
SHIP Big boat that crosses oceans
BOAT It floats and carries you over water
SAIL Cloth that catches the wind
ANCHOR Heavy hook that keeps a ship still ⚓
WAVE Water rolling in to the shore 🌊
TIDE The sea coming in and going out again
CRAB Sideways walker with claws 🦀
GULL Noisy seabird that pinches chips
SHELL A clam or a snail lives in one 🐚
SAND Beach stuff that gets in your shoes
OAR Paddle for rowing
ROPE Sailors tie knots in it
NET Pulled through the water to catch fish
FISH It swims and breathes through gills 🐟
WHALE The biggest animal in the sea 🐋
OCTOPUS Eight arms and three hearts 🐙
CORAL Colourful builder of reefs 🪸
PIER Walkway on stilts out over the sea
DOCK Where ships tie up to load
CAPTAIN The one in charge of a ship
MAST Tall pole that holds up the sails
DECK The floor of a ship
CARGO Goods carried by a ship
FERRY Boat that carries people across and back
BUOY Floating marker bobbing in the water
ISLAND Land with water all around it 🏝️
SEAL Whiskery swimmer that barks 🦭
SALT It makes the sea taste the way it does
STORM Wind, rain and huge waves ⛈️
COMPASS Its needle points north 🧭
MAP It shows the way to the treasure 🗺️
PIRATE Sea robber under a skull-and-bones flag 🏴‍☠️
TREASURE Gold coins in a buried chest
SAILOR Person who works on a ship
KEEL The backbone along the bottom of a boat
FLAG It flies from the top of the mast
SHORE Where the land meets the sea
LOBSTER Big shellfish that turns red when cooked 🦞
JELLYFISH Wobbly see-through swimmer that can sting
DOLPHIN Clever leaping sea mammal that clicks 🐬
STARFISH Sea creature with five arms
PEBBLE Small smooth stone on a beach
BEACH Sandy place by the sea 🏖️
OCEAN The Pacific is the biggest one
SUBMARINE Ship that travels under the water
`),
  market: Q(`
APPLE Fruit that keeps the doctor away 🍎
BREAD The baker's loaf 🍞
CHEESE Made from milk, and mice love it 🧀
HONEY Bees make it 🍯
MANGO Juicy tropical fruit with a big stone 🥭
LEMON Sour yellow fruit 🍋
GRAPE It grows in bunches on a vine 🍇
PEAR Fruit shaped like a bell 🍐
PLUM Purple fruit with a stone
BANANA Yellow fruit you peel 🍌
CARROT Orange root, a rabbit's favourite 🥕
ONION It makes you cry when you chop it 🧅
GARLIC Strong-smelling bulb used in cooking 🧄
POTATO Chips, mash and roasties all start as one 🥔
TOMATO Red fruit cooked like a vegetable 🍅
RICE Little grains, boiled or fried 🍚
SOUP You eat it from a bowl with a spoon 🍲
PIZZA Round flat bread with toppings 🍕
PASTA Spaghetti and macaroni are kinds of it 🍝
BUTTER Yellow spread made from cream 🧈
EGG A hen lays one 🥚
MILK White drink from a cow 🥛
SUGAR Sweet white crystals
CAKE Birthday treat with candles 🎂
BISCUIT Crunchy treat to dunk in tea
PIE Pastry with a filling, baked in a dish 🥧
JAM Fruit spread on toast
TEA Hot drink brewed from leaves 🍵
COFFEE Morning drink made from roasted beans ☕
STALL A trader's table under a little roof
COIN Round metal money 🪙
PRICE What something costs
BASKET You carry the shopping in it 🧺
SCALES They weigh the fruit ⚖️
CHERRY Small red fruit on a stalk 🍒
PEACH Soft fuzzy fruit 🍑
MELON Water___, a juicy summer fruit 🍉
CORN Yellow kernels on a cob 🌽
BEAN Baked ___s on toast
OLIVE Small green or black fruit pressed for oil 🫒
SPICE Cinnamon or cumin, for example
NOODLE Long thin strand, best slurped 🍜
CURRY Spicy sauce, often served with rice 🍛
BAKER Person who makes the bread
PANCAKE Flat, round and flipped in a pan 🥞
SANDWICH Filling between two slices of bread 🥪
`),
  park: Q(`
TREE An oak or a pine 🌳
LEAF It falls from a tree in autumn 🍂
ACORN An oak tree's nut
SQUIRREL Bushy-tailed collector of nuts 🐿️
DUCK It quacks on the pond 🦆
POND Small lake in the park
SWAN White bird with a long neck 🦢
FROG Green jumper that croaks 🐸
BENCH Seat in the park
GRASS Green blades you sit on
FLOWER A rose or a daisy 🌸
DAISY Little white flower with a yellow middle 🌼
ROSE Red flower with thorns 🌹
TULIP Cup-shaped spring flower 🌷
BEE Buzzing honey-maker 🐝
ANT Tiny insect that lives in a colony 🐜
BUTTERFLY Colourful wings; it used to be a caterpillar 🦋
OWL Night bird that hoots 🦉
ROBIN Little bird with a red chest
NEST A bird's home of twigs 🪺
WORM Wriggler in the soil 🪱
SNAIL Slow, and carries its house 🐌
HEDGEHOG Spiky visitor at night 🦔
FOX Sly animal with a bushy orange tail 🦊
DEER Animal with antlers 🦌
RABBIT Long-eared hopper 🐇
KITE You fly it on a windy day 🪁
SWING Push me higher in the playground
SLIDE Climb up, then whoosh down
PICNIC Lunch on a blanket on the grass
PATH Walkway through the park
GATE You open it to go in
FOUNTAIN Water leaping up in the square ⛲
MUSHROOM A toadstool's cousin 🍄
BRANCH Arm of a tree
ROOT The part of a plant underground
SEED A plant starts from one 🌱
HEDGE A row of bushes
FERN Leafy green plant with fronds 🌿
BADGER Black-and-white digger that comes out at night 🦡
MOLE Digs tunnels and leaves hills of earth
BLOSSOM Spring flowers on a tree
PUDDLE Splash in it after the rain
DOG It barks and fetches sticks 🐕
BALL Kick it or throw it ⚽
`),
  station: Q(`
TRAIN It runs on rails 🚂
TRACK What a train runs along
TICKET Show it to the guard 🎫
PLATFORM Where you wait for the train
CLOCK It tells the time 🕰️
BUS Big road vehicle with lots of seats 🚌
TAXI Car you pay to ride in 🚕
TRAM Train that runs along the street 🚋
BIKE Two wheels and pedals 🚲
CAR Drive it on the road 🚗
ROAD Cars drive along it
BRIDGE It crosses a river 🌉
TUNNEL Way through a hill
SUITCASE Bag you pack for a trip 🧳
JOURNEY A trip from one place to another
DRIVER Person at the wheel
PILOT Person who flies a plane
PLANE It flies on wings ✈️
WHEEL A car rolls on four of them
ENGINE The part that makes it go
WHISTLE The guard blows it before the train leaves
SIGNAL Light by the line that says stop or go 🚦
TRAFFIC Lots of cars on the road
PASSPORT You need it to visit another country 🛂
VAN Small vehicle for deliveries 🚐
TRUCK Big vehicle that carries loads 🚚
SCOOTER Push it along with one foot 🛴
ARRIVE Get there
DEPART Leave, as a train does
CARRIAGE One coach of a train
SEAT Sit on it
QUEUE A line of people waiting their turn
FARE The price of a ride
ROUTE The way you go
STOP Bus ___
SPEED How fast you go
HORN Beep it to warn others 📯
BRAKE Press it to slow down
LUGGAGE Bags and cases on a trip
GUARD Railway worker with a whistle and a flag
MAP Unfold it to find your way 🗺️
HELMET Hard hat for riding a bike
GATE The train leaves from ___ seven
TRIP A journey there and back
`),
  theatre: Q(`
DRUM Bang it with sticks 🥁
PIANO Black and white keys 🎹
GUITAR Six strings to strum 🎸
VIOLIN Played with a bow, tucked under the chin 🎻
FLUTE Silver pipe you blow across
TRUMPET Brass horn with three valves 🎺
SONG Words set to music 🎶
DANCE Move your feet to the music 💃
STAGE Where the actors perform
CURTAIN It goes up when the show begins
ACTOR Person who plays a part
CLOWN Red nose and big floppy shoes 🤡
MAGIC Tricks with a wand 🪄
PUPPET Doll worked by strings or a hand
MASK It covers your face 🎭
CHOIR A group of singers
BAND A group that plays music together
NOTE A single sound in music 🎵
RHYTHM The beat of the music
PAINT Colour you put on with a brush 🎨
BRUSH A painter's tool
CRAYON Wax stick for colouring 🖍️
STORY Once upon a time…
POEM Verse that often rhymes
KING Ruler who wears a crown 👑
QUEEN She wears a crown too
DRAGON Fire-breathing beast of legend 🐉
GIANT Jack climbed a beanstalk to meet one
WIZARD Spell-caster in a pointy hat 🧙
CASTLE A fairy-tale king lives in it 🏰
FAIRY Tiny sprite with wings 🧚
HERO The brave one in the story
ENCORE Once more! (shouted at the end of a show)
SPOTLIGHT Beam on the star of the show
COSTUME Clothes for playing a part
BALLET Dance on tiptoe 🩰
OPERA A play where everyone sings
HARP Big stringed instrument you pluck
CELLO Big violin played sitting down
TUBA The biggest brass instrument
SCRIPT An actor's lines on paper
PLAY A show on a stage
JOKE It makes you laugh 😂
TICKET Buy one to see the show 🎟️
`),
  workshop: Q(`
HAMMER It bangs in nails 🔨
NAIL Hammer it into the wood
SAW Toothed blade for cutting wood 🪚
DRILL It makes holes, round and round
SCREW Spiral metal pin you twist into wood 🔩
WOOD Timber from trees 🪵
BRICK Builders stack it with mortar 🧱
GLUE Sticky stuff that holds things together
TAPE Sticky strip on a roll
RULER It measures in centimetres 📏
PENCIL Write or draw with it ✏️
LADDER Climb it to reach high places 🪜
BUCKET Pail for carrying water 🪣
SPADE Tool for digging
SPANNER Tool for turning nuts 🔧
ROBOT Machine that moves on its own 🤖
MAGNET It pulls iron towards it 🧲
SPRING Coil that bounces back
GEAR Toothed wheel in a machine ⚙️
BOLT Thick screw with a nut on the end
PLANK Long flat piece of wood
CHISEL Sharp tool for carving wood
APRON Wear it to keep your clothes clean
GLOVE It protects your hand 🧤
STOOL Seat with no back
CRANE Tall machine that lifts heavy loads 🏗️
WIRE Thin metal thread that carries electricity
BATTERY It powers a torch 🔋
LAMP Light on a desk
SWITCH Flick it to turn on the light
KNOT Tie one in a rope 🪢
METAL Iron or copper
STEEL Strong metal made from iron
SCISSORS Two blades for cutting paper ✂️
NEEDLE Sewing tool with an eye 🪡
THREAD Pull it through the needle 🧵
BUTTON It fastens your coat
CLAY Soft earth for making pots
POTTER Person who makes pots on a wheel
BLUEPRINT Plan for building something
TOOLBOX Where the tools live 🧰
FIX Mend
BENCH Work___, a sturdy table for making things
SANDPAPER Rough sheet for smoothing wood
`),
  school: Q(`
BOOK You read it 📖
DESK Table for schoolwork
CHALK It writes on a blackboard
PEN It writes in ink 🖊️
LESSON A class with a teacher
TEACHER The person who runs the class
CLASS Your group at school
LUNCH The midday meal
BELL It rings at the end of break 🔔
ATLAS A book of maps
GLOBE Ball-shaped map of the world 🌍
SCIENCE Experiments in the lab 🔬
NUMBER Seven is one
SEVEN Three plus four
TEN Fingers on two hands
DOZEN Twelve
HUNDRED Ten times ten 💯
TRIANGLE Shape with three sides 🔺
SQUARE Shape with four equal sides
CIRCLE A round shape ⭕
CUBE The shape of a dice 🎲
PLUS The sign for adding ➕
EQUAL The same in amount
ALPHABET A to Z
LETTER A, B or C
WORD Every answer in this puzzle is one
SPELL Say a word letter by letter
QUIZ A set of questions
TEST An exam
ANSWER The reply to a question
ATOM Tiny building block of everything
HISTORY The story of the past
PAPER You write on a sheet of it 📄
FRIEND Someone you like to play with
LIBRARY Room full of books to borrow 📚
STUDENT A learner
HOMEWORK Work you take home from school
DIARY A notebook for every day
LENS Glass in a pair of glasses 🔍
SUM The answer to an addition
GRAPH A chart of bars or lines 📊
FACT Something that is true
IDEA A thought that pops into your head 💡
MAGNET It sticks to the fridge door 🧲
PAINT Brush it on a picture 🎨
`),
  hill: Q(`
STAR It twinkles at night ⭐
MOON It circles the Earth 🌙
SUN Our nearest star ☀️
PLANET Mars is one 🪐
ROCKET It blasts off into space 🚀
COMET Icy visitor with a glowing tail ☄️
ORBIT A path round a planet or a star
ALIEN Visitor from another world 👽
GALAXY Billions of stars, like the Milky Way
MARS The red planet
VENUS The hottest planet
SATURN Planet with famous rings
EARTH Our home planet 🌏
ASTRONAUT Space traveller 🧑‍🚀
TELESCOPE It makes the stars look closer 🔭
CRATER Hole on the moon made by a falling rock
METEOR A shooting star
SPACE Where the stars are
GRAVITY The force that makes things fall
CLOUD White fluffy shape in the sky ☁️
RAIN Water falling from the clouds 🌧️
SNOW White flakes in winter ❄️
WIND Moving air 🌬️
THUNDER The boom after the lightning
RAINBOW Seven colours after the rain 🌈
FOG Thick cloud down near the ground 🌫️
FROST Icy white coat on the grass
STORM Thunder, lightning and rain ⛈️
HAIL Balls of ice falling from the sky
SUNSET When the sun goes down 🌅
DAWN Sunrise, early in the morning
NIGHT The dark time
SKY Blue above us by day
ICE Frozen water 🧊
DOME The round roof of an observatory
NEBULA Cloud of dust and gas where stars are born
JUPITER The biggest planet
ECLIPSE When the moon hides the sun
LIGHTNING Flash in a storm ⚡
BREEZE A gentle wind
SHADOW Dark shape where the light is blocked
WEATHER Sun, rain or snow on the forecast
TORNADO Spinning column of wind 🌪️
STARRY Full of stars, as a clear night is
`),
};
