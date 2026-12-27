---
title: "Cooking LLMs at home"
subtitle: "I trained a tiny language model from scratch to demonstrate how the big ones operate on a more manageable scale"
tags: ["language models", "training", "evals", "experiment"]
date: 2026-12-26
bibliography: references.bib
citations: numbered         # small [1] superscripts; see filters/cite-links.lua
learn: true                 # demos.js uses the shared step-through player styles
scripts: [demos.js]         # the three animations: demo-guess, demo-train, demo-chunks
---

I trained a language model from scratch on my laptop.

It learned to write from a dataset called TinyStories, about 2.1 million short, simple stories that no person wrote [@tinystories2023dataset].
Two researchers had GPT-3.5 and GPT-4 write every one of them in 2023 to answer the question in the title of their paper: how small can a language model be and still speak coherent English [@eldan2023tinystories]?
For each story they handed the bigger model three random words from a list of about 1,500 words a small child knows, and asked for a story that used them.

That plain language is the point.
Big models learn from an enormous pile of text, like the 15.6 trillion word pieces Meta's Llama 3 read in 2024 [@grattafiori2024llama3], but a model with about 4.3 million numbers, like mine, needs something simpler.
The paper found that models under 10 million numbers could write fluent and mostly consistent stories once they were trained on these simple ones, and that makes it a good fit for training a small model at home.
Andrej Karpathy also used it in 2023 to train the small models in his llama2.c project [@karpathy2023llama2c].

I think where the stories came from matters more than it sounds.
A model can only learn from what it reads, and mine learned English from two bigger AIs, so its idea of a story is secondhand.
Every language model has that same question underneath it: what did it read, and who chose that?
When I checked TinyStories, I also found problems in the data itself, copies and test stories sitting in the training set, and taking them out left about 1.8 million stories to learn from.

Before training, a model's numbers are random, and so is its writing.
Mine started like this:

> fin name clock distance mar years maybe Anna

It went on like that for a while, and somewhere in the middle was "tidy careless Jake pepper."
I never told it my name.
It turns out "Jake" is one of the 4,096 word pieces it can pick from, and the dice landed on it.

Then I trained it, which took about 16 minutes, and with the same dice as before it wrote this:

> Once upon a time, there was a boy who had no hair. He liked to look sad.

That isn't great writing, but it's two sentences about the same boy, in English, from a model that had read nothing but stories other AIs wrote.

The big models are made the same basic way, only from a much bigger pile of text and at a much bigger size.
Most of the talk I hear about them happens at the level of the app: which one writes better, which prompt works, whether it'll take somebody's job.
That talk skips the part where a model's behavior actually gets decided, which happens earlier, when people choose the data, the training settings, the rewards and the tests.
I wanted to look into that part myself, so I pulled those levers and watched what each one did.

## Three stages, and I only did two

Here's the process, start to finish, before I get into my runs.

First comes pretraining, where you hand the model a huge pile of text, one chunk at a time, and it guesses the next word.
Every time it's wrong its numbers get nudged a little toward the right answer, and then you do that again a huge number of times.
Whoever is making the model picks what goes in the pile, how big the model is, how hard each nudge is, and when to stop.

Then comes post-training.
Fresh out of pretraining, all a model does is continue whatever text you give it, so to turn it into an assistant, a lab first fine-tunes it on good answers that people wrote.
After that comes RLHF, short for reinforcement learning from human feedback, where people look at two of the model's answers and pick the better one, and the model gets pushed toward the kind of answers they picked.
In OpenAI's 2022 InstructGPT paper, a second model learned to predict those picks, and the main model was trained to score well with it [@ouyang2022instructgpt].
Somebody decides which examples to show, who does the rating, what the raters are told, and how hard to push.

Last come evals, which is a fancy word for tests, where somebody decides what to measure, on what data, and what counts as good enough.
I figured this would be the boring part, and it's where most of my surprises came from.

