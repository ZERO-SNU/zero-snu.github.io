<div align="center">

<a href="https://zero-snu.github.io/race/"><img src="../static/images/share-race2.jpg" alt="2027 ZERO RACE" width="760"></a>

<b>~ 2027.01.10.</b>

[Drive](https://zero-snu.github.io/race/drive/) · [Garage](https://zero-snu.github.io/race/garage/) · [Ranking](https://zero-snu.github.io/race/ranking/) · [Guide](https://zero-snu.github.io/race/guide/) · [Guide PDF](https://zero-snu.github.io/race/zero_race_guide.pdf)

</div>

## 참가 방법

| | 할 일 | 바로 가기 |
|:---:|---|---|
| **1** | 스켈레톤을 받아 `drive_node.py`의 `TODO` 네 곳을 채운다 | [my_drive.zip](https://zero-snu.github.io/race/my_drive.zip) |
| **2** | 우리 팀 폴더에 `my_drive` 폴더를 올린다 | [team1](https://github.com/ZERO-SNU/zero-snu.github.io/upload/main/teams/team1) · [team2](https://github.com/ZERO-SNU/zero-snu.github.io/upload/main/teams/team2) · [team3](https://github.com/ZERO-SNU/zero-snu.github.io/upload/main/teams/team3) |
| **3** | 로그인하고 **주행 시작**을 누른다 | [Drive](https://zero-snu.github.io/race/drive/) |
| **4** | 1~2분 뒤 자동 채점된 순위를 본다 | [Ranking](https://zero-snu.github.io/race/ranking/) |

## 올리기

위 표에서 우리 팀을 누르고, 열린 화면에 `my_drive` 폴더를 끌어다 놓은 뒤 **Commit changes**를 누른다.

<details>
<summary><b>git으로 올리기</b></summary>

<br>

`team1` 자리에 우리 팀 이름을 쓴다.

```bash
git clone https://github.com/ZERO-SNU/zero-snu.github.io
cd zero-snu.github.io
# 고친 my_drive 를 teams/team1 에 덮어쓴다
git add teams/team1
git commit -m "team1: 코너 속도 수정"
git pull --rebase
git push
```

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
└── board.json    자동 채점 결과
```

## 순위

![맵 세 개. 장애물 없음, 상자 3개, 상자 7개](../static/assets/img/posts/race/maps.webp)

같은 코드로 세 맵을 세 바퀴씩 달린다. **완주한 맵이 많은 팀**이 위이고, 같으면 **평균 기록이 빠른 팀**이 위다.

> [!IMPORTANT]
> 우리 팀 폴더만 고친다. 올린 코드는 누구나 볼 수 있으니 개인정보를 넣지 않는다.
