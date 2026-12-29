---
title: "[29th RoboRacer] Pure Pursuit: 경로를 따라 핸들 돌리기"
date: 2026-09-02 18:00:00 +0900
tags: [pure-pursuit, control, lookahead, understeer, latency]
url: /posts/rr29-pure-pursuit/
cover: /assets/img/posts/rr29-pure-pursuit/pp-geometry.png
images: [/assets/img/posts/rr29-pure-pursuit/pp-geometry.png]
math: true
authors: [{name: GANGHEE, link: "https://github.com/GangHeeJo"}]
linkTitle: "6. Pure Pursuit"
short: Pure Pursuit
description: 경로 추종과 속도 결정
weight: 6
---

경로가 정해졌다고 차가 저절로 따라가지는 않는다. 바퀴는 미끄러지고, 위치는 조금씩 틀리고, 명령은 늦게 도착한다. Controller는 매 순간 **지금 상태에서 경로로 돌아가려면 핸들을 얼마나 꺾고 속도를 얼마로 할지**를 정한다.

본 포스트에서는 경로 추종에 널리 쓰이는 Pure Pursuit의 원리와, 빠르게 달릴 때 필요한 보완을 다룬다. Planner와 Controller를 나누는 이유는 [큰 그림]({{< relref "/projects/rr29/overview" >}}) 글에 있다.

## 1. 기본 아이디어

운전할 때 바로 앞 바닥을 보지 않고 조금 먼 곳을 보고 그쪽으로 핸들을 돌린다. Pure Pursuit도 같다. 경로 위에서 **일정 거리 앞의 점**을 목표로 잡고, 그 점을 지나는 원호를 그리도록 핸들을 꺾는다.

{{< fig src="/assets/img/posts/rr29-pure-pursuit/pp-geometry.png" alt="Pure Pursuit의 기하" >}}뒷바퀴 축에서 Goal Point까지의 거리가 \(L_d\), 차의 앞 방향과 이루는 각이 α이다.{{< /fig >}}

앞의 Goal Point를 쫓아가면 Goal Point도 계속 앞으로 달아나므로, 영원히 쫓아가는 추격(pursuit)이 된다.

## 2. Steering Angle 공식

뒷바퀴 축에서 출발해 Goal Point를 지나는 원은 하나뿐이고, 그 Curvature는 다음과 같다.

$$
\kappa = \frac{2\sin\alpha}{L_d}
$$

유도는 삼각형 하나로 끝난다. 원의 중심은 뒷바퀴 축의 옆쪽에 있고, 중심에서 차와 Goal Point까지의 거리는 둘 다 반지름 \(R\)이다. 이 이등변삼각형에서 두 변 \(R\)이 이루는 각은 \(2\alpha\)이므로

$$
\frac{L_d}{\sin 2\alpha} = \frac{R}{\sin(90^\circ-\alpha)}
\quad\Rightarrow\quad
R = \frac{L_d}{2\sin\alpha},\qquad \kappa = \frac{1}{R}
$$

이다.

앞바퀴를 \(\delta\)만큼 꺾은 차는 앞뒤 바퀴 사이의 거리 \(L\)에 대해 \(\kappa = \tan\delta / L\)인 원을 그린다. 두 식을 합치면 Steering Angle이 나온다.

$$
\delta = \arctan\!\left(\frac{2L\sin\alpha}{L_d}\right)
$$

Goal Point가 정면에 있으면(\(\alpha=0\)) 핸들을 꺾지 않고, 옆으로 벗어날수록 많이 꺾는다. 필요한 값이 거의 없고 계산이 가벼워 자주 실행하기 좋다.

```python {filename="pure_pursuit.py"}
def pure_pursuit(x, y, yaw, goal, wheelbase):
    """(x, y)는 뒷바퀴 축의 위치. 왼쪽으로 꺾는 방향이 양수다."""
    dx, dy = goal[0] - x, goal[1] - y
    Ld = math.hypot(dx, dy)
    alpha = math.atan2(dy, dx) - yaw          # 차 앞 방향에서 본 Goal Point의 각도
    return math.atan(2 * wheelbase * math.sin(alpha) / Ld)
```

## 3. Lookahead Distance

이 공식에서 사람이 정하는 값은 \(L_d\) 하나이고, 주행의 성격이 여기서 갈린다.

{{< fig src="/assets/img/posts/rr29-pure-pursuit/pp-lookahead.png" alt="Lookahead Distance의 영향" >}}같은 속도에서 Lookahead Distance만 바꾼 Simulation이다.{{< /fig >}}

- **너무 가까우면** 작은 오차에도 크게 꺾는다. 핸들이 늦게 반응하는 사이 반대편으로 넘어가고, 이것이 반복되면 지그재그가 된다.
- **너무 멀면** 부드럽지만 코너 너머의 점을 바로 겨냥해 안쪽을 가로지른다.

이 차이는 식에서도 보인다. Goal Point가 차의 앞 방향에서 옆으로 벗어난 거리를 \(e = L_d\sin\alpha\)라고 하면 Curvature는

$$
\kappa = \frac{2}{L_d^2}\,e
$$