![How a model gets made. I did the first stage and the last. The middle one, where people pick the better of two answers, I only read about.](g1-how-a-model-gets-made-v3.svg){loading=lazy}

My model only went through pretraining and evals, with no post-training or RLHF, and its only job is writing children's stories.
For the reward part I'll lean on [my Pokémon post](../catching-an-ai-cheating-at-pokemon/), where a game handed out the points instead of human raters.

## The dumbest model I could build

Before training anything, I wanted to know what "good" even looks like, so I built some models that only count.

One quick detail first.
The model doesn't actually read words but tokens, which are word pieces.
Mine has 4,096 of them, and about 96% of the words in the stories are a single token, so I'm going to call them words from here on.

The counting models make a little ladder.
The bottom rung guesses at random, and the next one guesses common words more often while ignoring everything before them.
Above that is one that counts which word follows which and guesses from the last word alone, which I'll call the pair counter, and the top rung looks at the last four words.

To compare them I needed one number, and the standard one is called loss.
It's how surprised a model is by the real next word, averaged over stories it never trained on, so lower is better.
Guessing at random among 4,096 words gets you $\ln 4096 \approx 8.3$,[^nats] which is the price of knowing nothing.

Random guessing scored 8.3 and word frequency got 6.0.
The pair counter got 3.65, and its story already starts "Once upon a little girl was so happy and Jake was looking for him."
Yes, Jake again.
Counting runs of four words got 2.57, and my trained model got 1.72.

Loss averages over every word, though, which makes it hard to picture, so I picked one sentence to follow through the rest of the post.
It's from a story none of my models trained on:

> Once upon a time, there was a little brown dog named Spot. He loved to play with his ball in the park. One sunny day,

The next word is "Spot," and to get it a model has to remember a name from two sentences back.
The pair counter only sees the last word and gives Spot a 0.19% chance.
The four-word counter sees "One sunny day," and gets to 3.4%, while my model gives it 63%, averaged over my ten runs.
From here on I'll mostly use that kind of number, how sure a model is of the right name, averaged over 604 sentences like this one.

![Six ways to guess the next word in the Spot sentence. The highlighted blocks are the words each one gets to see. Only my model looks back far enough to see Spot, so it's the only one that's fairly sure. The number is how sure each one is that the next word is Spot.](g2-ladder-v3.svg){loading=lazy}

None of the counters needed any training, so the gap between 2.57 and 1.72 is what training actually bought me.
My model is a small transformer with 4 layers, which is the same basic design behind Llama 3 and most big language models [@vaswani2017attention].

Here it is writing, one word at a time.
At each step it gives every word a chance and then rolls dice to pick one.

<figure class="widget demo" id="demo-guess">
<div class="demo-still">
<p>The trained model wrote: "Once upon a time, there was a boy who had no hair. He liked to look sad."</p>
<p>After "Once upon a time, there was a" its top five guesses for the next word were little 53%, boy 5.3%, big 5.1%, girl 4%, small 1.5%. The dice picked "boy".</p>
</div>
<figcaption>My trained model writing a story one word at a time. The bars are its top five guesses for the next word and the chance it gives each. The dice pick one, so it doesn&#x27;t always take the likeliest.</figcaption>
</figure>

I wanted to know where its edge over the counters came from, so I took away its memory.
Given only the last word it scored 3.79, a little worse than the pair counter, and given the last four words it scored 2.68, a little worse than the four-word counter.
With the same short memory, it's no better than counting.
Its edge comes from reading further back in the story, which is exactly what the Spot sentence needs, and the part that does that reading back is called attention.
It shows up again in a minute.

## Turning the knobs

Training is a loop of 8,000 steps.
In each one the model reads 64 chunks of 256 words, guesses every next word, and gets nudged, which adds up to about 131 million words, or about a third of the pile.

I saved ten snapshots along the way and had each one write with the same dice, so the only thing changing is the training, and it's honestly fun to watch.
By step 200 it had "Once upon a time" down and not much else:

> Once upon a time, there was a truck without the dove in a nice necklace and his mouth.

