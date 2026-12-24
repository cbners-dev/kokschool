-- KOK production had no `settings:teacherAssignments` portal document, so the
-- new announcement guard had no class assignments to read. Seed KOK's own
-- default assignments once; administrators can then change them from Team
-- (which persists the settings document to this row). Safe to re-run and
-- never overwrites an existing row.

begin;

insert into public.documents (collection, record_id, division, owner_ids, data)
values (
  'settings',
  'teacherAssignments',
  null,
  '{}'::text[],
  '[
    {"userId":"usr-primary-teacher1","className":"Primary 3","classNames":["Primary 3"],"subjects":[]},
    {"userId":"usr-primary-teacher2","className":"Primary 4","classNames":["Primary 4"],"subjects":[]},
    {"userId":"usr-secondary-teacher1","classNames":["JSS 1","JSS 2","JSS 3","SSS 1","SSS 2","SSS 3"],"subjects":["Mathematics"]},
    {"userId":"usr-secondary-teacher2","classNames":["JSS 1","JSS 2","JSS 3","SSS 1","SSS 2","SSS 3"],"subjects":["English Language"]},
    {"userId":"usr-teacher","classNames":["JSS 1","JSS 2","JSS 3","SSS 1","SSS 2","SSS 3"],"subjects":["Basic Science","Biology","Physics","Chemistry","Computer Science"]}
  ]'::jsonb
)
on conflict (collection, record_id) do nothing;

commit;
