---
title: Probability basics
subtitle: Distributions, averages, conditional probability, and why models work in logs.
tags: ["distributions", "log-probs"]
unit: 3
section: Math
minutes: 55
scripts: [widgets.js]
quiz:
  - kind: term
    q: 'What does $\mathbb{E}[X]$ mean for a random variable $X$?'
    answer: 'The average of its values, each weighted by its probability'
    wrong: ['Its single most likely value', 'The middle value when its values are sorted', 'The largest value it can take']
    why: '$\mathbb{E}[X] = \sum_x x\,P(X = x)$. For a fair die it''s 3.5, which isn''t a face you can roll.'
  - kind: term
    q: 'What does $P(A \mid B)$ mean?'
    answer: 'The probability of $A$, counting only the cases where $B$ happened'
    wrong: ['The probability that $A$ and $B$ both happen', 'The probability of $B$, counting only the cases where $A$ happened', 'The probability that $A$ happens and $B$ doesn''t']
    why: 'It''s $P(A, B) / P(B)$: throw away every case where $B$ didn''t happen, then ask what share of the rest also has $A$.'
  - kind: term
    q: 'What does it mean for two events to be independent?'
    answer: 'Knowing one happened doesn''t change the probability of the other'
    wrong: ['They can never both happen', 'Their probabilities add up to 1', 'One of them always happens first']
    why: 'Independence means $P(A \mid B) = P(A)$, which is the same as $P(A, B) = P(A)\,P(B)$. Events that can''t both happen are the opposite case: knowing one happened tells you the other didn''t.'
  - kind: term
    q: 'What does the standard deviation $\sigma$ of a random variable measure?'
    answer: 'How far its values typically land from the mean'
    wrong: ['How far its mean is from zero', 'The gap between its largest and smallest values', 'How likely its most likely value is']
    why: 'It''s the square root of the variance, the average squared distance from $\mathbb{E}[X]$. The square root puts it back in the same units as $X$.'
  - kind: term
    q: 'In $\mathcal{N}(\mu, \sigma^2)$, what are the two numbers?'
    answer: 'The mean and the variance'
    wrong: ['The mean and the standard deviation', 'The peak height and the width', 'The smallest and largest values']
    why: 'The second number is the variance, $\sigma$ squared. So $\mathcal{N}(0, 3^2)$ has mean 0 and standard deviation 3.'
  - kind: term
    q: 'What is a Monte Carlo estimate of an expectation?'
    answer: 'The average of many random samples, used in place of the exact sum'
    wrong: ['The exact expectation, summed over every possible value', 'The value that came up most often in a batch of samples', 'The largest value seen in a batch of samples']
    why: 'When there are too many outcomes to sum over (every possible response of a language model, say), you draw samples and average them. The average closes in on the expectation as you draw more.'
  - kind: apply
    q: 'A random variable is 2 with probability 0.75 and 10 with probability 0.25. What is its expectation?'
    answer: '$4$'
    wrong: ['$6$', '$2$', '$12$']
    why: '$2 \times 0.75 + 10 \times 0.25 = 1.5 + 2.5 = 4$. Averaging 2 and 10 without the weights gives 6, which treats them as equally likely.'
  - kind: apply
    q: 'An average of 100 samples typically misses the true expectation by 0.2. About how many samples does it take to typically miss by 0.02?'
    answer: '10,000'
    wrong: ['1,000', '200', '1,000,000']
    why: 'The typical miss is $\sigma / \sqrt{N}$. Making it 10 times smaller takes $10^2 = 100$ times as many samples.'
  - kind: apply
    q: 'A filter flags 90% of phishing emails and 5% of legit ones, and 10% of all email is phishing. What share of flagged emails is phishing?'
    answer: 'About 67%'
    wrong: ['About 90%', 'About 10%', 'About 95%']
    why: 'Out of 1,000 emails, 100 are phishing and 90 of those get flagged, while 900 are legit and 45 of those get flagged. That''s $90 / 135 \approx 0.67$.'
  - kind: apply
    q: 'You roll two fair dice. What is the probability that both show 6?'
    answer: '$1/36$'
    wrong: ['$1/6$', '$1/3$', '$1/12$']
    why: 'The two rolls are independent, so the probabilities multiply: $1/6 \times 1/6 = 1/36$.'
  - kind: apply
    q: 'A model gives three tokens in a row probabilities 0.5, 0.5 and 0.1. What is the log-probability of the three-token text?'
    answer: '$-3.69$'
    wrong: ['$0.025$', '$0.095$', '$-1.11$']
    why: 'The log of a product is the sum of the logs: $2\log 0.5 + \log 0.1 = -1.39 - 2.30 = -3.69$, which is $\log 0.025$.'
  - kind: apply
    q: 'In the Bayes widget, you lower the false alarms from 5% to 1% and leave the other two sliders at 1% and 90%. What happens to P(phish | flag)?'
    answer: 'It rises from about 0.15 to about 0.48'
    wrong: ['It stays at about 0.15, since the catch rate didn''t change', 'It rises from about 0.15 to about 0.90', 'It falls, because fewer emails get flagged']
    why: 'The flagged legit emails drop from 0.0495 to 0.0099 of all email, so the 0.009 that''s phishing becomes $0.009 / 0.0189 \approx 0.48$ of the flagged pile.'
