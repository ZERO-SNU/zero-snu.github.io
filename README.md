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

1. `archetypes/`에서 메뉴와 같은 이름의 파일을 복사해 해당 폴더에 `영문-제목.md`로 넣는다.
2. 그림을 `static/assets/img/posts/<글-이름>/`에 넣는다.
3. 브랜치에서 작업한 뒤 Pull Request를 보낸다. 합치면 1~2분 뒤 홈페이지에 나온다.

| 넣을 것 | 쓰는 법 |
|---|---|
| 그림 | `{{< fig src="/assets/img/posts/<글-이름>/파일.png" alt="그림 설명" width="620" >}}캡션{{< /fig >}}` |
| 수식 | 문장 안은 `\( ... \)`, 한 줄은 `$$ ... $$` |
| 코드 파일 이름 | ` ```python {filename="파일.py"} ` |
| 다른 글 링크 | `[글자]({{< relref "/projects/rr29/raceline" >}})` |

**글의 모양을 맞추는 규칙**

- 문장은 `~이다`, `~한다`로 끝낸다.
- 큰 제목은 `## 1. 제목`, 작은 제목은 `**제목**`만 있는 줄로 쓴다. 목차와 구분선은 자동으로 생긴다.
- 글은 옆으로 나누지 않고 위에서 아래로 쓴다.
- 순서도는 `tools/figs.py`에 더해서 그린다. 색과 글씨가 저절로 맞는다.

## 공개 전에 꼭 확인할 것

> [!IMPORTANT]
> 이 저장소와 홈페이지는 누구나 볼 수 있다.

- 실차 IP, 계정, 비밀번호, 공유기 정보를 쓰지 않는다.
- 다른 사람의 실명이나 얼굴이 나온 사진은 본인이 동의했을 때만 올린다.
- 사진은 위치 정보(EXIF)를 지우고 올린다.
- 대회 측이 준 데이터와 영상은 다시 올려도 되는지 확인한다.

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
| 글의 틀 | `layouts/_partials/zp-post.html` | `hugo server` |
| 순서도 | `tools/figs.py` | 그림 확인 |
| 1년 일정 그림 | `tools/make_year.py` | 그림 확인 |
| Race 규칙과 물리 | `static/race/engine.js` | `node tools/test_race.mjs` |
| Race Guide PDF | `tools/race_guide.py` | PDF 확인 |
| 스켈레톤과 예제 | `examples/` | 올리면 zip은 자동으로 만들어진다 |

Race 규칙을 고치면 모든 팀을 자동으로 다시 채점한다.

</details>
