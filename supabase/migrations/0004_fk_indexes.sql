-- Cover remaining foreign keys flagged by the performance advisor.
create index trips_created_by_idx on public.trips (created_by);
create index expenses_created_by_idx on public.expenses (created_by);
