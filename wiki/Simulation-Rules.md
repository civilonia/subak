# Simulation Rules

Lansing et al. (2017) model how rice farmers adjust irrigation schedules in response to two competing effects. Matching nearby farms helps suppress pest damage. Matching too many farms across the region increases competition for water. This page describes the paper's adaptive lattice model. [Lansing et al. (2017), pp. 6506–6509](https://pmc.ncbi.nlm.nih.gov/articles/PMC5488911/)

## Lattice and initial state

Each site in an $L \times L$ square lattice represents one farm. Its state $C_i(t)$ is one of four categorical irrigation schedules. At $t=0$, assign each site a schedule independently and uniformly. One step represents one irrigation cycle. [2017 paper, lattice model](https://pmc.ncbi.nlm.nih.gov/articles/PMC5488911/)

| Symbol | Meaning | Reported setting |
| --- | --- | --- |
| $L$ | Lattice width and height | $100$ |
| $N$ | Number of irrigation schedules | $4$ |
| $H_0$ | Harvest before losses | $5$ |
| $r$ | Radius of the pest neighborhood in lattice units | $2$ |
| $a$ | Pest damage weight | $0.5$ in the model runs shown in Figs. 1 and 3 |
| $b$ | Water stress weight | $9.6$ in the model runs shown in Figs. 1 and 3 |
| $m$ | Positive offset in the pest-loss denominator | $0.1$ in the main experiment |
| $f$ | Fraction associated with random schedule updates | $0.05$ in the Fig. 4 configuration |

Both weights stay fixed within an individual run. Figure 4 compares runs with different pairs of $a$ and $b$. [2017 paper, Figs. 1, 3, and 4](https://pmc.ncbi.nlm.nih.gov/articles/PMC5488911/)

The four nearest neighbors are the sites used for decisions. The pest calculation uses the radius-$r$ neighborhood, and the water calculation uses every site in the lattice. [2017 paper, Figs. 2 and 4](https://pmc.ncbi.nlm.nih.gov/articles/PMC5488911/)

## Harvest calculation

Calculate every farmer's harvest from the same schedule grid $C(t)$.

$$
H_i(t+1) = H_0 - \frac{a}{m + f_p^i(t)} - b f_w^i(t)
$$

- $f_p^i(t)$ is the fraction of neighbors within radius $r$ that use farmer $i$'s schedule. A higher fraction lowers the pest loss $a/(m+f_p^i(t))$. The positive offset keeps the denominator nonzero when no neighbor matches.
- $f_w^i(t)$ is the fraction of all $L^2$ sites, including $i$, that use farmer $i$'s schedule. A higher fraction increases the water loss $b f_w^i(t)$.

For example, with $H_0=5$, $a=0.5$, $b=9.6$, $m=0.1$, $f_p^i=0.5$, and $f_w^i=0.25$, the harvest is approximately $1.77$. [2017 paper PDF, p. 6506](https://www.islandsoforder.com/uploads/4/3/4/1/43417789/lansing_2017_pnas_v114_p6504.pdf#page=3)

## One irrigation cycle

1. Read $C(t)$ and calculate all site harvests $H_i(t+1)$.
2. Visit each farmer once. The paper describes choosing farmers in random order. Read the four nearest neighbors' schedules and the precomputed harvests to choose the farmer's tentative next schedule.
3. Apply the tentative schedules simultaneously. Each farmer reads the same old grid, so another farmer's tentative schedule cannot affect the current decision.
4. Randomly update the schedules at a small fraction of sites to represent nonconformity. Use the resulting grid as $C(t+1)$ for the next cycle. [2017 paper, lattice model steps i–vii](https://pmc.ncbi.nlm.nih.gov/articles/PMC5488911/)

### Decision rules

| Rule | Schedule choice |
| --- | --- |
| Maximum | Compare the focal farmer's harvest with the four nearest neighbors' harvests and copy the schedule of the neighbor with the best harvest when it improves on the focal harvest. |
| Majority | Copy a schedule with the highest count among the four nearest neighbors. |
| Minority | Copy a schedule with the lowest positive count among the four nearest neighbors. |
| Random | Pick one of the four nearest neighbors at random and copy that neighbor's schedule. |

The maximum rule's own-harvest comparison follows Fig. 2. For the minority rule, counting only schedules present among neighbors follows the paper's instruction to copy a neighbor. Both readings leave ties open. The random-neighbor rule occurs during synchronous adaptation, and the nonconformity step follows adaptation under each rule. [2017 paper, Figs. 2 and 3](https://pmc.ncbi.nlm.nih.gov/articles/PMC5488911/)

## Measurements and figure comparisons

- **Mean harvest.** Average $H_i(t+1)$ over all $L^2$ sites. Keep this measurement associated with the schedule grid that generated it.
- **Patch-size distribution.** Identify contiguous sets of sites with the same schedule. For each size threshold $s$, report the fraction of patches larger than $s$, $P(S>s)$. Compare the upper tail with $P(S>s) \propto s^{-\alpha}$.
- **Spatial correlation.** Group pairs of sites by distance $d$ and tabulate their joint and marginal schedule frequencies. The paper's $C(d)$ is the mutual information of the paired schedule labels divided by the schedule entropy at distance zero. Compute the correlation length as $\epsilon=\sqrt{\sum_d d^2 C(d) / \sum_d C(d)}$. [2017 paper, Methods, Eqs. 1–2](https://pmc.ncbi.nlm.nih.gov/articles/PMC5488911/)

| Figure | Comparison | Reported conditions |
| --- | --- | --- |
| 1C–D | Compare the simulated patch-size tail and spatial correlation with Gianyar satellite measurements. The published comparison scales lattice distances and areas to physical units. | $a=0.5$, $b=9.6$, $t=400$ for the model comparison. |
| 3A–B | Compare schedule maps at $t=0,10,400$ and plot mean harvest by cycle for all four decision rules. | $a=0.5$, $b=9.6$. |
| 4A–C | Sweep $a$ and $b$ and measure mean harvest, the cumulative-tail exponent $\alpha$, and correlation length $\epsilon$. The paper reports agreement with observations near $b/a \approx 20$ for $m=0.1$. | $L=100$, $r=2$, $f=0.05$, $N=4$. |

[2017 paper, Figs. 1, 3, and 4](https://pmc.ncbi.nlm.nih.gov/articles/PMC5488911/)

## Details to confirm before reproducing the figures

The main text leaves the following details open or refers to the supplementary material for them.

- Lattice boundary conditions, the distance metric for the radius-$r$ neighborhood, and patch connectivity.
- How to break harvest and schedule-count ties, how to sample sites for nonconformity, and whether the random schedule can equal the current one.
- The run counts and seeds, the fitting range for the power-law tail, and the physical scale used in the satellite comparison.

The paper points to **Game and Lattice Models**, **Figs. S2 and S4**, and **Table S2** for supporting details. The supplementary PDF could not be inspected for this summary. [PNAS Supporting Information](https://www.pnas.org/doi/suppl/10.1073/pnas.1605369114)
