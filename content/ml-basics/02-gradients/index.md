---
title: Derivatives and gradients
subtitle: How much the output moves when you nudge an input, and which way is uphill.
unit: 2
section: Math
minutes: 50
scripts: [widgets.js]
quiz:
  - kind: term
    q: 'What does the derivative $f''(x)$ measure?'
    answer: 'The slope of the tangent at $x$, how fast $f$ changes per unit of $x$'
    wrong: ['The slope of the line through the points at $x$ and $x + 1$', 'The height of the curve at $x$', 'The area under the curve from 0 up to $x$']
    why: 'It''s the limit of the secant slope $(f(x + h) - f(x))/h$ as $h$ shrinks to zero, which is the slope of the line that just touches the curve at $x$.'
  - kind: term
    q: 'What is the partial derivative $\partial f / \partial x$ of a function $f(x, y)$?'
    answer: 'How fast $f$ changes as $x$ moves, with $y$ held fixed'
    wrong: ['How fast $f$ changes when $x$ and $y$ move together', 'The derivative of $f$ divided by the number of inputs', 'How fast $x$ changes as $f$ moves, with $y$ held fixed']
    why: 'You treat every other input as a constant. For $x^2 + 3y^2$ the $3y^2$ term drops out and you get $2x$.'
  - kind: term
    q: 'What is the gradient $\nabla f$?'
    answer: 'The vector of all the partial derivatives, one per input'
    wrong: ['The sum of all the partial derivatives', 'The largest of the partial derivatives', 'The point where $f$ is lowest']
    why: 'For $f(x, y) = x^2 + 3y^2$ it''s $(2x, 6y)$. A model with a billion parameters has a gradient with a billion entries.'
  - kind: term
    q: 'What does the length $\|\nabla f\|$ tell you at a point?'
    answer: 'How fast $f$ rises per unit of step in the steepest direction'
    wrong: ['How far the point is from the bottom of the bowl', 'How fast $f$ rises per unit of step along the contour line', 'How many steps it takes to reach the minimum']
    why: '$\nabla f \cdot s = \|\nabla f\|\,\|s\|\cos\varphi$, and for a step of length 1 that''s largest at $\varphi = 0$, where it equals $\|\nabla f\|$.'
  - kind: term
    q: 'With $u = 2w - 3$ and $L = u^2$, what does the chain rule say $\frac{dL}{dw}$ is?'
    answer: '$\frac{dL}{du} \cdot \frac{du}{dw}$'
    wrong: ['$\frac{dL}{du} + \frac{du}{dw}$', '$\frac{dL}{du} \,/\, \frac{du}{dw}$', '$\frac{dL}{du}$ alone']
    why: 'A nudge to $w$ passes through both steps, so the two exchange rates multiply: $2u \cdot 2$.'
  - kind: apply
    q: 'What is the derivative of $2x^3 - 4x$ at $x = 2$?'
    answer: '$20$'
    wrong: ['$24$', '$8$', '$12$']
    why: 'The power rule gives $6x^2 - 4$, and at $x = 2$ that''s $24 - 4 = 20$. The function''s value there is 8.'
  - kind: apply
    q: 'What is the gradient of $f(x, y) = x^2 + 3y^2$ at $(3, -1)$?'
    answer: '$(6, -6)$'
    wrong: ['$(6, 6)$', '$(3, -3)$', '$(9, 3)$']
    why: '$\nabla f = (2x, 6y) = (2 \cdot 3, 6 \cdot (-1)) = (6, -6)$.'
  - kind: apply
    q: 'For $L(w) = (2w - 3)^2$, what is $\frac{dL}{dw}$ at $w = 0$?'
    answer: '$-12$'
    wrong: ['$-6$', '$9$', '$12$']
    why: '$u = 2 \cdot 0 - 3 = -3$, so $\frac{dL}{dw} = 2u \cdot 2 = -12$. Forgetting the inner factor of 2 gives $-6$.'
  - kind: apply
    q: 'Using $f(x + h) \approx f(x) + f''(x)\,h$, about how much does $x^2$ change when $x$ goes from 5 to 5.1?'
    answer: 'About $1$'
    wrong: ['About $0.1$', 'About $0.5$', 'About $26$']
    why: 'The slope at 5 is $2 \cdot 5 = 10$, and $10 \times 0.1 = 1$. The exact change is $26.01 - 25 = 1.01$.'
  - kind: apply
    q: 'At $(1, 1)$ on $f(x, y) = x^2 + 3y^2$, you take a small step along the contour line through that point. To first order, what happens to $f$?'
    answer: 'It stays the same'
    wrong: ['It rises at about 6.32 per unit of step', 'It falls at about 6.32 per unit of step', 'It rises at 2 per unit of step']
    why: 'A step along the contour is perpendicular to the gradient, so $\nabla f \cdot s = 0$.'
  - kind: apply
    q: 'You''re at $(1, 1)$ on $f(x, y) = x^2 + 3y^2$ and want $f$ to drop as fast as possible. Which direction do you step?'
    answer: 'Along $(-2, -6)$'
    wrong: ['Along $(2, 6)$', 'Along $(-1, -1)$, straight at the bottom', 'Along $(6, -2)$']
    why: 'The gradient there is $(2, 6)$, and $-\nabla f$ is the steepest way down. It leans toward $y$ because the bowl is steeper in $y$.'
  - kind: apply
    q: 'A model has 1,000 parameters. How many evaluations of the loss does a full central-difference gradient take?'
    answer: '2,000'
    wrong: ['1,000', '2', '1,000,000']
    why: 'Each parameter gets nudged both ways, $+h$ and $-h$, so two evaluations per parameter. That''s why it''s only used to spot-check.'
