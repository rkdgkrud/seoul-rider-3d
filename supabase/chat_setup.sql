-- ============================================================
--  서울 배달 라이더 3D · 실시간 채팅(Supabase) 설정 SQL
--  사용법: Supabase 프로젝트 → SQL Editor → 이 파일 전체 실행
--  실행 후 chat-config.js 의 supabaseUrl / supabaseAnonKey 만 채우면
--  코드 수정 없이 모든 기기가 같은 채팅방에 연결됩니다.
-- ============================================================

-- 1) 채팅 메시지 테이블 (길이 제한 CHECK 포함)
create table if not exists public.chat_messages (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  nickname    text not null check (char_length(btrim(nickname)) between 1 and 16),
  body        text not null check (char_length(btrim(body)) between 1 and 140),
  zone        text not null default '명동 거리' check (char_length(zone) <= 24)
);

comment on table public.chat_messages is
  '서울 배달 라이더 3D — 전체 채팅 메시지 (익명 읽기/쓰기만 허용 · 24시간 보관 권장)';

-- 2) 최근 50개 조회 / 구역별 조회 / 오래된 메시지 정리용 인덱스
create index if not exists chat_messages_created_at_idx
  on public.chat_messages (created_at desc);
create index if not exists chat_messages_zone_created_idx
  on public.chat_messages (zone, created_at desc);

-- 3) 테이블 권한(GRANT) — 꼭 필요!
--    Supabase 프로젝트 설정에 따라 새 테이블에 anon/authenticated 기본 권한이
--    자동으로 붙지 않아 REST 가 "permission denied for table chat_messages"(401) 를 냅니다.
--    RLS 정책과 별개로 아래 GRANT 가 있어야 SELECT/INSERT 가 통과합니다.
grant usage on schema public to anon, authenticated;
grant select, insert on table public.chat_messages to anon, authenticated;

-- 4) RLS: 익명(anon)·로그인 사용자 읽기(SELECT) / 쓰기(INSERT)만 허용
--    UPDATE·DELETE 정책이 없으므로 익명 키로는 수정·삭제할 수 없습니다.
alter table public.chat_messages enable row level security;

drop policy if exists "sr3d_chat_select_anon" on public.chat_messages;
create policy "sr3d_chat_select_anon"
  on public.chat_messages for select
  to anon, authenticated
  using (true);

drop policy if exists "sr3d_chat_insert_anon" on public.chat_messages;
create policy "sr3d_chat_insert_anon"
  on public.chat_messages for insert
  to anon, authenticated
  with check (
    char_length(btrim(nickname)) between 1 and 16
    and char_length(btrim(body)) between 1 and 140
    and char_length(zone) <= 24
  );

-- 5) Realtime: postgres_changes publication 에 테이블 추가
--    (Realtime Broadcast 는 publication 없이도 동작하지만, postgres_changes 도 같이 쓸 수 있게 켜 둡니다)
do $$
begin
  alter publication supabase_realtime add table public.chat_messages;
exception
  when duplicate_object then
    null; -- 이미 추가됨
  when undefined_object then
    raise notice 'supabase_realtime publication 이 없어 건너뜁니다. Supabase Dashboard → Database → Publications 에서 chat_messages 를 켜 주세요.';
end $$;

-- ============================================================
-- 6) [선택] 24시간 지난 메시지 자동 정리 가이드
-- ------------------------------------------------------------
--  · Supabase Dashboard → Database → Extensions 에서 pg_cron 을 켠 뒤,
--    아래 주석을 풀어 한 번 실행하면 매시 15분에 24시간 지난 메시지를 지워요.
--
--    select cron.schedule(
--      'sr3d-chat-cleanup-24h',
--      '15 * * * *',
--      $$ delete from public.chat_messages where created_at < now() - interval '24 hours'; $$
--    );
--
--  · pg_cron 을 쓰지 않으면 Dashboard → Table Editor 에서 가끔 정리하거나,
--    Edge Function / GitHub Action 에서 service_role 키로 같은 DELETE 문을 주기 실행하세요.
--    (익명 anon 키에는 DELETE 정책이 없어 아무도 남의 메시지를 지울 수 없습니다.
--     정리 작업은 service_role 키 또는 SQL Editor 에서만 가능합니다.)
--
--  · 예약된 정리 작업 취소: select cron.unschedule('sr3d-chat-cleanup-24h');
-- ============================================================

-- ============================================================
-- 7) [선택] Realtime Authorization 을 켠 프로젝트용 공개 채널 정책
-- ------------------------------------------------------------
--  기본 설정에서는 필요 없습니다. Supabase Dashboard → Realtime Settings 에서
--  'Realtime Authorization' 을 활성화한 경우에만 아래 주석을 풀어 실행하세요.
--  (chat-config.js 의 channel 을 바꿨다면 주제 이름도 맞춰 주세요.)
--
--  create policy "sr3d_chat_rt_broadcast" on realtime.messages
--    for insert to anon with check (topic = 'realtime:seoul-rider-global');
--  create policy "sr3d_chat_rt_read" on realtime.messages
--    for select to anon using (topic = 'realtime:seoul-rider-global');
-- ============================================================
