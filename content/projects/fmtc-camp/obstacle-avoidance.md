---
title: "[FMTC S1] 장애물을 피해 차로 바꾸기"
date: 2026-12-29 09:40:00 +0900
tags: [fmtc-s1, lidar, obstacle-avoidance, lane-change, state-machine]
url: /posts/s1-obstacle-avoidance/
cover: /assets/img/posts/s1-obstacle-avoidance/av-road.png
images: [/assets/img/posts/s1-obstacle-avoidance/av-road.png]
math: true
authors: [{name: GANGHEE, link: "https://github.com/GangHeeJo"}]
linkTitle: "5. 장애물 회피"
short: 장애물 회피
description: 감지, 차로 변경, 복귀
weight: 5
---

{{% cells %}}
**푸는 문제**

차로 위에 다른 차가 서 있다. 옆 차로로 넘어가 지나친 뒤 원래 차로로 돌아와야 한다.
||
**이 글에서 다루는 것**

- **장애물을 어떻게 찾는가**
- **차로를 어떻게 바꾸는가**
- **언제 돌아오는가**
{{% /cells %}}

{{< fig src="/assets/img/posts/s1-obstacle-avoidance/av-road.png" alt="장애물 회피 구간" >}}장애물 배치는 예시다.{{< /fig >}}

## 1. 장애물 찾기

{{% cells "3fr 2fr" %}}
{{< vid src="/assets/img/posts/s1-obstacle-avoidance/lidar-zone.mp4" alt="LiDAR 점이 앞 구역에 모이면 장애물로 판정" >}}캠프 강의용으로 만든 영상. 앞 구역에 점이 충분히, 여러 번 연달아 들어와야 장애물로 판정한다.{{< /vid >}}
||
**LiDAR**

레이저를 한 바퀴 돌리며 거리를 잰다. 물체가 있으면 그 자리에 점이 찍힌다.

**앞 구역에 점이 모이면 장애물**

차 앞에 네모난 구역을 정해 둔다.

**한 번에 믿지 않는다**

점 몇 개가 튈 수 있다. 잘못 본 점 하나로 차로를 바꾸면 더 위험하다.
{{% /cells %}}

## 2. 내 차로만 보기

{{% cells "3fr 2fr" %}}
{{< fig src="/assets/img/posts/s1-obstacle-avoidance/av-gate.png" alt="내 차로 안의 물체만 피한다" width="600" >}}{{< /fig >}}
||
**내 차로 안에 있는 것만 피한다**

옆 차로의 차나 트랙 밖의 벽도 점으로 찍힌다.

**구역도 차로를 따라 휜다**

커브에서는 차의 정면과 차로가 어긋난다. 카메라로 찾은 [차선]({{< relref "/projects/fmtc-camp/lane-detection" >}})을 함께 쓴다.
{{% /cells %}}

```python {filename="lane_region.py"}
def in_my_lane(ahead, right, dash, solid, margin=0.1):
    """dash, solid: 왼쪽 점선과 오른쪽 실선의 식 (앞쪽 거리 -> 오른쪽 위치)"""
    left_edge, right_edge = np.polyval(dash, ahead), np.polyval(solid, ahead)
    return (right > left_edge + margin) & (right < right_edge - margin)
```

## 3. 네 가지 상태

{{% cells "3fr 2fr" %}}
{{< fig src="/assets/img/posts/s1-obstacle-avoidance/av-state.png" alt="차로 변경의 네 가지 상태" >}}캠프에서 다룬 기본 구조다.{{< /fig >}}
||
**지금 상황을 기억한다**

[정지선]({{< relref "/projects/fmtc-camp/decision" >}})에서와 같다. 원래 차로, 넘어가는 중, 옆 차로, 돌아오는 중의 네 가지다.

**늘 원래 차로로 돌아온다**

다음 장애물이 어느 차로에 있을지 모른다.
{{% /cells %}}

## 4. 차로를 바꾸는 세 단계

핸들을 한 번만 돌리면 비스듬한 채로 옆 차로를 지나친다. 옆으로 나란히 옮기려면 세 단계가 필요하다.

{{< fig src="/assets/img/posts/s1-obstacle-avoidance/av-phases.png" alt="꺾기, 곧게, 되꺾기" >}}{{< /fig >}}

{{% cells %}}
**1. 꺾기**

옆 차로를 향해 방향을 튼다.
||
**2. 곧게**

핸들을 풀고 비스듬히 달려 차선을 넘는다.
||
**3. 되꺾기**

반대로 돌려 도로와 나란하게 맞춘다.
{{% /cells %}}

{{< vid src="/assets/img/posts/s1-obstacle-avoidance/lane-change.mp4" alt="회피하는 동안의 상태와 핸들" >}}캠프 강의용으로 만든 영상. 차의 위치와 핸들, 단계가 함께 바뀐다.{{< /vid >}}

## 5. 시간 방식과 화면 방식

{{% cells %}}
**시간 방식**

정해 둔 시간이 지나면 다음 단계로 넘어간다. 만들기 쉽다. 배터리가 닳아 느려지면 옆으로 덜 가서 장애물에 부딪힌다.
||
**화면 방식**

새 차로의 선이 어디에 보이는지 확인하고 넘어간다. 느려진 만큼 각 단계를 스스로 늘린다.
||
**S1은 둘 다 쓴다**

