---
title: Vectors and dot products
subtitle: Lists of numbers, and the one operation that compares them.
unit: 1
section: Math
minutes: 45
scripts: [widgets.js]
quiz:
  - kind: term
    q: 'What is a vector, the way this course uses the word?'
    answer: 'An ordered list of numbers'
    wrong: ['A single number with a direction attached', 'A grid of numbers with rows and columns', 'A set of numbers where order doesn''t matter']
    why: 'Order matters: $(3, 1)$ and $(1, 3)$ are different vectors. A grid of numbers is a matrix.'
  - kind: term
    q: 'What does the dot product of two vectors give you?'
    answer: 'One number: the products of matching entries, added up'
    wrong: ['A new vector of the products of matching entries', 'The angle between the two vectors', 'A matrix with one row per entry']
    why: '$a \cdot b = a_1 b_1 + \cdots + a_n b_n$ is a single number. The angle is related to it, but you have to divide the lengths out first.'
  - kind: term
    q: 'What does cosine similarity measure?'
    answer: 'How closely two vectors point the same way, ignoring their lengths'
    wrong: ['How far apart the tips of the two arrows are', 'The product of the two lengths', 'How many entries the two vectors share']
    why: 'It''s $a \cdot b$ divided by both lengths, so only the angle is left. It runs from −1 to 1.'
  - kind: term
    q: 'What does $\|a\|$ mean?'
    answer: 'The length of $a$'
    wrong: ['The absolute value of each entry of $a$', 'The number of entries in $a$', 'The sum of the entries of $a$']
    why: '$\|a\| = \sqrt{a_1^2 + \cdots + a_n^2}$, the length of the arrow, from Pythagoras.'
  - kind: term
    q: 'In the matrix-vector product $Wa$, what is each entry of the result?'
    answer: 'One row of $W$ dotted with $a$'
    wrong: ['One column of $W$ dotted with $a$', 'One entry of $W$ times one entry of $a$', 'The sum of all of $W$ times $a$']
    why: 'A matrix times a vector is a stack of dot products, one per row of the matrix.'
  - kind: apply
    q: 'What is $(2, -1) \cdot (3, 4)$?'
    answer: '$2$'
    wrong: ['$10$', '$-2$', '$(6, -4)$']
    why: '$2 \cdot 3 + (-1) \cdot 4 = 6 - 4 = 2$. The answer is one number, not a vector.'
  - kind: apply
    q: 'Two nonzero vectors have a dot product of 0. What is the angle between them?'
    answer: '90°'
    wrong: ['0°', '180°', '45°']
    why: 'The cosine is 0 only at 90°, so the vectors are perpendicular and neither casts a shadow on the other.'
  - kind: apply
    q: 'What is the length of $(3, 4)$?'
    answer: '$5$'
    wrong: ['$7$', '$25$', '$12$']
    why: '$\sqrt{3^2 + 4^2} = \sqrt{25} = 5$.'
  - kind: apply
    q: '$W$ is $3 \times 2$. What can you multiply it by, and what comes out?'
    answer: 'A vector with 2 entries, giving a vector with 3 entries'
    wrong: ['A vector with 3 entries, giving a vector with 2 entries', 'A vector with 3 entries, giving a vector with 3 entries', 'Any vector, giving 6 entries']
    why: 'The number of columns of $W$ (2) has to match the vector''s length, and there''s one output per row (3).'
  - kind: apply
    q: 'Vector $b$ points almost exactly opposite to $a$. What sign does $a \cdot b$ have?'
    answer: 'Negative'
    wrong: ['Positive', 'Zero', 'It depends only on the lengths']
    why: 'Past 90° the cosine is negative: $b$''s shadow lands behind the origin on the line through $a$.'
  - kind: apply
    q: 'What is $Wa$ for $W$ with rows $(1, 0)$ and $(0, 2)$, and $a = (3, 1)$?'
    answer: '$(3, 2)$'
    wrong: ['$(3, 1)$', '$(1, 6)$', '$5$']
    why: 'Row 1 gives $(1, 0) \cdot (3, 1) = 3$ and row 2 gives $(0, 2) \cdot (3, 1) = 2$.'
  - kind: apply
    q: 'Two pairs of word embeddings have cosine similarities 0.9 and 0.1. What does that tell you?'
    answer: 'The first pair points in much more similar directions'
    wrong: ['The first pair''s vectors are 9 times longer', 'The second pair''s vectors are closer in length', 'The first pair has more entries']
    why: 'Cosine similarity ignores length and only compares direction. Unit 10 shows real examples from GPT-2.'
