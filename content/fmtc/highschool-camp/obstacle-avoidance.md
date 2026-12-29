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

차로 위에 다른 차가 서 있습니다. 옆 차로로 넘어가 지나친 뒤 원래 차로로 돌아와야 합니다.

본 포스트에서는 **장애물을 어떻게 찾고**, **차로를 어떻게 바꾸고**, **언제 돌아오는지**를 다룹니다.

{{< fig src="/assets/img/posts/s1-obstacle-avoidance/av-road.png" alt="장애물 회피 구간" >}}장애물 배치는 예시입니다.{{< /fig >}}

## 1. 장애물 찾기

LiDAR는 레이저를 한 바퀴 돌리며 주변까지의 거리를 잽니다. 물체가 있으면 그 자리에 점이 찍힙니다. 차 앞에 네모난 구역을 정해 두고, 그 안에 점이 모이면 장애물로 봅니다.

{{< vid src="/assets/img/posts/s1-obstacle-avoidance/lidar-zone.mp4" alt="LiDAR 점이 앞 구역에 모이면 장애물로 판정" >}}캠프 강의용으로 만든 영상. 앞 구역에 점이 충분히, 여러 번 연달아 들어와야 장애물로 판정합니다.{{< /vid >}}

한 번에 믿지 않는 이유는 점 몇 개가 튈 수 있기 때문입니다. 잘못 본 점 하나로 차로를 바꾸면 더 위험합니다.

## 2. 내 차로만 보기

앞에 있는 점이 모두 장애물은 아닙니다. 옆 차로의 차나 트랙 밖의 벽도 점으로 찍힙니다. 피해야 하는 것은 **내 차로 안에 있는 것**뿐입니다.

{{< fig src="/assets/img/posts/s1-obstacle-avoidance/av-gate.png" alt="내 차로 안의 물체만 피한다" width="600" >}}{{< /fig >}}

곧은 길에서는 네모 구역으로 충분하지만, 커브에서는 차의 정면과 차로가 어긋납니다. 그래서 카메라로 찾은 [차선]({{< relref "/fmtc/highschool-camp/lane-detection" >}})을 함께 써서, 구역도 차로를 따라 휘게 만듭니다.

```python {filename="lane_region.py"}
def in_my_lane(ahead, right, dash, solid, margin=0.1):
    """dash, solid: 왼쪽 점선과 오른쪽 실선의 식 (앞쪽 거리 -> 오른쪽 위치)"""
    left_edge, right_edge = np.polyval(dash, ahead), np.polyval(solid, ahead)
    return (right > left_edge + margin) & (right < right_edge - margin)
```

## 3. 네 가지 상태

[정지선]({{< relref "/fmtc/highschool-camp/decision" >}})에서처럼 여기서도 차가 지금 상황을 기억합니다. 원래 차로, 넘어가는 중, 옆 차로, 돌아오는 중의 네 가지입니다.

{{< fig src="/assets/img/posts/s1-obstacle-avoidance/av-state.png" alt="차로 변경의 네 가지 상태" >}}캠프에서 다룬 기본 구조입니다.{{< /fig >}}

피한 뒤 옆 차로로 계속 달리지 않고 **늘 원래 차로로 돌아옵니다**. 다음 장애물이 어느 차로에 있을지 모르기 때문입니다.

## 4. 차로를 바꾸는 세 단계

핸들을 한 번만 돌리면 차가 비스듬한 채로 옆 차로를 지나칩니다. 옆으로 나란히 옮기려면 세 단계가 필요합니다.

{{< fig src="/assets/img/posts/s1-obstacle-avoidance/av-phases.png" alt="꺾기, 곧게, 되꺾기" >}}{{< /fig >}}

1. **꺾기**: 옆 차로를 향해 방향을 틉니다.
2. **곧게**: 핸들을 풀고 비스듬히 달려 차선을 넘습니다.
3. **되꺾기**: 반대로 돌려 도로와 나란하게 맞춥니다.

{{< vid src="/assets/img/posts/s1-obstacle-avoidance/lane-change.mp4" alt="회피하는 동안의 상태와 핸들" >}}캠프 강의용으로 만든 영상. 차의 위치와 핸들, 단계가 함께 바뀝니다.{{< /vid >}}

## 5. 시간으로 넘길까, 보고 넘길까

다음 단계로 넘어가는 시점을 정하는 방법은 두 가지입니다.

- **시간 방식**: 정해 둔 시간이 지나면 넘어갑니다. 만들기 쉽습니다.
- **화면 방식**: 새 차로의 선이 어디에 보이는지 확인하고 넘어갑니다.

평소에는 둘 다 잘 됩니다. 차이는 속도가 달라질 때 나타납니다. 배터리가 닳아 차가 느려지면 같은 시간 동안 옆으로 덜 가고, 시간 방식은 장애물에 부딪힙니다.

{{< vid src="/assets/img/posts/s1-obstacle-avoidance/speed-compare.mp4" alt="같은 상황에서 화면 방식과 시간 방식 비교" >}}캠프 실습용 시뮬레이션. 맨 아래가 느려진 차에 시간 방식을 쓴 경우입니다.{{< /vid >}}

화면 방식은 느려진 만큼 각 단계를 스스로 늘립니다. 대신 선이 보이지 않을 때를 위해 시간 방식을 예비로 남겨 둡니다.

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

## 6. 언제 돌아올까

장애물이 앞에서 사라졌다고 바로 돌아가면 옆을 들이받습니다. 지나친 것이 아니라 **옆으로 옮겨 갔을 뿐**입니다.

{{< fig src="/assets/img/posts/s1-obstacle-avoidance/av-side.png" alt="옆을 보고 있다가 지나친 뒤 복귀" >}}{{< /fig >}}

그래서 원래 차로 쪽의 옆을 계속 봅니다. **옆에서 한 번 본 뒤에 사라져야** 지나친 것으로 보고, 차의 뒷부분이 빠져나올 만큼 조금 더 간 다음 돌아옵니다.

## 7. 한계와 문제점

- **옆 차로가 비어 있다고 믿습니다.** 두 차로가 모두 막히면 멈출 수 있을 뿐, 다른 길을 찾지 못합니다.
- **움직이는 장애물은 고려하지 않습니다.** 서 있는 물체를 기준으로 한 순서라, 옆 차로로 다가오는 차가 있으면 위험합니다.
- **커브에서는 앞을 볼 수 있는 거리가 짧습니다.** 선이 짧게 보이면 그 너머의 차로는 이어 그린 추정입니다.
- **정해진 동작이라 융통성이 없습니다.** 장애물의 크기나 위치에 맞춰 조금만 비켜 가는 식의 경로는 만들지 못합니다.
