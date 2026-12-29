---
title: "[29th RoboRacer] LiDAR와 SLAM: Map은 어떻게 만들어지는가"
date: 2026-08-29 18:00:00 +0900
tags: [lidar, slam, occupancy-grid, scan-matching, loop-closure]
url: /posts/rr29-lidar-slam/
cover: /assets/img/posts/rr29-lidar-slam/map-result.png
images: [/assets/img/posts/rr29-lidar-slam/map-result.png]
math: true
authors: [{name: GANGHEE, link: "https://github.com/GangHeeJo"}]
linkTitle: "2. LiDAR와 SLAM"
short: LiDAR와 SLAM
description: Scan으로 Map 만들기
weight: 2
---

자율주행 레이싱에서 Map은 거의 모든 단계의 바탕이다. 내 위치를 찾을 때도, 빠른 길을 계산할 때도, 새로 나타난 장애물을 구분할 때도 Map을 기준으로 삼는다.

본 포스트에서는 LiDAR가 무엇을 재는지에서 시작해, **Scan 여러 장이 하나의 Map으로 합쳐지는 과정**을 다룬다. 전체 흐름은 [큰 그림]({{< relref "/projects/rr29/overview" >}}) 글에 있다.

## 1. LiDAR의 원리

LiDAR는 레이저를 쏘고, 벽에 맞고 돌아오는 빛으로 거리를 잰다. 가장 단순한 방식은 돌아오기까지 걸린 시간을 재는 것이다.

{{< fig src="/assets/img/posts/rr29-lidar-slam/map-tof.png" alt="레이저의 왕복 시간으로 거리를 잰다" >}}빛의 속도 c에 왕복 시간을 곱하고, 갔다 온 거리이므로 2로 나눈다.{{< /fig >}}

이 레이저를 회전시키면서 일정한 각도마다 거리를 재면 **Scan** 한 장이 된다. 이 과정을 초당 수십 번 반복한다. 레이싱에 쓰는 2D LiDAR는 차 높이의 한 평면만 본다.

LiDAR가 직접 주는 값은 "이 각도에서 몇 m"뿐이다. 각도 \(\theta_i\)에서 잰 거리가 \(r_i\)라면, 차를 기준으로 한 점의 위치는

$$
x_i = r_i\cos\theta_i,\qquad y_i = r_i\sin\theta_i
$$

이다. 이렇게 바꾸면 비로소 벽의 모양이 보인다.

## 2. Occupancy Grid Map

Map은 바닥을 작은 칸으로 나눈 **Occupancy Grid(점유 격자)** 로 저장한다. 한 칸은 보통 5 cm이고, 칸마다 벽이 있을 확률을 갖는다.

Beam 하나는 두 가지 사실을 알려 준다. Beam이 **지나간 칸은 비어 있고**, Beam이 **멈춘 칸에는 벽이 있다**.

{{< fig src="/assets/img/posts/rr29-lidar-slam/map-occupancy.png" alt="Beam이 격자를 채우는 과정" >}}흰색일수록 비었다고, 검은색일수록 벽이라고 확신하는 칸이다. 회색은 아직 모르는 칸이다.{{< /fig >}}

측정은 가끔 틀리므로 한 번 보고 결정하지 않고 증거를 쌓는다. 이때 확률을 Log-odds로 바꾸면 갱신이 덧셈이 된다.

$$
l_{\text{new}} = l_{\text{old}} + l_{\text{meas}},\qquad l=\log\frac{p}{1-p}
$$

벽으로 관측될 때마다 더하고, 비었다고 관측될 때마다 뺀다. 한두 번의 잘못된 측정은 여러 번의 올바른 측정에 묻힌다.

코드로는 Beam이 지나간 칸에서 빼고 끝 칸에 더하는 것이 전부다.

```python {filename="occupancy_grid.py"}
L_HIT  = 0.85     # 벽을 봤을 때 더하는 값
L_MISS = -0.40    # 지나갔을 때 더하는 값
L_MAX  = 5.0      # 너무 확신하지 않도록 제한

def update_beam(log_odds, cells):
    """cells: Beam이 지나간 칸의 (행, 열) 목록. 마지막 칸이 벽이다."""
    for r, c in cells[:-1]:
        log_odds[r, c] = max(log_odds[r, c] + L_MISS, -L_MAX)
    r, c = cells[-1]
    log_odds[r, c] = min(log_odds[r, c] + L_HIT, L_MAX)

def probability(log_odds):
    return 1 / (1 + np.exp(-log_odds))
```

