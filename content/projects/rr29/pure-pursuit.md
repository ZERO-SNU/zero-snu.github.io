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

{{% cells %}}
**푸는 문제**

바퀴는 미끄러지고, 위치는 조금씩 틀리고, 명령은 늦게 도착한다. **지금 상태에서 경로로 돌아갈 핸들 각도와 속도**를 매 순간 정한다.
||
**이 글에서 다루는 것**

경로 추종에 널리 쓰이는 Pure Pursuit의 원리와, 빠르게 달릴 때 필요한 보완
||
**먼저 읽을 글**

Planner와 Controller를 나누는 이유는 [큰 그림]({{< relref "/projects/rr29/overview" >}}) 글에 있다.
{{% /cells %}}

## 1. 기본 아이디어

{{% cells "3fr 2fr" %}}
{{< fig src="/assets/img/posts/rr29-pure-pursuit/pp-geometry.png" alt="Pure Pursuit의 기하" >}}뒷바퀴 축에서 Goal Point까지의 거리가 \(L_d\), 차의 앞 방향과 이루는 각이 α이다.{{< /fig >}}
||
**조금 먼 곳을 보고 핸들을 돌린다**

경로 위에서 **일정 거리 앞의 점**을 목표로 잡고, 그 점을 지나는 원호를 그리도록 꺾는다.

**왜 pursuit(추격)인가**

쫓아가면 Goal Point도 계속 앞으로 달아난다.
{{% /cells %}}

## 2. Steering Angle 공식

{{% cells %}}
**1. 원의 Curvature**

$$
\kappa = \frac{2\sin\alpha}{L_d}
$$

뒷바퀴 축에서 출발해 Goal Point를 지나는 원은 하나뿐이다.
||
**2. 차가 그리는 원**

\(\kappa = \tan\delta / L\)

앞바퀴를 \(\delta\)만큼 꺾은 차가 그린다. \(L\)은 앞뒤 바퀴 사이의 거리다.
||
**3. 합치면 Steering Angle**

$$
\delta = \arctan\!\left(\frac{2L\sin\alpha}{L_d}\right)
$$

정면이면(\(\alpha=0\)) 꺾지 않고, 옆으로 벗어날수록 많이 꺾는다.
{{% /cells %}}

**1번 식의 유도** 원의 중심에서 차와 Goal Point까지는 둘 다 반지름 \(R\)이다. 이 이등변삼각형에서 두 변이 이루는 각은 \(2\alpha\)다.

$$
\frac{L_d}{\sin 2\alpha} = \frac{R}{\sin(90^\circ-\alpha)}
\quad\Rightarrow\quad
R = \frac{L_d}{2\sin\alpha},\qquad \kappa = \frac{1}{R}
$$

```python {filename="pure_pursuit.py"}
def pure_pursuit(x, y, yaw, goal, wheelbase):
    """(x, y)는 뒷바퀴 축의 위치. 왼쪽으로 꺾는 방향이 양수다."""
    dx, dy = goal[0] - x, goal[1] - y
    Ld = math.hypot(dx, dy)
    alpha = math.atan2(dy, dx) - yaw          # 차 앞 방향에서 본 Goal Point의 각도
    return math.atan(2 * wheelbase * math.sin(alpha) / Ld)
```

## 3. Lookahead Distance

{{< fig src="/assets/img/posts/rr29-pure-pursuit/pp-lookahead.png" alt="Lookahead Distance의 영향" >}}같은 속도에서 Lookahead Distance만 바꾼 Simulation이다.{{< /fig >}}

{{% cells %}}
**너무 가까우면**

작은 오차에도 크게 꺾는다. 반대편으로 넘어가는 일이 반복되면 지그재그가 된다.
||
**너무 멀면**

부드럽지만 코너 너머의 점을 바로 겨냥해 안쪽을 가로지른다.
||
**속도에 비례하게**

빠를수록 더 멀리 보아야 한다. \(L_d\)를 속도에 비례하게 두고, 위아래로 한계를 둔다.
{{% /cells %}}

