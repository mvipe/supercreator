-- One-time repair: an earlier version moved every automation to the most
-- recently connected Instagram account. This puts each automation back on the
-- account it actually sent DMs from (taken from its activity log).
-- Automations that never sent anything can't be traced and stay where they are.
update mp_autodm_rules r
set ig_account_id = l.ig_account_id,
    updated_at = now()
from (
  select distinct on (rule_id) rule_id, ig_account_id
  from mp_autodm_logs
  where rule_id is not null and ig_account_id is not null
  order by rule_id, created_at desc
) l
where r.id = l.rule_id
  and r.ig_account_id is distinct from l.ig_account_id;
