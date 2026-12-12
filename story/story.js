'use strict';
const byId = id => document.getElementById(id);
const idea = byId('idea'), result = byId('result'), generate = byId('generate');
let noticeTimer;
function notify(message) {
  clearTimeout(noticeTimer);
  byId('notice').textContent = message;
  noticeTimer = setTimeout(() => { byId('notice').textContent = ''; }, 3200);
}
byId('share').onclick = async () => {
  const url = document.querySelector('meta[property="og:url"]').content;
  try {
    await navigator.clipboard.writeText(url);
    notify('소개 페이지 링크를 복사했습니다.');
  } catch {
    window.prompt('아래 소개 페이지 주소를 복사하세요.', url);
  }
};

// Keep preview, clipboard and download in sync with the shared Korean text.
async function prepare() {
  const response = await fetch('prompt.txt');
  if (!response.ok) throw Error('Prompt not available');
  const doc = await response.text();
  const section = doc.match(/─+ 복사 시작 ─+([\s\S]+?)─+ 복사 끝 ─+/);
  const examples = Array.from(doc.matchAll(/^예시 [①②③] (.+)$/gm), match => match[1]);
  if (!section || examples.length !== 3) throw Error('Incomplete prompt');
  const body = section[1].trim().replace(/^내 아이디어: .+/, '');
  function update() {
    result.value = '내 아이디어: ' + (idea.value.trim() || '알아서 추천하고 바로 만들어 줘') + body;
  }
  idea.oninput = update;
  document.querySelectorAll('.examples button').forEach((button, index) => {
    button.onclick = () => {
      idea.value = examples[index];
      update();
      idea.focus({preventScroll:true});
    };
  });
  generate.onclick = async () => {
    update();
    try {
      await navigator.clipboard.writeText(result.value);
      notify('복사했습니다. 코딩 AI에 붙여 넣으세요.');
    } catch {
      byId('preview').open = true;
      result.focus();
      result.select();
      notify('자동 복사가 차단됐습니다. 선택된 내용을 직접 복사하세요.');
    }
  };
  update();
  generate.disabled = false;
}
prepare().catch(() => {
  document.querySelector('.editor').innerHTML = '<a href="prompt.txt">프롬프트 원문을 열어 복사하기 ↗</a>';
});
