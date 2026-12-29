---
title: "[29th RoboRacer] Particle Filter: Map 위에서 내 위치 찾기"
date: 2026-08-30 18:00:00 +0900
tags: [particle-filter, mcl, localization, lidar, odometry]
url: /posts/rr29-particle-filter/
cover: /assets/img/posts/rr29-particle-filter/pf-scoring.png
images: [/assets/img/posts/rr29-particle-filter/pf-scoring.png]
math: true
authors: [{name: GANGHEE, link: "https://github.com/GangHeeJo"}]
linkTitle: "3. Particle Filter"
short: Particle Filter
description: Map에서 위치 찾기
weight: 3
---

Map이 있어도 "지금 내가 Map의 어디에 있는가"는 저절로 알 수 없습니다. 실내에서는 GPS가 잘 잡히지 않고, 잡히더라도 몇 m의 오차는 폭이 2 m 남짓한 트랙에서 쓸 수 없습니다.

본 포스트에서는 LiDAR와 바퀴 회전만으로 위치를 찾는 **Particle Filter**가 왜 필요하고, 어떤 순서로 동작하는지를 다룹니다. Map을 만드는 방법은 [LiDAR와 SLAM]({{< relref "/projects/rr29/lidar-slam" >}}) 글에 있습니다.

## 1. Particle Filter가 필요한 이유

가장 쉬운 방법은 바퀴가 굴러간 거리와 핸들 각도를 계속 더하는 것입니다. 이것을 Odometry(오도메트리)라고 합니다. 빠르고 부드럽지만, 바퀴가 미끄러질 때마다 생긴 작은 오차가 **절대 사라지지 않고 쌓입니다**.

{{< fig src="/assets/img/posts/rr29-particle-filter/pf-odom-drift.png" alt="Odometry의 오차 누적" width="620" >}}작은 방향 오차를 넣어 한 바퀴를 적분한 예시입니다.{{< /fig >}}

LiDAR는 반대입니다. 벽을 직접 보므로 오차가 쌓이지 않지만, Scan 한 장만으로는 비슷하게 생긴 여러 장소를 구분하기 어렵습니다. Particle Filter는 둘을 합칩니다.

| | Odometry | LiDAR |
| --- | --- | --- |
| 알려 주는 것 | 방금 얼마나 움직였나 | 지금 주변이 어떻게 생겼나 |
| 장점 | 빠르고 매끄러움 | 오차가 쌓이지 않음 |
| 단점 | 오차가 계속 쌓임 | 비슷한 곳을 헷갈림 |
| Particle Filter에서의 역할 | 후보를 옮김 | 후보를 채점함 |

## 2. 기본 아이디어

Particle Filter는 위치를 하나로 단정하지 않습니다. "여기 있을지도 모른다"는 **후보를 수백~수천 개** 뿌려 두고, LiDAR와 맞지 않는 후보를 솎아 냅니다. 후보 하나를 Particle이라 부르고, Particle 하나는 위치와 방향 \((x, y, \theta)\)를 갖습니다.

이론적으로는 **Bayes Filter**를 점으로 흉내 낸 것입니다. Bayes Filter는 위치를 확률로 다루며 두 단계를 반복합니다.

$$
\underbrace{\overline{bel}(\mathbf{x}_t) = \int p(\mathbf{x}_t \mid \mathbf{u}_t, \mathbf{x}_{t-1})\,bel(\mathbf{x}_{t-1})\,d\mathbf{x}_{t-1}}_{\text{예측: 움직인 만큼 옮긴다}}
$$

$$
\underbrace{bel(\mathbf{x}_t) = \eta\,p(\mathbf{z}_t \mid \mathbf{x}_t, m)\,\overline{bel}(\mathbf{x}_t)}_{\text{보정: 측정과 맞는 곳의 확률을 높인다}}
$$