`L_MAX`로 막아 두는 이유는 나중에 상황이 바뀌었을 때 다시 고칠 수 있게 하기 위해서다. 제한이 없으면 수백 번 쌓인 확신을 뒤집는 데 다시 수백 번의 측정이 필요하다.

## 3. SLAM이 어려운 이유

위 설명에는 빠진 것이 있다. Scan을 Map에 칠하려면 **그 순간 차가 어디 있었는지** 알아야 한다. 그런데 차의 위치를 알려면 Map이 필요하다.

```mermaid
flowchart LR
  A[Map을 그리려면<br/>위치가 필요] --> B[위치를 알려면<br/>Map이 필요]
  B --> A
```

이 두 문제를 동시에 푸는 것이 **SLAM**(Simultaneous Localization and Mapping, 동시적 위치 추정과 지도 작성)이다. 핵심 아이디어는 "대략 추정하고, 겹쳐 보고, 고친다"이다.

## 4. Scan Matching

바퀴 회전으로 "대략 이만큼 움직였다"는 첫 추정을 얻는다. 바퀴는 미끄러지기 때문에 이 값만 믿고 Scan을 겹치면 벽이 두 줄로 보인다. **Scan Matching**은 새 Scan을 조금씩 옮기고 돌려 보면서 기존 벽과 가장 잘 겹치는 자세를 찾는다.

{{< fig src="/assets/img/posts/rr29-lidar-slam/map-scan-matching.png" alt="Scan Matching 전후" >}}왼쪽의 어긋난 정도가 곧 Localization의 오차다.{{< /fig >}}

식으로 쓰면, 자세 \(T=(x,y,\theta)\)로 Scan의 점 \(\mathbf{p}_i\)를 Map 위에 옮겼을 때 벽 위에 떨어지는 정도의 합을 가장 크게 만드는 문제다.

$$
T^{*} = \arg\max_{T}\ \sum_i M\!\left(T\,\mathbf{p}_i\right)
$$

\(M\)은 벽에 가까울수록 큰 값을 주는 Map이다. 가능한 모든 자세를 조사하면 너무 오래 걸리므로, 바퀴가 알려 준 첫 추정 주변만 넓은 간격으로 훑은 뒤 가장 좋은 곳을 다시 촘촘하게 훑는다. 첫 추정이 크게 틀리면 탐색 범위 안에 정답이 없어 엉뚱한 곳에 맞춰질 수 있다.

## 5. Loop Closure

Scan Matching도 매번 아주 조금씩 틀린다. 한 바퀴를 돌면 이 오차가 쌓여, 실제로는 출발점에 돌아왔는데 Map에서는 다른 곳에 와 있는 일이 생긴다.

{{< fig src="/assets/img/posts/rr29-lidar-slam/map-loop-closure.png" alt="Loop Closure 전후" >}}오차를 일부러 크게 넣은 예시. 같은 장소라는 사실 하나로 경로 전체가 바로잡힌다.{{< /fig >}}

Graph 기반 SLAM은 차가 지나온 자세를 점으로, 자세 사이의 이동을 선으로 저장한다. 예전에 본 장소를 다시 알아보면 출발점과 도착점을 잇는 선을 하나 추가하고, **모든 선이 가장 덜 어긋나도록** 자세 전체를 함께 조정한다. 이것이 Loop Closure(루프 클로저)이다.

"가장 덜 어긋난다"는 말은 다음 식을 가장 작게 만든다는 뜻이다.

$$
\min_{\mathbf{x}_1,\dots,\mathbf{x}_n}\ \sum_{(i,j)} \mathbf{e}_{ij}^{\top}\,\Omega_{ij}\,\mathbf{e}_{ij}
$$

\(\mathbf{e}_{ij}\)는 측정한 이동과 현재 추정한 두 자세 사이의 이동이 얼마나 다른지를 나타내고, \(\Omega_{ij}\)는 그 측정을 얼마나 믿는지를 나타낸다. 고무줄로 연결된 점들을 떠올리면 쉽다. 출발점과 도착점 사이에 새 고무줄을 걸면, 오차가 한 곳에 몰리지 않고 모든 고무줄에 조금씩 나뉜다.

```mermaid
flowchart LR
  O[바퀴 이동량<br/>첫 추정] --> M[Scan Matching<br/>세밀한 위치]
  S[LiDAR Scan] --> M
  M --> G[Pose Graph<br/>추가]
  G --> Q{아는 장소인가}
  Q -->|예| C[Loop Closure<br/>전체 조정]
  Q -->|아니오| O
  C --> R[Grid Map<br/>갱신]
```

## 6. 완성된 Map

사람이 조이스틱으로 트랙을 천천히 한두 바퀴 돌면 Map이 만들어진다.

