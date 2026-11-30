---
title: Sampling
subtitle: How a list of next-token probabilities becomes text, and the settings that decide which text.
unit: 14
section: Language models
minutes: 45
scripts: [widgets.js]
quiz:
  - kind: term
    q: 'What is a decoding strategy?'
    answer: 'The rule that picks a token from the model''s probabilities, with no trained parameters'
    wrong: ['The model''s final layer, which produces the logits', 'The tokenizer step that turns token IDs back into text', 'A trained layer that rescores the candidate tokens']
    why: 'The model maps a context to $p$. The picking rule is separate, and you choose it when you generate.'
  - kind: term
    q: 'What is greedy decoding?'
    answer: 'Always picking the most likely token'
    wrong: ['Sampling from the model''s full distribution', 'Picking at random among the $k$ most likely tokens', 'Keeping the most likely tokens until their probability reaches 0.9']
    why: 'Greedy takes $\arg\max_i p_i$ every step, so the same context always gets the same continuation.'
  - kind: term
    q: 'What does temperature $T$ do?'
    answer: 'Every logit is divided by $T$ before the softmax'
    wrong: ['$T$ is added to every logit before the softmax', 'Every probability is multiplied by $T$ after the softmax', '$T$ sets how many tokens are kept before sampling']
    why: '$p_i = e^{z_i / T} / \sum_j e^{z_j / T}$. Below 1 that stretches the gaps between logits, above 1 it shrinks them.'
  - kind: term
    q: 'What does top-p (nucleus) sampling keep?'
    answer: 'The smallest set of most likely tokens whose probabilities add up to at least $p$'
    wrong: ['The $p$ most likely tokens, whatever their probabilities', 'Every token whose own probability is at least $p$', 'The most likely tokens until a fraction $p$ of the vocabulary is kept']
    why: 'Sort most likely first and stop as soon as the running total reaches the threshold, so the set is small when the model is confident and large when it isn''t.'
  - kind: term
    q: 'After top-k or top-p cuts some tokens, what does renormalizing mean?'
    answer: 'Dividing the kept probabilities by their sum so they add up to 1'
    wrong: ['Giving every kept token the same probability', 'Running the softmax again over all $V$ tokens', 'Setting the cut tokens to 0 and leaving the rest unchanged']
    why: 'The kept probabilities add up to less than 1, so each is divided by their total, $q_i = p_i / \sum_{j \in S} p_j$. The ratios between kept tokens stay the same.'
  - kind: apply
    q: 'Two tokens'' logits differ by 1. How many times as likely is the higher one at $T = 0.5$?'
    answer: '$e^{2} \approx 7.39$'
    wrong: ['$e^{0.5} \approx 1.65$', '$e \approx 2.72$', '$2$']
    why: 'The ratio is $e^{(z_i - z_j)/T}$, and dividing the gap of 1 by 0.5 makes it 2.'
  - kind: apply
    q: 'You sample with a temperature very close to 0. What does that behave like?'
    answer: 'Greedy decoding'
    wrong: ['Uniform sampling over the vocabulary', 'Sampling from the model''s own distribution', 'Top-p sampling with $p = 0.9$']
    why: 'As $T$ shrinks, all the probability moves onto the top token, so every draw picks it. Uniform is what you approach as $T$ grows.'
  - kind: apply
    q: 'In the unit''s example at $T = 1$, mat has 0.444 and floor 0.221. With top-k at $k = 2$, what do they become after renormalizing?'
    answer: '$0.668$ and $0.332$'
    wrong: ['$0.444$ and $0.221$', '$0.5$ and $0.5$', '$0.706$ and $0.174$']
    why: 'They hold $0.444 + 0.221 = 0.665$ together, and dividing each by 0.665 gives 0.668 and 0.332.'
  - kind: apply
    q: 'The example''s running totals at $T = 1$ are 0.444, 0.665, 0.813, 0.903, … How many tokens does top-p 0.8 keep?'
    answer: '$3$'
    wrong: ['$2$', '$4$', '$8$']
    why: 'The total is still 0.665 after two tokens and passes 0.8 at the third (0.813), so mat, floor and bed survive.'
  - kind: apply
    q: 'Four tokens have probabilities 0.5, 0.3, 0.15 and 0.05. After top-p 0.75, what is the top token''s probability?'
    answer: '$0.625$'
    wrong: ['$0.5$', '$0.526$', '$0.667$']
    why: 'The first two reach $0.8 \ge 0.75$, so only they survive, and $0.5 / 0.8 = 0.625$. Dividing by the threshold 0.75 instead of the kept total is a common slip.'
  - kind: apply
    q: 'A bad answer has probability 0.01 per attempt at $T = 1$. If someone resamples the same prompt 100 times, about how likely are they to see it at least once?'
    answer: 'About 63%'
    wrong: ['About 1%', 'About 37%', '100%']
    why: 'The chance of missing it every time is $0.99^{100} \approx 0.366$, so seeing it at least once is about 0.634. Greedy decoding at $T = 0$ might never show it.'
  - kind: apply
    q: 'You raise the temperature from 1 to 2. What happens to the order of the tokens by probability?'
    answer: 'It stays the same, while the probabilities move closer together'
    wrong: ['The top two tokens swap places', 'Tokens with negative logits move ahead of positive ones', 'It reverses, so the least likely token becomes the most likely']
    why: 'Dividing every logit by the same positive number keeps them in the same order. Only the gaps shrink.'
