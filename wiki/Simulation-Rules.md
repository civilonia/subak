# Simulation Rules

Lansing et al. (2017) model how rice farmers adjust irrigation schedules in response to two competing effects. Matching nearby farms helps suppress pest damage. Matching too many farms across the region increases competition for water. This page describes the paper's adaptive lattice model. 

## Lattice and initial state

Each site in an $L \times L$ square lattice represents one farm. Its state $C_i(t)$ is one of four categorical irrigation schedules. At $t=0$, assign each site a schedule independently and uniformly. One step represents one irrigation cycle.

| Symbol | Meaning | Reported setting |
| --- | --- | --- |
| $L$ | Lattice width and height | $100$ |
| $N$ | Number of irrigation schedules | $4$ |
| $H_0$ | Harvest before losses | $5$ |
| $r$ | Radius of the pest neighborhood in lattice units | $2$ |
| $a$ | Pest damage weight | $0.5$ |
| $b$ | Water stress weight | $9.6$ |
| $m$ | Positive offset in the pest-loss denominator | $0.1$ |
| $f$ | Fraction associated with random schedule updates | $0.05$|

The four nearest neighbors are the sites used for decisions. The pest calculation uses the radius-$r$ neighborhood, and the water calculation uses every site in the lattice.

## Harvest calculation

Calculate every farmer's harvest from the same schedule grid $C(t)$.

$$
H_i(t+1) = H_0 - \frac{a}{m + f_p^i(t)} - b f_w^i(t)
$$

- $f_p^i(t)$ is the fraction of neighbors within radius $r$ that use farmer $i$'s schedule. A higher fraction lowers the pest loss $a/(m+f_p^i(t))$. The positive offset keeps the denominator nonzero when no neighbor matches.
- $f_w^i(t)$ is the fraction of all $L^2$ sites, including $i$, that use farmer $i$'s schedule. A higher fraction increases the water loss $b f_w^i(t)$.

## One irrigation cycle

1. Read $C(t)$ and calculate all site harvests $H_i(t+1)$.
2. Visit each farmer once. The paper describes choosing farmers in random order. Read the four nearest neighbors' schedules and the precomputed harvests to choose the farmer's tentative next schedule.
3. Apply the tentative schedules simultaneously. Each farmer reads the same old grid, so another farmer's tentative schedule cannot affect the current decision.
4. Randomly update the schedules at a small fraction of sites to represent nonconformity. Use the resulting grid as $C(t+1)$ for the next cycle.

### Decision rules

| Rule | Schedule choice |
| --- | --- |
| Maximum | Compare the focal farmer's harvest with the four nearest neighbors' harvests and copy the schedule of the neighbor with the best harvest when it improves on the focal harvest. |
| Majority | Copy a schedule with the highest count among the four nearest neighbors. |
| Minority | Copy a schedule with the lowest positive count among the four nearest neighbors. |
| Random | Pick one of the four nearest neighbors at random and copy that neighbor's schedule. |