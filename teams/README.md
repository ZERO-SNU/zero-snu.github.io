<div align="center">

<a href="https://zero-snu.github.io/race/"><img src="../static/images/share-race2.jpg" alt="2027 ZERO RACE" width="760"></a>

<b>~ 2027.01.10.</b>

[Drive](https://zero-snu.github.io/race/drive/) · [Garage](https://zero-snu.github.io/race/garage/) · [Ranking](https://zero-snu.github.io/race/ranking/) · [Guide](https://zero-snu.github.io/race/guide/) · [Guide PDF](https://zero-snu.github.io/race/zero_race_guide.pdf)

</div>

차가 대회장을 스스로 세 바퀴 도는 코드를 만든다. 필요한 것은 브라우저와 GitHub 계정뿐이고, 설치할 것은 없다.

![센서 값이 우리 팀 노드로 들어오고, 노드가 속도와 핸들을 차로 보낸다](../static/assets/img/posts/race/flow.webp)

## 참가 방법

| | 할 일 | 바로 가기 |
|:---:|---|---|
| **1** | 필요한 파일을 한 번에 받아 압축을 푼다 | [2027_ZERO_RACE.zip](https://zero-snu.github.io/race/2027_ZERO_RACE.zip) |
| **2** | `my_drive/my_drive/drive_node.py`의 `TODO` 네 곳을 채운다 | [채우는 순서](#코드-채우기) |
| **3** | 우리 팀 폴더에 `my_drive` 폴더를 올린다 | [team1](https://github.com/ZERO-SNU/zero-snu.github.io/upload/main/teams/team1) · [team2](https://github.com/ZERO-SNU/zero-snu.github.io/upload/main/teams/team2) · [team3](https://github.com/ZERO-SNU/zero-snu.github.io/upload/main/teams/team3) |
| **4** | 로그인하고 **주행 시작**을 누른다 | [Drive](https://zero-snu.github.io/race/drive/) |
| **5** | 1~2분 뒤 자동 채점된 순위를 본다 | [Ranking](https://zero-snu.github.io/race/ranking/) |

> [!TIP]
> 처음이라면 아무것도 고치지 않고 3번과 4번부터 해 본다. 차가 곧게 가다가 벽에 닿으면 잘 올라간 것이다.

## 코드 채우기

LiDAR가 거리를 잴 때마다(1초에 40번) 함수 다섯 개가 차례로 돈다. 자리마다 영어 주석으로 이유, 순서, 숫자 예가 적혀 있다.

```text
/scan  →  look  →  avoid  →  choose  →  steer, speed  →  /drive
          완성     TODO 1    TODO 2     TODO 3, 4
```

| 순서 | 함수 | 할 일 | 채우고 나면 |
|:---:|---|---|---|
| **1** | `steer` (TODO 3) | 목표 방향으로 핸들을 꺾는다 | 아직 곧게 간다 |
| **2** | `choose` (TODO 2) | 가장 넓게 열린 쪽을 고른다 | 열린 쪽으로 핸들을 돌린다 |
| **3** | `avoid` (TODO 1) | 장애물을 차 폭만큼 넓게 본다 | 모서리에 옆구리가 덜 닿는다 |
| **4** | `speed` (TODO 4) | 코너에서 느리게, 직선에서 빠르게 간다 | 더 빨리 돈다 |

힌트대로 네 곳을 채우면 세 맵의 웨이포인트를 모두 통과한다. 최고 속도 같은 숫자는 `config/race.yaml`에서 바꾼다.

## 올리기

위 표에서 우리 팀을 누르고, 열린 화면에 `my_drive` 폴더를 끌어다 놓은 뒤 **Commit changes**를 누른다.

<details>
<summary><b>git으로 올리기</b></summary>

<br>

`team1` 자리에 우리 팀 이름을 쓴다. git은 파일을 **고르고(add), 기록하고(commit), 보낸다(push).** push까지 해야 GitHub에 올라가고 채점이 시작된다.

```bash
# 처음 한 번: 저장소를 내 컴퓨터로 복사한다
git clone https://github.com/ZERO-SNU/zero-snu.github.io
cd zero-snu.github.io

# 올릴 때마다: teams/team1/my_drive를 고친 다음
git status                              # 무엇이 바뀌었는지 본다
git add teams/team1                     # 우리 팀 폴더만 고른다
git commit -m "team1: 코너 속도 수정"   # 설명을 붙여 기록한다
git pull --rebase                       # 그사이 올라온 것을 먼저 가져온다
git push                                # GitHub으로 보낸다
```

| 화면에 나온 말 | 할 일 |
|---|---|
| `Author identity unknown` | `git config --global user.name`과 `user.email`로 이름과 메일을 알려 준다. 공개 저장소이므로 메일은 GitHub의 `noreply` 주소를 쓴다 |
| `no changes added to commit` | `git add teams/team1`부터 다시 한다 |
| `rejected ... fetch first` | `git pull --rebase` 뒤에 `git push` |
| `You have unstaged changes` | add와 commit을 먼저 하고 pull 한다 |
| `Permission denied`, `403` | 저장소 초대를 수락했는지, 내 계정으로 로그인했는지 본다 |
| `CONFLICT` | 팀원과 같은 줄을 고쳤다. 남길 줄만 두고 저장한 뒤 `git add teams/team1`, `git rebase --continue`, `git push` |

설치와 로그인, 되돌리기는 [Guide PDF](https://zero-snu.github.io/race/zero_race_guide.pdf)의 6장에 있다.

</details>

> [!IMPORTANT]
> 우리 팀 폴더만 고친다. 올린 코드는 누구나 볼 수 있으니 개인정보를 넣지 않는다.

## 순위

![트랙 가운데를 따라 놓인 웨이포인트 583개](../static/assets/img/posts/race/waypoints.webp)

트랙 가운데를 따라 10 cm마다 웨이포인트가 있다. 한 바퀴 **583개**, 한 맵(세 바퀴) **1,749개**, 세 맵 **5,247개**다.

1. 세 맵에서 **통과한 웨이포인트를 모두 더한 수**가 많은 팀이 위다.
2. 같으면 맵마다 마지막 웨이포인트를 지난 때까지의 **시간 합**이 짧은 팀이 위다.

**여기까지는 연습 순위다.** 최종 순위는 마감(2027년 1월 10일 24시) 뒤에 상자를 새로 놓은 맵 일곱 개로 정한다. 상자 위치는 마감 전에 아무도 모른다.

벽이나 상자에 닿거나, 한 맵에서 180초가 지나거나, 코드가 멈추면 그 맵은 거기서 끝난다. 그때까지 통과한 웨이포인트는 그대로 센다.

![맵 세 개. 장애물 없음, 상자 3개, 상자 7개](../static/assets/img/posts/race/maps.webp)

자세한 기준은 [Guide의 순위](https://zero-snu.github.io/race/guide/#6-순위)에 있다.

## 잘 안 될 때

<details>
<summary><b>Drive에 오류가 나온다</b></summary>

<br>

| 로그에 나온 말 | 고치는 법 |
|---|---|
| `must be of type 'float'` | 보내는 값을 `float(...)`로 감싼다 |
| `invalid value encountered in arcsin` | `margin / dist[i]`를 `min(1.0, ...)`로 감싼다 |
| `No executable ... found` | 새로 만든 노드를 `setup.py`에 적는다 |
| 코드가 답하지 않는다 | 끝나지 않는 반복문을 찾는다 |

</details>

<details>
<summary><b>차가 부딪힌다</b></summary>

<br>

| 모습 | 바꿀 숫자 (`config/race.yaml`) |
|---|---|
| 코너에서 벽에 닿는다 | `min_speed`를 낮추거나 `steer_gain`을 높인다 |
| 상자에 닿는다 | `margin`을 늘린다 |
| 좌우로 흔들린다 | `steer_gain`을 낮춘다 |

</details>

<details>
<summary><b>더 빨라지고 싶다</b></summary>

<br>

완성된 예제 두 개가 [examples](../examples)에 있다. `fast`는 앞이 빈 만큼 빨리 가고, `map`은 지도에서 길을 만들어 따라간다. 다른 방법은 [Guide의 추가 Tip](https://zero-snu.github.io/race/guide/#7-추가-tip)에 있다.

</details>

## 폴더

```text
teams
├── team1
│   └── my_drive
│       ├── my_drive/drive_node.py    여기를 고친다
│       ├── config/race.yaml          최고 속도 같은 숫자
│       └── launch/race.launch.py     실행할 노드
├── team2
├── team3
├── easy          비교용 기본 코드
├── board.json    자동 채점 결과(연습 순위)
└── final.json    마감 뒤에 생기는 최종 순위
```