---

::: why
Instead of one answer, a language model outputs a list of chances, one for every possible next *token* (a word or a piece of a word).
Scoring the model, picking its words, and rewarding it are all arithmetic on those lists.
The arithmetic is small, and two examples carry it here: a six-sided die and a phishing filter.
:::

## Random variables and distributions

Roll a fair die and call the result $X$.
$X$ is a *random variable*: a number that comes out of a random process.

Its *distribution* lists every value it can take, with the chance of each.
For the die that's $P(X = k) = 1/6$ for each face $k$ from 1 to 6.
Read $P(X = k)$ as "the probability that $X$ comes out as $k$."

Two rules always hold: every probability is between 0 and 1, and all of them add up to 1, because some outcome always happens.

The outcomes don't have to be numbers: after "I'd like a cup of", a model might give tea 0.5, coffee 0.4 and water 0.1.
That's a *categorical distribution*: one probability for each label in a fixed set.
A language model makes one of these at every position, and the labels are all the tokens it knows (unit 11 builds it).

Some values are smooth measurements, like a person's height or a model's raw score, and for these the distribution is a curve called a *density*, written $p(x)$.
The chance of landing in a range is the area under the curve over that range, and the total area is 1, which is the "adds up to 1" rule again.
The chance of one exact value, like exactly 170.000… cm, is 0, because a single point has no width.

The density you'll see most is the *normal distribution*, the bell curve.
Its formula uses one number you may not have met, $e \approx 2.718$, and all you need to know about $e$ here is how its powers behave.
$e^0 = 1$, and $e$ raised to a negative number is a positive number below 1 that shrinks toward 0 as the power gets more negative ($e^{-1} \approx 0.37$, $e^{-5} \approx 0.007$).
So $e^{-(\text{something squared})}$ is 1 when the something is 0 and fades toward 0 on both sides, which is the bell shape.
Here is the full formula, though you won't need to compute it by hand:

$$
p(x) = \frac{1}{\sigma\sqrt{2\pi}}\; e^{-(x - \mu)^2 / (2\sigma^2)}
$$

::: formula
$e \approx 2.718$ is the number just introduced, and $\pi \approx 3.14$ is the usual pi.
Read the exponent from the inside out: $(x - \mu)/\sigma$ is how far $x$ is from the center, counted in widths.
Squaring it, halving it and putting a minus sign in front means the curve is highest at $x = \mu$ and falls off fast as you move away in either direction.
The factor in front, $1/(\sigma\sqrt{2\pi})$, is only there to make the total area come out to 1, and a wider bell is lower, so the area stays the same.
:::

It has two settings: $\mu$ (mu) is the center of the bell, and $\sigma$ (sigma) is its width.
The next section names them properly as the mean and the standard deviation.

The usual shorthand is $\mathcal{N}(\mu, \sigma^2)$.
"$X \sim \mathcal{N}(0, 3^2)$" reads "$X$ is drawn from a normal distribution centered at 0 with width 3."
Watch out: the second number is $\sigma$ squared, not $\sigma$.
About 68% of values land within one $\sigma$ of the center, and about 95% land within two.

::: eli5
A distribution gives every possible outcome a chance, and the chances always add up to 1.
After "I'd like a cup of", a model might give tea 0.5, coffee 0.4 and water 0.1.
A language model makes one of these for every next token it writes.
:::

## Expectation, spread and sampling

The *expectation* of a random variable, also called its *mean*, is a weighted average.
Multiply each value by its chance, then add:

$$
\mathbb{E}[X] = \sum_x x \, P(X = x)
$$

