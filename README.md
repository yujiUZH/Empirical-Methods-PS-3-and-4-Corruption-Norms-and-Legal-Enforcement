# Replication of Fisman & Miguel (2007) and Project Website

Replication package (Problem Set 3) and interactive project website (Problem Set 4), Empirical Methods (22MO0010), University of Zurich, HS 2026.

**Group:** [Victor Malic 25747874, Luca Müller 22701445, Tim Korte 21724190, Yuji Rist 20735767]

We replicate the main results of Fisman, R. and Miguel, E. (2007), "Corruption, Norms, and Legal Enforcement: Evidence from Diplomatic Parking Tickets", *Journal of Political Economy* 115(6): 1020–1048.

**Website (PS4):** https://yujiuzh.github.io/Empirical-Methods-PS-3-and-4-Corruption-Norms-and-Legal-Enforcement/

## How to run the replication (PS3)

1. Download the repository (green "Code" button → "Download ZIP") and unzip it.
2. Open `ps3-replication.Rproj` in RStudio. This sets the working directory to the repository folder.
3. Open `replicate_fisman_miguel_2007.R` and click "Source".
   The package `numDeriv` is installed automatically if it is missing.

Without RStudio, run `Rscript replicate_fisman_miguel_2007.R` from a terminal opened in the repository folder.

## Website (PS4)

The website is a static HTML/CSS/JavaScript page hosted with GitHub Pages (branch `main`, folder `/ (root)`). It needs no installation: open the link above, or open `index.html` locally in a browser.

- `index.html`: page structure and all text (summary, explanations, exam-style questions, sources)
- `assets/style.css`: layout and design
- `assets/data.js`: country values and regression results displayed on the page, taken from `data/parking-data_jun07.csv` and `out/main_results.csv`, plus simplified country boundaries for the globe
- `assets/globe.js`: interactive globe (parking violations before/after enforcement, corruption index)
- `assets/scatter.js`: interactive scatter plot (corruption vs. violations per diplomat, before/after)
- `assets/regression.js`: interactive regression table (switch between specifications)

The website does not estimate anything itself. All regression results it shows are produced by `replicate_fisman_miguel_2007.R`.

## Folder structure

```
repository/
├── replicate_fisman_miguel_2007.R   all regressions and figures (PS3, and results shown on the website)
├── ps3-replication.Rproj            RStudio project (sets the working directory)
├── index.html                       website (PS4)
├── assets/                          website styles, scripts and displayed data
│   ├── style.css
│   ├── data.js
│   ├── globe.js
│   ├── scatter.js
│   └── regression.js
├── data/
│   └── parking-data_jun07.csv       country-level data (149 countries × pre/post enforcement)
└── out/                             output created by the script (included for convenience)
    ├── main_results.csv
    └── figures_2_3.png
```

## Which output belongs to which result

| Output | Paper | Used in |
|---|---|---|
| Console output + `out/main_results.csv`, model "T3 col 1 (NB)" | Table 3, column 1 (negative binomial) | PS3 report, website |
| Console output + `out/main_results.csv`, models "T3 col 2 (NB)", "T3 col 3 (NB)", "T3 col 5 (NB)" | Table 3, columns 2, 3 and 5 (negative binomial) | Website (regression table) |
| Console output + `out/main_results.csv`, models "T4 col 5 (OLS)" and "T4 col 6 (OLS)" | Table 4, columns 5 and 6 (OLS) | PS3 report, website |
| `out/figures_2_3.png` | Figures 2 and 3 | PS3 report, website (scatter plot) |

Figure 1 of the paper (monthly violations over time) requires monthly data and cannot be reconstructed from the country-level data used here.

## Data sources

- `data/parking-data_jun07.csv`: country-level data from the replication archive of Albergaria, M. and Fávero, L. P. L. (2017), "Narrow Replication of Fisman and Miguel's (2007a) 'Corruption, Norms, and Legal Enforcement: Evidence from Diplomatic Parking Tickets'" (replication data), *Journal of Applied Econometrics*, ZBW Journal Data Archive, https://doi.org/10.15456/jae.2022326.0703365595 (license CC-BY 4.0).
- Authors' original replication package: Fisman, R. and Miguel, E., Harvard Dataverse, https://doi.org/10.7910/DVN/28059
- Country boundaries on the website: simplified for display; Bahrain, Comoros, Mauritius and Singapore use Natural Earth 1:50m country polygons.

This repository contains only our own code and the data file listed above, not the authors' original replication package.
