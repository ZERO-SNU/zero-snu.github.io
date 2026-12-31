---
title: "[29th RoboRacer] Raceline: 트랙에서 가장 빠른 길"
date: 2026-08-31 18:00:00 +0900
tags: [raceline, minimum-curvature, speed-profile, global-planning]
url: /posts/rr29-raceline/
cover: /assets/img/posts/rr29-raceline/rl-speed-map.png
images: [/assets/img/posts/rr29-raceline/rl-speed-map.png]
math: true
authors: [{name: GANGHEE, link: "https://github.com/GangHeeJo"}]
linkTitle: "4. Raceline"
short: Raceline
description: 가장 빠른 길 계산
weight: 4
---

{{% cells %}}
**정하는 것**

어느 선을 밟고, 어디서 얼마나 속도를 낼지
||
**계산하는 때**

달리기 전에 한 번. 그래서 Global Planning(전역 계획)이라고 부른다.
||
**필요한 것**

트랙의 Map 한 장
{{% /cells %}}

## 1. 전체 과정

{{< fig src="/assets/img/posts/rr29-raceline/rl-pipeline.png" alt="Map에서 Raceline까지" >}}{{< /fig >}}

{{% cells %}}
**Centerline 추출**

양쪽 벽의 한가운데를 잇는다.
||
**Minimum Curvature Optimization**

벽 안쪽에서 선을 좌우로 옮겨 덜 꺾이게 편다.
||
**Speed Profile**

구간마다 목표 속도를 붙인다.
{{% /cells %}}

## 2. 빠른 선의 조건

{{% cells "5fr 4fr" %}}
{{< fig src="/assets/img/posts/rr29-raceline/rl-corner.png" alt="코너를 도는 두 가지 선" width="460" >}}{{< /fig >}}
||
**반지름이 큰 원으로 돌수록 빠르다**

- 바깥에서 들어가 안쪽을 스치고 다시 바깥으로 나간다.
- 트랙 폭을 모두 써서 Centerline보다 큰 원을 그린다.
- 가장 짧은 길보다 **가장 덜 꺾이는 길**이 빠른 경우가 많다.
{{% /cells %}}

{{% cells %}}
**코너의 최고 속도**

$$
v_{\max} = \sqrt{\frac{a_{\text{lat}}}{\lvert\kappa\rvert}}
$$

코너에서 차를 붙잡는 힘은 타이어의 마찰뿐이다. 필요한 Lateral Acceleration \(v^2\kappa\)가 한계 \(a_{\text{lat}}\)를 넘으면 미끄러진다.
||
**Curvature(곡률)**

$$
\kappa = \frac{d\theta}{ds} = x'y'' - y'x''
$$

1 m를 가는 동안 방향이 바뀌는 양이다. 반지름의 역수라서 급한 코너일수록 크다.
||
**마찰은 나누어 쓴다**

$$
\left(\frac{a_{\text{lat}}}{\mu g}\right)^2 + \left(\frac{a_{\text{long}}}{\mu g}\right)^2 \le 1
$$

코너에서 마찰을 다 쓸 때 브레이크를 밟으면 미끄러진다. 감속은 코너 앞에서 끝낸다. \(\mu\)는 마찰 계수, \(g\)는 중력 가속도다.
{{% /cells %}}

## 3. Centerline 추출

{{% cells %}}
**깎는다**

Map의 빈 공간을 가장자리부터 한 겹씩 깎는다. Skeletonization(세선화)이라고 한다.
||
**뼈대가 남는다**

마지막에 남은 한 줄은 양쪽 벽에서 같은 거리에 있다.
||
**다듬는다**

픽셀 단위라 계단처럼 울퉁불퉁하므로 부드러운 곡선으로 바꾼다.
{{% /cells %}}

## 4. Minimum Curvature Optimization

{{% cells %}}
**푸는 문제**

$$
\min_{\alpha}\ \sum_i \kappa_i(\alpha)^2
$$

$$
-d_{\text{right},i}+m \le \alpha_i \le d_{\text{left},i}-m
$$

- \(\alpha_i\): 점을 좌우로 옮기는 양
- \(d_{\text{left}}, d_{\text{right}}\): 양쪽 벽까지의 거리
- \(m\): 차 폭의 절반에 여유를 더한 값

제곱해서 더하므로 한 곳에서 급하게 꺾는 선은 큰 벌점을 받는다.
||
**조금 옮길 때의 근사**

