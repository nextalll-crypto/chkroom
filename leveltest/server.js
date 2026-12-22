/* 학원 서버(Supabase) 연결 - 결과 저장, 원생 비밀번호 확인, 선생님 화면
   아래 키는 "공개용 키"라 누구나 봐도 됩니다. 학생 정보는 서버에서 비밀번호가 맞을 때만 내어 줍니다. */
var IVY = window.IVY = window.IVY || {};
IVY.server = (function () {
  var URL = 'https://jjhegbdtbtjkjokqbesj.supabase.co';
  var KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImpqaGVnYmR0YnRqa2pva3FiZXNqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc4NjU1NzksImV4cCI6MjExMzQ0MTU3OX0.V1hOf52HYsKPJuAodDuuHsP0rPv0c-sfkfvjJiUxjcE';
  function rpc(name, args) {
    return fetch(URL + '/rest/v1/rpc/' + name, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: KEY, Authorization: 'Bearer ' + KEY },
      body: JSON.stringify(args || {})
    }).then(function (res) {
      return res.json().catch(function () { return null; }).then(function (body) {
        if (!res.ok) {
          var msg = body && body.message || ('HTTP ' + res.status);
          var e = new Error(msg); e.code = /bad_password/.test(msg) ? 'bad_password' : 'server'; throw e;
        }
        return body;
      });
    }, function () { var e = new Error('network'); e.code = 'network'; throw e; });
  }
  return {
    checkMember: function (pw, name, grade) { return rpc('lt_member_check', { pw: pw, nm: name, gr: grade }); },
    adminRosterInfo: function (pw) { return rpc('lt_admin_roster_info', { admin_pw: pw }); },
    saveResult: function (pw, r) { return rpc('lt_save_result', { pw: pw || '', r: r }); },
    adminResults: function (pw) { return rpc('lt_admin_results', { admin_pw: pw, lim: 1000 }); },
    adminDelete: function (pw, id) { return rpc('lt_admin_delete', { admin_pw: pw, rid: id }); },
    adminSetPassword: function (pw, which, np) { return rpc('lt_admin_set_password', { admin_pw: pw, which: which, new_pw: np }); }
  };
})();