::: formula
The $\sum_x$ means "add this up over every value $x$ that $X$ can take."
Each term is a value times how likely it is, so likely values pull the answer toward themselves and unlikely ones barely count.
:::

For the die every face has weight $1/6$, so $\mathbb{E}[X] = (1 + 2 + 3 + 4 + 5 + 6)/6 = 3.5$.
You can never roll a 3.5, which shows the mean doesn't have to be a possible value: it's the number the average of many rolls settles toward.

The same sum works for anything computed from $X$.
Swap the value $x$ for $f(x)$ and you get $\mathbb{E}[f(X)] = \sum_x f(x)\,P(X = x)$, the average of $f$ over the distribution.
In unit 15 the outcome is an action and $f$ is the reward it earns, and training pushes the expected reward up.

The mean tells you the center but not how spread out the values are: a variable that's always 3.5 has the same mean as the die.
The *variance* measures spread as the average squared distance from the mean:

$$
\mathrm{Var}(X) = \mathbb{E}\big[(X - \mathbb{E}[X])^2\big]
$$

::: formula
Inside the brackets, $X - \mathbb{E}[X]$ is how far one outcome lands from the mean.
Squaring makes misses on both sides count as positive, and the outer $\mathbb{E}$ averages those squares with the same probability weights as before.
:::