{{< fig src="/assets/img/posts/rr29-lidar-slam/map-result.png" alt="완성된 Map" >}}이 연재의 그림들은 이 Map을 바탕으로 그렸다.{{< /fig >}}

이 Map은 저장해 두고 달리는 동안에는 고치지 않는다. 레이스 중에 SLAM을 계속 돌리면 계산도 무겁고, 움직이는 상대차가 벽으로 그려질 수도 있기 때문이다. 대신 고정된 Map 위에서 내 위치만 찾는데, 이 일을 하는 것이 다음 글의 [Particle Filter]({{< relref "/projects/rr29/particle-filter" >}})이다.

## 7. 실제로 Map 만들기

주행을 먼저 녹화하고, 녹화한 파일로 Map을 만든다. Map이 마음에 들지 않으면 차를 다시 몰지 않고 설정만 바꿔 다시 만들 수 있다.

**1단계. 차를 켜고 녹화하며 달린다.**

```bash
ros2 launch f1tenth_stack bringup_launch.py    # 터미널 1: LiDAR와 모터
ros2 bag record -a                             # 터미널 2: 모든 Topic 녹화
```

조이스틱으로 천천히 한 바퀴를 돌고, **출발점을 조금 지나서** 멈춘다. 같은 장소를 두 번 봐야 Loop Closure가 된다. 두 터미널을 `Ctrl+C`로 끄면 `rosbag2_날짜` 폴더가 남는다.

**2단계. 녹화를 틀어 Map을 그린다.**

```bash
ros2 launch f1tenth_stack slam_launch.py       # 터미널 1: slam_toolbox와 RViz
ros2 bag play rosbag2_날짜 --clock             # 터미널 2: 녹화 재생
```

RViz에 벽이 조금씩 그려진다. `--clock`은 녹화할 때의 시각을 함께 보내는 옵션이다. 빠뜨리면 SLAM이 시각을 맞추지 못해 Map이 그려지지 않는다. 한 바퀴를 돌아왔을 때 벽이 한 줄로 이어지면 성공이고, 두 줄로 보이면 Loop Closure가 되지 않은 것이다.

**3단계. SLAM을 켜 둔 채로 저장한다.**

```bash
ros2 run nav2_map_server map_saver_cli -f ~/my_track
```

파일 두 개가 생긴다. `my_track.pgm`은 흑백 그림이고, `my_track.yaml`은 그림을 실제 크기로 바꾸는 정보다.

```yaml {filename="my_track.yaml (예시)"}
image: my_track.pgm
resolution: 0.05              # 한 칸이 5 cm
origin: [-10.0, -5.0, 0.0]    # 그림 왼쪽 아래의 실제 좌표
```

**4단계. 끊긴 벽을 정리한다.** 벽에 구멍이 있으면 Raceline을 계산할 때 트랙 밖까지 길로 본다. Map을 트랙 폴더에 `map.pgm`, `map.yaml`로 넣고(`image:` 줄도 `map.pgm`으로 고친다) 진단과 정리를 돌린다.

```bash
# 끊긴 곳 찾기
python3 scripts/raceline/tools/map_diagnose.py --map track_assets/maps/my_track
# 자동 정리
python3 scripts/raceline/tools/map_cleanup.py  --map track_assets/maps/my_track
```

SLAM의 성격은 `slam_toolbox` 설정 파일에서 정한다. 이 글의 원리와 연결되는 값은 다음과 같다.

```yaml {filename="f1tenth_online_async.yaml"}
resolution: 0.05                # Occupancy Grid 한 칸의 크기 (m)
minimum_travel_distance: 0.1    # 이만큼 움직일 때마다 새 Scan을 추가
use_scan_matching: true         # 4절의 Scan Matching
do_loop_closing: true           # 5절의 Loop Closure
loop_search_maximum_distance: 1.5   # 이 거리 안에서 예전 장소를 찾는다
```

## 8. 한계와 문제점

- **한 평면만 본다.** 2D LiDAR는 자기 높이보다 낮거나 높은 물체를 보지 못한다. 차가 앞으로 기울면 바닥을 벽으로 보기도 한다.
- **유리와 검은 물체에 약하다.** 빛이 통과하거나 흡수되면 거리를 재지 못한다.
- **비슷한 벽이 이어지면 헷갈린다.** 긴 직선 복도에서는 앞뒤로 조금 옮겨도 Scan이 똑같이 겹쳐, Scan Matching이 진행 방향의 위치를 정하기 어렵다.
- **Map의 오차는 뒤로 전달된다.** 벽이 5 cm 틀리게 그려지면 Raceline과 Localization도 그만큼 틀린 벽을 기준으로 삼는다.
