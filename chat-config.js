/* ===== chat-config.js — 서울 배달 라이더 3D · 실시간 채팅(Supabase) 설정 =====
 *
 *  아래 두 값을 비워 두면 → '체험 채팅 모드'
 *    (내 메시지는 이 기기에만 저장되고, 20~40초마다 NPC 라이더들이 대화를 주고받아요)
 *
 *  Supabase 프로젝트를 만든 뒤 supabase/chat_setup.sql 을 실행하고
 *  아래 supabaseUrl / supabaseAnonKey 만 채우면
 *  코드 수정 없이 모든 기기가 같은 채팅방에 연결되어 진짜 실시간 채팅이 됩니다.
 *    예) supabaseUrl    : 'https://abcdefghijkl.supabase.co'
 *        supabaseAnonKey: 'eyJhbGciOiJIUzI1NiIs...' 또는 'sb_publishable_...'
 */
window.SR3D_CHAT_CONFIG = {
  supabaseUrl: 'https://hlhverwrqncwreagzlqj.supabase.co',
  supabaseAnonKey: 'sb_publishable_oZjFrKeDO48F9MICEzSJvg_p4Sm1KL6',
  channel: 'seoul-rider-global'
};