가 된다. 옆으로 벗어난 만큼에 비례해 꺾는 **P Control**이고, Gain이 \(2/L_d^2\)이다. \(L_d\)를 절반으로 줄이면 같은 오차에 네 배로 꺾는다. Lookahead Distance를 조금만 바꿔도 주행이 크게 달라지는 이유다.

빠를수록 더 멀리 보아야 하므로 \(L_d\)를 속도에 비례하게 두고, 위아래로 한계를 둔다.

```python {filename="pure_pursuit.py"}
def find_goal(path, x, y, speed, gain=0.5, Ld_min=0.9, Ld_max=1.5):
    """path: (N, 2) 배열. 한 바퀴가 이어진 경로."""
    Ld = min(max(gain * speed, Ld_min), Ld_max)
    dist = np.hypot(path[:, 0] - x, path[:, 1] - y)
    # 가장 가까운 점에서 시작해, 앞으로 가며 Ld 이상 떨어진 첫 점을 찾는다
    i = int(np.argmin(dist))
    for _ in range(len(path)):
        if dist[i] >= Ld:
            break
        i = (i + 1) % len(path)
    return path[i]
```

## 4. 속도 정하기

Pure Pursuit는 원래 Steering만 정한다. 속도는 따로 정해야 한다. 기본은 [Raceline]({{< relref "/projects/rr29/raceline" >}}) 글에서 본 코너 한계 속도다.

$$
v = \sqrt{\frac{a_{\text{lat}}}{\lvert\kappa\rvert}}
$$

다만 지금 위치의 Curvature만 보면 늦다. 코너에 들어선 뒤 브레이크를 밟으면 이미 한계 속도를 넘은 상태다. 그래서 앞쪽 수 m의 Curvature 중 가장 큰 값을 미리 보고 속도를 낮춘다.

속도를 올리는 쪽과 내리는 쪽은 다르게 다룬다. 급하게 가속하면 바퀴가 헛돌아 Localization까지 흔들리므로 가속은 조금씩만 허용하고, 감속은 안전을 위해 바로 반영한다.

```python {filename="pure_pursuit.py"}
def target_speed(kappa_ahead, v_prev, dt, a_lat, v_min, v_max, a_up):
    """kappa_ahead: 앞쪽 수 m 구간의 Curvature 배열."""
    k = max(np.abs(kappa_ahead).max(), 1e-6)         # 가장 급한 곳을 기준으로
    v = min(max(math.sqrt(a_lat / k), v_min), v_max)
    return min(v, v_prev + a_up * dt)                # 올릴 때만 천천히
```

## 5. Understeer Compensation

공식은 바퀴가 미끄러지지 않는다고 가정한다. 빠르게 코너를 돌면 앞바퀴가 바깥으로 밀려, 꺾은 만큼 돌지 못한다. 이것을 Understeer(언더스티어)라고 한다.

{{< fig src="/assets/img/posts/rr29-pure-pursuit/pp-understeer.png" alt="Understeer" width="520" >}}{{< /fig >}}

명령한 만큼 도는 비율을 \(r\)이라고 하면, 처음부터 그만큼 더 꺾어서 상쇄할 수 있다.

$$
\delta_{\text{cmd}} = \frac{\delta}{r},\qquad 0 < r \le 1
$$

\(r\)은 실제로 달리면서 명령한 회전과 측정한 회전을 비교해 구한다. 보통 빠를수록 작아진다.

## 6. Latency Compensation

위치를 재고, 계산하고, 핸들이 움직이는 동안에도 차는 계속 간다.

{{< fig src="/assets/img/posts/rr29-pure-pursuit/pp-delay.png" alt="Latency 동안 움직인 거리" >}}{{< /fig >}}

빠르게 달릴수록 한참 뒤의 위치를 보고 핸들을 돌리는 셈이다. 그래서 Controller는 받은 위치를 그대로 쓰지 않고, 현재 속도와 Steering으로 **Latency 시간만큼 앞으로 옮긴 위치**에서 Steering Angle을 계산한다.

앞으로 옮길 때는 차를 앞바퀴 하나, 뒷바퀴 하나로 단순화한 **Kinematic Bicycle Model**을 쓴다.

$$
\dot{x} = v\cos\theta,\qquad \dot{y} = v\sin\theta,\qquad \dot{\theta} = \frac{v}{L}\tan\delta
$$

```python {filename="pure_pursuit.py"}
def predict_pose(x, y, yaw, speed, steer, wheelbase, latency):
    yaw_rate = speed * math.tan(steer) / wheelbase
    yaw_mid = yaw + 0.5 * yaw_rate * latency         # 이동하는 동안의 평균 방향
    return (x + speed * math.cos(yaw_mid) * latency,
            y + speed * math.sin(yaw_mid) * latency,
            yaw + yaw_rate * latency)
```

Latency가 짧으면 이 단순한 모델로도 충분하다. 다만 실제보다 길게 잡으면 아직 가지 않은 곳을 기준으로 핸들을 돌리게 되므로, 측정한 값을 써야 한다.

