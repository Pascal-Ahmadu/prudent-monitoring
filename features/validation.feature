Feature: Input validation
  Invalid records are rejected before anything is stored.

  Background:
    Given the platform has Prudent staff, two investors and three investees

  Scenario: Capital deployed must be positive
    When Prudent tries to create a "sesame" transaction for "Alpha Commodities" financed by "Investor A" with capital of 0 naira and an expected volume of 100 "MT"
    Then the action is rejected as invalid input

  Scenario: Expected volume must be positive
    When Prudent tries to create a "sesame" transaction for "Alpha Commodities" financed by "Investor A" with capital of 1000000 naira and an expected volume of 0 "MT"
    Then the action is rejected as invalid input

  Scenario: A transaction needs a known investee and investor
    When Prudent tries to create a "sesame" transaction for "Nobody Ltd" financed by "Investor A" with capital of 1000000 naira and an expected volume of 10 "MT"
    Then the action is rejected as invalid input

  Scenario: A milestone needs a valid due date
    Given the Alpha sesame transaction exists
    When Prudent tries to add a milestone "Bad date" due on "31/12/2026"
    Then the action is rejected as invalid input

  Scenario: A verified volume cannot be negative
    Given the Alpha sesame transaction exists
    When Prudent tries to create a draft monitoring report "Bad volume" recording a verified volume of -5
    Then the action is rejected as invalid input

  Scenario: Evidence must be an image or a PDF
    Given the Alpha sesame transaction exists with a draft report recording 80 "MT" and 0 evidence files
    When Prudent tries to attach evidence "macro.xlsm" of type "application/vnd.ms-excel.sheet.macroEnabled.12" to the report
    Then the action is rejected as invalid input

  Scenario: Evidence is capped at 10 MB
    Given the Alpha sesame transaction exists with a draft report recording 80 "MT" and 0 evidence files
    When Prudent tries to attach evidence "huge.jpg" of type "image/jpeg" and size 10485761 bytes to the report
    Then the action is rejected as invalid input

  Scenario: A recommendation cannot be empty
    Given the Alpha sesame transaction exists
    When Prudent tries to record an empty recommendation on the transaction
    Then the action is rejected as invalid input
