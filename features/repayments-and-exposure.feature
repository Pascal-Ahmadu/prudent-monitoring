Feature: Capital repayments and outstanding exposure
  All financial metrics are calculated from the underlying records, never
  stored as fixed numbers.

  Background:
    Given the sample portfolio is loaded

  Scenario: Portfolio exposure is derived from the sample data
    Then "Investor A" has a total portfolio exposure of 130000000 naira and "Investor B" has 50000000 naira

  Scenario: Portfolio totals reconcile
    Then "Investor A" has a portfolio of 2 transactions with 150000000 naira deployed and 20000000 naira repaid

  Scenario: Each investee sees its own outstanding obligation
    Then the outstanding obligations are 80000000 naira for "Alpha Commodities", 50000000 naira for "Horizon Trading" and 50000000 naira for "Meridian Minerals"

  Scenario: A repayment reduces exposure for the right investor only
    When Prudent records a repayment of 10000000 naira on the "Horizon Trading" transaction dated "2026-12-22"
    Then "Investor A" has a total portfolio exposure of 120000000 naira
    And "Investor B" still has a total portfolio exposure of 50000000 naira
    And "Horizon Trading" has a total outstanding obligation of 40000000 naira

  Scenario: A repayment larger than the outstanding principal is rejected
    When Prudent tries to record a repayment of 90000000 naira on the "Alpha Commodities" transaction dated "2026-12-22"
    Then the action is rejected as invalid input
    And "Investor A" has a total portfolio exposure of 130000000 naira

  Scenario: A repayment must be a positive amount
    When Prudent tries to record a repayment of 0 naira on the "Alpha Commodities" transaction dated "2026-12-22"
    Then the action is rejected as invalid input

  Scenario: Repaying the full balance brings exposure to zero
    When Prudent records a repayment of 80000000 naira on the "Alpha Commodities" transaction dated "2026-12-22"
    Then "Alpha Commodities" has a total outstanding obligation of 0 naira
    And "Investor A" has a total portfolio exposure of 50000000 naira