For the die the squared distances from 3.5 are $6.25, 2.25, 0.25, 0.25, 2.25, 6.25$, and their average is $17.5 / 6 \approx 2.92$.
Squaring also squares the units, so we take the square root to get the *standard deviation*, $\sigma = \sqrt{2.92} \approx 1.71$, which is back in normal units.
That's the same $\sigma$ as the [normal distribution's width](#random-variables-and-distributions).

Drawing a value at random from a distribution is called *sampling*.
Sometimes you can't add up every outcome to find a mean, because there are too many, and the fix is a *Monte Carlo estimate*: take many samples and average them.
Roll the die $N$ times, average the results, and you have an estimate of $\mathbb{E}[X]$ that gets closer to 3.5 the more you roll.

How much closer?
Each roll misses 3.5 by some amount, sometimes high and sometimes low, and when you average many rolls, the high misses and low misses partly cancel.
They don't cancel completely, though, because nothing forces them to balance.
If the samples don't influence each other (independent, defined in the next section), a standard result says the leftover miss of the average shrinks with the square root of the number of samples.
The average of $N$ samples misses the true mean by a typical amount of

$$
\frac{\sigma}{\sqrt{N}}
$$

where $\sigma$ is the standard deviation of a single sample.
More samples give a steadier average, but only by the square root.
With 100 rolls the average typically misses 3.5 by about $1.71 / 10 = 0.17$, and with 10,000 rolls by about 0.017.
So 100 times more samples buys only 10 times more accuracy.

<figure class="widget demo" id="demo-montecarlo"></figure>

For a die you'd skip all this and do the sum, but for a language model you can't, because the possible replies to one prompt are every sequence of tokens, far too many to list.
So expected values over replies are always estimated from samples.

Now roll it yourself, and try the loaded die.

<figure class="widget" id="dice">
<figcaption>On the left, blue bars show the share of rolls that landed on each face, and orange ticks mark the true chances. On the right, the blue running average closes in on E[X] (orange) as rolls pile up on a log scale. The green funnel is E[X] ± σ/√N, the typical miss. Roll once a few times, press Play, then switch to a die that lands on 6 half the time.</figcaption>
</figure>

The loaded die has $\mathbb{E}[X] = 4.5$ and $\sigma \approx 1.80$, so its funnel is a little wider and centered higher.
On the log axis, every tenfold step in rolls narrows the funnel by the same factor, $\sqrt{10} \approx 3.2$.
After 10,000 rolls the typical miss is 0.017 for the fair die and 0.018 for the loaded one.

::: eli5
The mean is a weighted average, so a fair die averages 3.5 even though you can never roll one.
When there are too many outcomes to add up, you average random samples instead, and the estimate sharpens only slowly as samples pile up.
For a language model, whose possible replies can't all be listed, that's the only practical way.
:::

## Conditional probability and Bayes' rule

Now the phishing filter: 1% of the email it sees is phishing.
It flags 90% of the phishing, and it also flags 5% of the legit email by mistake.

Each email has two facts attached: phishing or legit, and flagged or not.
The *joint probability* $P(A, B)$ is the chance that $A$ and $B$ both happen.
The four combinations cover every email, so their joint probabilities add up to 1:

|          | flagged | not flagged | total |
|----------|--------:|------------:|------:|
| phishing |  0.009  |    0.001    |  0.01 |
| legit    |  0.0495 |    0.9405   |  0.99 |
| total    |  0.0585 |    0.9415   |  1    |

A *conditional probability* $P(A \mid B)$ is the chance of $A$ given that $B$ happened (read the bar as "given").
The easy way to think about it is to throw away every case where $B$ didn't happen, then ask what share of the cases left over are $A$.

$$
P(A \mid B) = \frac{P(A, B)}{P(B)}
$$

::: formula
The numerator is the share of all cases where both happen, and dividing by $P(B)$ rescales it so that "every case where $B$ happened" counts as the whole.
:::

In the table, that means staying inside one row or column: $P(\text{flag} \mid \text{phish}) = 0.009 / 0.01 = 0.9$, the catch rate.
Rearranged, $P(A, B) = P(A \mid B)\,P(B)$, which is how I filled in the table: 90% of the 1% is 0.009.

Two events are *independent* when knowing one tells you nothing about the other, $P(A \mid B) = P(A)$.
Then the joint probability is the product, $P(A, B) = P(A)\,P(B)$.
Two dice are independent, so the chance both show 6 is $1/6 \times 1/6 = 1/36$.
Flags and phishing are not independent, and shouldn't be: 5.85% of all email gets flagged, but 90% of phishing does.

Often you know one conditional but need the reverse.
The filter's maker can tell you the catch rate, $P(\text{flag} \mid \text{phish})$, but when an email gets flagged, you care about the opposite: how likely is it phishing?
That's $P(\text{phish} \mid \text{flag})$, and *Bayes' rule* flips one into the other.
The joint probability can be split either way, $P(A \mid B)\,P(B) = P(B \mid A)\,P(A)$, and dividing both sides by $P(B)$ gives the rule:

$$
P(A \mid B) = \frac{P(B \mid A)\,P(A)}{P(B)}
$$

::: formula
$P(A)$ is what you'd believe before seeing $B$, and $P(A \mid B)$ is what you believe after.
$P(B \mid A)$ says how likely the evidence is when $A$ is true, and $P(B)$ is how likely the evidence is overall.
:::

$P(A)$ is the *prior*, your belief before the evidence, and $P(A \mid B)$ is the *posterior*, your belief after it.
The formula is easiest to follow with counts instead of percentages.

<figure class="widget demo" id="demo-bayes"></figure>

Here is the same answer from the formula, where $P(\text{flag})$ is the "flagged" column total, the flagged phishing plus the flagged legit:

$$
\begin{aligned}
P(\text{phish} \mid \text{flag}) &= \frac{0.9 \times 0.01}{0.9 \times 0.01 + 0.05 \times 0.99} \\
&= \frac{0.009}{0.0585} \approx 0.154
\end{aligned}
$$

So a flagged email is phishing only about 15% of the time, even though the filter catches 90% of phishing.
This is called the *base-rate trap*: when the thing you hunt for is rare, a small false-alarm rate hits a huge pile of normal items.
The 5% false-alarm rate applies to 99 times as many emails as the 90% catch rate does, so most alarms are false.

Change the three rates yourself and watch the flagged pile change.

<figure class="widget" id="bayes">
<figcaption>Each square is one of 1,000 emails, with counts rounded to whole emails. Orange squares are phishing, blue ones are legit emails the filter flagged, and faint ones were not flagged. The outline marks the flagged pile, and the bar under it shows P(phish | flag) as its orange share. The sliders set the base rate P(phish), the catch rate P(flag | phish) and the false alarms P(flag | legit). Raise the base rate and watch the orange share grow.</figcaption>
</figure>

::: eli5
Bayes' rule turns "how often is phishing flagged?" into "how often is a flagged email phishing?"
They can be far apart, because phishing is rare and a small false-alarm rate hits a huge pile of normal mail.
So when the thing you hunt for is rare, most alarms are false, which is called the base-rate trap.
:::

## Why models work in log-probabilities

The rearranged conditional formula, $P(A, B) = P(A \mid B)\,P(B)$ from [the previous section](#conditional-probability-and-bayes-rule), chains.
The probability of a sequence is the probability of the first item, times the probability of the second given the first, and so on.
For a text of tokens $x_1, \dots, x_n$:

$$
P(x_1, \dots, x_n) = P(x_1)\; P(x_2 \mid x_1) \cdots P(x_n \mid x_1, \dots, x_{n-1})
$$

::: formula
Each factor is the probability of token $x_t$ given every token before it.
:::

Each factor is one next-token prediction, which is what a language model outputs, so multiplying its predictions along a text gives the probability of the text.
If the model gives "of" probability 0.6 after "I'd like a cup" and "tea" probability 0.5 after "I'd like a cup of", the two tokens together get $0.6 \times 0.5 = 0.3$.

Why does the rule chain?
Apply it to three tokens, treating "the first two tokens" as one event $B$ and the third as $A$: $P(x_1, x_2, x_3) = P(x_3 \mid x_1, x_2)\,P(x_1, x_2)$.
Then split $P(x_1, x_2)$ the same way, into $P(x_2 \mid x_1)\,P(x_1)$.
Each split peels one token off the end, so any length works.

A real reply is hundreds or thousands of tokens, and every factor is below 1, so the product shrinks very fast.
A 1,000-token text where every token got probability 0.5 has probability about $9.3 \times 10^{-302}$.
At 2,000 tokens the product drops below the smallest number a 64-bit float can hold (about $5 \times 10^{-324}$) and comes out as exactly 0.
This is called *underflow*: the text didn't become impossible, but the computer can't store its probability.

The fix is the *logarithm*, or log, and the log of a number asks: what power do I raise $e$ to, to get this number?
So $\log e^3 = 3$, $\log 1 = 0$ because $e^0 = 1$, and $\log 0.5 \approx -0.69$ because $e^{-0.69} \approx 0.5$.
This is the *natural log*, and other bases exist, but ML code means base $e$ unless it says otherwise.

Logs turn multiplication into addition, because multiplying powers of the same number adds the exponents: $e^a \times e^b = e^{a + b}$.
So if $p = e^a$ and $q = e^b$, then $\log(pq) = a + b = \log p + \log q$.
That's the trick: the log of a product is the sum of the logs.
Applied to the chain above:

$$
\log P(x_1, \dots, x_n) = \sum_{t=1}^{n} \log P(x_t \mid x_1, \dots, x_{t-1})
$$

::: formula
Each term is the log of one next-token probability, and the sum adds them up over the $n$ tokens.
Logs here are natural logs (base $e$).
:::

The log of a probability is called a *log-probability*.
A probability between 0 and 1 has a log between $-\infty$ and 0, with $\log 1 = 0$ and $\log 0.5 \approx -0.69$.
Numbers below 1 have negative logs, because you need a negative power of $e$ to get them.
The 2,000-token text's log-probability is $2000 \times \log 0.5 \approx -1386.3$, an ordinary number.

<figure class="widget demo" id="demo-logprob"></figure>

The log also only goes up when its input goes up, so if text A beats text B in probability, A also beats B in log-probability, and the ranking stays the same.

That's why ML code rarely handles the raw probability of a text.
Libraries return log-probabilities, and unit 11's training loss is the average of $-\log p$ over the tokens.

::: eli5
A long text's probability is thousands of small numbers multiplied together, and it gets so tiny the computer stores it as 0.
Taking logs turns that product into a sum of ordinary negative numbers without changing which text ranks higher, which is why libraries return log-probabilities.
:::

## Worked example

```python
import numpy as np

faces = np.arange(1, 7)
p = np.full(6, 1 / 6)                      # a fair die
mean = np.sum(faces * p)                   # E[X]
var = np.sum((faces - mean) ** 2 * p)      # Var(X)
print(p.sum(), mean, var, np.sqrt(var))

# Average N rolls, 1,000 separate times, and measure how spread out the averages are.
rng = np.random.default_rng(0)
for n in [10, 100, 1_000, 10_000]:
    averages = rng.integers(1, 7, size=(1_000, n)).mean(axis=1)
    print(n, averages[0], averages.std(), np.sqrt(var / n))

# Share of N(0, 3^2) samples within one and two standard deviations of the mean.
x = rng.normal(0, 3, size=100_000)
print(np.mean(np.abs(x) < 3), np.mean(np.abs(x) < 6))

# Bayes: 1% of emails are phishing; the filter flags 90% of those and 5% of the rest.
p_phish, p_flag_if_phish, p_flag_if_legit = 0.01, 0.90, 0.05
p_flag = p_flag_if_phish * p_phish + p_flag_if_legit * (1 - p_phish)
print(p_flag, p_flag_if_phish * p_phish / p_flag)

# A 2,000-token text where the model gave every token probability 0.5.
probs = np.full(2_000, 0.5)
print(np.prod(probs[:1_000]), np.prod(probs), np.sum(np.log(probs)))
```

```
0.9999999999999999 3.5 2.9166666666666665 1.707825127659933
10 2.8 0.5328130535187741 0.5400617248673216
100 3.66 0.17209417305649835 0.1707825127659933
1000 3.553 0.0541584607979215 0.05400617248673217
10000 3.4994 0.016719667909381453 0.01707825127659933
0.68498 0.95433
0.0585 0.15384615384615385
9.332636185032189e-302 0.0 -1386.2943611198907
```

In each sample-size row, the second number is one run's average, the third is how spread out the 1,000 averages were, and the fourth is $\sigma / \sqrt{N}$.
The last two agree to within a few percent at every size, and each tenfold increase in rolls shrinks them by about $\sqrt{10} \approx 3.2$.
The first line's `0.9999999999999999` is six copies of $1/6$ added up in floating point, and the last line shows the product of 2,000 halves underflowing to 0 while the sum of their logs stays at $-1386.29$.

::: real-world
- **Alert fatigue.** A security team that watches for rare attacks sees the base-rate trap every day. Even a good detector produces mostly false alarms, so analysts ask how many flags are real, not only how many attacks get caught.
- **Medical screening.** A positive result on a screening test for a rare disease is often a false alarm, for the same reason. Doctors follow up with a second test.
- **Chatbot settings.** The "temperature" setting on a chatbot reshapes the token distribution before the model samples from it (unit 14). APIs that return "logprobs" are handing you the log-probabilities from this unit.
:::

## Recap

A language model outputs a probability distribution over tokens, and it scores a text by chaining conditional probabilities.
We add log-probabilities because multiplying thousands of small numbers underflows to zero.
Bayes' rule shows the base-rate trap: when the thing you detect is rare, most alerts are false, even with a good detector, which matters for any security classifier.

::: terms
Random variable, $X$
:   A number that comes from a random process.

Distribution
:   Every possible value with its chance. Chances are 0 to 1 and add up to 1.

Categorical distribution
:   One chance per label. A language model makes one per position.

Density, $p(x)$
:   For smooth values. The chance of a range is the area under the curve.

Normal distribution, $\mathcal{N}(\mu, \sigma^2)$
:   The bell curve. About 68% of values land within $1\sigma$ and 95% within $2\sigma$.

Expectation (mean), $\mathbb{E}[X]$
:   The weighted average of the values.

Variance and standard deviation, $\sigma$
:   How spread out the values are. $\sigma$ is the square root of the variance.

Monte Carlo estimate
:   Average many samples to estimate a mean. The error shrinks like $\sigma / \sqrt{N}$.

Conditional probability, $P(A \mid B)$
:   The chance of $A$, counting only cases where $B$ happened.

Independence
:   Knowing $B$ doesn't change the chance of $A$, so you can multiply.

Bayes' rule
:   Turns $P(B \mid A)$ into $P(A \mid B)$. It updates a prior into a posterior.

Log-probability
:   The log of a chance. Sums of logs replace products and avoid underflow.
:::

## Keep going

### Where this shows up later

- Unit 5: logistic regression outputs the probability of a yes/no class, and its loss is a negative log-probability.
- Unit 7: a test score is an average over test examples, so a small test set gives a noisy score, with the same $\sigma / \sqrt{N}$ behavior.
- Unit 11: softmax turns a model's scores into a categorical distribution over tokens, and the loss is the average $-\log p$ of the correct token.
- Unit 14: generating text means sampling from that distribution, one token at a time.
- Unit 15: reinforcement learning maximizes an expected reward, estimated by averaging over sampled actions.
- Unit 16: the Bradley-Terry model gives the probability that people prefer one answer over another.

### Go deeper

- [Seeing Theory](https://seeing-theory.brown.edu/), chapters 1 and 2 (Basic Probability, Compound Probability): interactive versions of expectation, variance and conditional probability, including a die whose running average converges like the one above.
- 3Blue1Brown's [Bayes' theorem](https://www.3blue1brown.com/lessons/bayes-theorem): Bayes' rule as areas of a square, and why thinking in counts ("4 out of 24") makes it click.
- [Mathematics for Machine Learning](https://mml-book.github.io/), chapter 6, sections 6.2 to 6.5: distributions, the sum and product rules, Bayes' theorem, expectations and variances, and the Gaussian, done more formally.
