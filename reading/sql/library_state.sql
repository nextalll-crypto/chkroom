-- 자람(zaramon) Supabase에 도서관 기록 표 만들기. SQL Editor에 붙여 넣고 Run.
create table if not exists public.library_state (
  academy_id uuid not null default public.my_academy() references public.academies(id) on delete cascade,
  key text not null check (key in ('students','books','srs','comments','lib','loans','settings')),
  data jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid(),
  primary key (academy_id, key)
);
comment on table public.library_state is '영어 도서관(바코드 대출·반납, AR/SR 독서 노트) 기록. 학원별, 항목별 JSON.';
alter table public.library_state enable row level security;
create policy library_read on public.library_state for select to authenticated
  using (academy_id = public.my_academy() and public.my_role() is not null);
create policy library_ins on public.library_state for insert to authenticated
  with check (academy_id = public.my_academy() and public.my_role() is not null);
create policy library_upd on public.library_state for update to authenticated
  using (academy_id = public.my_academy() and public.my_role() is not null)
  with check (academy_id = public.my_academy() and public.my_role() is not null);
create policy library_del on public.library_state for delete to authenticated
  using (academy_id = public.my_academy() and public.is_director());
create or replace function public.library_touch() returns trigger language plpgsql set search_path = public as $$
begin new.updated_at := now(); new.updated_by := auth.uid(); return new; end $$;
create trigger library_state_touch before update on public.library_state for each row execute function public.library_touch();
