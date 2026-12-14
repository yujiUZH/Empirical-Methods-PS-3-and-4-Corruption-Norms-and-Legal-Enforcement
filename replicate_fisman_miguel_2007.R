# ============================================================
# Replication of Fisman & Miguel (2007, JPE):
# "Corruption, Norms, and Legal Enforcement:
#  Evidence from Diplomatic Parking Tickets"
#
# Produces all results in our report:
#   - Table 3, columns 1, 2, 3 and 5 (negative binomial; column 1 is the
#     authors' main result, columns 2, 3, 5 are shown on our PS4 website)
#   - Table 4, columns 5 and 6 (OLS sensitivity tests)
#   - Figures 2 and 3 (corruption vs. unpaid violations, pre/post)
#
# Run from the repository folder (or open ps3-replication.Rproj and click Source):
#   Rscript replicate_fisman_miguel_2007.R
# The package numDeriv is installed automatically if missing.
# Output is written to out/
# ============================================================

if (!requireNamespace("numDeriv", quietly = TRUE)) install.packages("numDeriv")
library(numDeriv)  # numerical scores / Hessian for the clustered NB variance

# ------------------------------------------------------------
# 0. Data
# ------------------------------------------------------------
csv_path <- "data/parking-data_jun07.csv"
raw <- read.csv(csv_path, stringsAsFactors = FALSE)
d   <- raw[!is.na(raw$violations), ]          # 298 rows = 149 countries x pre/post
stopifnot(nrow(d) == 298, length(unique(d$wbcode)) == 149)
d$violations_all <- round(d$violations_all)   # total unpaid count per period
stopifnot(all(d$staff > 0), all(d$violations >= 0))
dir.create("out", showWarnings = FALSE)

# ------------------------------------------------------------
# 1. Estimators with country-clustered standard errors
# ------------------------------------------------------------

# Negative binomial (NB2), estimated by maximum likelihood with
# country-clustered robust SEs (equivalent to Stata: nbreg ..., vce(cluster)).
# MASS::glm.nb + sandwich::vcovCL treats the dispersion parameter as known
# and gives SEs that are too small, so the full likelihood is maximised here.
nb_cluster <- function(formula, data, cluster = "wbcode") {
  mf <- model.frame(formula, data, na.action = na.omit)
  y  <- model.response(mf)
  X  <- model.matrix(formula, mf)
  cl <- data[[cluster]][match(rownames(mf), rownames(data))]
  k  <- ncol(X)

  ll_i <- function(p) {
    mu <- exp(drop(X %*% p[1:k]))
    dnbinom(y, size = exp(-p[k + 1]), mu = mu, log = TRUE)  # alpha = exp(p[k+1])
  }
  ll <- function(p) sum(ll_i(p))

  st  <- c(coef(glm.fit(X, as.numeric(y), family = poisson())), 0)  # Poisson start
  fit <- optim(st, function(p) -ll(p), method = "BFGS",
               control = list(maxit = 5000, reltol = 1e-13))
  fit <- optim(fit$par, function(p) -ll(p), method = "BFGS",
               control = list(maxit = 5000, reltol = 1e-14))
  p <- fit$par

  H     <- hessian(ll, p)
  S     <- jacobian(ll_i, p)
  G     <- length(unique(cl))
  meat  <- crossprod(rowsum(S, cl)) * G / (G - 1)
  bread <- solve(-H)
  V     <- bread %*% meat %*% bread

  est <- p[1:k]; se <- sqrt(diag(V))[1:k]
  names(est) <- names(se) <- colnames(X)
  list(coef = est, se = se, n = length(y), ll = ll(p), r2 = NA)
}

# OLS with Stata-style country-clustered covariance
ols_cluster <- function(formula, data, cluster = "wbcode") {
  m  <- lm(formula, data, na.action = na.omit)
  cl <- data[[cluster]][match(rownames(model.frame(m)), rownames(data))]
  X  <- model.matrix(m); u <- residuals(m)
  n  <- nrow(X); k <- ncol(X); G <- length(unique(cl))
  bread <- solve(crossprod(X))
  meat  <- crossprod(rowsum(X * u, cl))
  V <- bread %*% meat %*% bread * (G / (G - 1)) * ((n - 1) / (n - k))
  list(coef = coef(m), se = sqrt(diag(V)), n = n, ll = NA,
       r2 = summary(m)$r.squared)
}

stars <- function(b, se) {
  z <- abs(b / se)
  ifelse(z > 2.576, "***", ifelse(z > 1.96, "**", ifelse(z > 1.645, "*", "")))
}

