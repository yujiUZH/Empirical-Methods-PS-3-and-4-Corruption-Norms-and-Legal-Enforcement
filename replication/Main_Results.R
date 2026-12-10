# PS3 - Chapter 3: Main Results
# Run with Rscript Main_Results.R 'parking-data_jun07(1).csv'
# Base R only. Uses the country-clustered OLS correction in Corruption.Rmd.
args <- commandArgs(trailingOnly = TRUE)
csv_path <- if (length(args)) args[1] else 'parking-data_jun07.csv'
raw <- read.csv(csv_path, stringsAsFactors = FALSE)
d <- raw[!is.na(raw$violations), ]
stopifnot(nrow(d) == 298, length(unique(d$wbcode)) == 149)
d$violations_all <- round(d$violations_all)
stopifnot(all(d$staff > 0), all(d$violations >= 0))
dir.create('out', showWarnings = FALSE)

# Tim's OLS estimator and Stata-style country-clustered covariance.
ols_cluster <- function(formula, data, cluster = 'wbcode') {
  m <- lm(formula, data, na.action = na.omit)
  cl <- data[[cluster]][match(rownames(model.frame(m)), rownames(data))]
  X <- model.matrix(m); u <- residuals(m)
  n <- nrow(X); k <- ncol(X); G <- length(unique(cl))
  bread <- solve(crossprod(X))
  meat <- crossprod(rowsum(X * u, cl))
  V <- bread %*% meat %*% bread * (G / (G - 1)) * ((n - 1) / (n - k))
  list(coef = coef(m), se = sqrt(diag(V)), n = n, r2 = summary(m)$r.squared)
}
stars <- function(b, se) {
  z <- abs(b/se)
  ifelse(z > 2.576, '***', ifelse(z > 1.96, '**', ifelse(z > 1.645, '*', '')))
}
show <- function(res, title) {
  cat('\n', title, '\n', sep = '')
  print(data.frame(coef = sprintf('%.3f%s', res$coef, stars(res$coef,res$se)),
                   se = sprintf('(%.3f)',res$se), row.names = names(res$coef)))
  cat('N =', res$n, ' R2 =', round(res$r2,3), '\n')
}
# Table 4, columns 5 and 6
# Column 5 uses annualized counts; column 6 uses total counts.
t4_5 <- ols_cluster(log(1 + violations) ~ corruption + post + log(staff) + lgdppcus, d)
t4_6 <- ols_cluster(violations_all ~ corruption + post + staff + lgdppcus, d)
show(t4_5, 'Table 4 - Column (5)')
show(t4_6, 'Table 4 - Column (6)')
export <- function(r, model) data.frame(model = model, term = names(r$coef), estimate = unname(r$coef), se = unname(r$se), significance = stars(r$coef,r$se), N = r$n, R2 = r$r2)
write.csv(rbind(export(t4_5,'5'),export(t4_6,'6')), 'out/main_results_ols.csv', row.names = FALSE)

# Figures 2 and 3: annual unpaid violations per diplomat, log(1 + rate).
# Same vertical scale in both figures, as in the final Chapter 3.
d$y <- log1p(d$violations / d$staff)
pre <- d[d$prepost == 'pre', ]; post <- d[d$prepost == 'pos', ]
draw_fig <- function(sub, title) {
  plot(sub$corruption, sub$y, pch = 16, cex = .7,
       xlim = c(-3,2), ylim = c(0,6),
       xlab = 'Home-country corruption index',
       ylab = 'Log(1 + annual unpaid violations per diplomat)', main = title)
  q <- lm(y ~ corruption + I(corruption^2), data = sub)
  xs <- seq(min(sub$corruption), max(sub$corruption), length.out = 200)
  lines(xs, predict(q, newdata = data.frame(corruption = xs)), lwd = 2)
  invisible(q)
}
png('out/figures_2_3.png', width = 2000, height = 950, res = 180)
par(mfrow = c(1,2), mar = c(5,5,3,1))
q2 <- draw_fig(pre, 'Pre-enforcement')
q3 <- draw_fig(post, 'Post-enforcement')
dev.off()
print(coef(q2)); print(coef(q3))

# Headline comparisons using the group's previously replicated Table 3
# column (1) NB estimates, not the OLS coefficients above.
# These are supplied estimates from Corruption.knit.pdf, not a new NB fit.
b_corruption <- 0.480; b_post <- -4.411
nga <- d$corruption[d$wbcode == 'NGA'][1]
nor <- d$corruption[d$wbcode == 'NOR'][1]
cat('Nigeria -> Norway: implied reduction (%) =', 100*(1-exp(b_corruption*(nor-nga))), '\n')
cat('Enforcement: implied reduction (%) =', 100*(1-exp(b_post)), '\n')
# Figure 1 requires monthly data; it cannot be reconstructed from this CSV.
