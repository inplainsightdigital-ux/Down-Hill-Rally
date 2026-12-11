// Every visible word in CHAT BUILT THIS. Change words here, never in the engine.
// House rules for copy: no em dashes, no spaced en dashes; gift names are the game's own, not TikTok's catalogue.
window.COPY = {
  meta: {
    title: "CHAT BUILT THIS | theARlab prototype",
    description: "Chat builds a cart out of junk, one part at a time. The streamer rides it downhill. A playable TikTok LIVE game prototype by theARlab."
  },

  chrome: {
    brand: "theARlab",
    tag: "Playable prototype",
    play: "Play",
    open: "Open",
    close: "Close",
    sound_on: "Sound on",
    sound_off: "Sound off",
    fullscreen: "Full screen",
    restart: "Restart",
    loading: "Building the hill",
    legal: "Confidential concept presentation by theARLab for TikTok LIVE. Not an official TikTok LIVE website or service. Visuals, video, voices and music may be AI-generated or placeholders, for illustration only. Handles in chat are invented."
  },

  // The game that is built and playable.
  cbt: {
    id: "chat-built-this",
    title: "CHAT BUILT THIS",
    line: "Chat builds a cart out of junk, one part at a time. The streamer rides it downhill.",
    how_title: "How it plays",
    how: [
      "Chat votes on five parts of the cart. Three choices each, five seconds a vote.",
      "No clear winner? The game picks one of the three at random.",
      "The pilot climbs in. Three, two, one.",
      "The streamer steers down a hill that is new every run. Gifts from chat change the hill on the way."
    ],
    hands_off: "Leave it alone and it plays itself.",
    controls_title: "Steer it",
    controls_keys: [
      ["Left / Right", "Steer"],
      ["Space", "Boost"],
      ["R", "Back on the wheels"]
    ],
    controls_touch: [
      ["Hold left or right", "Steer"],
      ["BOOST", "Boost"]
    ],
    as_chat_title: "Be chat",
    as_chat_line: "Vote and send gifts as if you were watching the stream.",

    // The start screen and the two sides. Short: the screen is icons, not paragraphs.
    modes: {
      title: "Pick a side",
      streamer: { name: "Be the streamer", line: "Chat builds it. You ride it." },
      chat: { name: "Be chat", line: "You build it. The streamer rides it." },
      demo: { name: "Watch the demo", line: "Nobody touches anything." },
      switch: "Switch side",
      demo_tag: "DEMO",
      you_tag: "YOU"
    },
    play: {
      tap_vote: "Tap to vote",
      your_vote: "Your vote",
      you_ride: "You ride",
      get_ready: "Hands on the keys",
      get_ready_touch: "Thumbs on the screen",
      again: "Ride again",
      rebuild: "Build a new one"
    },

    live: {
      host: "@yourstreamer",
      host_name: "Your Streamer",
      live: "LIVE",
      follow: "Follow",
      pinned: "Type 1, 2 or 3 to build the cart.",
      comment_hint: "Add comment..."
    },

    build: {
      round: "Part",
      of: "of",
      vote_hint: "Type 1, 2 or 3",
      vote_you: "Vote as chat",
      stamp_chat: "CHAT SAYS",
      stamp_random: "PICKED AT RANDOM",
      no_winner: "No clear winner",
      the_game_picks: "The game picks",
      todays_ride: "Today's ride",
      ride_join: ["on", "pushed by", "driven by"]
    },

    rounds: [
      {
        id: "ride", label: "THE RIDE", q: "What are we riding?",
        options: [
          { id: "tub", name: "A Bathtub", short: "A BATHTUB", note: "Heavy. Slides like soap." },
          { id: "trolley", name: "A Shopping Trolley", short: "A TROLLEY", note: "Light and fast. Pulls to the left." },
          { id: "sofa", name: "Grandma's Sofa", short: "GRANDMA'S SOFA", note: "Wide, slow, very comfy." }
        ]
      },
      {
        id: "wheels", label: "THE WHEELS", q: "What does it roll on?",
        options: [
          { id: "melons", name: "Four Watermelons", short: "WATERMELONS", note: "Grip like glue. Burst on big hits." },
          { id: "casters", name: "Office Chair Wheels", short: "OFFICE CHAIR WHEELS", note: "Spin any way they like." },
          { id: "tractor", name: "Tractor Tyres", short: "TRACTOR TYRES", note: "Huge. Bouncy. Too much." }
        ]
      },
      {
        id: "push", label: "THE PUSH", q: "What pushes it?",
        options: [
          { id: "blower", name: "A Leaf Blower", short: "A LEAF BLOWER", note: "A small push that never stops." },
          { id: "extinguisher", name: "A Fire Extinguisher", short: "A FIRE EXTINGUISHER", note: "Big bursts. A lot of fog." },
          { id: "sodas", name: "200 Shaken Sodas", short: "200 SHAKEN SODAS", note: "One push. One very big push." }
        ]
      },
      {
        id: "top", label: "THE TOP", q: "What goes on top?",
        options: [
          { id: "umbrella", name: "A Patio Umbrella", short: "AN UMBRELLA", note: "Floats off every jump." },
          { id: "cone", name: "A Traffic Cone Spoiler", short: "A CONE SPOILER", note: "Holds it on the road." },
          { id: "mattress", name: "A Mattress", short: "A MATTRESS", note: "Bounces off everything." }
        ]
      },
      {
        id: "pilot", label: "THE PILOT", q: "Who is driving?",
        options: [
          { id: "pigeon", name: "A Pigeon in a Tracksuit", short: "A PIGEON", note: "Has never driven. Will not admit it." },
          { id: "sheep", name: "A Very Calm Sheep", short: "A VERY CALM SHEEP", note: "Nothing surprises her." },
          { id: "hotdog", name: "Hot Dog Guy", short: "HOT DOG GUY", note: "Came from a birthday party. Still in the suit." }
        ]
      }
    ],

    boarding: {
      getting_in: "is getting in",
      lines: { pigeon: "Coo.", sheep: "Baa.", hotdog: "I am not insured for this." }
    },

    countdown: ["3", "2", "1", "SEND IT"],

    stages: [
      { id: "suburb", name: "Cul-de-Sac Hill" },
      { id: "farm", name: "Farm Lane" },
      { id: "pier", name: "The Pier" }
    ],

    hud: {
      time: "TIME",
      checkpoint: "CHECKPOINT",
      bonus: "+5s",
      boost: "BOOST",
      airtime: "AIR",
      flips: "FLIPS",
      crashes: "CRASHES",
      autopilot: "AUTOPILOT"
    },

    moments: {
      ejected: "OUT OF THE CART",
      back_in: "BACK IN",
      big_air: "BIG AIR",
      flip: "FLIP",
      fence: "THAT WAS A FENCE",
      melon_down: "WATERMELON DOWN",
      near_miss: "TOO CLOSE",
      cow_hit: "SORRY, COW"
    },

    gifts_title: "LIVE gifts in this game",
    gifts_send: "Send a gift as chat",
    gift_sent: "sent",
    gifts: [
      { id: "rose", name: "Rose", does: "One more boost" },
      { id: "doughnut", name: "Doughnut", does: "A ramp appears ahead" },
      { id: "galaxy", name: "Galaxy", does: "Moon gravity for five seconds" },
      { id: "cow", name: "Cow Drop", does: "A cow falls onto the road" },
      { id: "gulls", name: "Seagulls", does: "A flock crosses the road" }
    ],

    finish: {
      title: "FINISHED",
      sea: "IN THE SEA",
      labels: {
        time: "Time",
        airtime: "Airtime",
        flips: "Flips",
        crashes: "Crashes",
        splash: "Splash distance",
        verdict: "Chat's verdict"
      },
      verdicts: ["Chat is proud.", "Chat is concerned.", "Chat has seen things.", "Chat wants a rematch."],
      again: "Chat, build the next one"
    },

    // The chat that plays when nobody touches anything. Invented handles, no real accounts.
    handles: ["nouf.plays", "k4reem", "lolo_fries", "saeed.exe", "mimi.dxb", "hamoodi99", "yasmeen_vs", "dad_of_3",
      "fatma.ok", "ghost_pigeon", "rami.r", "tala.tt", "bigsis_dana", "omar_kicks", "sheepfan01", "the_real_majid"],
    chat_votes: ["1", "2", "3", "1!!", "2 2 2", "THREE", "ONE", "2 obviously", "3 or I leave", "1 1 1 1", "two", "3!!!"],
    chat_build: [
      "the bathtub. it has to be the bathtub",
      "give the pigeon a licence",
      "who is voting 2 show yourself",
      "this is democracy",
      "the sheep is so calm why",
      "my mum is watching this",
      "chat we are engineers now"
    ],
    chat_race: [
      "HE IS NOT STEERING",
      "that was a fence",
      "send the cow",
      "SEND THE COW",
      "again again again",
      "chat we did this",
      "the watermelon...",
      "BIG AIR",
      "is the pilot ok",
      "she did not even blink",
      "this is the best stream on the app",
      "left LEFT LEFT"
    ]
  }

};