$$
\kappa_{\text{new}} \approx \kappa + \alpha'' + \kappa^2\alpha
$$

- \(\alpha^{\prime\prime}\): 옮긴 양이 휘는 정도
- \(\kappa^2\alpha\): 안쪽으로 들어가 반지름이 줄어드는 효과

1차식의 제곱합이라 범위가 정해진 최소제곱 문제가 되고, 답이 확실하게 구해진다.
{{% /cells %}}

{{% cells "2fr 1fr" %}}
```python {filename="optimize.py"}
from scipy.optimize import lsq_linear

def min_curvature_step(x, y, nx, ny, kappa, ds, d_left, d_right, margin):
    """점들을 좌우(nx, ny 방향)로 옮겨 전체 Curvature를 줄인다."""
    n = len(x)
    I = np.eye(n)
    # 두 번 미분하는 행렬
    D2 = (np.roll(I, 1, axis=1) - 2 * I + np.roll(I, -1, axis=1)) / ds**2
    A = D2 + np.diag(kappa**2)
    lower = -(d_right - margin)              # 오른쪽 벽까지 남은 여유
    upper = d_left - margin                  # 왼쪽 벽까지 남은 여유
    alpha = lsq_linear(A, -kappa, bounds=(lower, upper)).x
    return x + alpha * nx, y + alpha * ny
```
||
**여러 번 반복한다**

근사는 조금 옮길 때만 맞는다. 조금 옮기고, Curvature와 벽까지의 거리를 다시 계산한다.

**여유 \(m\)이 성격을 정한다**

- 작게: 빠르지만 조금만 벗어나도 벽에 닿는다.
- 크게: 안전하지만 트랙을 덜 쓴다.
{{% /cells %}}

## 5. Speed Profile

차는 순간적으로 속도를 바꿀 수 없다. 그래서 트랙을 세 번 훑는다.

{{% cells %}}
**1. 코너 한계**

각 지점의 Curvature로 최고 속도를 정한다.
||
**2. 뒤에서 앞으로**

$$
v_i \le \sqrt{v_{i+1}^2 + 2\,a_{\text{brake}}\,\Delta s}
$$

브레이크로 줄일 수 있도록 코너 앞의 속도를 미리 낮춘다.
||
**3. 앞에서 뒤로**

$$
v_{i+1} \le \sqrt{v_i^2 + 2\,a_{\text{acc}}\,\Delta s}
$$

코너를 나온 뒤 가속할 수 있는 만큼만 올린다.
{{% /cells %}}

{{% cells "3fr 2fr" %}}
```python {filename="speed_profile.py"}
def speed_profile(kappa, ds, v_max, a_lat, a_acc, a_brake):
    # 1. 코너 한계
    v = np.minimum(v_max, np.sqrt(a_lat / np.maximum(np.abs(kappa), 1e-6)))
    n = len(v)
    # 2. 뒤에서 앞으로: 다음 지점까지 줄일 수 있는 속도
    for i in reversed(range(2 * n)):
        cur, nxt = i % n, (i + 1) % n
        v[cur] = min(v[cur], np.sqrt(v[nxt]**2 + 2 * a_brake * ds))
    # 3. 앞에서 뒤로: 이전 지점에서 올릴 수 있는 속도
    for i in range(2 * n):
        cur, nxt = i % n, (i + 1) % n
        v[nxt] = min(v[nxt], np.sqrt(v[cur]**2 + 2 * a_acc * ds))
    return v
```
||
{{< fig src="/assets/img/posts/rr29-raceline/rl-speed-map.png" alt="속도를 입힌 Raceline" width="640" >}}코너에 들어가기 전부터 색이 옅어진다.{{< /fig >}}

**두 바퀴를 도는 이유**

트랙은 끝과 처음이 이어져 있다. 한 바퀴만 돌면 출발선 바로 뒤의 코너를 보고 미리 줄이는 일이 빠진다.
{{% /cells %}}

## 6. 결과물의 쓰임

{{% cells %}}
**[Lattice Planner]({{< relref "/projects/rr29/lattice-planner" >}})**

Raceline을 기준으로 좌우에 회피 후보를 만든다.
||
**[Pure Pursuit]({{< relref "/projects/rr29/pure-pursuit" >}})**

앞쪽 Curvature를 보고 속도를 정한다.
||
**장애물이 없을 때**

