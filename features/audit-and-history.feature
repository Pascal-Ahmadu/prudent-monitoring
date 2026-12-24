Feature: Activity tracking and auditability
  Every write is attributed to an actor and timestamped, and published
  reports carry a traceable history of creation, verification and amendment.

  Background:
    Given the sample portfolio is loaded
    And the clock reads "2026-12-23T12:00:00Z"

  Scenario: Recording a repayment leaves an audit entry
    When Prudent records a repayment of 5000000 naira on the "Horizon Trading" transaction dated "2026-12-22"
    Then the latest audit entry is "repayment.recorded" by the Prudent user at "2026-12-23T12:00:00Z"
    And the latest audit entry refers to the "Horizon Trading" transaction

  Scenario: Publishing a report leaves an audit trail including the alert it raised
    Given Prudent has a draft report on the "Horizon Trading" transaction recording a verified volume of 60
    When Prudent verifies and publishes that report
    Then the most recent audit actions are "report.created, report.verified, report.published, alert.raised"

  Scenario: Report history records who did what and when
    Given Prudent has a draft report on the "Horizon Trading" transaction recording a verified volume of 110
    And the clock reads "2026-12-24T09:00:00Z"
    When Prudent verifies that report
    And the clock advances to "2026-12-25T09:00:00Z"
    And Prudent publishes that report
    Then the history of that report reads "created, verified, published"
    And the history of that report shows "verified" at "2026-12-24T09:00:00Z" and "published" at "2026-12-25T09:00:00Z", both by the Prudent user

  Scenario: Seeded data was created through the same audited path
    Then the audit log contains at least 3 "transaction.created" entries
