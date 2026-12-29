---
title: "동적 장애물 인식과 추월: LiDAR 점에서 추월 판단까지"
date: 2026-08-13 18:00:00 +0900
description: 상대차를 알아보고, 언제 어느 쪽으로 추월할지 정하는 방법
tags: [opponent-detection, overtaking, state-machine, clustering, tracking, lattice-planner, ros2]
url: /posts/dynamic-obstacle-overtake/
cover: /assets/img/posts/dynamic-obstacle/choose-side.png
images: [/assets/img/posts/dynamic-obstacle/choose-side.png]
authors: [{name: GANGHEE, link: "https://github.com/GangHeeJo"}]
---

트랙 위에는 서 있는 장애물과 달리는 상대차가 함께 있습니다. 서 있는 것은 피하면 되지만, 상대차는 **따라가다가 앞질러야** 합니다.

본 포스트에서는 LiDAR 점에서 **움직이는 물체를 골라내는 방법**과, **언제 어느 쪽으로 추월할지 정하는 방법**을 다룹니다.

## 1. 전체 구조

```mermaid
flowchart LR
  S[LiDAR] --> P[인식<br/>움직이는 물체 찾기]
  P --> O[추월 Planner<br/>언제, 어느 쪽으로]
  O --> C[Pure Pursuit<br/>핸들, 속도]
```

추월 Planner는 새 경로를 만들지 않습니다. [Raceline]({{< relref "/projects/rr29/raceline" >}})에서 **옆으로 얼마나 비킬지**와 **속도를 얼마로 제한할지**만 정하고, 나머지는 [Pure Pursuit]({{< relref "/projects/rr29/pure-pursuit" >}})가 맡습니다.

## 2. 움직이는 물체 찾기

LiDAR는 점만 줍니다. 무엇이 벽이고 무엇이 차인지는 알려 주지 않습니다. 세 단계로 골라냅니다.

{{< fig src="/assets/img/posts/dynamic-obstacle/find-moving.png" alt="벽 빼기, 묶기, 움직임 보기" >}}{{< /fig >}}

1. **벽 빼기**: 미리 만든 Map의 벽과 겹치는 점을 지웁니다. 남겨 두면 차가 움직일 때 벽도 움직이는 것처럼 보입니다.
2. **묶기**: 가까이 붙은 점들을 한 물체로 묶습니다. 이것을 Clustering이라고 합니다.
3. **움직임 보기**: 조금 전의 물체와 지금의 물체를 가까운 것끼리 짝지어, 얼마나 움직였는지 봅니다. 이것을 Tracking이라고 합니다.

## 3. 정말 움직이는 걸까

서 있는 물체도 LiDAR로 보면 조금씩 흔들립니다. 속도만 보면 가만히 있는 상자도 움직인다고 판단할 수 있습니다.

그래서 **방향**을 함께 봅니다. 흔들림은 방향이 매번 바뀌지만, 달리는 차는 계속 같은 쪽으로 갑니다.

{{< fig src="/assets/img/posts/dynamic-obstacle/direction.png" alt="흔들림과 진짜 움직임의 차이" width="620" >}}{{< /fig >}}

```python {filename="tracking.py"}
def update_streak(streak, move_dir, last_dir, tolerance):
    """이번에도 비슷한 방향으로 움직였으면 1을 더하고, 아니면 처음부터 다시 센다."""
    diff = (move_dir - last_dir + math.pi) % (2 * math.pi) - math.pi
    return streak + 1 if abs(diff) < tolerance else 1

is_moving = speed > MIN_SPEED and streak >= MIN_STREAK
```

이 상태가 잠시 이어질 때만 상대차로 확정합니다. 한 번 보고 바로 바꾸면 판단이 깜빡거립니다.

## 4. 추월의 세 가지 상태

추월 Planner는 지금 상황을 셋 중 하나로 기억합니다.

