-- Operator-only diagnostic; not a migration, cron job, or deletion procedure.
-- On a separately authorized target, run as a restricted database operator
-- with read access to these private tables. Never grant application users
-- access to them. Returns aggregate counts only, no identifiers or evidence.
-- 30-day request-age signal is NOT an SLA calculation: there is no verified
-- approval timestamp in the current schema. 90-day closed report age is
-- NOT deletion eligibility: investigation and legal holds are not represented.
-- Never delete records based on these aggregates.
begin transaction isolation level repeatable read read only;
set local timezone = 'UTC';
set local statement_timeout = '10s';
set local lock_timeout = '3s';
select
    transaction_timestamp() as checked_at_utc,
    a.pending_requests,
    a.pending_requested_30_days_ago_review_required,
    a.completed_requests,
    a.request_timestamp_anomalies,
    m.open_message_reports,
    m.closed_reports_90_days_ago_manual_hold_review_required,
    m.report_timestamp_anomalies,
    false as verified_approval_sla_computed,
    false as legal_hold_eligibility_computed,
    false as any_deletion_authorized
from (
    select
        count(*) filter (where completed_at is null)::text as pending_requests,
        count(*) filter (
            where completed_at is null
              and requested_at <= transaction_timestamp() - interval '30 days'
        )::text as pending_requested_30_days_ago_review_required,
        count(*) filter (where completed_at is not null)::text as completed_requests,
        count(*) filter (
            where requested_at > transaction_timestamp()
               or completed_at > transaction_timestamp()
               or completed_at < requested_at
               or (completed_at is null) <> (completed_by is null)
        )::text as request_timestamp_anomalies
    from banana_private.account_deletion_requests
) as a cross join (
    select
        count(*) filter (where reviewed_at is null)::text as open_message_reports,
        count(*) filter (
            where reviewed_at <= transaction_timestamp() - interval '90 days'
              and reviewed_at >= submitted_at and reviewed_by is not null
        )::text as closed_reports_90_days_ago_manual_hold_review_required,
        count(*) filter (
            where submitted_at > transaction_timestamp()
               or reviewed_at > transaction_timestamp()
               or reviewed_at < submitted_at
               or (reviewed_at is null) <> (reviewed_by is null)
        )::text as report_timestamp_anomalies
    from banana_private.message_reports
) as m;
commit;