Raceline이 곧 주행 경로다.
{{% /cells %}}

## 7. 실제로 Raceline 만들기

{{% cells "2fr 3fr" %}}
**1단계. 정리한 Map을 트랙 폴더에 둔다**

필요한 것은 [LiDAR와 SLAM]({{< relref "/projects/rr29/lidar-slam" >}}) 글에서 만든 파일 두 개다.
||
```text
track_assets/maps/my_track/
├── map.pgm
└── map.yaml
```
{{% /cells %}}

{{% cells "2fr 3fr" %}}
**2단계. 명령 하나로 계산한다**

- 몇 분이 걸린다. 3번에서 오래 멈춘 것처럼 보여도 계산 중이므로 끄지 않는다.
- 6번은 벽과의 거리, 가장 급한 코너의 반지름, 시작과 끝의 연결을 검사한다. 하나라도 어긋나면 **파일을 만들지 않는다**.
- "맵 경계 미폐합"은 벽이 끊겼다는 뜻이다. Map 정리부터 다시 한다.
||
```bash
python3 scripts/raceline/gen_raceline.py --track my_track
```

```text
[1/7] 맵 로드
[2/7] 센터라인
[3/7] 최소곡률 최적화 (하드 바운드 QP)
[4/7] 제약 인지형 G2 스무딩
[5/7] 속도 프로파일 (backward/forward pass)
[6/7] 검증기 하드 게이트 (출력 전)
[7/7] 출력
```
{{% /cells %}}

{{% cells "2fr 3fr" %}}
**3단계. 결과를 확인한다**

원본은 그대로 두고 `my_track_auto` 폴더가 새로 생긴다. 함께 나오는 `wall_clearance.png`에서 벽에 가까운 곳을 눈으로 한 번 더 본다.
||
| 파일 | 내용 | 쓰는 곳 |
| --- | --- | --- |
| `raceline.csv` | 점의 위치 | Pure Pursuit |
| `raceline_rich.csv` | 위치, 방향, Curvature, 거리 | Lattice Planner |
| `racedata.csv` | 목표 속도, 양쪽 벽까지의 거리 | 속도 계획 |
| `lattice/nodes.csv`, `edges.csv` | 회피 경로의 그물 | Lattice Planner |
{{% /cells %}}

{{% cells "2fr 3fr" %}}
**4단계. 이 트랙으로 바꾸고 다시 빌드한다**

모든 Node가 이 한 줄을 보고 트랙을 고른다.
||
```yaml {filename="track_assets/config/active_track.yaml"}
active_track: "my_track_auto"
```

```bash
cd ~/f1tenth_ws
colcon build --packages-select track_assets --symlink-install
```
{{% /cells %}}

{{% cells "2fr 3fr" %}}
**선이 마음에 들지 않으면**

설정을 바꿔 2단계부터 다시 한다.

- 벽에 너무 붙는다: `d_wall_m`
- 코너에서 미끄러진다: `a_lat_max_mps2`
||
```yaml {filename="race_params.yaml"}
margins:
  d_wall_m: 0.28          # 차체와 벽 사이의 여유. 키우면 안전하고 느려진다
dynamics:
  a_lat_max_mps2: 6.0     # 코너에서 버티는 한계
  a_brake_mps2: 3.0       # 줄이는 능력. 작을수록 일찍 감속한다
  a_acc_mps2: 2.0         # 올리는 능력
```
{{% /cells %}}

## 8. 한계와 문제점

{{% cells %}}
**완벽하게 따라간다고 가정한다**

실제 차는 계산한 선에서 벗어난다. 여유 \(m\)은 Control 오차까지 담을 만큼 커야 한다.
||
**타이어의 한계를 알기 어렵다**

\(a_{\text{lat}}\)는 바닥, 타이어, 배터리에 따라 달라진다. 크게 잡으면 밀리고, 작게 잡으면 느려진다.
{{% /cells %}}

{{% cells %}}
**Curvature 최소가 시간 최소는 아니다**

긴 직선 앞의 코너는 빨리 가속하는 편이 유리할 수 있다. 이것까지 다루려면 차량 모델을 넣은 Minimum Time Optimization이 필요하다.
||
**Map이 바뀌면 다시 만들어야 한다**

Raceline, 속도, 다음 글의 Graph는 한 세트다. 일부만 새로 만들면 서로 어긋난다.
{{% /cells %}}
