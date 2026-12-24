Feature: End-to-end transaction monitoring workflow
  Prudent records and verifies transaction data on behalf of an investee and
  shares it with the investor that financed the deal. These scenarios follow
  the eight-step workflow from the assessment brief; each one starts from the
  state the previous one produced.

  Background:
    Given the platform has Prudent staff, two investors and three investees
    And the clock reads "2026-12-23T12:00:00Z"

  Scenario: Step 1 - Prudent creates a transaction on behalf of an investee and assigns the investor
    When Prudent creates a "sesame" transaction for "Alpha Commodities" financed by "Investor A" with capital of 100000000 naira and an expected volume of 100 "MT"
    Then "Investor A" sees the transaction with an outstanding exposure of 100000000 naira
    And "Alpha Commodities" sees the transaction with an outstanding obligation of 100000000 naira
    And "Investor B" cannot see the transaction
    And the transaction is recorded in the audit log as created by Prudent

  Scenario: Step 2 - Prudent establishes the expected milestones
    Given the Alpha sesame transaction exists
    When Prudent adds a milestone "Procurement complete" due on "2026-11-30"
    And Prudent adds a second milestone "Shipment to Lagos port" due on "2026-12-31"
    Then "Investor A" and "Alpha Commodities" each see 2 milestones on the transaction

  Scenario: A milestone carries the value it is expected to reach
    Given the Alpha sesame transaction exists
    When Prudent adds a milestone "Procurement complete" due on "2026-11-30" expecting "100 MT procured"
    Then the milestone "Procurement complete" shows an expected value of "100 MT procured"

  Scenario: A monitoring report records other observed metrics
    Given the Alpha sesame transaction exists
    When Prudent creates a draft monitoring report "Field visit 1" recording a verified volume of 80 and observed metrics "Bags counted: 1,600 x 50 kg; Moisture: 6.8%"
    Then the report "Field visit 1" lists 2 observed metrics
    And the observed metric "Moisture" reads "6.8%"

  Scenario: Step 3 - Prudent records a monitoring exercise as a draft with evidence
    Given the Alpha sesame transaction exists with its milestones
    When Prudent creates a draft monitoring report "Field visit 1" recording a verified volume of 80
    And Prudent attaches evidence "warehouse.jpg" of type "image/jpeg" to the report
    And Prudent attaches a second evidence file "inspection-report.pdf" of type "application/pdf" to the report
    Then Prudent sees 1 reports and 2 evidence files on the transaction
    And "Investor A" and "Alpha Commodities" each see 0 reports on the transaction
    And the transaction's verified volume is unknown

  Scenario: Step 4 - Prudent verifies and publishes the report
    Given the Alpha sesame transaction exists with a draft report recording 80 "MT" and 2 evidence files
    When Prudent verifies the report
    Then "Investor A" and "Alpha Commodities" each see 0 reports on the transaction
    When Prudent publishes the report
    Then the report history reads "created, verified, published"
    And the report is at version 1

  Scenario: Step 5 - Published information reaches both dashboards
    Given the Alpha sesame transaction exists with a published report recording 80 "MT" and 2 evidence files
    Then "Investor A" and "Alpha Commodities" each see 1 reports on the transaction
    And "Investor A" and "Alpha Commodities" each see 2 evidence files on the transaction
    And the transaction's verified volume is 80
    And the transaction's procurement deviation is 20 percent
    And "Investor B" cannot see the transaction

  Scenario: Step 6 - A material deviation automatically raises a risk alert
    Given the Alpha sesame transaction exists with a published report recording 80 "MT" and 2 evidence files
    Then an open "procurement_shortfall" alert of severity "high" exists on the transaction
    And "Investor A" and "Alpha Commodities" each see the "procurement_shortfall" alert
    And "Investor B" sees no alerts

  Scenario: Step 7 - Prudent records a recommendation visible to both parties
    Given the Alpha sesame transaction exists with a published report recording 80 "MT" and 2 evidence files
    When Prudent records the recommendation "Source the 20 MT shortfall from secondary suppliers within 14 days" against the open alert
    Then "Investor A" and "Alpha Commodities" each see 1 recommendations on the transaction
    And the recommendation is linked to the "procurement_shortfall" alert

  Scenario: Step 8 - A principal repayment updates outstanding exposure immediately
    Given the Alpha sesame transaction exists with a published report recording 80 "MT" and 2 evidence files
    When Prudent records a repayment of 20000000 naira on "2026-12-20"
    Then "Investor A" sees the transaction with an outstanding exposure of 80000000 naira
    And "Alpha Commodities" sees the transaction with an outstanding obligation of 80000000 naira
    And "Investor A" has a total portfolio exposure of 80000000 naira
