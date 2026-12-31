---
title: "[29th RoboRacer] Particle Filter: Map 위에서 내 위치 찾기"
date: 2026-08-30 18:00:00 +0900
tags: [particle-filter, bayes-filter, kalman-filter, mcl, localization, lidar, odometry]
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

{{% cells %}}
**푸는 문제**

지금 내가 Map의 어디에 있는가. 실내에서는 GPS가 잘 잡히지 않고, 몇 m의 오차는 폭이 2 m 남짓한 트랙에서 쓸 수 없다.
||
**이 글에서 다루는 것**

LiDAR와 바퀴 회전만으로 위치를 찾는 **Particle Filter**의 원리. 바탕이 되는 Bayes Filter와 Kalman Filter도 함께 본다.
||
**먼저 읽을 글**

Map을 만드는 방법은 [LiDAR와 SLAM]({{< relref "/projects/rr29/lidar-slam" >}}) 글에 있다.
{{% /cells %}}

## 1. Particle Filter가 필요한 이유

{{% cells "3fr 2fr" %}}
{{< fig src="/assets/img/posts/rr29-particle-filter/pf-odom-drift.png" alt="Odometry의 오차 누적" width="620" >}}작은 방향 오차를 넣어 한 바퀴를 적분한 예시다.{{< /fig >}}
||
**Odometry(오도메트리)**

바퀴가 굴러간 거리와 핸들 각도를 계속 더한다. 빠르고 부드럽지만, 미끄러질 때마다 생긴 오차가 **사라지지 않고 쌓인다**.

**LiDAR**

벽을 직접 보므로 오차가 쌓이지 않는다. 대신 Scan 한 장으로는 비슷한 장소를 구분하기 어렵다.

**Particle Filter는 둘을 합친다.**
{{% /cells %}}

| | Odometry | LiDAR |
| --- | --- | --- |
| 알려 주는 것 | 방금 얼마나 움직였나 | 지금 주변이 어떻게 생겼나 |
| 장점 | 빠르고 매끄러움 | 오차가 쌓이지 않음 |
| 단점 | 오차가 계속 쌓임 | 비슷한 곳을 헷갈림 |
| Particle Filter에서의 역할 | 후보를 옮김 | 후보를 채점함 |

## 2. Bayes Filter: Prediction과 Update

{{% cells %}}
**Prediction(예측)**

움직인 만큼 내 위치를 옮긴다. 얼마나 움직였는지 정확히 모르므로 **불확실해진다**.
||
**Update(보정)**

센서로 본 것과 맞는 곳의 확률을 높인다. 새 정보가 들어왔으므로 대체로 **확실해진다**.
||
**끝없이 되풀이한다**

한 번에 정답을 맞히지 않고, 두 단계를 번갈아 하며 조금씩 확신을 키운다.
{{% /cells %}}

{{< fig src="/assets/img/posts/rr29-particle-filter/pf-corridor.png" alt="복도에서 위치를 찾는 네 장면" >}}오른쪽 곡선은 차가 생각하는 자신의 위치다. 높을수록 그곳에 있을 확률이 높고, 검은 삼각형이 실제 위치다.{{< /fig >}}

{{% cells %}}
**문이 세 개 있는 복도**

차는 문의 위치가 적힌 Map을 갖고 있지만 자신이 어디 있는지는 모른다. 센서는 "지금 옆에 문이 있다"만 알려 준다.
||
**한 번 보면 모른다**

세 문 중 어디인지 알 수 없다.
||
**움직이고 다시 보면 안다**

**움직인 거리만큼 떨어진 곳에 또 문이 있는 자리**는 하나뿐이다.
{{% /cells %}}

{{% cells %}}
**Prediction의 식**

$$
\overline{bel}(\mathbf{x}_t) = \int \underbrace{p(\mathbf{x}_t \mid \mathbf{u}_t, \mathbf{x}_{t-1})}_{\text{Motion Model}}\;\underbrace{bel(\mathbf{x}_{t-1})}_{\text{지난 결과}}\,d\mathbf{x}_{t-1}
$$

- \(bel(\mathbf{x}_t)\): 차가 생각하는 위치의 확률 분포, **belief**
- \(\mathbf{u}_t\): 바퀴의 이동량

