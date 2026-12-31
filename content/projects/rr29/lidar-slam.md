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

{{% cells %}}
**Map이 쓰이는 곳**

내 위치 찾기, 빠른 길 계산, 새로 나타난 장애물 구분. 거의 모든 단계의 바탕이다.
||
**이 글에서 다루는 것**

LiDAR가 재는 값에서 시작해 **Scan 여러 장이 하나의 Map으로 합쳐지는 과정**
||
**먼저 읽을 글**

전체 흐름은 [큰 그림]({{< relref "/projects/rr29/overview" >}}) 글에 있다.
{{% /cells %}}

## 1. LiDAR의 원리

{{% cells "3fr 2fr" %}}
{{< fig src="/assets/img/posts/rr29-lidar-slam/map-tof.png" alt="레이저의 왕복 시간으로 거리를 잰다" >}}빛의 속도 c에 왕복 시간을 곱하고, 갔다 온 거리이므로 2로 나눈다.{{< /fig >}}
||
**레이저로 거리를 잰다**

벽에 맞고 돌아오기까지 걸린 시간을 재는 것이 가장 단순한 방식이다.

**Scan 한 장**

레이저를 돌리며 일정한 각도마다 거리를 잰 결과다. 초당 수십 번 반복한다.
{{% /cells %}}

{{% cells "2fr 3fr" %}}
**직접 주는 값은 "이 각도에서 몇 m"뿐이다**

레이싱에 쓰는 2D LiDAR는 차 높이의 한 평면만 본다.
||
**점의 위치로 바꾸기**

$$
x_i = r_i\cos\theta_i,\qquad y_i = r_i\sin\theta_i
$$

각도 \(\theta_i\)에서 잰 거리가 \(r_i\)일 때, 차를 기준으로 한 위치다. 이렇게 바꾸면 비로소 벽의 모양이 보인다.
{{% /cells %}}

## 2. Occupancy Grid Map

{{% cells "3fr 2fr" %}}
{{< fig src="/assets/img/posts/rr29-lidar-slam/map-occupancy.png" alt="Beam이 격자를 채우는 과정" >}}흰색일수록 비었다고, 검은색일수록 벽이라고 확신하는 칸이다. 회색은 아직 모르는 칸이다.{{< /fig >}}
||
**Occupancy Grid(점유 격자)**

바닥을 작은 칸으로 나눈 Map이다. 한 칸은 보통 5 cm이고, 칸마다 벽이 있을 확률을 갖는다.

**Beam 하나가 알려 주는 것**

- **지나간 칸**은 비어 있다.
- **멈춘 칸**에는 벽이 있다.
{{% /cells %}}

{{% cells "3fr 2fr" %}}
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
||
**증거를 쌓는다**

$$
l_{\text{new}} = l_{\text{old}} + l_{\text{meas}},\qquad l=\log\frac{p}{1-p}
$$

확률을 Log-odds로 바꾸면 갱신이 덧셈이 된다. 벽이면 더하고, 비었으면 뺀다. 한두 번의 잘못된 측정은 올바른 측정에 묻힌다.

**`L_MAX`로 막는 이유**

제한이 없으면 수백 번 쌓인 확신을 뒤집는 데 다시 수백 번이 필요하다.
{{% /cells %}}

## 3. SLAM이 어려운 이유

{{% cells "3fr 2fr" %}}
```mermaid
flowchart LR
  A[Map을 그리려면<br/>위치가 필요] --> B[위치를 알려면<br/>Map이 필요]
  B --> A
```
||
**서로가 서로를 필요로 한다**

Scan을 칠하려면 차의 위치가, 위치를 알려면 Map이 필요하다.

**SLAM**

Simultaneous Localization and Mapping, 두 문제를 동시에 푸는 방법이다. "대략 추정하고, 겹쳐 보고, 고친다."
{{% /cells %}}

## 4. Scan Matching

