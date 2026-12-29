---
title: "[FMTC S1] 장애물을 피해 차로 바꾸기"
date: 2026-12-29 09:40:00 +0900
tags: [fmtc-s1, lidar, obstacle-avoidance, lane-change, state-machine]
url: /posts/s1-obstacle-avoidance/
cover: /assets/img/posts/s1-obstacle-avoidance/av-phases.png
images: [/assets/img/posts/s1-obstacle-avoidance/av-phases.png]
math: true
authors: [{name: GANGHEE, link: "https://github.com/GangHeeJo"}]
linkTitle: "5. 장애물 회피"
short: 장애물 회피
description: 감지, 차로 변경, 복귀
weight: 5
---

차로 위에 다른 차가 서 있습니다. 옆 차로로 넘어가 지나친 뒤 원래 차로로 돌아와야 합니다.

본 포스트에서는 **무엇을 장애물로 볼지**, **차로를 어떻게 바꿀지**, **언제 돌아올지**를 순서대로 다룹니다. [Lattice Planner]({{< relref "/projects/rr29/lattice-planner" >}})는 갈 수 있는 경로를 여러 개 그려 비교했지만, 2차로 도로에서는 갈 곳이 옆 차로 하나뿐입니다. 그래서 여기서는 정해진 동작을 순서대로 하는 방식을 씁니다.

{{< fig src="/assets/img/posts/s1-obstacle-avoidance/av-phases.png" alt="차로를 바꾸는 세 단계" >}}대회에 쓴 차로 변경 코드에 단순한 차 모형을 연결해 시뮬레이션한 경로입니다.{{< /fig >}}

## 1. 전체 흐름

```mermaid
stateDiagram-v2
  direction LR
  LANE2: 2차로 주행
  TO1: 1차로로 이동
  LANE1: 1차로 주행
  TO2: 2차로로 복귀
  [*] --> LANE2
  LANE2 --> TO1: 앞에 장애물
  TO1 --> LANE1: 다 넘어감
  LANE1 --> TO2: 장애물을 지나침
  TO2 --> LANE2: 다 돌아옴
```

2차로 주행 중에는 이 Node가 아무 명령도 내지 않습니다. 나머지 세 상태에서만 명령을 내고, [판단 Node]({{< relref "/fmtc/highschool-camp/decision" >}})가 그 명령을 차로 유지보다 먼저 씁니다.

## 2. 무엇이 장애물인가

LiDAR는 방향마다 거리를 잽니다. 각도 \(\phi\)와 거리 \(r\)를 차 기준의 앞과 옆으로 바꾸면 물체의 위치가 됩니다.

$$
x_{\text{앞}} = r\cos\phi, \qquad y_{\text{옆}} = r\sin\phi
$$

이제 앞에 있는 점을 모두 장애물로 볼 수는 없습니다. 옆 차로의 차, 트랙 밖의 사람과 벽도 모두 점으로 찍힙니다. 피해야 하는 것은 **내 차로 안에 있는 것**뿐입니다.

{{< fig src="/assets/img/posts/s1-obstacle-avoidance/av-gate.png" alt="내 차로 안의 물체만 피한다" width="640" >}}{{< /fig >}}

가장 간단한 방법은 차 앞에 네모난 구역을 두는 것입니다. 곧은 길에서는 잘 되지만 커브에서는 차의 정면과 차로가 어긋납니다. 네모는 트랙 밖을 보고, 정작 차로 위의 장애물은 놓칩니다.

그래서 카메라로 찾은 [차선]({{< relref "/fmtc/highschool-camp/lane-detection" >}})을 바닥 좌표로 바꾸고, **차로를 따라 휘는 구역**을 만듭니다.

{{< fig src="/assets/img/posts/s1-obstacle-avoidance/av-region.png" alt="네모 구역과 차로를 따라 휘는 구역" >}}커브에서 앞에 장애물이 있는 실제 순간. 휘는 구역은 정면 네모에 들어오기 전에 장애물을 찾습니다. 왼쪽은 비교하려고 그린 네모입니다.{{< /fig >}}

```python {filename="lane_region.py"}
def in_my_lane(ahead, right, dash, solid, margin=0.1):
    """dash, solid: 왼쪽 점선과 오른쪽 실선의 식 (앞쪽 거리 -> 오른쪽 위치)"""
    left_edge, right_edge = np.polyval(dash, ahead), np.polyval(solid, ahead)
    return (right > left_edge + margin) & (right < right_edge - margin)

points = in_my_lane(ahead, right, dash, solid) & (ahead > 1.0) & (ahead < 2.0)
hits = hits + 1 if points.sum() >= 12 else 0
found = hits >= 4                        # 네 번 연속으로 보여야 인정
```

점 몇 개가 튀거나 한 번 잘못 잡힌 것으로 차로를 바꾸지 않도록 점의 개수와 연속 횟수를 함께 봅니다.

## 3. 차로를 바꾸는 세 단계