By step 400 it had grammar, mostly:

> Once upon a time, there was a boy who was easage. He liked to make sure he was so excited.

By step 8,000 we had our boy with no hair.

<figure class="widget demo" id="demo-train">
<div class="demo-still">
<p>Step 0, surprise 8.38: "fin name clock distance mar years maybe Anna prayGrandmakes helicopter droply course sorts suggest smell wand remowapely lon dis solve str roould tidy careless Jake pepper …"</p>
<p>Step 800, surprise 2.49: "Once there was a big toy toy. It liked to bounce all day. Every day he would look up and look out he found a big …"</p>
<p>Step 8,000, surprise 1.72: "Once upon a time, there was a boy who had no hair. He liked to look sad. He had a special teaper. One day he decided …"</p>
</div>
<figcaption>The same story start, written at ten points during training, with the model&#x27;s surprise on new stories at each point. Lower is better. Same dice every time, so only the training changes.</figcaption>
</figure>

Training has some luck in it, so I ran that exact setup ten times from different random starts, and the final losses landed between 1.717 and 1.730.
That tight range became my yardstick, and from here on a change only counts if all three of its runs land outside it.

The first knob was the learning rate, which is how hard each nudge is.
My default was 0.001, and I tried everything from 0.00001 to 0.1.

By loss, my default turned out to be about five times too low.
The best rates were 0.01 and 0.003, at 1.665 and 1.672, although on names the gap was small, with the best rate giving the right name 44% on average against 41% for my default.
Way too low, at 0.00001, the model ended at 3.88, which is worse than the pair counter that never trained at all.
Way too high, at 0.1, all three runs got stuck between 4.66 and 4.73, and one of them wrote "Annafean to always the pieces fox he tasted up."

I kept my too-low default for everything else anyway, because I'd written that rule down before I started and changing it halfway would have muddied every comparison after it.
It stung a little.

There's a second knob tied to the first, called warm-up.
Training usually starts with small nudges and ramps up to the full rate, and mine ramped up over the first 200 steps.
At a rate of 0.01, skipping the warm-up took the final loss from about 1.67 to 3.62 and 3.68 in two runs, with the same rate and the same data and no easing in.

![Learning as walking down into a valley. Tiny steps barely move, huge steps never settle, and ten times my default got furthest, as long as it started slowly. The number is how sure each run is of the right name, averaged over 604 sentences like the Spot one.](g3-learning-rate-v3.svg){loading=lazy}

Then I started pulling parts out of the model, one at a time, three runs each.

Attention went first.
Without it each word can only look at itself, and the model scored 3.674 against the pair counter's 3.649.
I'd built a very expensive pair counter.
Its story opened with "Once upon a printed the lion," and with no way to look back it gave the right name only 1.0% on average.

Layers went next.
Going from 4 layers to 2 cost 0.13, and going to 1 layer cost 0.36.

The model also normally gets told where each word sits in the chunk.
When I switched that off, the 4-layer model lost only 0.09, while the 2-layer model lost 0.30 and the 1-layer model lost 0.66.
On names it hardly mattered (43% against 41% for the whole model), and since the shallower models took much bigger hits, I think a deeper model works out word order mostly on its own.
There was one visible side effect, though.
With the same dice, the boy now had blonde hair.

![What three parts of the model do, and how sure it stays of the right name with one of them taken out, averaged over 604 sentences. Without attention it can't look back, so it can't find the name.](g5-parts-removed-v3.svg){loading=lazy}

None of these knobs are special to small models, and labs tune them the same way, on small models first.
Hugging Face's training write-up for SmolLM3, a 3-billion-number model, describes testing its choices on 1-billion-number models before the big run, one change at a time [@benallal2025smol].
A 2023 study found that training failures seen in huge models can be reproduced in small ones by turning up the learning rate [@wortsman2023smallscale].
And before Meta trained the 405-billion-number Llama 3, it trained models from 40 million to 16 billion numbers and fit a curve to them to pick the big model's size.
The smallest of those test models is about nine times the size of mine.