\(\mathbf{u}_t\)는 바퀴의 이동량, \(\mathbf{z}_t\)는 LiDAR Scan, \(\eta\)는 확률의 합을 1로 맞추는 값입니다. 적분을 그대로 계산하기는 어렵습니다. 대신 Particle이 **빽빽하게 모인 곳을 확률이 높은 곳**으로 보면, 적분은 "점을 옮기는 일"로, 곱셈은 "점수를 매기는 일"로 바뀝니다. Kalman Filter는 확률을 봉우리 하나로 가정하지만, Particle Filter는 후보가 두 곳에 나뉘어 있는 상황도 표현할 수 있습니다.

{{< fig src="/assets/img/posts/rr29-particle-filter/pf-four-steps.png" alt="Particle Filter의 네 단계" >}}회색 차가 실제 위치입니다. 차는 실제 위치를 모르고 점들만 알고 있습니다.{{< /fig >}}

처음에는 사람이 대략의 위치를 찍어 주고, 그 주변에 Particle을 뿌립니다. 그 뒤로는 LiDAR Scan이 들어올 때마다 이동, 채점, Resampling을 반복합니다.

```mermaid
flowchart LR
  A[이동<br/>Odometry] --> B[채점<br/>LiDAR와 Map]
  B --> C[위치 계산<br/>점수로 평균]
  C --> D[Resampling<br/>좋은 후보 복제]
  D --> A
```

## 3. 이동: Motion Model

바퀴가 알려 준 만큼 모든 Particle을 옮깁니다. 이때 똑같이 옮기지 않고 **Particle마다 조금씩 다른 무작위 값**을 더합니다.

$$
\mathbf{x}_t^{(i)} = \mathbf{x}_{t-1}^{(i)} \oplus \Delta\mathbf{x}_{\text{odom}} + \boldsymbol{\epsilon}^{(i)},\qquad \boldsymbol{\epsilon}^{(i)}\sim\mathcal{N}(0,\Sigma)
$$

\(\oplus\)는 각 Particle이 바라보는 방향으로 이동량을 더한다는 뜻입니다. 무작위 값을 더하는 이유는 바퀴가 미끄러질 수 있기 때문입니다. 바퀴가 1 m를 굴렀어도 실제로는 0.9 m를 갔을 수 있으니, 그 가능성을 담은 후보도 남겨 둡니다.

```python {filename="particle_filter.py"}
def motion_model(particles, dx, dy, dyaw, sigma):
    """particles: (N, 3) 배열. dx, dy는 차가 바라보는 방향 기준 이동량이다."""
    cos, sin = np.cos(particles[:, 2]), np.sin(particles[:, 2])
    # 각자 바라보는 방향으로 옮긴다
    particles[:, 0] += cos * dx - sin * dy
    particles[:, 1] += sin * dx + cos * dy
    particles[:, 2] += dyaw
    # 조금씩 퍼뜨린다
    particles += np.random.normal(0, sigma, particles.shape)
```

무작위 값의 크기 `sigma`에는 균형이 필요합니다. 너무 작으면 실제 위치가 후보 밖으로 벗어나고, 너무 크면 추정 위치가 떨립니다.

## 4. 채점: Sensor Model

각 Particle에게 묻습니다. **"네가 정말 거기 있다면, LiDAR에는 무엇이 보여야 하는가?"** Particle의 위치에서 Map 위로 가상의 Beam을 쏘면 예상 거리가 나옵니다. 이것을 실제 LiDAR 값과 비교합니다.

{{< fig src="/assets/img/posts/rr29-particle-filter/pf-scoring.png" alt="좋은 후보와 나쁜 후보의 채점" >}}오른쪽 후보는 위치와 방향이 틀려서, 잰 거리(×)가 Map의 벽과 어긋납니다.{{< /fig >}}

Beam 하나의 점수는 거리 차이가 작을수록 높습니다. 다만 단순히 차이만 보지 않고, LiDAR에서 실제로 일어나는 네 가지 경우를 함께 고려합니다.

