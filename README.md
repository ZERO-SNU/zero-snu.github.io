<div align="center">

<a href="https://zero-snu.github.io/"><img src="static/images/share-logo.jpg" alt="서울대학교 자율주행 동아리 ZERO" width="640"></a>

서울대학교 자율주행 동아리 ZERO의 홈페이지다.

[홈페이지](https://zero-snu.github.io/) · [동아리 소개](https://zero-snu.github.io/about/) · [2027 ZERO RACE](https://zero-snu.github.io/race/)

</div>

> [!NOTE]
> ZERO Race에 참가하는 부원은 [teams 폴더](teams)의 설명만 보면 된다.

## 메뉴와 폴더

| 메뉴 | 고치는 곳 | 내용 |
|---|---|---|
| Projects | `content/projects/<프로젝트>/` | 프로젝트별 알고리즘과 코드 |
| Build | `content/build/` | 차량 조립, 센서 설정, 설치 |
| Lab | `content/lab/` | 부원별 공부와 실험 |
| News | `data/news.yaml` | 대회, 활동, 기사 카드. 긴 글은 `content/news/`에 쓰고 카드에서 연결한다 |
| Race | `content/race/`, `static/race/` | 부원 시뮬레이터 대회. 팀 코드는 `teams/`에 올린다 |
| 동아리 소개 | `content/about.md` | 앞부분의 값만 고치면 된다 |

## 글 올리는 법

**[글 올리는 법](CONTRIBUTING.md)에 순서와 규칙이 있다.** 글 틀을 복사해 내용만 채우면 목차, 구분선, 글씨체, 색은 자동으로 맞춰진다. Pull Request를 보내면 규칙에 맞는지 자동으로 검사한다.

> [!IMPORTANT]
> 이 저장소와 홈페이지는 누구나 볼 수 있다. 실차 IP, 계정, 비밀번호, 동의하지 않은 사람의 실명과 얼굴은 올리지 않는다.

<details>
<summary><b>내 컴퓨터에서 미리 보기</b></summary>

<br>

[Hugo](https://gohugo.io/installation/) extended 버전을 설치하고 이 폴더에서 `hugo server`를 실행한다. http://localhost:1313/ 에서 보인다.

테마는 [Hextra](https://github.com/imfing/hextra) v0.13.1이다(MIT, `themes/hextra`).

</details>

<details>
<summary><b>화면과 도구를 고칠 때</b></summary>

<br>

| 무엇 | 파일 | 고친 뒤 확인 |
|---|---|---|
| 홈의 주행 | `static/home/sim.js`, 화면은 `home.js`, 차는 `car.js` | `node tools/test_sim.mjs` |
| 홈의 트랙 | `tools/make_track.py` | `node tools/test_sim.mjs` |
| 글의 규칙 검사 | `tools/check_posts.py` | `python3 tools/test_posts.py` |
| 글의 틀 | `layouts/_partials/zp-post.html` | `hugo server` |
| 순서도 | 글 안의 `flow`는 `layouts/_shortcodes/flow.html`, 그림 파일은 `tools/figs.py` | 그림 확인 |
| 1년 일정 그림 | `tools/make_year.py` | 그림 확인 |
| Race 규칙과 물리 | `static/race/engine.js` | `node tools/test_race.mjs` |
| Race Guide PDF | `tools/race_guide.py` | PDF 확인 |
| 스켈레톤과 예제 | `examples/` | 올리면 zip은 자동으로 만들어진다 |

Race 규칙을 고치면 모든 팀을 자동으로 다시 채점한다.

</details>
