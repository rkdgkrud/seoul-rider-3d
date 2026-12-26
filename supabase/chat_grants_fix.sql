-- ============================================================
--  서울 배달 라이더 3D · 실시간 채팅 — 한 줄 패치: anon 테이블 권한 부여
--  증상: REST 조회/저장이 401 "permission denied for table chat_messages"
--        (code 42501, hint: Grant the required privileges to the current role ...)
--  사용법: Supabase → SQL Editor → 아래 2줄 그대로 실행 → New query → Run
-- ============================================================

grant usage on schema public to anon, authenticated;
grant select, insert on table public.chat_messages to anon, authenticated;