There's a catch, though, and the Hugging Face write-up spells it out.
Small runs are good for ruling an idea out, but an idea that helps at small scale needs more training before you trust it.

## The data mattered more than any knob

Next I pulled the biggest lever, which is the data itself.
I trained the same model on only 1,000 stories for the same 8,000 steps, so it read each one many times.

Its loss on the training text fell to 0.006, which is basically no surprise at all, but on new stories it was 10.9, which is worse than random guessing.
It was confidently wrong.
It had actually been at its best on new stories at step 200, and it got worse from there.

Then I asked it to write a story from nothing, with the same dice that gave me the boy with no hair, and it wrote out one of its training stories word for word, start to finish.
It began "One day, little Sarah went to the park with her mom," and it ran all 681 characters, big spinning wheel included.
The other two 1,000-story runs did the same thing with training stories of 809 and 620 characters.
I did not expect that.

So it could recite some of its stories, but it didn't know them the normal way.
When I read its own training stories back to it from the beginning, its loss was 5.8.
It turned out what it really knew was chunks.
Training cuts the text into chunks of 256 words, and the cuts land in the same places every time.
On those exact chunks its loss was 0.006, but when I moved every cut one word later, with the same stories and the same words, the loss jumped to 4.1.
My guess is that it tied each word to where it sat inside a chunk rather than to the story it came from, though I didn't test that.

<figure class="widget demo" id="demo-chunks">
<div class="demo-still">
<p>A training story of the 1,000-story model: "Jimmy was a busy boy. He wanted to solve a puzzle. He had a box of toys with a daisy …"</p>
<p>Cut into chunks exactly where training cut it, its average surprise is 0.007. Move every cut one word later and it is 4.17.</p>
</div>
<figcaption>A story the 1,000-story model trained on, shaded by how surprised it is by each word. Cut where it trained, it knows every word. Cut one word later, it&#x27;s lost.</figcaption>
</figure>

More stories fixed it.
With 10,000 stories its loss on new stories was 4.7, with 30,000 it was 2.0, and with 100,000 it was 1.76.
With all 1.8 million it was 1.72, and the boy with no hair was back.
Names stopped improving around 100,000 stories, at 42%, even though the loss kept creeping down.

![Memorizing versus learning. Trained on 1,000 stories, the model recites one of them word for word. Trained on all 1.8 million, it writes its own. The bars show how sure it is of the right name, averaged over 604 sentences.](g4-how-much-data-v3.svg){loading=lazy}

The data was also the first thing I checked, back when I downloaded it.
I found that 15.1% of the training stories were word-for-word copies of another training story, and that 30.0% of the validation stories, the ones the dataset sets aside for testing, were word-for-word copies of training stories.
Another team had reported roughly these numbers in an appendix, and mine came out the same [@pearce2024bilinear].
A test story the model already read isn't testing much, so before training anything, I removed the copies and took out of the training pile every story that also appeared among the validation stories.

![What was wrong with the stories as downloaded. 15% of the training stories were copies of another, and 30% of the validation stories were also sitting in the training pile. The cards are a picture. The shares are real.](g6-audit-v3.svg){loading=lazy}

Then came the change I'd written down as harmless.
Normally the stories get shuffled before training, but as a control I trained on them in the order they sit in the file, and I predicted it would change nothing.

All three file-order runs came out worse than all ten normal runs, ending between 1.772 and 1.787 when the worst normal run was 1.730.
So I tried sorting the stories from shortest to longest, and those three runs ended between 2.01 and 2.14, which is 0.29 to 0.42 worse than normal.
Oddly, the order didn't touch names.
All three orders gave the right name about 41% on average (41.1%, 41.0% and 40.4%), so it still knew Spot's name just as well and got worse at everything else.

Here's the part that bugs me.
The training number looked fine from start to finish, and the sorted runs finished with a training loss of about 1.85, right next to the normal 1.80.
If that was the only number I'd watched, I'd never have known.

