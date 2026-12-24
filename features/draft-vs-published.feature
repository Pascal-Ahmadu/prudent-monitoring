Feature: Draft records never affect verified metrics or reach investors
  Unverified information must not change verified transaction performance
  metrics or be published to investors. Published records keep a traceable
  history of creation, verification and amendment.

  Background:
    Given the sample portfolio is loaded
    And the clock reads "2026-12-23T12:00:00Z"

  Scenario: A draft recording a different volume does not move verified metrics
    Given Prudent has a draft report on the "Alpha Commodities" transaction recording a verified volume of 95
    Then the verified volume on the "Alpha Commodities" transaction is 80
    And "Investor A" sees 1 reports on the "Alpha Commodities" transaction

  Scenario: Verification alone does not publish
    Given Prudent has a draft report on the "Horizon Trading" transaction recording a verified volume of 60
    When Prudent verifies that report
    Then "Investor A" sees 0 reports on the "Horizon Trading" transaction
    And the verified volume on the "Horizon Trading" transaction is unknown

  Scenario: A report cannot be published before it is verified
    Given Prudent has a draft report on the "Horizon Trading" transaction recording a verified volume of 60
    When Prudent tries to publish that report
    Then the action is rejected as an invalid transition
    And "Investor A" sees 0 reports on the "Horizon Trading" transaction

  Scenario: A report cannot be verified twice
    Given Prudent has a draft report on the "Horizon Trading" transaction recording a verified volume of 60
    And Prudent has verified that report
    When Prudent tries to verify that report again
    Then the action is rejected as an invalid transition

  Scenario: A published report cannot be edited as if it were a draft
    When Prudent tries to edit the published report on the "Alpha Commodities" transaction as a draft
    Then the action is rejected as an invalid transition

  Scenario: Amending a published report keeps its history and bumps its version
    When Prudent amends the published report on the "Alpha Commodities" transaction with the note "Corrected warehouse location"
    Then that report is at version 2
    And the history of that report reads "created, verified, published, amended"
    And the amendment records the note "Corrected warehouse location"
    And "Investor A" sees 1 reports on the "Alpha Commodities" transaction

  Scenario: Evidence on a draft is invisible until publication
    Given Prudent has a draft report on the "Horizon Trading" transaction recording a verified volume of 60
    And Prudent attaches evidence "silo.jpg" of type "image/jpeg" to that report
    Then "Horizon Trading" sees 0 evidence files on its transaction
    When Prudent verifies and publishes that report
    Then "Horizon Trading" now sees 1 evidence files on its transaction
    And "Investor A" sees 1 evidence files on the "Horizon Trading" transaction

  Scenario: Seeded draft reports are not counted anywhere outside Prudent
    Then Prudent sees 2 reports on the "Alpha Commodities" transaction
    And "Alpha Commodities" sees 1 reports on its transaction