{{< fig src="/assets/img/posts/rr29-particle-filter/pf-sensor-model.png" alt="Beam 하나의 채점표" >}}예상보다 짧게 나오는 일은 Map에 없는 상대차 때문에 생길 수 있지만, 길게 나오는 일은 벽을 뚫어야 하므로 드뭅니다.{{< /fig >}}

네 가지 경우의 확률을 섞은 것이 Beam 하나의 점수입니다.

$$
p(z \mid \mathbf{x}, m) = a_{\text{hit}}\,p_{\text{hit}} + a_{\text{short}}\,p_{\text{short}} + a_{\text{max}}\,p_{\text{max}} + a_{\text{rand}}\,p_{\text{rand}}
$$

| 항 | 상황 | 모양 |
| --- | --- | --- |
| hit | Map의 벽을 제대로 맞힘 | 예상 거리를 중심으로 한 봉우리 |
| short | 앞에 있는 다른 물체에 먼저 맞음 | 예상보다 짧은 쪽에 깔린 경사 |
| max | 빛이 돌아오지 않음 | 최대 거리에 선 기둥 |
| rand | 이유를 알 수 없는 측정 | 전체에 얇게 깔린 바닥 |

네 비율 \(a\)의 합은 1입니다. rand가 0이면 이상한 Beam 하나 때문에 정답 후보의 점수가 0이 될 수 있어, 작더라도 값을 남겨 둡니다.

Particle의 점수는 모든 Beam의 점수를 곱한 값입니다.

$$
w^{(i)} \propto \left(\prod_{k} p\!\left(z_k \mid \mathbf{x}^{(i)}, m\right)\right)^{1/\beta}
$$

\(z_k\)는 LiDAR가 잰 거리, \(m\)은 Map입니다. \(\beta\)는 점수를 완만하게 만드는 값입니다. Beam 수십 개의 점수를 그대로 곱하면 1등만 점수를 독차지하고 나머지가 0에 가까워지므로, 차이를 누그러뜨려 여러 후보가 살아남게 합니다.

Particle 1,000개가 Beam을 30개씩만 쏴도 Scan마다 3만 번의 계산이 필요합니다. 그래서 1,000개가 넘는 LiDAR Beam 중 일부만 골라 쓰고, 거리별 점수는 표로 미리 만들어 두며, Beam 계산은 GPU로 한꺼번에 처리합니다.

## 5. Resampling(재표본추출)

채점이 끝나면 점수가 높은 후보는 여러 개로 복제하고, 낮은 후보는 버립니다. 전체 개수는 그대로 유지합니다.

{{< fig src="/assets/img/posts/rr29-particle-filter/pf-resample.png" alt="Resampling" >}}점수만큼의 폭으로 후보를 늘어놓고 같은 간격의 바늘을 꽂으면, 폭이 넓은 후보가 더 많이 뽑힙니다.{{< /fig >}}

바늘을 하나씩 따로 던지지 않고 같은 간격으로 한 번에 꽂는 방식을 Low-variance Resampling(저분산 재표본추출)이라고 합니다. 운에 덜 좌우되고 계산도 빠릅니다.

```python {filename="particle_filter.py"}
def resample(particles, weights):
    """weights: 합이 1인 점수."""
    n = len(particles)
    edges = np.cumsum(weights)      # 점수만큼의 폭으로 늘어놓기
    edges[-1] = 1.0                 # 반올림 오차 방지
    # 같은 간격의 바늘 n개를 꽂아, 바늘이 닿은 후보를 뽑기
    needles = (np.arange(n) + np.random.random()) / n
    return particles[np.searchsorted(edges, needles)]
```

무작위 값은 바늘 전체를 얼마나 밀지 정하는 데 **한 번만** 씁니다. 점수가 0.3인 후보는 1,000개 중 거의 정확히 300개로 복제됩니다.

Resampling을 하지 않으면 시간이 지날수록 점수가 몇 개의 후보에 몰리고, 나머지는 계산만 차지합니다. 얼마나 몰렸는지는 유효 개수(Effective Sample Size)로 확인합니다.

