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

{{% cells %}}
**푸는 문제**

트랙 위에는 서 있는 장애물과 달리는 상대차가 함께 있다. 서 있는 것은 피하면 되지만, 상대차는 **따라가다가 앞질러야** 한다.
||
**이 글에서 다루는 것**

- LiDAR 점에서 **움직이는 물체를 골라내는 방법**
- **언제 어느 쪽으로 추월할지 정하는 방법**
{{% /cells %}}

## 1. 전체 구조

{{< fig src="/assets/img/posts/dynamic-obstacle-overtake/flow.webp" alt="LiDAR, 인식, 추월 Planner, Pure Pursuit 순서" width="1000" >}}{{< /fig >}}

{{% cells %}}
**추월 Planner가 정하는 것**

[Raceline]({{< relref "/projects/rr29/raceline" >}})에서 **옆으로 얼마나 비킬지**와 **속도를 얼마로 제한할지**. 새 경로를 만들지 않는다.
||
**나머지**

[Pure Pursuit]({{< relref "/projects/rr29/pure-pursuit" >}})가 맡는다.
{{% /cells %}}

## 2. 움직이는 물체 찾기

LiDAR는 점만 준다. 무엇이 벽이고 무엇이 차인지는 알려 주지 않는다. 세 단계로 골라낸다.

{{< fig src="/assets/img/posts/dynamic-obstacle/find-moving.png" alt="벽 빼기, 묶기, 움직임 보기" >}}{{< /fig >}}

{{% cells %}}
**1. 벽 빼기**

Map의 벽과 겹치는 점을 지운다. 남겨 두면 차가 움직일 때 벽도 움직이는 것처럼 보인다.
||
**2. 묶기**

가까이 붙은 점들을 한 물체로 묶는다. Clustering이라고 한다.
||
**3. 움직임 보기**

조금 전과 지금의 물체를 가까운 것끼리 짝지어 얼마나 움직였는지 본다. Tracking이라고 한다.
{{% /cells %}}

## 3. 움직임 판정

{{% cells "3fr 2fr" %}}
{{< fig src="/assets/img/posts/dynamic-obstacle/direction.png" alt="흔들림과 진짜 움직임의 차이" width="620" >}}{{< /fig >}}
||
**속도만 보면 속는다**

서 있는 물체도 LiDAR로 보면 조금씩 흔들린다.

**방향을 함께 본다**

흔들림은 방향이 매번 바뀌지만, 달리는 차는 계속 같은 쪽으로 간다.

**이어질 때만 확정한다**

한 번 보고 바로 바꾸면 판단이 깜빡거린다.
{{% /cells %}}

```python {filename="tracking.py"}
def update_streak(streak, move_dir, last_dir, tolerance):
    """이번에도 비슷한 방향으로 움직였으면 1을 더하고, 아니면 처음부터 다시 센다."""
    diff = (move_dir - last_dir + math.pi) % (2 * math.pi) - math.pi
    return streak + 1 if abs(diff) < tolerance else 1

is_moving = speed > MIN_SPEED and streak >= MIN_STREAK
```

## 4. 추월의 세 가지 상태

{{< fig src="/assets/img/posts/dynamic-obstacle/states.png" alt="CLEAR, FOLLOW, PASSING" >}}{{< /fig >}}

{{% cells %}}
**CLEAR**

앞에 아무도 없다. Raceline을 그대로 달린다.
||
**FOLLOW**

앞에 차가 있지만 더 빠르지 않거나 비킬 자리가 없다. 속도를 맞춰 뒤에서 기다린다.
||
**PASSING**

더 빠르고 자리도 있다. 옆으로 비켜 지나간다. 상대보다 충분히 앞선 뒤에 끝낸다. 나란히 있을 때 끝내면 상대 앞으로 끼어들게 된다.
{{% /cells %}}

## 5. 추월할 쪽 고르기

{{< fig src="/assets/img/posts/dynamic-obstacle/choose-side.png" alt="더 넓은 쪽을 고른다" >}}{{< /fig >}}

{{% cells %}}
**더 넓은 쪽을 고른다**

왼쪽과 오른쪽에 후보를 하나씩 두고 벽까지 남는 자리를 비교한다. 둘 다 좁으면 추월하지 않는다.
||
**구간 전체를 본다**

**상대가 있는 곳까지의 구간**에서 가장 좁은 곳으로 계산한다. 앞에서 트랙이 좁아지면 나란히 끼일 수 있다.
{{% /cells %}}

```python {filename="overtake_planner.py"}
def choose_side(opponent, room_left, room_right, gap):
    """왼쪽이 +. room: Raceline에서 양쪽으로 비킬 수 있는 한계, gap: 상대 옆으로 둘 간격"""
    left, right = opponent + gap, opponent - gap
    spare = {'LEFT': room_left - left, 'RIGHT': room_right + right}
    side = max(spare, key=spare.get)
    return side if spare[side] > 0 else None     # 양쪽 다 좁으면 추월하지 않는다
```

## 6. 옆에 붙었으면 바꾸지 않기