{{< fig src="/assets/img/posts/rr29-lidar-slam/map-scan-matching.png" alt="Scan Matching 전후" >}}왼쪽의 어긋난 정도가 곧 Localization의 오차다.{{< /fig >}}

{{% cells %}}
**바퀴로 첫 추정**

"대략 이만큼 움직였다"를 얻는다. 바퀴는 미끄러지므로 이 값만 믿으면 벽이 두 줄로 보인다.
||
**겹쳐 보며 고친다**

$$
T^{*} = \arg\max_{T}\ \sum_i M\!\left(T\,\mathbf{p}_i\right)
$$

새 Scan을 옮기고 돌려, 벽과 가장 잘 겹치는 자세 \(T=(x,y,\theta)\)를 찾는다. \(M\)은 벽에 가까울수록 큰 값을 주는 Map이다.
||
**첫 추정 주변만 찾는다**

넓은 간격으로 훑고, 가장 좋은 곳을 다시 촘촘하게 훑는다. 첫 추정이 크게 틀리면 범위 안에 정답이 없어 엉뚱한 곳에 맞춰질 수 있다.
{{% /cells %}}

## 5. Loop Closure

{{< fig src="/assets/img/posts/rr29-lidar-slam/map-loop-closure.png" alt="Loop Closure 전후" >}}오차를 일부러 크게 넣은 예시. 같은 장소라는 사실 하나로 경로 전체가 바로잡힌다.{{< /fig >}}

{{% cells %}}
**오차가 쌓인다**

Scan Matching도 매번 조금씩 틀린다. 한 바퀴를 돌면 출발점에 왔는데도 Map에서는 다른 곳에 있다.
||
**Graph로 저장한다**

지나온 자세는 점, 자세 사이의 이동은 선으로 둔다.
||
**아는 장소를 만나면 선을 잇는다**

출발점과 도착점을 잇는 선을 더하고, **모든 선이 가장 덜 어긋나도록** 전체를 함께 조정한다.
{{% /cells %}}

{{% cells %}}
**가장 덜 어긋난다는 말의 식**

$$
\min_{\mathbf{x}_1,\dots,\mathbf{x}_n}\ \sum_{(i,j)} \mathbf{e}_{ij}^{\top}\,\Omega_{ij}\,\mathbf{e}_{ij}
$$

- \(\mathbf{e}_{ij}\): 측정한 이동과 현재 추정한 이동의 차이
- \(\Omega_{ij}\): 그 측정을 얼마나 믿는지
||
**고무줄로 이해하기**

고무줄로 연결된 점들을 떠올린다. 출발점과 도착점 사이에 새 고무줄을 걸면, 오차가 한 곳에 몰리지 않고 모든 고무줄에 조금씩 나뉜다.
{{% /cells %}}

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

{{% cells "3fr 2fr" %}}
{{< fig src="/assets/img/posts/rr29-lidar-slam/map-result.png" alt="완성된 Map" >}}이 연재의 그림들은 이 Map을 바탕으로 그렸다.{{< /fig >}}
||
**만드는 방법**

사람이 조이스틱으로 트랙을 천천히 한두 바퀴 돈다.

**달리는 동안에는 고치지 않는다**

SLAM을 계속 돌리면 계산이 무겁고, 움직이는 상대차가 벽으로 그려질 수도 있다.

**다음 단계**

고정된 Map 위에서 내 위치만 찾는다. [Particle Filter]({{< relref "/projects/rr29/particle-filter" >}})가 하는 일이다.
{{% /cells %}}

## 7. 실제로 Map 만들기

주행을 먼저 녹화하고, 녹화한 파일로 Map을 만든다. 마음에 들지 않으면 차를 다시 몰지 않고 설정만 바꿔 다시 만든다.

{{% cells "2fr 3fr" %}}
**1단계. 녹화하며 달린다**

