// Tells the owner how a review run went, on Telegram. Always prints the message; sends it only when
// TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID are set (secrets), so a missing setup never breaks the run.
import fs from 'node:fs';

const { KIND, JOB_STATUS, WAITING, RUN_URL, PR_URL, MERGED, TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID } = process.env;
const SITE = 'https://www.kidswaffle.com/#reviews';
const read = (f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8').trim() : '');
const failed = JOB_STATUS && JOB_STATUS !== 'success';
const attempt = Number(process.env.ATTEMPT || 1), maxAttempts = Number(process.env.MAX_ATTEMPTS || 1);
const final = attempt >= maxAttempts;

let msg;
if (KIND === 'publish') {
  msg = failed
    ? `❌ 후기 자동 게시에 실패했습니다.\n실행 기록: ${RUN_URL}`
    : `✅ 후기가 홈페이지에 게시되었습니다. (승인 요청 ${(MERGED || '').trim()})\n${SITE}`;
} else if (failed && !final) {
  console.log(`attempt ${attempt}/${maxAttempts} failed; another attempt on a new server will follow, no message sent`);
  process.exit(0);
} else if (failed) {
  msg = `❌ 후기 월간 자동 수집에 ${maxAttempts}번 모두 실패했습니다.\n클래스콕 방화벽이 GitHub 서버의 접속을 막고 있을 수 있습니다. 내일 자동으로 다시 시도합니다(일·월요일).\n실행 기록: ${RUN_URL}\n(계속 실패하면 Claude에게 이 메시지를 전달해 주세요.)`;
} else if (WAITING && WAITING !== '0') {
  msg = `⏸ 후기 월간 수집을 건너뛰었습니다.\n아직 처리되지 않은 승인 요청이 ${WAITING}건 있습니다. 먼저 확인해 주세요.\n${RUN_URL}`;
} else if (PR_URL && read('pr-title.txt')) {
  const title = read('pr-title.txt');
  const photos = title.includes('[사진 확인 필요]');
  msg = `✅ 후기 월간 수집이 끝났습니다.\n${title.replace('[사진 확인 필요] ', '')}\n\n` +
    (photos
      ? '📷 사진이 있어서 자동 게시되지 않습니다. 가려진 얼굴을 확인하고 직접 승인(Merge)해 주세요.'
      : '3일 안에 막지 않으면 자동으로 게시됩니다. 막으려면 Close를 누르세요.') +
    `\n\n확인하기: ${PR_URL}`;
} else {
  msg = `ℹ️ 후기 월간 수집이 끝났습니다.\n새로 올릴 후기가 없어서 그대로 유지됩니다.\n${RUN_URL}`;
}

console.log(msg);
if (!TELEGRAM_BOT_TOKEN || !TELEGRAM_CHAT_ID) { console.log('telegram: not configured, message not sent'); process.exit(0); }
const res = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
  method: 'POST', headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ chat_id: TELEGRAM_CHAT_ID, text: msg, disable_web_page_preview: true })
});
console.log(res.ok ? 'telegram: sent' : `telegram: failed ${res.status} ${(await res.text()).slice(0, 200)}`);
