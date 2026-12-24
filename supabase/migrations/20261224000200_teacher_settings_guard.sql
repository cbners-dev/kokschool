-- Teachers can read portal settings (points, engagement schedules, class
-- assignments), but must not write them. In particular the
-- `settings:teacherAssignments` document decides which classes a teacher may
-- publish announcements to, so write access there would let a teacher assign
-- themselves any class and bypass the announcement guard. Settings remain
-- manageable by administrator roles only.

create or replace function public.can_manage(coll text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select case public.current_role()
    when 'SUPER_ADMIN' then true
    when 'ADMIN' then true
    when 'ADMIN_PRIMARY' then true
    when 'ADMIN_SECONDARY' then true
    when 'REGISTRAR' then coll in ('applications', 'students', 'enquiries', 'announcements')
    when 'ACCOUNTANT' then coll in ('students', 'payments', 'announcements')
    when 'LIBRARIAN' then coll in ('resources', 'announcements')
    when 'TEACHER' then coll in (
      'announcements', 'materials', 'timetable', 'assignments', 'quizzes',
      'readingResources', 'results', 'attendance', 'competitions',
      'competitionScores', 'devotionals', 'characterChallenges',
      'characterNominations', 'pointEntries', 'studentBadges', 'submissions',
      'redemptions'
    )
    else false
  end
  and coll <> 'paymentSecrets';
$$;