---

::: why
Training asks one question over and over: "If I turn this knob a tiny bit, does the loss go up or down, and by how much?"
The knobs are the model's parameters, and the *loss* is one number that says how wrong the model is.
A derivative answers the question for one knob.
A gradient answers it for every knob at the same time.
Without gradients there is no training.
:::

## The slope at a point

A *derivative* tells you how much the output changes when you nudge the input.
On a graph it is the *slope* of the curve.

There's a catch.
A straight line has the same slope everywhere, but a curve doesn't.
Its slope changes from point to point.
And you need two points to measure a slope, so how do you measure it at just one?

Here is the trick.
Take $f(x) = x^2$ and stand at $x = 3$, where $f(3) = 9$.
Pick a second point a small gap $h$ to the right, and measure how much $f$ changed per unit of step:

$$
\frac{f(3 + h) - f(3)}{h}
$$

::: formula
The top is how much $f$ changed, and the bottom is the size of the step, so the ratio is the change per unit of step.
:::

With $h = 1$ that's $(16 - 9)/1 = 7$.
With $h = 0.1$ it's $(9.61 - 9)/0.1 = 6.1$, and with $h = 0.01$ it's $6.01$.
As the gap shrinks, the answer settles on 6.

Each of those numbers is the slope of a line through two points on the curve, called a *secant line*.
Shrink the gap and the secant turns into the *tangent*: the line that just touches the curve at $x = 3$.

<figure class="widget demo" id="demo-secant"></figure>

The tangent's slope is the derivative, written $f'(x)$ or $\frac{df}{dx}$:

$$
f'(x) = \lim_{h \to 0} \frac{f(x + h) - f(x)}{h}
$$

::: formula
This is the same ratio as before at a general point $x$.
The $\lim_{h \to 0}$ in front reads "the value the ratio settles on as $h$ shrinks toward 0," which is what the 7, 6.1, 6.01 sequence was doing.
:::