"예전에 거기 있었을 확률"과 "거기서 여기로 왔을 확률"을 곱해 모든 출발점에 대해 더한다. 봉우리가 옮겨지며 넓어진다.
||
**Update의 식**

$$
bel(\mathbf{x}_t) = \eta\;\underbrace{p(\mathbf{z}_t \mid \mathbf{x}_t, m)}_{\text{Sensor Model}}\;\underbrace{\overline{bel}(\mathbf{x}_t)}_{\text{Prediction 결과}}
$$

- \(\mathbf{z}_t\): 센서 값, \(m\): Map
- Sensor Model: 정말 거기 있다면 이 값이 나올 확률
- \(\eta\): 확률의 합을 1로 맞추는 값

둘 다 그럴듯한 곳만 높게 남는다. Bayes 정리를 그대로 쓴 것이다.
{{% /cells %}}

{{% cells %}}
**Markov 가정**

식에는 \(t-1\)의 결과만 들어간다. 지금 위치를 알면 과거는 더 필요하지 않다. 그래서 오래 달려도 계산량이 늘지 않는다.
||
**이대로는 계산하기 어렵다**

위치가 연속이라 적분할 곳이 무한히 많다. **belief를 무엇으로 나타내느냐**에 따라 실제로 쓰는 Filter가 갈린다.
{{% /cells %}}

## 3. Kalman Filter: 봉우리 하나로 나타내기

{{% cells "3fr 2fr" %}}
{{< fig src="/assets/img/posts/rr29-particle-filter/pf-kalman.png" alt="예측과 측정을 합친 결과" width="680" >}}결과는 더 정확한(좁은) 쪽에 가깝고, 둘 중 어느 것보다도 좁다. 부정확한 정보도 버리지 않고 합치면 도움이 된다.{{< /fig >}}
||
**belief를 Gaussian(정규분포) 하나로 본다**

숫자 두 개만 기억하면 된다.

- 평균 \(\mu\): 가장 그럴듯한 위치
- 분산 \(P\): 얼마나 불확실한지
{{% /cells %}}

{{% cells %}}
**Prediction: 덧셈 두 번**

$$
\bar\mu = \mu + u,\qquad \bar P = P + Q
$$

위치는 움직인 만큼 옮기고, 불확실한 정도는 이동 오차 \(Q\)만큼 **커진다**. 한 줄 위를 움직이는 차의 예다.
||
**Update: 예측과 측정을 섞는다**

$$
K = \frac{\bar P}{\bar P + R},\qquad \mu = \bar\mu + K\,(z - \bar\mu),\qquad P = (1-K)\,\bar P
$$

\(R\)은 센서의 오차, \(z\)는 측정이다.
{{% /cells %}}

{{% cells "3fr 2fr" %}}
```python {filename="kalman_1d.py"}
def kalman_step(mu, P, u, z, Q, R):
    """mu, P: 지난 위치와 분산. u: 이동량, z: 센서가 잰 위치."""
    # Prediction: 옮기고, 불확실해진다
    mu, P = mu + u, P + Q
    # Update: 둘 중 더 믿을 만한 쪽으로 당긴다
    K = P / (P + R)
    return mu + K * (z - mu), (1 - K) * P
```
||
**Kalman Gain \(K\)**

예측과 측정 중 어느 쪽을 더 믿을지 정하는 0과 1 사이의 비율이다.

- 센서가 정확하면 1에 가까워져 측정을 따라간다.
- 센서가 부정확하면 0에 가까워져 예측을 믿는다.
{{% /cells %}}

{{% cells "2fr 3fr" %}}
**언제 가장 좋은가**

움직임과 측정이 직선 관계(linear)이고 오차가 Gaussian이면 이보다 나은 방법이 없다. 차는 방향을 바꾸며 움직이므로 직선이 아니어서, 두 가지 변형을 많이 쓴다.
||
| 이름 | 직선이 아닌 문제를 다루는 방법 |
| --- | --- |
| EKF (Extended Kalman Filter) | 지금 위치 근처를 직선으로 근사한다 |
| UKF (Unscented Kalman Filter) | 대표 점 몇 개를 옮겨 보고 평균과 분산을 다시 구한다 |
{{% /cells %}}