$$
N_{\text{eff}} = \frac{1}{\sum_i \left(w^{(i)}\right)^2}
$$

모든 점수가 같으면 \(N\), 하나가 독차지하면 1이 됩니다.

이 과정을 반복하면 넓게 퍼졌던 후보가 한곳으로 모입니다. 최종 위치는 Particle을 점수로 Weighted Average(가중 평균)해서 구합니다.

{{< fig src="/assets/img/posts/rr29-particle-filter/pf-converge.png" alt="Particle이 모이는 과정" >}}Map 위에서 계산한 예시입니다. 보라색 화살표가 Particle, 주황색 차가 실제 위치입니다.{{< /fig >}}

## 6. 느린 결과 사이를 메우기

Particle Filter는 계산이 무거워 초당 20번 정도 결과를 냅니다. 게다가 결과가 나왔을 때는 이미 차가 조금 더 앞으로 간 뒤입니다. Controller가 이 위치를 그대로 쓰면 항상 조금 과거의 자신을 보고 핸들을 돌리게 됩니다.

{{< fig src="/assets/img/posts/rr29-particle-filter/pf-fast-pose.png" alt="빠른 위치" >}}Particle Filter의 마지막 결과에 그 뒤로 바퀴가 굴러간 만큼을 더해 현재 위치를 만듭니다.{{< /fig >}}

Odometry는 오래 쌓으면 틀리지만, 수십 ms 동안은 충분히 정확합니다. 그래서 정확한 기준점은 Particle Filter에서, 그 사이의 짧은 이동은 Odometry에서 가져옵니다.

```python {filename="particle_filter.py"}
def fast_pose(pf_pose, odom_then, odom_now):
    """odom_then: Particle Filter가 쓴 Scan 시각의 Odometry."""
    dx, dy = odom_now[0] - odom_then[0], odom_now[1] - odom_then[1]
    c, s = np.cos(odom_then[2]), np.sin(odom_then[2])
    # 차 기준 이동량으로 바꾸고
    forward, left = c * dx + s * dy, -s * dx + c * dy
    x, y, yaw = pf_pose
    c, s = np.cos(yaw), np.sin(yaw)
    # Map 기준으로 다시 더한다
    return (x + c * forward - s * left,
            y + s * forward + c * left,
            yaw + odom_now[2] - odom_then[2])
```

Odometry의 좌표와 Map의 좌표는 원점과 방향이 다릅니다. 그래서 값을 바로 더하지 않고, 차를 기준으로 한 이동량으로 바꾼 뒤 옮깁니다.

## 7. 한계와 문제점

- **비슷한 곳을 헷갈립니다.** 긴 직선에서는 앞뒤로 옮겨도 점수가 비슷해 진행 방향의 위치가 흐려집니다.
- **한번 크게 틀리면 돌아오기 어렵습니다.** 정답 근처에 Particle이 하나도 없으면 아무리 반복해도 정답을 고를 수 없습니다. 이때는 위치를 다시 찍어 주어야 합니다.
- **무작위 값의 크기가 고정되어 있습니다.** 서 있을 때와 빠르게 돌 때 필요한 퍼짐은 다른데 같은 값을 쓰면, 한쪽에서는 과하고 다른 쪽에서는 모자랍니다.
- **짧은 Beam을 너무 후하게 채점하면 틀린 위치가 이깁니다.** 상대차를 고려하려고 "예상보다 짧은 Beam"의 점수를 높이면, 모든 Beam이 짧게 보이는 엉뚱한 위치도 높은 점수를 받습니다.

{{< fig src="/assets/img/posts/rr29-particle-filter/pf-short-beam.png" alt="짧은 Beam 점수의 영향" >}}후한 채점(주황)에서는 아주 짧은 Beam의 점수가 정확히 맞은 Beam보다도 높아집니다.{{< /fig >}}

다음 글에서는 이 Map 위에서 어떤 길이 빠른지를 계산하는 [Raceline]({{< relref "/projects/rr29/raceline" >}})을 다룹니다.
