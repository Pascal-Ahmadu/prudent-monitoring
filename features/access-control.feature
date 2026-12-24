Feature: Data ownership and access control
  Investees own their records, Prudent maintains them, and investors have
  contractually mandated access. Each party sees only what it is entitled to,
  and an investee cannot revoke an investor's authorised access.

  Background:
    Given the sample portfolio is loaded

  Scenario: Prudent sees every transaction
    Then Prudent can see exactly the transactions of "Alpha Commodities, Horizon Trading, Meridian Minerals"

  Scenario: An investor sees only the transactions it financed
    Then "Investor A" can see exactly the transactions of "Alpha Commodities, Horizon Trading" while "Investor B" can see exactly "Meridian Minerals"

  Scenario: An investee sees only its own transactions
    Then "Alpha Commodities" can see exactly the transactions of "Alpha Commodities" while "Meridian Minerals" can see exactly "Meridian Minerals"

  Scenario: Requesting another investor's transaction directly does not reveal it
    When "Investor B" requests the "Alpha Commodities" transaction
    Then the request fails as not found

  Scenario: Requesting another investee's transaction directly does not reveal it
    When "Meridian Minerals" requests the "Alpha Commodities" transaction
    Then the request fails as not found

  Scenario: An investor cannot write monitoring data
    When "Investor A" tries to create a draft report on the "Alpha Commodities" transaction
    Then the action is rejected as access denied

  Scenario: An investee cannot record its own monitoring data
    When "Alpha Commodities" tries to create a draft report on the "Alpha Commodities" transaction
    Then the action is rejected as access denied

  Scenario: Only Prudent can record repayments
    When "Alpha Commodities" tries to record a repayment of 1000000 naira on the "Alpha Commodities" transaction
    Then the action is rejected as access denied

  Scenario: An investee cannot revoke an investor's authorised access
    When "Alpha Commodities" tries to reassign the "Alpha Commodities" transaction to "Investor B"
    Then the action is rejected as access denied
    And "Investor A" can see exactly the transactions of "Alpha Commodities, Horizon Trading"

  Scenario: Prudent can reassign the investor on a transaction
    When Prudent reassigns the "Horizon Trading" transaction to "Investor B"
    Then "Investor B" can see exactly the transactions of "Horizon Trading, Meridian Minerals" while "Investor A" can see exactly "Alpha Commodities"

  Scenario: An investee can see which investors have access to its records
    Then "Alpha Commodities" sees that the investors with access are "Investor A" while "Meridian Minerals" sees "Investor B"

  Scenario: Only Prudent can read the audit log
    When "Investor A" requests the audit log
    Then the action is rejected as access denied
    And Prudent can read the audit log