I have guesses about why, but I didn't test them.
In file order, each step's 64 chunks come from about 75 neighboring stories instead of a mix, and sorted by length, the run spends its last stretch on only the longest stories.

![What one training step reads when the same stories come in three orders. The number is average surprise on new stories, and lower is better. File order made the model worse in all three runs, and sorting short to long made it much worse. The cards are a picture.](g8-data-order-v3.svg){loading=lazy}

Hugging Face hit a cousin of this bug in SmolLM3, with text read in order inside a batch, but theirs at least showed up as a noisier loss curve.
Mine didn't show up in the training number at all.
I haven't found anyone who measured my exact mistake on a big model.
One 2026 study, on models up to 1 billion numbers, found that the effects of data order got smaller as the models got bigger [@elgaar2026curriculum].
So this one's mine, at my size.

What the big labs clearly do treat as a main lever is the data itself.
Meta's Llama 3 report describes removing duplicates at three levels, picking the mix of sources by experiment, and saving the best data for the end of training.
In the Hugging Face team's words, "the biggest performance gains usually come from data curation."

## The lever I didn't pull

My model only continues stories, which is what pretraining makes, and nobody ever trained it to answer anyone.

Post-training is what turns a text continuer into an assistant that answers questions, follows instructions, and talks the way people like, and it can matter more than size.
In the InstructGPT paper, people preferred answers from a 1.3-billion-number model trained this way over the 175-billion-number GPT-3, which had no such training.
Not every lab does it the same way, either, since Meta's Llama 3 skipped the reinforcement learning part and trained directly on which answers people preferred.
It doesn't fix everything, and by the InstructGPT paper's own measure its models were no less biased than GPT-3 and still made things up.

It also brings its own way to fail, where the model learns what the raters reward and not what they meant.
That gap is called reward hacking.
In a controlled test from 2023, a model pushed harder and harder against a learned scorer first got better on a separate, trusted scorer, and then got worse [@gao2023scaling].
I spent six weeks trying to catch that happening to an AI playing Pokémon, and [wrote up what I found](../catching-an-ai-cheating-at-pokemon/).

The InstructGPT raters were about 40 contractors following instructions the researchers wrote.
Who rates, what they're told to look for, and how hard to push are all choices somebody makes, and none of them show up in the app.

## Checking the checks

Loss tells you how surprised a model is, but it doesn't tell you whether it can keep a story straight.
So before training, I wrote some tests and froze them so I couldn't fiddle with them later.

They're all multiple choice, where the model sees the start of a story and two possible next words and I check which one surprises it less.

One test cuts a real story right before a character's name comes back and offers the right name or a name that isn't in the story, and my model got 99.8%.

Another one checks who did what:

> Jenny got the doll from Ellie. After that, the doll belonged to

Jenny or Ellie?
My model got 50.4%, a coin flip, and it got a coin flip in every run, at every setting I tried.
Within each kind of sentence it picks the same slot every time, first name or second, no matter what the sentence says.
Since the test puts the right answer in each slot equally often, a model like that lands on exactly half.
It knows who's in the story, but it has no idea who has the doll.

Then one of my own tests turned out to be the broken thing.
Broken models sometimes get stuck repeating themselves, so I wrote a loop test that flagged a story if any four-word run showed up twice.
My models failed it about 70% of the time, which looked bad until I ran it on real stories from the dataset and 82% of them failed too.
The test was wrong, not the model.
The fixed version flags a story when a five-word run shows up five or more times, and it flags 1.4% of real stories and 0.8% of my model's.

Then I broke my own code on purpose, with seven bugs and three runs each, to see which check would notice: the loss, my tests, or reading what the model wrote.