{{% cells "3fr 2fr" %}}
{{< fig src="/assets/img/posts/rr29-particle-filter/pf-vs-kalman.png" alt="후보가 두 곳일 때 Kalman Filter와 Particle Filter" >}}회색이 실제 분포다. 봉우리 하나로 맞추면 평균이 두 후보의 한가운데로 가는데, 그곳은 차가 있을 수 없는 자리다.{{< /fig >}}
||
**봉우리가 하나라는 한계**

EKF와 UKF도 봉우리는 하나다. 복도에서 문을 처음 보았을 때처럼 후보가 여러 곳이면 나타낼 수 없다.
{{% /cells %}}

| | Kalman Filter 계열 | Particle Filter |
| --- | --- | --- |
| belief를 나타내는 것 | 평균과 분산 | 많은 점 |
| 후보가 여러 곳일 때 | 나타낼 수 없음 | 나타낼 수 있음 |
| 계산량 | 매우 적음 | 점의 수만큼 많음 |
| 잘 맞는 일 | 바퀴와 IMU 합치기, 상대차 추적 | Map 위에서 위치 찾기 |

{{% cells %}}
**Kalman Filter로 충분할 때**

처음 위치를 잘 알고, 센서가 위치를 바로 알려 준다.
||
**Particle Filter가 맞을 때**

Map의 벽과 LiDAR를 비교한다. 비슷한 곳이 많고 관계도 복잡하다.
{{% /cells %}}

## 4. Particle Filter: 점으로 나타내기

{{% cells "3fr 2fr" %}}
{{< fig src="/assets/img/posts/rr29-particle-filter/pf-sampling.png" alt="Sampling, Weighting, Resampling" >}}봉우리가 두 개인 분포도 점으로 나타낼 수 있다. 맨 아래에서는 점의 크기가 모두 같고, 대신 높은 곳에 점이 많이 쌓인다.{{< /fig >}}
||
**Particle 하나 = 후보 하나**

belief를 **점 수백~수천 개**로 나타낸다. 점마다 위치와 방향 \((x, y, \theta)\)를 갖고, 점이 **빽빽하거나 큰 곳이 확률이 높은 곳**이다.

1. **Sampling**: 뽑기 쉬운 곳에서 점을 뽑는다.
2. **Weighting**: 원하는 분포와 맞는 정도를 점의 크기(weight)로 표시한다.
3. **Resampling**: 크기만큼 다시 뽑아, 크기의 차이를 개수의 차이로 바꾼다.
{{% /cells %}}

**Importance Sampling** 직접 뽑기 어려운 분포를, 다른 곳에서 뽑고 점수로 바로잡는 방법이다. 점수는 두 분포의 비율이다.

$$
w^{(i)} \propto \frac{\text{원하는 분포}}{\text{점을 뽑은 분포}} = \frac{p(\mathbf{z}_t \mid \mathbf{x}_t^{(i)}, m)\,\overline{bel}(\mathbf{x}_t^{(i)})}{\overline{bel}(\mathbf{x}_t^{(i)})} = p(\mathbf{z}_t \mid \mathbf{x}_t^{(i)}, m)
$$

Prediction으로 옮긴 점을 그대로 후보로 쓰면 \(\overline{bel}\)이 지워지고 **Sensor Model만 남는다**. "LiDAR와 얼마나 맞는가"만 계산하면 되는 이유다.

{{% cells "3fr 2fr" %}}
{{< fig src="/assets/img/posts/rr29-particle-filter/pf-cycle.png" alt="Particle Filter의 한 바퀴" >}}맨 아래의 새 결과가 다시 맨 위로 올라가 다음 바퀴가 시작된다.{{< /fig >}}
||
**큰 점은 화살표가 여러 개다**

여러 번 뽑혔다는 뜻이다. 작은 점은 사라지기도 한다.

**복제본은 처음에 겹쳐 있다**

무작위 값을 더해야 서로 다른 후보로 갈라진다.

**주황색 곡선**

LiDAR와 맞는 정도다. 점은 그 자리의 높이만큼 커진다.
{{% /cells %}}

