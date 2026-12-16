# Spec Delta

## ADDED Requirements

### Requirement: A finalised log notifies the matching recipients

When a log of `LogMonitorIntegration` reaches a final status — `SUCCESS`, `WARNING` or `ERROR` — the system SHALL send one notification e-mail per recipient resolved from the rules of that log's integration whose flag for that status is set. A log SHALL reach a final status either by being created with it, or by having its status updated from `RUNNING` to it; a log created as `RUNNING` SHALL notify nobody until it is finalised. A log SHALL notify at most once: once it has left `RUNNING`, a later status change SHALL NOT notify again. Recipients SHALL be the users referenced directly by a matching rule plus all users linked to the group of a matching rule. A recipient SHALL receive at most one e-mail per log, even when reached by several matching rules. A user without an e-mail address SHALL be skipped.

#### Scenario: Execution finalised in error

- **WHEN** a log created as `RUNNING` for an integration whose rule for user "joao.freitas@hr-path.com" has the `ERROR` flag set has its status updated to `ERROR`
- **THEN** exactly one e-mail about that log is sent to joao.freitas@hr-path.com

#### Scenario: Still running

- **WHEN** a log is created as `RUNNING` for an integration that has notification rules, and batches are appended to it
- **THEN** no e-mail is sent

#### Scenario: Created already final

- **WHEN** a log is created directly with status `ERROR` for an integration whose rule has the `ERROR` flag set
- **THEN** exactly one e-mail about that log is sent, at its creation

#### Scenario: Status corrected afterwards

- **WHEN** a log that already notified as `ERROR` has its status updated to `SUCCESS`
- **THEN** no further e-mail is sent

#### Scenario: Group members notified

- **WHEN** a log is finalised as `WARNING` and the integration's rule for the group "Employee Central HR Admin" (3 users) has the `WARNING` flag set
- **THEN** one e-mail about that log is sent to each of the 3 users of that group

#### Scenario: Recipient reached twice

- **WHEN** a user is both a direct recipient and a member of a notified group, and both rules match the log's status
- **THEN** that user receives exactly one e-mail

#### Scenario: Status not selected

- **WHEN** a log is finalised as `SUCCESS` and the integration's only rule has just the `ERROR` flag set
- **THEN** no e-mail is sent

#### Scenario: No rules

- **WHEN** a log is finalised for an integration that has no notification rules
- **THEN** no e-mail is sent and the log keeps its new status

## MODIFIED Requirements

### Requirement: Notifying never affects ingestion

Resolving recipients and sending e-mail SHALL happen only after the log's final status has been committed, and SHALL NOT change the response of the request that finalised it — the creation of the log or the update of its status — nor the stored log and its payload records. Any failure while resolving recipients or sending SHALL be logged with the log's ID and SHALL NOT be returned to the caller. A failure for one recipient SHALL NOT prevent the e-mail to the other recipients.

#### Scenario: SMTP unreachable

- **WHEN** a log is finalised while the mail server refuses the connection
- **THEN** the request still succeeds, the log is readable afterwards with its new status, and the failure is written to the server log

#### Scenario: One invalid recipient

- **WHEN** the mail server rejects one of three recipients
- **THEN** the other two still receive the e-mail

#### Scenario: Ingestion response unchanged

- **WHEN** a log that matches several notification rules is finalised
- **THEN** the response carries no notification data, and the log's payload records are untouched

## REMOVED Requirements

### Requirement: A created log notifies the matching recipients

**Reason**: Creating a log no longer means the execution finished — a sender keeps the log `RUNNING` while it appends batches — so the notification is now triggered when the log reaches a final status, covered by "A finalised log notifies the matching recipients" in this delta.
**Migration**: A sender that posts a log already carrying its final status is unaffected and still notifies at creation. A sender that wants to append batches posts the log as `RUNNING` and updates its status when the last batch is in.
