Feature: Automated risk identification
  The platform identifies material deviations from expected performance and
  adverse market conditions, raising alerts that Prudent manages and both
  parties can see.

  Background:
    Given the sample portfolio is loaded
    And the clock reads "2026-12-23T12:00:00Z"

  Scenario: The seeded Alpha shortfall is the only alert in the portfolio
    Then the "Alpha Commodities" transaction has exactly 1 open alerts and the "Meridian Minerals" transaction has exactly 0
    And the open alert on the "Alpha Commodities" transaction is a "procurement_shortfall" of severity "high"
    And Prudent sees 1 alerts across the portfolio

  Scenario: Re-running the risk evaluation does not duplicate open alerts
    When the scheduled risk evaluation runs
    And the scheduled risk evaluation runs again
    Then the "Alpha Commodities" transaction has exactly 1 open "procurement_shortfall" alerts

  Scenario: An overdue milestone is detected by the scheduled evaluation
    When the scheduled risk evaluation runs
    Then the "Horizon Trading" transaction has an open "milestone_overdue" alert of severity "medium"
    And "Investor A" sees the "milestone_overdue" alert on the "Horizon Trading" transaction

  Scenario: An adverse commodity price movement raises an alert
    Given the latest "sesame" market price is 900000 naira per "MT" from "Simulated" fetched at "2026-12-23T08:00:00Z"
    When the scheduled risk evaluation runs
    Then the "Alpha Commodities" transaction has an open "adverse_price_move" alert of severity "medium"
    And the "Alpha Commodities" transaction shows a price exposure of "-21.7" percent

  Scenario: A market price within tolerance raises no price alert
    Given the latest "sesame" market price is 1100000 naira per "MT" from "Simulated" fetched at "2026-12-23T08:00:00Z"
    When the scheduled risk evaluation runs
    Then the "Alpha Commodities" transaction has exactly 0 open "adverse_price_move" alerts

  Scenario: Outdated market data is flagged rather than silently used
    Given the latest "sesame" market price is 1150000 naira per "MT" from "Simulated" fetched at "2026-12-20T08:00:00Z"
    When the scheduled risk evaluation runs
    Then the "Alpha Commodities" transaction shows its market price as stale
    And the "Alpha Commodities" transaction has an open "stale_market_data" alert of severity "low"

  Scenario: Missing market data is shown as unavailable
    When the scheduled risk evaluation runs
    Then the "Alpha Commodities" transaction shows no market price
    And the "Alpha Commodities" transaction has an open "stale_market_data" alert of severity "low"

  Scenario: Publishing a report that corrects the shortfall does not raise a second alert
    Given Prudent has a draft report on the "Alpha Commodities" transaction recording a verified volume of 96
    When Prudent verifies and publishes that report
    Then the verified volume on the "Alpha Commodities" transaction is 96
    And the "Alpha Commodities" transaction has exactly 1 open "procurement_shortfall" alerts

  Scenario: Prudent acknowledges and resolves an alert
    When Prudent acknowledges the open alert on the "Alpha Commodities" transaction
    Then that alert has status "acknowledged"
    When Prudent resolves that alert with the note "Shortfall sourced from secondary suppliers"
    Then that alert is now "resolved"
    And the "Alpha Commodities" transaction has exactly 0 open alerts and the "Meridian Minerals" transaction has exactly 0

  Scenario: Investors and investees cannot change alert status
    When "Investor A" tries to resolve the open alert on the "Alpha Commodities" transaction
    Then the action is rejected as access denied
