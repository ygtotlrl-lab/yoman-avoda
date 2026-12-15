-- דוח השימוש — kxbt: הפעולות (sh_history) והכניסות והזמן (sh_usage) ב-48 השעות האחרונות, מקובצים; JSON אחד
with u as (select 'hanhala-ruchanit' app, u.* from (select client_id cid, 'hr-'||lower(regexp_replace(client_id,'[^A-Za-z0-9-]','','g'))||'@users.hanhala-ruchanit.ygtotlrl-lab.github.io' login, full_name nm from hr_users) u(cid, login, nm) union all select 'schar-limud' app, u.* from (select client_id, lower(login), full_name from sl_users) u(cid, login, nm) union all select 'yoman-avoda' app, u.* from (select client_id, lower(login), full_name from ya_users) u(cid, login, nm)),
h as (
  select case when h.table_name like 'hr\_%' then 'hanhala-ruchanit' when h.table_name like 'sl\_%' then 'schar-limud' when h.table_name like 'ya\_%' then 'yoman-avoda' end app, h.changed_at, h.actor,
         coalesce(h.via, case when h.actor in ('postgres', 'supabase_admin') then 'db' when h.actor in ('service_role', 'anon') then 'gate' else 'app' end) via,
         h.devkind
    from public.sh_history h
   where h.changed_at >= now() - interval '48 hours'
     and h.row_key is distinct from 'last_changed'
     and not (h.table_name like '%\_settings%' and h.row_key like '%@%')
     and h.table_name not like '%\_locks' and h.table_name <> 'hr_devices'
     and not (h.op = 'UPDATE' and (h.old_row - 'updated_at') = (h.new_row - 'updated_at'))
),
a as (
  select h.app, case when h.changed_at >= now() - interval '24 hours' then 'cur' else 'prev' end per,
         extract(hour from h.changed_at at time zone 'Asia/Jerusalem')::int hr,
         case when h.via in ('model', 'db', 'automation') then 'model' when h.via = 'gate' then 'gate' else 'app' end who,
         case when h.via = 'app' then coalesce(x.nm, 'משתמש אחר') end person, h.devkind dev, count(*) n
    from h left join u x on x.app = h.app and x.login = lower(h.actor)
   where h.app is not null
   group by 1, 2, 3, 4, 5, 6
),
s as (
  select g.app, coalesce(x.nm, 'משתמש אחר') person, g.devkind dev,
         case when g.hour >= date_trunc('hour', now() - interval '24 hours') then 'cur' else 'prev' end per,
         sum(g.opens) opens, sum(g.active_seconds) secs
    from public.sh_usage g left join u x on x.app = g.app and x.cid = g.user_key
   where g.hour >= date_trunc('hour', now() - interval '48 hours')
   group by 1, 2, 3, 4
)
select json_build_object('acts', (select coalesce(json_agg(a), '[]') from a), 'usage', (select coalesce(json_agg(s), '[]') from s)) r;
