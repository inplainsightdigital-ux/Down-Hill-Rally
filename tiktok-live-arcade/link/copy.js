// Every visible word on the LIVE Arcade link. Change words here, never in app.js or index.html.
// House rules: no em dashes, no spaced en dashes, no slide numbers. Game words come from each game's own copy and design document.
window.COPY = {
  meta: {
    title: "The LIVE Arcade | theARlab x TikTok LIVE",
    description: "Three games for TikTok LIVE by theARlab: Area 51 Jailbreak, Chat Built This, and one more on the way. Two are playable here."
  },

  ui: {
    brand: "theARlab",
    x: "x",
    partner: "TikTok LIVE",
    live: "LIVE",
    watching: "watching",
    next: "Next up",
    back_to_start: "Back to the start",
    like: "Send a like",
    sent: "sent",
    send: "Send",
    hint: "Scroll, swipe or use the arrow keys",
    close: "Close",
    open: "Open",
    copy_link: "Copy link",
    copied: "Copied",
    download: "Download",
    password: "Password",
    loading: "Loading the game",
    legal: "Confidential concept presentation by theARLab for TikTok LIVE. Not an official TikTok LIVE website or service. Visuals, video, voices and music may be AI-generated or placeholders, for illustration only. Handles in chat are invented."
  },

  // Names for the progress rail and the "Next up" button, one per beat, in order.
  beats: {
    intro: "Welcome",
    lobby: "The lineup",
    a51: "Area 51 Jailbreak",
    "a51-film": "The intro film",
    "a51-story": "The story",
    "a51-how": "How it plays",
    "a51-cast": "The escapees",
    "a51-towers": "The towers",
    "a51-shop": "The shop and the gifts",
    "a51-play": "Play Area 51 Jailbreak",
    cbt: "Chat Built This",
    "cbt-how": "How it plays",
    "cbt-ride": "The ride",
    "cbt-gifts": "The gifts",
    "cbt-play": "Play Chat Built This",
    soon: "Game three",
    links: "Test links",
    close: "The end"
  },

  chapters: { intro: "Start", a51: "Game 01", cbt: "Game 02", soon: "Game 03", end: "Links" },

  intro: {
    kicker: "theARlab x TikTok LIVE",
    title: "The LIVE Arcade",
    line: "Games built for TikTok LIVE, where every comment, vote and gift moves the game. Two are ready to play. One is on the way."
  },

  lobby: {
    kicker: "The lineup",
    title: "Three games. Pick one.",
    playable: "Playable",
    soon_tag: "In the lab",
    cards: [
      { id: "a51", title: "AREA 51 JAILBREAK", line: "The streamer guards the last ice cream shop on Earth. Every comment sends an escapee at it.", chips: ["Landscape 16:9", "Tower defence", "5 waves and a boss"] },
      { id: "cbt", title: "CHAT BUILT THIS", line: "Chat builds a cart out of junk. The streamer rides it downhill.", chips: ["Vertical 9:16", "Chat votes", "Gifts change the hill"] },
      { id: "soon", title: "COMING SOON?", line: "Game three is being built. Chat hears first.", chips: ["No name yet"] }
    ]
  },

  cbt: {
    kicker: "Game 02 · Playable now",
    title: "CHAT BUILT THIS",
    line: "Chat builds a cart out of junk, one part at a time. The streamer rides it downhill.",
    sides_title: "Pick a side",
    modes: [
      { id: "streamer", name: "Be the streamer", line: "Chat builds it. You ride it." },
      { id: "chat", name: "Be chat", line: "You build it. The streamer rides it." },
      { id: "demo", name: "Watch the demo", line: "Nobody touches anything." }
    ],

    how_kicker: "How it plays",
    how_title: "Chat builds it. The streamer rides it.",
    how: [
      "Chat votes on five parts of the cart. Three choices each, five seconds a vote.",
      "No clear winner? The game picks one of the three at random.",
      "The pilot climbs in. Three, two, one.",
      "The streamer steers down a hill that is new every run. Gifts from chat change the hill on the way."
    ],
    hands_off: "Leave it alone and it plays itself.",
    board: { part: "Part", of: "of", chat_says: "CHAT SAYS", random: "PICKED AT RANDOM", todays_ride: "Today's ride", votes: "votes" },
    ride_join: ["on", "pushed by", "with", "driven by"],
    rounds: [
      { label: "THE RIDE", q: "What are we riding?", options: [["🛁", "A Bathtub"], ["🛒", "A Shopping Trolley"], ["🛋️", "Grandma's Sofa"]] },
      { label: "THE WHEELS", q: "What does it roll on?", options: [["🍉", "Four Watermelons"], ["🪑", "Office Chair Wheels"], ["🚜", "Tractor Tyres"]] },
      { label: "THE PUSH", q: "What pushes it?", options: [["🍃", "A Leaf Blower"], ["🧯", "A Fire Extinguisher"], ["🥤", "200 Shaken Sodas"]] },
      { label: "THE TOP", q: "What goes on top?", options: [["⛱️", "A Patio Umbrella"], ["🚧", "A Traffic Cone Spoiler"], ["🛏️", "A Mattress"]] },
      { label: "THE PILOT", q: "Who is driving?", options: [["🐦", "A Pigeon in a Tracksuit"], ["🐑", "A Very Calm Sheep"], ["🌭", "Hot Dog Guy"]] }
    ],

    ride_kicker: "The ride",
    ride_title: "A new hill every run.",
    ride_line: "Three hills so far. The streamer steers, boosts and gets back on the wheels. Chat watches it all go wrong.",
    stages: ["Cul-de-Sac Hill", "Farm Lane", "The Pier"],
    moments: ["BIG AIR", "FLIP", "OUT OF THE CART", "THAT WAS A FENCE", "WATERMELON DOWN", "TOO CLOSE", "SORRY, COW", "IN THE SEA"],

    gifts_kicker: "LIVE gifts",
    gifts_title: "Every gift changes the hill.",
    gifts_line: "Gift names are the game's own. Tap one to send it.",
    gifts: [
      { id: "rose", name: "Rose", does: "One more boost" },
      { id: "doughnut", name: "Doughnut", does: "A ramp appears ahead" },
      { id: "galaxy", name: "Galaxy", does: "Moon gravity for five seconds" },
      { id: "cow", name: "Cow Drop", does: "A cow falls onto the road" },
      { id: "gulls", name: "Seagulls", does: "A flock crosses the road" }
    ],

    play_kicker: "Test it",
    play_title: "Play Chat Built This here.",
    play_line: "Pick a side and the game loads in the phone. Leave it alone and it plays itself.",
    load: "Start the game",
    fullscreen: "Open full screen",
    controls_title: "Steer it",
    controls: [["← →", "Steer"], ["Space", "Boost"], ["R", "Back on the wheels"]],
    touch_note: "On a phone: hold left or right to steer, tap BOOST to boost.",
    phone_note: "On a phone the game opens full screen, the way a viewer sees it.",
    file_note: "Opened from a file, the game opens in a new tab."
  },

  a51: {
    kicker: "Game 01 · Playable now",
    title: "AREA 51 JAILBREAK",
    line: "One streamer defends. Chat decides how hard it is.",
    play_cta: "Play it",
    film_cta: "Watch the intro",

    film_kicker: "The intro",
    film_title: "The story in ten seconds.",
    film_play: "Play the intro",
    film_pause: "Pause",
    film_sound: "Sound",
    film_note: "Sound is off until you turn it up.",

    story_kicker: "The story",
    story_title: "UFOs wrecked Earth for its sugar. Now they want the last scoop.",
    story: [
      ["Sugar planet", "Earth eats more sugar than any planet in the galaxy."],
      ["The craving", "From space, Earth smells like dessert. The UFOs can't resist."],
      ["The sugar raid", "UFOs tear through the cities, beaming up every candy shop. San Francisco falls."],
      ["Area 51", "The UFOs rip it open and free every grey, cryptid and agent inside."],
      ["The last scoop", "Everyone heads for the last ice cream shop on Earth. The streamer guards it."]
    ],
    win: "Win: the shop survives 5 waves and the UFOs leave hungry.",
    lose: "Lose: the escapees eat the last scoop on Earth.",
    comic_names: ["The title page", "The sugar raid", "The jailbreak", "The last scoop"],
    comic_hint: "Tap a page to read it",

    how_kicker: "How it plays",
    how_title: "One streamer defends. Chat decides how hard it is.",
    sides: [
      { who: "The streamer", what: "Builds and upgrades", line: "Laser, machine gun and mortar towers on 10 fixed pads around the shop." },
      { who: "Chat attacks", what: "For free", line: "Every comment spawns an escapee wearing the viewer's name. Keywords pick nastier ones." },
      { who: "Chat helps", what: "With gifts", line: "Supplies, faster fire and repairs. Likes drop supply crates." }
    ],
    how_foot: "Attacking costs nothing and is capped at 30 per wave. Helping costs gifts. Both sides shape the run.",
    loop: ["Build", "Vote", "Defend", "Upgrade", "Boss"],
    loop_note: "A level runs 10 to 12 minutes.",
    spawned: "is loose",
    feed: ["let me in", "for the sugar", "coming for that scoop", "I'm the Bigfoot", "chat we ride", "send everyone", "hold the bridge lol", "save one scoop for me"],

    cast_kicker: "The escapees",
    cast_title: "Eleven escapees, from the Tourist Grey to the Mothman.",
    cast_line: "Each one walks out wearing the name of the viewer who sent it.",
    cast: [
      ["tourist", "Tourist Grey"], ["intern", "Probe Intern"], ["saucer", "Conga Saucer"], ["squirrel", "Jetpack Squirrel"],
      ["chupacabra", "Chupacabra"], ["agent", "Agent in Suit"], ["bigfoot", "Bigfoot"], ["cow", "Cow Abductee"],
      ["inflatable", "Inflatable Alien"], ["truck", "Ice-Cream Truck"], ["mothman", "The Mothman"]
    ],
    boss: "Boss · 4,000 HP",

    towers_kicker: "The towers",
    towers_title: "Three towers. Each one changes as it levels up.",
    level: "Level",
    towers: [
      { id: "laser", name: "Laser Lance", line: "Red, orange, cyan: the beam shows the level.", levels: ["Scrap tripod on a soda can", "Armoured mast, orange emitter", "Floating cyan crystal lance"] },
      { id: "gun", name: "Machine Gun", line: "From milkshake mixer to dome sentry.", levels: ["Milkshake-mixer motor behind sandbags", "Twin barrels, steel shield", "Dome sentry, gatling, cyan eye"] },
      { id: "mortar", name: "Mortar", line: "Peppermint shells, then a tram-car battery.", levels: ["Steel tube in a sandbag ring", "Twin tubes behind a pink-striped shield", "Tram car with a big roof tube"] }
    ],

    shop_kicker: "The base",
    shop_title: "The Last Scoop, the last ice cream shop on Earth.",
    states: [
      ["Intact", "Striped awning, giant cone sign, roof turret."],
      ["Damaged", "Below 66%: torn awning, melting drips."],
      ["Critical", "Below 33%: smoke, fire, broken sign."]
    ],
    gifts_title: "Gifts help, or hurt.",
    gifts: [
      ["🌹", "Rose", "+20 supplies"],
      ["🫰", "Finger Heart", "Towers fire 60% faster for 8 seconds"],
      ["🍩", "Doughnut", "+3 shop health"],
      ["🎮", "GG", "Takes a tower offline"],
      ["❤️", "Likes", "Every 300 likes drop a supply crate"]
    ],

    play_kicker: "Test it",
    play_title: "Play Area 51 Jailbreak here.",
    play_line: "Built for a laptop: the streamer plays with the keyboard and mouse. Click inside the game first.",
    load: "Start the game",
    fullscreen: "Open full screen",
    keys_streamer_title: "The streamer",
    keys_streamer: [
      ["Q W E R", "Machine gun, laser lance, mortar, freeze ray. Then click a pad"],
      ["Click a tower", "Select it. U upgrades, X sells"],
      ["Space", "Start a wave"],
      ["P", "Pause"],
      ["N", "Change map, before wave 1"],
      ["Wheel, drag", "Zoom and pan. 0 resets"],
      ["H", "Help"]
    ],
    keys_chat_title: "Test chat from the keyboard",
    keys_chat: [
      ["1 2 3 4", "Rose, Finger Heart, Doughnut, GG"],
      ["C", "A comment"],
      ["L", "Likes. 300 makes a Like Storm"],
      ["9", "Every escapee at once"],
      ["F", "A follow"],
      ["]", "Fast forward"],
      ["T", "Test buttons"]
    ],
    phone_note: "Best on a laptop: it plays with a keyboard. On a phone it opens full screen.",
    file_note: "Opened from a file, the game opens in a new tab."
  },

  soon: {
    kicker: "Game 03",
    title: "Coming soon?",
    line: "The third game is in the lab. No name yet, no screenshots. Chat will hear first.",
    tag: "In the lab"
  },

  links: {
    kicker: "Test links",
    title: "Both games, ready to test.",
    line: "Open runs the game straight away. Copy link gives the plain link, which asks for the password.",
    cbt_modes: "Open as",
    games: [
      { id: "a51", name: "Area 51 Jailbreak", url: "https://demo.thearlab.com/area51-jailbreak/", format: "Landscape 16:9 · laptop, keyboard and mouse" },
      { id: "cbt", name: "Chat Built This", url: "https://demo.thearlab.com/chat-built-this/", format: "Vertical 9:16 · phone or laptop" }
    ],
    pass_value: "ASK-ARLAB"
  },

  close: {
    kicker: "theARlab x TikTok LIVE",
    title: "Chat plays. The streamer survives.",
    line: "Two games to play today, one in the lab. Built by theARlab for TikTok LIVE."
  },

  // The LIVE chat running along the left on some scenes. Invented handles, no real accounts.
  chat: {
    handles: ["nouf.plays", "k4reem", "lolo_fries", "saeed.exe", "mimi.dxb", "hamoodi99", "yasmeen_vs", "dad_of_3", "fatma.ok", "ghost_pigeon", "rami.r", "tala.tt", "bigsis_dana", "omar_kicks", "sheepfan01", "the_real_majid"],
    lines: ["send the cow", "SEND THE COW", "chat we did this", "the bathtub. it has to be the bathtub", "is the pilot ok", "BIG AIR", "build the mortar", "the shop!!", "this is the best stream on the app", "left LEFT LEFT", "I'm the Bigfoot", "again again again", "who is voting 2", "hold the line", "what is game three??"],
    gifts: [["🌹", "Rose"], ["🍩", "Doughnut"], ["🌌", "Galaxy"], ["🐄", "Cow Drop"], ["🫰", "Finger Heart"]]
  },

  downloads: {
    gslides: { app: "Google Slides", file: "TikTok LIVE Arcade (Google Slides) r2.zip", note: "Recommended. Moving version, one zip" },
    pptx: { app: "PowerPoint", file: "TikTok LIVE Arcade (PowerPoint) r2.pptx", note: "The original" },
    pdf: { app: "PDF", file: "TikTok LIVE Arcade (PDF) r2.pdf", note: "To read or print" }
  }
};
