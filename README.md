# SNU ZERO

서울대학교 기계공학부 소속 자율주행 동아리 ZERO의 홈페이지입니다.
사이트: https://gangheejo.github.io/SNU-ZERO/

## 메뉴

| 메뉴 | 폴더 | 내용 |
|---|---|---|
| Projects | `content/projects/<프로젝트>/` | 프로젝트별 알고리즘과 코드. 글 제목은 `[프로젝트 이름]`으로 시작 |
| FMTC | `content/fmtc/` | 부원들의 FMTC 인턴 활동. 제목은 `[FMTC 활동 이름]`으로 시작 |
| Build | `content/build/` | 차량 조립, 센서 설정, 설치 |
| Lab | `content/lab/` | 부원별 공부와 실험 |
| Race | `content/race/` | 대회와 동아리 소식 |
| Team | `content/team/` | 동아리 소개 |

## 글 올리는 법

1. 해당 폴더에 `영문-제목.md`를 만듭니다. `archetypes/`의 같은 이름 파일을 복사해 쓰면 됩니다.
2. 그림은 `static/assets/img/posts/<글-이름>/`에 넣고 아래처럼 씁니다.
   `{{< fig src="/assets/img/posts/<글-이름>/파일.png" alt="그림 설명" width="620" >}}캡션{{< /fig >}}`
3. 문장 안 수식은 `\( ... \)`, 한 줄 수식은 `$$ ... $$`, 코드 파일명은 ` ```python {filename="파일.py"} `로 씁니다.
4. 글의 문장은 `~이다`, `~한다`로 끝냅니다.
5. 다른 글 링크는 `[글자]({{< relref "/projects/rr29/raceline" >}})`로 씁니다.
6. 브랜치에서 작업한 뒤 Pull Request를 보내 주세요. 합치면 1~2분 뒤 사이트에 반영됩니다.

## 공개 전에 꼭 확인할 것

이 사이트는 전체 공개입니다.

- 실차 IP, 계정, 비밀번호, 공유기 정보 같은 내부 정보를 쓰지 않습니다.
- 다른 사람의 실명이나 얼굴이 나온 사진은 본인 동의 없이 올리지 않습니다.
- 사진은 위치 정보(EXIF)가 지워진 것을 씁니다.
- 대회 측이 제공한 데이터·영상은 재배포가 허용되는지 확인합니다.

## 로컬에서 미리 보기 (선택)

[Hugo](https://gohugo.io/installation/) extended 버전을 설치한 뒤 `hugo server`를 실행하면 http://localhost:1313/SNU-ZERO/ 에서 볼 수 있습니다.

테마: [Hextra](https://github.com/imfing/hextra) v0.13.1 (MIT, `themes/hextra`)