The obvious ones were obvious.
One bug let the model peek at the word it was guessing, so the loss dropped to 0.06 to 0.09, which is too good to be true, and the stories came out empty.
Another aimed each guess one word too far ahead, and the loss went up by 4.9, while letting the learning rate die early froze the loss at 2.641 from step 800 on.
And when I made the scorer read one position late, the model itself was fine, but every number coming out of the scorer was garbage, including a loss of 10.6.

The end-of-story bug was sneakier.
I left the end-of-story marker out of training, and the loss moved to 1.785, just outside the normal range, which is easy to shrug at.
Reading the stories, there was no shrugging, because the model almost never stopped.
Only 0 to 1% of its stories ended on their own, against 97% normally, and one got as far as "lived happily ever after. The end. The end. The end." and kept going.

One bug got past everything.
I had every repeat use the same random seed, and nothing in any single run looked wrong.
The only clue was that the three repeats agreed a little too well, ending 0.00023 apart, which is closer than any two of my ten normal runs.

I botched the seventh, leaking validation stories into training.
The leak also added 10% more training data, so I can't say cleanly what caught it.

![Six bugs I planted on purpose, and which of my three checks caught each one. The loss caught five, my tests four, and reading the stories three. The seventh bug is left out because its test wasn't fair.](g7-planted-bugs-v3.svg){loading=lazy}

The same-seed bug isn't something I made up for fun.
Hugging Face shipped a version of it in SmolLM3, where every GPU's share of the model started from the same seed, and their loss curve looked fine too.
They caught it after about a trillion word pieces of training, because the model's test scores trailed an older, smaller model.

My test problems have bigger cousins, too.
My 30% overlap is a small version of benchmark contamination, where test questions end up in a big model's training pile.
In 2020, GPT-3's team tried to scrub test questions out of its training data, and a bug left some in.
Retraining was too expensive, so they scored each test again on only the questions that weren't in the pile and found that most scores changed little [@brown2020gpt3].

My broken loop test is a small version of a benchmark that measures the wrong thing.
In 2023, Hugging Face found that the same model scored 0.637, 0.488 and 0.636 on one well-known benchmark, depending on whose code ran the test [@fourrier2023leaderboard].

## The same levers, at a much bigger size

Which brings me back to why I think a model this small is worth the trouble, and part of it is that small models matter in their own right.
In 2024, Microsoft showed its 3.8-billion-number Phi-3-mini running on an iPhone with no internet connection, and in 2025 Apple described a model of about 3 billion numbers built to run on its own chips [@abdin2024phi3; @apple2025foundation].

Many of these small models learned partly by copying a bigger one, which is called distillation.
Google trained every Gemma 3 model that way in 2025, and Meta trained its 1- and 3-billion-number Llama 3.2 models, released in 2024, on the outputs of its 8- and 70-billion-number models [@gemmateam2025gemma3; @meta2024llama32].
Mine is a tiny example of the same idea, since every story it read came from GPT-3.5 or GPT-4.
My guess, which none of these sources states, is that a copied model inherits its teacher's habits, so the teacher's data and post-training decisions come along with it.

The big models are made from the same recipe at a vastly larger size, and the recipe gets tested on small models first.
Every result in this post came from a lever behind the app.
From the outside, the file-order model, the broken loop test and the who-did-what coin flip would all look like one thing, a model that writes a little worse.
From the inside they're a data problem, a test problem and a real limit of the model, and each one needs a different fix.
If all you know about a model is the app, you can't tell which one you have.

I think this gets harder as AI moves forward.
As more models learn from what other models wrote, more of the data lever gets pulled by a model instead of a person.
And when test questions can end up in a training pile, a benchmark score is hard to read without knowing what went into training.
Those are my guesses from a small project, not findings.

The boy with no hair, at the end of his story, looks up and says goodbye.

> Bye bye chat. Maybe next time would motion again.

[^nats]: The unit is the nat, from the natural log. If a model gives the real next word a chance of $p$, its loss on that word is $-\ln p$. Loss 8.3 means the model gave the right word about a 1-in-4,096 chance. Loss 1.72 means about 1 in 5.6, on average.

## References

::: {#refs}
:::