{{< fig src="/assets/img/posts/dynamic-obstacle/states.png" alt="CLEAR, FOLLOW, PASSING" >}}{{< /fig >}}

- **CLEAR**: 앞에 아무도 없습니다. Raceline을 그대로 달립니다.
- **FOLLOW**: 앞에 차가 있지만 더 빠르지 않거나 비킬 자리가 없습니다. 속도를 맞춰 뒤에서 기다립니다.
- **PASSING**: 더 빠르고 자리도 있습니다. 옆으로 비켜 지나갑니다.

상대보다 충분히 앞선 뒤에야 PASSING을 끝냅니다. 나란히 있을 때 끝내면 상대 앞으로 바로 끼어들게 됩니다.

## 5. 어느 쪽으로 지나갈까

상대의 왼쪽과 오른쪽에 후보를 하나씩 두고, 벽까지 남는 자리를 비교합니다. **더 넓은 쪽**을 고르고, 둘 다 좁으면 추월하지 않습니다.

{{< fig src="/assets/img/posts/dynamic-obstacle/choose-side.png" alt="더 넓은 쪽을 고른다" >}}{{< /fig >}}

```python {filename="overtake_planner.py"}
def choose_side(opponent, room_left, room_right, gap):
    """왼쪽이 +. room: Raceline에서 양쪽으로 비킬 수 있는 한계, gap: 상대 옆으로 둘 간격"""
    left, right = opponent + gap, opponent - gap
    spare = {'LEFT': room_left - left, 'RIGHT': room_right + right}
    side = max(spare, key=spare.get)
    return side if spare[side] > 0 else None     # 양쪽 다 좁으면 추월하지 않는다
```

남는 자리는 지금 위치만 보지 않고 **상대가 있는 곳까지의 구간 전체**에서 가장 좁은 곳으로 계산합니다. 앞에서 트랙이 좁아지면 나란히 끼일 수 있기 때문입니다.

## 6. 옆에 붙었으면 바꾸지 않기

멀리 있을 때는 더 나은 쪽을 계속 다시 골라도 됩니다. 하지만 상대 옆에 붙은 뒤에 반대편으로 바꾸면, 옮겨 가는 도중에 **상대가 있는 자리를 지나게** 됩니다.

{{< fig src="/assets/img/posts/dynamic-obstacle/side-flip.png" alt="가까울 때 편을 바꾸면 상대와 부딪힌다" >}}{{< /fig >}}

그래서 상대와 가까워지면 고른 쪽을 고정합니다.

## 7. 피하는 기능이 둘일 때

[Lattice Planner]({{< relref "/projects/rr29/lattice-planner" >}})도 장애물을 보면 스스로 옆으로 비킵니다. 추월 Planner와 함께 켜면 **둘이 각자 비킨 만큼이 더해져** 벽 쪽으로 너무 많이 갑니다.

해결은 한 번에 하나만 쓰는 것입니다. 추월하는 동안에는 추월 Planner만 따르고, 끝나면 다시 Lattice Planner를 따릅니다.

## 8. 한계와 문제점

- **인식과 추월을 이어서 검증하지 못했습니다.** 추월은 Simulation에서 상대의 정확한 위치를 주고 시험했습니다. LiDAR로 찾은 위치로 끝까지 추월하는 시험이 남아 있습니다.
- **많이 움직일수록 헷갈립니다.** 벽 옆을 빠르게 지나갈 때 서 있는 물체를 움직인다고 잘못 판단하는 일이 늘어납니다.
- **옆과 뒤는 보지 못합니다.** 앞쪽 LiDAR 점만 쓰기 때문에 옆이나 뒤에서 오는 차는 알 수 없습니다.
- **상대와의 거리와 벽과의 거리는 서로 바꾸는 관계입니다.** 상대에게서 멀어지려고 하면 벽에 가까워집니다. 좁은 트랙에서는 둘 다 넉넉하게 둘 수 없습니다.