| Bayes Filter | Particle Filter에서 하는 일 | 다루는 절 |
| --- | --- | --- |
| Prediction의 적분 | 점마다 옮기고 무작위 값을 더한다 | 5. Motion Model |
| Update의 곱셈 | 점마다 LiDAR와 비교해 점수를 준다 | 6. Sensor Model |
| 합을 1로 맞추는 \(\eta\) | 점수를 전체 합으로 나눈다 | 6. Sensor Model |
| 다음 바퀴로 넘기기 | 점수만큼 다시 뽑는다 | 7. Resampling |

{{% cells %}}
**복도에서**

{{< vid src="/assets/img/posts/rr29-particle-filter/pf-corridor.mp4" poster="/assets/img/posts/rr29-particle-filter/pf-corridor.jpg" alt="복도에서 Particle이 한곳으로 모이는 과정" >}}실제로 계산한 결과다. 문이 아니라 벽이 보이는 것도 정보이므로, 문 앞에 있던 틀린 후보가 이때 줄어든다.{{< /vid >}}
||
**트랙에서**

{{< fig src="/assets/img/posts/rr29-particle-filter/pf-four-steps.png" alt="Particle Filter의 네 단계" >}}회색 차가 실제 위치다. 차는 실제 위치를 모르고 점들만 알고 있다.{{< /fig >}}

문 대신 벽까지의 거리를 볼 뿐, 똑같다.
{{% /cells %}}

{{% cells "3fr 2fr" %}}
```mermaid
flowchart LR
  A[Prediction<br/>Odometry로 이동] --> B[Update<br/>LiDAR로 채점]
  B --> C[위치 계산<br/>점수로 평균]
  C --> D[Resampling<br/>좋은 후보 복제]
  D --> A
```
||
**시작**

사람이 대략의 위치를 찍어 주고, 그 주변에 Particle을 뿌린다.

**반복**

LiDAR Scan이 들어올 때마다 왼쪽 과정을 되풀이한다.
{{% /cells %}}

## 5. Prediction: Motion Model

$$
\mathbf{x}_t^{(i)} = \mathbf{x}_{t-1}^{(i)} \oplus \Delta\mathbf{x}_{\text{odom}} + \boldsymbol{\epsilon}^{(i)},\qquad \boldsymbol{\epsilon}^{(i)}\sim\mathcal{N}(0,\Sigma)
$$

{{% cells "3fr 2fr" %}}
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
||
**Particle마다 다른 무작위 값을 더한다**

바퀴가 1 m를 굴렀어도 실제로는 0.9 m를 갔을 수 있다. 그 가능성을 담은 후보도 남겨 둔다. \(\oplus\)는 각자 바라보는 방향으로 더한다는 뜻이다.

**`sigma`의 균형**

- 너무 작으면 실제 위치가 후보 밖으로 벗어난다.
- 너무 크면 추정 위치가 떨린다.
{{% /cells %}}

## 6. Update: Sensor Model

{{% cells "3fr 2fr" %}}
{{< fig src="/assets/img/posts/rr29-particle-filter/pf-scoring.png" alt="좋은 후보와 나쁜 후보의 채점" >}}오른쪽 후보는 위치와 방향이 틀려서, 잰 거리(×)가 Map의 벽과 어긋난다.{{< /fig >}}
||
**"네가 정말 거기 있다면, LiDAR에는 무엇이 보여야 하는가?"**

1. Particle의 위치에서 Map 위로 가상의 Beam을 쏜다.
2. 나온 예상 거리를 실제 LiDAR 값과 비교한다.
{{% /cells %}}

{{% cells "3fr 2fr" %}}
{{< fig src="/assets/img/posts/rr29-particle-filter/pf-sensor-model.png" alt="Beam 하나의 채점표" >}}예상보다 짧게 나오는 일은 Map에 없는 상대차 때문에 생길 수 있지만, 길게 나오는 일은 벽을 뚫어야 하므로 드물다.{{< /fig >}}
||
**Beam 하나의 점수**

거리 차이가 작을수록 높다. 실제로 일어나는 네 가지 경우를 함께 고려한다.

**rand를 0으로 두지 않는다**

이상한 Beam 하나 때문에 정답 후보의 점수가 0이 될 수 있다. 네 비율 \(a\)의 합은 1이다.
{{% /cells %}}