{{% cells "3fr 2fr" %}}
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
||
**조금만 바꿔도 크게 달라지는 이유**

$$
\kappa = \frac{2}{L_d^2}\,e
$$

\(e = L_d\sin\alpha\)는 Goal Point가 옆으로 벗어난 거리다. 벗어난 만큼 비례해 꺾는 **P Control**이고, Gain이 \(2/L_d^2\)이다. \(L_d\)를 절반으로 줄이면 네 배로 꺾는다.
{{% /cells %}}

## 4. 속도 정하기

{{% cells %}}
**코너 한계 속도**

$$
v = \sqrt{\frac{a_{\text{lat}}}{\lvert\kappa\rvert}}
$$

Pure Pursuit는 Steering만 정한다. 속도는 [Raceline]({{< relref "/projects/rr29/raceline" >}}) 글의 한계 속도를 기본으로 쓴다.
||
**앞을 미리 본다**

코너에 들어선 뒤 브레이크를 밟으면 늦다. 앞쪽 수 m의 Curvature 중 가장 큰 값으로 속도를 낮춘다.
||
**올릴 때는 천천히, 내릴 때는 바로**

급하게 가속하면 바퀴가 헛돌아 Localization까지 흔들린다. 감속은 안전을 위해 바로 반영한다.
{{% /cells %}}

```python {filename="pure_pursuit.py"}
def target_speed(kappa_ahead, v_prev, dt, a_lat, v_min, v_max, a_up):
    """kappa_ahead: 앞쪽 수 m 구간의 Curvature 배열."""
    k = max(np.abs(kappa_ahead).max(), 1e-6)         # 가장 급한 곳을 기준으로
    v = min(max(math.sqrt(a_lat / k), v_min), v_max)
    return min(v, v_prev + a_up * dt)                # 올릴 때만 천천히
```

## 5. Understeer Compensation

{{% cells "3fr 2fr" %}}
{{< fig src="/assets/img/posts/rr29-pure-pursuit/pp-understeer.png" alt="Understeer" width="520" >}}{{< /fig >}}
||
**Understeer(언더스티어)**

빠르게 코너를 돌면 앞바퀴가 바깥으로 밀려, 꺾은 만큼 돌지 못한다.

**처음부터 더 꺾는다**

$$
\delta_{\text{cmd}} = \frac{\delta}{r},\qquad 0 < r \le 1
$$

\(r\)은 명령한 만큼 도는 비율이다. 달리면서 명령한 회전과 측정한 회전을 비교해 구하고, 보통 빠를수록 작아진다.
{{% /cells %}}

## 6. Latency Compensation

{{< fig src="/assets/img/posts/rr29-pure-pursuit/pp-delay.png" alt="Latency 동안 움직인 거리" >}}{{< /fig >}}

{{% cells %}}
**한참 뒤의 위치를 보는 셈이다**

위치를 재고, 계산하고, 핸들이 움직이는 동안에도 차는 계속 간다.
||
**Latency만큼 앞으로 옮긴다**

현재 속도와 Steering으로 옮긴 위치에서 Steering Angle을 계산한다.
||
**측정한 값을 쓴다**

실제보다 길게 잡으면 아직 가지 않은 곳을 기준으로 핸들을 돌린다.
{{% /cells %}}

{{% cells "3fr 2fr" %}}
```python {filename="pure_pursuit.py"}
def predict_pose(x, y, yaw, speed, steer, wheelbase, latency):
    yaw_rate = speed * math.tan(steer) / wheelbase
    yaw_mid = yaw + 0.5 * yaw_rate * latency         # 이동하는 동안의 평균 방향
    return (x + speed * math.cos(yaw_mid) * latency,
            y + speed * math.sin(yaw_mid) * latency,
            yaw + yaw_rate * latency)
```
||
**Kinematic Bicycle Model**

$$
\dot{x} = v\cos\theta,\qquad \dot{y} = v\sin\theta,\qquad \dot{\theta} = \frac{v}{L}\tan\delta
$$

