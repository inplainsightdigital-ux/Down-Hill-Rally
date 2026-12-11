# CHAT BUILT THIS

**The idea, plainly.** Chat builds a cart out of junk, one part at a time. The streamer rides it downhill.

**Who it is for.** A TikTok LIVE streamer who needs a game that is funny to watch even when nobody plays well, and a chat
that wants its comments to change what happens on screen.

**Why it works on LIVE (interpretation, to prove in a test stream).** The build is chat's work, the ride is the streamer's.
Every crash is chat's fault and the streamer's problem at once, which is the joke that keeps a LIVE room typing.

## The flow
1. **Build, at the top of the hill.** Five parts, three choices each, five seconds a vote, on a start ramp among the
   houses, hay bales and cardboard fans. Chat types 1, 2 or 3. A clear winner gets the pink stamp CHAT SAYS. No clear winner: the game spins and stamps PICKED AT RANDOM. The part drops onto the cart.
   - The ride: a bathtub, a shopping trolley, grandma's sofa.
   - The wheels: four watermelons, office chair wheels, tractor tyres.
   - The push: a leaf blower, a fire extinguisher, 200 shaken sodas.
   - The top: a patio umbrella, a traffic cone spoiler, a mattress.
   - The pilot (a ragdoll): a pigeon in a tracksuit, a very calm sheep, Hot Dog Guy.
   Every part changes the physics.
2. **The name card.** "A Bathtub on Watermelons, pushed by a Leaf Blower, driven by A Very Calm Sheep."
3. **Boarding.** The pilot waddles over and climbs in, badly. 3, 2, 1, SEND IT.
4. **The run.** One downhill run, new every time: Cul-de-Sac Hill, then Farm Lane, then the Pier, where the day turns to a
   galaxy night and the run ends in a launch into the sea. Checkpoints add time. A crash throws the pilot out as a full
   ragdoll, in slow motion, then puts the cart back at the last checkpoint.
5. **Gifts change the hill.** Rose (a boost), Doughnut (a ramp), Galaxy (moon gravity), Cow Drop, Seagulls.
6. **Results.** Time, airtime, flips, crashes, splash distance, and chat's verdict. "Chat, build the next one."

**Two sides and a demo.** Be the streamer: chat builds the cart and you steer it, no autopilot. Be chat: you vote, send
gifts and react while the streamer rides. Left alone, it plays itself as the demo: chat bots vote, autopilot steers.

## The look
A 1998 console game, made well: low-poly shapes under real photographed textures, wobbling vertices, warped textures,
dithered colour, fog, a low internal resolution scaled up crisp. Mood board in `source-material/moodboard/`. The hub card (`gen/cards/c_chat_built_this.png`) is the look bible: the
game must read as that picture in polygons. Blues, greens, brick and purple; orange only on orange things. The UI is
TikTok's own (black glass, pink and cyan) with icons, avatars and picture tiles, not text.

## Facts, choices, hypotheses
- **Fact:** Jad's spec (ClickUp) asks for a game that plays without interaction, the streamer as main player, voting rounds
  of 3 to 5 seconds, a random pick when nobody chooses, a timed track with the streamer steering.
- **Creative choice:** five rounds, not six (Youcef: "4 to 5 different body parts").
- **Creative choice:** Jad's "laps" become one procedural run through three places, with a new seed each build.
- **Creative choice:** the gifts are this game's own, mapped to LIVE gifts at build time. We do not claim TikTok's gift
  catalogue on the page.
- **Hypothesis:** the vote is the hook. A test stream would show whether chat keeps typing through the race.