---

::: why
A computer can't read a word or look at a house.
It can only work with numbers.
So the first step in machine learning is always the same: turn each thing into a list of numbers.
Then the model needs a way to compare two lists.
That tool is the dot product, and it shows up in every unit after this one.
:::

## A vector is a list of numbers

A *vector* is an ordered list of numbers, like $a = (3, 1)$.
"Ordered" means each position has a job, so $(3, 1)$ and $(1, 3)$ are different vectors.

There are two ways to picture a vector.
Both describe the same thing.

- **As an arrow.** The vector $(3, 1)$ means: start at the origin, go 3 steps right, then 1 step up.
- **As a list of measurements.** A house could be (2,000 square feet, 3 bedrooms, 15 years old).

The arrow picture only works for 2 or 3 numbers.
Real models use vectors with hundreds or thousands of numbers.
You can't draw those, but the math works the same way.
In unit 10 every word gets a vector, and nobody decides what each position means.
Training works that out.

You can do simple math with vectors.
To add two vectors, add the matching parts: $(3, 1) + (1, 2) = (4, 3)$.
To scale a vector, multiply every part by the same number: $2 \cdot (3, 1) = (6, 2)$.

The *length* of a vector is how long its arrow is.
It's written $\|a\|$, and people also call it the *norm*.
To find it, use the Pythagorean theorem from geometry class:

$$
\|a\| = \sqrt{a_1^2 + a_2^2 + \cdots + a_n^2}
$$

::: formula
Here $a_1, a_2, \dots, a_n$ are the entries of $a$ and $n$ is how many there are.
For two entries this is Pythagoras for a right triangle with sides $a_1$ and $a_2$, and the same recipe works for any number of entries.
:::

Square each part, add the squares, and take the square root.
So $\|(3, 4)\| = \sqrt{9 + 16} = 5$, and $\|(3, 1)\| = \sqrt{9 + 1} = \sqrt{10} \approx 3.16$.

Why does the same recipe work past two entries?
Take $(3, 4, 12)$ in 3D.
The floor part, $(3, 4)$, has length 5 by the 2D rule.
That length and the height 12 make another right triangle, so the full length is $\sqrt{5^2 + 12^2} = \sqrt{9 + 16 + 144} = 13$.
Each new entry adds one more right triangle, which is one more square under the root.

::: eli5
A vector is a row of labeled boxes with a number in each one, like "3 steps right, 1 step up."
Swap the boxes and you get different directions, so the order matters.
Its length is how far you end up from where you started.
:::

## The dot product

The *dot product* answers one question: how much do two vectors point the same way?
The recipe is short.
Multiply the matching parts, then add everything up:

$$
a \cdot b = a_1 b_1 + a_2 b_2 + \cdots + a_n b_n
$$

::: formula
Each term $a_i b_i$ is the $i$-th entry of $a$ times the $i$-th entry of $b$, and the sum runs over all $n$ positions.
:::

Both vectors need the same number of entries.
For $a = (3, 1)$ and $b = (1, 2)$ that's $3 \cdot 1 + 1 \cdot 2 = 5$.
The answer is a single number, not a list.

The formula is easy.
What it means took me longer.
The picture that helped is a shadow.
Shine a light straight down onto the line that $a$ sits on.
Vector $b$ casts a shadow on that line.
A long shadow in $a$'s direction means a big positive dot product.
No shadow means zero.
A shadow that falls backward means a negative number.

<figure class="widget demo" id="demo-dot"></figure>

To turn the shadow into a formula we need one tool from trigonometry, the *cosine*.
Draw an arrow of length 1 at some angle $\theta$ (theta) above the horizontal line.
The cosine of $\theta$, written $\cos\theta$, is the length of that arrow's shadow on the horizontal line.

- At 0° the arrow lies flat on the line, so its shadow is the whole arrow: $\cos 0° = 1$.
- At 90° the arrow points straight up, so it has no shadow: $\cos 90° = 0$.
- At 180° the arrow lies flat but points backward: $\cos 180° = -1$.
- In between, the shadow shrinks smoothly. For example, $\cos 60° = 0.5$.