For $x^2$ you can do the shrinking exactly, with algebra instead of a calculator.
Multiply out the square: $(x + h)^2 = x^2 + 2xh + h^2$.
Subtract $f(x) = x^2$ and the top of the ratio is $2xh + h^2$.
Divide by $h$ and the ratio is exactly $2x + h$.
That matches the numbers above: at $x = 3$ it gave $6 + 1$, $6 + 0.1$ and $6 + 0.01$.
Let $h$ go to zero and you're left with $f'(x) = 2x$.
At $x = 3$ that's 6, which matches the animation.

::: eli5
Walking on a hill, the slope is how steep the ground is right where you're standing.
The derivative is that steepness as a number.
It tells you how much higher or lower you'll be after one tiny step forward.
:::

In practice I use a derivative as an exchange rate.
Nudge the input by a small $h$, and the output moves by about $f'(x)$ times the nudge.

$$
f(x + h) \approx f(x) + f'(x)\,h
$$

::: formula
On the left is the new output after the nudge.
On the right, $f(x)$ is where you started and $f'(x)\,h$ is the exchange rate times the size of the nudge.
The $\approx$ is there because the tangent line only matches the curve near $x$, so the approximation gets better as $h$ gets smaller.
:::

At $x = 3$, a nudge of 0.01 should move $x^2$ by about $6 \times 0.01 = 0.06$.
The exact change is 0.0601.

The sign matters most.
A positive slope means "raise the input and the output goes up."
A negative slope means "raise the input and the output goes down."
At $x = -2$ the slope is $-4$, so increasing $x$ makes $f$ go down.
At $x = 0$ the slope is 0, which is what the bottom of a valley looks like.
Training uses exactly this: find the slope of the loss, then move the knob in the direction that goes down.

<figure class="widget" id="tangent">
<figcaption>The curve is f(x) = x². The blue line is the tangent at x, with slope 2x. The orange line goes through the points at x and x + h, and its slope is the dashed rise divided by the dashed run h. Shrink h and the orange slope closes in on the blue one. Press play to slide x along the curve and watch the blue slope change sign at the bottom.</figcaption>
</figure>

## The rules you need

Doing the limit every time is slow.
A few shortcut rules cover nearly everything in this course.

The *power rule*: the derivative of $x^n$ is $n x^{n-1}$.
Bring the power down in front, then lower the power by 1.
So $x^2$ gives $2x$, which is what the limit gave us above, $x^3$ gives $3x^2$, and $x$ (which is $x^1$) gives $1 \cdot x^0 = 1$.
Each one comes from the same multiply-out-and-shrink algebra; I'll take the rule as given from here on.

Three small rules go with it.
A plain number (a constant) has derivative 0, because it never changes.
A number multiplied in front stays in front.
A sum is handled one piece at a time.
So $x^3 + 5x$ has derivative $3x^2 + 5$.

The *chain rule* handles one function fed into another.
Think of gears.
Gear A turns gear B 2 times per turn, and gear B turns gear C 3 times per turn.
So gear A turns gear C $2 \times 3 = 6$ times per turn.
Rates along a chain multiply.

Here is a real example.
Take a model with a single weight $w$ that predicts $2w$ for an input of 2.
The right answer is 3, and the loss is the squared error

$$
L(w) = (2w - 3)^2
$$

Squaring the gap makes misses in either direction count as positive loss.
The loss is 0 only when $2w = 3$, so the best weight is $w = 1.5$.

You could multiply out the square and use the power rule, but the chain rule is faster and it's the one that scales to big models.
Split the loss into two steps: first $u = 2w - 3$ (the miss), then $L = u^2$ (the squared miss).
Each step has its own exchange rate.

- $u = 2w - 3$: the 2 stays in front, $w$ has derivative 1, and the constant $-3$ has derivative 0. So $u$ moves 2 times as much as $w$, and $\frac{du}{dw} = 2$.
- $L = u^2$: the power rule with $u$ as the input gives $\frac{dL}{du} = 2u$.

A nudge to $w$ passes through both steps, so the two rates multiply:

$$
\frac{dL}{dw} = \frac{dL}{du} \cdot \frac{du}{dw} = 2u \cdot 2
$$

