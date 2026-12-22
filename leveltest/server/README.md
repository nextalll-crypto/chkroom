# 학원 서버 (Supabase)

- 프로젝트: `ivy-leveltest` (Zaram-ON 조직, 서울 지역, 무료 요금제). 학원 관리 프로그램(zaramon)과는 따로 만든 프로젝트입니다.
- 표: `lt_results`(시험 결과), `lt_settings`(비밀번호, 암호화해서 보관). 두 표 모두 밖에서 직접 읽거나 쓸 수 없습니다 (RLS 켜짐, 규칙 없음, 권한 회수).
- 밖에서 부를 수 있는 기능(RPC):
  - `lt_check_member(pw)` 원생 비밀번호 확인
  - `lt_save_result(pw, r)` 결과 저장 (원생=비밀번호 확인, 체험=보호자 동의 확인)
  - `lt_admin_results(admin_pw, lim)` / `lt_admin_delete(admin_pw, rid)` / `lt_admin_set_password(admin_pw, which, new_pw)` 선생님 화면용
- 비밀번호는 이 저장소에 적지 않습니다. 선생님 화면 → "비밀번호 바꾸기"에서 바꿉니다.
- 표 만들기 SQL은 Supabase 마이그레이션 `leveltest_results_and_passwords` 에 기록되어 있습니다 (비밀번호 넣는 줄은 없음).
- 아직 안 한 것: 정답 채점을 서버로 옮기기(지금은 정답이 items.js에 있음), 체험생 정보 보관 기간 지나면 자동 삭제.