$$
p(z \mid \mathbf{x}, m) = a_{\text{hit}}\,p_{\text{hit}} + a_{\text{short}}\,p_{\text{short}} + a_{\text{max}}\,p_{\text{max}} + a_{\text{rand}}\,p_{\text{rand}}
$$

| 항 | 상황 | 모양 |
| --- | --- | --- |
| hit | Map의 벽을 제대로 맞힘 | 예상 거리를 중심으로 한 봉우리 |
| short | 앞에 있는 다른 물체에 먼저 맞음 | 예상보다 짧은 쪽에 깔린 경사 |
| max | 빛이 돌아오지 않음 | 최대 거리에 선 기둥 |
| rand | 이유를 알 수 없는 측정 | 전체에 얇게 깔린 바닥 |

{{% cells %}}
**Particle의 점수**

$$
w^{(i)} \propto \left(\prod_{k} p\!\left(z_k \mid \mathbf{x}^{(i)}, m\right)\right)^{1/\beta}
$$

모든 Beam의 점수를 곱한다. \(z_k\)는 LiDAR가 잰 거리, \(m\)은 Map이다.
||
**\(\beta\)로 완만하게**

그대로 곱하면 1등만 점수를 독차지한다. 차이를 누그러뜨려 여러 후보가 살아남게 한다.
||
**계산 줄이기**

- LiDAR Beam 중 일부만 쓴다.
- 거리별 점수는 표로 미리 만든다.
- Beam 계산은 GPU로 한꺼번에 한다.
{{% /cells %}}

## 7. Resampling(재표본추출)

{{% cells "3fr 2fr" %}}
{{< fig src="/assets/img/posts/rr29-particle-filter/pf-resample.png" alt="Resampling" >}}점수만큼의 폭으로 후보를 늘어놓고 같은 간격의 바늘을 꽂으면, 폭이 넓은 후보가 더 많이 뽑힌다.{{< /fig >}}
||
**좋은 후보는 복제, 나쁜 후보는 제거**

전체 개수는 그대로 유지한다.

**Low-variance Resampling(저분산 재표본추출)**

바늘을 따로 던지지 않고 같은 간격으로 한 번에 꽂는다. 운에 덜 좌우되고 빠르다.
{{% /cells %}}

{{% cells "3fr 2fr" %}}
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
||
**무작위 값은 한 번만 쓴다**

바늘 전체를 얼마나 밀지 정할 때다.

**Effective Sample Size(유효 개수)**

$$
N_{\text{eff}} = \frac{1}{\sum_i \left(w^{(i)}\right)^2}
$$

점수가 얼마나 몰렸는지 본다. 모두 같으면 \(N\), 하나가 독차지하면 1이다. Resampling을 하지 않으면 점수가 몇 개에 몰리고 나머지는 계산만 차지한다.
{{% /cells %}}

{{% cells "3fr 2fr" %}}
{{< fig src="/assets/img/posts/rr29-particle-filter/pf-converge.png" alt="Particle이 모이는 과정" >}}Map 위에서 계산한 예시다. 보라색 화살표가 Particle, 주황색 차가 실제 위치다.{{< /fig >}}
||
**반복하면 한곳으로 모인다**

최종 위치는 Particle을 점수로 Weighted Average(가중 평균)해서 구한다.
{{% /cells %}}

## 8. 느린 결과 사이를 메우기

{{% cells "3fr 2fr" %}}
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
||
**결과는 이미 과거다**

계산이 무거워 띄엄띄엄 나오고, 나왔을 때 차는 더 앞으로 가 있다.

**바퀴가 굴러간 만큼 더한다**

기준점은 Particle Filter에서, 그 사이의 짧은 이동은 Odometry에서 가져온다. Odometry도 수십 ms 동안은 충분히 정확하다.

**좌표를 맞춘다**

Odometry와 Map은 원점과 방향이 다르다. 차 기준 이동량으로 바꾼 뒤 옮긴다.
{{% /cells %}}

## 9. 실제로 위치 찾기

{{% cells "2fr 3fr" %}}
**1단계. 차와 Particle Filter를 켠다**

두 번째 명령은 Map을 읽는 `map_server`, `particle_filter`, RViz를 함께 켠다. 아래 줄이 모두 나와야 한다. 빠진 줄이 있으면 그 입력이 들어오지 않는 것이다.
||
```bash
ros2 launch f1tenth_stack bringup_launch.py     # 터미널 1
ros2 launch f1tenth_stack localize_launch.py    # 터미널 2
```

