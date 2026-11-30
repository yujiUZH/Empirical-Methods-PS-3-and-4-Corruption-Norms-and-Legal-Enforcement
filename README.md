# Empirical-Methods-PS-3-and-4-Replication-of-Fisman-&-Miguel-(2007)

Replication package for Problem Set 3, Empirical Methods (22MO0010), University of Zurich, HS 2026.

**Group:** [Victor Malic 25747874, Luca Müller 22701445, Tim Korte 21724190, Yuji Rist 20735767]

We replicate the main results of Fisman, R. and Miguel, E. (2007), "Corruption, Norms, and Legal Enforcement: Evidence from Diplomatic Parking Tickets", *Journal of Political Economy* 115(6): 1020–1048.

## How to run

1. Download the repository (green "Code" button → "Download ZIP") and unzip it.
2. Open `ps3-replication.Rproj` in RStudio. This sets the working directory to the repository folder.
3. Open `replicate_fisman_miguel_2007.R` and click "Source".
   The package `numDeriv` is installed automatically if it is missing.

Without RStudio, run `Rscript replicate_fisman_miguel_2007.R` from a terminal opened in the repository folder.

## Folder structure

```
ps3-replication/
├── replicate_fisman_miguel_2007.R   all regressions and figures
├── ps3-replication.Rproj            RStudio project (sets the working directory)
├── data/
│   └── parking-data_jun07.csv       country-level data (149 countries × pre/post enforcement)
└── out/                             output created by the script (included for convenience)
    ├── main_results.csv
    └── figures_2_3.png
```

## Which output belongs to which result in the report

| Output | Report |
|---|---|
| Console output + `out/main_results.csv`, model "T3 col 1 (NB)" | Table 3, column 1 of the paper (negative binomial) |
| Console output + `out/main_results.csv`, models "T4 col 5 (OLS)" and "T4 col 6 (OLS)" | Table 4, columns 5 and 6 of the paper (OLS) |
| `out/figures_2_3.png` | Figures 2 and 3 of the paper |

## Data sources

- `data/parking-data_jun07.csv`: country-level data from the replication archive of Albergaria, M. and Fávero, L. P. L. (2017), "Narrow Replication of Fisman and Miguel's (2007a) 'Corruption, Norms, and Legal Enforcement: Evidence from Diplomatic Parking Tickets'" (replication data), *Journal of Applied Econometrics*, ZBW Journal Data Archive, https://doi.org/10.15456/jae.2022326.0703365595 (license CC-BY 4.0).
- Authors' original replication package: Fisman, R. and Miguel, E., Harvard Dataverse, https://doi.org/10.7910/DVN/28059

This repository contains only our own code and the data file listed above, not the authors' original replication package.