{{% cells "3fr 2fr" %}}
{{< fig src="/assets/img/posts/dynamic-obstacle/side-flip.png" alt="가까울 때 편을 바꾸면 상대와 부딪힌다" >}}{{< /fig >}}
||
**멀리 있을 때**

더 나은 쪽을 계속 다시 골라도 된다.

**가까워지면**

고른 쪽을 고정한다. 반대편으로 바꾸면 옮겨 가는 도중에 **상대가 있는 자리를 지나게** 된다.
{{% /cells %}}

## 7. 피하는 기능이 둘일 때

{{% cells %}}
**둘을 함께 켜면**

[Lattice Planner]({{< relref "/projects/rr29/lattice-planner" >}})도 스스로 옆으로 비킨다. **둘이 각자 비킨 만큼이 더해져** 벽 쪽으로 너무 많이 간다.
||
**한 번에 하나만 쓴다**

추월하는 동안에는 추월 Planner만 따르고, 끝나면 다시 Lattice Planner를 따른다.
{{% /cells %}}

## 8. 실제로 실행하기

{{% cells "2fr 3fr" %}}
**1단계. Simulation에 차 두 대를 띄운다**

시뮬레이터 설정에서 차의 수를 2로 바꾸고, 상대차가 출발할 위치를 적는다.
||
```yaml {filename="f1tenth_gym_ros/config/sim.yaml"}
num_agent: 2
```

상대차에도 속도 명령(`/opp_drive`)을 보내야 한다. 두 차의 명령을 모두 받아야 시간이 흐르므로, 세워 두고 싶을 때도 속도 0을 계속 보낸다.
{{% /cells %}}

{{% cells "2fr 3fr" %}}
**2단계. 추월 Planner를 켠다**

- 지점마다 양쪽 벽까지 남는 자리를 미리 계산한다.
- `opp_state_topic`은 상대차의 위치를 받을 Topic이다. Simulation에서는 정확한 위치를 주고, 실제 차에서는 LiDAR로 찾은 `/opponent/state`를 쓴다.
||
```bash
python3 overtake_planner.py --ros-args \
    -p raceline_csv:=my_track/raceline_rich.csv \
    -p map_yaml:=my_track/map.yaml \
    -p opp_state_topic:=/opp_racecar/odom
```
{{% /cells %}}

{{% cells "2fr 3fr" %}}
**3단계. 상태가 바뀌는지 본다**

- 앞차에 다가가면 `CLEAR`에서 `PASSING`으로 바뀌고 offset이 조금씩 커진다.
- 지나간 뒤에는 `CLEAR`로 돌아오고 offset도 0이 된다.
- 계속 `FOLLOW`이면 속도 차이가 작거나 양쪽이 모두 좁은 것이다.
||
```bash
ros2 topic echo /overtake_state          # CLEAR, FOLLOW, PASSING
ros2 topic echo /overtake_offset         # 옆으로 비킬 거리(m). 왼쪽이 +
ros2 topic echo /speed_limit_dynamic     # FOLLOW일 때의 속도 제한
```
{{% /cells %}}

{{% cells "3fr 2fr" %}}
```python {filename="overtake_planner.py"}
if gap > cfg.detect_range:                              # 아직 멀다
    return 'CLEAR', None, 0.0, None

if v_ego_max < v_opp + cfg.min_speed_advantage:         # 더 빠르지 않다
    return 'FOLLOW', None, 0.0, max(v_opp - cfg.follow_margin, cfg.speed_floor)

off, new_side = choose_side(l_opp, room_left, room_right, cfg, gap=eff_gap)
if off is None:                                         # 양쪽 다 좁다
    return 'FOLLOW', None, 0.0, max(v_opp - cfg.follow_margin, cfg.speed_floor)
return 'PASSING', new_side, off, None
```
||
**판단은 `decide` 함수가 한다**

처음 상대를 만났을 때의 부분이다. 돌려주는 값은 차례로 상태, 비킬 쪽, 옆으로 비킬 거리, 속도 제한이다.

ROS 없이 숫자만 넣어 시험할 수 있도록 판단만 따로 떼어 놓았다.
{{% /cells %}}

## 9. 한계와 문제점

{{% cells %}}
**인식과 추월을 이어서 검증하지 못했다**

추월은 Simulation에서 상대의 정확한 위치를 주고 시험했다. LiDAR로 찾은 위치로 끝까지 추월하는 시험이 남아 있다.
||
**많이 움직일수록 헷갈린다**

벽 옆을 빠르게 지나갈 때 서 있는 물체를 움직인다고 잘못 판단하는 일이 늘어난다.
{{% /cells %}}

{{% cells %}}
**옆과 뒤는 보지 못한다**

앞쪽 LiDAR 점만 쓰기 때문에 옆이나 뒤에서 오는 차는 알 수 없다.
||
**상대와의 거리와 벽과의 거리는 서로 바꾸는 관계다**

상대에게서 멀어지면 벽에 가까워진다. 좁은 트랙에서는 둘 다 넉넉하게 둘 수 없다.
{{% /cells %}}