---

::: why
A chatbot gives you a different answer when you ask the same question twice.
The model didn't change between the two tries.
A language model never outputs text, only a list of probabilities, one for every token it knows (unit 11).
Something outside the model has to pick one token from that list, again and again.
This unit covers that picking step and the settings that control it: temperature, top-k and top-p.
The last units depend on it, because RL training learns from responses the model samples itself.
:::

## The generation loop

Start with a prompt, split into tokens $x_1, \dots, x_n$.
Then repeat these steps:

1. Run the model on the tokens and take the logits at the last position. That's $V$ numbers $z$, one per vocabulary token.
2. [Softmax](../11-next-token-prediction/#softmax-turns-scores-into-probabilities) turns the logits into probabilities $p$.
3. Pick one token using $p$.
4. Append it as $x_{n+1}$ and go back to step 1 with the longer sequence.

The loop stops when the model picks an end-of-text token or you hit a length limit.

<figure class="widget demo" id="demo-loop"></figure>

<figure>
<pre>step  context                             pick
 1    The cat sat on the              ──► <span class="orange">mat</span>
 2    The cat sat on the <span class="orange">mat</span>          ──► <span class="orange">.</span>
 3    The cat sat on the <span class="orange">mat</span><span class="orange">.</span>         ──► <span class="orange">It</span>
 4    The cat sat on the <span class="orange">mat</span><span class="orange">.</span> <span class="orange">It</span>      ──► <span class="orange">purred</span></pre>
<figcaption>Each pick is appended to the context for the next step. The picks here are made up for illustration.</figcaption>
</figure>

Each new token costs one forward pass.
That's why long answers stream out a piece at a time.
Real implementations save the keys and values (unit 12) from earlier positions.
Then each step only processes the newest token, and the output matches a full rerun.

The model's job is the same at every step: turn a context into $p$.
The rule that picks from $p$ is a separate piece called the *decoding strategy*.
It has no trained parameters, and you choose it when you generate.

For the examples below, the context is "The cat sat on the".
I've cut the vocabulary down to eight candidates with made-up logits.

| token | logit $z$ | $p$ at $T = 1$ |
|---|---:|---:|
| mat | 3.0 | 0.444 |
| floor | 2.3 | 0.221 |
| bed | 1.9 | 0.148 |
| couch | 1.4 | 0.090 |
| roof | 0.8 | 0.049 |
| table | 0.3 | 0.030 |
| dog | −0.5 | 0.013 |
| moon | −1.5 | 0.005 |

A real model spreads its probability over its whole vocabulary (50,257 tokens for GPT-2).
Eight keeps the numbers readable.

::: eli5
Telling a story one word at a time, you read everything so far, add one word, and go again.
The model works the same way, which is why long answers show up a piece at a time.
Its only job is to say how likely each next word is.
Picking one is a separate rule that you set when you run it, not something it learned.
:::

## Greedy decoding, and why it repeats itself

The simplest rule is to always take the most likely token.
In symbols that's $\arg\max_i p_i$, which reads "the index $i$ whose $p_i$ is largest."
This rule is called *greedy decoding*.
For the example it picks "mat".

Greedy is *deterministic*: the same context always gets the same continuation.
That helps when you want output you can reproduce.
It hurts on long text, because greedy gets stuck in loops.

Holtzman et al. found the reason.
Each time a phrase repeats, the model gives the next repetition a higher probability.
So once a loop starts, repeating is likely to stay the top choice.
Greedy always takes the top choice, so it stays in the loop.

The Hugging Face post linked at the end shows GPT-2 doing this with greedy decoding from the prompt "I enjoy walking with my cute dog".
The start of its output:

> I enjoy walking with my cute dog, but I'm not sure if I'll ever be able to walk with my dog. I'm not sure if I'll ever be able to walk with my dog.

Holtzman et al. measured it on 5,000 continuations from GPT-2 Large, each up to 200 tokens.
With greedy decoding, 73.66% of them ended in a phrase repeated at least three times.
Human-written text did that 0.28% of the time.

Human text also isn't the most probable text.
Score a human-written passage token by token, and it keeps landing on tokens the model rated unlikely.
So a decoder that always takes the top token writes more predictably than any person.

::: eli5
If you always follow the most worn path through the woods, you can end up walking in circles, because each lap wears that path deeper.
Always taking the single most likely word works the same way: once a phrase repeats, repeating tends to stay the top choice and it rarely gets out.
Real people don't always say the most likely thing either.
:::

## Temperature

The other option is *sampling*: draw the next token at random, using the probabilities $p$.
It's the same kind of draw as rolling the die in [unit 3](../03-probability/#expectation-spread-and-sampling).
For the example, sampling gives "mat" 44.4% of the time, "floor" 22.1%, and "moon" about once in 200 draws.
Sampling doesn't always take the top token, so it can leave a loop.

*Temperature* $T$ is a number that controls how spread out $p$ is before the draw.
Divide every logit by $T$, then take the softmax as usual:

$$
p_i = \frac{e^{z_i / T}}{\sum_{j=1}^{V} e^{z_j / T}}
$$

::: formula
The numerator is $e$ raised to token $i$'s logit divided by $T$.
The denominator adds up the same quantity for all $V$ tokens in the vocabulary, $j$ running from 1 to $V$, so the $p_i$ add up to 1.
:::

With $T = 1$ this is exactly the softmax from unit 11, and you get the model's own distribution.

To see what the division does, compare two tokens.
Divide one probability by the other and the denominator cancels:

$$
\frac{p_i}{p_j} = e^{(z_i - z_j) / T}
$$

The ratio depends only on the gap between the two logits, $z_i - z_j$, divided by $T$.
"mat" and "floor" are 0.7 apart in logit.

- At $T = 1$, mat is $e^{0.7} \approx 2.01$ times as likely as floor.
- At $T = 0.5$ the gap counts double: $e^{1.4} \approx 4.06$.
- At $T = 2$ the gap counts half: $e^{0.35} \approx 1.42$.

So $T < 1$ sharpens the distribution toward the top token, and $T > 1$ flattens it.

<figure class="widget demo" id="demo-temperature"></figure>

As $T$ goes to 0, all the probability moves onto the top token.
Sampling turns into greedy decoding, which is why a temperature of 0 is usually taken to mean greedy.
As $T$ grows, every token heads toward probability $1/V$.

The order never changes.
Dividing by a positive number keeps the logits in the same order, so the most likely token stays the most likely at every temperature.

::: eli5
Sampling is drawing from a hat where each word gets tickets based on how likely it is, so the favorite usually wins but not always.
Turning the temperature down hands the favorite even more tickets, and turning it up evens the counts out.
The order never changes: the word with the most tickets keeps the most at every setting.
:::

## Cutting off the tail: top-k and top-p

Lowering the temperature is a blunt way to avoid bad tokens.
It also shrinks the variety among the good ones.
Holtzman et al. found that sampling at temperatures below 0.9 sharply increased repetition.

The bad tokens live in the *tail*, the long list of unlikely tokens.
In the example, the four least likely tokens hold 0.097 of the probability at $T = 1$.
So about one draw in ten lands on roof, table, dog or moon.

A real model has tens of thousands of tail tokens.
The paper found that together they get more probability than they deserve (it calls this the unreliable tail).
A bad draw also sticks around.
It stays in the context, and the model predicts every later token with it there.
In the paper, pure sampling from GPT-2 drifts away from the prompt and even invents a word, "umidauda".

*Top-k sampling* keeps only the $k$ most likely tokens and calls that set $S$.
Then it *renormalizes*: it divides each kept probability by their total, so they add up to 1 again.
The distribution you actually sample from is $q$:

$$
q_i = \frac{p_i}{\sum_{j \in S} p_j} \;\text{ for } i \in S, \qquad q_i = 0 \;\text{ otherwise}
$$

::: formula
For a kept token, $q_i$ is its old probability $p_i$ divided by the total probability of everything kept, $\sum_{j \in S} p_j$ (read $j \in S$ as "every token $j$ in the set $S$").
Every token outside $S$ gets $q_i = 0$, so it can't be drawn.
:::

With $k = 3$ the example keeps mat, floor and bed.
They hold 0.813 together, and renormalizing gives 0.547, 0.271 and 0.182.

A fixed $k$ ignores how sure the model is.
After "The United", one token deserves nearly all the probability, and $k = 40$ still keeps 39 that don't.
In a context with hundreds of reasonable continuations, $k = 40$ throws some of them away.

*Top-p* picks the size of $S$ from the distribution itself.
Holtzman et al. call it *nucleus sampling*.
Sort the tokens most likely first.
Then keep the smallest set $S$ whose probabilities add up to at least a threshold, here 0.9:

$$
\sum_{i \in S} p_i \ge 0.9
$$

Then renormalize the same way.

For the example at $T = 1$ the running totals are 0.444, 0.665, 0.813, 0.903.
The fourth token takes the total past 0.9, so top-p 0.9 keeps mat, floor, bed and couch.

When the model is confident, one or two tokens reach 0.9 by themselves and that's all that survives.
When it's unsure, the set grows.
In the paper it ranged from one token to about a thousand.

<figure class="widget demo" id="demo-cut"></figure>

Now set the cuts yourself.
The widget applies temperature first, then top-k, then top-p on what top-k left.
Order changes the result.
A higher temperature flattens $p$, so it takes more tokens to reach 0.9: at $T = 2$, top-p 0.9 keeps six of the eight.

<figure class="widget" id="sampler">
<figcaption>Blue bars are the distribution actually sampled from, after temperature, the top-k and top-p cuts, and renormalizing. Greyed tokens are cut, and their faint bars show the probability they lost. The tick on a blue bar marks where it ended before renormalizing. "Sample 20" draws 20 tokens from the blue bars; moving a slider clears the counts.</figcaption>
</figure>

::: eli5
When a class picks a field trip, a few silly ideas like "the moon" always get a vote or two.
Cutting the tail means crossing off those long shots before the random pick, since one bad pick sticks around and steers everything after it.
Top-k always keeps the same number of ideas, while top-p keeps just enough to cover most of the votes: one or two when the class mostly agrees, many when it doesn't.
:::

## Same model, different behavior

Everything above happens after the model has produced $p$.
The weights are identical whether you decode greedily or sample at $T = 1.2$ with top-p 0.95.
Only the draw changes.
Holtzman et al. make this point in their abstract: decoding strategy alone can change the quality of the text a lot, from exactly the same model.

So any behavior you observe belongs to the model plus its decoding settings.
Red-teaming a model runs straight into this.
If you test a prompt once at $T = 0$, you've seen one path through the distribution.

Say a bad answer has probability 0.02 per attempt at $T = 1$.
Greedy decoding may never show it.
Someone who can resample will see it about twice per hundred tries, since the [expected count](../03-probability/#expectation-spread-and-sampling) in 100 independent tries is $100 \times 0.02 = 2$.

::: eli5
A deck of cards stays the same between deals, but the hand you get does not.
What you're really testing is the model plus the way its words get picked, and trying a prompt once shows you only one hand.
A rare bad answer can hide from a single careful try and still turn up for someone who tries again and again.
:::

## Worked example

```python
import numpy as np

tokens = ["mat", "floor", "bed", "couch", "roof", "table", "dog", "moon"]
z = np.array([3.0, 2.3, 1.9, 1.4, 0.8, 0.3, -0.5, -1.5])  # logits after "The cat sat on the"

def softmax(z, T=1.0):
    e = np.exp((z - z.max()) / T)  # subtracting the max changes nothing but avoids overflow
    return e / e.sum()

for T in [0.5, 1.0, 2.0]:
    print(f"T = {T}:", np.round(softmax(z, T), 3))

def top_p(p, threshold):
    order = np.argsort(p)[::-1]                    # most likely first
    cum = np.cumsum(p[order])
    n_keep = np.searchsorted(cum, threshold) + 1   # smallest set that reaches the threshold
    kept = np.zeros_like(p)
    kept[order[:n_keep]] = p[order[:n_keep]]
    return kept / kept.sum()

p = softmax(z, T=1.0)
q = top_p(p, 0.9)
print("running total:", np.round(np.cumsum(p), 3))
print("top-p 0.9:    ", np.round(q, 3))

rng = np.random.default_rng(0)
draws = rng.choice(len(tokens), size=20, p=q)
print(" ".join(tokens[i] for i in draws))
print(np.bincount(draws, minlength=len(tokens)))
print("greedy picks:", tokens[np.argmax(p)])
```

```
T = 0.5: [0.706 0.174 0.078 0.029 0.009 0.003 0.001 0.   ]
T = 1.0: [0.444 0.221 0.148 0.09  0.049 0.03  0.013 0.005]
T = 2.0: [0.278 0.196 0.16  0.125 0.092 0.072 0.048 0.029]
running total: [0.444 0.665 0.813 0.903 0.952 0.982 0.995 1.   ]
top-p 0.9:     [0.492 0.244 0.164 0.099 0.    0.    0.    0.   ]
floor mat mat mat bed couch floor floor floor couch bed mat bed mat floor mat bed floor mat mat
[8 6 4 2 0 0 0 0]
greedy picks: mat
```

From $T = 0.5$ to $T = 2$, "mat" falls from 0.706 to 0.278.
"moon" rises from below 0.001 (printed as 0) to 0.029.
The order stays the same.

Top-p 0.9 keeps four tokens and divides each by 0.903.
In the 20 draws "mat" came up 8 times against an expected $20 \times 0.492 \approx 9.8$, which is ordinary noise for 20 samples.

::: real-world
- **API settings.** Chat APIs from OpenAI, Anthropic and others let you set `temperature` and `top_p`, and some add `top_k`. Those are the settings from this unit, applied to the model's real vocabulary.
- **Regenerate buttons.** When you click "regenerate" in a chat app and get a different answer, the weights are the same. The app drew again from the same probabilities.
- **Red teaming.** One test of a prompt at temperature 0 shows one path. Security testers run the same prompt many times with sampling on, because an answer with a 1% chance per try shows up about 63% of the time in 100 tries.
:::

## Where this shows up later

- Unit 15: a language model is a policy, and sampling is how it takes actions. The policy gradient needs samples drawn from the policy itself, so RL training samples rather than decoding greedily.
- Unit 16: people compare two responses sampled from $\pi_0$ for the same prompt. Greedy decoding would only ever give one.
- Unit 17: best-of-n is a decoding strategy too: sample $n$ responses and keep the one the reward model scores highest.

::: review
Generation loop
:   Run the model, pick one token from its probabilities, append it, and run again.

Decoding strategy
:   The rule that picks a token from $p$. It has no trained parameters, and you choose it when you generate.

Greedy decoding
:   Always pick the most likely token. Same context, same output, and it tends to loop.

Sampling
:   Draw the next token at random, using the probabilities $p$.

Temperature, $T$
:   Divide every logit by $T$ before the softmax. Below 1 sharpens the distribution, above 1 flattens it, and the order never changes.

Tail
:   The long list of unlikely tokens. Together they hold enough probability to derail a sample.

Top-k
:   Keep the $k$ most likely tokens and drop the rest.

Top-p (nucleus sampling)
:   Keep the smallest set of most likely tokens whose probabilities add up to at least $p$.

Renormalize
:   Divide the kept probabilities by their total so they add up to 1 again.
:::

::: say
A language model outputs probabilities, and a separate rule picks each token.
Greedy decoding always takes the top token, which is repeatable but falls into loops.
Sampling draws at random, and temperature sets how much the draw favors the top tokens.
Top-k and top-p cut off the unlikely tail before the draw.
The same weights can behave very differently under different settings, so report the settings with any result.
:::

## Self-test

<details>
<summary>At T = 1, mat and floor have probabilities 0.444 and 0.221. How many times as likely is mat at T = 0.5, and why?</summary>

About 4.06 times.
The ratio is $e^{(z_i - z_j)/T}$, and halving $T$ doubles the logit gap from 0.7 to 1.4, so the ratio goes from $e^{0.7} \approx 2.01$ to $e^{1.4} \approx 4.06$.

</details>

<details>
<summary>Why does greedy decoding get stuck repeating itself?</summary>

It always takes the top token, so the same context always gives the same continuation.
The probability of a phrase goes up each time it repeats, so once a loop starts, repeating tends to stay the top choice and greedy keeps taking it.

</details>

<details>
<summary>The model puts 0.99 on one token and spreads the rest over thousands. What do top-k with k = 40 and top-p 0.9 each keep?</summary>

Top-p keeps only the one token, because it reaches 0.9 alone.
Top-k keeps 40 tokens no matter what, so 39 tail tokens stay in the running.

</details>

<details>
<summary>In the widget, set top-p to 0.90 at temperature 1, then raise the temperature to 2. Why do more tokens survive?</summary>

The higher temperature flattens the distribution, so the top tokens hold less of the probability and it takes more of them to reach 0.9.
At $T = 1$ four tokens get there (0.903); at $T = 2$ it takes six (0.923).

</details>

<details>
<summary>In the widget at the default settings, how often should "moon" show up in a batch of 20 samples?</summary>

Its probability is 0.005, so the expected count is about 0.1 per batch.
The chance of seeing it at least once in 20 draws is $1 - 0.995^{20} \approx 0.095$, so about one batch in ten.

</details>

::: done-when
- You can compute softmax at a given temperature for a short logit vector and say what happens as $T$ goes to 0 and as it grows.
- Given a list of probabilities and a top-p value, you can say which tokens survive and what their renormalized probabilities are.
- You can explain why greedy decoding falls into loops and why sampling from the full distribution drifts off topic.
- You can explain why a result about a model's behavior needs its decoding settings next to it.
:::

## Go deeper

- [Holtzman et al., The Curious Case of Neural Text Degeneration](https://arxiv.org/abs/1904.09751). Section 3 defines top-k, temperature and nucleus sampling, and Table 1 compares them on GPT-2 Large.
- [Hugging Face, How to generate text](https://huggingface.co/blog/how-to-generate). Greedy, beam search, top-k and top-p run on real GPT-2, with the outputs printed so you can see each one's failure.