show <- function(res, title) {
  cat("\n", title, "\n", sep = "")
  print(data.frame(coef = sprintf("%.3f%s", res$coef, stars(res$coef, res$se)),
                   se   = sprintf("(%.3f)", res$se), row.names = names(res$coef)))
  cat("N =", res$n)
  if (!is.na(res$ll)) cat("   log pseudolikelihood =", round(res$ll, 2))
  if (!is.na(res$r2)) cat("   R2 =", round(res$r2, 3))
  cat("\n")
}

export <- function(r, model) {
  data.frame(model = model, term = names(r$coef), estimate = unname(r$coef),
             se = unname(r$se), significance = stars(r$coef, r$se),
             N = r$n, R2 = r$r2, loglik = r$ll)
}

# ------------------------------------------------------------
# 2. Table 3, column 1: negative binomial (authors' main result)
#    Paper: corruption 0.48 (0.18), post -4.41 (0.21), staff 0.05 (0.02)
# ------------------------------------------------------------
t3_1 <- nb_cluster(violations_all ~ corruption + post + staff, d)
show(t3_1, "Table 3 - Column (1), negative binomial")

# Magnitudes quoted in the paper, computed from our estimates
nga <- d$corruption[d$wbcode == "NGA"][1]
nor <- d$corruption[d$wbcode == "NOR"][1]
cat("Nigeria -> Norway: implied drop in violations (%) =",
    round(100 * (1 - exp(t3_1$coef["corruption"] * (nor - nga))), 1), "\n")
cat("Enforcement: implied drop in violations (%) =",
    round(100 * (1 - exp(t3_1$coef["post"])), 1), "\n")

# ------------------------------------------------------------
# 2b. Table 3, columns 2, 3 and 5 (shown on the PS4 website)
#     Col 2 adds log GDP per capita, col 3 adds region dummies,
#     col 5 adds the corruption x post interaction.
# ------------------------------------------------------------
t3_2 <- nb_cluster(violations_all ~ corruption + post + staff + lgdppcus, d)
t3_3 <- nb_cluster(violations_all ~ corruption + post + staff + lgdppcus +
                     r_africa + r_asia + r_europe + r_middleeast +
                     r_oceana + r_southamerica, d)
t3_5 <- nb_cluster(violations_all ~ corruption + post + staff + lgdppcus +
                     corruption_post, d)
show(t3_2, "Table 3 - Column (2), negative binomial")
show(t3_3, "Table 3 - Column (3), negative binomial")
show(t3_5, "Table 3 - Column (5), negative binomial")

# ------------------------------------------------------------
# 3. Table 4, columns 5 and 6: OLS sensitivity tests
#    Column 5 uses annualised counts; column 6 uses total counts.
# ------------------------------------------------------------
t4_5 <- ols_cluster(log(1 + violations) ~ corruption + post + log(staff) + lgdppcus, d)
t4_6 <- ols_cluster(violations_all ~ corruption + post + staff + lgdppcus, d)
show(t4_5, "Table 4 - Column (5), OLS")
show(t4_6, "Table 4 - Column (6), OLS")

write.csv(rbind(export(t3_1, "T3 col 1 (NB)"),
                export(t3_2, "T3 col 2 (NB)"),
                export(t3_3, "T3 col 3 (NB)"),
                export(t3_5, "T3 col 5 (NB)"),
                export(t4_5, "T4 col 5 (OLS)"),
                export(t4_6, "T4 col 6 (OLS)")),
          "out/main_results.csv", row.names = FALSE)

# ------------------------------------------------------------
# 4. Figures 2 and 3: log(1 + annual unpaid violations per diplomat)
#    against the corruption index, with quadratic fits
# ------------------------------------------------------------
d$y <- log1p(d$violations / d$staff)
pre  <- d[d$prepost == "pre", ]
post <- d[d$prepost == "pos", ]

draw_fig <- function(sub, title) {
  plot(sub$corruption, sub$y, pch = 16, cex = .7,
       xlim = c(-3, 2), ylim = c(0, 6),
       xlab = "Home-country corruption index",
       ylab = "Log(1 + annual unpaid violations per diplomat)", main = title)
  q  <- lm(y ~ corruption + I(corruption^2), data = sub)
  xs <- seq(min(sub$corruption), max(sub$corruption), length.out = 200)
  lines(xs, predict(q, newdata = data.frame(corruption = xs)), lwd = 2)
  invisible(q)
}

png("out/figures_2_3.png", width = 2000, height = 950, res = 180)
par(mfrow = c(1, 2), mar = c(5, 5, 3, 1))
q2 <- draw_fig(pre,  "Pre-enforcement")
q3 <- draw_fig(post, "Post-enforcement")
invisible(dev.off())

cat("\nQuadratic fit, Figure 2 (pre):\n");  print(round(coef(q2), 3))
cat("Quadratic fit, Figure 3 (post):\n"); print(round(coef(q3), 3))

# Note: Figure 1 of the paper (monthly violations over time) needs monthly
# data and cannot be reconstructed from this country-level CSV.