옆으로 평행하게 옮기려면 핸들을 한 번만 돌려서는 안 됩니다. 왼쪽으로 꺾기만 하면 차가 비스듬한 채로 옆 차로를 지나칩니다.

1. **꺾기**: 옆 차로를 향해 방향을 틉니다.
2. **직진**: 비스듬히 달려 차선을 넘습니다.
3. **되꺾기**: 반대로 돌려 도로와 나란하게 맞춥니다.

각 단계를 **언제 끝낼지**가 핵심입니다. 가장 쉬운 방법은 시간입니다. "2초 꺾고, 1초 직진하고, 2초 되꺾기"처럼 정하면 됩니다. 그런데 시간은 거리가 아닙니다.

{{< fig src="/assets/img/posts/s1-obstacle-avoidance/av-time-vs-lane.png" alt="시간으로 넘길 때와 차선을 보고 넘길 때" >}}같은 명령을 속도만 바꿔 시뮬레이션한 결과. 시간으로 정하면 느릴 때는 덜 가고 빠를 때는 더 갑니다.{{< /fig >}}

속도는 배터리 전압이나 바닥에 따라 매번 달라집니다. 그래서 시간을 재는 대신 **화면에 보이는 점선까지의 각도와 거리**를 보고 다음 단계로 넘어갑니다. 속도가 달라져도 같은 자리에서 넘어가므로 경로가 겹칩니다.

되꺾는 동안에도 차는 옆으로 더 갑니다. 회전 반경을 \(R\), 차가 기울어진 각도를 \(\psi\)라 하면 나란해질 때까지 옆으로 가는 거리는 다음과 같습니다.

$$
\Delta y = R\,(1 - \cos\psi)
$$

이 거리를 미리 더해, 목표보다 그만큼 앞에서 되꺾기를 시작합니다.

```python {filename="lane_change.py"}
def next_phase(phase, heading, offset):
    """heading: 기울어진 각도(도), offset: 점선을 넘어간 거리(m)"""
    expected = offset + TURN_R * (1 - math.cos(math.radians(heading)))
    if phase == TURN and (heading >= 27 or expected >= TARGET):
        return STRAIGHT
    if phase == STRAIGHT and expected >= TARGET:
        return COUNTER
    if phase == COUNTER and heading <= 8:
        return DONE
    return phase
```

차선이 보이지 않을 때를 위해 시간 방식도 예비로 남겨 둡니다. 어느 단계든 최대 시간을 넘기지 않도록 막아, 선을 놓친 채 끝없이 꺾는 일을 피합니다.

## 4. 언제 돌아올까

장애물이 앞에서 사라졌다고 바로 돌아가면 옆을 들이받습니다. 앞에서 사라진 것은 지나쳤기 때문이 아니라 **옆으로 옮겨 갔기 때문**입니다.

{{< fig src="/assets/img/posts/s1-obstacle-avoidance/av-side.png" alt="옆을 보고 있다가 지나친 뒤 복귀" >}}원래 차로 쪽의 옆 구역을 계속 봅니다. 한 번 보였다가 사라져야 지나친 것입니다.{{< /fig >}}

옆이 비어 있다는 것만으로는 부족합니다. 아직 장애물 옆에 도착하지 않았을 때도 옆은 비어 있습니다. **옆에서 한 번 본 뒤에 비었는지**를 확인해야 합니다. LiDAR는 차 앞쪽에 있으므로, 센서가 지나쳤어도 차의 뒷부분이 빠져나올 시간을 더 줍니다.

```python {filename="obs_evade.py"}
if side_points >= MIN_POINTS:
    seen_side, last_side = True, now
elif seen_side and now - last_side > CLEAR_TIME:
    state = TO_LANE2                     # 봤고, 사라졌고, 충분히 더 갔다
```

## 5. 옆 차로에서 달리기

장애물 옆을 지나는 동안에도 차로는 지켜야 합니다. 이때는 카메라로 찾은 차선에서 가운데 선을 만들고, 그 위의 앞쪽 한 점을 향해 조향합니다. [Pure Pursuit]({{< relref "/projects/rr29/pure-pursuit" >}})와 같은 원리입니다. 따라갈 경로를 Map에서 가져오는 대신 매 순간 보이는 차선에서 만든다는 점만 다릅니다.

## 6. 한계와 문제점

- **옆 차로가 비어 있다고 믿습니다.** 두 차로가 모두 막히면 멈출 수 있을 뿐, 다른 길을 찾지 못합니다.
- **움직이는 장애물은 고려하지 않습니다.** 서 있는 물체를 기준으로 한 순서라, 옆 차로로 다가오는 차가 있으면 위험합니다.
- **커브에서는 앞을 볼 수 있는 거리가 짧습니다.** 선이 짧게 보이면 그 너머의 차로는 이어 그린 추정입니다.
- **정해진 동작이라 융통성이 없습니다.** 장애물의 크기나 위치에 맞춰 조금만 비켜 가는 식의 경로는 만들지 못합니다.