화면 방식을 쓰고, 선이 보이지 않을 때를 위해 시간 방식을 예비로 둔다.
{{% /cells %}}

{{< vid src="/assets/img/posts/s1-obstacle-avoidance/speed-compare.mp4" alt="같은 상황에서 화면 방식과 시간 방식 비교" >}}캠프 실습용 시뮬레이션. 맨 아래가 느려진 차에 시간 방식을 쓴 경우다.{{< /vid >}}

```python {filename="lane_change.py"}
def next_phase(phase, heading, crossed):
    """heading: 도로에 대해 기울어진 각도(도), crossed: 점선을 충분히 넘었는가"""
    if phase == TURN and (heading >= TURN_DEG or crossed):
        return STRAIGHT
    if phase == STRAIGHT and crossed:
        return COUNTER
    if phase == COUNTER and heading <= END_DEG:
        return DONE
    return phase
```

## 6. 돌아오는 시점

{{% cells "3fr 2fr" %}}
{{< fig src="/assets/img/posts/s1-obstacle-avoidance/av-side.png" alt="옆을 보고 있다가 지나친 뒤 복귀" >}}{{< /fig >}}
||
**앞에서 사라졌다고 지나친 것이 아니다**

**옆으로 옮겨 갔을 뿐**이다. 바로 돌아가면 옆을 들이받는다.

**옆에서 한 번 본 뒤에 사라져야 한다**

원래 차로 쪽의 옆을 계속 본다. 차의 뒷부분이 빠져나올 만큼 조금 더 간 다음 돌아온다.
{{% /cells %}}

## 7. 실제로 장애물 피하기

{{% cells "2fr 3fr" %}}
**1단계. LiDAR부터 확인한다**

RViz에서 `/scan`을 추가하면 점이 보인다. 차 앞에 상자를 놓았을 때 **화면에서도 앞에** 점이 생겨야 한다. 옆이나 뒤에 생기면 LiDAR가 돌아가게 달린 것이다.
||
```bash
~/s1_ws/src/S1/scripts/start_s1.sh mission
ros2 topic hz /scan
```
{{% /cells %}}

{{% cells "2fr 3fr" %}}
**2단계. 멈춰 둔 채 감지되는지 본다**

- `obs_evade`는 피할 때만 `/cmd_obs`를 보낸다.
- 감지는 자동 주행 중에만 하므로 바퀴를 띄운 채 출발시켜 시험한다.
- 앞에 상자를 두면 값이 나오고, 옆 차로에 두면 나오지 않아야 한다.
||
```bash
ros2 topic echo /cmd_obs
```
{{% /cells %}}

{{% cells "2fr 3fr" %}}
**3단계. 느리게 달리며 피하게 한다**

상자 하나로 시작해서 차로 변경, 지나가기, 복귀를 따로 확인한다. 어디에서 잘못됐는지는 기록에 남는다.
||
```bash
tail -f ~/s1_logs/obs_evade.log
```
{{% /cells %}}

{{% cells "3fr 2fr" %}}
```python {filename="lane_pose.py"}
if seen:                                     # 차선이 보인다
    h, p = self.side * pose.heading, self.side * pose.offset
    # crossed: 되꺾는 동안 더 갈 거리까지 더해 점선을 충분히 넘었는가
    done = (h >= self.turn or crossed, crossed, h <= self.end)[self.phase]
elif el >= self.fallback[self.phase]:        # 안 보이면 정해 둔 시간으로
    done = True

if not done and el >= self.max_s[self.phase]:  # 그래도 너무 길면 넘긴다
    done = True
```
||
**단계를 넘기는 실제 코드**

차선이 보이면 각도와 위치로, 보이지 않으면 시간으로 넘긴다.

`done = (...)[self.phase]`는 꺾기, 곧게, 되꺾기의 조건을 나란히 적고 지금 단계의 것만 꺼내는 표현이다.
{{% /cells %}}

{{% cells "2fr 3fr" %}}
**4단계. 값을 맞춘다**

값을 바꿨을 때 달라지는 점을 주석에 적었다.
||
```yaml {filename="front_final.yaml"}
path_far: 2.0            # 앞 장애물을 찾는 거리(m). 늦게 피하면 키운다
pose_turn_deg: 27.0      # 이만큼 기울 때까지 꺾는다
pose_cross_m: 0.425      # 점선을 이만큼 넘으면 옆 차로 가운데
pass_extra_s: 3.0        # 옆이 빈 뒤 더 가는 시간. 돌아오다 부딪히면 키운다
change_speed: 0.7        # 차로를 바꿀 때의 속도 비율
```
{{% /cells %}}

## 8. 한계와 문제점

{{% cells %}}
**옆 차로가 비어 있다고 믿는다**

두 차로가 모두 막히면 멈출 수 있을 뿐, 다른 길을 찾지 못한다.
||
**움직이는 장애물은 고려하지 않는다**

서 있는 물체를 기준으로 한 순서라, 옆 차로로 다가오는 차가 있으면 위험하다.
{{% /cells %}}

{{% cells %}}
**커브에서는 볼 수 있는 거리가 짧다**

선이 짧게 보이면 그 너머의 차로는 이어 그린 추정이다.
||
**정해진 동작이라 융통성이 없다**

장애물의 크기나 위치에 맞춰 조금만 비켜 가는 경로는 만들지 못한다.
{{% /cells %}}