::: formula
On the left is the rate we want, the loss's response to $w$.
The first factor is the rate of the second step and the second factor is the rate of the first step.
:::

<figure class="widget demo" id="demo-chain"></figure>

At $w = 1$ the miss is $u = 2 \cdot 1 - 3 = -1$, so $\frac{dL}{dw} = 2 \cdot (-1) \cdot 2 = -4$.
The sign is negative because $w = 1$ is below the best weight, 1.5, so increasing $w$ lowers the loss.

Notice the direction in the animation.
The values flowed forward, from $w$ to $L$.
The rates were combined backward, from $L$ to $w$.

A neural network is the same thing with many more steps.
Each layer's output feeds the next, and the loss sits at the end.
The effect of one weight on the loss is the rates along the way, multiplied together.
When a value feeds into several later steps, you multiply along each route and add the routes up.
Unit 8 computes these products efficiently by starting at the loss and working backward, which is what *backpropagation* means.

::: eli5
Three gears are linked in a row.
If the first turns the second twice as fast, and the second turns the third three times as fast, the first turns the third six times as fast.
The chain rule is that: to see how a knob at the start moves the loss at the end, multiply the speed-ups along the way.
:::

## More than one input

A loss depends on many parameters at once, so we need derivatives for functions of several inputs.
The example for the rest of this unit is

$$
f(x, y) = x^2 + 3y^2
$$

Its graph is a bowl.
Squares are never negative, so $f$ is never below 0, and it's exactly 0 only when $x = 0$ and $y = 0$.
So the lowest point is $(0, 0)$.
The 3 in front of $y^2$ stretches the bowl: moving in $y$ raises $f$ three times as much as the same move in $x$, so the sides are steeper in the $y$ direction.

A *partial derivative* nudges one input and freezes all the others.
For $\frac{\partial f}{\partial x}$, treat $y$ as a constant.
Then $3y^2$ is just a fixed number, so it contributes 0, and the power rule on $x^2$ gives $\frac{\partial f}{\partial x} = 2x$.
For $\frac{\partial f}{\partial y}$, freeze $x$ instead.
Now $x^2$ contributes 0, and $3y^2$ gives $3 \cdot 2y = 6y$ (the 3 stays in front).
The curly $\partial$ is a reminder that there are other inputs and they're being held still.

The *gradient*, written $\nabla f$, collects all the partial derivatives into one vector:

$$
\nabla f = \left(\frac{\partial f}{\partial x}, \frac{\partial f}{\partial y}\right) = (2x, 6y)
$$

::: formula
The $\nabla$ is read "nabla" or "del", and each entry is one partial derivative from the paragraph above, in the same order as the inputs.
:::