```mermaid
flowchart LR
  A[받은 위치] --> B[Latency만큼<br/>앞으로 이동]
  B --> C[Goal Point<br/>선택]
  C --> D[Steering Angle<br/>계산]
  D --> E[Understeer<br/>Compensation]
  C --> F[앞쪽 Curvature로<br/>속도 결정]
  E --> G[명령]
  F --> G
```

## 7. 실제로 달리기

**1단계. 앞 단계를 모두 켠다.** 하드웨어, 위치 추정, Planner를 차례로 켠 상태에서 시작한다. 경로가 나오는지 먼저 확인한다.

```bash
ros2 topic hz /global_path
```

**2단계. 느린 속도로 켠다.**

```bash
ros2 run pure_pursuit pure_pursuit --ros-args -p speed_max:=1.5
```

`-p 이름:=값`은 코드를 고치지 않고 값만 바꿔 켜는 방법이다. 켜지면 읽은 경로와 안내가 나온다.

```text
Loaded ... way-points from .../maps/my_track_auto/raceline.csv
[PurePursuit] Press ENTER to start…
```

트랙 이름이 지금 달리는 곳과 다르면 끄고 `active_track.yaml`을 고친다. 다른 트랙의 선을 따라가면 곧바로 벽으로 간다.

**3단계. Enter를 누르기 전에 확인한다.** RViz에서 차의 방향이 진행 방향과 같은지, 앞이 비었는지, 멈출 사람이 준비됐는지 본다. Enter를 누르면 출발한다.

**4단계. 명령을 본다.** 핸들이 떨리거나 속도가 이상하면 실제로 내보내는 값을 확인한다.

```bash
ros2 topic echo /drive       # steering_angle(rad)과 speed(m/s)
```

실제 코드의 핵심은 몇 줄이다. Lookahead Distance를 정하고, Goal Point까지의 각도로 Steering Angle을 구해, `/drive`로 보낸다.

```python {filename="pure_pursuit_node.py"}
# 빠를수록 멀리 본다
real_lookahead = min(max(self.lookahead_min,
                         self.lookahead_gain * abs(self.curr_speed)),
                     self.lookahead)

# (xg, yg): 경로에서 real_lookahead만큼 떨어진 점
Ld = max(self._dist(xg, yg, x, y), 1e-4)
alpha = math.atan2(yg - y, xg - x) - yaw
alpha = (alpha + PI) % (2*PI) - PI                          # -180도 ~ 180도로 맞춘다
delta = math.atan2(2*self.wheelbase*math.sin(alpha)/Ld, 1)  # 2절의 공식
```

```python {filename="pure_pursuit_node.py"}
# steer: delta에 5절의 보정을 더한 값, speed: 4절에서 정한 속도
cmd = AckermannDriveStamped()
cmd.drive.steering_angle = steer
cmd.drive.speed = speed
self.pub_drive.publish(cmd)
```

**5단계. 하나씩 바꾼다.** 한 바퀴를 안정적으로 돌면 `speed_max`를 조금씩 올린다.

| 증상 | 먼저 볼 값 |
| --- | --- |
| 직선에서 좌우로 흔들린다 | `lookahead_min`, `lookahead_gain`을 키운다 |
| 코너에서 안쪽 벽에 붙는다 | `lookahead_distance`를 줄인다 |
| 코너에 너무 빨리 들어간다 | `lat_accel_max`를 줄이거나 `curvature_preview_dist`를 늘린다 |
| 출발할 때 바퀴가 헛돈다 | `accel_limit`을 줄인다 |

## 8. 한계와 문제점

- **코너를 조금씩 안쪽으로 자른다.** 앞의 점을 겨냥하는 방식이라, \(L_d\)가 0이 아닌 이상 구조적으로 생긴다. Raceline의 벽 여유가 이만큼은 확보되어 있어야 한다.
- **차의 물리를 모른다.** 타이어 한계나 하중 이동은 공식에 없다. Understeer Compensation은 모자란 부분을 덧댄 것이지 모델이 아니다. 차량 모델로 앞을 예측하는 MPC가 이 한계를 다루는 방법이다.
- **핸들에는 끝이 있다.** 보정으로 더 꺾으라고 명령해도 Servo가 이미 끝까지 돌아가 있으면 소용이 없다. 이때는 더 꺾는 것이 아니라 속도를 줄여야 한다.
- **보정을 겹치면 과해진다.** 이 공식은 이미 옆으로 벗어난 오차를 없애도록 만들어져 있다. 같은 오차에 PID를 또 얹으면 두 번 고치게 되어 지그재그가 생긴다.
- **앞 단계의 오차는 고치지 못한다.** 위치나 경로가 틀리면 틀린 경로를 정확하게 따라간다.

## 9. 연재를 마치며

Map을 만들고, 위치를 찾고, 빠른 길을 정하고, 장애물을 피하고, 핸들을 돌리는 과정을 차례로 살펴보았다. 각 단계의 알고리즘은 따로 보면 단순하지만, 앞 단계의 오차와 Latency가 뒤 단계에 그대로 전달된다. 그래서 문제가 보이는 단계와 원인이 있는 단계가 다를 때가 많고, 단계마다 결과를 따로 확인하는 습관이 필요하다.