A longer arrow casts a proportionally longer shadow.
So if $b$ has length $\|b\|$ and sits at angle $\theta$ from $a$, its shadow on $a$'s line has length $\|b\|\cos\theta$.

Here is the fact that ties the two pictures together.
The dot product equals the length of $a$ times the length of $b$'s shadow on it:

$$
a \cdot b = \|a\|\,\|b\|\cos\theta
$$

::: formula
The first two factors are the [lengths](#a-vector-is-a-list-of-numbers) of $a$ and $b$, and $\theta$ is the angle between the two arrows.
Lengths are never negative, so the sign of the dot product comes entirely from $\cos\theta$.
:::

Proving that this matches the multiply-and-add recipe takes a page of algebra (the law of cosines), so here's a check instead.
Let $a = (1, 0)$, which lies on the horizontal line with length 1.
Let $b = (0.5, 0.87)$, which is an arrow of length 1 at 60°.
The recipe gives $1 \cdot 0.5 + 0 \cdot 0.87 = 0.5$.
The shadow formula gives $1 \cdot 1 \cdot \cos 60° = 0.5$.
They agree, and they agree for any pair you try.

This is why the sign of the dot product tells you the direction.
It's positive when the vectors point the same way, zero at a right angle, and negative when they point apart.

Now try it yourself.
Turn $b$ and change its length, and watch the shadow and the number move together.

<figure class="widget" id="dot-product">
<figcaption>The orange segment is b's shadow on the line through a. Its signed length times |a| is the dot product. Drag the sliders, or let b rotate and watch the sign flip as b passes 90° from a.</figcaption>
</figure>

::: eli5
Two kids each point somewhere.
The dot product is one number for how much they agree.
It's big when they point the same way, zero when one points sideways to the other, and negative when they point in opposite directions.
:::

## Cosine similarity

The dot product has one problem.
It grows when the vectors get longer, so a very long vector gets a big dot product with almost anything.
To compare direction only, divide by both lengths:

$$
\cos\theta = \frac{a \cdot b}{\|a\|\,\|b\|}
$$

::: formula
This is the second formula for $a \cdot b$ above, solved for $\cos\theta$.
The numerator is the dot product, and the denominator is the product of the two lengths, which cancels out how long the arrows are.
:::

This ratio is called *cosine similarity*.
It always sits between −1 and 1.

- **1** means same direction (very similar).
- **0** means a right angle (unrelated).
- **−1** means opposite directions.

It's the standard way to ask "do these two things mean something similar?", which comes up in unit 10.

::: eli5
A shout and a whisper can say the same words.
Cosine similarity ignores how loud each one is and only checks whether they're saying the same thing.
For arrows, it ignores how long they are and only checks whether they point the same way.
:::

## A matrix is a stack of dot products

A *matrix* is a grid of numbers.
One with $m$ rows and $n$ columns is called $m \times n$, so a $3 \times 2$ matrix has 3 rows and 2 columns.

To multiply a matrix $W$ by a vector $a$, take each row of $W$ and dot it with $a$.
Each answer becomes one number in the output.
Watch it happen one row at a time.

<figure class="widget demo" id="demo-matrix"></figure>

So you can read $Wa$ as "score $a$ against every row of $W$."
Each row works like a detector.
It has its own direction, and its output says how much $a$ points that way.
A layer of a neural network (unit 8) is exactly this, followed by a simple function applied to each output.

There is one shape rule: the number of columns in $W$ has to equal the number of entries in $a$.
A $3 \times 2$ matrix takes 2 numbers in and gives 3 numbers out.
A $3 \times 2$ matrix times a 3-entry vector doesn't work at all.
Most of the shape errors you'll hit in NumPy or PyTorch come from breaking this rule.

::: eli5
A matrix is a row of judges, and each judge has a favorite direction.
Show them a vector, and each judge holds up one score for how close it is to their favorite.
The list of scores is the answer.
:::

## Worked example

```python
import numpy as np

a = np.array([3.0, 1.0])
b = np.array([1.0, 2.0])

print(a @ b)                                  # dot product
print(np.linalg.norm(a), np.linalg.norm(b))   # lengths

cos = a @ b / (np.linalg.norm(a) * np.linalg.norm(b))
print(cos, np.degrees(np.arccos(cos)))        # cosine and the angle it implies

W = np.array([[2.0,  0.0],
              [1.0,  1.0],
              [0.0, -1.0]])
print(W @ a)                                  # one dot product per row of W
```

```
5.0
3.1622776601683795 2.23606797749979
0.7071067811865475 45.00000000000001
[ 6.  4. -1.]
```

The angle comes out to 45° (the trailing `...01` is floating-point rounding): the cosine is $5 / (\sqrt{10}\sqrt{5}) = 5 / \sqrt{50} = 1/\sqrt{2}$.
In NumPy, `@` is the dot product for two vectors and matrix multiplication when one side is a matrix.

::: real-world
- **Search and chatbots.** A search tool turns your question and every document into vectors, then ranks the documents by cosine similarity to the question. That's how it finds text that means the same thing without sharing the same words.
- **Recommendations.** A music or shopping app keeps one vector for you and one for each item. A high dot product means "this person will probably like this."
- **Shape errors.** When PyTorch says the shapes of two matrices cannot be multiplied, it's telling you the columns of one don't match the entries of the other.
:::

## Where this shows up later

- Unit 8: a neural network layer is a matrix times a vector, plus a bias, passed through a nonlinearity.
- Unit 10: word embeddings are vectors, and cosine similarity is how you compare them.
- Unit 12: attention scores are dot products between a "query" vector and a set of "key" vectors. That unit is mostly this one plus a softmax.

::: review
Vector
:   An ordered list of numbers. Picture it as an arrow.

Length (norm), $\|a\|$
:   How long the arrow is, found with the Pythagorean theorem.

Dot product, $a \cdot b$
:   Multiply matching parts and add. One number: positive means the vectors point the same way, zero means a right angle, negative means they point apart.

Cosine similarity
:   The dot product divided by both lengths. It measures direction only, from −1 to 1.

Matrix
:   A grid of numbers with $m$ rows and $n$ columns.

Matrix-vector product, $Wa$
:   One dot product per row of $W$. The columns of $W$ must equal the length of $a$.
:::

::: say
Models represent words and data as vectors.
The dot product measures how much two vectors point the same way.
Cosine similarity divides out the lengths, so it compares direction only.
A neural network layer is a matrix times a vector, which is one dot product per row.
:::

## Self-test

<details>
<summary>What is (2, −1, 3) · (1, 4, 0)?</summary>

$2 \cdot 1 + (-1) \cdot 4 + 3 \cdot 0 = -2$.
It's negative, so the two vectors point more away from each other than toward.

</details>

<details>
<summary>Two nonzero vectors have a dot product of 0. What does that tell you?</summary>

They're perpendicular.
Neither one casts any shadow on the other.

</details>

<details>
<summary>Why does cosine similarity divide by both lengths?</summary>

So it only measures direction.
Without it, a long vector would look similar to everything just for being long.

</details>

<details>
<summary>W is 3 × 2 and x has 2 entries. What shape is Wx, and what is its second entry?</summary>

$Wx$ has 3 entries.
The second one is the second row of $W$ dotted with $x$.

</details>

<details>
<summary>In the widget, the dot product hits zero twice per lap. Where, and why does its sign flip there?</summary>

When $b$ is 90° away from $a$ on either side.
At that point the shadow shrinks to nothing, and as $b$ keeps rotating it starts landing on the other side of the origin.

</details>

::: done-when
- You can compute a dot product and a cosine similarity by hand for small vectors.
- You can explain with the shadow picture why the dot product goes negative when two vectors point apart.
- Given the shapes of a matrix and a vector, you can say whether they multiply and what shape comes out.
:::

## Go deeper

- 3Blue1Brown's Essence of Linear Algebra: [vectors](https://www.3blue1brown.com/lessons/vectors), [matrices as transformations](https://www.3blue1brown.com/lessons/linear-transformations), and [dot products](https://www.3blue1brown.com/lessons/dot-products). The best visual intuition for this material that I know of.
- [Mathematics for Machine Learning](https://mml-book.github.io/), chapter 3, sections 3.1 to 3.4: norms, inner products, lengths and angles, done more formally.