So the gradient is a vector, in the [unit 1 sense](../01-vectors/#a-vector-is-a-list-of-numbers), with one entry per input.
At the point $(1, 1)$ that's $(2, 6)$.
For a model, the gradient of the loss has one entry per parameter.
A model with a billion parameters has a gradient with a billion entries.

::: eli5
A sound mixer has many sliders.
For each slider, the gradient answers "if I push this one up a hair, does the song get louder or quieter, and by how much?"
It's all of those answers written down together as one list.
:::

## The gradient points uphill

The gradient has three key facts.

- **It points uphill.** It is the direction where the function climbs fastest. To go downhill fastest, step the opposite way.
- **Its length is the steepness.** At $(1, 1)$ the gradient $(2, 6)$ has length $\sqrt{4 + 36} = \sqrt{40} \approx 6.32$.
- **It crosses contour lines at a right angle.** A *contour line* is a curve where the height stays the same, like a line on a hiking map.

<figure class="widget demo" id="demo-gradient"></figure>

Why is the gradient the steepest direction?
This ties back to unit 1.
Start at a point $v$ and take a small step $s = (s_1, s_2)$.
Do the step in two moves: first $s_1$ along $x$, then $s_2$ along $y$.
The first move changes $f$ by about $\frac{\partial f}{\partial x} s_1$, from the one-input exchange rate.
The second move changes it by about $\frac{\partial f}{\partial y} s_2$.
Strictly, that second rate should be measured at the spot where the first move landed, not at $v$.
But the move was tiny, so the slope there is almost the same, and the error shrinks faster than the step does.
So for small steps the two changes just add:

$$
f(v + s) \approx f(v) + \nabla f \cdot s
$$

::: formula
On the left is the value after the step.
On the right, $f(v)$ is the starting value, and $\nabla f \cdot s$ is the [dot product from unit 1](../01-vectors/#the-dot-product) of the gradient at $v$ with the step: $\frac{\partial f}{\partial x} s_1 + \frac{\partial f}{\partial y} s_2$, the two changes just described added together.
It's the one-input approximation $f(x + h) \approx f(x) + f'(x)\,h$ again, with the gradient in place of $f'(x)$ and the step vector in place of $h$.
:::

So the change in height is a dot product of the gradient with the step.
A dot product is biggest when the two vectors point the same way.
Fix the step's length at 1 and only choose its direction.
The [angle form of the dot product](../01-vectors/#the-dot-product) says $\nabla f \cdot s = \|\nabla f\|\,\|s\|\cos\varphi$, where $\|\cdot\|$ is the [length of a vector](../01-vectors/#a-vector-is-a-list-of-numbers) and $\varphi$ (phi) is the angle between the step and the gradient.
With $\|s\| = 1$ this is $\|\nabla f\|\cos\varphi$, and it is largest when $\varphi = 0$.

So stepping along the gradient raises $f$ faster than any other direction, at a rate of $\|\nabla f\|$.
Stepping the opposite way, along $-\nabla f$, lowers $f$ the fastest.
That's the direction unit 4 steps in.

At $\varphi = 90°$ the change is zero.
Walking along a contour line doesn't change your height, so the contour runs in exactly that zero-change direction.
That's why the gradient always crosses the contour at a right angle.

<figure class="widget" id="gradient">
<figcaption>Contour lines of f(x, y) = x² + 3y². The orange ellipse is the contour through the point, and the blue arrow is the gradient there, drawn at a fifth of its length. The green arrow is a step s of length 1 in the direction you choose, and the readout shows how fast f changes along it. Drag the point, click anywhere on the map, or press play.</figcaption>
</figure>

In the widget, the gradient at $(1, 1)$ doesn't point straight away from the bottom of the bowl (that would be the direction $(1, 1)$).
It leans toward $y$, because $f$ climbs three times faster in $y$ there.
Unit 4 shows what this does to gradient descent in a stretched bowl.

::: eli5
Standing on a hillside with your eyes closed, you can still feel which way the ground rises most steeply.
The gradient is an arrow pointing that way, and it's longer where the hill is steeper.
To get down fastest, walk the opposite way.
:::

## Checking a gradient with nudges

Gradients worked out by hand are easy to get wrong, and so is code that computes them.
You can check one with plain numbers, no rules needed.
Nudge one input a little to the left and a little to the right, see how much $f$ changed, and divide by the gap:

$$
\frac{\partial f}{\partial x} \approx \frac{f(x + h, y) - f(x - h, y)}{2h}
$$

::: formula
The top is the change in $f$ from $x - h$ to $x + h$ with $y$ held fixed, and the bottom, $2h$, is the distance between those two points, so it's the same change-per-step ratio, centered on $x$.
:::

This is called a *central difference*.
Checking both sides is more accurate than checking one.
The one-sided version is off by an amount proportional to $h$ (for $x^2$ it's off by exactly $h$, which is the 6.1 from earlier).
The central version is off by an amount proportional to $h^2$, which is much smaller.
You can see why with $x^2$.
Multiply out both squares: $(x + h)^2 - (x - h)^2 = 4xh$, because the $x^2$ and $h^2$ terms cancel.
Divide by $2h$ and you get exactly $2x$.
The errors on the two sides lean opposite ways and cancel, which a one-sided check can't do.
In the worked example below, with $h = 10^{-5}$, the estimate for $L$ lands within about $4 \times 10^{-12}$ of the exact $-4$, and that leftover is floating-point rounding.

So why not train this way?
Cost.
Each knob needs 2 extra runs of the model.
A model with a million parameters would need two million runs for a single gradient.
Backpropagation gets every partial derivative for about the cost of one extra run.
So the nudge test is only used to spot-check a few entries, and the real gradient comes from the chain rule.

::: eli5
To check a recipe you worked out on paper, you can just bake it and taste.
Wiggling each knob and watching the output is that taste test for a gradient.
It's slow, so you only use it to spot-check the answer you worked out.
:::

## Worked example

```python
import numpy as np

def f(x):
    return x ** 2

# Secant slopes at x = 3 for smaller and smaller h.
for h in [1.0, 0.1, 0.01, 0.001]:
    print(h, (f(3 + h) - f(3)) / h)

def g(v):                          # g(x, y) = x^2 + 3y^2
    return v[0] ** 2 + 3 * v[1] ** 2

def grad_g(v):                     # by hand: (2x, 6y)
    return np.array([2 * v[0], 6 * v[1]])

def numerical_grad(fn, v, h=1e-5):
    grad = np.zeros_like(v)
    for i in range(len(v)):
        step = np.zeros_like(v)
        step[i] = h
        grad[i] = (fn(v + step) - fn(v - step)) / (2 * h)
    return grad

v = np.array([1.0, 1.0])
print(grad_g(v), np.linalg.norm(grad_g(v)))
print(numerical_grad(g, v))

def L(w):                          # L(w) = (2w - 3)^2
    return (2 * w - 3) ** 2

print(2 * (2 * 1.0 - 3) * 2, (L(1.0 + 1e-5) - L(1.0 - 1e-5)) / 2e-5)
```

```
1.0 7.0
0.1 6.100000000000012
0.01 6.009999999999849
0.001 6.000999999999479
[2. 6.] 6.324555320336759
[2. 6.]
-4.0 -4.000000000004
```

The secant slopes come out as $6 + h$, apart from floating-point noise in the last digits.
The hand-derived gradient $(2, 6)$ and the central-difference estimate agree to every digit NumPy prints, and the chain-rule answer of $-4$ for $L$ matches its nudge estimate to about twelve digits.

::: real-world
- **Every training run.** When PyTorch code calls `loss.backward()`, it runs the chain rule backward through the model and fills in the gradient for every parameter.
- **Debugging.** People who write a new layer by hand compare its gradient with a central-difference estimate. PyTorch ships this test as `torch.autograd.gradcheck`.
- **Adversarial examples.** An attacker can take the gradient of the loss with respect to the input image, not the weights, and nudge the pixels uphill. A change too small to see can flip the model's answer.
:::

## Where this shows up later

- Unit 4: gradient descent repeats the update $\theta \leftarrow \theta - \eta \nabla L$: the parameters $\theta$ move a small step, scaled by a step size $\eta$ (eta), along $-\nabla L$.
- Unit 8: backpropagation is the chain rule run backward through a network, and a central-difference check like the one above is how you test it.
- Unit 11: the gradient of the next-token loss with respect to the model's outputs works out, by the chain rule, to the predicted probabilities minus a vector with a 1 at the correct token.
- Unit 15: the policy gradient is the gradient of expected reward with respect to the policy's parameters, estimated from samples.

::: review
Derivative, $f'(x)$ or $\frac{df}{dx}$
:   How fast the output changes per unit of input change. The slope of the tangent line.

Secant and tangent
:   A secant passes through two points on a curve. Shrink the gap and it becomes the tangent, which touches at one point.

Limit
:   The value a number settles toward as the step shrinks to zero.

Power rule
:   $x^n$ becomes $n x^{n-1}$.

Chain rule
:   For a chain of steps, multiply the rate of each link.

Partial derivative, $\frac{\partial f}{\partial x}$
:   The derivative for one input while the others stay frozen.

Gradient, $\nabla f$
:   The vector of all partial derivatives. It points uphill, and its length is the steepness.

Contour line
:   A curve of equal height. The gradient crosses it at a right angle.

Central difference
:   A slope estimate from one point on each side. Good for checks, too slow for training.

Backpropagation
:   The chain rule run backward from the loss. It gets every gradient for about one extra run.
:::

::: say
The gradient is the vector of partial derivatives of the loss.
It points uphill, so training steps the opposite way.
Models are chains of functions, so the chain rule multiplies local rates along each path, and backpropagation applies that backward from the loss.
We use it instead of nudging each parameter because nudging costs two runs of the model per parameter.
:::

## Self-test

<details>
<summary>What is the derivative of 4x³ − x, and what is it at x = 1?</summary>

$12x^2 - 1$, by the power rule on each term.
At $x = 1$ it's 11.

</details>

<details>
<summary>In the tangent widget, set x = 1 and try a few values of h. What does the orange slope read, and why is it always above the blue one?</summary>

It reads $2 + h$.
For $x^2$ the secant slope is exactly $2x + h$, so with $h > 0$ it sits $h$ above the tangent slope $2x$ and only meets it as $h$ goes to zero.

</details>

<details>
<summary>For L(w) = (2w − 3)², what is dL/dw at w = 2, and which way should w move to lower the loss?</summary>

$u = 2 \cdot 2 - 3 = 1$, so $\frac{dL}{dw} = 2u \cdot 2 = 4$.
It's positive, so increasing $w$ raises the loss, and $w$ should move down (toward 1.5).

</details>

<details>
<summary>What is the gradient of x² + 3y² at (2, −1), and how fast does f rise if you step along it?</summary>

$\nabla f = (2 \cdot 2, 6 \cdot (-1)) = (4, -6)$.
f rises at $\|\nabla f\| = \sqrt{52} \approx 7.21$ per unit of step.

</details>

<details>
<summary>In the contour widget, the gradient at (1, 1) doesn't point straight away from the center of the bowl. Why not?</summary>

The gradient points where $f$ climbs fastest from that spot, and $f$ climbs faster in $y$ than in $x$ there ($6y = 6$ against $2x = 2$).
So the arrow leans toward $y$.
It's always perpendicular to the contour through the point, and the contours are stretched ellipses, not circles, so perpendicular to the contour isn't the same as straight away from the center.

</details>

<details>
<summary>Why check gradients with finite differences instead of computing them that way?</summary>

Each finite difference costs two evaluations of the function per input.
For a model with millions of parameters that's millions of forward passes for a single gradient, while backpropagation gets all of them for a small multiple of one pass.

</details>

::: done-when
- You can differentiate a polynomial with the power rule and a two-step function like $(2w - 3)^2$ with the chain rule.
- You can compute the gradient of a two-input function and its length at a given point.
- You can explain with the dot product why the gradient points in the steepest uphill direction and is perpendicular to contour lines.
- You can write a central-difference gradient check in NumPy and compare it to a hand-derived gradient.
:::

## Go deeper

- 3Blue1Brown's Essence of Calculus: [the paradox of the derivative](https://www.3blue1brown.com/lessons/derivatives) and [visualizing the chain rule](https://www.3blue1brown.com/lessons/chain-rule-and-product-rule). The nudge picture from this unit, animated.
- [CS231n notes on optimization](https://cs231n.github.io/optimization-1/), the section "Computing the gradient": numerical and analytic gradients side by side, and why you use one to check the other.
- [Mathematics for Machine Learning](https://mml-book.github.io/), chapter 5, sections 5.1 and 5.2: derivatives, partial derivatives and gradients done more formally.