- 조이스틱으로 천천히 한 바퀴를 돌고, **출발점을 조금 지나서** 멈춘다.
- 같은 장소를 두 번 봐야 Loop Closure가 된다.
- 두 터미널을 `Ctrl+C`로 끄면 `rosbag2_날짜` 폴더가 남는다.
||
```bash
ros2 launch f1tenth_stack bringup_launch.py    # 터미널 1: LiDAR와 모터
ros2 bag record -a                             # 터미널 2: 모든 Topic 녹화
```
{{% /cells %}}

{{% cells "2fr 3fr" %}}
**2단계. 녹화를 틀어 Map을 그린다**

- `--clock`은 녹화할 때의 시각을 함께 보낸다. 빠뜨리면 Map이 그려지지 않는다.
- 벽이 한 줄로 이어지면 성공이다. 두 줄이면 Loop Closure가 되지 않은 것이다.
||
```bash
ros2 launch f1tenth_stack slam_launch.py       # 터미널 1: slam_toolbox와 RViz
ros2 bag play rosbag2_날짜 --clock             # 터미널 2: 녹화 재생
```
{{% /cells %}}

{{% cells "2fr 3fr" %}}
**3단계. SLAM을 켜 둔 채로 저장한다**

- `my_track.pgm`: 흑백 그림
- `my_track.yaml`: 그림을 실제 크기로 바꾸는 정보
||
```bash
ros2 run nav2_map_server map_saver_cli -f ~/my_track
```

```yaml {filename="my_track.yaml (예시)"}
image: my_track.pgm
resolution: 0.05              # 한 칸이 5 cm
origin: [-10.0, -5.0, 0.0]    # 그림 왼쪽 아래의 실제 좌표
```
{{% /cells %}}

{{% cells "2fr 3fr" %}}
**4단계. 끊긴 벽을 정리한다**

벽에 구멍이 있으면 Raceline을 계산할 때 트랙 밖까지 길로 본다. 트랙 폴더에 `map.pgm`, `map.yaml`로 넣고(`image:` 줄도 `map.pgm`으로 고친다) 진단과 정리를 돌린다.
||
```bash
# 끊긴 곳 찾기
python3 scripts/raceline/tools/map_diagnose.py --map track_assets/maps/my_track
# 자동 정리
python3 scripts/raceline/tools/map_cleanup.py  --map track_assets/maps/my_track
```
{{% /cells %}}

{{% cells "2fr 3fr" %}}
**설정 파일**

SLAM의 성격은 `slam_toolbox` 설정에서 정한다. 오른쪽은 이 글의 원리와 연결되는 값이다.
||
```yaml {filename="f1tenth_online_async.yaml"}
resolution: 0.05                # Occupancy Grid 한 칸의 크기 (m)
minimum_travel_distance: 0.1    # 이만큼 움직일 때마다 새 Scan을 추가
use_scan_matching: true         # 4절의 Scan Matching
do_loop_closing: true           # 5절의 Loop Closure
loop_search_maximum_distance: 1.5   # 이 거리 안에서 예전 장소를 찾는다
```
{{% /cells %}}

## 8. 한계와 문제점

{{% cells %}}
**한 평면만 본다**

자기 높이보다 낮거나 높은 물체를 보지 못한다. 차가 앞으로 기울면 바닥을 벽으로 보기도 한다.
||
**유리와 검은 물체에 약하다**

빛이 통과하거나 흡수되면 거리를 재지 못한다.
{{% /cells %}}

{{% cells %}}
**비슷한 벽이 이어지면 헷갈린다**

긴 직선 복도에서는 앞뒤로 조금 옮겨도 똑같이 겹쳐, 진행 방향의 위치를 정하기 어렵다.
||
**Map의 오차는 뒤로 전달된다**

벽이 5 cm 틀리면 Raceline과 Localization도 그만큼 틀린 벽을 기준으로 삼는다.
{{% /cells %}}
