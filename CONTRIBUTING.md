# 글 올리는 법

글 내용만 쓰면 된다. 목차, 구분선, 글씨체, 색, 배경은 자동으로 맞춰진다. 브라우저만 있으면 되고 설치할 것은 없다.

## 순서

**1. 글 틀을 복사한다**

| 무엇을 쓰나 | 글 틀 | 넣을 폴더 |
|---|---|---|
| 프로젝트의 알고리즘과 코드 | [projects.md](archetypes/projects.md?plain=1) | `content/projects/<프로젝트>/` |
| 차량 조립, 설정, 설치 | [build.md](archetypes/build.md?plain=1) | `content/build/car10/`(1/10 차), `content/build/car8/`(1/8 차) |
| 개인 공부와 실험 | [lab.md](archetypes/lab.md?plain=1) | `content/lab/` |
| 대회와 활동 이야기 | [news.md](archetypes/news.md?plain=1) | `content/news/` |

글 틀을 열고 오른쪽 위의 복사 버튼을 누른다. 넣을 폴더로 가서 **Add file → Create new file**을 누르고 붙여 넣는다. 파일 이름은 `lidar-basic.md`처럼 영문 소문자로 짓는다.

**2. 내용을 채운다**

맨 위 `---` 사이의 제목, 한 줄 설명, 날짜, 이름을 바꾸고 본문을 쓴다. **Preview**는 GitHub 모양으로 보여 주므로 실제 홈페이지와 다르다.

**3. 그림을 넣는다**

`static/assets/img/posts/` 폴더에서 **Add file → Upload files**를 누르고, 글 이름과 같은 폴더째 끌어다 놓는다.

**4. Pull Request를 보낸다**

올릴 때 **Create a new branch**를 고르면 Pull Request 화면이 열린다. 1분쯤 뒤 규칙 검사 결과가 나온다.

- 초록색: 합치면 1~2분 뒤 홈페이지에 나온다.
- 빨간색: **Details**를 누르면 몇째 줄을 어떻게 고칠지 나온다.

## 지킬 것

**글**

- 문장은 짧게, `~이다`, `~한다`로 끝낸다.
- 큰 제목은 `## 1. 제목`, 작은 제목은 `**제목**`만 있는 줄로 쓴다.
- 처음 보는 사람이 읽는다고 생각하고, 새 말은 처음 나올 때 풀어 쓴다.
- 옆으로 나누지 않고 위에서 아래로 쓴다. 나열할 것은 `-`로 쓴다.
- 확인한 사실만 쓴다. 문제점은 글 맨 아래에 모은다.
- 링크는 꼭 필요한 것만 단다.

**그림**

- 바탕은 흰색, 글씨체는 나눔스퀘어 네오로 한다.
- 색은 파랑 `#1d5fc4`, 주황 `#f26a1b`, 남색 `#1b2b4d`, 연한 파랑 `#e6edf7`을 쓴다. 빨강은 장애물과 경고에만 쓴다.
- 그림은 1 MB, 영상은 8 MB 아래로 줄인다.

**올리면 안 되는 것** (저장소와 홈페이지는 누구나 볼 수 있다)

- 실차 IP, 계정, 비밀번호, 공유기 정보
- 비공개 저장소의 코드와 내용
- 동의하지 않은 사람의 실명과 얼굴, 사진에 남은 위치 정보
- 다시 올려도 되는지 모르는 대회 측 자료

## 쓰는 법

| 넣을 것 | 쓰는 법 |
|---|---|
| 그림 | `{{< fig src="/assets/img/posts/글-이름/파일.png" alt="그림 설명" width="620" >}}캡션{{< /fig >}}` |
| 순서도 | `{{< flow "LiDAR \| 거리를 잰다" "*판단 \| 어디로 갈지" "모터 \| 움직인다" >}}캡션{{< /flow >}}` |
| 영상 | `{{< vid src="/assets/img/posts/글-이름/파일.mp4" alt="영상 설명" width="620" >}}캡션{{< /vid >}}` |
| 접는 칸 | `{{% details title="제목" closed="true" %}}`로 열고 `{{% /details %}}`로 닫는다. 자세한 표처럼 길어지는 것에 쓴다 |
| 수식 | 문장 안은 `\( v = s / t \)`, 한 줄은 `$$ v = s / t $$` |
| 코드 | ` ```python {filename="파일.py"} `로 열고 ` ``` `로 닫는다 |
| 다른 글 링크 | `[글자]({{< relref "/projects/rr29/raceline" >}})` |

순서도는 상자를 2~6개 쓴다. 핵심 상자 하나만 이름 앞에 `*`를 붙인다. 표 안이 아니라 글에 쓸 때는 `\|` 대신 `|`로 쓴다.

새 소식 카드는 [data/news.yaml](data/news.yaml)에 한 덩어리를 더한다.

<details>
<summary><b>내 컴퓨터에서 미리 보고 검사하기</b></summary>

<br>

[Hugo](https://gohugo.io/installation/) extended와 Python을 설치하고 이 폴더에서 실행한다.

```bash
hugo server                     # http://localhost:1313/ 에서 보인다
python3 tools/check_posts.py    # 규칙 검사
```

</details>