차를 앞바퀴 하나, 뒷바퀴 하나로 단순화한 모델이다. Latency가 짧으면 이것으로 충분하다.
{{% /cells %}}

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

{{% cells "2fr 3fr" %}}
**1단계. 앞 단계를 모두 켠다**

하드웨어, 위치 추정, Planner를 차례로 켜고 경로가 나오는지 확인한다.
||
```bash
ros2 topic hz /global_path
```
{{% /cells %}}

{{% cells "2fr 3fr" %}}
**2단계. 느린 속도로 켠다**

- `-p 이름:=값`은 코드를 고치지 않고 값만 바꿔 켜는 방법이다.
- 트랙 이름이 다르면 끄고 `active_track.yaml`을 고친다. 다른 트랙의 선을 따라가면 곧바로 벽으로 간다.
||
```bash
ros2 run pure_pursuit pure_pursuit --ros-args -p speed_max:=1.5
```

```text
Loaded ... way-points from .../maps/my_track_auto/raceline.csv
[PurePursuit] Press ENTER to start…
```
{{% /cells %}}

{{% cells "2fr 3fr" %}}
**3단계. Enter를 누르기 전에 확인한다**

- RViz에서 차의 방향이 진행 방향과 같은지
- 앞이 비었는지
- 멈출 사람이 준비됐는지

Enter를 누르면 출발한다.
||
**4단계. 명령을 본다**

핸들이 떨리거나 속도가 이상하면 실제로 내보내는 값을 확인한다.

```bash
ros2 topic echo /drive       # steering_angle(rad)과 speed(m/s)
```
{{% /cells %}}

{{% cells "3fr 1fr" %}}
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
||
**실제 코드의 핵심**

1. Lookahead Distance를 정한다.
2. Goal Point까지의 각도로 Steering Angle을 구한다.
3. `/drive`로 보낸다.
{{% /cells %}}

**5단계. 하나씩 바꾼다** 한 바퀴를 안정적으로 돌면 `speed_max`를 조금씩 올린다.

| 증상 | 먼저 볼 값 |
| --- | --- |
| 직선에서 좌우로 흔들린다 | `lookahead_min`, `lookahead_gain`을 키운다 |
| 코너에서 안쪽 벽에 붙는다 | `lookahead_distance`를 줄인다 |
| 코너에 너무 빨리 들어간다 | `lat_accel_max`를 줄이거나 `curvature_preview_dist`를 늘린다 |
| 출발할 때 바퀴가 헛돈다 | `accel_limit`을 줄인다 |

## 8. 한계와 문제점

{{% cells %}}
**코너를 조금씩 안쪽으로 자른다**

앞의 점을 겨냥하므로 구조적으로 생긴다. Raceline의 벽 여유가 이만큼은 있어야 한다.
||
**차의 물리를 모른다**

타이어 한계나 하중 이동은 공식에 없다. 차량 모델로 앞을 예측하는 MPC가 이 한계를 다룬다.
||
**핸들에는 끝이 있다**

Servo가 끝까지 돌아가 있으면 더 꺾으라는 명령은 소용이 없다. 속도를 줄여야 한다.
{{% /cells %}}

{{% cells %}}
**보정을 겹치면 과해진다**

공식은 이미 옆으로 벗어난 오차를 없앤다. 같은 오차에 PID를 또 얹으면 지그재그가 생긴다.
||
**앞 단계의 오차는 고치지 못한다**

위치나 경로가 틀리면 틀린 경로를 정확하게 따라간다.
{{% /cells %}}

## 9. 연재를 마치며

{{% cells %}}
**지나온 단계**

Map 만들기, 위치 찾기, 빠른 길 정하기, 장애물 피하기, 핸들 돌리기
||
**오차와 Latency는 뒤로 전달된다**

문제가 보이는 단계와 원인이 있는 단계가 다를 때가 많다.
||
**단계마다 따로 확인한다**

각 알고리즘은 단순하지만, 결과를 단계별로 확인하는 습관이 필요하다.
{{% /cells %}}