```text
Done loading map
...Received first LiDAR message
...Received first Odometry message CB2
```
{{% /cells %}}

{{% cells "2fr 3fr" %}}
**2단계. 처음 위치를 알려 준다**

RViz 위쪽의 `2D Pose Estimate`를 누르고, 차가 있는 곳을 클릭한 채 차가 보는 방향으로 끌었다 놓는다. 그 주변에 Particle이 뿌려진다.
||
**3단계. 맞는지 확인한다**

조이스틱으로 조금 움직인다. Particle이 모이고 LiDAR 점이 벽에 겹치면 된다. 비스듬히 어긋나 있으면 방향이 틀린 것이므로 2단계를 다시 한다.

```bash
ros2 topic echo /pf/pose     # 추정한 위치
```
{{% /cells %}}

{{% cells "3fr 2fr" %}}
```python {filename="particle_filter.py"}
def MCL(self, a, o):
    """a: 바퀴의 이동량, o: LiDAR가 잰 거리"""
    # 지난 점수대로 다시 뽑기
    picked = np.searchsorted(self._resample_cdf, self._resample_positions, side="left")
    proposal_distribution = self.particles[picked]

    self.motion_model(proposal_distribution, a)                  # 이동
    self.sensor_model(proposal_distribution, o, self.weights)    # 채점
    self.weights /= np.sum(self.weights)                         # 점수의 합을 1로
    self.particles = proposal_distribution

def expected_pose(self):
    return np.dot(self.particles.transpose(), self.weights)      # 점수로 평균
```
||
**실제 코드의 한 바퀴**

한 번의 반복은 `MCL` 함수 하나다. 시간 측정과 메모리 재사용 부분은 뺐다. 반복이라서 Resampling이 맨 앞에 와도 같은 순환이다.
{{% /cells %}}

{{% cells "3fr 2fr" %}}
```yaml {filename="localize.yaml"}
z_hit: 0.8                      # 예상한 벽에 맞음
z_short: 0.1                    # 예상보다 짧음
z_max: 0.05                     # 최대 거리
z_rand: 0.05                    # 무작위
max_particles: 1000             # 후보의 수
angle_step: 36                  # Beam 36개마다 하나만 사용
motion_dispersion_x: 0.05       # 이동할 때 퍼뜨리는 정도
motion_dispersion_theta: 0.25
```
||
**설정 파일에서 바꾸는 값**

앞의 네 개는 6절의 네 가지 비율이고 합이 1이다.

- 넓게 퍼진 채 떨린다: `motion_dispersion`을 줄인다.
- 빠르게 돌 때 놓친다: `motion_dispersion`을 늘린다.
- 계산이 밀린다: `max_particles`를 줄이거나 `angle_step`을 키운다.
{{% /cells %}}

## 10. 한계와 문제점

{{% cells %}}
**비슷한 곳을 헷갈린다**

긴 직선에서는 앞뒤로 옮겨도 점수가 비슷해 진행 방향의 위치가 흐려진다.
||
**한번 크게 틀리면 돌아오기 어렵다**

정답 근처에 Particle이 없으면 아무리 반복해도 고를 수 없다. 위치를 다시 찍어 주어야 한다.
{{% /cells %}}

{{% cells %}}
**무작위 값의 크기가 고정되어 있다**

서 있을 때와 빠르게 돌 때 필요한 퍼짐이 다르다. 한쪽에서는 과하고 다른 쪽에서는 모자란다.
||
**짧은 Beam을 후하게 채점하면 틀린 위치가 이긴다**

상대차를 고려해 점수를 높이면, 모든 Beam이 짧게 보이는 엉뚱한 위치도 높은 점수를 받는다.
{{% /cells %}}

{{% cells %}}
**더 깊이 공부하기**

Thrun, Burgard, Fox의 *Probabilistic Robotics*를 권한다. 2절의 복도 예시도 이 책의 설명 방식을 따라 새로 그린 것이다.
||
**다음 글**

이 Map 위에서 어떤 길이 빠른지 계산하는 [Raceline]({{< relref "/projects/rr29/raceline" >}})
{{% /cells %}}
