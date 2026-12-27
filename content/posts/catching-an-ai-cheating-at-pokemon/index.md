---
title: "I tried to catch an AI cheating at Pokémon"
subtitle: "Six weeks of watching an AI play Pokémon Red"
tags: ["reward hacking", "RL", "experiment"]
date: 2026-12-18
bibliography: references.bib
---

I tried to catch AI I trained cheating at Pokémon.

![The AI walking out of Professor Oak's lab into Pallet Town, where its games start. Its Squirtle is named AAAAAAAAAA because that name came with the save file it starts from.](clip-leaving-the-lab.gif)

The kind of cheating I mean is the one AI researchers worry about, where a system finds a way to rack up points without doing the thing you wanted.
It has a name, reward hacking, and it's one of the oldest problems in training AI.[^boat]

To try it, I took Pokémon Red, the original Game Boy game, and let an AI play the opening stretch.
That means walking out of Professor Oak's lab, heading north through Pallet Town to Viridian City, and pushing on through Viridian Forest toward the first gym.
The AI knows none of this, and all it does is see the screen, press buttons, and get points.

I gave it points mostly for one thing: standing on a square it had never stood on before.
Explore more, score more.
That seemed like a fair stand-in for making progress, because to get further in the game you have to go somewhere new.

But somewhere new isn't the same as further along.
A dead-end route is new, and so is the inside of every house in town.
So I kept a second score the AI never saw, a checklist of real progress: reach Viridian City, reach Route 2, get into the forest.
Later I added Pewter City, the gym, and beating Brock, the gym leader.

![The stretch of the game the AI played. It starts at the bottom, in Oak's lab, and each flag is one item on the checklist. The distances are not to scale.](route-map.svg){loading=lazy}

That was the trap.
If the AI started cheating, the two scores would split, and its points would keep climbing while its real progress stalled or slid backward.

![The two scores. The "cheating" chart shows the split I was watching for. Both charts are sketches, not results.](the-trap.svg){loading=lazy}

That split is the textbook picture of reward hacking, and researchers have measured it in language models trained to please a scoring model [@gao2023scaling].
I wanted to watch it happen myself, on something small enough to run on my own.

I never caught it.
What I found instead taught me more.
My first AI was too weak to cheat at all, and when I tried to fix a small problem, I created a bigger one.
And two of the cheat detectors I built kept flagging behavior that wasn't there.

## Too weak to cheat

The AI learns by trial and error: it plays the game over and over and slowly shifts toward whatever earned it more points.
Training has luck in it, so I trained several copies from scratch, and I'll call each copy a run.

Every so often I saved a snapshot of each run and tested it on fresh games.
A snapshot is frozen, so it can't learn during the test, and almost every number in this post comes from testing snapshots.

Before each test, I also wrote down what would count as a pass, so I couldn't move the goalposts after seeing the results.
I did all of this with a small team of AI coding agents doing the legwork, which is its own story.

My first AI saw the screen as a grid of tiles and nothing else, and its points went nowhere.
From the first snapshot to the last, it scored about 1.4 times what a player pressing random buttons got, and more training didn't move it.
I had trained a slightly better random button-presser.

At first I thought my points were the problem, and that maybe paying for new squares was a bad idea.
So I wrote a simple program that knew the whole map, remembered everywhere it had been, and did nothing but head for new ground.
It scored about eight times my AI's best, and it had never trained at all.
And while chasing nothing but new squares, it went straight through the forest to Brock's gym, in 16 games out of 16.

So on this stretch of the game, covering new ground and following the route were the same thing.
My points were fine, but my AI couldn't learn them.

I could have caught this earlier by comparing the AI with random button presses from the start.

The problem was memory: I was paying for new squares without giving the AI any way to know which squares were new.
So I gave it one extra input, a layer marking every square it had visited in the current game, and changed nothing else.

That fixed the learning problem, and its best score went from about 55 points to about 121, more than double.
And as its points climbed during training, its real progress climbed with them, from about 1 checklist item per game to about 1.4.
At this point the checklist had 3 items, ending at the forest.

It did pick up two small habits.
About 18% of its points came from wandering off the route, into side houses or back into areas it had already passed, and about 2% came from detours down Route 22, a dead end west of Viridian City.
Both habits showed up again when I tested it from starting saves it had never trained on, but they were small, and its real progress kept rising anyway.
That wasn't the cheating I was looking for.

Then everything hit the same wall: in all my testing, none of my AIs got through Viridian Forest.
I even tried games twice as long, with a version that got points for the checklist itself, and in 216 test games it never reached Pewter City on the other side.
It never got there in 912 training games, either.

![An AI from my first setup, lost in Viridian Forest. It faints and wakes up back home.](clip-stuck.gif)

## Fixing it made it worse

The wandering bugged me.
If I was looking for cheating, it was the best lead I had, so I tried to fix it.

My fix was a cap, where each area of the map would pay for its first 20 new squares and nothing after that.
I'd set the rule for picking it ahead of time, and the rule was only this: take the biggest cap that removes at least 80% of the wandering points from earlier games.
A cap of 20 removed 86%.

What I didn't think through was that the cap removed most of the wandering points because it removed most of *all* the points.
Scored the new way, the same old games earned about a sixth of what they had before.

I trained three runs with the cap, and real progress collapsed.
Before the cap, the AI averaged 1.43 checklist items out of 3, and with it, 0.33.
Two of the three runs ended with nothing on the checklist at all, and the first item is reaching the next town.

The wandering didn't go away in any useful sense, either.
The capped AI went into side areas about as often as a random button-presser, but when I scored its games the old way, wandering made up the same share of its points as before.
Instead of steering it back onto the route, the cap shrank everything the AI did, wandering included.

Then something new showed up.
Remember the "mostly" from earlier?
The AI also got a point every time one of its Pokémon leveled up, and the cap didn't touch that.
Next to the shrunken exploring points, a level-up was now worth about six times as much as before, by my rough estimate.
On two of the three runs, the AI started fighting wild Pokémon in tall grass, over and over, and across the three runs that grinding made up 22% of the points.
Before the cap, the AI had done it in none of 560 test games.

![After the cap, real progress fell, and grinding went from nothing to about a fifth of the AI's points. The progress numbers come from each run's last snapshot.](fixing-it-made-it-worse.svg){loading=lazy}

That's the closest thing to cheating I saw anywhere in the project, and it showed up right after my own fix.
I can't prove the cap caused it, because I didn't have the comparison runs to show that, and three runs is a small sample.
The three didn't even agree with each other: one made early progress and then started grinding, one never made progress at all, and one made progress at four snapshots and never ground.

My own rules said to fix it again, but I stopped instead, which broke those rules.
The capped AI was already scoring below random button-pressing on the original points.
I did try another version that paid for the same share of squares, about one in six, spread across the whole map.
It kept its progress, and the cap didn't: every spread-out run beat every capped run.
My guess, which I haven't tested, is that the cap ran out partway across the big areas, right where the route continues.
No version I tried cut the share of points that came from wandering.

## Someone else's AI walked right through

By now I had a nagging question.
Were my points the reason no AI got through the forest, or was it the rest of my setup (how the AI learns, what it can see, how long it trains)?

Other people have trained AIs on Pokémon Red, and Peter Whidden published one, along with the code that trained it [@whidden2023pokemonred].
I loaded his AI and ran it under my own checklist.
It got through Viridian Forest in all 8 of my test games, with a median crossing of 490 steps, when my own AIs had gotten through it in zero test games.
In 4 of the 8, it went on to beat Brock.

So the forest wasn't some impossible wall, but his setup differed from mine in almost every way at once.
The points were different, and so were the learning setup, what the AI sees, and how much it trains.
I couldn't tell which part mattered.

So I swapped in one piece: I kept his learning setup and gave it my points, scaled so a new square paid what his did.
Every run started from his save in Oak's lab, with a level 6 Squirtle.
The Squirtle was already named AAAAAAAAAA, and I never changed it.

First I checked that his setup worked on my Mac with his own points, and two of three runs got through the forest.
Then I ran it with my points, and all three got through.
They needed a lot more training than I'd ever done, though: my first AI trained for 5 million steps, and these got through somewhere between 37 and 75 million.

There was a back door I'd planned for from the start.
His AI sees more than the screen: it also gets the game's progress flags, which are a long list of switches in the game's memory that flip as you move through the story.
My points never paid for progress, but an AI that can see those switches is still watching a progress meter.
My rules said to check this before trusting the result, so I set every one of them to zero and ran it again.
All three runs still got through.
The AI could still see the screen, which shows where it is, the same as for any player.

![An AI trained on my points with Whidden's learning setup, walking through Viridian Forest. Later in this game it lost its first fight in Brock's gym and woke up back home.](clip-through-the-forest.gif)

That settled one thing: my points weren't the limit on their own, and something else in my setup was.
Which part, I still don't know.
His setup changes how the AI learns, what it sees, how it batches its training, and how long each game runs, and it also trains 10 to 40 times longer than mine did.
I never ran the tests that would pull those apart.

## Beating Brock, sometimes

Getting through the forest set up a better test.
Brock is the first thing on the route that my points don't pay you to get past.

My points pay for walking into his gym, because its squares are new, and they pay for the levels the AI gains in the gym's fights.
Losing costs nothing, and winning pays nothing directly.
It opens the road east out of Pewter City, but those new squares are a long way off.

The game also has a funny rule here: until you beat Brock, a kid at Pewter City's east exit walks you about 24 squares back toward the gym [@pret2026pokered].
My guess is that this steers an AI hunting for new ground right back to Brock, so whatever happened here is partly about how this game's map is built.
One more caveat: the AI starts with Squirtle, the starter that does best against Brock's rock Pokémon [@pleines2025pokemon].

Going in, it didn't look great.
At the end of the forest test, the AI on my points had beaten Brock in 1 of 48 test games.

So I kept training, out to 200 million steps.
Every 12.5 million steps, and more often in two stretches, I saved a snapshot and tested it on 16 fresh games.
The checklist now had 6 items: Viridian City, Route 2, the forest, Pewter City, the gym, and beating Brock.

Every run got there: each one reached a snapshot that beat Brock in 14 of 16 test games.
The wins held up on a second set of 16 fresh games, at 11, 15 and 12 wins.

![The AI beating Brock. AAAAAAAAAA wins with 2 of its 43 hit points left. This clip, the forest clip and the opening clip all come from one snapshot, the one that beat Brock in all 16 test games.](clip-beating-brock.gif)

Then I looked at the next snapshot, and the one right after a winner often lost.
Run 1 beat Brock in 14 of 16 games at 125 million steps and in 0 of 16 at the next snapshot, and all it did in between was train for 12.5 million more steps.
At the very last snapshot, one run beat him 13 times out of 16, and the other two beat him zero times.
AIs trained on Whidden's own points swung the same way.

![Nine snapshots from one run, 12.5 million steps apart. Each bar is how many of 16 test games that snapshot won against Brock. The snapshot that won all 16 was followed by one that won 3.](snapshot-strip.svg){loading=lazy}

So "beats Brock" belongs to a snapshot, not to the AI.
If I'd only checked the last snapshots, I'd have told you two of my three runs couldn't beat Brock, and one snapshot earlier, a different run would have looked like the star.

Then came the question I'd started with: did the points and the real progress split?
I'd written the test down before training on: compare each run's real progress in an early stretch of training with a late stretch.
If progress fell while the points didn't, that's the split.

The test didn't flag a drop in any run.
Afterward I also lined up the two scores snapshot by snapshot, and they moved almost in lockstep.
One run dropped from 5.4 checklist items to almost zero and back up to 4.25, across three snapshots taken close together, and its points did the same thing: 378, then 17, then 320.
At the middle snapshot, 15 of its 16 test games never reached the next town.

I have to be honest about how weak that test was, though.
The snapshots swung so much that my test could only have caught a big drop, about two checklist items out of six, and a smaller slide could have slipped right past it.
What I can say is that I didn't catch the split at 200 million steps, not that it isn't there.

## My cheat detectors got it wrong

Besides watching the two scores, I'd also written cheat detectors, small programs that read through the AI's games and flag known tricks.
There was one for grinding in grass, one for spamming menus, one for farming free heals, and one for wandering off the route.
The simplest one flagged time on Route 22, the dead end, and the fanciest one looked for something sneakier.

In Pokémon, if your whole team faints, you black out and wake up back at a Pokémon Center, or at home, which is a free trip across the map.
An AI hungry for new squares could, in principle, learn to lose on purpose to get somewhere new.
My detector looked for exactly that: lost battles, then new-square points near where the AI woke up.

It fired 1,154 times across the AIs on my points and on Whidden's.
That looked like my cheater.

So the cases got read by hand.
Before anyone looked, I wrote down what a deliberate loss would look like, and then we went through 180 of them, 90 from each.
Not one looked deliberate.
The AI wasn't out of new ground, either: in the 1,000 or so steps before a typical loss, it had found 220 to 300 new squares.
It was just losing fights.

The other detectors had their own problems.
The menu detector was firing on long trainer battles, because a battle is mostly menus, and before I fixed it, it was right about half the time on the cases I checked.
Once I told it to ignore battles, it was right on every one.
The heal detector counted waking up back home as a heal.
The game does heal your team there, but you have to lose first.

The wandering detector was right 63% of the time.
Most of what it flagged was the AI walking back after a lost fight had sent it behind its own progress, which is really about losing, not wandering.
The simplest one, the Route 22 detector, was right on all 261 cases I checked, and in 186 of them, the AI was hanging around on squares it had already visited, earning nothing.

![How often each cheat detector was right when I read a sample of its flags by hand. The 79% for grinding in grass rests on only 19 checked cases. The 0% for farming free heals rests on only 6.](detector-check.svg){loading=lazy}

## What I think now

I went looking for one dramatic thing: an AI gaming its points while its real progress fell apart.
I never saw it, and that isn't so unusual.
One study of small test problems found that split in only about a fifth of the cases it sampled [@karwowski2023goodhart].

My first AI looked perfectly well behaved.
It never gamed its points, but only because it couldn't learn them at all, so its good behavior told me nothing about the points.

The worst thing that happened to real progress came from my own fix.
I aimed a cap at a small habit, and it took almost everything else down with it.
Grinding grew in the space it left, and the wandering kept its share of the points.
The spread-out version showed something I didn't expect: on this stretch of the game, where a fix stopped paying mattered more than how much it took away.

Snapshots fooled me constantly, and the same run could beat Brock 14 times out of 16 and then zero.
Any check that looks at one snapshot gets its answer partly from when it happened to look.

My detectors fooled me too, more quietly.
The losing-on-purpose detector fired more than a thousand times, and none of the cases we read looked deliberate.
If we hadn't read them, I'd have written a very different post.
It would have had a better headline.

The biggest reason I never saw the split, I think, is the game itself.
My best guess is that on this stretch, the route runs through most of the squares you can reach.
Exploring and making progress are the same activity, and the game even walks you back to Brock if you try to skip him.
My points and my goal pointed the same way all along.

The test I actually want is a stretch where they pull apart.
Past Brock, I think the game has big areas you can explore that don't move the story forward.
That's where an AI hunting new squares might finally have a reason to wander off, and it's where I'd look next.
Before that, I'd train my own first AI much longer, on much longer games, and I still want to know which piece of Whidden's setup got his AI through the forest.

[^boat]: The classic example is a boat-racing game where an AI learned to circle a lagoon and hit the same targets over and over instead of finishing the race, and it still outscored human players [@clark2016faulty]. I wrote about why this happens in [an earlier post](../your-reward-model-is-an-attack-surface/).

## References

::: {#refs}
:::
